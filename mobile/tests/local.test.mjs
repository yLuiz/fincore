import { recurrenceList, readOrders, orderKey } from '../src/recurrenceList.ts';
import { foregroundSync, canSyncOnOpen } from '../src/alertRules.ts';
import { candidates, ruleKey } from '../src/alertRules.ts';
import { maskMoney } from '../src/masks.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalApi } from '../src/local.ts';

function fixture(clock) {
  let document = null,
    fail = false;
  const storage = {
    async getItem() {
      return document;
    },
    async setItem(_, next) {
      if (fail) throw Error('Disco cheio');
      document = next;
    },
  };
  const api = createLocalApi(storage, clock);
  const add = (path, body) => api.write('/' + path, 'POST', body);
  const account = (name, openingCents, restricted = false) =>
    add('accounts', {
      name,
      kind: 'bank',
      openingCents,
      openingDate: '2026-01-01',
      restricted,
    });
  return {
    api,
    add,
    account,
    reopen: () => createLocalApi(storage, clock),
    fail: () => {
      fail = true;
    },
  };
}
const movement = { accountId: '1', effectiveDate: '2026-03-10' };
test('saldos, extrato, metas, alocações e cancelamento após reabertura', async () => {
  const { api, add, account, reopen } = fixture();
  await Promise.all([account('Banco', 10000), account('Carteira', 0)]);
  await add('categories', { name: 'Salário', kind: 'income' });
  await add('categories', { name: 'Mercado', kind: 'expense' });
  await add('budgets', { name: 'Comida', month: '2026-03', limitCents: 1500 });
  await add('movements', {
    ...movement,
    kind: 'income',
    categoryId: '3',
    amountCents: 5000,
  });
  await add('movements', {
    ...movement,
    kind: 'expense',
    categoryId: '4',
    amountCents: 2000,
    budgetAllocations: [{ budgetId: '5', amountCents: 2000 }],
  });
  await add('movements', {
    ...movement,
    kind: 'transfer',
    destinationId: '2',
    amountCents: 3000,
  });
  assert.deepEqual(
    (await api.get('/overview')).accounts.map((a) => a.balanceCents),
    ['10000', '3000'],
  );
  assert.equal(
    (await api.get('/movements?accountId=2')).items[0].direction,
    'credit',
  );
  assert.equal((await api.get('/movements?from=2026-04-01')).items.length, 0);
  assert.equal((await api.get('/movements')).netCents, '3000');
  assert.equal(
    (await api.get('/budgets?month=2026-03'))[0].exceededCents,
    '500',
  );
  await add('goals', { accountId: '1', targetCents: 20000, name: 'Reserva' });
  await add('goals/9/entries', { action: 'deposit', amountCents: 1000 });
  const next = reopen();
  assert.equal((await next.get('/overview')).freeCents, '12000');
  await next.write('/movements/7/cancel', 'POST', { expectedVersion: 1 });
  assert.equal((await next.get('/overview')).freeCents, '14000');
  assert.equal((await next.get('/movements/7')).history.length, 2);
  assert.equal((await next.get('/budgets?month=2026-03'))[0].spentCents, '0');
});
test('falhas não alteram o documento e contas restritas não compõem saldo livre', async () => {
  const { account, add, api, fail } = fixture();
  await account('Vale', 5000, true);
  await assert.rejects(
    add('movements', {
      ...movement,
      kind: 'transfer',
      destinationId: '1',
      amountCents: 100,
    }),
  );
  fail();
  await assert.rejects(account('Conta', 200));
  const overview = await api.get('/overview');
  assert.equal(overview.freeCents, '0');
  assert.equal(overview.totalCents, '5000');
  assert.equal(overview.accounts.length, 1);
});
test('base ilegível é preservada', async () => {
  let wrote = false;
  const api = createLocalApi({
    async getItem() {
      return '{';
    },
    async setItem() {
      wrote = true;
    },
  });
  await assert.rejects(api.write('/places', 'POST', { name: 'Loja' }));
  assert.equal(wrote, false);
});

