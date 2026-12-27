export type Page<T> = { items: T[]; nextOffset: number | null };
export type CsvDelimiter = ',' | ';' | '\t';
export type CsvMapping = {
  delimiter: CsvDelimiter;
  hasHeader: boolean;
  dateFormat: 'ymd' | 'dmy' | 'mdy';
  decimal: 'dot' | 'comma';
  date: number;
  description: number;
  signed?: number;
  credit?: number;
  debit?: number;
  currency?: number;
  externalId?: number;
  issuer?: string;
};
export type OfxStatement = {
  index: number;
  label: string;
  currency: string;
  count: number;
};
export type CsvPreview = {
  format: 'csv';
  columns: string[];
  samples: string[][];
  suggested: Partial<CsvMapping>;
};
export type Preview =
  CsvPreview | { format: 'ofx'; statements: OfxStatement[] };
export type StatementFile = {
  filename: string;
  format: 'csv' | 'ofx';
  content: string;
};
export type Batch = {
  id: string;
  filename: string;
  format: 'csv' | 'ofx';
  accountId: string;
  total: number;
  pending: number;
  invalid: number;
  createdAt: string;
};
export const importStatus = {
  invalid: 'Inválido',
  pending: 'Pendente',
  linked: 'Conciliado',
  created: 'Lançamento criado',
  duplicate: 'Duplicidade reconhecida',
  discarded: 'Descartado',
} as const;
export type ImportItem = {
  id: string;
  position: number;
  status: keyof typeof importStatus;
  amountCents: string | null;
  effectiveDate: string | null;
  direction: 'credit' | 'debit' | null;
  description: string;
  externalId: string | null;
  issue: string | null;
  bankMatch: string | null;
  bankConflict: boolean;
};
export type Candidate = {
  title?: string;
  id: string;
  kind: 'income' | 'expense' | 'transfer';
  categoryId: string | null;
  placeId: string | null;
  source: string | null;
  note: string | null;
  createdAt: string;
};
export type Decision = {
  action: 'linked' | 'created' | 'duplicate' | 'discarded' | 'reopened';
  reason: string | null;
  recordedAt: string;
  movementId: string | null;
};
export type ItemDetail = Page<Candidate> & {
  item: ImportItem;
  history: Decision[];
};
