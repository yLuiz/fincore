import { useEffect, useRef, useState } from 'react';
import {
  NativeModules,
  Platform,
  AppState,
  Text,
  View,
  Animated,
  StyleSheet,
} from 'react-native';
import type { FinanceApi } from './api';
import type { Catalog, Ledger } from './types';
import { paymentMethods } from './types';
import type { AlertRow, AlertMemory, AlertRule } from './local';
import {
  candidates,
  ruleKey,
  foregroundSync,
  canSyncOnOpen,
} from './alertRules';
import {
  Touch,
  colors,
  Icon,
  Button,
  Card,
  Choices,
  ErrorText,
  Field,
  SelectField,
  Sheet,
  Submit,
  ValueRow,
  styles,
  displayDate,
  editMoney,
  localDate,
  money,
  parseMoney,
  optionsOf,
  errorMessage,
} from './ui';

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  const position = useRef(new Animated.Value(value ? 22 : 0)).current;
  useEffect(() => {
    const animation = Animated.timing(position, {
      toValue: value ? 22 : 0,
      duration: 160,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [value, position]);
  return (
    <Touch
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[styles.between, toggle.row]}
    >
      <Text style={[styles.label, { flex: 1 }]}>{label}</Text>
      <View
        pointerEvents="none"
        style={[
          toggle.track,
          { backgroundColor: value ? colors.green : '#73827C' },
        ]}
      >
        <Animated.View
          style={[toggle.thumb, { transform: [{ translateX: position }] }]}
        >
          <Icon
            name={value ? 'checkmark' : 'remove'}
            color={value ? colors.green : colors.muted}
            size={15}
          />
        </Animated.View>
      </View>
    </Touch>
  );
}
const toggle = StyleSheet.create({
  row: { minHeight: 48 },
  track: { width: 52, height: 30, padding: 3, borderRadius: 15 },
  thumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

type Config = {
  allowed: boolean;
  connected: boolean;
  syncOnOpen: boolean;
  enabled: boolean;
  auto: boolean;
  sources: string[];
};
type App = { value: string; label: string };
type Candidate = ReturnType<typeof candidates>[number];
const native = NativeModules.FinAlerts as
  | undefined
  | {
      status(): Promise<string>;
      apps(): Promise<string>;
      settings(): Promise<void>;
      configure(
        enabled: boolean,
        auto: boolean,
        syncOnOpen: boolean,
        sources: string[],
      ): Promise<void>;
      scan(handled: string[], onOpen: boolean): Promise<string | null>;
      pending(): Promise<string>;
      ack(ids: string[]): Promise<void>;
    };
const empty: Config = {
  allowed: false,
  connected: false,
  syncOnOpen: false,
  enabled: false,
  auto: false,
  sources: [],
};
const dateOf = (row: AlertRow) => localDate(new Date(row.at));

function draft(row: AlertRow, rule: AlertRule) {
  return {
    kind: row.kind,
    amountCents: row.amount,
    effectiveDate: dateOf(row),
    accountId: rule.accountId,
    categoryId: rule.categoryId,
    paymentMethod: rule.paymentMethod || undefined,
    title: row.merchant || undefined,
  };
}

// Lives above the pager: opening a form or switching tabs is not an app launch.
export function useNotificationSync(api: FinanceApi) {
  const [report, setReport] = useState('');
  const busy = useRef(false);

  async function scan(onOpen: boolean, canceled = () => false) {
    if (!native) return;
    if (busy.current) {
      if (!onOpen) throw Error('Uma sincronização já está em andamento.');
      return;
    }
    busy.current = true;
    try {
      if (onOpen) {
        const status: Config = JSON.parse(await native.status());
        if (!canSyncOnOpen(status) || canceled()) return;
      }
      setReport('');
      const memory = await api.get<AlertMemory>('/alerts');
      for (let attempt = 0; attempt < 3; attempt++) {
        if (canceled()) return;
        try {
          const result = await native.scan(Object.keys(memory.handled), onOpen);
          if (!result || canceled()) return;
          const { checked, added, known, full } = JSON.parse(result);
          setReport(
            (onOpen ? 'Ao abrir · ' : 'Manual · ') +
              'Verificação às ' +
              new Date().toLocaleTimeString('pt-BR') +
              ' · Avisos examinados: ' +
              checked +
              ' · Novos para revisar: ' +
              added +
              ' · Já conhecidos: ' +
              known +
              (full
                ? ' · Sem espaço: ' +
                  full +
                  '. Revise a fila e tente novamente.'
                : ''),
          );

          return;
        } catch (e) {
          if (
            !onOpen ||
            attempt === 2 ||
            (e as { code?: string }).code !== 'RECONNECT'
          )
            throw e;
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => {
    if (!native || Platform.OS !== 'android') return;
    let disposed = false;
    const canceled = () => disposed || AppState.currentState !== 'active';
    const handle = foregroundSync(() => {
      void scan(true, canceled).catch((e) => {
        if (!canceled())
          setReport('Falha ao sincronizar na entrada. ' + errorMessage(e));
      });
    });
    const subscription = AppState.addEventListener('change', handle);
    handle(AppState.currentState ?? null);
    return () => {
      disposed = true;
      subscription.remove();
    };
  }, [api]);
  return { report, manual: () => scan(false) };
}

export function Automation({
  sync,
  api,
  data,
  changed,
}: {
  sync: ReturnType<typeof useNotificationSync>;
  api: FinanceApi;
  data: Catalog;
  changed: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [apps, setApps] = useState<App[]>([]);
  const [config, setConfig] = useState(empty);
  const [items, setItems] = useState<Candidate[]>([]);
  const [active, setActive] = useState<Candidate>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (sync.report) void refresh();
  }, [sync.report]);
  const running = useRef(false);
  const configVersion = useRef(0);
  const label = (pkg: string) =>
    apps.find((a) => a.value === pkg)?.label || pkg;
  async function refresh() {
    if (!native || running.current) return;
    running.current = true;
    try {
      const version = configVersion.current;
      const status: Config = JSON.parse(await native.status());
      if (version !== configVersion.current) return;
      setConfig(status);
      const rows: AlertRow[] = JSON.parse(await native.pending());
      if (!rows.length) {
        setItems([]);
        return;
      }
      const memory = await api.get<AlertMemory>('/alerts');
      const options = candidates(rows, memory);
      const ack = rows
        .filter((row) => memory.handled[row.id])
        .map((row) => row.id);
      let posted = false;
      const review: Candidate[] = [];
      const ledgers = new Map<string, Ledger>();
      for (const entry of options) {
        const { row, rule, confident } = entry;
        if (
          status.enabled &&
          status.allowed &&
          status.auto &&
          status.sources.includes(row.pkg) &&
          !row.manual &&
          row.auto &&
          confident &&
          !open &&
          Date.now() - row.at >= 300000 &&
          data.overview.accounts.some(
            (a) =>
              a.id === rule.accountId &&
              !a.archived &&
              a.openingDate <= dateOf(row),
          ) &&
          data.categories.some(
            (c) =>
              c.id === rule.categoryId && !c.archived && c.kind === row.kind,
          )
        ) {
          const date = dateOf(row);
          const ledger =
            ledgers.get(date) ??
            (await api.get<Ledger>('/movements?from=' + date + '&to=' + date));
          ledgers.set(date, ledger);
          if (
            ledger.items.some(
              (m) =>
                m.kind === row.kind &&
                !m.canceled &&
                m.amountCents === String(row.amount),
            )
          ) {
            review.push({ ...entry, confident: false, existing: true });
            continue;
          }
          await api.write('/alerts', 'POST', {
            ids: [row.id],
            at: row.at,
            movement: draft(row, rule),
          });
          ack.push(row.id);
          posted = true;
        } else review.push(entry);
      }
      if (posted) changed();
      setItems(review);
      if (ack.length) await native.ack(ack);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      running.current = false;
    }
  }
  useEffect(() => {
    if (!native) return;
    void refresh();
    const timer = setInterval(
      () => {
        if (AppState.currentState === 'active') void refresh();
      },
      open ? 5000 : 30000,
    );
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [data, open]);
  if (Platform.OS !== 'android') return null;
  async function configure(next: Config) {
    if (!native) return;
    const version = ++configVersion.current;
    setConfig(next);
    setError('');
    try {
      await native.configure(
        next.enabled,
        next.auto,
        next.syncOnOpen,
        next.sources,
      );
    } catch (e) {
      if (configVersion.current !== version) return;
      setConfig(config);
      setError(errorMessage(e));
      void refresh();
    }
  }
  async function show() {
    setOpen(true);
    if (!native) {
      setError('Atualize o aplicativo Android para acessar as notificações.');
      return;
    }
    try {
      setError('');
      const list: App[] = JSON.parse(await native.apps());
      setApps(list.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')));
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  return (
    <>
      <ValueRow
        label="Automação"
        icon="notifications-outline"
        value={items.length ? items.length + ' pendentes' : 'Notificações'}
        onPress={show}
      />
      {open && (
        <Sheet title="Automação" close={() => setOpen(false)}>
          <ErrorText error={error} />
          {config.allowed && (
            <Card>
              <Text style={styles.label}>Sincronização</Text>
              <Text style={styles.hint}>
                {config.connected
                  ? 'Serviço conectado'
                  : 'Serviço desconectado'}{' '}
                · Apps selecionados: {config.sources.length} ·{' '}
                {!config.enabled
                  ? 'Captura pausada'
                  : !config.sources.length
                    ? 'Aguardando seleção de apps'
                    : config.connected
                      ? 'Captura ativa'
                      : 'Aguardando conexão'}
              </Text>
              <Text style={styles.hint}>
                Verifica os avisos que ainda estão na bandeja dos apps
                selecionados, mesmo com a captura pausada. Novos resultados vão
                para revisão, sem alterar o saldo.
              </Text>
              <ToggleRow
                label="Sincronizar notificações ao abrir o app"
                value={config.syncOnOpen}
                onChange={(syncOnOpen) => configure({ ...config, syncOnOpen })}
              />
              <Text style={styles.hint}>
                Ao entrar ou voltar do segundo plano, procura avisos que a
                captura contínua possa ter perdido. Não ativa o lançamento
                automático.
              </Text>
              {config.sources.length ? (
                <Submit
                  title="Sincronizar agora"
                  icon="sync-outline"
                  submit={sync.manual}
                />
              ) : (
                <Text style={styles.label}>
                  Escolha os apps em “Aplicativos permitidos” abaixo. Sem eles,
                  nenhuma notificação será lida.
                </Text>
              )}
              {!!sync.report && (
                <Text accessibilityLiveRegion="polite" style={styles.hint}>
                  {sync.report}
                </Text>
              )}
            </Card>
          )}
          <Card>
            <Text style={styles.label}>Notificações financeiras</Text>
            <Text style={styles.hint}>
              O Android concede acesso amplo às notificações. O FinCore analisa
              apenas avisos dos apps que você escolher e guarda os dados
              extraídos neste aparelho. Desative o acesso no Android a qualquer
              momento.
            </Text>
            <Submit
              title={
                config.allowed
                  ? 'Gerenciar acesso no Android'
                  : 'Autorizar no Android'
              }
              submit={async () => {
                await native?.settings();
              }}
            />
            <SelectField
              label="Aplicativos permitidos"
              placeholder="Adicionar aplicativo"
              value=""
              searchable
              options={apps
                .filter((a) => !config.sources.includes(a.value))
                .map((a) => ({ ...a, caption: a.value }))}
              onChange={(pkg) =>
                configure({ ...config, sources: [...config.sources, pkg] })
              }
            />
            {config.sources.map((pkg) => (
              <View key={pkg} style={styles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{label(pkg)}</Text>
                  <Text style={styles.hint}>{pkg}</Text>
                </View>
                <Button
                  title="Remover"
                  size="small"
                  variant="quiet"
                  onPress={() => {
                    const sources = config.sources.filter((s) => s !== pkg);
                    void configure({
                      ...config,
                      sources,
                    });
                  }}
                />
              </View>
            ))}
            <ToggleRow
              label="Capturar compras e PIX"
              value={config.enabled}
              onChange={(enabled) => configure({ ...config, enabled })}
            />
            <Text style={styles.hint}>
              {!config.allowed
                ? 'Acesso não concedido.'
                : !config.sources.length
                  ? config.enabled
                    ? 'Preferência salva. Selecione a Carteira do Google ou seu banco para iniciar a captura.'
                    : 'Captura pausada. Selecione os aplicativos que deseja acompanhar.'
                  : !config.connected
                    ? 'Serviço desconectado.'
                    : config.enabled
                      ? 'Captura ativa.'
                      : 'Captura pausada.'}
            </Text>
            <ToggleRow
              label="Automático para regras salvas"
              value={config.auto}
              onChange={(auto) => configure({ ...config, auto })}
            />
            <Text style={styles.hint}>
              Só para novos avisos de alta confiança, sem possível duplicidade.
              Processados após 5 minutos com o FinCore aberto ou no próximo
              acesso. Crédito ainda desconta do saldo da conta.
            </Text>
            <Submit
              title="Esquecer associações"
              variant="quiet"
              size="small"
              submit={async () => {
                await api.write('/alerts/forget', 'POST', {});
                await refresh();
              }}
            />
          </Card>
          <Text style={styles.section}>Para revisar · {items.length}</Text>
          {!items.length && (
            <Text style={styles.hint}>
              Nenhuma sugestão pendente. Avisos sem valor ou não reconhecidos
              não entram na fila.
            </Text>
          )}
          {items.length >= 300 && (
            <Text style={styles.error}>
              Fila cheia. Revise os avisos para receber novos.
            </Text>
          )}
          {items.map((entry) => {
            const { row, peers, recent, confident } = entry;
            return (
              <Card key={row.id}>
                <Text style={styles.label}>
                  {row.merchant || label(row.pkg)} · {money(String(row.amount))}
                </Text>
                <Text style={styles.hint}>
                  {label(row.pkg)} · {new Date(row.at).toLocaleString('pt-BR')}
                  {row.card ? ' · final ' + row.card : ''}
                </Text>
                <Text style={styles.hint}>
                  {peers.length || entry.existing
                    ? 'Possível duplicidade'
                    : recent
                      ? 'Aviso próximo a outro já revisado'
                      : confident
                        ? 'Alta confiança'
                        : row.strong
                          ? 'Revisar dados'
                          : 'Baixa confiança · confira o tipo'}
                </Text>
                <Button title="Revisar" onPress={() => setActive(entry)} />
              </Card>
            );
          })}
          {active && (
            <Review
              api={api}
              entry={active}
              data={data}
              label={label}
              close={() => setActive(undefined)}
              finish={async (ids) => {
                setActive(undefined);
                changed();
                await native?.ack(ids);
                await refresh();
              }}
            />
          )}
        </Sheet>
      )}
    </>
  );
}

function Review({
  api,
  entry,
  data,
  label,
  close,
  finish,
}: {
  api: FinanceApi;
  entry: Candidate;
  data: Catalog;
  label: (pkg: string) => string;
  close: () => void;
  finish: (ids: string[]) => Promise<void>;
}) {
  const { row, rule, peers } = entry;
  const [title, setTitle] = useState(row.merchant);
  const [amount, setAmount] = useState(editMoney(String(row.amount)));
  const [accountId, setAccount] = useState(rule?.accountId || '');
  const [categoryId, setCategory] = useState(rule?.categoryId || '');
  const [kind, setKind] = useState(row.kind);
  const [method, setMethod] = useState(rule?.paymentMethod || row.method);
  const [remember, setRemember] = useState(false);
  const [merged, setMerged] = useState<string[]>([]);
  async function save(discard = false) {
    const ids = discard ? [row.id] : [row.id, ...merged];
    const movement = discard
      ? undefined
      : {
          ...draft(row, { accountId, categoryId, paymentMethod: method }),
          kind,
          title: title.trim(),
          amountCents: parseMoney(amount),
        };
    if (movement && (!accountId || !categoryId))
      throw Error('Escolha uma conta e uma categoria.');
    await api.write('/alerts', 'POST', {
      ids,
      at: row.at,
      movement,
      rule: remember && kind === row.kind ? ruleKey(row) : undefined,
    });
    await finish(ids);
  }
  return (
    <Sheet title="Revisar notificação" close={close}>
      <Text style={styles.hint}>
        {label(row.pkg)} · {displayDate(dateOf(row))}{' '}
        {row.card ? '· final ' + row.card : ''}
      </Text>
      {entry.existing && (
        <Text style={styles.error}>
          Já existe um lançamento com o mesmo valor nesta data. Confira o
          extrato antes de confirmar.
        </Text>
      )}
      {peers.length > 0 && (
        <Card>
          <Text style={styles.label}>É a mesma transação?</Text>
          <Text style={styles.hint}>
            Marque somente avisos da mesma compra. Os demais continuarão na
            fila.
          </Text>
          {peers.map((p) => (
            <ToggleRow
              key={p.id}
              label={
                'Unir ' +
                label(p.pkg) +
                ' · ' +
                p.merchant +
                ' · ' +
                new Date(p.at).toLocaleTimeString('pt-BR') +
                (p.method === 'credit' ? ' · Crédito' : '')
              }
              value={merged.includes(p.id)}
              onChange={(yes) => {
                setMerged(
                  yes ? [...merged, p.id] : merged.filter((id) => id !== p.id),
                );
                if (yes && !method && p.method) setMethod(p.method);
              }}
            />
          ))}
        </Card>
      )}
      <Choices
        label="Tipo"
        segmented
        value={kind}
        options={[
          { value: 'expense', label: 'Despesa' },
          { value: 'income', label: 'Receita' },
        ]}
        onChange={(v) => {
          setKind(v);
          setCategory('');
          setRemember(false);
        }}
      />
      <Field
        label="Título"
        placeholder="Ex.: Almoço"
        value={title}
        onChangeText={setTitle}
        maxLength={120}
      />
      <Field
        label="Valor"
        prefix="R$"
        value={amount}
        onChangeText={setAmount}
      />
      <SelectField
        label="Conta"
        value={accountId}
        options={data.overview.accounts
          .filter((a) => !a.archived)
          .map((a) => ({ value: a.id, label: a.name }))}
        onChange={setAccount}
      />
      <SelectField
        label="Categoria"
        searchable
        value={categoryId}
        options={data.categories
          .filter((c) => !c.archived && c.kind === kind)
          .map((c) => ({ value: c.id, label: c.name }))}
        onChange={setCategory}
      />
      <SelectField
        label="Pagamento"
        value={method}
        options={[
          { value: '', label: 'Sem forma' },
          ...optionsOf(paymentMethods),
        ]}
        onChange={setMethod}
      />
      {method === 'credit' && (
        <Text style={styles.hint}>Crédito será abatido do saldo da conta.</Text>
      )}
      {!!row.merchant && kind === row.kind && (
        <ToggleRow
          label="Lembrar conta, categoria e pagamento para este estabelecimento, aplicativo e cartão identificado"
          value={remember}
          onChange={setRemember}
        />
      )}
      <Submit
        title={merged.length ? 'Unir e lançar uma vez' : 'Confirmar lançamento'}
        submit={() => save()}
      />
      <Submit
        title="Descartar este aviso"
        variant="quiet"
        submit={() => save(true)}
      />
    </Sheet>
  );
}
