import type { FinanceApi } from './api';
import type {
  Schedule,
  Upcoming,
  Account,
  Category,
  Place,
  Movement,
  MovementDetail,
  Goal,
  GoalEntry,
  Budget,
  BudgetAllocation,
} from './types';

export type AlertRow = {
  manual?: boolean;
  id: string;
  pkg: string;
  at: number;
  amount: number;
  merchant: string;
  card: string;
  method: string;
  kind: 'income' | 'expense';
  strong: boolean;
  auto: boolean;
};
export type AlertRule = {
  accountId: string;
  categoryId: string;
  paymentMethod: string;
};
export type AlertMemory = {
  rules: Record<string, AlertRule>;
  handled: Record<string, number>;
};
type State = {
  alerts?: AlertMemory;
  version: 1;
  seq: number;
  accounts: Account[];
  categories: Category[];
  places: Place[];
  movements: MovementDetail[];
  series: Series[];
  budgets: Budget[];
  goals: Goal[];
  entries: Record<string, GoalEntry[]>;
};
type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};
const key = 'fincore.local';
function empty(): State {
  return {
    version: 1,
    seq: 0,
    accounts: [],
    categories: [],
    places: [],
    movements: [],
    series: [],
    budgets: [],
    goals: [],
    entries: {},
  };
}
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
function find<T extends { id: string }>(list: T[], id: string) {
  const item = list.find((x) => x.id === id);
  check(item, 'Registro não encontrado.');
  return item;
}
function sum(values: string[]) {
  return values.reduce((s, v) => s + BigInt(v), 0n);
}
function positive(value: bigint) {
  return value > 0n ? value : 0n;
}
function cents(value: unknown) {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value > 0,
    'Informe um valor positivo.',
  );
  return String(value);
}
function overview(s: State) {
  const balances = new Map(
    s.accounts.map((a) => [a.id, BigInt(a.openingCents)]),
  );
  function add(id: string, n: bigint) {
    balances.set(id, balances.get(id)! + n);
  }
  for (const { movement: m } of s.movements) {
    if (m.canceled) continue;
    const amount = BigInt(m.amountCents);
    add(
      m.accountId,
      m.kind === 'income' || m.adjustmentDirection === 'credit'
        ? amount
        : -amount,
    );
    if (m.kind === 'transfer') add(m.destinationId!, amount);
  }
  let total = 0n,
    restricted = 0n,
    reserved = 0n;
  const accounts = s.accounts.map((a) => {
    const balance = balances.get(a.id)!;
    const held = sum(
      s.goals.filter((g) => g.accountId === a.id).map((g) => g.reservedCents),
    );
    check(
      !held || !a.restricted,
      'Uma conta com reservas não pode ter uso restrito.',
    );
    check(
      !a.archived || balance === 0n,
      'Zere o saldo antes de arquivar a conta.',
    );
    total += balance;
    reserved += held;
    if (a.restricted) restricted += balance;
    return {
      ...a,
      balanceCents: String(balance),
      reservedCents: String(held),
      availableCents: String(balance - held),
    };
  });
  return {
    accounts,
    totalCents: String(total),
    restrictedCents: String(restricted),
    reservedCents: String(reserved),
    freeCents: String(total - restricted - reserved),
  };
}
type Series = Schedule & {
  id: string;
  template: Input;
  settled: Record<number, boolean>;
  edits: { from: number; single: boolean; amountCents: number; note: string }[];
};

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

