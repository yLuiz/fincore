import { Recurrences } from './Recurrences';
import { Touch as Pressable } from './ui';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { FinanceApi } from './api';
import { DateField } from './DateField';
import type { Budget, Catalog, Goal, GoalEntry, MonthlyPlan } from './types';
import {
  Button,
  Card,
  Choices,
  EmptyState,
  ErrorText,
  Field,
  Icon,
  IconBadge,
  IconButton,
  Loading,
  ProgressBar,
  Sheet,
  Submit,
  colors,
  displayDate,
  editMoney,
  localDate,
  money,
  monthLabel,
  parseMoney,
  styles,
} from './ui';
import { useResource } from './useResource';

const sections = [
  { value: 'budgets', label: 'Orçamentos' },
  { value: 'goals', label: 'Cofrinhos' },
  { value: 'series', label: 'Recorrências' },
] as const;
type GoalAction = 'adjust' | 'deposit' | 'withdrawal' | 'history';

export function PlanningScreen({
  revision,
  seriesKind,
  onCreateSeries,
  api,
  data,
  onChanged,
}: {
  revision: number;
  seriesKind?: 'income' | 'expense';
  onCreateSeries: (kind: 'income' | 'expense') => void;
  api: FinanceApi;
  data: Catalog;
  onChanged: () => void;
}) {
  const [summary, setSummary] = useState(!seriesKind);
  const [month, setMonth] = useState(localDate().slice(0, 7));
  const [section, setSection] = useState<'budgets' | 'goals' | 'series'>(
    seriesKind ? 'series' : 'budgets',
  );
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Planejamento
      </Text>
      <Button
        title="Resumo mensal"
        variant={summary ? 'primary' : 'secondary'}
        icon="stats-chart-outline"
        onPress={() => setSummary(!summary)}
      />

      <Choices
        label=""
        value={summary ? 'summary' : section}
        options={sections}
        onChange={(next) => {
          if (next !== 'summary') {
            setSection(next);
            setSummary(false);
          }
        }}
        segmented
      />
      {summary && (
        <MonthlySummary
          api={api}
          month={month}
          setMonth={setMonth}
          revision={revision}
        />
      )}
      {!summary &&
        (section === 'series' ? (
          <Recurrences
            initialKind={seriesKind}
            onCreate={onCreateSeries}
            api={api}
            data={data}
            revision={revision}
            onChanged={onChanged}
          />
        ) : section === 'budgets' ? (
          <BudgetsScreen
            month={month}
            setMonth={setMonth}
            revision={revision}
            api={api}
            data={data}
          />
        ) : (
          <GoalsScreen
            revision={revision}
            api={api}
            data={data}
            onChanged={onChanged}
          />
        ))}
    </>
  );
}

function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split('-').map(Number);
  const forecast = new Date();
  forecast.setFullYear(year, value - 1 + delta, 1);
  return localDate(forecast).slice(0, 7);
}

