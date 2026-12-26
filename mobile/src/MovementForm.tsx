import { Touch as Pressable } from './ui';
import { FormScroll } from './KeyboardForm';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FinanceApi } from './api';
import { DateField } from './DateField';
import {
  movementKinds,
  paymentMethods,
  type Budget,
  type BudgetAllocation,
  type Catalog,
  type Movement,
  type MovementKind,
  type Frequency,
  type PaymentMethod,
} from './types';
import {
  Button,
  Card,
  Choices,
  ErrorText,
  Field,
  Icon,
  SelectField,
  Submit,
  colors,
  displayDate,
  editMoney,
  localDate,
  money,
  optionsOf,
  parseMoney,
  styles,
  validMonth,
} from './ui';
import { useResource } from './useResource';

type FormProps = {
  api: FinanceApi;
  data: Catalog;
  initialKind: MovementKind;
  item?: Movement;
  allocations?: BudgetAllocation[];
  done: (scheduled: boolean) => void;
  openCatalog: (section: 'accounts' | 'categories') => void;
};

export function MovementForm(props: FormProps) {
  const { item, initialKind } = props;
  const [kind, setKind] = useState(item?.kind ?? initialKind);
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const kinds: MovementKind[] = !item
    ? ['expense', 'income', 'transfer']
    : item.kind === 'expense' || item.kind === 'income'
      ? ['expense', 'income']
      : [item.kind];
  const index = kinds.indexOf(kind);
  const adjusting = index < 0;
  useLayoutEffect(() => {
    if (width && index >= 0)
      pager.current?.scrollTo({ x: index * width, animated: false });
  }, [index, width]);
  function changeKind(next: MovementKind) {
    Keyboard.dismiss();
    setKind(next);
  }
  return (
    <View style={{ flex: 1 }}>
      {!adjusting && kinds.length > 1 && (
        <View
          style={[form.content, { paddingHorizontal: 18, paddingVertical: 7 }]}
        >
          <Choices
            label=""
            value={kind}
            options={kinds.map((value) => ({
              value,
              label: movementKinds[value],
            }))}
            onChange={changeKind}
            segmented
          />
        </View>
      )}
      <ScrollView
        horizontal
        ref={pager}
        pagingEnabled
        directionalLockEnabled
        style={adjusting ? { display: 'none' } : { flex: 1 }}
        scrollEnabled={kinds.length > 1}
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w) setWidth(w);
        }}
        onScrollBeginDrag={Keyboard.dismiss}
        onMomentumScrollEnd={(e) => {
          const next = kinds[Math.round(e.nativeEvent.contentOffset.x / width)];
          if (next && next !== kind) changeKind(next);
        }}
      >
        {width > 0 &&
          kinds.map((value) => (
            <View
              key={value}
              style={{ width }}
              accessibilityElementsHidden={value !== kind}
              importantForAccessibility={
                value === kind ? 'auto' : 'no-hide-descendants'
              }
            >
              <MovementPage {...props} kind={value} changeKind={changeKind} />
            </View>
          ))}
      </ScrollView>
      {adjusting && (
        <MovementPage {...props} kind="adjustment" changeKind={changeKind} />
      )}
    </View>
  );
}

