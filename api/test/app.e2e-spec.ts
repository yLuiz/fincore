import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { hashPassword } from '../src/auth/password';
import { configureApp } from '../src/configure-app';
import { DATA_SOURCE } from '../src/db/db.provider';

describe('FinCore (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  const ownerId = randomUUID();
  const otherId = randomUUID();
  const password = randomUUID();
  const ownerEmail = `${ownerId}@fincore.local`;
  const otherEmail = `${otherId}@fincore.local`;
  let ownerToken: string;
  let otherToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    db = moduleFixture.get(DATA_SOURCE);
    configureApp(app);
    await app.init();
    const hash = await hashPassword(password);
    await db.query(
      `INSERT INTO users(id, name, email, password_hash)
      VALUES ($1, 'Titular', $2, $3), ($4, 'Outro usuário', $5, $3)`,
      [ownerId, ownerEmail, hash, otherId, otherEmail],
    );
    ownerToken = await login(ownerEmail);
    otherToken = await login(otherEmail);
  });

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const owners = [[ownerId, otherId]];
    try {
      await db.transaction(async (manager) => {
        await manager.query(
          `DELETE FROM finance_import_decisions WHERE item_id IN
          (SELECT id FROM finance_import_items WHERE user_id = ANY($1::uuid[]))`,
          owners,
        );
        await manager.query(
          'DELETE FROM finance_import_items WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_import_batches WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_budget_allocations WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_budgets WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          `DELETE FROM finance_goal_entries WHERE goal_id IN
          (SELECT id FROM finance_goals WHERE user_id = ANY($1::uuid[]))`,
          owners,
        );
        await manager.query(
          'DELETE FROM finance_goals WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          `DELETE FROM finance_movement_history WHERE movement_id IN
          (SELECT id FROM finance_movements WHERE user_id = ANY($1::uuid[]))`,
          owners,
        );
        await manager.query(
          'DELETE FROM finance_movements WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_requests WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_accounts WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_categories WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM finance_places WHERE user_id = ANY($1::uuid[])',
          owners,
        );
        await manager.query(
          'DELETE FROM users WHERE id = ANY($1::uuid[])',
          owners,
        );
      });
    } finally {
      await app.close();
      await db.destroy();
    }
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('mantém o login privado, isola consultas e revoga a sessão ao sair', async () => {
    await request(app.getHttpServer()).get('/finance/overview').expect(401);
    await request(app.getHttpServer()).get('/users').expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: ownerEmail, password: 'incorreta' })
      .expect(401);
    await request(app.getHttpServer())
      .get(`/users/${otherId}`)
      .auth(ownerToken, { type: 'bearer' })
      .expect(403);
    const token = await login(otherEmail);
    await request(app.getHttpServer())
      .get('/auth/me')
      .auth(token, { type: 'bearer' })
      .expect(200)
      .expect(({ body }) =>
        expect(body).toEqual({
          id: otherId,
          name: 'Outro usuário',
          email: otherEmail,
        }),
      );
    await request(app.getHttpServer())
      .post('/auth/logout')
      .auth(token, { type: 'bearer' })
      .expect(204);
    await request(app.getHttpServer())
      .get('/auth/me')
      .auth(token, { type: 'bearer' })
      .expect(401);
  });

  it('valida o fluxo completo de contas, cadastros, lançamentos, saldos e extrato', async () => {
    const date = '2026-01-01';
    const bankDto = {
      name: 'Banco',
      kind: 'bank',
      restricted: false,
      openingCents: 100_000,
      openingDate: date,
    };
    const bank = await create('/accounts', bankDto);
    const second = await create('/accounts', {
      ...bankDto,
      name: 'Banco 2',
      openingCents: 0,
    });
    const caju = await create('/accounts', {
      ...bankDto,
      name: 'Caju',
      kind: 'benefit',
      restricted: true,
      restriction: 'Alimentação',
      openingCents: 30_000,
    });
    const empty = await create('/accounts', {
      ...bankDto,
      name: 'Conta vazia',
      openingCents: 0,
    });
    const salary = await create('/categories', {
      name: 'Salário',
      kind: 'income',
    });
    const food = await create('/categories', {
      name: 'Alimentação',
      kind: 'expense',
    });
    const hygiene = await create('/categories', {
      name: 'Higiene',
      kind: 'expense',
    });
    const shop = await create('/places', {
      name: 'Supermercado',
      detail: 'Centro',
    });
    await post('/categories', {
      name: '  alimentação  ',
      kind: 'expense',
    }).expect(409);
    await patch(`/accounts/${empty}`, {
      ...bankDto,
      name: 'Conta vazia',
      openingCents: 0,
      archived: true,
    }).expect(200);
    await patch(`/accounts/${caju}`, {
      ...bankDto,
      name: 'Caju',
      kind: 'benefit',
      restricted: true,
      restriction: 'Alimentação',
      openingCents: 30_000,
      archived: true,
    }).expect(409);
    const income = await create('/movements', {
      kind: 'income',
      accountId: bank,
      categoryId: salary,
      amountCents: 150_000,
      source: 'Empregador',
      effectiveDate: date,
    });
    const payment = {
      kind: 'expense',
      accountId: caju,
      categoryId: food,
      placeId: shop,
      paymentMethod: 'voucher',
      amountCents: 8000,
      effectiveDate: date,
    };
    await post('/movements', {
      ...payment,
      effectiveDate: '2025-12-31',
    }).expect(400);
    await post('/movements', { ...payment, categoryId: salary }).expect(400);
    await post('/movements', { ...payment, accountId: empty }).expect(400);
    await post('/movements', payment, randomUUID(), otherToken).expect(404);
    await get(`/movements?accountId=${caju}`, otherToken).expect(404);
    await get(`/movements/${income}`, otherToken).expect(404);
    await get('/overview', otherToken)
      .expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ accounts: [] }));

    const operation = randomUUID();
    const [first, retry] = await Promise.all([
      post('/movements', payment, operation).expect(201),
      post('/movements', payment, operation).expect(201),
    ]);
    const expense = (first.body as { id: string }).id;
    expect(retry.body).toEqual(first.body);
    await post(
      '/movements',
      { ...payment, amountCents: 8001 },
      operation,
    ).expect(409);
    await get('/overview')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          freeCents: '250000',
          restrictedCents: '22000',
        });
      });
    await patch(`/accounts/${bank}`, {
      ...bankDto,
      openingCents: 200_000,
    }).expect(409);
    await patch(`/movements/${expense}`, {
      ...payment,
      categoryId: hygiene,
      expectedVersion: 1,
    }).expect(200);
    await patch(`/movements/${expense}`, {
      ...payment,
      accountId: bank,
      categoryId: hygiene,
      paymentMethod: 'debit',
      expectedVersion: 2,
    }).expect(200);
    await patch(`/movements/${expense}`, {
      ...payment,
      expectedVersion: 2,
    }).expect(409);
    await patch(`/places/${shop}`, {
      name: 'Supermercado',
      detail: 'Centro',
      archived: true,
    }).expect(200);
    await patch(`/categories/${hygiene}`, {
      name: 'Higiene',
      kind: 'expense',
      archived: true,
    }).expect(200);
    await post('/movements', { ...payment, categoryId: hygiene }).expect(400);
    await post('/movements', payment).expect(400);
    await get(
      `/movements?from=${date}&to=${date}&accountId=${bank}&kind=expense&categoryId=${hygiene}&placeId=${shop}`,
    )
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          expenseCents: '8000',
          netCents: '-8000',
          items: [{ id: expense, placeId: shop }],
        });
      });

    const transferDto = {
      kind: 'transfer',
      accountId: bank,
      destinationId: second,
      amountCents: 20_000,
      effectiveDate: date,
    };
    await post('/movements', { ...transferDto, destinationId: caju }).expect(
      400,
    );
    await post('/movements', { ...transferDto, destinationId: bank }).expect(
      400,
    );
    const transfer = await create('/movements', transferDto);
    await get('/overview')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          freeCents: '242000',
          restrictedCents: '30000',
        });
        const { accounts } = body as {
          accounts: { id: string; balanceCents: string }[];
        };
        expect(accounts.find(({ id }) => id === bank)?.balanceCents).toBe(
          '222000',
        );
        expect(accounts.find(({ id }) => id === second)?.balanceCents).toBe(
          '20000',
        );
      });
    await get(`/movements?accountId=${second}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          incomeCents: '0',
          expenseCents: '0',
          items: [{ id: transfer, kind: 'transfer', direction: 'credit' }],
        });
      });
    await get('/movements')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          incomeCents: '150000',
          expenseCents: '8000',
          netCents: '142000',
        });
      });
    const cancelKey = randomUUID();
    const cancellation = await post(
      `/movements/${expense}/cancel`,
      { expectedVersion: 3 },
      cancelKey,
    ).expect(201);
    await post(
      `/movements/${expense}/cancel`,
      { expectedVersion: 3 },
      cancelKey,
    )
      .expect(201)
      .expect(({ body }) => expect(body).toEqual(cancellation.body));
    await post(`/movements/${transfer}/cancel`, { expectedVersion: 1 }).expect(
      201,
    );
    await get(`/movements/${expense}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          history: [
            { version: 4, action: 'canceled' },
            { version: 3, action: 'corrected' },
            { version: 2, action: 'classified' },
            { version: 1, action: 'created' },
          ],
        });
      });
    await get('/movements?includeCanceled=true')
      .expect(200)
      .expect(({ body }) => {
        const ledger = body as {
          expenseCents: string;
          items: { id: string; canceled: boolean }[];
        };
        expect(ledger.expenseCents).toBe('0');
        expect(ledger.items.find(({ id }) => id === expense)?.canceled).toBe(
          true,
        );
      });
    await create('/movements', {
      ...payment,
      categoryId: food,
      placeId: undefined,
      amountCents: 31_000,
    });
    await create('/movements', {
      kind: 'adjustment',
      accountId: caju,
      amountCents: 2000,
      adjustmentDirection: 'credit',
      effectiveDate: date,
      note: 'Correção do saldo inicial',
    });
    await get('/overview')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          freeCents: '250000',
          restrictedCents: '1000',
        });
      });
    await get('/movements')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          incomeCents: '150000',
          expenseCents: '31000',
        });
      });
  });

  it('distribui despesas entre orçamentos e exige revisão atômica na correção', async () => {
    const month = '2026-01';
    const account = await create('/accounts', bankAccount('Banco orçamentos'));
    const category = await create('/categories', {
      name: 'Orçamentos teste',
      kind: 'expense',
    });
    const secondary = await create('/categories', {
      name: 'Orçamentos reclassificado',
      kind: 'expense',
    });
    const food = await create('/budgets', {
      name: 'Alimentação familiar',
      month,
      limitCents: 50000,
    });
    const various = await create('/budgets', {
      name: 'Gastos diversos',
      month,
      limitCents: 10000,
    });
    const next = await create('/budgets', {
      name: 'Próximo mês',
      month: '2026-02',
      limitCents: 30000,
    });
    const expense = {
      kind: 'expense',
      accountId: account,
      categoryId: category,
      effectiveDate: '2026-01-10',
      amountCents: 30000,
    };
    const allocations = [
      { budgetId: food, amountCents: 22000 },
      { budgetId: various, amountCents: 8000 },
    ];
    const movement = await create('/movements', {
      ...expense,
      budgetAllocations: allocations,
    });

    await get('/budgets?month=2026-01')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject([
          { id: food, spentCents: '22000', remainingCents: '28000' },
          { id: various, spentCents: '8000', remainingCents: '2000' },
        ]),
      );
    await get(`/movements?accountId=${account}`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          expenseCents: '30000',
          items: [{ id: movement }],
        }),
      );
    await get('/budgets?month=2026-01', otherToken)
      .expect(200)
      .expect(({ body }) => expect(body).toEqual([]));
    await patch(`/budgets/${food}`, { limitCents: 20000 })
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          spentCents: '22000',
          exceededCents: '2000',
          remainingCents: '0',
        }),
      );
    await patch(`/movements/${movement}`, {
      ...expense,
      expectedVersion: 1,
      budgetAllocations: [{ budgetId: food, amountCents: 31000 }],
    }).expect(400);
    await patch(`/movements/${movement}`, {
      ...expense,
      expectedVersion: 1,
      amountCents: 20000,
    }).expect(409);
    await patch(`/movements/${movement}`, {
      ...expense,
      expectedVersion: 1,
      effectiveDate: '2026-02-10',
    }).expect(409);
    await patch(`/movements/${movement}`, {
      ...expense,
      expectedVersion: 1,
      categoryId: secondary,
    }).expect(200);
    await get(`/movements/${movement}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          movement: { version: 2, categoryId: secondary },
        });
        expect((body as { allocations: unknown[] }).allocations).toEqual(
          expect.arrayContaining(
            allocations.map((entry) => ({
              ...entry,
              name:
                entry.budgetId === food
                  ? 'Alimentação familiar'
                  : 'Gastos diversos',
              month,
              amountCents: String(entry.amountCents),
            })),
          ),
        );
      });
    await patch(`/movements/${movement}`, {
      ...expense,
      expectedVersion: 2,
      effectiveDate: '2026-02-10',
      budgetAllocations: [{ budgetId: next, amountCents: 15000 }],
    }).expect(200);
    await get('/budgets?month=2026-02')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject([{ id: next, spentCents: '15000' }]),
      );
    await post(`/movements/${movement}/cancel`, { expectedVersion: 3 }).expect(
      201,
    );
    await get('/budgets?month=2026-02')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject([{ id: next, spentCents: '0' }]),
      );
  });

  it('reserva saldo por meta, mantém o extrato e impede aportes concorrentes acima do disponível', async () => {
    const bank = bankAccount('Banco metas');
    const account = await create('/accounts', bank);
    const benefits = await create('/accounts', {
      ...bank,
      name: 'Benefício metas',
      restricted: true,
      restriction: 'Alimentação',
    });
    const category = await create('/categories', {
      name: 'Despesa metas',
      kind: 'expense',
    });
    await post('/goals', {
      name: 'Inválida',
      accountId: benefits,
      targetCents: 120000,
    }).expect(400);
    const goal = await create('/goals', {
      name: 'Reserva',
      accountId: account,
      targetCents: 120000,
    });
    await get(`/goals/${goal}/history`, otherToken).expect(404);
    const key = randomUUID();
    const deposit = { action: 'deposit', amountCents: 30000 };
    const [first, replay] = await Promise.all([
      post(`/goals/${goal}/entries`, deposit, key).expect(201),
      post(`/goals/${goal}/entries`, deposit, key).expect(201),
    ]);
    expect(replay.body).toEqual(first.body);
    expect(first.body).toMatchObject({
      reservedCents: '30000',
      remainingCents: '90000',
      progressHundredths: '2500',
    });
    await expectAccount(account, '100000', '70000', '30000');
    await get(`/movements?accountId=${account}`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({ items: [], netCents: '0' }),
      );
    await patch(`/accounts/${account}`, {
      ...bank,
      restricted: true,
      restriction: 'Uso indisponível',
    }).expect(409);
    await post(`/goals/${goal}/entries`, {
      action: 'withdrawal',
      amountCents: 31000,
    }).expect(409);
    const expense = await create('/movements', {
      kind: 'expense',
      accountId: account,
      categoryId: category,
      amountCents: 80000,
      effectiveDate: '2026-01-12',
    });
    await expectAccount(account, '20000', '-10000', '30000');
    await post(`/goals/${goal}/entries`, {
      action: 'withdrawal',
      amountCents: 10000,
    }).expect(201);
    await expectAccount(account, '20000', '0', '20000');
    await post(`/movements/${expense}/cancel`, { expectedVersion: 1 }).expect(
      201,
    );
    const attempts = await Promise.all([
      post(`/goals/${goal}/entries`, { action: 'deposit', amountCents: 50000 }),
      post(`/goals/${goal}/entries`, { action: 'deposit', amountCents: 50000 }),
    ]);
    expect(attempts.map(({ status }) => status).sort()).toEqual([201, 409]);
    await expectAccount(account, '100000', '30000', '70000');
    await get(`/goals/${goal}/history`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject([
          { amountCents: '50000' },
          { amountCents: '-10000' },
          { amountCents: '30000' },
        ]),
      );
  });

  it('importa CSV, concilia com movimentos manuais e detecta IDs em períodos sobrepostos', async () => {
    const account = await create('/accounts', bankAccount('Banco CSV'));
    const expenseCategory = await create('/categories', {
      name: 'CSV débito',
      kind: 'expense',
    });
    const incomeCategory = await create('/categories', {
      name: 'CSV crédito',
      kind: 'income',
    });
    const date = '2026-01-12';
    const expense = {
      kind: 'expense',
      accountId: account,
      categoryId: expenseCategory,
      amountCents: 8000,
      effectiveDate: date,
    };
    const manual = await create('/movements', expense);
    const configuration = {
      delimiter: ';',
      hasHeader: true,
      dateFormat: 'dmy',
      decimal: 'comma',
      date: 0,
      signed: 1,
      description: 2,
      externalId: 3,
      currency: 4,
      issuer: 'Banco exemplo',
    };
    const header = 'Data;Valor;Descrição;ID;Moeda\n';
    const debit = '12/01/2026;-80,00;"Loja; centro";x1;BRL\n';
    const salary = '12/01/2026;1.500,00;Salário;x2;BRL\n';
    const invalid = '31/02/2026;-10,00;Data inválida;x3;BRL\n';
    const unsupported = '12/01/2026;-8,00;Moeda inválida;x4;USD\n';
    const file = csvDocument(header + debit + salary + invalid + unsupported);
    await post('/imports/preview', file)
      .expect(201)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          format: 'csv',
          suggested: {
            delimiter: ';',
            dateFormat: 'dmy',
            decimal: 'comma',
            date: 0,
            signed: 1,
            description: 2,
          },
        }),
      );
    const batch = await create('/imports', {
      ...file,
      accountId: account,
      csv: configuration,
    });
    const same = await create('/imports', {
      ...file,
      accountId: account,
      csv: { ...configuration, issuer: '  banco exemplo ' },
    });
    expect(same).toBe(batch);
    const remapped = await create('/imports', {
      ...file,
      accountId: account,
      csv: { ...configuration, issuer: 'Outra origem' },
    });
    expect(remapped).not.toBe(batch);
    await get(`/imports/${batch}/items`, otherToken).expect(404);
    const items = await importedItems(batch);
    expect(items).toMatchObject([
      {
        position: 2,
        status: 'pending',
        amountCents: '8000',
        direction: 'debit',
        description: 'Loja; centro',
      },
      {
        position: 3,
        status: 'pending',
        amountCents: '150000',
        direction: 'credit',
      },
      { position: 4, status: 'invalid', issue: 'Data inválida.' },
      { position: 5, status: 'invalid', issue: 'A moeda precisa ser BRL.' },
    ]);
    await expectAccount(account, '92000', '92000', '0');
    await get(`/imports/items/${items[0].id}`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          item: { status: 'pending' },
          items: [{ id: manual }],
        }),
      );
    await post(
      `/imports/items/${items[0].id}/resolve`,
      { action: 'link', movementId: manual },
      randomUUID(),
      otherToken,
    ).expect(404);
    await post(`/imports/items/${items[0].id}/resolve`, {
      action: 'link',
      movementId: manual,
    })
      .expect(201)
      .expect(({ body }) =>
        expect(body).toMatchObject({ status: 'linked', movementId: manual }),
      );
    await expectAccount(account, '92000', '92000', '0');
    const incomePath = `/imports/items/${items[1].id}/resolve`;
    const income = { action: 'create', categoryId: incomeCategory };
    const [first, second] = await Promise.all([
      post(incomePath, income).expect(201),
      post(incomePath, income).expect(201),
    ]);
    expect(second.body).toEqual(first.body);
    await expectAccount(account, '242000', '242000', '0');
    const overlap = await create('/imports', {
      ...csvDocument(
        header + debit + '12/01/2026;-81,00;Valor divergente;x1;BRL\n',
      ),
      accountId: account,
      csv: configuration,
    });
    const duplicates = await importedItems(overlap);
    expect(duplicates).toMatchObject([
      { status: 'duplicate', movementId: manual },
      { status: 'pending', bankConflict: true },
    ]);
    await post(`/imports/items/${duplicates[1].id}/resolve`, {
      action: 'create',
      categoryId: expenseCategory,
    }).expect(409);
    await post(`/imports/items/${duplicates[1].id}/resolve`, {
      action: 'discard',
      reason: 'Duplicado com erro no extrato',
    })
      .expect(201)
      .expect(({ body }) =>
        expect(body).toMatchObject({ status: 'discarded' }),
      );
    await patch(`/movements/${manual}`, {
      ...expense,
      note: 'Reclassificado',
      expectedVersion: 1,
    }).expect(200);
    await get(`/imports/items/${items[0].id}`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({ item: { status: 'linked' } }),
      );
    await patch(`/movements/${manual}`, {
      ...expense,
      amountCents: 7900,
      expectedVersion: 2,
    }).expect(200);
    await get(`/imports/items/${duplicates[0].id}`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          item: { status: 'pending', movementId: null },
          history: [
            { action: 'reopened', movementId: manual },
            { action: 'duplicate', movementId: manual },
          ],
        }),
      );
    const created = (first.body as { movementId: string }).movementId;
    await post(`/movements/${created}/cancel`, { expectedVersion: 1 }).expect(
      201,
    );
    await get(`/imports/items/${items[1].id}`)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({ item: { status: 'pending' } }),
      );
    await expectAccount(account, '92100', '92100', '0');
  });

  it('permite compras iguais sem ID e concilia as duas contas de uma transferência por OFX', async () => {
    const a = await create('/accounts', bankAccount('Banco OFX A'));
    const b = await create('/accounts', bankAccount('Banco OFX B'));
    const category = await create('/categories', {
      name: 'OFX despesa',
      kind: 'expense',
    });
    const transfer = await create('/movements', {
      kind: 'transfer',
      accountId: a,
      destinationId: b,
      amountCents: 10000,
      effectiveDate: '2026-01-12',
    });
    const ofx = {
      filename: 'bancos.ofx',
      format: 'ofx',
      content: Buffer.from(
        `OFXHEADER:100
<OFX><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>123<ACCTID>A111</BANKACCTFROM>
<BANKTRANLIST><STMTTRN><DTPOSTED>20260112120000[-3:BRT]<TRNAMT>-100.00<FITID>OF1<NAME>Transferência</STMTTRN></BANKTRANLIST></STMTRS>
<STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>123<ACCTID>B222</BANKACCTFROM>
<BANKTRANLIST><STMTTRN><DTPOSTED>20260112</DTPOSTED><TRNAMT>100.00</TRNAMT><FITID>OF1</FITID></STMTTRN></BANKTRANLIST></STMTRS></OFX>`,
      ).toString('base64'),
    };
    await post('/imports/preview', ofx)
      .expect(201)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          statements: [
            { index: 0, count: 1, currency: 'BRL' },
            { index: 1, count: 1, currency: 'BRL' },
          ],
        }),
      );
    for (const [statement, accountId, direction] of [
      [0, a, 'debit'],
      [1, b, 'credit'],
    ] as const) {
      const batch = await create('/imports', { ...ofx, statement, accountId });
      const [item] = await importedItems(batch);
      expect(item).toMatchObject({
        amountCents: '10000',
        direction,
        externalId: 'OF1',
      });
      await post(`/imports/items/${item.id}/resolve`, {
        action: 'link',
        movementId: transfer,
      })
        .expect(201)
        .expect(({ body }) =>
          expect(body).toMatchObject({
            status: 'linked',
            movementId: transfer,
          }),
        );
    }
    await expectAccount(a, '90000', '90000', '0');
    await expectAccount(b, '110000', '110000', '0');
    const line = '2026-01-12,Mesma loja,,10.99\n';
    const batch = await create('/imports', {
      ...csvDocument('Data,Descrição,Crédito,Débito\n' + line + line),
      accountId: a,
      csv: {
        delimiter: ',',
        hasHeader: true,
        dateFormat: 'ymd',
        decimal: 'dot',
        date: 0,
        description: 1,
        credit: 2,
        debit: 3,
      },
    });
    const items = await importedItems(batch);
    const ids = new Set<string>();
    for (const item of items) {
      const response = await post(`/imports/items/${item.id}/resolve`, {
        action: 'create',
        categoryId: category,
      }).expect(201);
      ids.add((response.body as { movementId: string }).movementId);
    }
    expect(ids.size).toBe(2);
    await expectAccount(a, '87802', '87802', '0');
  });

  function bankAccount(name: string) {
    return {
      name,
      kind: 'bank',
      restricted: false,
      openingCents: 100000,
      openingDate: '2026-01-01',
    };
  }

  function csvDocument(text: string) {
    return {
      filename: 'extrato.csv',
      format: 'csv',
      content: Buffer.from(text).toString('base64'),
    };
  }

  async function importedItems(batch: string) {
    const response = await get(`/imports/${batch}/items`).expect(200);
    return (response.body as { items: { id: string }[] }).items;
  }

  async function expectAccount(
    id: string,
    balanceCents: string,
    availableCents: string,
    reservedCents: string,
  ) {
    await get('/overview')
      .expect(200)
      .expect(({ body }) => {
        const accounts = (body as { accounts: { id: string }[] }).accounts;
        expect(accounts.find((account) => account.id === id)).toMatchObject({
          balanceCents,
          availableCents,
          reservedCents,
        });
      });
  }

  async function login(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return (response.body as { token: string }).token;
  }

  function get(path: string, token = ownerToken) {
    return request(app.getHttpServer())
      .get('/finance' + path)
      .auth(token, { type: 'bearer' });
  }

  function post(
    path: string,
    body: object,
    key = randomUUID(),
    token = ownerToken,
  ) {
    return request(app.getHttpServer())
      .post('/finance' + path)
      .auth(token, { type: 'bearer' })
      .set('Idempotency-Key', key)
      .send(body);
  }

  function patch(path: string, body: object) {
    return request(app.getHttpServer())
      .patch('/finance' + path)
      .auth(ownerToken, { type: 'bearer' })
      .set('Idempotency-Key', randomUUID())
      .send(body);
  }

  async function create(path: string, body: object): Promise<string> {
    const response = await post(path, body).expect(201);
    return (response.body as { id: string }).id;
  }
});
