import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import type { FinanceApi } from './api';
import { DateField } from './DateField';
import { ActivityTotals } from './HomeScreen';
import {
  movementKinds,
  paymentMethods,
  type Catalog,
  type Ledger,
  type MovementDetail,
} from './types';
import {
  movementAmount,
  movementIcons,
  movementPresentation,
  TransactionRow,
} from './Transactions';
import {
  Button,
  Card,
  Choices,
  EmptyState,
  ErrorText,
  IconBadge,
  Loading,
  SelectField,
  Sheet,
  Submit,
  colors,
  displayDate,
  errorMessage,
  localDate,
  money,
  monthLabel,
  optionsOf,
  styles,
} from './ui';
import { useResource } from './useResource';

const all = { value: '', label: 'Todos' };
const historyLabels = {
  created: 'Registrado',
  corrected: 'Corrigido',
  classified: 'Dados atualizados',
  canceled: 'Cancelado',
};

function defaultFilters() {
  const today = localDate();
  return {
    from: today.slice(0, 7) + '-01',
    to: today,
    kind: '',
    accountId: '',
    categoryId: '',
    placeId: '',
    includeCanceled: 'false',
  };
}

export function LedgerScreen({
  api,
  data,
  revision,
  openMovement,
  onNew,
}: {
  api: FinanceApi;
  data: Catalog;
  revision: number;
  openMovement: (id: string) => void;
  onNew: () => void;
}) {
  const [applied, setApplied] = useState(defaultFilters);
  const [filters, setFilters] = useState(defaultFilters);
  const [filtering, setFiltering] = useState(false);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<Ledger | null>(null);
  const [error, setError] = useState('');
  const query = Object.entries(applied)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  const path = '/movements?' + query;

  useEffect(() => {
    let active = true;
    setError('');
    setResult(null);
    api
      .get<Ledger>(path)
      .then((value) => {
        if (active) setResult(value);
      })
      .catch((failure: unknown) => {
        if (active) setError(errorMessage(failure));
      });
    return () => {
      active = false;
    };
  }, [api, path, revision, reload]);

  const select = (key: keyof typeof filters) => (value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const openFilters = () => {
    setFilters(applied);
    setFiltering((open) => !open);
  };
  const applyFilters = () => {
    setApplied(filters);
    setFiltering(false);
  };
  const standard = defaultFilters();
  const period =
    applied.from === standard.from && applied.to === standard.to
      ? monthLabel(standard.from.slice(0, 7))
      : applied.from && applied.to
        ? displayDate(applied.from) + ' a ' + displayDate(applied.to)
        : applied.from
          ? 'Desde ' + displayDate(applied.from)
          : applied.to
            ? 'Até ' + displayDate(applied.to)
            : 'Todos os períodos';
  const refinements = [
    applied.kind,
    applied.accountId,
    applied.categoryId,
    applied.placeId,
    applied.includeCanceled === 'true' ? 'cancelados' : '',
  ].filter(Boolean).length;
  const groups = new Map<string, Ledger['items']>();
  for (const item of result?.items ?? []) {
    const list = groups.get(item.effectiveDate);
    if (list) list.push(item);
    else groups.set(item.effectiveDate, [item]);
  }
  const filtered =
    query !==
    Object.entries(standard)
      .filter(([, value]) => value)
      .map(([key, value]) => key + '=' + value)
      .join('&');

  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Extrato
      </Text>
      <View style={ledger.toolbar}>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <Button
            title={period}
            icon="calendar-outline"
            size="small"
            onPress={openFilters}
          />
        </View>
        <Button
          title={
            filtering
              ? 'Fechar filtros'
              : refinements
                ? `Filtros (${refinements})`
                : 'Filtros'
          }
          icon={filtering ? 'close' : 'options-outline'}
          size="small"
          onPress={openFilters}
        />
      </View>
      {filtering && (
        <Card>
          <Text style={styles.section}>Filtrar lançamentos</Text>
          <View style={ledger.period}>
            <View style={ledger.periodCell}>
              <DateField
                label="De"
                value={filters.from}
                onChange={select('from')}
                optional
              />
            </View>
            <View style={ledger.periodCell}>
              <DateField
                label="Até"
                value={filters.to}
                onChange={select('to')}
                optional
              />
            </View>
          </View>
          <SelectField
            label="Tipo"
            value={filters.kind}
            options={[all, ...optionsOf(movementKinds)]}
            onChange={select('kind')}
          />
          <SelectField
            label="Conta"
            value={filters.accountId}
            options={[
              all,
              ...data.overview.accounts.map(({ id, name }) => ({
                value: id,
                label: name,
              })),
            ]}
            onChange={select('accountId')}
            searchable
          />
          <SelectField
            label="Categoria"
            value={filters.categoryId}
            options={[
              all,
              ...data.categories.map(({ id, name }) => ({
                value: id,
                label: name,
              })),
            ]}
            onChange={select('categoryId')}
            searchable
          />
          <SelectField
            label="Estabelecimento"
            value={filters.placeId}
            options={[
              all,
              ...data.places.map(({ id, name, detail }) => ({
                value: id,
                label: detail ? name + ' · ' + detail : name,
              })),
            ]}
            onChange={select('placeId')}
            searchable
          />
          <Choices
            label="Cancelamentos"
            value={filters.includeCanceled}
            onChange={select('includeCanceled')}
            options={[
              { value: 'false', label: 'Só vigentes' },
              { value: 'true', label: 'Incluir cancelados' },
            ]}
          />
          <Button
            title="Aplicar filtros"
            variant="primary"
            onPress={applyFilters}
          />
          <Button
            title="Limpar filtros"
            variant="quiet"
            onPress={() => {
              setFilters(defaultFilters());
              setApplied(defaultFilters());
              setFiltering(false);
            }}
          />
        </Card>
      )}
      <ErrorText error={error} />
      {error && (
        <Button
          title="Tentar novamente"
          onPress={() => setReload((current) => current + 1)}
        />
      )}
      {!result && !error && <Loading label="Carregando extrato…" />}
      {result && (
        <>
          <ActivityTotals totals={result} showNet />
          {!groups.size && (
            <EmptyState
              icon="receipt-outline"
              title="Nenhum lançamento neste período"
              description={
                filtered
                  ? 'Tente outro período ou ajuste os filtros.'
                  : undefined
              }
              action={filtered ? 'Ajustar filtros' : 'Novo lançamento'}
              onAction={filtered ? openFilters : onNew}
            />
          )}
          {[...groups].map(([date, items]) => (
            <View key={date} style={styles.stack}>
              <Text style={ledger.day}>{dayLabel(date)}</Text>
              <Card style={ledger.list}>
                {items.map((item, index) => (
                  <TransactionRow
                    key={item.id}
                    item={item}
                    data={data}
                    last={index === items.length - 1}
                    onPress={() => openMovement(item.id)}
                  />
                ))}
              </Card>
            </View>
          ))}
          {result.nextOffset !== null && (
            <Submit
              title="Carregar mais"
              variant="secondary"
              submit={async () => {
                const page = await api.get<Ledger>(
                  path + '&offset=' + result.nextOffset,
                );
                setResult((current) => {
                  if (current !== result) return current;
                  const seen = new Set(current.items.map(({ id }) => id));
                  return {
                    ...page,
                    items: [
                      ...current.items,
                      ...page.items.filter(({ id }) => !seen.has(id)),
                    ],
                  };
                });
              }}
            />
          )}
        </>
      )}
    </>
  );
}