test('reserva limita novos aportes, mas não bloqueia uma despesa real', async () => {
  const { api, add, account } = fixture();
  await account('Banco', 10000);
  await add('goals', { name: 'Reserva', targetCents: 30000, accountId: '1' });
  const deposit = () =>
    add('goals/2/entries', { action: 'deposit', amountCents: 8000 });
  const results = await Promise.allSettled([deposit(), deposit()]);
  assert.deepEqual(
    results.map((r) => r.status),
    ['fulfilled', 'rejected'],
  );
  await add('categories', { kind: 'expense', name: 'Água' });
  await add('movements', {
    ...movement,
    kind: 'expense',
    amountCents: 4000,
    categoryId: '4',
  });
  assert.equal((await api.get('/overview')).freeCents, '-2000');
  await add('goals/2/entries', { action: 'withdrawal', amountCents: 2000 });
  assert.equal((await api.get('/overview')).freeCents, '0');
});
test('corrigir não duplica e versões antigas não sobrescrevem o histórico', async () => {
  const { api, add, account } = fixture();
  await account('Banco', 5000);
  const adjustment = {
    ...movement,
    kind: 'adjustment',
    adjustmentDirection: 'debit',
    effectiveDate: '2026-01-01',
  };
  await add('movements', { ...adjustment, amountCents: 500 });
  const correct = () =>
    api.write('/movements/2', 'PATCH', {
      ...adjustment,
      amountCents: 800,
      expectedVersion: 1,
    });
  await correct();
  await assert.rejects(correct());
  assert.equal((await api.get('/overview')).totalCents, '4200');
  assert.equal((await api.get('/movements/2')).history.length, 2);
  await assert.rejects(
    api.write('/accounts/1', 'PATCH', {
      name: 'Banco',
      openingCents: 0,
      openingDate: '2026-01-01',
    }),
  );
});

test('máscara bancária desloca centavos nos dois sentidos', () => {
  const sequence = [
    '',
    '00,01',
    '00,10',
    '01,00',
    '10,00',
    '100,00',
    '1.000,01',
    '10.000,10',
  ];
  let value = '';
  for (const [i, digit] of [...'1000010'].entries()) {
    value = maskMoney(value + digit, false, value);
    assert.equal(value, sequence[i + 1]);
  }
  for (const expected of sequence.slice(0, -1).reverse()) {
    value = maskMoney(value.slice(0, -1), false, value);
    assert.equal(value, expected);
  }
  assert.equal(maskMoney('R$ 1.234,56'), '1.234,56');
  assert.equal(maskMoney('12,5'), '12,50');
  assert.equal(maskMoney('12.50'), '12,50');
  assert.equal(maskMoney('-1000', true), '-10,00');
  assert.equal(maskMoney('-10'), null);
  assert.equal(maskMoney(''), '');
});

test('crédito parcelado: centavos exatos, virada de mês e reabertura sem duplicação', async () => {
  let day = '2026-01-01';
  const { api, add, account, reopen } = fixture(() => day);
  await account('Banco', 50000);
  await add('categories', { name: 'Curso', kind: 'expense' });
  await add('series', {
    accountId: '1',
    categoryId: '2',
    kind: 'expense',
    paymentMethod: 'credit',
    title: 'Curso de inglês',
    note: 'Matrícula',
    effectiveDate: '2026-01-31',
    amountCents: 10001,
    schedule: {
      frequency: 'monthly',
      count: 3,
      installments: true,
      manual: false,
    },
  });
  const forecast = await api.get('/forecast?through=2026-04-30');
  assert.equal(forecast.current, '50000');
  assert.equal(forecast.projected, '39999');
  assert.deepEqual(
    forecast.items.map((i) => [i.date, i.amountCents]),
    [
      ['2026-01-31', 3334],
      ['2026-02-28', 3334],
      ['2026-03-31', 3333],
    ],
  );
  day = '2026-02-28';
  await Promise.all([api.get('/overview'), api.get('/movements')]);
  assert.equal((await reopen().get('/overview')).totalCents, '43332');
  day = '2026-05-01';
  const ledger = await api.get('/movements');
  assert.equal(ledger.items.length, 3);
  assert.equal(ledger.items[0].repeatLabel, 'Parcela 3/3');
  assert.equal(ledger.items[0].paymentMethod, 'credit');
  assert.equal(ledger.items[0].title, 'Curso de inglês');
  assert.equal(ledger.items[0].note, 'Matrícula');
  assert.equal(ledger.expenseCents, '10001');
});

