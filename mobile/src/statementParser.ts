// Mobile adaptation of api/src/finance/statement-parser.ts. No Node or Nest runtime.
import { parse } from 'csv-parse/browser/esm/sync';
import { toByteArray } from 'base64-js';
import type {
  CsvMapping as CsvMappingDto,
  CsvDelimiter as Delimiter,
} from './importTypes';
type DateFormat = CsvMappingDto['dateFormat'];
type Decimal = CsvMappingDto['decimal'];
const delimiters: Delimiter[] = [',', ';', '\t'];
const maxRows = 5000;
export type StatementRow = {
  position: number;
  effectiveDate: string | null;
  amountCents: string | null;
  direction: 'credit' | 'debit' | null;
  description: string;
  externalId: string | null;
  issuer: string | null;
  issue: string | null;
};
type CsvRecord = { record: string[]; info: { lines: number; error?: Error } };

export function decodeStatement(content: string) {
  if (!content || content.length > 1398104)
    throw new Error('Selecione um extrato de até 1 MiB.');
  const bytes = toByteArray(content);
  if (!bytes.length || bytes.length > 1048576)
    throw new Error('Arquivo vazio ou maior que 1 MiB.');
  let text = '';
  if (
    (bytes[0] === 255 && bytes[1] === 254) ||
    (bytes[0] === 254 && bytes[1] === 255)
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    for (let i = 2; i < bytes.length; i += 2)
      text += String.fromCharCode(view.getUint16(i, bytes[0] === 255));
  } else {
    text = new TextDecoder().decode(bytes);
    if (text.includes('\ufffd')) {
      const win = '€\ufffd‚ƒ„…†‡ˆ‰Š‹Œ\ufffdŽ\ufffd\ufffd‘’“”•–—˜™š›œ\ufffdžŸ';
      text = '';
      for (const byte of bytes)
        text +=
          byte >= 128 && byte < 160
            ? win[byte - 128]
            : String.fromCharCode(byte);
    }
  }
  if (/[\0\ufffd]/.test(text)) throw new Error('Codificação inválida.');
  return text.replace(/^\ufeff/, '');
}

function csvTable(text: string, delimiter: Delimiter) {
  const errors: { position: number; issue: string }[] = [];
  // The sync typings omit the record wrapper returned with info enabled.
  const records = parse(text, {
    delimiter,
    bom: true,
    info: true,
    relax_column_count: true,
    skip_empty_lines: true,
    skip_records_with_error: true,
    on_skip: (error) => {
      errors.push({
        position: Number(error?.lines) || 1,
        issue: 'A linha contém aspas ou campos inválidos.',
      });
    },
  }) as unknown as CsvRecord[];
  if (records.length + errors.length > maxRows + 1)
    throw new Error('O extrato deve ter até 5.000 registros.');
  return { records, errors };
}

const headerAliases = {
  date: [
    'data',
    'date',
    'data do lancamento',
    'data lancamento',
    'data movimento',
    'data mov',
    'dtposted',
    'data da transacao',
  ],
  description: [
    'descricao',
    'description',
    'historico',
    'memo',
    'name',
    'lancamento',
    'detalhes',
  ],
  signed: ['valor', 'value', 'amount', 'trnamt', 'valor transacao'],
  credit: ['credito', 'credit', 'entrada', 'valor credito'],
  debit: ['debito', 'debit', 'saida', 'valor debito'],
  currency: ['moeda', 'currency', 'curdef'],
  externalId: [
    'id',
    'fitid',
    'id externo',
    'identificador',
    'transaction id',
    'documento',
  ],
};

function normalizedLabel(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .replace(/[_-]+/g, ' ');
}