function dayLabel(date: string) {
  const today = localDate();
  if (date === today) return 'Hoje · ' + displayDate(date).slice(0, 5);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return date === localDate(yesterday)
    ? 'Ontem · ' + displayDate(date).slice(0, 5)
    : displayDate(date);
}

export function MovementPanel({
  api,
  data,
  id,
  close,
  edit,
  changed,
}: {
  api: FinanceApi;
  data: Catalog;
  id: string;
  close: () => void;
  edit: (detail: MovementDetail) => void;
  changed: () => void;
}) {
  const detail = useResource<MovementDetail>(api, '/movements/' + id);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const record = detail.data;
  const item = record?.movement;
  const description = item && movementPresentation(item, data);
  return (
    <Sheet title="Detalhes do lançamento" close={close}>
      <ErrorText error={detail.error} />
      {detail.error && (
        <Button title="Tentar novamente" onPress={detail.reload} />
      )}
      {!record && !detail.error && <Loading />}
      {record && item && description && (
        <>
          <View style={ledger.detailHero}>
            <IconBadge
              name={movementIcons[item.kind]}
              tone={item.kind === 'expense' ? 'coral' : 'green'}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.section}>{description.title}</Text>
              <Text style={styles.hint}>
                {displayDate(item.effectiveDate)} ·{' '}
                {item.canceled ? 'Cancelado' : movementKinds[item.kind]}
              </Text>
            </View>
            <Text
              style={[styles.number, { fontSize: 16, maxWidth: '43%' }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {movementAmount(item)}
            </Text>
          </View>
          <Card>
            <DetailLine label="Conta" value={description.accountPath} />
            {description.category && (
              <DetailLine label="Categoria" value={description.category} />
            )}
            {description.place && (
              <DetailLine label="Estabelecimento" value={description.place} />
            )}
            {item.source && <DetailLine label="Origem" value={item.source} />}
            {item.repeatLabel && (
              <DetailLine label="Repetição" value={item.repeatLabel} />
            )}
            {item.paymentMethod && (
              <DetailLine
                label="Pagamento"
                value={paymentMethods[item.paymentMethod]}
              />
            )}
            {!!item.title && <DetailLine label="Título" value={item.title} />}
            {item.note && (
              <DetailLine
                label={
                  item.kind === 'adjustment' ? 'Motivo do ajuste' : 'Observação'
                }
                value={item.note}
              />
            )}
            {item.adjustmentDirection && (
              <DetailLine
                label="Direção"
                value={
                  item.adjustmentDirection === 'credit'
                    ? 'Aumento do saldo'
                    : 'Redução do saldo'
                }
              />
            )}
          </Card>
          {!!record.allocations?.length && (
            <Card>
              <Text style={styles.section}>Orçamentos</Text>
              {record.allocations.map((entry) => (
                <DetailLine
                  key={entry.budgetId}
                  label={entry.name}
                  value={money(entry.amountCents)}
                />
              ))}
            </Card>
          )}
          {!item.canceled && (
            <>
              <Button
                title="Corrigir lançamento"
                icon="pencil-outline"
                variant="primary"
                onPress={() => edit(record)}
                disabled={busy}
              />
              <Button
                title="Cancelar lançamento"
                variant="danger"
                disabled={busy}
                busy={busy}
                onPress={() => {
                  Alert.alert(
                    'Cancelar lançamento',
                    'O saldo será recalculado e o registro ficará no histórico.',
                    [
                      { text: 'Voltar', style: 'cancel' },
                      {
                        text: 'Confirmar cancelamento',
                        style: 'destructive',
                        onPress: async () => {
                          setBusy(true);
                          setError('');
                          try {
                            await api.write(
                              '/movements/' + item.id + '/cancel',
                              'POST',
                              { expectedVersion: item.version },
                            );
                            changed();
                          } catch (failure) {
                            setError(errorMessage(failure));
                          } finally {
                            setBusy(false);
                          }
                        },
                      },
                    ],
                  );
                }}
              />
              <ErrorText error={error} />
            </>
          )}
          <Button
            title={historyOpen ? 'Ocultar histórico' : 'Ver histórico'}
            icon="time-outline"
            variant="quiet"
            onPress={() => setHistoryOpen((current) => !current)}
          />
          {historyOpen &&
            record.history.map(({ version, action, snapshot, recordedAt }) => (
              <Card key={version}>
                <Text style={styles.label}>
                  {historyLabels[action]} ·{' '}
                  {new Date(recordedAt).toLocaleString('pt-BR')}
                </Text>
                <Text style={styles.text}>
                  {displayDate(snapshot.effectiveDate)} ·{' '}
                  {movementKinds[snapshot.kind]} · {money(snapshot.amountCents)}
                </Text>
                <Text style={styles.hint}>
                  {movementPresentation(snapshot, data).subtitle}
                </Text>
                {(snapshot.adjustmentDirection || snapshot.paymentMethod) && (
                  <Text style={styles.hint}>
                    {snapshot.adjustmentDirection
                      ? snapshot.adjustmentDirection === 'credit'
                        ? 'Aumento do saldo'
                        : 'Redução do saldo'
                      : snapshot.paymentMethod &&
                        paymentMethods[snapshot.paymentMethod]}
                  </Text>
                )}
                {!!snapshot.title && (
                  <Text style={styles.text}>{snapshot.title}</Text>
                )}
                {snapshot.note && (
                  <Text style={styles.hint}>{snapshot.note}</Text>
                )}
              </Card>
            ))}
        </>
      )}
    </Sheet>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.between}>
      <Text style={{ ...styles.hint, flex: 1 }}>{label}</Text>
      <Text style={{ ...styles.label, flex: 2, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const ledger = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  period: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  periodCell: { flex: 1, minWidth: 128 },
  list: { paddingHorizontal: 12, paddingVertical: 2, gap: 0 },
  day: { ...styles.hint, fontSize: 12, marginLeft: 2 },
  detailHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.mint,
    borderRadius: 15,
    padding: 12,
  },
});
