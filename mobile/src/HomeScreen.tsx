import { Touch as Pressable } from './ui';
import { StyleSheet, Text, View, type DimensionValue } from 'react-native';
import type { FinanceApi } from './api';
import { TransactionRow } from './Transactions';
import {
  accountKinds,
  type Account,
  type Catalog,
  type Ledger,
  type MovementKind,
} from './types';
import {
  Button,
  Card,
  EmptyState,
  ErrorText,
  Icon,
  IconBadge,
  IconButton,
  Loading,
  SectionHeader,
  colors,
  fonts,
  localDate,
  money,
  monthLabel,
  styles,
  type IconName,
} from './ui';
import { useResource } from './useResource';

const actions = [
  {
    name: 'Despesa',
    icon: 'arrow-up-outline',
    tone: 'coral',
    target: 'expense',
  },
  {
    name: 'Receita',
    icon: 'arrow-down-outline',
    tone: 'green',
    target: 'income',
  },
  {
    name: 'Transferir',
    icon: 'swap-horizontal-outline',
    tone: 'muted',
    target: 'transfer',
  },
] as const;

export const accountIcons = {
  bank: 'business-outline',
  wallet: 'wallet-outline',
  cash: 'cash-outline',
  benefit: 'card-outline',
} satisfies Record<Account['kind'], IconName>;

export function HomeScreen({
  name,
  api,
  data,
  revision,
  hidden,
  toggleValues,
  open,
  newEntry,
  openMovement,
}: {
  name: string;
  api: FinanceApi;
  data: Catalog;
  revision: number;
  hidden: boolean;
  toggleValues: () => void;
  open: (next: 'ledger' | 'catalog', accountId?: string) => void;
  newEntry: (kind: MovementKind) => void;
  openMovement: (id: string) => void;
}) {
  const today = localDate();
  const month = today.slice(0, 7);
  const overview = data.overview;
  const accounts = overview.accounts.filter((account) => !account.archived);
  const activity = useResource<Ledger>(
    api,
    `/movements?from=${month}-01&to=${today}`,
    revision,
  );
  const visibleMoney = (cents: string) => (hidden ? '••••••' : money(cents));

  return (
    <>
      <View style={{ gap: 3 }}>
        <Text accessibilityRole="header" style={styles.heading}>
          {name.trim()
            ? 'Olá, ' + name.trim().split(/\s+/).slice(0, 2).join(' ')
            : 'Visão geral'}
        </Text>
        <Text style={styles.hint}>{monthLabel(month)}</Text>
      </View>
      <View style={home.hero}>
        <View pointerEvents="none" style={home.orbit} />
        <View pointerEvents="none" style={home.innerOrbit} />
        <View style={styles.between}>
          <View style={home.heroTag}>
            <Icon name="wallet-outline" color={colors.bright} size={18} />
            <Text style={home.heroLabel}>Saldo disponível</Text>
          </View>
          <IconButton
            icon={hidden ? 'eye-off-outline' : 'eye-outline'}
            label={
              hidden ? 'Mostrar valores do início' : 'Ocultar valores do início'
            }
            light
            onPress={toggleValues}
          />
        </View>
        <Text
          onPress={toggleValues}
          accessibilityRole="button"
          accessibilityHint={hidden ? 'Mostrar valores' : 'Ocultar valores'}
          style={home.heroAmount}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {visibleMoney(overview.freeCents)}
        </Text>
        <View style={home.summaryRule} />
        <View style={home.heroTotals}>
          <HeroMetric
            label="Total em contas"
            value={visibleMoney(overview.totalCents)}
          />
          <HeroMetric
            label="Uso restrito"
            value={visibleMoney(overview.restrictedCents)}
          />
        </View>
        {overview.reservedCents !== '0' && (
          <View style={home.reserved}>
            <Icon name="flag-outline" color={colors.bright} size={14} />
            <Text style={home.heroLabel}>Reservado em metas</Text>
            <Text style={home.reserveTotal}>
              {visibleMoney(overview.reservedCents)}
            </Text>
          </View>
        )}
        {overview.freeCents.startsWith('-') && !hidden && (
          <Text style={home.warning}>Saldo disponível negativo</Text>
        )}
      </View>

      <View style={home.actions}>
        {actions.map((item) => (
          <Pressable
            key={item.target}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            onPress={() => newEntry(item.target)}
            style={[home.action]}
          >
            <IconBadge name={item.icon} tone={item.tone} size={40} />
            <Text style={home.actionLabel}>{item.name}</Text>
          </Pressable>
        ))}
      </View>

      <View style={home.section}>
        <SectionHeader
          title="Movimentação do mês"
          action="Ver extrato"
          onAction={() => open('ledger')}
        />
        {activity.data ? (
          <ActivityTotals totals={activity.data} hidden={hidden} showNet />
        ) : activity.error ? (
          <Card>
            <ErrorText error={activity.error} />
            <Button title="Tentar novamente" onPress={activity.reload} />
          </Card>
        ) : (
          <Loading label="Carregando movimentações…" />
        )}
      </View>

      <View style={home.section}>
        <SectionHeader
          title="Minhas contas"
          action={accounts.length ? 'Gerenciar' : undefined}
          onAction={() => open('catalog')}
        />
        {accounts.length ? (
          <Card style={home.listCard}>
            {accounts.map((account, index) => (
              <AccountRow
                key={account.id}
                account={account}
                hidden={hidden}
                last={index === accounts.length - 1}
                onPress={() => open('catalog', account.id)}
              />
            ))}
          </Card>
        ) : (
          <EmptyState
            icon="wallet-outline"
            title="Cadastre sua primeira conta"
            description="Adicione seu banco, dinheiro ou vale para acompanhar o saldo."
            action="Cadastrar conta"
            onAction={() => open('catalog')}
          />
        )}
      </View>

      {activity.data && (
        <View style={home.section}>
          <SectionHeader
            title="Últimos lançamentos"
            action={activity.data.items.length ? 'Ver todos' : undefined}
            onAction={() => open('ledger')}
          />
          {activity.data.items.length ? (
            <Card style={home.listCard}>
              {activity.data.items.slice(0, 4).map((item, index, shown) => (
                <TransactionRow
                  key={item.id}
                  item={item}
                  data={data}
                  hidden={hidden}
                  showDate
                  last={index === shown.length - 1}
                  onPress={() => openMovement(item.id)}
                />
              ))}
            </Card>
          ) : (
            <EmptyState
              icon="receipt-outline"
              title="Nenhum lançamento neste mês"
            />
          )}
        </View>
      )}
    </>
  );
}

function HeroMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={home.heroMetric}>
      <Text style={home.heroLabel}>{label}</Text>
      <Text
        style={home.heroMetricValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
    </View>
  );
}

function AccountRow({
  account,
  hidden,
  last,
  onPress,
}: {
  account: Account;
  hidden: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const negativeAvailable = account.availableCents.startsWith('-');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Gerenciar ' + account.name}
      onPress={onPress}
      style={[home.account, !last && styles.divider]}
    >
      <IconBadge
        name={accountIcons[account.kind]}
        tone={account.restricted ? 'amber' : 'green'}
        size={37}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.label} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={styles.hint} numberOfLines={1}>
          {account.restricted
            ? account.restriction || 'Uso restrito'
            : account.institution || 'Uso livre'}
        </Text>
        {!hidden && account.reservedCents !== '0' && (
          <Text style={negativeAvailable ? styles.error : styles.hint}>
            {negativeAvailable ? 'Disponível negativo' : 'Disponível'}{' '}
            {money(account.availableCents)}
          </Text>
        )}
      </View>
      <Text
        style={[styles.number, { fontSize: 13, maxWidth: '42%' }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
      >
        {hidden ? '••••' : money(account.balanceCents)}
      </Text>
      <Icon name="chevron-forward" size={15} color={colors.muted} />
    </Pressable>
  );
}

export function ActivityTotals({
  totals,
  hidden = false,
  showNet = false,
}: {
  totals: Pick<Ledger, 'incomeCents' | 'expenseCents' | 'netCents'>;
  hidden?: boolean;
  showNet?: boolean;
}) {
  const income = BigInt(totals.incomeCents);
  const expense = BigInt(totals.expenseCents);
  const sum = income + expense;
  const incomeShare = sum > 0n ? Number((income * 1000n) / sum) / 10 : 0;
  const show = (cents: string) => (hidden ? '••••' : money(cents));
  return (
    <Card style={home.activity}>
      <View style={home.activityColumns}>
        <ActivityMetric
          title="Receitas"
          value={show(totals.incomeCents)}
          color={colors.green}
          icon="arrow-down-outline"
        />
        <View style={home.activitySeparator} />
        <ActivityMetric
          title="Despesas"
          value={show(totals.expenseCents)}
          color={colors.coral}
          icon="arrow-up-outline"
        />
      </View>
      {sum > 0n && !hidden && (
        <View
          accessible
          accessibilityLabel="Proporção entre receitas e despesas"
          style={home.activityTrack}
        >
          {incomeShare > 0 && (
            <View
              style={{
                width: (incomeShare + '%') as DimensionValue,
                backgroundColor: colors.green,
              }}
            />
          )}
          {incomeShare < 100 && (
            <View style={{ flex: 1, backgroundColor: '#C86959' }} />
          )}
        </View>
      )}
      {showNet && (
        <View style={home.net}>
          <Text style={styles.hint}>Resultado do período</Text>
          <Text
            style={[
              styles.number,
              totals.netCents.startsWith('-') &&
                !hidden && { color: colors.coral },
            ]}
          >
            {show(totals.netCents)}
          </Text>
        </View>
      )}
    </Card>
  );
}

function ActivityMetric({
  title,
  value,
  color,
  icon,
}: {
  title: string;
  value: string;
  color: string;
  icon: IconName;
}) {
  return (
    <View style={home.activityMetric}>
      <View style={home.metricLabel}>
        <Icon name={icon} color={color} size={15} />
        <Text style={styles.hint}>{title}</Text>
      </View>
      <Text
        style={[styles.number, home.metricNumber]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
    </View>
  );
}

const home = StyleSheet.create({
  hero: {
    gap: 9,
    padding: 16,
    borderRadius: 21,
    overflow: 'hidden',
    backgroundColor: colors.forest,
  },
  orbit: {
    position: 'absolute',
    top: -91,
    right: -83,
    width: 255,
    height: 255,
    borderRadius: 128,
    borderWidth: 1,
    borderColor: '#417163',
    backgroundColor: '#174A3B',
  },
  innerOrbit: {
    position: 'absolute',
    top: -66,
    right: -66,
    width: 198,
    height: 198,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#568579',
  },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  heroLabel: { fontFamily: fonts.semibold, color: '#D2EDE1', fontSize: 12 },
  heroAmount: {
    fontFamily: fonts.heavy,
    color: colors.white,
    fontSize: 36,
    letterSpacing: -1.65,
    fontVariant: ['tabular-nums'],
  },
  summaryRule: { height: 1, backgroundColor: '#416356' },
  heroTotals: { flexDirection: 'row', gap: 12 },
  heroMetric: { flex: 1, minWidth: 0, gap: 2 },
  heroMetricValue: {
    fontFamily: fonts.bold,
    color: colors.white,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  reserved: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  reserveTotal: { fontFamily: fonts.bold, color: colors.bright, fontSize: 12 },
  warning: { color: '#F9CFC4', fontFamily: fonts.bold, fontSize: 12 },
  actions: { flexDirection: 'row', gap: 5 },
  action: {
    flex: 1,
    alignItems: 'center',
    minHeight: 69,
    gap: 5,
    paddingVertical: 4,
    borderRadius: 14,
  },
  actionLabel: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.ink,
    textAlign: 'center',
  },
  section: { gap: 5 },
  listCard: { paddingVertical: 2, paddingHorizontal: 11, gap: 0 },
  account: {
    minHeight: 59,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activity: { gap: 9, padding: 12 },
  activityColumns: { alignItems: 'stretch', flexDirection: 'row', gap: 10 },
  activitySeparator: { width: 1, backgroundColor: colors.line },
  activityMetric: { flex: 1, minWidth: 0, gap: 2 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metricNumber: { fontSize: 17 },
  activityTrack: {
    height: 6,
    borderRadius: 4,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: colors.mint,
  },
  net: {
    ...styles.between,
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingTop: 8,
  },
});