type PeriodProps = { month: string; setMonth: (month: string) => void };
function Period({ month, setMonth }: PeriodProps) {
  const [selectingPeriod, setSelectingPeriod] = useState(false);
  return (
    <>
      <View style={plan.period}>
        <IconButton
          icon="chevron-back"
          label="Mês anterior"
          disabled={month === '0001-01'}
          onPress={() => setMonth(shiftMonth(month, -1))}
        />
        <Button
          title={monthLabel(month)}
          variant="quiet"
          icon="calendar-outline"
          size="small"
          onPress={() => setSelectingPeriod(true)}
        />
        <IconButton
          icon="chevron-forward"
          label="Próximo mês"
          disabled={month === '9999-12'}
          onPress={() => setMonth(shiftMonth(month, 1))}
        />
      </View>
      {selectingPeriod && (
        <Sheet
          title="Mês de referência"
          close={() => setSelectingPeriod(false)}
        >
          {(dismiss) => (
            <DateField
              label="Escolher mês pelo calendário"
              value={month + '-01'}
              onChange={(date) => {
                setMonth(date.slice(0, 7));
                dismiss();
              }}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
function MonthlySummary({
  api,
  month,
  setMonth,
  revision,
}: PeriodProps & { api: FinanceApi; revision: number }) {
  const result = useResource<MonthlyPlan>(
    api,
    '/monthly-plan?month=' + month,
    revision,
  );
  const p = result.data;
  function row(label: string, value: string, highlight = false) {
    return (
      <View style={styles.between}>
        <Text style={[highlight ? styles.label : styles.hint, plan.grow]}>
          {label}
        </Text>
        <Text
          style={[
            styles.number,
            highlight && {
              color: value.startsWith('-') ? colors.coral : colors.green,
            },
          ]}
        >
          {money(value)}
        </Text>
      </View>
    );
  }
  return (
    <Card>
      <Period month={month} setMonth={setMonth} />
      {result.error ? (
        <ErrorText error={result.error} />
      ) : !p ? (
        <Loading />
      ) : (
        <>
          {row('Receitas previstas', p.income, true)}
          {row('Despesas recorrentes', p.recurring)}
          {p.extra !== '0' && row('Despesas avulsas', p.extra)}
          {row('Orçamentos', p.budgets)}
          {p.covered !== '0' &&
            row('Já incluído nas despesas', '-' + p.covered)}
          {row('Aportes planejados', p.deposits)}
          <View style={plan.record}>
            {row('Total comprometido', p.committed)}
          </View>
          {p.released !== '0' && row('Recursos dos cofrinhos', p.released)}
          {row('Saldo livre projetado', p.remaining, true)}
          <Text style={styles.hint}>
            Resultado do mês, sem saldo anterior. Inclui benefícios restritos e
            lançamentos já realizados. Aportes incluem depósitos feitos e
            estimativas para cofrinhos com prazo. Não há débito automático.
          </Text>
        </>
      )}
    </Card>
  );
}
function BudgetsScreen({
  month,
  setMonth,
  api,
  data,
  revision,
}: PeriodProps & {
  api: FinanceApi;
  data: Catalog;
  revision: number;
}) {
  const [editor, setEditor] = useState<Budget | 'new'>();
  const budgets = useResource<Budget[]>(
    api,
    '/budgets?month=' + month,
    revision,
  );
  return (
    <>
      <Period month={month} setMonth={setMonth} />
      <ErrorText error={budgets.error} />
      {budgets.error && (
        <Button title="Atualizar orçamentos" onPress={budgets.reload} />
      )}
      {!budgets.data && !budgets.error && (
        <Loading label="Carregando orçamentos…" />
      )}
      {budgets.data?.length === 0 && (
        <EmptyState
          icon="pie-chart-outline"
          title="Nenhum orçamento neste mês"
          description="Defina um limite para acompanhar quanto ainda pode gastar."
        />
      )}
      {budgets.data?.map((budget) => (
        <BudgetCard
          key={budget.id}
          budget={budget}
          edit={() => setEditor(budget)}
        />
      ))}
      <Button
        title="Novo orçamento"
        variant="primary"
        icon="add"
        onPress={() => setEditor('new')}
      />
      {editor && (
        <BudgetEditor
          categories={data.categories}
          api={api}
          month={month}
          budget={editor === 'new' ? undefined : editor}
          close={() => setEditor(undefined)}
          done={() => {
            setEditor(undefined);
            budgets.reload();
          }}
        />
      )}
    </>
  );
}

function BudgetCard({ budget, edit }: { budget: Budget; edit: () => void }) {
  const percent =
    (BigInt(budget.spentCents) * 100n) / BigInt(budget.limitCents);
  const exceeded = budget.exceededCents !== '0';
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Ajustar limite de ' + budget.name}
        onPress={edit}
        style={styles.between}
      >
        <Text style={[styles.label, { flex: 1 }]}>{budget.name}</Text>
        <Text style={styles.hint}>{String(percent)}%</Text>
        <Icon name="pencil-outline" size={15} color={colors.muted} />
      </Pressable>
      <View style={styles.between}>
        <LabelValue label="Consumido" cents={budget.spentCents} />
        <LabelValue label="Limite" cents={budget.limitCents} />
      </View>
      <ProgressBar
        percent={Number(percent)}
        tone={exceeded ? 'coral' : 'green'}
      />
      <Text style={exceeded ? styles.error : plan.positive}>
        {exceeded
          ? money(budget.exceededCents) + ' acima do limite'
          : money(budget.remainingCents) + ' disponíveis'}
      </Text>
    </Card>
  );
}

function LabelValue({ label, cents }: { label: string; cents: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.hint}>{label}</Text>
      <Text style={[styles.number, { fontSize: 13 }]}>{money(cents)}</Text>
    </View>
  );
}

function BudgetEditor({
  categories,
  api,
  month,
  budget,
  close,
  done,
}: {
  api: FinanceApi;
  month: string;
  categories: Catalog['categories'];
  budget?: Budget;
  close: () => void;
  done: () => void;
}) {
  const [name, setName] = useState('');
  const [categoryIds, setCategories] = useState(budget?.categoryIds ?? []);
  const [limit, setLimit] = useState(
    budget ? editMoney(budget.limitCents) : '',
  );
  return (
    <Sheet title={budget ? 'Editar orçamento' : 'Novo orçamento'} close={close}>
      <Text style={styles.hint}>
        {budget ? budget.name : monthLabel(month)}
      </Text>
      {!budget && (
        <Field
          label="Nome do orçamento"
          placeholder="Ex.: Alimentação mensal"
          value={name}
          onChangeText={setName}
          maxLength={120}
        />
      )}
      <Field label="Limite" prefix="R$" value={limit} onChangeText={setLimit} />
      <Text style={styles.label}>Categorias automáticas</Text>
      <Text style={styles.hint}>
        Novas despesas dessas categorias usam o limite deste mês, inclusive por
        notificação.
      </Text>
      {categories
        .filter(
          (c) =>
            c.kind === 'expense' && (!c.archived || categoryIds.includes(c.id)),
        )
        .map((c) => {
          const selected = categoryIds.includes(c.id);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              style={[styles.between, { paddingVertical: 12 }]}
              onPress={() =>
                setCategories((ids) =>
                  selected ? ids.filter((id) => id !== c.id) : [...ids, c.id],
                )
              }
            >
              <Text style={styles.label}>{c.name}</Text>
              <Icon name={selected ? 'checkbox-outline' : 'square-outline'} />
            </Pressable>
          );
        })}
      <Submit
        title={budget ? 'Salvar orçamento' : 'Criar orçamento'}
        submit={async () => {
          const limitCents = parseMoney(limit);
          if (budget)
            await api.write('/budgets/' + budget.id, 'PATCH', {
              limitCents,
              categoryIds,
            });
          else
            await api.write('/budgets', 'POST', {
              month,
              name,
              limitCents,
              categoryIds,
            });
          done();
        }}
      />
    </Sheet>
  );
}

function GoalsScreen({
  revision,
  api,
  data,
  onChanged,
}: {
  api: FinanceApi;
  data: Catalog;
  revision: number;
  onChanged: () => void;
}) {
  const [archived, setArchived] = useState(false);
  const goals = useResource<Goal[]>(
    api,
    archived ? '/goals?archived=true' : '/goals',
    revision,
  );
  const [editor, setEditor] = useState<Goal | 'new'>();
  const [menu, setMenu] = useState<Goal>();
  const [operation, setOperation] = useState<'archive' | 'close' | 'delete'>();
  const dismiss = () => {
    setMenu(undefined);
    setOperation(undefined);
  };
  const done = () => {
    dismiss();
    setEditor(undefined);
    goals.reload();
    onChanged();
  };
  const [active, setActive] = useState<{ goal: Goal; action: GoalAction }>();
  const accounts = data.overview.accounts.filter(
    (account) => !account.archived && !account.restricted,
  );
  return (
    <>
      <Button
        variant="quiet"
        title={archived ? 'Ver ativos' : 'Ver arquivados'}
        onPress={() => setArchived(!archived)}
      />
      <ErrorText error={goals.error} />
      {goals.error && (
        <Button title="Atualizar cofrinhos" onPress={goals.reload} />
      )}
      {!goals.data && !goals.error && <Loading label="Carregando cofrinhos…" />}
      {goals.data?.length === 0 && (
        <EmptyState
          icon="flag-outline"
          title={
            archived
              ? 'Nenhum cofrinho arquivado'
              : 'Nenhum cofrinho cadastrado'
          }
          description="Separe parte do saldo para um objetivo."
        />
      )}
      {goals.data?.map((goal) => {
        const account = data.overview.accounts.find(
          ({ id }) => id === goal.accountId,
        )?.name;
        const progress = (Number(goal.progressHundredths) / 100).toLocaleString(
          'pt-BR',
          { maximumFractionDigits: 2 },
        );
        return (
          <Card key={goal.id}>
            <View style={plan.goalHead}>
              <IconBadge name="flag-outline" />
              <View style={plan.grow}>
                <Text style={styles.label}>{goal.name}</Text>
                {account && <Text style={styles.hint}>{account}</Text>}
              </View>
              {!archived && (
                <>
                  <Text style={plan.positive}>{progress}%</Text>
                  <IconButton
                    icon="ellipsis-vertical"
                    label={'Opções de ' + goal.name}
                    onPress={() => setMenu(goal)}
                  />
                </>
              )}
            </View>
            {!archived && (
              <>
                <View style={styles.between}>
                  <LabelValue label="Reservado" cents={goal.reservedCents} />
                  <LabelValue label="Objetivo" cents={goal.targetCents} />
                </View>
                <ProgressBar percent={Number(goal.progressHundredths) / 100} />
                <View style={styles.between}>
                  <Text style={plan.positive}>
                    {goal.remainingCents === '0'
                      ? 'Objetivo atingido'
                      : 'Faltam ' + money(goal.remainingCents)}
                  </Text>
                  {!!goal.dueDate && (
                    <Text style={styles.hint}>{displayDate(goal.dueDate)}</Text>
                  )}
                </View>
              </>
            )}
            {!archived && (
              <View style={plan.goalHead}>
                <View style={plan.grow}>
                  <Button
                    title="Aportar"
                    icon="arrow-up-outline"
                    variant="primary"
                    onPress={() => setActive({ goal, action: 'deposit' })}
                  />
                </View>
                <View style={plan.grow}>
                  <Button
                    title="Retirar"
                    icon="arrow-down-outline"
                    onPress={() => setActive({ goal, action: 'withdrawal' })}
                  />
                </View>
              </View>
            )}
            <Button
              title="Histórico"
              variant="quiet"
              icon="time-outline"
              onPress={() => setActive({ goal, action: 'history' })}
            />
          </Card>
        );
      })}
      {!archived && (
        <Button
          title="Novo cofrinho"
          variant="primary"
          icon="add"
          onPress={() => setEditor('new')}
        />
      )}
      {menu && (
        <Sheet title={menu.name} close={dismiss}>
          {!operation ? (
            <>
              <Button
                title="Editar"
                onPress={() => {
                  setEditor(menu);
                  dismiss();
                }}
              />
              <Button
                title="Ajustar saldo reservado"
                icon="options-outline"
                onPress={() => {
                  setActive({ goal: menu, action: 'adjust' });
                  dismiss();
                }}
              />
              {menu.reservedCents !== '0' ? (
                <Button
                  title="Encerrar e liberar saldo"
                  onPress={() => setOperation('close')}
                />
              ) : (
                <Button
                  title="Arquivar"
                  onPress={() => setOperation('archive')}
                />
              )}
              {!menu.hasHistory && menu.reservedCents === '0' && (
                <Button
                  title="Excluir"
                  onPress={() => setOperation('delete')}
                />
              )}
              {menu.hasHistory && (
                <Text style={styles.hint}>
                  O histórico será preservado. Cofrinhos com movimentações não
                  podem ser excluídos.
                </Text>
              )}
            </>
          ) : (
            <>
              <Text style={styles.label}>
                {operation === 'delete'
                  ? 'Excluir definitivamente este cofrinho? Esta ação não pode ser desfeita.'
                  : operation === 'archive'
                    ? 'Arquivar este cofrinho e manter o histórico?'
                    : 'Liberar ' +
                      money(menu.reservedCents) +
                      ' para o saldo livre de ' +
                      data.overview.accounts.find(
                        (a) => a.id === menu.accountId,
                      )?.name +
                      ' e arquivar o cofrinho?'}
              </Text>
              <Submit
                title={
                  {
                    delete: 'Confirmar exclusão',
                    archive: 'Confirmar arquivamento',
                    close: 'Confirmar encerramento',
                  }[operation]
                }
                submit={async () => {
                  await api.write(
                    '/goals/' + menu.id + '/' + operation,
                    'POST',
                    { reservedCents: menu.reservedCents },
                  );
                  done();
                }}
              />
              <Button title="Cancelar" variant="quiet" onPress={dismiss} />
            </>
          )}
        </Sheet>
      )}
      {editor && (
        <GoalEditor
          api={api}
          accounts={accounts}
          goal={editor === 'new' ? undefined : editor}
          close={() => setEditor(undefined)}
          done={done}
        />
      )}
      {active && (
        <GoalReserve
          api={api}
          action={active.action}
          goal={
            goals.data?.find(({ id }) => id === active.goal.id) ?? active.goal
          }
          close={() => setActive(undefined)}
          onChanged={() => {
            goals.reload();
            onChanged();
          }}
        />
      )}
    </>
  );
}

function GoalEditor({
  goal,
  api,
  accounts,
  close,
  done,
}: {
  api: FinanceApi;
  goal?: Goal;
  accounts: Catalog['overview']['accounts'];
  close: () => void;
  done: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? editMoney(goal.targetCents) : '');
  const [dueDate, setDueDate] = useState(goal?.dueDate ?? '');
  const [accountId, setAccountId] = useState(
    goal?.accountId ?? (accounts.length === 1 ? accounts[0].id : ''),
  );
  return (
    <Sheet title={goal ? 'Editar cofrinho' : 'Novo cofrinho'} close={close}>
      <Field
        label="Nome do cofrinho"
        placeholder="Ex.: Reserva de emergência"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      {!goal && (
        <Choices
          label="Conta de uso livre"
          value={accountId}
          options={accounts.map(({ id, name: label }) => ({
            value: id,
            label,
          }))}
          onChange={setAccountId}
        />
      )}
      {!accounts.length && (
        <Text style={styles.hint}>
          Cadastre uma conta de uso livre para criar a meta.
        </Text>
      )}
      <Field
        label="Valor-alvo"
        prefix="R$"
        value={target}
        onChangeText={setTarget}
      />
      <Text style={styles.hint}>O objetivo não limita os aportes.</Text>
      <DateField
        label="Prazo (opcional)"
        value={dueDate}
        onChange={setDueDate}
        optional
      />
      <Submit
        title={goal ? 'Salvar alterações' : 'Criar cofrinho'}
        submit={async () => {
          if (!accountId) throw new Error('Selecione uma conta de uso livre.');
          await api.write(
            goal ? '/goals/' + goal.id : '/goals',
            goal ? 'PATCH' : 'POST',
            {
              name,
              accountId,
              dueDate: dueDate || undefined,
              targetCents: parseMoney(target),
            },
          );
          done();
        }}
      />
    </Sheet>
  );
}

function GoalReserve({
  action,
  api,
  goal,
  close,
  onChanged,
}: {
  action: GoalAction;
  api: FinanceApi;
  goal: Goal;
  close: () => void;
  onChanged: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [origin, setOrigin] = useState<'account' | 'external' | ''>('');
  const adjusting = action === 'adjust';
  const showHistory = action === 'history';
  const title = {
    adjust: 'Ajustar saldo',
    deposit: 'Aportar',
    withdrawal: 'Retirar',
    history: 'Histórico',
  }[action];
  const history = useResource<GoalEntry[]>(
    api,
    showHistory ? '/goals/' + goal.id + '/history' : null,
  );
  return (
    <Sheet title={title + ' · ' + goal.name} close={close}>
      {!showHistory && (
        <>
          <LabelValue label="Reservado" cents={goal.reservedCents} />
          <Field
            label={adjusting ? 'Novo total reservado' : 'Valor'}
            prefix="R$"
            value={amount}
            onChangeText={setAmount}
          />
          {adjusting && (
            <>
              <Text style={styles.hint}>
                Informe o total já guardado, não apenas a diferença. O ajuste
                não conta como receita ou aporte do mês.
              </Text>
              <Choices
                label="Como tratar a diferença?"
                value={origin}
                options={[
                  { value: 'external', label: 'Fora do saldo da conta' },
                  { value: 'account', label: 'Já incluída na conta' },
                ]}
                onChange={setOrigin}
              />
              {!!origin && (
                <Text style={styles.hint}>
                  {origin === 'external'
                    ? 'O saldo total da conta será corrigido junto com a reserva. O saldo livre não muda.'
                    : 'A diferença será reservada ou liberada no saldo livre. O total da conta não muda.'}
                </Text>
              )}
            </>
          )}
          <Submit
            title={
              adjusting
                ? 'Confirmar ajuste'
                : action === 'deposit'
                  ? 'Confirmar aporte'
                  : 'Confirmar retirada'
            }
            submit={async () => {
              await api.write('/goals/' + goal.id + '/entries', 'POST', {
                action,
                ...(adjusting && {
                  adjustment: origin,
                  expectedReserved: goal.reservedCents,
                }),
                amountCents: parseMoney(amount, adjusting),
              });
              close();
              onChanged();
            }}
          />
        </>
      )}
      {showHistory && (
        <>
          <ErrorText error={history.error} />
          {history.error && (
            <Button title="Atualizar histórico" onPress={history.reload} />
          )}
          {!history.data && !history.error && <Loading />}
          {history.data?.length === 0 && (
            <Text style={styles.hint}>Nenhum aporte ou retirada.</Text>
          )}
          {history.data?.map((entry) => (
            <View key={entry.id} style={[styles.between, plan.record]}>
              <View style={plan.grow}>
                <Text style={styles.label}>
                  {entry.description ??
                    (entry.amountCents.startsWith('-') ? 'Retirada' : 'Aporte')}
                </Text>
                <Text style={styles.hint}>
                  {new Date(entry.recordedAt).toLocaleString('pt-BR')}
                </Text>
              </View>
              <Text style={styles.number}>
                {entry.amountCents.startsWith('-') ? '− ' : '+ '}
                {money(entry.amountCents.replace(/^-/, ''))}
              </Text>
            </View>
          ))}
        </>
      )}
    </Sheet>
  );
}

const plan = StyleSheet.create({
  period: { ...styles.between },
  positive: { ...styles.label, fontSize: 12, color: colors.green },
  goalHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  grow: { flex: 1, minWidth: 0, gap: 1 },
  record: { borderTopWidth: 1, borderColor: colors.line, paddingTop: 8 },
});
