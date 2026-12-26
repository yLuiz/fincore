import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, QueryFailedError } from 'typeorm';
import { AccountDto, CategoryDto, PlaceDto } from './finance.dto';
import {
  accountFields,
  categoryFields,
  FinanceStore,
  owned,
  placeFields,
  rows,
} from './finance.store';

export type Account = Omit<AccountDto, 'openingCents' | 'archived'> & {
  id: string;
  openingCents: string;
  archived: boolean;
  balanceCents: string;
  reservedCents: string;
  availableCents: string;
};
export type Category = CategoryDto & { id: string; archived: boolean };

@Injectable()
export class CatalogService {
  constructor(private readonly store: FinanceStore) {}

  async overview(userId: string) {
    const accounts = await this.accountsWithBalance(
      this.store.db.manager,
      userId,
    );
    let free = 0n;
    let restricted = 0n;
    let reserved = 0n;
    for (const account of accounts) {
      if (account.archived) continue;
      if (account.restricted) restricted += BigInt(account.balanceCents);
      else {
        free += BigInt(account.availableCents);
        reserved += BigInt(account.reservedCents);
      }
    }
    return {
      accounts,
      freeCents: String(free),
      restrictedCents: String(restricted),
      reservedCents: String(reserved),
      totalCents: String(free + reserved + restricted),
    };
  }

  categories(userId: string) {
    return rows<Category>(
      this.store.db.manager,
      `SELECT ${categoryFields} FROM finance_categories
       WHERE user_id = $1 ORDER BY archived, lower(name), id`,
      [userId],
    );
  }

  places(userId: string) {
    return rows<PlaceDto & { id: string }>(
      this.store.db.manager,
      `SELECT ${placeFields} FROM finance_places
       WHERE user_id = $1 ORDER BY archived, lower(name), id`,
      [userId],
    );
  }