test('confirmação manual, edição e cancelamento preservam o histórico', async () => {
  const { api, add, account } = fixture(() => '2026-03-10');
  await account('Banco', 0);
  await add('categories', { name: 'Salário', kind: 'income' });
  await add('series', {
    ...movement,
    categoryId: '2',
    kind: 'income',
    amountCents: 5000,
    schedule: { frequency: 'fortnight', manual: true, until: '2026-04-24' },
  });
  const forecast = () => api.get('/forecast?through=2026-05-01');
  assert.equal((await forecast()).items.length, 4);
  assert.equal((await forecast()).current, '0');
  await assert.rejects(add('series/3/confirm', { index: 1 }));
  await add('series/3/confirm', { index: 0 });
  await assert.rejects(add('series/3/confirm', { index: 0 }));
  await add('series/3/edit', { index: 1, scope: 'next', amountCents: 6000 });
  await add('series/3/edit', { index: 2, scope: 'one', amountCents: 4000 });
  assert.equal((await forecast()).projected, '21000');
  await add('series/3/cancel', { index: 3, scope: 'next' });
  await add('series/3/cancel', { index: 1, scope: 'one' });
  assert.equal((await forecast()).projected, '9000');
  await add('series/3/cancel', { index: 2, scope: 'all' });
  assert.equal((await forecast()).items.length, 0);
  assert.equal((await forecast()).current, '5000');
});

test('abertura de base anterior preserva contas e não antecipa lançamentos', async () => {
  let raw = JSON.stringify({
    version: 1,
    seq: 2,
    accounts: [{ id: '1', openingCents: '500', openingDate: '2026-01-01' }],
    categories: [{ id: '2', kind: 'income' }],
    places: [],
    movements: [],
    goals: [],
    budgets: [],
    entries: {},
  });
  const api = createLocalApi(
    {
      getItem: async () => raw,
      setItem: async (_, v) => {
        raw = v;
      },
    },
    () => '2026-03-10',
  );
  assert.equal((await api.get('/overview')).totalCents, '500');
  assert.equal(JSON.parse(raw).series, undefined);
  await api.write('/series', 'POST', {
    ...movement,
    kind: 'income',
    categoryId: '2',
    amountCents: 100,
    schedule: { frequency: 'weekly', manual: false },
  });
  assert.equal((await api.get('/overview')).totalCents, '600');
  assert.equal(
    (await api.get('/forecast?through=2026-03-24')).projected,
    '800',
  );
  assert.equal(JSON.parse(raw).accounts.length, 1);
});