// Always anchor to the original day, so Jan 31 -> Feb 28 -> Mar 31.
function occurrence(r: Series, index: number): Upcoming | undefined {
  if (r.count !== undefined && index >= r.count) return;
  const t = r.template;
  const d = new Date(t.effectiveDate);
  if (r.frequency === 'weekly' || r.frequency === 'fortnight') {
    d.setUTCDate(d.getUTCDate() + index * (r.frequency === 'weekly' ? 7 : 15));
  } else {
    const day = d.getUTCDate();
    d.setUTCMonth(
      d.getUTCMonth() + index * (r.frequency === 'annual' ? 12 : 1) + 1,
      0,
    );
    d.setUTCDate(Math.min(day, d.getUTCDate()));
  }
  if (d.getUTCFullYear() > 9999) return;
  const date = d.toISOString().slice(0, 10);
  if (r.until && date > r.until) return;
  const edit = r.edits.findLast(
    (e) => e.from === index || (!e.single && e.from < index),
  );
  const amount = r.installments
    ? Math.floor(t.amountCents / r.count!) +
      Number(index < t.amountCents % r.count!)
    : t.amountCents;
  const label = r.installments
    ? 'Parcela ' + (index + 1) + '/' + r.count
    : {
        weekly: 'Semanal',
        fortnight: 'Quinzenal',
        monthly: 'Mensal',
        annual: 'Anual',
      }[r.frequency] + (r.count ? ' · ' + (index + 1) + '/' + r.count : '');
  return {
    id: r.id,
    index,
    date,
    label,
    amountCents: edit?.amountCents ?? amount,
    title: t.title,
    note: edit?.note ?? t.note ?? t.source ?? '',
    accountId: t.accountId,
    categoryId: t.categoryId!,
    kind: t.kind as 'income' | 'expense',
    manual: r.manual,
  };
}

function* outstanding(r: Series) {
  for (let i = 0; ; i++) {
    const item = occurrence(r, i);
    if (!item) return;
    if (!r.settled[i]) yield item;
  }
}

function post(s: State, r: Series, item: Upcoming) {
  update(s, '/movements', {
    ...r.template,
    amountCents: item.amountCents,
    note: item.note === r.template.source ? r.template.note : item.note,
    effectiveDate: item.date,
    repeatLabel: item.label,
    budgetAllocations:
      item.index === 0 ? r.template.budgetAllocations : undefined,
  });
  r.settled[item.index] = true;
}

function settle(s: State, now: string) {
  let changed = false;
  for (const r of s.series) {
    if (r.manual) continue;
    for (const item of outstanding(r)) {
      if (item.date > now) break;
      post(s, r, item);
      changed = true;
    }
  }
  return changed;
}

