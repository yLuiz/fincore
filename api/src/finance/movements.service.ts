import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { Account, Category } from './catalog.service';
import { CorrectMovementDto, LedgerQuery, MovementDto } from './finance.dto';
import {
  accountFields,
  categoryFields,
  FinanceStore,
  movementFields,
  owned,
  placeFields,
  rows,
} from './finance.store';
import { reopenImportItems } from './import-movement';
import { BudgetsService } from './planning.service';

type Movement = Omit<MovementDto, 'amountCents' | 'budgetAllocations'> & {
  id: string;
  amountCents: string;
  canceled: boolean;
  version: number;
  createdAt: string;
};
type HistoryAction = 'created' | 'corrected' | 'classified' | 'canceled';
const pageSize = 50;

@Injectable()
export class MovementsService {
  constructor(
    private readonly store: FinanceStore,
    private readonly budgets: BudgetsService,
  ) {}

  list(userId: string, filter: LedgerQuery) {
    if (filter.from && filter.to && filter.from > filter.to) {
      throw new BadRequestException(
        'A data inicial deve ser anterior ou igual à data final.',
      );
    }
    if (filter.from?.startsWith('0000') || filter.to?.startsWith('0000')) {
      throw new BadRequestException('Informe um período válido.');
    }
    return this.store.db.transaction('REPEATABLE READ', async (db) => {
      if (filter.accountId)
        await owned(db, 'finance_accounts', 'id', userId, filter.accountId);
      if (filter.categoryId)
        await owned(db, 'finance_categories', 'id', userId, filter.categoryId);
      if (filter.placeId)
        await owned(db, 'finance_places', 'id', userId, filter.placeId);

      const where = `FROM finance_movements WHERE user_id = $1
        AND ($2::date IS NULL OR effective_date >= $2)
        AND ($3::date IS NULL OR effective_date <= $3)
        AND ($4::text IS NULL OR kind = $4)
        AND ($5::uuid IS NULL OR account_id = $5 OR destination_id = $5)
        AND ($6::uuid IS NULL OR category_id = $6)
        AND ($7::uuid IS NULL OR place_id = $7)
        AND ($8::boolean OR NOT canceled)`;
      const args = [
        userId,
        filter.from ?? null,
        filter.to ?? null,
        filter.kind ?? null,
        filter.accountId ?? null,
        filter.categoryId ?? null,
        filter.placeId ?? null,
        filter.includeCanceled === 'true',
      ];
      const [totals] = await rows<{
        incomeCents: string;
        expenseCents: string;
      }>(
        db,
        `SELECT COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'income' AND NOT canceled), 0)::text AS "incomeCents",
                COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'expense' AND NOT canceled), 0)::text AS "expenseCents"
         ${where}`,
        args,
      );
      const offset = filter.offset ?? 0;
      const results = await rows<
        Movement & { direction: 'credit' | 'debit' | null }
      >(
        db,
        `
        SELECT ${movementFields}, CASE
          WHEN kind = 'transfer' AND destination_id = $5::uuid THEN 'credit'
          WHEN kind = 'transfer' AND account_id = $5::uuid THEN 'debit'
        END AS direction ${where}
        ORDER BY effective_date DESC, created_at DESC, id DESC LIMIT $9 OFFSET $10`,
        [...args, pageSize + 1, offset],
      );
      return {
        items: results.slice(0, pageSize),
        nextOffset: results.length > pageSize ? offset + pageSize : null,
        ...totals,
        netCents: String(
          BigInt(totals.incomeCents) - BigInt(totals.expenseCents),
        ),
      };
    });
  }

  async detail(userId: string, id: string) {
    return this.store.db.transaction('REPEATABLE READ', async (db) => {
      const movement = await owned<Movement>(
        db,
        'finance_movements',
        movementFields,
        userId,
        id,
      );
      const history = await rows(
        db,
        `SELECT version, action, snapshot, recorded_at AS "recordedAt"
        FROM finance_movement_history WHERE movement_id = $1 ORDER BY version DESC`,
        [id],
      );
      const allocations = await this.budgets.allocations(db, userId, id);
      return { movement, history, allocations };
    });
  }