test('alertas: revisão, associação, conciliação e reenvio idempotente', async () => {
  const { account, api, add, reopen } = fixture(() => '2026-12-26');
  await account('Banco', 10000);
  await add('categories', { kind: 'expense', name: 'Comida' });
  const first = {
    pkg: 'wallet',
    at: 1000000,
    amount: 5009,
    merchant: 'IFD*TEST',
    card: '7929',
    method: '',
    id: 'wallet:1',
    kind: 'expense',
    strong: true,
    auto: true,
  };
  const second = {
    ...first,
    pkg: 'nu',
    method: 'credit',
    id: 'nu:2',
    at: first.at + 8000,
  };
  const pair = candidates([first, second], await api.get('/alerts'));
  assert.equal(pair[0].peers.length, 1);
  assert.equal(pair[0].confident, false);
  const payload = {
    ids: [first.id, second.id],
    rule: ruleKey(first),
    at: first.at,
    movement: {
      ...movement,
      categoryId: '2',
      kind: 'expense',
      amountCents: 5009,
      paymentMethod: 'credit',
    },
  };
  await Promise.all([add('alerts', payload), add('alerts', payload)]);
  assert.equal((await reopen().get('/overview')).totalCents, '4991');
  const mem = await api.get('/alerts');
  assert.equal(candidates([first, second], mem).length, 0);
  const later = { ...first, at: 5000000, id: 'wallet:3' };
  assert.equal(candidates([later], mem)[0].confident, true);
  assert.equal(
    candidates([{ ...later, card: '1234' }], mem)[0].confident,
    false,
  );
  assert.equal(
    candidates([later, { ...later, id: 'wallet:4' }], mem)[0].confident,
    false,
  );
  await add('alerts', { ids: [later.id], at: later.at });
  assert.equal((await api.get('/movements')).items.length, 1);
  assert.equal(candidates([later], await reopen().get('/alerts')).length, 0);
  await add('alerts/forget', {});
  assert.deepEqual((await api.get('/alerts')).rules, {});
});

test('sincronização na entrada exige opção explícita, autorização e fontes', () => {
  const config = { allowed: true, sources: ['wallet'] };
  assert.equal(canSyncOnOpen(config), false);
  assert.equal(canSyncOnOpen({ ...config, syncOnOpen: false }), false);
  assert.equal(
    canSyncOnOpen({ ...config, syncOnOpen: true, allowed: false }),
    false,
  );
  assert.equal(
    canSyncOnOpen({ ...config, syncOnOpen: true, sources: [] }),
    false,
  );
  assert.equal(canSyncOnOpen({ ...config, syncOnOpen: true }), true);
});
test('sincroniza uma vez ao abrir e uma vez por retorno real do segundo plano', () => {
  let calls = 0;
  const handle = foregroundSync(() => calls++);
  [null, 'active', 'active', 'inactive', 'active'].forEach(handle);
  assert.equal(calls, 1);
  ['background', 'background', 'active', 'active'].forEach(handle);
  assert.equal(calls, 2);
});

test('categoria por mês: notificação, conflito e escolha manual', async () => {
  const { api, add, account } = fixture();
  await account('Banco', 10000);
  await add('categories', { kind: 'expense', name: 'Combustível' });
  const budget = {
    name: 'Carro',
    month: '2026-03',
    limitCents: 2000,
    categoryIds: ['2'],
  };
  await add('budgets', budget);
  await assert.rejects(add('budgets', budget), /vinculada/);
  await add('budgets', { ...budget, month: '2026-04' });
  const expense = {
    ...movement,
    kind: 'expense',
    categoryId: '2',
    amountCents: 600,
  };
  await add('alerts', { ids: ['a'], at: 1, movement: expense });
  await add('movements', { ...expense, budgetAllocations: [] });
  await add('movements', {
    ...expense,
    budgetAllocations: [{ budgetId: '3', amountCents: 100 }],
  });
  assert.equal((await api.get('/budgets?month=2026-03'))[0].spentCents, '700');
  assert.equal((await api.get('/budgets?month=2026-04'))[0].spentCents, '0');
});
test('pagar, corrigir e cancelar usando reserva mantém saldo livre e histórico', async () => {
  const { api, add, account, reopen } = fixture();
  await account('Banco', 10000);
  await add('categories', { kind: 'expense', name: 'Casa' });
  await add('goals', { name: 'Reserva', accountId: '1', targetCents: 8000 });
  await add('goals/3/entries', { action: 'deposit', amountCents: 5000 });
  const expense = {
    ...movement,
    kind: 'expense',
    categoryId: '2',
    goalId: '3',
    amountCents: 2000,
  };
  await add('movements', expense);
  assert.equal((await reopen().get('/overview')).freeCents, '5000');
  assert.equal((await api.get('/goals'))[0].reservedCents, '3000');
  await assert.rejects(
    add('movements', { ...expense, amountCents: 3001 }),
    /insuficiente/,
  );
  const id = (await api.get('/movements')).items[0].id;
  await api.write('/movements/' + id, 'PATCH', {
    ...expense,
    expectedVersion: 1,
    amountCents: 3500,
  });
  assert.equal((await api.get('/goals'))[0].reservedCents, '1500');
  await add('movements/' + id + '/cancel', { expectedVersion: 2 });
  assert.equal((await api.get('/overview')).freeCents, '5000');
  assert.equal((await api.get('/goals'))[0].reservedCents, '5000');
  assert.equal((await api.get('/goals/3/history')).length, 4);
});