function read(s: State, path: string, now: string) {
  const [route, query] = path.split('?'),
    [, kind, id, action] = route.split('/');
  const q = new URLSearchParams(query);
  switch (kind) {
    case 'forecast': {
      const through = q.get('through') || now;
      check(
        validDate(through) && through >= now,
        'Escolha hoje ou uma data futura.',
      );
      const current = overview(s).totalCents;
      let projected = BigInt(current);
      const items: Upcoming[] = [];
      for (const r of s.series) {
        let first = true;
        for (const item of outstanding(r)) {
          if (item.date > through) {
            if (first) items.push(item);
            break;
          }
          first = false;
          items.push(item);
          projected +=
            BigInt(item.amountCents) * (item.kind === 'income' ? 1n : -1n);
        }
      }
      return {
        current,
        projected: String(projected),
        today: now,
        items: items.sort((a, b) => a.date.localeCompare(b.date)),
      };
    }
    case 'alerts':
      return s.alerts ?? { rules: {}, handled: {} };
    case 'overview':
      return overview(s);
    case 'categories':
    case 'places':
      return s[kind];
    case 'goals':
      return action === 'history' ? s.entries[id] : s.goals;
    case 'budgets':
      return s.budgets
        .filter((b) => b.month === q.get('month'))
        .map((b) => {
          const spent = sum(
            s.movements.flatMap((d) =>
              d.movement.canceled
                ? []
                : d.allocations
                    .filter((a) => a.budgetId === b.id)
                    .map((a) => a.amountCents),
            ),
          );
          const left = BigInt(b.limitCents) - spent;
          return {
            ...b,
            spentCents: String(spent),
            remainingCents: String(positive(left)),
            exceededCents: String(positive(-left)),
          };
        });
    case 'movements': {
      if (id)
        return find(
          s.movements.map((d) => ({ ...d, id: d.movement.id })),
          id,
        );
      const account = q.get('accountId');
      const items = s.movements
        .map((d) => d.movement)
        .filter(
          (m) =>
            (!m.canceled || q.get('includeCanceled') === 'true') &&
            (!account ||
              account === m.accountId ||
              account === m.destinationId) &&
            (!q.get('from') || m.effectiveDate >= q.get('from')!) &&
            (!q.get('to') || m.effectiveDate <= q.get('to')!) &&
            (!q.get('kind') || m.kind === q.get('kind')) &&
            (!q.get('categoryId') || m.categoryId === q.get('categoryId')) &&
            (!q.get('placeId') || m.placeId === q.get('placeId')),
        )
        .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))
        .map((m) => ({
          ...m,
          direction:
            m.kind === 'transfer'
              ? account
                ? account === m.accountId
                  ? 'debit'
                  : 'credit'
                : null
              : m.kind === 'adjustment'
                ? m.adjustmentDirection
                : m.kind === 'income'
                  ? 'credit'
                  : 'debit',
        }));
      const subtotal = (type: string) =>
        sum(
          items
            .filter((m) => !m.canceled && m.kind === type)
            .map((m) => m.amountCents),
        );
      const income = subtotal('income'),
        expense = subtotal('expense');
      return {
        items,
        nextOffset: null,
        incomeCents: String(income),
        expenseCents: String(expense),
        netCents: String(income - expense),
      };
    }
    default:
      throw new Error('Consulta indisponível no modo local.');
  }
}
type Input = Omit<Movement, 'amountCents'> & {
  name: string;
  amountCents: number;
  expectedVersion: number;
  action: string;
  budgetAllocations?: { budgetId: string; amountCents: number }[];
};
function update(s: State, path: string, body: object, now = today()) {
  const [, kind, id, action] = path.split('/');
  const data = body as Input;
  if (kind === 'alerts') {
    const memory = (s.alerts ??= { rules: {}, handled: {} });
    if (id === 'forget') {
      memory.rules = {};
      return;
    }
    const { ids, rule, movement, at } = body as {
      ids: string[];
      rule?: string;
      movement?: Input;
      at: number;
    };
    check(ids.length && Number.isFinite(at), 'Notificação inválida.');
    if (ids.every((key) => Object.hasOwn(memory.handled, key))) return;
    check(
      !ids.some((key) => Object.hasOwn(memory.handled, key)),
      'Um aviso já foi revisado. Atualize a fila.',
    );
    if (movement) {
      check(
        ['income', 'expense'].includes(movement.kind) &&
          validDate(movement.effectiveDate) &&
          movement.effectiveDate <= now,
        'Revise o tipo e a data.',
      );
      check(
        !find(s.categories, movement.categoryId!).archived,
        'Categoria arquivada.',
      );
      update(s, '/movements', movement, now);
      if (rule)
        memory.rules[rule] = {
          accountId: movement.accountId,
          categoryId: movement.categoryId!,
          paymentMethod: movement.paymentMethod ?? '',
        };
    }
    for (const key of ids) memory.handled[key] = at;
    return;
  }
  const uid = id || String(++s.seq),
    recordedAt = new Date().toISOString();
  if (kind === 'series') {
    if (!id) {
      const { schedule, ...template } = body as Input & { schedule: Schedule };
      const { count, until, frequency, installments } = schedule;
      check(
        ['weekly', 'fortnight', 'monthly', 'annual'].includes(frequency),
        'Frequência inválida.',
      );
      check(
        data.kind === 'expense' || data.kind === 'income',
        'Tipo inválido.',
      );
      check(validDate(data.effectiveDate), 'Data inválida.');
      check(
        count === undefined || (Number.isSafeInteger(count) && count >= 1),
        'Informe a quantidade.',
      );
      check(
        !until || (validDate(until) && until >= data.effectiveDate && !count),
        'Confira a data final.',
      );
      check(
        !installments ||
          (data.kind === 'expense' &&
            frequency === 'monthly' &&
            count &&
            count >= 2 &&
            data.amountCents >= count),
        'Confira o total e o número de parcelas.',
      );
      const r: Series = {
        ...schedule,
        template,
        id: uid,
        edits: [],
        settled: {},
      };
      cents(data.amountCents);
      // Validate the draft using the same rules without posting it.
      post({ ...s, movements: [] }, r, occurrence(r, 0)!);
      r.settled = {};
      s.series.push(r);
    } else {
      const r = find(s.series, id);
      const { index, scope } = body as {
        index: number;
        scope: 'one' | 'next' | 'all';
      };
      check(
        Number.isSafeInteger(index) && index >= 0 && !r.settled[index],
        'Ocorrência indisponível.',
      );
      const item = occurrence(r, index);
      check(item, 'Ocorrência indisponível.');
      const from = scope === 'all' ? 0 : index;
      if (action === 'confirm') {
        check(r.manual && item.date <= now, 'Ainda não chegou a data.');
        post(s, r, item);
      } else {
        check(['one', 'next', 'all'].includes(scope), 'Selecione o alcance.');
        if (action === 'cancel') {
          if (scope === 'one') r.settled[index] = true;
          else {
            // Preserve installment divisor and numbering when ending early.
            if (from === 0) s.series.splice(s.series.indexOf(r), 1);
            else r.until = occurrence(r, from - 1)!.date;
          }
        } else {
          check(action === 'edit', 'Operação inválida.');
          cents(data.amountCents);
          if (from === 0)
            check(
              sum(
                (r.template.budgetAllocations ?? []).map((a) =>
                  String(a.amountCents),
                ),
              ) <= BigInt(data.amountCents),
              'Valor menor que a atribuição ao orçamento.',
            );
          r.edits.push({
            from,
            single: scope === 'one',
            amountCents: data.amountCents,
            note: data.note ?? '',
          });
        }
      }
    }
    return;
  }
  if (kind === 'movements') {
    const previous = id
      ? s.movements.find((d) => d.movement.id === id)
      : undefined;
    if (id)
      check(
        previous &&
          !previous.movement.canceled &&
          data.expectedVersion === previous.movement.version,
        'Lançamento desatualizado.',
      );
    const cancel = action === 'cancel';
    const { expectedVersion, budgetAllocations, ...fields } = data;
    const m: Movement = cancel
      ? { ...previous!.movement, canceled: true, version: expectedVersion + 1 }
      : {
          ...fields,
          repeatLabel: previous?.movement.repeatLabel ?? fields.repeatLabel,
          id: uid,
          amountCents: cents(data.amountCents),
          version: (previous?.movement.version ?? 0) + 1,
          canceled: false,
        };
    const allocations: BudgetAllocation[] = cancel
      ? previous!.allocations
      : (budgetAllocations ?? []).map((a) => {
          const b = find(s.budgets, a.budgetId);
          check(
            m.kind === 'expense' && m.effectiveDate.startsWith(b.month),
            'Orçamento incompatível com a despesa.',
          );
          return {
            budgetId: b.id,
            name: b.name,
            month: b.month,
            amountCents: cents(a.amountCents),
          };
        });
    if (!cancel) {
      const account = find(s.accounts, m.accountId);
      check(
        !account.archived && m.effectiveDate >= account.openingDate,
        'Confira a conta e a data de abertura.',
      );
      if (m.kind === 'transfer') {
        const dest = find(s.accounts, m.destinationId!);
        check(
          !dest.restricted &&
            !account.restricted &&
            dest.id !== account.id &&
            !dest.archived &&
            m.effectiveDate >= dest.openingDate,
          'Confira a conta de destino.',
        );
      }
      if (m.kind === 'expense' || m.kind === 'income')
        check(
          find(s.categories, m.categoryId!).kind === m.kind,
          'Categoria incompatível.',
        );
      check(
        sum(allocations.map((a) => a.amountCents)) <= BigInt(m.amountCents),
        'A soma supera o valor da despesa.',
      );
    }
    const detail: MovementDetail = {
      movement: m,
      allocations,
      history: [
        {
          snapshot: m,
          version: m.version,
          recordedAt,
          action: cancel ? 'canceled' : id ? 'corrected' : 'created',
        },
        ...(previous?.history ?? []),
      ],
    };
    if (previous) s.movements[s.movements.indexOf(previous)] = detail;
    else s.movements.unshift(detail);
    return;
  }
  if (kind === 'goals' && action === 'entries') {
    const goal = find(s.goals, id);
    const n =
      BigInt(cents(data.amountCents)) * (data.action === 'deposit' ? 1n : -1n);
    if (n > 0n) {
      const account = find(overview(s).accounts, goal.accountId);
      check(
        n <= BigInt(account.availableCents),
        'Saldo livre insuficiente para este aporte.',
      );
    }
    const held = BigInt(goal.reservedCents) + n,
      target = BigInt(goal.targetCents);
    check(held >= 0n && held <= target, 'Confira o saldo e o limite da meta.');
    s.entries[id].unshift({
      id: String(++s.seq),
      amountCents: String(n),
      recordedAt,
    });
    Object.assign(goal, {
      reservedCents: String(held),
      remainingCents: String(target - held),
      progressHundredths: String((held * 10000n) / target),
    });
    return;
  }
  if (kind === 'budgets' && id) {
    find(s.budgets, id).limitCents = cents(
      (body as { limitCents: number }).limitCents,
    );
    return;
  }
  const name = data.name?.trim();
  check(name, 'Informe um nome.');
  const base = { ...body, id: uid, name };
  switch (kind) {
    case 'accounts':
    case 'categories':
    case 'places': {
      const list: (Account | Category | Place)[] = s[kind];
      const row = {
        ...base,
        archived:
          (body as { archived?: boolean }).archived ??
          (id ? find(list, id).archived : false),
      } as Account | Category | Place;
      if (kind === 'accounts') {
        const a = row as Account;
        for (const r of s.series) {
          if (r.template.accountId !== id) continue;
          const next = outstanding(r).next().value;
          check(
            !next || (!a.archived && next.date >= a.openingDate),
            'Conta com recorrências pendentes.',
          );
        }
        a.openingCents = String(a.openingCents);
        if (
          id &&
          s.movements.some((d) =>
            d.history.some(
              ({ snapshot: m }) => m.accountId === id || m.destinationId === id,
            ),
          )
        ) {
          const old = find(s.accounts, id);
          check(
            old.openingCents === a.openingCents &&
              old.openingDate === a.openingDate,
            'Conta com histórico. Use um ajuste de abertura.',
          );
        }
        check(
          !s.movements.some(
            ({ movement: m }) =>
              !m.canceled &&
              (m.accountId === uid || m.destinationId === uid) &&
              m.effectiveDate < a.openingDate,
          ),
          'Existem lançamentos anteriores à abertura.',
        );
        check(
          (!a.archived && !a.restricted) ||
            !s.goals.some((g) => g.accountId === uid),
          'Conta vinculada a uma meta.',
        );
      }
      if (id) Object.assign(find(list, id), row);
      else list.push(row);
      break;
    }
    case 'budgets': {
      const b = body as { month: string; limitCents: number };
      s.budgets.push({
        ...base,
        month: b.month,
        limitCents: cents(b.limitCents),
        spentCents: '0',
        remainingCents: String(b.limitCents),
        exceededCents: '0',
      });
      break;
    }
    case 'goals': {
      const g = body as {
        targetCents: number;
        dueDate?: string;
        accountId: string;
      };
      const a = find(s.accounts, g.accountId);
      check(!a.archived && !a.restricted, 'Selecione uma conta livre.');
      s.entries[uid] = [];
      s.goals.push({
        ...base,
        accountId: g.accountId,
        dueDate: g.dueDate ?? null,
        targetCents: cents(g.targetCents),
        remainingCents: String(g.targetCents),
        reservedCents: '0',
        progressHundredths: '0',
      });
      break;
    }
    default:
      throw new Error('Operação indisponível no modo local.');
  }
}
export function createLocalApi(storage: Storage, clock = today): FinanceApi {
  let pending = Promise.resolve();
  async function load(): Promise<State> {
    const raw = await storage.getItem(key);
    if (raw === null) return empty();
    const s = JSON.parse(raw);
    check(
      s?.version === 1 &&
        Number.isSafeInteger(s.seq) &&
        s.entries &&
        [
          s.accounts,
          s.categories,
          s.places,
          s.movements,
          s.goals,
          s.budgets,
        ].every(Array.isArray),
      'Base local inválida. Dados preservados.',
    );
    s.series ??= [];
    return s;
  }
  return {
    async get<T>(path: string) {
      const task = pending.then(async () => {
        const s = await load();
        const now = clock();
        if (settle(s, now)) {
          overview(s);
          await storage.setItem(key, JSON.stringify(s));
        }
        return read(s, path, now) as T;
      });
      pending = task.then(
        () => {},
        () => {},
      );
      return task;
    },
    async write<T>(path: string, _method: string, body: object) {
      const task = pending.then(async () => {
        const s = await load();
        const now = clock();
        settle(s, now);
        update(s, path, body, now);
        settle(s, now);
        overview(s);
        await storage.setItem(key, JSON.stringify(s));
      });
      pending = task.catch(() => {});
      await task;
      return undefined as T;
    },
  };
}
