import { Recurrences } from './Recurrences';
import { Touch as Pressable } from './ui';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { FinanceApi } from './api';
import { DateField } from './DateField';
import type { Budget, Catalog, Goal, GoalEntry } from './types';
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
  { value: 'goals', label: 'Metas' },
  { value: 'series', label: 'Recorrências' },
] as const;
const entryOptions = [
  { value: 'deposit', label: 'Aportar' },
  { value: 'withdrawal', label: 'Retirar' },
] as const;

export function PlanningScreen({
  revision,
  showSeries,
  api,
  data,
  onChanged,
}: {
  revision: number;
  showSeries: boolean;
  api: FinanceApi;
  data: Catalog;
  onChanged: () => void;
}) {
  const [section, setSection] = useState<'budgets' | 'goals' | 'series'>(
    showSeries ? 'series' : 'budgets',
  );
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Planejamento
      </Text>
      <Choices
        label=""
        value={section}
        options={sections}
        onChange={setSection}
        segmented
      />
      {section === 'series' ? (
        <Recurrences
          api={api}
          data={data}
          revision={revision}
          onChanged={onChanged}
        />
      ) : section === 'budgets' ? (
        <BudgetsScreen api={api} />
      ) : (
        <GoalsScreen api={api} data={data} onChanged={onChanged} />
      )}
    </>
  );
}

function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split('-').map(Number);
  const forecast = new Date();
  forecast.setFullYear(year, value - 1 + delta, 1);
  return localDate(forecast).slice(0, 7);
}

function BudgetsScreen({ api }: { api: FinanceApi }) {
  const [month, setMonth] = useState(localDate().slice(0, 7));
  const [selectingPeriod, setSelectingPeriod] = useState(false);
  const [editor, setEditor] = useState<Budget | 'new'>();
  const budgets = useResource<Budget[]>(api, '/budgets?month=' + month);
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
  api,
  month,
  budget,
  close,
  done,
}: {
  api: FinanceApi;
  month: string;
  budget?: Budget;
  close: () => void;
  done: () => void;
}) {
  const [name, setName] = useState('');
  const [limit, setLimit] = useState(
    budget ? editMoney(budget.limitCents) : '',
  );
  return (
    <Sheet title={budget ? 'Ajustar limite' : 'Novo orçamento'} close={close}>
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
      <Field
        label="Limite"
        prefix="R$"
        value={limit}
        onChangeText={setLimit}
        keyboardType="decimal-pad"
      />
      <Submit
        title={budget ? 'Salvar limite' : 'Criar orçamento'}
        submit={async () => {
          const limitCents = parseMoney(limit);
          if (budget)
            await api.write('/budgets/' + budget.id, 'PATCH', { limitCents });
          else await api.write('/budgets', 'POST', { month, name, limitCents });
          done();
        }}
      />
    </Sheet>
  );
}

function GoalsScreen({
  api,
  data,
  onChanged,
}: {
  api: FinanceApi;
  data: Catalog;
  onChanged: () => void;
}) {
  const goals = useResource<Goal[]>(api, '/goals');
  const [creating, setCreating] = useState(false);
  const [active, setActive] = useState<Goal>();
  const accounts = data.overview.accounts.filter(
    (account) => !account.archived && !account.restricted,
  );
  return (
    <>
      <ErrorText error={goals.error} />
      {goals.error && <Button title="Atualizar metas" onPress={goals.reload} />}
      {!goals.data && !goals.error && <Loading label="Carregando metas…" />}
      {goals.data?.length === 0 && (
        <EmptyState
          icon="flag-outline"
          title="Nenhuma meta cadastrada"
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
              <Text style={plan.positive}>{progress}%</Text>
            </View>
            <View style={styles.between}>
              <LabelValue label="Reservado" cents={goal.reservedCents} />
              <LabelValue label="Objetivo" cents={goal.targetCents} />
            </View>
            <ProgressBar percent={Number(goal.progressHundredths) / 100} />
            <View style={styles.between}>
              <Text style={plan.positive}>
                Faltam {money(goal.remainingCents)}
              </Text>
              {!!goal.dueDate && (
                <Text style={styles.hint}>{displayDate(goal.dueDate)}</Text>
              )}
            </View>
            <Button title="Gerenciar reserva" onPress={() => setActive(goal)} />
          </Card>
        );
      })}
      <Button
        title="Nova meta"
        variant="primary"
        icon="add"
        onPress={() => setCreating(true)}
      />
      {creating && (
        <GoalEditor
          api={api}
          accounts={accounts}
          close={() => setCreating(false)}
          done={() => {
            setCreating(false);
            goals.reload();
          }}
        />
      )}
      {active && (
        <GoalReserve
          api={api}
          goal={goals.data?.find(({ id }) => id === active.id) ?? active}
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
  api,
  accounts,
  close,
  done,
}: {
  api: FinanceApi;
  accounts: Catalog['overview']['accounts'];
  close: () => void;
  done: () => void;
}) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [accountId, setAccountId] = useState(
    accounts.length === 1 ? accounts[0].id : '',
  );
  return (
    <Sheet title="Nova meta" close={close}>
      <Field
        label="Nome da meta"
        placeholder="Ex.: Reserva de emergência"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      <Choices
        label="Conta de uso livre"
        value={accountId}
        options={accounts.map(({ id, name: label }) => ({ value: id, label }))}
        onChange={setAccountId}
      />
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
        keyboardType="decimal-pad"
      />
      <DateField
        label="Prazo (opcional)"
        value={dueDate}
        onChange={setDueDate}
        optional
      />
      <Submit
        title="Criar meta"
        submit={async () => {
          if (!accountId) throw new Error('Selecione uma conta de uso livre.');
          await api.write('/goals', 'POST', {
            name,
            accountId,
            dueDate: dueDate || undefined,
            targetCents: parseMoney(target),
          });
          done();
        }}
      />
    </Sheet>
  );
}

function GoalReserve({
  api,
  goal,
  close,
  onChanged,
}: {
  api: FinanceApi;
  goal: Goal;
  close: () => void;
  onChanged: () => void;
}) {
  const [action, setAction] = useState<'deposit' | 'withdrawal'>('deposit');
  const [amount, setAmount] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const history = useResource<GoalEntry[]>(
    api,
    showHistory ? '/goals/' + goal.id + '/history' : null,
  );
  return (
    <Sheet title={goal.name} close={close}>
      <LabelValue label="Reservado" cents={goal.reservedCents} />
      <Choices
        label=""
        value={action}
        options={entryOptions}
        onChange={setAction}
        segmented
      />
      <Field
        label="Valor"
        prefix="R$"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Submit
        title={action === 'deposit' ? 'Confirmar aporte' : 'Confirmar retirada'}
        submit={async () => {
          await api.write('/goals/' + goal.id + '/entries', 'POST', {
            action,
            amountCents: parseMoney(amount),
          });
          setAmount('');
          history.reload();
          onChanged();
        }}
      />
      <Button
        title={showHistory ? 'Ocultar histórico' : 'Histórico da reserva'}
        variant="quiet"
        icon="time-outline"
        onPress={() => setShowHistory((current) => !current)}
      />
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
                  {entry.amountCents.startsWith('-') ? 'Retirada' : 'Aporte'}
                </Text>
                <Text style={styles.hint}>
                  {new Date(entry.recordedAt).toLocaleString('pt-BR')}
                </Text>
              </View>
              <Text style={styles.number}>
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
