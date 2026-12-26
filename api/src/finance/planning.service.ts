import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CatalogService } from './catalog.service';
import { FinanceStore, owned, rows } from './finance.store';
import {
  BudgetAllocationDto,
  BudgetDto,
  BudgetLimitDto,
  GoalDto,
  GoalEntryDto,
} from './planning.dto';

type Budget = {
  id: string;
  name: string;
  month: string;
  limitCents: string;
  spentCents: string;
};
type Goal = {
  id: string;
  name: string;
  accountId: string;
  targetCents: string;
  dueDate: string | null;
  reservedCents: string;
};
type Allocation = {
  budgetId: string;
  name: string;
  amountCents: string;
  month: string;
};

function withBudgetTotals(budget: Budget) {
  const remaining = BigInt(budget.limitCents) - BigInt(budget.spentCents);
  return {
    ...budget,
    remainingCents: String(remaining > 0n ? remaining : 0n),
    exceededCents: String(remaining < 0n ? -remaining : 0n),
  };
}

@Injectable()
export class BudgetsService {
  constructor(private readonly store: FinanceStore) {}

  async list(userId: string, month: string) {
    return (await this.find(this.store.db.manager, userId, month)).map(
      withBudgetTotals,
    );
  }

  create(userId: string, key: string, dto: BudgetDto) {
    return this.store.write(userId, key, 'budget/new', dto, async (db) => {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('Informe o nome do orçamento.');
      const [{ id }] = await rows<{ id: string }>(
        db,
        `INSERT INTO finance_budgets(user_id, name, month, limit_cents)
        VALUES ($1, $2, $3, $4) RETURNING id`,
        [userId, name, dto.month + '-01', dto.limitCents],
      );
      return withBudgetTotals((await this.find(db, userId, dto.month, id))[0]);
    });
  }

  changeLimit(userId: string, id: string, key: string, dto: BudgetLimitDto) {
    return this.store.write(
      userId,
      key,
      `budget/${id}/limit`,
      dto,
      async (db) => {
        const { month } = await owned<{ month: string }>(
          db,
          'finance_budgets',
          "to_char(month, 'YYYY-MM') AS month",
          userId,
          id,
        );
        await db.query(
          'UPDATE finance_budgets SET limit_cents = $1 WHERE user_id = $2 AND id = $3',
          [dto.limitCents, userId, id],
        );
        return withBudgetTotals((await this.find(db, userId, month, id))[0]);
      },
    );
  }

  allocations(db: EntityManager, userId: string, movementId: string) {
    return rows<Allocation>(
      db,
      `SELECT a.budget_id AS "budgetId", b.name, a.amount_cents::text AS "amountCents",
        to_char(b.month, 'YYYY-MM') AS month
      FROM finance_budget_allocations a JOIN finance_budgets b ON b.id = a.budget_id
      WHERE a.user_id = $1 AND a.movement_id = $2 ORDER BY a.budget_id`,
      [userId, movementId],
    );
  }

  async apply(
    db: EntityManager,
    userId: string,
    movement: {
      id: string;
      kind: string;
      amountCents: string;
      effectiveDate: string;
    },
    requested?: BudgetAllocationDto[],
  ) {
    const month = movement.effectiveDate.slice(0, 7);
    const existing = await this.allocations(db, userId, movement.id);
    if (requested == null) {
      if (!this.fit(movement, month, existing)) {
        throw new ConflictException(
          'Revise as atribuições de orçamento junto com a correção.',
        );
      }
      return;
    }
    const ids = requested.map(({ budgetId }) => budgetId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Informe cada orçamento uma única vez.');
    }
    if (
      !this.fit(
        movement,
        month,
        requested.map((entry) => ({ ...entry, month })),
      )
    ) {
      throw new BadRequestException(
        'As atribuições só podem usar o valor de uma despesa.',
      );
    }
    if (ids.length) {
      const [ownedBudgets] = await rows<{ count: number }>(
        db,
        `SELECT count(*)::int AS count
        FROM finance_budgets WHERE user_id = $1 AND month = $2 AND id = ANY($3::uuid[])`,
        [userId, month + '-01', ids],
      );
      if (ownedBudgets.count !== ids.length)
        throw new BadRequestException(
          'Selecione orçamentos do mês da despesa.',
        );
    }
    await db.query(
      'DELETE FROM finance_budget_allocations WHERE user_id = $1 AND movement_id = $2',
      [userId, movement.id],
    );
    if (ids.length) {
      await db.query(
        `INSERT INTO finance_budget_allocations(user_id, movement_id, budget_id, amount_cents)
        SELECT $1, $2, id, amount FROM unnest($3::uuid[], $4::bigint[]) AS entries(id, amount)`,
        [
          userId,
          movement.id,
          ids,
          requested.map(({ amountCents }) => amountCents),
        ],
      );
    }
  }

