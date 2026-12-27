import storage from 'expo-sqlite/kv-store';
import {
  readOrders,
  orderKey,
  recurrenceList,
  type Order,
} from './recurrenceList';
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { FinanceApi } from './api';
import type { Catalog, Upcoming, Forecast } from './types';
import { DateField } from './DateField';
import { useResource } from './useResource';
import {
  Button,
  Card,
  Choices,
  ErrorText,
  Field,
  Loading,
  Sheet,
  Submit,
  colors,
  displayDate,
  editMoney,
  localDate,
  money,
  parseMoney,
  styles,
} from './ui';

const sections = [
  {
    value: 'income',
    label: 'Receitas',
    selectedTone: { background: '#D3F1DE', text: colors.green },
  },
  {
    value: 'expense',
    label: 'Despesas',
    selectedTone: { background: '#FBEAE9', text: '#914F52' },
  },
] as const;

type Props = {
  initialKind?: Upcoming['kind'];
  onCreate: (kind: Upcoming['kind']) => void;
  api: FinanceApi;
  data: Catalog;
  revision: number;
  onChanged: () => void;
};

export function Recurrences({
  api,
  data,
  revision,
  onChanged,
  initialKind,
  onCreate,
}: Props) {
  const [kind, setKind] = useState<Upcoming['kind']>(initialKind ?? 'income');
  const [defaults, setDefaults] = useState(() => readOrders(storage));
  const [orders, setOrders] = useState(defaults);
  const [orderError, setOrderError] = useState('');
  const order = orders[kind];
  function saveOrder() {
    try {
      storage.setItemSync(orderKey(kind), order);
      setDefaults((current) => ({ ...current, [kind]: order }));
      setOrderError('');
    } catch {
      setOrderError('Não foi possível salvar a ordem padrão. Tente novamente.');
    }
  }
  const [end, setEnd] = useState('');
  const [selected, setSelected] = useState<Upcoming>();
  const now = new Date();
  const through =
    end >= localDate()
      ? end
      : localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const result = useResource<Forecast>(
    api,
    '/forecast?through=' + through,
    revision,
  );
  const forecast = result.data;
  if (result.error) return <ErrorText error={result.error} />;
  if (!forecast) return <Loading />;
  const { items, total, outside } = recurrenceList(
    forecast.items,
    kind,
    through,
    order,
  );
  return (
    <>
      <Card>
        <DateField
          label="Projetar até"
          minimumDate={localDate()}
          value={through}
          onChange={setEnd}
        />
        <Text style={styles.hint}>Saldo atual · {money(forecast.current)}</Text>
        <Text style={styles.section}>
          Saldo projetado: {money(forecast.projected)}
        </Text>
        <Text style={styles.hint}>
          Inclui receitas e despesas pendentes até a data escolhida. Para cada
          série que começa depois, mostramos a próxima ocorrência sem somá-la.
        </Text>
      </Card>
      <Choices
        label=""
        value={kind}
        options={sections}
        onChange={(next) => {
          setKind(next);
          setOrderError('');
        }}
        segmented
      />
      <Button
        icon="add"
        variant="primary"
        title={
          kind === 'income'
            ? 'Nova receita recorrente'
            : 'Nova despesa recorrente'
        }
        onPress={() => onCreate(kind)}
      />
      <Card>
        <View style={styles.between}>
          <Text style={styles.label}>Total</Text>
          <Text
            style={[
              styles.section,
              { color: kind === 'income' ? colors.green : colors.coral },
            ]}
          >
            {money(total)}
          </Text>
        </View>
        {outside !== '0' && (
          <Text style={styles.hint}>
            Do total, {money(outside)} estão fora da projeção.
          </Text>
        )}
        <Choices<Order>
          label=""
          segmented
          value={order}
          options={[
            { value: 'desc', label: 'Maior para menor' },
            { value: 'asc', label: 'Menor para maior' },
          ]}
          onChange={(next) => {
            setOrders((current) => ({ ...current, [kind]: next }));
            setOrderError('');
          }}
        />
        {order === defaults[kind] ? (
          <Text style={styles.hint}>Ordem padrão desta aba</Text>
        ) : (
          <Button
            size="small"
            title="Definir como padrão"
            icon="star-outline"
            onPress={saveOrder}
          />
        )}
        <ErrorText error={orderError} />
      </Card>
      {!items.length && (
        <Card>
          <Text style={styles.label}>
            {kind === 'income'
              ? 'Nenhuma receita recorrente pendente'
              : 'Nenhuma despesa recorrente pendente'}
          </Text>
          <Text style={styles.hint}>
            Use o botão acima para definir o valor e a frequência.
          </Text>
        </Card>
      )}
      {items.map((item) => {
        const category = data.categories.find(
          (c) => c.id === item.categoryId,
        )?.name;
        const account = data.overview.accounts.find(
          (a) => a.id === item.accountId,
        )?.name;
        const income = item.kind === 'income';
        return (
          <Card key={item.id + ':' + item.index}>
            <View style={styles.between}>
              <Text style={[styles.label, { flex: 1 }]}>
                {item.title || item.note || category}
              </Text>
              <Text
                style={[
                  styles.number,
                  { color: income ? colors.green : colors.coral },
                ]}
              >
                {income ? '+' : '−'} {money(String(item.amountCents))}
              </Text>
            </View>
            <Text style={styles.hint}>
              {account} · {item.label} · {displayDate(item.date)}
            </Text>
            <View style={styles.between}>
              <Text style={styles.hint}>
                {item.date > through
                  ? 'Fora da projeção'
                  : item.manual
                    ? 'Confirmação manual'
                    : 'Automática'}
              </Text>
              <Button
                size="small"
                title={
                  item.date <= forecast.today
                    ? 'Revisar pendência'
                    : 'Gerenciar'
                }
                onPress={() => setSelected(item)}
              />
            </View>
          </Card>
        );
      })}
      {selected && (
        <Editor
          api={api}
          item={selected}
          today={forecast.today}
          close={() => setSelected(undefined)}
          changed={onChanged}
        />
      )}
    </>
  );
}

