import { Touch as Pressable } from './ui';
import { StyleSheet, Text, View } from 'react-native';
import { movementKinds, type Catalog, type Movement } from './types';
import {
  Icon,
  IconBadge,
  colors,
  displayDate,
  money,
  styles,
  type IconName,
} from './ui';

export const movementIcons = {
  income: 'arrow-down-outline',
  expense: 'arrow-up-outline',
  transfer: 'swap-horizontal-outline',
  adjustment: 'options-outline',
} satisfies Record<Movement['kind'], IconName>;

export function movementPresentation(item: Movement, data: Catalog) {
  const account =
    data.overview.accounts.find(({ id }) => id === item.accountId)?.name ??
    'Conta';
  const destination = data.overview.accounts.find(
    ({ id }) => id === item.destinationId,
  )?.name;
  const category = data.categories.find(
    ({ id }) => id === item.categoryId,
  )?.name;
  const place = data.places.find(({ id }) => id === item.placeId)?.name;
  const title =
    item.kind === 'income'
      ? item.source || category || 'Receita'
      : item.kind === 'expense'
        ? place || category || item.note || 'Despesa'
        : movementKinds[item.kind];
  const accountPath = item.goalName
    ? item.goalName + ' · ' + account
    : destination
      ? account + ' → ' + destination
      : account;
  const subtitle =
    category && category !== title
      ? category + ' · ' + accountPath
      : accountPath;
  return { title, subtitle, accountPath, category, place };
}

export function movementAmount(
  item: Movement & { direction?: 'credit' | 'debit' | null },
) {
  const direction =
    item.kind === 'adjustment' ? item.adjustmentDirection : item.direction;
  return (
    (item.kind === 'income' || direction === 'credit'
      ? '+ '
      : item.kind === 'expense' || direction === 'debit'
        ? '− '
        : '') + money(item.amountCents)
  );
}

export function TransactionRow({
  item,
  data,
  onPress,
  showDate,
  hidden,
  last,
}: {
  item: Movement & { direction?: 'credit' | 'debit' | null };
  data: Catalog;
  onPress: () => void;
  showDate?: boolean;
  hidden?: boolean;
  last?: boolean;
}) {
  const presentation = movementPresentation(item, data);
  const title = item.title
    ? presentation.category || movementKinds[item.kind]
    : presentation.title;
  const subtitle = item.title
    ? presentation.accountPath
    : presentation.subtitle;
  const amount = hidden ? '••••' : movementAmount(item);
  const supporting = item.canceled
    ? 'Cancelado'
    : [item.repeatLabel, subtitle].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, item.title, supporting, amount]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={[rowStyles.row, !last && styles.divider]}
    >
      <IconBadge
        name={movementIcons[item.kind]}
        tone={
          item.kind === 'income'
            ? 'green'
            : item.kind === 'expense'
              ? 'coral'
              : 'muted'
        }
        size={36}
      />
      <View style={rowStyles.labels}>
        <Text style={styles.label} numberOfLines={1}>
          {title}
        </Text>
        {!!item.title && (
          <Text style={[styles.text, { fontSize: 13 }]} numberOfLines={2}>
            {item.title}
          </Text>
        )}
        <Text style={styles.hint} numberOfLines={1}>
          {supporting}
        </Text>
      </View>
      <View style={rowStyles.trailing}>
        <Text
          style={[
            styles.number,
            { fontSize: 13 },
            item.kind === 'income' && { color: colors.green },
            item.canceled && {
              color: colors.muted,
              textDecorationLine: 'line-through',
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          {amount}
        </Text>
        {showDate && (
          <Text style={rowStyles.date}>
            {displayDate(item.effectiveDate).slice(0, 5)}
          </Text>
        )}
        {!showDate && item.kind === 'transfer' && item.direction && (
          <Text style={rowStyles.date}>
            {item.direction === 'credit' ? 'Entrada' : 'Saída'}
          </Text>
        )}
      </View>
      <Icon name="chevron-forward" size={15} color={colors.muted} />
    </Pressable>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 8,
    minHeight: 60,
  },
  labels: { flex: 1, minWidth: 0, gap: 1 },
  trailing: { alignItems: 'flex-end', maxWidth: '36%' },
  date: { ...styles.hint, fontSize: 11 },
});
