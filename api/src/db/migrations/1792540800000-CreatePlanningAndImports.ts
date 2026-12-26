import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePlanningAndImports1792540800000 implements MigrationInterface {
  name = 'CreatePlanningAndImports1792540800000';

  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE finance_budgets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        name varchar(120) NOT NULL,
        month date NOT NULL CHECK (extract(day FROM month) = 1),
        limit_cents bigint NOT NULL CHECK (limit_cents > 0),
        UNIQUE(user_id, id)
      );
      CREATE INDEX finance_budgets_month ON finance_budgets(user_id, month);
      ALTER TABLE finance_movements ADD CONSTRAINT finance_movement_owner_key UNIQUE(user_id, id);
      CREATE TABLE finance_budget_allocations (
        user_id uuid NOT NULL REFERENCES users(id),
        movement_id uuid NOT NULL,
        budget_id uuid NOT NULL,
        amount_cents bigint NOT NULL CHECK (amount_cents > 0),
        PRIMARY KEY(movement_id, budget_id),
        FOREIGN KEY(user_id, movement_id) REFERENCES finance_movements(user_id, id),
        FOREIGN KEY(user_id, budget_id) REFERENCES finance_budgets(user_id, id)
      );
      CREATE INDEX finance_budget_allocations_budget ON finance_budget_allocations(budget_id);

      CREATE TABLE finance_goals (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        account_id uuid NOT NULL,
        name varchar(120) NOT NULL,
        target_cents bigint NOT NULL CHECK (target_cents > 0),
        due_date date,
        UNIQUE(user_id, id),
        FOREIGN KEY(user_id, account_id) REFERENCES finance_accounts(user_id, id)
      );
      CREATE INDEX finance_goals_account ON finance_goals(user_id, account_id);
      CREATE TABLE finance_goal_entries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        goal_id uuid NOT NULL REFERENCES finance_goals(id),
        amount_cents bigint NOT NULL CHECK (amount_cents <> 0),
        recorded_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX finance_goal_entries_goal ON finance_goal_entries(goal_id, recorded_at);

      CREATE TABLE finance_import_batches (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        account_id uuid NOT NULL,
        filename varchar(255) NOT NULL,
        format text NOT NULL CHECK (format IN ('csv', 'ofx')),
        fingerprint text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(user_id, account_id, fingerprint),
        UNIQUE(user_id, account_id, id),
        FOREIGN KEY(user_id, account_id) REFERENCES finance_accounts(user_id, id)
      );
      CREATE INDEX finance_import_batches_timeline ON finance_import_batches(user_id, created_at DESC);
      CREATE TABLE finance_import_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        account_id uuid NOT NULL,
        batch_id uuid NOT NULL,
        position integer NOT NULL,
        effective_date date,
        amount_cents bigint CHECK (amount_cents > 0),
        direction text CHECK (direction IN ('credit', 'debit')),
        description text NOT NULL,
        external_id varchar(255),
        issuer varchar(128),
        ignore_external boolean NOT NULL DEFAULT false,
        issue text,
        status text NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'invalid', 'linked', 'created', 'duplicate', 'discarded')),
        movement_id uuid,
        UNIQUE(batch_id, position),
        FOREIGN KEY(user_id, account_id, batch_id) REFERENCES finance_import_batches(user_id, account_id, id),
        FOREIGN KEY(user_id, movement_id) REFERENCES finance_movements(user_id, id),
        CHECK ((status IN ('linked', 'created', 'duplicate')) = (movement_id IS NOT NULL)),
        CHECK (status = 'invalid' OR (effective_date IS NOT NULL AND amount_cents IS NOT NULL AND direction IS NOT NULL))
      );
      CREATE INDEX finance_import_items_movement ON finance_import_items(movement_id) WHERE movement_id IS NOT NULL;
      CREATE INDEX finance_import_items_external ON finance_import_items(user_id, account_id, issuer, external_id)
        WHERE movement_id IS NOT NULL AND NOT ignore_external AND external_id IS NOT NULL;
      CREATE TABLE finance_import_decisions (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        item_id uuid NOT NULL REFERENCES finance_import_items(id),
        action text NOT NULL CHECK (action IN ('linked', 'created', 'duplicate', 'discarded', 'reopened')),
        movement_id uuid REFERENCES finance_movements(id),
        reason text,
        recorded_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX finance_import_decisions_item ON finance_import_decisions(item_id, id);
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      DROP TABLE finance_import_decisions, finance_import_items, finance_import_batches,
        finance_goal_entries, finance_goals, finance_budget_allocations, finance_budgets;
      ALTER TABLE finance_movements DROP CONSTRAINT finance_movement_owner_key;
    `);
  }
}