  saveAccount(
    userId: string,
    key: string,
    dto: AccountDto,
    today: string,
    id?: string,
  ) {
    return this.store.write(
      userId,
      key,
      `account/${id ?? 'new'}`,
      dto,
      async (db) => {
        const restriction = dto.restriction?.trim() || null;
        if (dto.restricted && !restriction) {
          throw new BadRequestException(
            'Descreva a restrição de uso da conta.',
          );
        }
        if (dto.openingDate > today || dto.openingDate < '0001-01-01') {
          throw new BadRequestException(
            'Informe uma data-base válida, até hoje.',
          );
        }
        const fields = [
          dto.name,
          dto.kind,
          dto.institution?.trim() || null,
          dto.restricted,
          dto.restricted ? restriction : null,
          dto.openingCents,
          dto.openingDate,
        ];
        if (!id) {
          const [created] = await rows<{ id: string }>(
            db,
            `INSERT INTO finance_accounts
          (user_id, name, kind, institution, restricted, restriction, opening_cents, opening_date)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
            [userId, ...fields],
          );
          return this.accountWithBalance(db, userId, created.id);
        }

        const current = await this.accountWithBalance(db, userId, id);
        if (
          current.openingCents !== String(dto.openingCents) ||
          current.openingDate !== dto.openingDate
        ) {
          const [history] = await rows(
            db,
            `SELECT id FROM finance_movement_history h
          JOIN finance_movements m ON m.id = h.movement_id
          WHERE m.user_id = $1 AND (h.snapshot->>'accountId' = $2 OR h.snapshot->>'destinationId' = $2)
          LIMIT 1`,
            [userId, id],
          );
          if (history)
            throw new ConflictException(
              'Use um ajuste para corrigir o saldo de abertura.',
            );
        }
        const archived = dto.archived ?? current.archived;
        if (
          (archived || dto.restricted) &&
          BigInt(current.reservedCents) > 0n
        ) {
          throw new ConflictException(
            'Libere os valores reservados em metas antes de alterar o uso da conta.',
          );
        }
        if (
          archived &&
          BigInt(current.balanceCents) +
            BigInt(dto.openingCents) -
            BigInt(current.openingCents) !==
            0n
        ) {
          throw new ConflictException(
            'A conta precisa ter saldo zero para ser arquivada.',
          );
        }
        await db.query(
          `UPDATE finance_accounts SET name = $1, kind = $2, institution = $3,
        restricted = $4, restriction = $5, opening_cents = $6, opening_date = $7, archived = $8
        WHERE user_id = $9 AND id = $10`,
          [...fields, archived, userId, id],
        );
        return this.accountWithBalance(db, userId, id);
      },
    );
  }

  async saveCategory(
    userId: string,
    key: string,
    dto: CategoryDto,
    id?: string,
  ) {
    try {
      return await this.store.write(
        userId,
        key,
        `category/${id ?? 'new'}`,
        dto,
        async (db) => {
          if (!id) {
            const [record] = await rows<Category>(
              db,
              `INSERT INTO finance_categories(user_id, name, kind)
            VALUES ($1, $2, $3) RETURNING ${categoryFields}`,
              [userId, dto.name, dto.kind],
            );
            return record;
          }
          const current = await owned<Category>(
            db,
            'finance_categories',
            categoryFields,
            userId,
            id,
          );
          if (dto.kind !== current.kind)
            throw new BadRequestException('O tipo da categoria é fixo.');
          await db.query(
            'UPDATE finance_categories SET name = $1, archived = $2 WHERE user_id = $3 AND id = $4',
            [dto.name, dto.archived ?? current.archived, userId, id],
          );
          return owned<Category>(
            db,
            'finance_categories',
            categoryFields,
            userId,
            id,
          );
        },
      );
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23505'
      ) {
        throw new ConflictException(
          'Já existe uma categoria ativa com esse nome e tipo.',
        );
      }
      throw error;
    }
  }

  savePlace(userId: string, key: string, dto: PlaceDto, id?: string) {
    return this.store.write(
      userId,
      key,
      `place/${id ?? 'new'}`,
      dto,
      async (db) => {
        const detail = dto.detail?.trim() || null;
        if (!id) {
          const [record] = await rows(
            db,
            `INSERT INTO finance_places(user_id, name, detail)
          VALUES ($1, $2, $3) RETURNING ${placeFields}`,
            [userId, dto.name, detail],
          );
          return record;
        }
        const current = await owned<PlaceDto>(
          db,
          'finance_places',
          placeFields,
          userId,
          id,
        );
        await db.query(
          'UPDATE finance_places SET name = $1, detail = $2, archived = $3 WHERE user_id = $4 AND id = $5',
          [dto.name, detail, dto.archived ?? current.archived, userId, id],
        );
        return owned(db, 'finance_places', placeFields, userId, id);
      },
    );
  }

  async accountWithBalance(
    db: EntityManager,
    userId: string,
    id: string,
  ): Promise<Account> {
    const [account] = await this.accountsWithBalance(db, userId, id);
    if (!account) throw new NotFoundException('Conta não encontrada.');
    return account;
  }

  private accountsWithBalance(db: EntityManager, userId: string, id?: string) {
    return rows<Account>(
      db,
      `SELECT ${accountFields}, money.balance::text AS "balanceCents",
      reserve.amount::text AS "reservedCents", (money.balance - reserve.amount)::text AS "availableCents"
      FROM finance_accounts a
      CROSS JOIN LATERAL (
        SELECT opening_cents + COALESCE(SUM(CASE
          WHEN m.destination_id = a.id THEN m.amount_cents
          WHEN m.kind = 'income' OR m.adjustment_direction = 'credit' THEN m.amount_cents
          ELSE -m.amount_cents END), 0) AS balance
        FROM finance_movements m
        WHERE m.user_id = a.user_id AND NOT m.canceled
          AND (m.account_id = a.id OR m.destination_id = a.id)
      ) money
      CROSS JOIN LATERAL (
        SELECT COALESCE(SUM(e.amount_cents), 0) AS amount FROM finance_goals g
        JOIN finance_goal_entries e ON e.goal_id = g.id WHERE g.user_id = a.user_id AND g.account_id = a.id
      ) reserve
      WHERE user_id = $1 AND ($2::uuid IS NULL OR id = $2)
      ORDER BY archived, lower(name), id`,
      [userId, id ?? null],
    );
  }
}