test('editar, excluir e arquivar cofrinhos respeita histórico e saldo', async () => {
  const { api, add, account, reopen } = fixture();
  await account('Banco', 10000);
  const goal = { accountId: '1', name: 'Reserva', targetCents: 5000 };
  await add('goals', goal);
  await add('goals/2/delete', {});
  assert.equal((await api.get('/goals')).length, 0);
  await add('goals', goal);
  await add('goals/3/entries', { action: 'deposit', amountCents: 2000 });
  await assert.rejects(add('goals/3/archive', {}), /liberar/);
  await add('goals/3', { ...goal, targetCents: 1500 });
  assert.equal((await api.get('/goals'))[0].remainingCents, '0');
  await api.write('/goals/3', 'PATCH', {
    name: 'Viagem',
    targetCents: 4000,
    dueDate: '2027-03-10',
  });
  const [g] = await reopen().get('/goals');
  assert.equal(g.name, 'Viagem');
  assert.equal(g.dueDate, '2027-03-10');
  assert.equal(g.progressHundredths, '5000');
  await add('goals/3/entries', { action: 'withdrawal', amountCents: 2000 });
  await assert.rejects(add('goals/3/delete', {}), /histórico/);
  await add('goals/3/archive', {});
  assert.equal((await api.get('/goals')).length, 0);
  assert.equal((await api.get('/goals/3/history')).length, 2);
  await assert.rejects(
    add('goals/3/entries', { action: 'deposit', amountCents: 500 }),
    /arquivado/,
  );
});
test('encerramento libera reserva uma vez e estorno posterior fica livre', async () => {
  const { api, add, account, reopen } = fixture();
  await account('Banco', 10000);
  await add('goals', { accountId: '1', name: 'Reserva', targetCents: 5000 });
  await add('goals/2/entries', { action: 'deposit', amountCents: 3000 });
  await add('categories', { name: 'Casa', kind: 'expense' });
  const expense = {
    ...movement,
    kind: 'expense',
    categoryId: '4',
    amountCents: 1000,
    goalId: '2',
  };
  await add('movements', expense);
  await assert.rejects(
    add('goals/2/close', { reservedCents: '3000' }),
    /mudou/,
  );
  await add('goals/2/close', { reservedCents: '2000' });
  assert.equal((await reopen().get('/overview')).freeCents, '9000');
  assert.equal((await api.get('/goals?archived=true'))[0].reservedCents, '0');
  assert.equal((await api.get('/goals/2/history'))[0].amountCents, '-2000');
  await assert.rejects(add('movements', expense), /arquivado/);
  await add('movements/5/cancel', { expectedVersion: 1 });
  assert.equal((await api.get('/overview')).freeCents, '10000');
});

