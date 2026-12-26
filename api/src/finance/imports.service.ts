import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { EntityManager } from 'typeorm';
import type { Account } from './catalog.service';
import { accountFields, FinanceStore, owned, rows } from './finance.store';
import {
  CreateImportDto,
  ImportPreviewDto,
  ResolveImportDto,
} from './import.dto';
import { matchingEffect } from './import-movement';
import { MovementsService } from './movements.service';
import {
  decodeStatement,
  ofxStatements,
  parseCsv,
  parseOfx,
  previewCsv,
} from './statement-parser';

const pageSize = 40;

type ImportStatus =
  'invalid' | 'pending' | 'linked' | 'created' | 'duplicate' | 'discarded';
type ImportItem = {
  id: string;
  accountId: string;
  batchId: string;
  position: number;
  status: ImportStatus;
  effectiveDate: string | null;
  amountCents: string | null;
  direction: 'credit' | 'debit' | null;
  description: string;
  externalId: string | null;
  movementId: string | null;
  issue: string | null;
  bankMatch: string | null;
  bankConflict: boolean;
  hasIssuer: boolean;
};

const identityMatch = `
  LEFT JOIN LATERAL (
    SELECT count(DISTINCT k.movement_id) AS movements,
      count(*) FILTER (WHERE (k.effective_date, k.amount_cents, k.direction)
        <> (i.effective_date, i.amount_cents, i.direction)) AS incompatible,
      min(k.movement_id::text)::uuid AS movement
    FROM finance_import_items k
    WHERE i.issuer IS NOT NULL AND i.external_id IS NOT NULL AND NOT i.ignore_external
      AND k.user_id = i.user_id AND k.account_id = i.account_id AND k.issuer = i.issuer
      AND k.external_id = i.external_id AND k.movement_id IS NOT NULL AND NOT k.ignore_external
      AND k.id <> i.id
  ) identity ON true
`;
const sameIdentity = 'identity.movements = 1 AND identity.incompatible = 0';
const itemFields = `i.id, i.account_id AS "accountId", i.batch_id AS "batchId", i.position, i.status,
  i.effective_date::text AS "effectiveDate", i.amount_cents::text AS "amountCents", i.direction,
  i.description, i.external_id AS "externalId", i.movement_id AS "movementId", i.issue,
  (i.issuer IS NOT NULL AND NOT i.ignore_external) AS "hasIssuer",
  CASE WHEN ${sameIdentity} THEN identity.movement END AS "bankMatch",
  (identity.movements > 1 OR identity.incompatible > 0) AS "bankConflict"`;

@Injectable()
export class ImportsService {
  constructor(
    private readonly store: FinanceStore,
    private readonly movements: MovementsService,
  ) {}

  preview(dto: ImportPreviewDto) {
    const { text } = decodeStatement(dto.content);
    if (dto.format === 'csv')
      return {
        format: 'csv',
        ...previewCsv(text, dto.delimiter, dto.hasHeader),
      };
    return {
      format: 'ofx',
      statements: ofxStatements(text).map(
        ({ label, currency, transactions }, index) => ({
          index,
          label,
          currency,
          count: transactions.length,
        }),
      ),
    };
  }