export function previewCsv(
  text: string,
  inputDelimiter?: Delimiter,
  hasHeader = true,
) {
  // Count columns in the parsed header, respecting quoted delimiters.
  const choices = inputDelimiter ? [inputDelimiter] : delimiters;
  let best:
    | {
        delimiter: Delimiter;
        table: ReturnType<typeof csvTable>;
        score: number;
      }
    | undefined;
  for (const delimiter of choices) {
    try {
      const table = csvTable(text, delimiter);
      const width = table.records[0]?.record.length ?? 0;
      const consistent = table.records
        .slice(0, 12)
        .filter(({ record }) => record.length === width).length;
      const score =
        (width > 1 ? 1000 : 0) +
        consistent * 10 +
        width -
        Math.min(table.errors.length, 10);
      if (!best || score > best.score) best = { delimiter, table, score };
    } catch (error) {
      if (inputDelimiter) throw error;
    }
  }
  const first = best?.table.records[0];
  if (!best || !first || first.record.length < 2 || first.record.length > 100) {
    throw new Error(
      'Identifique um CSV com 2 a 100 colunas e até 5.000 registros.',
    );
  }
  const columns = first.record.map((value, index) =>
    hasHeader && value.trim()
      ? value.trim().slice(0, 120)
      : `Coluna ${index + 1}`,
  );
  const samples = best.table.records
    .slice(hasHeader ? 1 : 0, hasHeader ? 9 : 8)
    .map(({ record }) => record);
  const suggested: Partial<CsvMappingDto> = {
    delimiter: best.delimiter,
    hasHeader,
  };
  if (hasHeader) {
    for (const [field, aliases] of Object.entries(headerAliases) as [
      keyof typeof headerAliases,
      string[],
    ][]) {
      const index = columns.findIndex((label) =>
        aliases.includes(normalizedLabel(label)),
      );
      if (index >= 0) suggested[field] = index;
    }
  }
  const dates = samples.map(
    (record) => record[suggested.date ?? 0]?.trim() ?? '',
  );
  suggested.dateFormat = dates.some((value) => /^\d{4}[-/]/.test(value))
    ? 'ymd'
    : dates.some((value) => /^\d{1,2}[-/](1[3-9]|2\d|3[01])[-/]/.test(value))
      ? 'mdy'
      : 'dmy';
  const amounts = samples.flatMap((record) =>
    [suggested.signed, suggested.credit, suggested.debit]
      .filter((index): index is number => index !== undefined)
      .map((index) => record[index]?.trim() ?? ''),
  );
  suggested.decimal = amounts.some((value) => /,\d{1,2}$/.test(value))
    ? 'comma'
    : amounts.some((value) => /\.\d{1,2}$/.test(value))
      ? 'dot'
      : best.delimiter === ';'
        ? 'comma'
        : 'dot';
  return {
    columns,
    samples: samples
      .slice(0, 3)
      .map((record) => record.map((value) => value.slice(0, 120))),
    suggested,
  };
}

function calendarDate(value: string, format: DateFormat): string | null {
  const parts = (
    format === 'ymd'
      ? /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/
      : /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/
  ).exec(value.trim());
  if (!parts) return null;
  const [year, month, day] = (
    format === 'ymd'
      ? parts.slice(1)
      : format === 'dmy'
        ? [parts[3], parts[2], parts[1]]
        : [parts[3], parts[1], parts[2]]
  ).map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    !year ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  )
    return null;
  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
}

function monetary(value: string, decimal: Decimal): bigint | null {
  const separator = decimal === 'comma' ? ',' : '.';
  const grouping = decimal === 'comma' ? '.' : ',';
  const normalized = value.trim().replace(/^([+-]?)\s*R\$\s*/i, '$1');
  const match = new RegExp(
    `^([+-]?)(\\d+|\\d{1,3}(?:[${grouping}]\\d{3})+)(?:[${separator}](\\d{1,2}))?$`,
  ).exec(normalized);
  if (!match) return null;
  const digits = (
    match[2].replaceAll(grouping, '') + (match[3] ?? '').padEnd(2, '0')
  ).replace(/^0+(?=\d)/, '');
  if (digits.length > 16) return null;
  const cents = BigInt(digits) * (match[1] === '-' ? -1n : 1n);
  return cents > BigInt(Number.MAX_SAFE_INTEGER) ||
    cents < -BigInt(Number.MAX_SAFE_INTEGER)
    ? null
    : cents;
}

function isReal(currency: string) {
  return ['BRL', 'R$', '986', 'REAL', 'REAIS'].includes(
    currency.trim().toUpperCase(),
  );
}

