import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { isUUID } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { DATA_SOURCE } from '../db/db.provider';

type Tables =
  | 'finance_accounts'
  | 'finance_categories'
  | 'finance_places'
  | 'finance_budgets'
  | 'finance_goals'
  | 'finance_import_batches'
  | 'finance_movements';
export const accountFields = `id, name, kind, institution, restricted, restriction,
  opening_cents::text AS "openingCents", opening_date::text AS "openingDate", archived`;
export const categoryFields = 'id, name, kind, archived';
export const placeFields = 'id, name, detail, archived';
export const movementFields = `id, kind, account_id AS "accountId", destination_id AS "destinationId",
  category_id AS "categoryId", place_id AS "placeId", amount_cents::text AS "amountCents",
  effective_date::text AS "effectiveDate", source, payment_method AS "paymentMethod", note,
  adjustment_direction AS "adjustmentDirection", canceled, version, created_at AS "createdAt"`;

export async function rows<T>(
  db: EntityManager,
  sql: string,
  values: unknown[] = [],
): Promise<T[]> {
  return db.query<T[]>(sql, values);
}

export async function owned<T>(
  db: EntityManager,
  table: Tables,
  fields: string,
  userId: string,
  id: string,
): Promise<T> {
  const [record] = await rows<T>(
    db,
    `SELECT ${fields} FROM ${table} WHERE user_id = $1 AND id = $2`,
    [userId, id],
  );
  if (!record) throw new NotFoundException('Registro não encontrado.');
  return record;
}

export function todayIn(timeZone?: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts();
    const date = Object.fromEntries(
      parts.map(({ type, value }) => [type, value]),
    );
    return `${date.year}-${date.month}-${date.day}`;
  } catch {
    throw new BadRequestException('Fuso horário inválido.');
  }
}

export function idempotencyKey(value: string | undefined): string {
  if (!value || !isUUID(value, '4'))
    throw new BadRequestException('Informe um Idempotency-Key UUID v4.');
  return value;
}

@Injectable()
export class FinanceStore {
  constructor(@Inject(DATA_SOURCE) readonly db: DataSource) {}

  async write<T>(
    userId: string,
    key: string,
    target: string,
    payload: object,
    operation: (db: EntityManager) => Promise<T>,
  ): Promise<T> {
    const entries = Object.entries(payload).filter(
      ([, value]) => value !== undefined,
    );
    entries.sort(([a], [b]) => a.localeCompare(b));
    const signature = createHash('sha256')
      .update(JSON.stringify([target, entries]))
      .digest('hex');
    return this.db.transaction(async (db) => {
      // Serialize balance and status changes by owner, including reused request keys.
      const [owner] = await rows(
        db,
        'SELECT id FROM users WHERE id = $1 FOR UPDATE',
        [userId],
      );
      if (!owner) throw new NotFoundException('Usuário não encontrado.');
      const [previous] = await rows<{ signature: string; response: T }>(
        db,
        'SELECT signature, response FROM finance_requests WHERE user_id = $1 AND key = $2',
        [userId, key],
      );
      if (previous) {
        if (previous.signature !== signature) {
          throw new ConflictException(
            'Esta solicitação já foi usada com outros dados.',
          );
        }
        return previous.response;
      }
      const response = await operation(db);
      await db.query(
        'INSERT INTO finance_requests (user_id, key, signature, response) VALUES ($1, $2, $3, $4)',
        [userId, key, signature, JSON.stringify(response)],
      );
      return response;
    });
  }
}