test('recorrências: total por aba, fora do período e ordem estável', () => {
  const rows = [
    ['income', 99],
    ['expense', 777],
    ['income', 1000],
    ['income', 99],
  ].map(([kind, amountCents], index) => ({
    kind,
    amountCents,
    index,
    date: '2027-01-0' + (index + 1),
  }));
  const list = recurrenceList(rows, 'income', '2027-01-03', 'desc');
  assert.equal(list.total, '1198');
  assert.equal(list.outside, '99');
  assert.deepEqual(
    list.items.map((i) => i.index),
    [2, 0, 3],
  );
  assert.deepEqual(
    recurrenceList(rows, 'income', '2027-01-03', 'asc').items.map(
      (i) => i.index,
    ),
    [0, 3, 2],
  );
  assert.equal(
    recurrenceList(rows, 'expense', '2027-01-03', 'desc').total,
    '777',
  );
  assert.equal(recurrenceList([], 'expense', '2027-01-03', 'desc').total, '0');
  assert.equal(rows[0].index, 0);
});
test('ordem padrão independente por tipo após reabrir', () => {
  const saved = new Map();
  const store = { getItemSync: (key) => saved.get(key) ?? null };
  assert.deepEqual(readOrders(store), { income: 'desc', expense: 'desc' });
  saved.set(orderKey('expense'), 'asc');
  assert.deepEqual(readOrders(store), { income: 'desc', expense: 'asc' });
});

test('resumo mensal: mês exato, orçamento sem duplicação e aportes sem débito', async () => {
  let now = '2026-12-26';
  const { api, account, add } = fixture(() => now);
  await account('Banco', 100000);
  await add('categories', { kind: 'expense', name: 'Alimentação' });
  await add('categories', { kind: 'income', name: 'Salário' });
  await add('goals', {
    name: 'Objetivo',
    accountId: '1',
    targetCents: 12000,
    dueDate: '2027-12-31',
  });
  await add('budgets', {
    name: 'Comida',
    month: '2027-01',
    limitCents: 5000,
    categoryIds: ['2'],
  });
  const series = {
    accountId: '1',
    effectiveDate: '2027-01-01',
    schedule: {
      frequency: 'monthly',
      manual: true,
      count: 1,
      installments: false,
    },
  };
  await add('series', {
    ...series,
    kind: 'expense',
    categoryId: '2',
    amountCents: 3000,
  });
  await add('series', {
    ...series,
    kind: 'income',
    categoryId: '3',
    amountCents: 20000,
  });
  const plan = (m) => api.get('/monthly-plan?month=' + m);
  assert.equal((await plan('2026-12')).committed, '0');
  const jan = await plan('2027-01');
  assert.equal(jan.covered, '3000');
  assert.equal(jan.committed, '6000');
  assert.equal(jan.remaining, '14000');
  assert.equal((await plan('2027-02')).committed, '1000');
  assert.equal((await api.get('/overview')).freeCents, '100000');
  now = '2027-01-01';
  await add('series/6/confirm', { index: 0 });
  await add('goals/4/entries', { action: 'deposit', amountCents: 500 });
  assert.equal((await plan('2027-01')).remaining, '14000');
  assert.equal((await plan('2027-02')).deposits, '1000');
  await add('movements', {
    kind: 'expense',
    accountId: '1',
    categoryId: '2',
    effectiveDate: now,
    amountCents: 2500,
  });
  assert.equal((await plan('2027-01')).committed, '6500');
});

test('ajuste de reserva, aporte acima da meta e encerramento sem duplicação', async () => {
  const { api, add, account, reopen } = fixture(() => '2027-01-10');
  await account('Banco', 10000);
  await add('goals', {
    name: 'Reserva',
    accountId: '1',
    targetCents: 5000,
    dueDate: '2027-05-01',
  });
  const adjust = (amountCents, expectedReserved, adjustment) =>
    add('goals/2/entries', {
      action: 'adjust',
      amountCents,
      expectedReserved,
      adjustment,
    });
  await adjust(20000, '0', 'external');
  await assert.rejects(adjust(20000, '0', 'external'), /mudou/);
  assert.equal((await reopen().get('/overview')).freeCents, '10000');
  assert.equal((await api.get('/overview')).totalCents, '30000');
  await adjust(21000, '20000', 'account');
  assert.equal((await api.get('/overview')).freeCents, '9000');
  assert.equal((await api.get('/monthly-plan?month=2027-01')).deposits, '0');
  await add('goals/2/entries', { action: 'deposit', amountCents: 4000 });
  const [g] = await api.get('/goals');
  assert.equal(g.progressHundredths, '50000');
  assert.equal(g.remainingCents, '0');
  await assert.rejects(adjust(31000, '25000', 'account'), /insuficiente/);
  await adjust(24000, '25000', 'external');
  await add('goals/2/close', { reservedCents: '24000' });
  assert.equal((await reopen().get('/overview')).freeCents, '29000');
});