function parsedRow(
  position: number,
  effectiveDate: string | null,
  signed: bigint | null,
  description: string,
  externalId: string | null,
  issuer: string | null,
  issue: string | null,
): StatementRow {
  return {
    position,
    effectiveDate,
    amountCents: signed ? String(signed < 0n ? -signed : signed) : null,
    direction: signed ? (signed < 0n ? 'debit' : 'credit') : null,
    description,
    externalId,
    issuer,
    issue:
      issue ??
      (!effectiveDate
        ? 'Data inválida.'
        : !signed
          ? 'Valor inválido ou igual a zero.'
          : externalId && externalId.length > 255
            ? 'Identificador bancário excede 255 caracteres.'
            : null),
  };
}

export function parseCsv(text: string, map: CsvMappingDto): StatementRow[] {
  const { records, errors } = csvTable(text, map.delimiter);
  const width = records[0]?.record.length ?? 0;
  const signedMode = map.signed != null;
  const columnIndexes = [
    map.date,
    map.description,
    map.signed,
    map.credit,
    map.debit,
    map.currency,
    map.externalId,
  ].filter((index) => index != null);
  if (
    width < 2 ||
    width > 100 ||
    columnIndexes.some((index) => index >= width) ||
    new Set(columnIndexes).size !== columnIndexes.length ||
    (signedMode
      ? map.credit != null || map.debit != null
      : map.credit == null || map.debit == null)
  ) {
    throw new Error(
      'Mapeie colunas distintas e escolha valor com sinal ou colunas de crédito e débito.',
    );
  }
  const issuer = map.issuer?.trim().replace(/\s+/g, ' ').toLowerCase();
  const rows = new Map<number, StatementRow>();
  for (const { record, info } of records.slice(map.hasHeader ? 1 : 0)) {
    let signed: bigint | null;
    if (map.signed != null)
      signed = monetary(record[map.signed] ?? '', map.decimal);
    else {
      const creditText = record[map.credit!] ?? '';
      const debitText = record[map.debit!] ?? '';
      const credit = creditText.trim() ? monetary(creditText, map.decimal) : 0n;
      const debit = debitText.trim() ? monetary(debitText, map.decimal) : 0n;
      signed =
        credit == null ||
        debit == null ||
        credit < 0n ||
        (credit !== 0n && debit !== 0n)
          ? null
          : credit !== 0n
            ? credit
            : debit > 0n
              ? -debit
              : debit;
    }
    const issue =
      info.error || record.length !== width
        ? 'A linha tem quantidade de colunas diferente da configuração.'
        : map.currency != null && !isReal(record[map.currency] ?? '')
          ? 'A moeda precisa ser BRL.'
          : null;
    rows.set(
      info.lines,
      parsedRow(
        info.lines,
        calendarDate(record[map.date] ?? '', map.dateFormat),
        signed,
        record[map.description] ?? '',
        map.externalId != null ? record[map.externalId]?.trim() || null : null,
        issuer ? `csv:${issuer}` : null,
        issue,
      ),
    );
  }
  for (const { position, issue } of errors)
    rows.set(position, parsedRow(position, null, null, '', null, null, issue));
  if (rows.size > maxRows)
    throw new Error('O extrato deve ter até 5.000 registros.');
  return [...rows.values()].sort((a, b) => a.position - b.position);
}

function ofxValue(content: string, tag: string) {
  const value =
    new RegExp(`<${tag}\\b[^<>]*>([^<]*)`, 'i').exec(content)?.[1].trim() ?? '';
  return value.replace(
    /&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi,
    (match, entity: string) => {
      const named: Record<string, string> = {
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        apos: "'",
      };
      if (entity[0] !== '#') return named[entity.toLowerCase()] ?? match;
      const code =
        entity[1].toLowerCase() === 'x'
          ? parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : match;
    },
  );
}

type OfxStatement = {
  currency: string;
  label: string;
  issuer: string | null;
  transactions: string[];
};

