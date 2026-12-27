import type { Upcoming } from './types';
export type Order = 'asc' | 'desc';
type Kind = Upcoming['kind'];
export const orderKey = (kind: Kind) => 'fincore.recurrences.order.' + kind;
export function readOrders(store: {
  getItemSync: (key: string) => string | null;
}) {
  function read(kind: Kind): Order {
    try {
      return store.getItemSync(orderKey(kind)) === 'asc' ? 'asc' : 'desc';
    } catch {
      return 'desc';
    }
  }
  return { income: read('income'), expense: read('expense') };
}

export function recurrenceList(
  source: Upcoming[],
  kind: Kind,
  through: string,
  order: Order,
) {
  const items = source.filter((item) => item.kind === kind);
  items.sort((a, b) =>
    order === 'desc'
      ? b.amountCents - a.amountCents
      : a.amountCents - b.amountCents,
  );
  let total = 0n,
    outside = 0n;
  for (const item of items) {
    const amount = BigInt(item.amountCents);
    total += amount;
    if (item.date > through) outside += amount;
  }
  return { items, total: String(total), outside: String(outside) };
}