  create(userId: string, key: string, dto: MovementDto, today: string) {
    return this.store.write(userId, key, 'movement/new', dto, (db) =>
      this.createInTransaction(db, userId, dto, today),
    );
  }

  async createInTransaction(
    db: EntityManager,
    userId: string,
    dto: MovementDto,
    today: string,
  ) {
    const values = await this.validate(db, userId, dto, today);
    const [movement] = await rows<Movement>(
      db,
      `INSERT INTO finance_movements
        (user_id, kind, account_id, destination_id, category_id, place_id, amount_cents,
         effective_date, source, payment_method, note, adjustment_direction)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING ${movementFields}`,
      [userId, ...values],
    );
    await this.budgets.apply(db, userId, movement, dto.budgetAllocations);
    await this.record(db, movement, 'created');
    return movement;
  }

  correct(
    userId: string,
    id: string,
    key: string,
    dto: CorrectMovementDto,
    today: string,
  ) {
    return this.store.write(
      userId,
      key,
      `movement/${id}/correct`,
      dto,
      async (db) => {
        const current = await this.openMovement(
          db,
          userId,
          id,
          dto.expectedVersion,
        );
        const family = (kind: MovementDto['kind']) =>
          kind === 'income' || kind === 'expense' ? 'cash-flow' : kind;
        if (family(dto.kind) !== family(current.kind)) {
          throw new BadRequestException(
            'Corrija o lançamento dentro do mesmo tipo de operação.',
          );
        }
        const financial =
          current.kind !== dto.kind ||
          current.accountId !== dto.accountId ||
          (current.destinationId ?? null) !== (dto.destinationId ?? null) ||
          current.amountCents !== String(dto.amountCents) ||
          current.effectiveDate !== dto.effectiveDate ||
          (current.adjustmentDirection ?? null) !==
            (dto.adjustmentDirection ?? null);
        if (financial) await this.assertActiveAccounts(db, userId, current);
        const values = await this.validate(
          db,
          userId,
          dto,
          today,
          current,
          financial,
        );
        await db.query(
          `UPDATE finance_movements SET
        kind = $1, account_id = $2, destination_id = $3, category_id = $4, place_id = $5,
        amount_cents = $6, effective_date = $7, source = $8, payment_method = $9,
        note = $10, adjustment_direction = $11, version = version + 1
        WHERE user_id = $12 AND id = $13`,
          [...values, userId, id],
        );
        const replacement = await owned<Movement>(
          db,
          'finance_movements',
          movementFields,
          userId,
          id,
        );
        await this.budgets.apply(
          db,
          userId,
          replacement,
          dto.budgetAllocations,
        );
        if (financial) await reopenImportItems(db, userId, id);
        await this.record(
          db,
          replacement,
          financial ? 'corrected' : 'classified',
        );
        return replacement;
      },
    );
  }

  cancel(userId: string, id: string, key: string, expectedVersion: number) {
    return this.store.write(
      userId,
      key,
      `movement/${id}/cancel`,
      { expectedVersion },
      async (db) => {
        const current = await this.openMovement(
          db,
          userId,
          id,
          expectedVersion,
        );
        await this.assertActiveAccounts(db, userId, current);
        await db.query(
          `UPDATE finance_movements SET canceled = true, version = version + 1
        WHERE user_id = $1 AND id = $2`,
          [userId, id],
        );
        const canceled = await owned<Movement>(
          db,
          'finance_movements',
          movementFields,
          userId,
          id,
        );
        await reopenImportItems(db, userId, id);
        await this.record(db, canceled, 'canceled');
        return canceled;
      },
    );
  }

  private async openMovement(
    db: EntityManager,
    userId: string,
    id: string,
    expectedVersion: number,
  ) {
    const movement = await owned<Movement>(
      db,
      'finance_movements',
      movementFields,
      userId,
      id,
    );
    if (movement.canceled || movement.version !== expectedVersion) {
      throw new ConflictException(
        'O lançamento mudou. Atualize o extrato antes de tentar novamente.',
      );
    }
    return movement;
  }

