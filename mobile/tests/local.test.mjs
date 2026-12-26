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

test('máscara em reais preserva centavos, sinal e edição de milhares', () => {
  assert.equal(maskMoney('1234'), '1.234');
  assert.equal(maskMoney('1.23', false, false, '1.234'), '123');
  assert.equal(maskMoney('1.234.'), '1.234,');
  assert.equal(maskMoney('12.5'), '12,5');
  assert.equal(maskMoney('12,5', false, true), '12,50');
  assert.equal(maskMoney('R$ 1234,56'), '1.234,56');
  assert.equal(maskMoney('-1000', true, true), '-1.000,00');
  assert.equal(maskMoney('-10'), null);
  assert.equal(maskMoney('1,234'), null);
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
