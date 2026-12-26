import type { AlertRow, AlertMemory } from './local';

export function ruleKey(row: AlertRow) {
  return JSON.stringify([
    row.pkg,
    row.kind,
    row.method,
    row.card,
    row.merchant.trim().toUpperCase(),
  ]);
}

export function possiblePair(a: AlertRow, b: AlertRow) {
  return (
    a.id !== b.id &&
    a.amount === b.amount &&
    a.kind === b.kind &&
    Math.abs(a.at - b.at) <= 5 * 60000
  );
}

export function candidates(rows: AlertRow[], memory: AlertMemory) {
  return rows
    .filter((r) => !memory.handled[r.id])
    .map((row) => {
      const rule = memory.rules[ruleKey(row)];
      const peers = rows.filter(
        (other) => !memory.handled[other.id] && possiblePair(row, other),
      );
      const recent = Object.values(memory.handled).some(
        (time) => Math.abs(time - row.at) <= 300000,
      );
      const confident = Boolean(
        rule && row.merchant.trim() && row.strong && !peers.length && !recent,
      );
      return { row, rule, peers, confident, recent, existing: false };
    });
}

// One event per foreground session, regardless of navigation inside the app.
export function foregroundSync(run: () => void) {
  let active = false;
  return (state: string | null) => {
    if (state === 'background') active = false;
    if (state !== 'active' || active) return;
    active = true;
    run();
  };
}

export function canSyncOnOpen(config: {
  syncOnOpen?: boolean;
  allowed: boolean;
  sources: string[];
}) {
  return (
    config.syncOnOpen === true && config.allowed && config.sources.length > 0
  );
}
