export const accountKinds = {
  bank: 'Conta bancária',
  wallet: 'Carteira digital',
  cash: 'Dinheiro',
  benefit: 'Benefício',
} as const;
export const categoryKinds = { income: 'Receita', expense: 'Despesa' } as const;
export const movementKinds = {
  ...categoryKinds,
  transfer: 'Transferência',
  adjustment: 'Ajuste de abertura',
} as const;
export const paymentMethods = {
  pix: 'PIX',
  debit: 'Débito',
  credit: 'Crédito',
  boleto: 'Boleto',
  cash: 'Dinheiro',
  voucher: 'Voucher',
  other: 'Outra',
} as const;
export type AccountKind = keyof typeof accountKinds;
export type CategoryKind = keyof typeof categoryKinds;
export type MovementKind = keyof typeof movementKinds;
export type PaymentMethod = keyof typeof paymentMethods;
export type Profile = { id: string; name: string; email: string };
export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  institution: string | null;
  restricted: boolean;
  restriction: string | null;
  openingCents: string;
  openingDate: string;
  balanceCents: string;
  reservedCents: string;
  availableCents: string;
  archived: boolean;
};
export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  archived: boolean;
};
export type Place = {
  id: string;
  name: string;
  detail: string | null;
  archived: boolean;
};
export type Overview = {
  accounts: Account[];
  freeCents: string;
  reservedCents: string;
  restrictedCents: string;
  totalCents: string;
};
export type Catalog = {
  overview: Overview;
  categories: Category[];
  places: Place[];
};
export type Frequency = 'weekly' | 'fortnight' | 'monthly' | 'annual';
export type Schedule = {
  frequency: Frequency;
  manual: boolean;
  installments: boolean;
  count?: number;
  until?: string;
};
export type Upcoming = {
  title?: string;
  id: string;
  index: number;
  date: string;
  label: string;
  amountCents: number;
  kind: 'income' | 'expense';
  accountId: string;
  categoryId: string;
  manual: boolean;
  note?: string;
};
export type Forecast = {
  items: Upcoming[];
  projected: string;
  current: string;
  today: string;
};
export type Movement = {
  goalId?: string;
  goalName?: string;
  automaticBudget?: boolean;
  title?: string;
  repeatLabel?: string;
  id: string;
  kind: MovementKind;
  accountId: string;
  destinationId: string | null;
  categoryId: string | null;
  placeId: string | null;
  amountCents: string;
  effectiveDate: string;
  source: string | null;
  paymentMethod: PaymentMethod | null;
  note: string | null;
  adjustmentDirection: 'credit' | 'debit' | null;
  canceled: boolean;
  version: number;
};
export type Ledger = {
  items: (Movement & { direction: 'credit' | 'debit' | null })[];
  nextOffset: number | null;
  incomeCents: string;
  expenseCents: string;
  netCents: string;
};
export type MovementDetail = {
  allocations: BudgetAllocation[];
  movement: Movement;
  history: {
    version: number;
    action: 'created' | 'corrected' | 'classified' | 'canceled';
    snapshot: Movement;
    recordedAt: string;
  }[];
};

export type BudgetAllocation = {
  budgetId: string;
  name: string;
  amountCents: string;
  month: string;
};
export type Budget = {
  categoryIds?: string[];
  id: string;
  name: string;
  month: string;
  limitCents: string;
  spentCents: string;
  remainingCents: string;
  exceededCents: string;
};
export type Goal = {
  planningFrom?: string;
  archived?: boolean;
  hasHistory?: boolean;
  id: string;
  name: string;
  accountId: string;
  targetCents: string;
  dueDate: string | null;
  reservedCents: string;
  remainingCents: string;
  progressHundredths: string;
};
export type GoalEntry = {
  adjustment?: 'external' | 'account';
  month?: string;
  description?: string;
  movementId?: string;
  id: string;
  amountCents: string;
  recordedAt: string;
};

export type MonthlyPlan = {
  income: string;
  recurring: string;
  extra: string;
  budgets: string;
  covered: string;
  deposits: string;
  committed: string;
  remaining: string;
  released: string;
};