  create(userId: string, key: string, dto: CreateImportDto, today: string) {
    const { text, hash } = decodeStatement(dto.content);
    let input;
    let config: unknown;
    if (dto.format === 'csv') {
      if (!dto.csv || dto.statement != null)
        throw new BadRequestException('Configure as colunas do CSV.');
      input = parseCsv(text, dto.csv);
      const {
        delimiter,
        hasHeader,
        dateFormat,
        decimal,
        date,
        description,
        signed,
        credit,
        debit,
        currency,
        externalId,
        issuer,
      } = dto.csv;
      config = [
        delimiter,
        hasHeader,
        dateFormat,
        decimal,
        date,
        description,
        signed,
        credit,
        debit,
        currency,
        externalId,
        issuer?.trim().replace(/\s+/g, ' ').toLowerCase() || null,
      ];
    } else {
      if (dto.csv || dto.statement == null)
        throw new BadRequestException('Selecione uma conta do OFX.');
      const statement = ofxStatements(text)[dto.statement];
      if (!statement)
        throw new BadRequestException(
          'A conta selecionada não existe neste OFX.',
        );
      input = parseOfx(statement);
      config = dto.statement;
    }
    if (!input.length)
      throw new BadRequestException('O extrato não contém movimentações.');
    const fingerprint = createHash('sha256')
      .update(JSON.stringify([dto.format, hash, config]))
      .digest('hex');
    return this.store.write(
      userId,
      key,
      'import/new',
      { fingerprint, accountId: dto.accountId },
      async (db) => {
        const account = await owned<Account>(
          db,
          'finance_accounts',
          accountFields,
          userId,
          dto.accountId,
        );
        const [existing] = await rows<{ id: string }>(
          db,
          `SELECT id FROM finance_import_batches
        WHERE user_id = $1 AND account_id = $2 AND fingerprint = $3`,
          [userId, account.id, fingerprint],
        );
        if (existing) return { id: existing.id };
        if (account.archived)
          throw new BadRequestException(
            'Use uma conta ativa para importar o extrato.',
          );
        const filename = dto.filename.split(/[\\/]/).pop()?.trim() || 'Extrato';
        const [{ id }] = await rows<{ id: string }>(
          db,
          `INSERT INTO finance_import_batches(user_id, account_id, filename, format, fingerprint)
        VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [userId, account.id, filename, dto.format, fingerprint],
        );
        const records = input.map((item) => {
          const outside =
            item.effectiveDate &&
            (item.effectiveDate < account.openingDate ||
              item.effectiveDate > today);
          return {
            ...item,
            externalId: item.externalId?.slice(0, 255) ?? null,
            issue:
              item.issue ??
              (outside
                ? `Use uma data entre ${account.openingDate} e ${today}.`
                : null),
          };
        });
        await db.query(
          `
        INSERT INTO finance_import_items(user_id, account_id, batch_id, position, effective_date, amount_cents,
          direction, description, external_id, issuer, issue, status)
        SELECT $1, $2, $3, item.position, item."effectiveDate", item."amountCents", item.direction,
          item.description, item."externalId", item.issuer, item.issue,
          CASE WHEN item.issue IS NULL THEN 'pending' ELSE 'invalid' END
        FROM jsonb_to_recordset($4::jsonb) AS item(position integer, "effectiveDate" date, "amountCents" bigint,
          direction text, description text, "externalId" text, issuer text, issue text)
      `,
          [userId, account.id, id, JSON.stringify(records)],
        );
        await db.query(
          `
        WITH detected AS (
          SELECT i.id, identity.movement FROM finance_import_items i ${identityMatch}
          WHERE i.batch_id = $1 AND i.status = 'pending' AND ${sameIdentity}
        ), linked AS (
          UPDATE finance_import_items i SET status = 'duplicate', movement_id = d.movement
          FROM detected d WHERE i.id = d.id RETURNING i.id, i.movement_id
        )
        INSERT INTO finance_import_decisions(item_id, action, movement_id, reason)
        SELECT id, 'duplicate', movement_id, 'Identificador bancário já conciliado.' FROM linked
      `,
          [id],
        );
        return { id };
      },
    );
  }

  async batches(userId: string, offset: number) {
    const records = await rows(
      this.store.db.manager,
      `
      SELECT b.id, b.account_id AS "accountId", b.filename, b.format, b.created_at AS "createdAt",
        counts.total, counts.pending, counts.invalid
      FROM finance_import_batches b CROSS JOIN LATERAL (
        SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'pending')::int AS pending,
          count(*) FILTER (WHERE status = 'invalid')::int AS invalid
        FROM finance_import_items WHERE batch_id = b.id
      ) counts
      WHERE b.user_id = $1 ORDER BY b.created_at DESC, b.id DESC LIMIT $2 OFFSET $3
    `,
      [userId, pageSize + 1, offset],
    );
    return this.page(records, offset);
  }

  async items(userId: string, batchId: string, offset: number) {
    const db = this.store.db.manager;
    const batch = await owned(
      db,
      'finance_import_batches',
      'id, filename, format, account_id AS "accountId"',
      userId,
      batchId,
    );
    const items = await rows<ImportItem>(
      db,
      `SELECT ${itemFields}
      FROM finance_import_items i ${identityMatch}
      WHERE i.user_id = $1 AND i.batch_id = $2 ORDER BY i.position LIMIT $3 OFFSET $4`,
      [userId, batchId, pageSize + 1, offset],
    );
    return { batch, ...this.page(items, offset) };
  }

  detail(userId: string, id: string, offset: number) {
    return this.store.db.transaction('REPEATABLE READ', async (db) => {
      const item = await this.item(db, userId, id);
      const history = await rows(
        db,
        `SELECT action, movement_id AS "movementId", reason, recorded_at AS "recordedAt"
        FROM finance_import_decisions WHERE item_id = $1 ORDER BY id DESC`,
        [id],
      );
      const candidates =
        item.status !== 'pending'
          ? []
          : await rows(
              db,
              `
        SELECT m.id, m.kind, m.category_id AS "categoryId", m.place_id AS "placeId", m.source,
          m.note, m.created_at AS "createdAt"
        FROM finance_import_items i JOIN finance_movements m ON ${matchingEffect}
        WHERE i.user_id = $1 AND i.id = $2
        ORDER BY (m.id = $3) DESC NULLS LAST,
          (length(coalesce(m.note, '')) > 0 AND strpos(lower(i.description), lower(m.note)) > 0) DESC,
          m.created_at DESC, m.id DESC LIMIT $4 OFFSET $5
      `,
              [userId, id, item.bankMatch, pageSize + 1, offset],
            );
      return { item, history, ...this.page(candidates, offset) };
    });
  }

  resolve(
    userId: string,
    id: string,
    key: string,
    dto: ResolveImportDto,
    today: string,
  ) {
    return this.store.write(
      userId,
      key,
      `import/item/${id}/resolve`,
      dto,
      async (db) => {
        const item = await this.item(db, userId, id);
        if (item.status === 'invalid')
          throw new BadRequestException(
            'O item está indisponível para conciliação.',
          );
        if (item.status !== 'pending') return item;
        const reason = dto.reason?.trim();
        if (dto.action === 'discard') {
          if (!reason)
            throw new BadRequestException('Informe o motivo do descarte.');
          return this.saveDecision(db, userId, id, 'discarded', null, reason);
        }
        if (item.bankMatch) {
          return this.saveDecision(
            db,
            userId,
            id,
            'duplicate',
            item.bankMatch,
            'Identificador bancário já conciliado.',
          );
        }
        if (dto.action === 'duplicate')
          throw new ConflictException(
            'Ainda não há duplicidade bancária confirmada para este item.',
          );
        if (item.bankConflict && (!dto.ignoreBankId || !reason)) {
          throw new ConflictException(
            'O identificador bancário tem dados divergentes. Revise o item e informe um motivo para seguir sem usar esse ID.',
          );
        }
        const ignored = item.bankConflict && dto.ignoreBankId === true;
        if (dto.action === 'link') {
          if (!dto.movementId)
            throw new BadRequestException(
              'Selecione o lançamento correspondente.',
            );
          const [compatible] = await rows(
            db,
            `SELECT m.id FROM finance_import_items i
          JOIN finance_movements m ON ${matchingEffect}
          WHERE i.user_id = $1 AND i.id = $2 AND m.id = $3`,
            [userId, id, dto.movementId],
          );
          if (!compatible)
            throw new ConflictException(
              'O lançamento selecionado mudou ou não corresponde ao item.',
            );
          const [used] = await rows(
            db,
            `SELECT id FROM finance_import_items
          WHERE user_id = $1 AND batch_id = $2 AND movement_id = $3 LIMIT 1`,
            [userId, item.batchId, dto.movementId],
          );
          if (used)
            throw new ConflictException(
              'O lançamento já foi vinculado a outro item deste lote.',
            );
          return this.saveDecision(
            db,
            userId,
            id,
            'linked',
            dto.movementId,
            ignored ? reason : undefined,
            ignored,
          );
        }
        if (!dto.categoryId)
          throw new BadRequestException('Selecione uma categoria.');
        if (!item.effectiveDate || !item.amountCents || !item.direction)
          throw new BadRequestException('Item bancário inválido.');
        const income = item.direction === 'credit';
        const movement = await this.movements.createInTransaction(
          db,
          userId,
          {
            kind: income ? 'income' : 'expense',
            accountId: item.accountId,
            amountCents: Number(item.amountCents),
            effectiveDate: item.effectiveDate,
            categoryId: dto.categoryId,
            placeId: dto.placeId,
            source: dto.source,
            paymentMethod: dto.paymentMethod,
            note: dto.note?.trim() || item.description.slice(0, 500),
          },
          today,
        );
        return this.saveDecision(
          db,
          userId,
          id,
          'created',
          movement.id,
          ignored ? reason : undefined,
          ignored,
        );
      },
    );
  }

  private page<T>(items: T[], offset: number) {
    return {
      items: items.slice(0, pageSize),
      nextOffset: items.length > pageSize ? offset + pageSize : null,
    };
  }

  private async item(db: EntityManager, userId: string, id: string) {
    const [item] = await rows<ImportItem>(
      db,
      `SELECT ${itemFields} FROM finance_import_items i ${identityMatch}
      WHERE i.user_id = $1 AND i.id = $2`,
      [userId, id],
    );
    if (!item) throw new NotFoundException('Item de extrato não encontrado.');
    return item;
  }

  private async saveDecision(
    db: EntityManager,
    userId: string,
    id: string,
    action: 'linked' | 'created' | 'discarded' | 'duplicate',
    movementId: string | null,
    reason?: string,
    ignored = false,
  ) {
    await db.query(
      `UPDATE finance_import_items SET status = $1, movement_id = $2, ignore_external = ignore_external OR $3
      WHERE user_id = $4 AND id = $5`,
      [action, movementId, ignored, userId, id],
    );
    await db.query(
      `INSERT INTO finance_import_decisions(item_id, action, movement_id, reason)
      VALUES ($1, $2, $3, $4)`,
      [id, action, movementId, reason ?? null],
    );
    return this.item(db, userId, id);
  }
}