function ofxBlocks(text: string, names: string[]) {
  const blocks: { type: string; content: string }[] = [];
  const tags = new RegExp(`<(\\/?)(${names.join('|')})\\b[^<>]*>`, 'gi');
  let open: { type: string; contentStart: number } | undefined;
  for (const token of text.matchAll(tags)) {
    const type = token[2].toUpperCase();
    if (!token[1] && !open && token[0].endsWith('/>')) {
      blocks.push({ type, content: '' });
    } else if (!token[1] && !open) {
      open = { type, contentStart: token.index + token[0].length };
    } else if (token[1] && open?.type === type) {
      blocks.push({
        type,
        content: text.slice(open.contentStart, token.index),
      });
      open = undefined;
    } else {
      throw new Error(
        'O OFX contém uma seção bancária incompleta ou inválida.',
      );
    }
  }
  if (open) throw new Error('O OFX contém uma seção bancária incompleta.');
  return blocks;
}

function stripOfxComments(text: string) {
  const parts: string[] = [];
  let offset = 0;
  let start = text.indexOf('<!--');
  while (start !== -1) {
    const end = text.indexOf('-->', start + 4);
    if (end === -1) throw new Error('O OFX contém um comentário incompleto.');
    parts.push(text.slice(offset, start));
    offset = end + 3;
    start = text.indexOf('<!--', offset);
  }
  parts.push(text.slice(offset));
  return parts.join('');
}

export function ofxStatements(text: string): OfxStatement[] {
  const body = stripOfxComments(text);
  if (!/<OFX\b[^<>]*>/i.test(body) || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(body)) {
    throw new Error('Selecione um arquivo OFX bancário válido.');
  }
  const organization = ofxValue(body, 'ORG');
  const fiId = ofxValue(body, 'FID');
  const statements: OfxStatement[] = [];
  for (const { type, content: statement } of ofxBlocks(body, [
    'STMTRS',
    'CCSTMTRS',
  ])) {
    const account = ofxValue(statement, 'ACCTID');
    const bank = ofxValue(statement, 'BANKID');
    const branch = ofxValue(statement, 'BRANCHID');
    const accountType = ofxValue(statement, 'ACCTTYPE');
    const currency = ofxValue(statement, 'CURDEF');
    const identity =
      account && (bank || fiId || organization)
        ? 'ofx:' +
          JSON.stringify([
            type,
            bank || fiId || organization,
            branch,
            account.slice(-4),
            accountType,
          ])
        : null;
    const transactions = ofxBlocks(statement, ['BANKTRANLIST']).flatMap(
      (list) =>
        ofxBlocks(list.content, ['STMTTRN']).map((block) => block.content),
    );
    if (transactions.length > maxRows || statements.length >= maxRows)
      throw new Error('O extrato deve ter até 5.000 registros por conta.');
    const index = statements.length + 1;
    const kind = type.toUpperCase() === 'CCSTMTRS' ? 'Cartão' : 'Conta';
    statements.push({
      currency,
      issuer: identity,
      label: account
        ? `${kind} ${index} · final ${account.slice(-4)}`
        : `${kind} ${index}`,
      transactions,
    });
  }
  if (!statements.length)
    throw new Error(
      'O OFX não contém extratos de conta ou de cartão reconhecidos.',
    );
  return statements;
}

export function parseOfx(statement: OfxStatement) {
  return statement.transactions.map((transaction, index) => {
    const posted =
      /^(\d{4})(\d{2})(\d{2})(?:\d{6}(?:\.\d+)?(?:\[[^\]]*\])?)?$/.exec(
        ofxValue(transaction, 'DTPOSTED'),
      );
    const date = posted ? calendarDate(posted.slice(1).join('-'), 'ymd') : null;
    const name = ofxValue(transaction, 'NAME');
    const memo = ofxValue(transaction, 'MEMO');
    const currency = ofxValue(transaction, 'CURSYM') || statement.currency;
    return parsedRow(
      index + 1,
      date,
      monetary(ofxValue(transaction, 'TRNAMT'), 'dot'),
      name && memo && name !== memo ? `${name} · ${memo}` : name || memo,
      ofxValue(transaction, 'FITID') || null,
      statement.issuer,
      isReal(currency) ? null : 'A moeda precisa ser BRL.',
    );
  });
}