  private fit(
    movement: { kind: string; amountCents: string },
    month: string,
    allocations: { month: string; amountCents: number | string }[],
  ) {
    if (!allocations.length) return true;
    const total = allocations.reduce(
      (sum, item) => sum + BigInt(item.amountCents),
      0n,
    );
    return (
      movement.kind === 'expense' &&
      total <= BigInt(movement.amountCents) &&
      allocations.every((item) => item.month === month)
    );
  }

  private find(db: EntityManager, userId: string, month: string, id?: string) {
    return rows<Budget>(
      db,
      `SELECT b.id, b.name, to_char(b.month, 'YYYY-MM') AS month,
        b.limit_cents::text AS "limitCents", COALESCE(spending.total, 0)::text AS "spentCents"
      FROM finance_budgets b
      LEFT JOIN LATERAL (
        SELECT sum(a.amount_cents) AS total FROM finance_budget_allocations a
        JOIN finance_movements m ON m.id = a.movement_id
        WHERE a.budget_id = b.id AND NOT m.canceled
      ) spending ON true
      WHERE b.user_id = $1 AND b.month = $2 AND ($3::uuid IS NULL OR b.id = $3)
      ORDER BY lower(b.name), b.id`,
      [userId, month + '-01', id ?? null],
    );
  }
}

function withGoalTotals(goal: Goal) {
  const reserved = BigInt(goal.reservedCents);
  const target = BigInt(goal.targetCents);
  return {
    ...goal,
    remainingCents: String(target > reserved ? target - reserved : 0n),
    progressHundredths: String((reserved * 10_000n) / target),
  };
}

@Injectable()
export class GoalsService {
  constructor(
    private readonly store: FinanceStore,
    private readonly catalog: CatalogService,
  ) {}

  async list(userId: string) {
    return (await this.find(this.store.db.manager, userId)).map(withGoalTotals);
  }

  async history(userId: string, id: string) {
    await owned(this.store.db.manager, 'finance_goals', 'id', userId, id);
    return rows(
      this.store.db.manager,
      `SELECT id, amount_cents::text AS "amountCents", recorded_at AS "recordedAt"
      FROM finance_goal_entries WHERE goal_id = $1 ORDER BY recorded_at DESC, id DESC`,
      [id],
    );
  }

  create(userId: string, key: string, dto: GoalDto) {
    return this.store.write(userId, key, 'goal/new', dto, async (db) => {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('Informe o nome da meta.');
      const account = await this.catalog.accountWithBalance(
        db,
        userId,
        dto.accountId,
      );
      if (account.archived || account.restricted)
        throw new BadRequestException('Escolha uma conta ativa de uso livre.');
      const [{ id }] = await rows<{ id: string }>(
        db,
        `INSERT INTO finance_goals(user_id, account_id, name, target_cents, due_date)
        VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [userId, dto.accountId, name, dto.targetCents, dto.dueDate ?? null],
      );
      return withGoalTotals((await this.find(db, userId, id))[0]);
    });
  }

  entry(userId: string, id: string, key: string, dto: GoalEntryDto) {
    return this.store.write(
      userId,
      key,
      `goal/${id}/entry`,
      dto,
      async (db) => {
        await owned(db, 'finance_goals', 'id', userId, id);
        const [goal] = await this.find(db, userId, id);
        const account = await this.catalog.accountWithBalance(
          db,
          userId,
          goal.accountId,
        );
        const amount = BigInt(dto.amountCents);
        if (dto.action === 'deposit') {
          if (
            account.archived ||
            account.restricted ||
            amount > BigInt(account.availableCents)
          ) {
            throw new ConflictException(
              'O saldo livre desta conta é insuficiente para o aporte.',
            );
          }
        } else if (amount > BigInt(goal.reservedCents)) {
          throw new ConflictException('A retirada excede a reserva da meta.');
        }
        await db.query(
          'INSERT INTO finance_goal_entries(goal_id, amount_cents) VALUES ($1, $2)',
          [id, dto.action === 'deposit' ? dto.amountCents : -dto.amountCents],
        );
        return withGoalTotals((await this.find(db, userId, id))[0]);
      },
    );
  }

  private find(db: EntityManager, userId: string, id?: string) {
    return rows<Goal>(
      db,
      `SELECT g.id, g.name, g.account_id AS "accountId", g.target_cents::text AS "targetCents",
        g.due_date::text AS "dueDate", COALESCE(reserve.total, 0)::text AS "reservedCents"
      FROM finance_goals g LEFT JOIN LATERAL (
        SELECT sum(e.amount_cents) AS total FROM finance_goal_entries e WHERE e.goal_id = g.id
      ) reserve ON true
      WHERE g.user_id = $1 AND ($2::uuid IS NULL OR g.id = $2)
      ORDER BY lower(g.name), g.id`,
      [userId, id ?? null],
    );
  }
}