const statementFile = (text, format = 'csv') => ({
  filename: 'teste.' + format,
  accountId: '1',
  format,
  content: Buffer.from(text).toString('base64'),
});
test('CSV local: prévia, classificação, conciliação, reabertura e duplicidade', async () => {
  const { api, add, account, reopen } = fixture(() => '2026-12-26');
  await account('Banco', 10000);
  await add('categories', { name: 'Alimentação', kind: 'expense' });
  await add('budgets', {
    name: 'Refeições',
    month: '2026-03',
    categoryIds: ['2'],
    limitCents: 5000,
  });
  const file = statementFile(
    'Data;Descrição;Valor;ID\n10/03/2026;"Café; almoço";-12,34;A1\n31/02/2026;Erro;1,20;B2',
  );
  const { suggested } = await add('imports/preview', file);
  assert.equal(suggested.description, 1);
  const upload = { ...file, csv: suggested };
  const batch = await add('imports', upload);
  assert.equal((await api.get('/overview')).totalCents, '10000');
  const page = await api.get('/imports/' + batch.id + '/items');
  assert.equal(page.batch.invalid, 1);
  const resolve = 'imports/items/' + page.items[0].id + '/resolve';
  await add(resolve, { action: 'create', categoryId: '2' });
  await assert.rejects(add(resolve, { action: 'create', categoryId: '2' }));
  assert.deepEqual(await add('imports', upload), batch);
  assert.equal((await reopen().get('/overview')).totalCents, '8766');
  assert.equal((await api.get('/budgets?month=2026-03'))[0].spentCents, '1234');
  const other = await add('imports', {
    ...statementFile(
      'Data;Descrição;Valor;ID\n10/03/2026;Café;-12,34;A1\n10/03/2026;Outro;-12,34;C2',
    ),
    csv: suggested,
  });
  const { items } = await api.get('/imports/' + other.id + '/items');
  const match = await api.get('/imports/items/' + items[0].id);
  assert.ok(match.item.bankMatch);
  await add('imports/items/' + items[0].id + '/resolve', {
    action: 'duplicate',
  });
  await add('imports/items/' + items[1].id + '/resolve', {
    action: 'link',
    movementId: match.items[0].id,
  });
  assert.equal((await api.get('/overview')).totalCents, '8766');
});
test('OFX local: seleção de conta, crédito, descarte e rejeição de XML inválido', async () => {
  const { api, add, account } = fixture(() => '2026-12-26');
  await account('Banco', 0);
  const file = statementFile(
    '<OFX><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>1<ACCTID>1234</BANKACCTFROM><BANKTRANLIST><STMTTRN><DTPOSTED>20260310<TRNAMT>42.51<FITID>abc<MEMO>PIX</STMTTRN></BANKTRANLIST></STMTRS></OFX>',
    'ofx',
  );
  const preview = await add('imports/preview', file);
  assert.equal(preview.statements[0].count, 1);
  const batch = await add('imports', {
    ...file,
    statement: preview.statements[0].index,
  });
  const [row] = (await api.get('/imports/' + batch.id + '/items')).items;
  assert.equal(row.direction, 'credit');
  assert.equal(row.amountCents, '4251');
  await add('imports/items/' + row.id + '/resolve', {
    action: 'discard',
    reason: 'Já registrado',
  });
  assert.equal((await api.get('/imports')).items[0].pending, 0);
  await assert.rejects(
    add('imports/preview', statementFile('<!DOCTYPE x><OFX>', 'ofx')),
  );
});
