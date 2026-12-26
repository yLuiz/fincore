import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMobileMvp1792454400000 implements MigrationInterface {
  name = 'CreateMobileMvp1792454400000';

  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE users ADD COLUMN password_hash text;
      CREATE TABLE user_sessions (
        token_hash text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
      );
      CREATE INDEX user_sessions_user_idx ON user_sessions(user_id);

      CREATE TABLE finance_accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        name varchar(120) NOT NULL,
        kind text NOT NULL CHECK (kind IN ('bank', 'wallet', 'cash', 'benefit')),
        institution varchar(120),
        restricted boolean NOT NULL,
        restriction varchar(200),
        opening_cents bigint NOT NULL,
        opening_date date NOT NULL,
        archived boolean NOT NULL DEFAULT false,
        UNIQUE(user_id, id),
        CHECK (restricted = (restriction IS NOT NULL))
      );
      CREATE TABLE finance_categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        name varchar(120) NOT NULL,
        kind text NOT NULL CHECK (kind IN ('income', 'expense')),
        archived boolean NOT NULL DEFAULT false,
        UNIQUE(user_id, id)
      );
      CREATE UNIQUE INDEX finance_active_category_name
        ON finance_categories(user_id, kind, lower(name)) WHERE NOT archived;
      CREATE TABLE finance_places (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        name varchar(120) NOT NULL,
        detail varchar(160),
        archived boolean NOT NULL DEFAULT false,
        UNIQUE(user_id, id)
      );

      CREATE TABLE finance_movements (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        kind text NOT NULL CHECK (kind IN ('income', 'expense', 'transfer', 'adjustment')),
        account_id uuid NOT NULL,
        destination_id uuid,
        category_id uuid,
        place_id uuid,
        amount_cents bigint NOT NULL CHECK (amount_cents > 0),
        effective_date date NOT NULL,
        source varchar(120),
        payment_method text,
        note varchar(500),
        adjustment_direction text CHECK (adjustment_direction IN ('credit', 'debit')),
        canceled boolean NOT NULL DEFAULT false,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY(user_id, account_id) REFERENCES finance_accounts(user_id, id),
        FOREIGN KEY(user_id, destination_id) REFERENCES finance_accounts(user_id, id),
        FOREIGN KEY(user_id, category_id) REFERENCES finance_categories(user_id, id),
        FOREIGN KEY(user_id, place_id) REFERENCES finance_places(user_id, id),
        CHECK ((kind = 'transfer') = (destination_id IS NOT NULL)),
        CHECK (destination_id IS NULL OR account_id <> destination_id),
        CHECK ((kind IN ('income', 'expense')) = (category_id IS NOT NULL)),
        CHECK (place_id IS NULL OR kind = 'expense'),
        CHECK (source IS NULL OR kind = 'income'),
        CHECK ((kind = 'adjustment') = (adjustment_direction IS NOT NULL))
      );
      CREATE INDEX finance_movements_timeline ON finance_movements
        (user_id, effective_date DESC, created_at DESC, id DESC);
      CREATE INDEX finance_movements_accounts ON finance_movements(user_id, account_id);
      CREATE INDEX finance_movements_destinations ON finance_movements(user_id, destination_id);
      CREATE TABLE finance_movement_history (
        movement_id uuid NOT NULL REFERENCES finance_movements(id),
        version integer NOT NULL,
        action text NOT NULL CHECK (action IN ('created', 'corrected', 'classified', 'canceled')),
        snapshot jsonb NOT NULL,
        recorded_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(movement_id, version)
      );
      CREATE TABLE finance_requests (
        user_id uuid NOT NULL REFERENCES users(id),
        key uuid NOT NULL,
        signature text NOT NULL,
        response jsonb NOT NULL,
        PRIMARY KEY(user_id, key)
      );
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      DROP TABLE finance_requests, finance_movement_history, finance_movements,
        finance_places, finance_categories, finance_accounts, user_sessions;
      ALTER TABLE users DROP COLUMN password_hash;
    `);
  }
}