  private async assertActiveAccounts(
    db: EntityManager,
    userId: string,
    movement: Movement,
  ) {
    for (const id of [movement.accountId, movement.destinationId]) {
      if (!id) continue;
      const account = await owned<Account>(
        db,
        'finance_accounts',
        accountFields,
        userId,
        id,
      );
      if (account.archived)
        throw new ConflictException('Reative a conta para mudar seu saldo.');
    }
  }

  private async validate(
    db: EntityManager,
    userId: string,
    dto: MovementDto,
    today: string,
    previous?: Movement,
    financial = true,
  ) {
    const origin = await owned<Account>(
      db,
      'finance_accounts',
      accountFields,
      userId,
      dto.accountId,
    );
    const source = dto.source?.trim() || null;
    const note = dto.note?.trim() || null;
    if (
      (financial && origin.archived) ||
      dto.effectiveDate > today ||
      dto.effectiveDate < origin.openingDate
    ) {
      throw new BadRequestException(
        `Use uma conta ativa e uma data entre ${origin.openingDate} e ${today}.`,
      );
    }
    if (
      (dto.placeId && dto.kind !== 'expense') ||
      (source && dto.kind !== 'income') ||
      (dto.destinationId && dto.kind !== 'transfer') ||
      (dto.adjustmentDirection && dto.kind !== 'adjustment')
    ) {
      throw new BadRequestException(
        'Os dados informados não correspondem ao tipo do lançamento.',
      );
    }
    if (dto.kind === 'transfer') {
      if (!dto.destinationId || dto.destinationId === dto.accountId) {
        throw new BadRequestException('Escolha duas contas diferentes.');
      }
      const destination = await owned<Account>(
        db,
        'finance_accounts',
        accountFields,
        userId,
        dto.destinationId,
      );
      if (
        financial &&
        (destination.archived ||
          origin.restricted ||
          destination.restricted ||
          dto.effectiveDate < destination.openingDate)
      ) {
        throw new BadRequestException(
          'Use duas contas livres, ativas e com data-base anterior ou igual à transferência.',
        );
      }
    }
    if (
      dto.kind === 'adjustment' &&
      (!dto.adjustmentDirection ||
        !note ||
        dto.effectiveDate !== origin.openingDate)
    ) {
      throw new BadRequestException(
        'O ajuste exige direção, motivo e a data-base da conta.',
      );
    }
    if (dto.kind === 'income' || dto.kind === 'expense') {
      if (!dto.categoryId)
        throw new BadRequestException('Selecione uma categoria.');
      const category = await owned<Category>(
        db,
        'finance_categories',
        categoryFields,
        userId,
        dto.categoryId,
      );
      if (
        category.kind !== dto.kind ||
        (category.archived && dto.categoryId !== previous?.categoryId)
      ) {
        throw new BadRequestException(
          'Selecione uma categoria ativa e compatível com o lançamento.',
        );
      }
    } else if (dto.categoryId) {
      throw new BadRequestException(
        'Este tipo de lançamento não usa categoria.',
      );
    }
    if (dto.placeId) {
      const place = await owned<{ archived: boolean }>(
        db,
        'finance_places',
        placeFields,
        userId,
        dto.placeId,
      );
      if (place.archived && dto.placeId !== previous?.placeId) {
        throw new BadRequestException('Selecione um estabelecimento ativo.');
      }
    }
    return [
      dto.kind,
      dto.accountId,
      dto.destinationId ?? null,
      dto.categoryId ?? null,
      dto.placeId ?? null,
      dto.amountCents,
      dto.effectiveDate,
      source,
      dto.paymentMethod ?? null,
      note,
      dto.adjustmentDirection ?? null,
    ];
  }

  private async record(
    db: EntityManager,
    movement: Movement,
    action: HistoryAction,
  ) {
    await db.query(
      `INSERT INTO finance_movement_history (movement_id, version, action, snapshot)
      VALUES ($1, $2, $3, $4)`,
      [movement.id, movement.version, action, JSON.stringify(movement)],
    );
  }
}
