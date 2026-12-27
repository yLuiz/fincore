import type { Account, Category, Movement, MovementDetail } from './types';
import type {
  Batch,
  ImportItem,
  Decision,
  CsvMapping,
  StatementFile,
  CsvDelimiter,
} from './importTypes';
import {
  decodeStatement,
  previewCsv,
  parseCsv,
  ofxStatements,
  parseOfx,
} from './statementParser.ts';

type Row = Omit<ImportItem, 'bankMatch' | 'bankConflict'> & {
  issuer: string | null;
  history: Decision[];
};
type LocalBatch = Omit<Batch, 'total' | 'pending' | 'invalid'> & {
  rows: Row[];
};
export type ImportState = {
  seq: number;
  accounts: Account[];
  categories: Category[];
  movements: MovementDetail[];
  imports?: LocalBatch[];
};
type Upload = StatementFile & {
  accountId: string;
  csv?: CsvMapping;
  statement?: number;
  delimiter?: CsvDelimiter;
  hasHeader?: boolean;
};
function summary({ rows, ...batch }: LocalBatch) {
  return {
    ...batch,
    total: rows.length,
    pending: rows.filter((r) => r.status === 'pending').length,
    invalid: rows.filter((r) => r.status === 'invalid').length,
  };
}
function page<T>(rows: T[], offset: number) {
  return {
    items: rows.slice(offset, offset + 40),
    nextOffset: offset + 40 < rows.length ? offset + 40 : null,
  };
}
export function preview(file: Upload) {
  const text = decodeStatement(file.content);
  if (file.format === 'csv')
    return {
      format: 'csv',
      ...previewCsv(text, file.delimiter, file.hasHeader),
    };
  return {
    format: 'ofx',
    statements: ofxStatements(text).map(
      ({ label, currency, transactions }, i) => ({
        label,
        currency,
        index: i,
        count: transactions.length,
      }),
    ),
  };
}
function same(a: Row, b: Row) {
  return (
    a.direction === b.direction &&
    a.amountCents === b.amountCents &&
    a.effectiveDate === b.effectiveDate
  );
}
function matches(row: Row, m: Movement, account: string) {
  if (
    m.canceled ||
    m.kind === 'adjustment' ||
    m.effectiveDate !== row.effectiveDate ||
    m.amountCents !== row.amountCents
  )
    return false;
  if (row.direction === 'credit')
    return m.kind === 'transfer'
      ? m.destinationId === account
      : m.kind === 'income' && m.accountId === account;
  return (
    m.accountId === account && (m.kind === 'expense' || m.kind === 'transfer')
  );
}
function detail(s: ImportState, id: string) {
  const batch = s.imports?.find((b) => b.rows.some((r) => r.id === id));
  const row = batch?.rows.find((r) => r.id === id);
  if (!batch || !row) throw new Error('Item não encontrado.');
  const account = batch.accountId;
  const candidates = s.movements.filter(({ movement }) =>
    matches(row, movement, account),
  );
  const prior = row.externalId
    ? s.imports
        ?.filter((b) => b.accountId === account)
        .flatMap((b) => b.rows)
        .filter(
          (r) =>
            r.externalId === row.externalId &&
            r.issuer === row.issuer &&
            (r.status === 'created' || r.status === 'linked'),
        )
    : undefined;
  const bankMatch =
    prior?.find(
      (r) =>
        same(r, row) &&
        candidates.some((c) => c.movement.id === r.history[0]?.movementId),
    )?.history[0].movementId ?? null;
  return {
    row,
    account,
    candidates,
    bankMatch,
    bankConflict: !!prior?.length && !bankMatch,
  };
}
export function readImports(s: ImportState, path: string) {
  const [route, query] = path.split('?');
  const [, , group, id] = route.split('/');
  const offset = Number(new URLSearchParams(query).get('offset') || 0);
  if (!group) return page((s.imports ?? []).map(summary), offset);
  if (group === 'items') {
    const { row, candidates, bankMatch, bankConflict } = detail(s, id);
    return {
      item: { ...row, bankMatch, bankConflict },
      history: row.history,
      ...page(
        candidates.map(({ movement, history }) => ({
          ...movement,
          createdAt: history[history.length - 1].recordedAt,
        })),
        offset,
      ),
    };
  }
  const batch = s.imports?.find((b) => b.id === group);
  if (!batch) throw new Error('Lote não encontrado.');
  return { batch: summary(batch), ...page(batch.rows, offset) };
}
export function prepare(s: ImportState, file: Upload) {
  const account = s.accounts.find(
    (a) => a.id === file.accountId && !a.archived,
  );
  if (!account) throw new Error('Selecione uma conta ativa.');
  const text = decodeStatement(file.content);
  const statement =
    file.format === 'ofx'
      ? ofxStatements(text)[file.statement ?? 0]
      : undefined;
  if (!statement && !file.csv)
    throw new Error('Confira a conta ou o mapeamento do arquivo.');
  const source = statement ? parseOfx(statement) : parseCsv(text, file.csv!);
  if (!source.length) throw new Error('Nenhuma movimentação encontrada.');
  const rows: Row[] = source.map((r) => {
    const issue =
      r.issue ??
      (r.effectiveDate && r.effectiveDate < account.openingDate
        ? 'Data anterior à abertura da conta no FinCore.'
        : null);
    return {
      ...r,
      issue,
      id: String(++s.seq),
      status: issue ? 'invalid' : 'pending',
      history: [],
    };
  });
  const batches = (s.imports ??= []);
  const previous = batches.find(
    (b) =>
      b.accountId === account.id &&
      rows.length === b.rows.length &&
      rows.every((r, i) => {
        const old = b.rows[i];
        return (
          same(r, old) &&
          r.description === old.description &&
          r.externalId === old.externalId &&
          r.issuer === old.issuer &&
          r.issue === old.issue
        );
      }),
  );
  if (previous) return { id: previous.id };
  const id = String(++s.seq);
  batches.unshift({
    id,
    rows,
    accountId: account.id,
    filename: file.filename,
    format: file.format,
    createdAt: new Date().toISOString(),
  });
  return { id };
}
export function resolve(
  s: ImportState,
  id: string,
  body: object,
  now: string,
  post: (draft: object) => void,
) {
  const { row, account, candidates, bankConflict, bankMatch } = detail(s, id);
  const data = body as Partial<Movement> & {
    action: string;
    reason?: string;
    ignoreBankId?: boolean;
  };
  if (row.status !== 'pending') throw new Error('Item já revisado.');
  const reason = data.reason?.trim() || null;
  let movementId: string | null = null;
  if (data.action === 'discard') {
    if (!reason) throw new Error('Informe o motivo.');
    row.status = 'discarded';
  } else if (data.action === 'duplicate' && bankMatch) {
    row.status = 'duplicate';
    movementId = bankMatch;
  } else {
    if (bankMatch || (bankConflict && (!data.ignoreBankId || !reason)))
      throw new Error('Revise o identificador bancário.');
    if (data.action === 'link') {
      const candidate = candidates.find(
        (c) => c.movement.id === (body as { movementId: string }).movementId,
      );
      if (!candidate) throw new Error('Lançamento incompatível.');
      movementId = candidate.movement.id;
      row.status = 'linked';
    } else if (data.action === 'create') {
      if (!row.effectiveDate || row.effectiveDate > now)
        throw new Error('Aguarde a data da movimentação.');
      if (!s.categories.some((c) => c.id === data.categoryId && !c.archived))
        throw new Error('Selecione uma categoria ativa.');
      post({
        accountId: account,
        kind: row.direction === 'credit' ? 'income' : 'expense',
        title: row.description,
        amountCents: Number(row.amountCents),
        effectiveDate: row.effectiveDate,
        categoryId: data.categoryId,
        paymentMethod: data.paymentMethod,
        source: data.source,
        placeId: data.placeId,
        note: data.note,
      });
      movementId = s.movements[0].movement.id;
      row.status = 'created';
    } else throw new Error('Revise a decisão.');
  }
  row.history.push({
    action: row.status,
    reason,
    movementId,
    recordedAt: new Date().toISOString(),
  });
}
