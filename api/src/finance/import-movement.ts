import { EntityManager } from 'typeorm';

// The same predicate is used for suggestions, confirmation and reopening.
export const matchingEffect = `
  m.user_id = i.user_id AND NOT m.canceled
  AND m.amount_cents = i.amount_cents AND m.effective_date = i.effective_date
  AND (
    (i.direction = 'credit' AND ((m.kind = 'income' AND m.account_id = i.account_id)
      OR (m.kind = 'transfer' AND m.destination_id = i.account_id)))
    OR (i.direction = 'debit' AND m.kind IN ('expense', 'transfer') AND m.account_id = i.account_id)
  )
`;

export async function reopenImportItems(
  db: EntityManager,
  userId: string,
  movementId: string,
) {
  await db.query(
    `
    WITH reopened AS (
      UPDATE finance_import_items i SET status = 'pending', movement_id = NULL
      WHERE i.user_id = $1 AND i.movement_id = $2
        AND NOT EXISTS (SELECT 1 FROM finance_movements m WHERE m.id = $2 AND ${matchingEffect})
      RETURNING i.id
    )
    INSERT INTO finance_import_decisions(item_id, action, movement_id, reason)
    SELECT id, 'reopened', $2, 'O efeito do lançamento vinculado foi alterado ou cancelado.' FROM reopened
  `,
    [userId, movementId],
  );
}