function Editor({
  api,
  item,
  today,
  close,
  changed,
}: {
  api: FinanceApi;
  item: Upcoming;
  today: string;
  close: () => void;
  changed: () => void;
}) {
  const [scope, setScope] = useState<'one' | 'next' | 'all'>('one');
  const [amount, setAmount] = useState(editMoney(String(item.amountCents)));
  const [note, setNote] = useState(item.note || '');
  const [action, setAction] = useState<'edit' | 'cancel'>();
  async function save(operation: 'edit' | 'cancel' | 'confirm') {
    await api.write('/series/' + item.id + '/' + operation, 'POST', {
      index: item.index,
      scope,
      note,
      amountCents: operation === 'edit' ? parseMoney(amount) : undefined,
    });
    close();
    changed();
  }
  return (
    <Sheet title={item.label + ' · ' + displayDate(item.date)} close={close}>
      {!action ? (
        <>
          <Text style={styles.section}>{money(String(item.amountCents))}</Text>
          {item.manual && item.date <= today && (
            <Submit
              title={
                item.kind === 'income'
                  ? 'Confirmar recebimento'
                  : 'Confirmar pagamento'
              }
              submit={() => save('confirm')}
            />
          )}
          <Button title="Editar" onPress={() => setAction('edit')} />
          <Button
            variant="danger"
            title="Cancelar ocorrência ou série"
            onPress={() => setAction('cancel')}
          />
        </>
      ) : (
        <>
          <Choices
            label="Aplicar a"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'one', label: 'Só esta' },
              { value: 'next', label: 'Esta e próximas' },
              { value: 'all', label: 'Toda a série' },
            ]}
          />
          <Text style={styles.hint}>
            Lançamentos já efetivados não serão alterados.
          </Text>
          {action === 'edit' && (
            <>
              <Field
                label="Valor por ocorrência"
                prefix="R$"
                value={amount}
                onChangeText={setAmount}
              />
              <Field
                label="Observação"
                placeholder="Ex.: Mensalidade"
                value={note}
                onChangeText={setNote}
                maxLength={500}
              />
            </>
          )}
          <Submit
            variant={action === 'edit' ? 'primary' : 'danger'}
            title={
              action === 'edit' ? 'Salvar alterações' : 'Confirmar cancelamento'
            }
            submit={() => save(action)}
          />
        </>
      )}
    </Sheet>
  );
}