function MovementPage({
  api,
  data,
  kind,
  item,
  allocations = [],
  done,
  openCatalog,
  changeKind,
}: FormProps & {
  kind: MovementKind;
  changeKind: (next: MovementKind) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [accountId, setAccountId] = useState(item?.accountId ?? '');
  const [destinationId, setDestinationId] = useState(item?.destinationId ?? '');
  const [categoryId, setCategoryId] = useState(
    item?.kind === kind ? (item.categoryId ?? '') : '',
  );
  const [placeId, setPlaceId] = useState(item?.placeId ?? '');
  const [amount, setAmount] = useState(item ? editMoney(item.amountCents) : '');
  const [date, setDate] = useState(item?.effectiveDate ?? localDate());
  const [budgetAmounts, setBudgetAmounts] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        allocations.map(({ budgetId, amountCents }) => [
          budgetId,
          editMoney(amountCents),
        ]),
      ),
  );
  const [budgetMonth, setBudgetMonth] = useState(date.slice(0, 7));
  const [source, setSource] = useState(item?.source ?? '');
  const [payment, setPayment] = useState<PaymentMethod | ''>(
    item?.paymentMethod ?? '',
  );
  const [entryTitle, setEntryTitle] = useState(item?.title ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [adjustmentDirection, setAdjustmentDirection] = useState(
    item?.adjustmentDirection ?? 'credit',
  );

  const account = data.overview.accounts.find(({ id }) => id === accountId);
  const accountOptions = data.overview.accounts
    .filter(
      (candidate) =>
        (!candidate.archived &&
          (kind !== 'transfer' || !candidate.restricted)) ||
        candidate.id === item?.accountId ||
        candidate.id === item?.destinationId,
    )
    .map(({ id, name, balanceCents }) => ({
      value: id,
      label: name,
      caption: money(balanceCents),
    }));
  const categoryOptions = data.categories
    .filter(
      (option) =>
        option.kind === kind &&
        (!option.archived || option.id === item?.categoryId),
    )
    .map(({ id, name }) => ({ value: id, label: name }));
  const placeOptions = data.places
    .filter((place) => !place.archived || place.id === item?.placeId)
    .map(({ id, name, detail }) => ({
      value: id,
      label: detail ? name + ' · ' + detail : name,
    }));
  const [repeat, setRepeat] = useState<Frequency | 'none' | 'split'>('none');
  const [end, setEnd] = useState<'never' | 'count' | 'date'>('never');
  const [count, setCount] = useState('');
  const [until, setUntil] = useState('');
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const split = repeat === 'split' && kind === 'expense';
  const needsCategory = kind === 'expense' || kind === 'income';
  const recurring =
    !item &&
    needsCategory &&
    repeat !== 'none' &&
    (repeat !== 'split' || split);
  const formDate = kind === 'adjustment' ? (account?.openingDate ?? '') : date;
  const month = date.slice(0, 7);
  const assigned = Object.entries(budgetAmounts).filter(([, value]) =>
    value.trim(),
  );
  const budgetReview =
    assigned.length > 0 && (month !== budgetMonth || kind !== 'expense');
  const budgets = useResource<Budget[]>(
    api,
    kind === 'expense' && validMonth.test(month) && !budgetReview
      ? '/budgets?month=' + month
      : null,
  );

  async function save() {
    if (!accountId) throw new Error('Selecione uma conta.');
    if (kind === 'transfer' && !destinationId)
      throw new Error('Selecione a conta de destino.');
    if (needsCategory && !categoryId)
      throw new Error('Selecione uma categoria.');
    if (budgetReview)
      throw new Error('Revise as atribuições de orçamento antes de salvar.');
    const budgetAllocations = assigned.map(([budgetId, value]) => ({
      budgetId,
      amountCents: parseMoney(value),
    }));
    if (!recurring && formDate > localDate())
      throw new Error('Para uma data futura, selecione uma repetição.');
    if (recurring && !split && end === 'date' && !until)
      throw new Error('Selecione a data final.');
    await api.write(
      recurring ? '/series' : item ? '/movements/' + item.id : '/movements',
      item ? 'PATCH' : 'POST',
      {
        ...(recurring && {
          schedule: {
            frequency: split ? 'monthly' : repeat,
            manual: mode === 'manual',
            installments: split,
            count: split || end === 'count' ? Number(count) : undefined,
            until: !split && end === 'date' ? until : undefined,
          },
        }),
        kind,
        accountId,
        destinationId: kind === 'transfer' ? destinationId : undefined,
        categoryId: needsCategory ? categoryId : undefined,
        placeId: kind === 'expense' ? placeId || undefined : undefined,
        source: kind === 'income' ? source || undefined : undefined,
        paymentMethod: kind !== 'adjustment' ? payment || undefined : undefined,
        title: entryTitle.trim() || undefined,
        note: note || undefined,
        amountCents: parseMoney(amount),
        effectiveDate: formDate,
        adjustmentDirection:
          kind === 'adjustment' ? adjustmentDirection : undefined,
        expectedVersion: item?.version,
        budgetAllocations:
          budgetAllocations.length || allocations.length
            ? budgetAllocations
            : undefined,
      },
    );
    done(recurring);
  }

  function installmentPreview() {
    const n = Number(count);
    if (n < 2 || !amount) return null;
    try {
      const total = parseMoney(amount);
      const base = Math.floor(total / n);
      if (!base) return 'Cada parcela precisa ter ao menos um centavo.';
      const extra = total % n;
      return (
        (extra ? extra + ' × ' + money(String(base + 1)) + ' + ' : '') +
        (n - extra) +
        ' × ' +
        money(String(base))
      );
    } catch {
      return null;
    }
  }
  const title =
    kind === 'expense'
      ? 'Salvar despesa'
      : kind === 'income'
        ? 'Salvar receita'
        : kind === 'transfer'
          ? 'Salvar transferência'
          : 'Salvar ajuste';
  return (
    <View style={{ flex: 1 }}>
      <FormScroll contentContainerStyle={[styles.container, form.content]}>
        {kind === 'adjustment' && (
          <Text style={styles.section}>Ajuste de abertura</Text>
        )}
        {split && <Text style={styles.label}>Valor total da compra</Text>}
        <Field
          label={split ? 'Valor total da compra' : 'Valor em reais'}
          prefix="R$"
          prominent
          placeholder="0,00"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
        />
        <Field
          label="Título (opcional)"
          placeholder="Ex.: Drogaria: remédio e besteiras"
          value={entryTitle}
          onChangeText={setEntryTitle}
          maxLength={120}
        />
        <Card style={form.fields}>
          <SelectField
            row
            icon="wallet-outline"
            label={kind === 'transfer' ? 'Conta de origem' : 'Conta'}
            value={accountId}
            options={accountOptions}
            searchable
            onChange={(next) => {
              setAccountId(next);
              if (next === destinationId) setDestinationId('');
            }}
          />
          {kind === 'transfer' && (
            <View style={form.following}>
              <SelectField
                row
                icon="swap-horizontal-outline"
                label="Conta de destino"
                value={destinationId}
                options={accountOptions.filter(
                  ({ value }) => value !== accountId,
                )}
                onChange={setDestinationId}
                searchable
              />
            </View>
          )}
          {needsCategory && (
            <View style={form.following}>
              <SelectField
                row
                icon="pricetag-outline"
                label="Categoria"
                value={categoryId}
                options={categoryOptions}
                onChange={setCategoryId}
                searchable
              />
            </View>
          )}
          {kind === 'expense' && (
            <View style={form.following}>
              <SelectField
                row
                icon="location-outline"
                label="Local"
                value={placeId}
                options={[
                  { value: '', label: 'Sem estabelecimento' },
                  ...placeOptions,
                ]}
                onChange={setPlaceId}
                searchable
              />
            </View>
          )}
          {kind !== 'adjustment' && (
            <>
              <View style={form.following}>
                <DateField
                  label={recurring ? 'Primeira ocorrência' : 'Data'}
                  value={date}
                  onChange={setDate}
                  maximumDate={recurring ? undefined : new Date()}
                />
              </View>
              <View style={form.following}>
                <SelectField
                  row
                  icon="card-outline"
                  label="Pagamento"
                  value={payment}
                  options={[
                    { value: '', label: 'Sem forma' },
                    ...optionsOf(paymentMethods),
                  ]}
                  onChange={setPayment}
                />
              </View>
            </>
          )}
          {kind === 'adjustment' && (
            <View style={[form.following, form.adjustment]}>
              <Choices
                label="Direção do ajuste"
                value={adjustmentDirection}
                onChange={setAdjustmentDirection}
                options={[
                  { value: 'credit', label: 'Aumentar saldo' },
                  { value: 'debit', label: 'Reduzir saldo' },
                ]}
              />
              {formDate && (
                <Text style={styles.hint}>
                  Data-base da conta {displayDate(formDate)}
                </Text>
              )}
            </View>
          )}
        </Card>
        {!item && needsCategory && (
          <Card>
            <SelectField
              label="Repetição"
              icon="repeat-outline"
              row
              value={recurring ? repeat : 'none'}
              options={[
                { value: 'none', label: 'Não repetir' },
                { value: 'weekly', label: 'Semanal' },
                { value: 'fortnight', label: 'Quinzenal (15 dias)' },
                { value: 'monthly', label: 'Mensal' },
                { value: 'annual', label: 'Anual' },
                ...(kind === 'expense'
                  ? [{ value: 'split' as const, label: 'Compra parcelada' }]
                  : []),
              ]}
              onChange={setRepeat}
            />
            {recurring && (
              <>
                {!split && (
                  <Choices
                    label="Duração"
                    value={end}
                    onChange={setEnd}
                    options={[
                      { value: 'never', label: 'Até cancelar' },
                      { value: 'count', label: 'Por quantidade' },
                      { value: 'date', label: 'Até uma data' },
                    ]}
                  />
                )}
                {(split || end === 'count') && (
                  <Field
                    label={
                      split ? 'Parcelas mensais' : 'Quantidade de ocorrências'
                    }
                    keyboardType="numeric"
                    placeholder="Ex.: 12"
                    maxLength={4}
                    value={count}
                    onChangeText={setCount}
                  />
                )}
                {!split && end === 'date' && (
                  <DateField
                    label="Última data (inclusive)"
                    minimumDate={date}
                    value={until}
                    onChange={setUntil}
                  />
                )}
                {split && (
                  <Text style={styles.label}>{installmentPreview()}</Text>
                )}
                <Choices
                  label="Confirmação"
                  segmented
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'auto', label: 'Automática' },
                    { value: 'manual', label: 'Manual' },
                  ]}
                />
                <Text style={styles.hint}>
                  {split
                    ? 'Informe o total da compra. Os centavos restantes vão para as primeiras parcelas.'
                    : 'Informe o valor de cada ocorrência.'}{' '}
                  {mode === 'auto'
                    ? 'Vencimentos até hoje serão lançados ao salvar. Os próximos entram ao abrir o app a partir da data.'
                    : 'Confirme cada vencimento em Planejar → Recorrências.'}
                </Text>
                {!!assigned.length && (
                  <Text style={styles.hint}>
                    O orçamento vale apenas para a primeira ocorrência.
                  </Text>
                )}
              </>
            )}
          </Card>
        )}
        {!accountOptions.length && (
          <Button
            title="Cadastrar conta"
            icon="add"
            onPress={() => openCatalog('accounts')}
          />
        )}
        {!!accountOptions.length &&
          needsCategory &&
          !categoryOptions.length && (
            <Button
              title="Cadastrar categoria"
              icon="add"
              onPress={() => openCatalog('categories')}
            />
          )}
        {kind === 'income' && (
          <Field
            label="Origem da receita (opcional)"
            placeholder="Ex.: Salário"
            value={source}
            onChangeText={setSource}
            maxLength={120}
          />
        )}
        {budgetReview && (
          <Card>
            <Text style={styles.hint}>
              Revise as atribuições antes de mudar o mês ou o tipo da despesa.
            </Text>
            <Button
              title="Remover atribuições anteriores"
              onPress={() => {
                setBudgetAmounts({});
                setBudgetMonth(month);
              }}
            />
          </Card>
        )}
        {budgets.error && (
          <Card>
            <ErrorText error={budgets.error} />
            <Button title="Recarregar orçamentos" onPress={budgets.reload} />
          </Card>
        )}
        {!!budgets.data?.length && (
          <Fold
            title={
              assigned.length
                ? `Orçamentos vinculados (${assigned.length})`
                : 'Vincular a orçamentos'
            }
          >
            {budgets.data.map((budget) => (
              <Field
                key={budget.id}
                label={budget.name}
                prefix="R$"
                value={budgetAmounts[budget.id] ?? ''}
                keyboardType="decimal-pad"
                onChangeText={(value) => {
                  setBudgetMonth(month);
                  setBudgetAmounts((current) => ({
                    ...current,
                    [budget.id]: value,
                  }));
                }}
              />
            ))}
          </Fold>
        )}
        {kind === 'adjustment' ? (
          <Field
            label="Motivo do ajuste"
            placeholder="Ex.: Correção do saldo"
            value={note}
            onChangeText={setNote}
            maxLength={500}
            multiline
          />
        ) : (
          <Fold title={note ? 'Observação' : 'Adicionar observação'}>
            <Field
              label="Observação"
              placeholder="Adicione detalhes do lançamento"
              value={note}
              onChangeText={setNote}
              maxLength={500}
              multiline
            />
          </Fold>
        )}
        {!item && (
          <Button
            title={
              kind === 'adjustment' ? 'Voltar a despesa' : 'Ajuste de abertura'
            }
            variant="quiet"
            icon="options-outline"
            size="small"
            onPress={() =>
              changeKind(kind === 'adjustment' ? 'expense' : 'adjustment')
            }
          />
        )}
      </FormScroll>
      <View style={[form.footer, { paddingBottom: Math.max(bottom, 10) + 7 }]}>
        <View style={form.content}>
          <Submit
            title={
              item
                ? 'Salvar correção'
                : split
                  ? 'Salvar parcelamento'
                  : recurring
                    ? 'Salvar recorrência'
                    : title
            }
            icon="checkmark"
            submit={save}
          />
        </View>
      </View>
    </View>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={form.fold}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        style={form.foldButton}
        onPress={() => setOpen((current) => !current)}
      >
        <Icon
          name={open ? 'chevron-down' : 'chevron-forward'}
          size={15}
          color={colors.muted}
        />
        <Text style={styles.label}>{title}</Text>
      </Pressable>
      {open && <View style={form.foldContent}>{children}</View>}
    </Card>
  );
}

const form = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  fields: { paddingVertical: 0, paddingHorizontal: 12, gap: 0 },
  following: { borderTopWidth: 1, borderColor: colors.line },
  adjustment: { paddingVertical: 10, gap: 7 },
  fold: { padding: 0, gap: 0, borderRadius: 12 },
  foldButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    minHeight: 44,
  },
  foldContent: { gap: 10, padding: 10 },
  footer: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
});
