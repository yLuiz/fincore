import { Automation, useNotificationSync } from './src/Automation';
import { Touch as Pressable } from './src/ui';
import { Brand } from './src/Brand';
import { FormScroll, KeyboardWindow } from './src/KeyboardForm';
import {
  Access,
  endSession,
  ProfileEditor,
  type LocalProfile,
} from './src/Access';
import { expo } from './app.json';
import {
  useRef,
  useLayoutEffect,
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  BackHandler,
  AppState,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import storage from 'expo-sqlite/kv-store';
import { createLocalApi } from './src/local';
import { CatalogScreen, type CatalogSection } from './src/CatalogScreen';
import { ImportsScreen } from './src/ImportsScreen';
import { HomeScreen } from './src/HomeScreen';
import { LedgerScreen, MovementPanel } from './src/LedgerScreen';
import { MovementForm } from './src/MovementForm';
import { PlanningScreen } from './src/PlanningScreen';
import type {
  Catalog,
  Category,
  MovementDetail,
  MovementKind,
  Overview,
  Place,
} from './src/types';
import {
  Button,
  Submit,
  Card,
  ErrorText,
  Icon,
  IconBadge,
  IconButton,
  Loading,
  colors,
  errorMessage,
  fonts,
  styles,
  type IconName,
} from './src/ui';

const api = createLocalApi(storage);
type Destination = 'home' | 'ledger' | 'planning' | 'more';
type Route =
  | { screen: Destination }
  | { screen: 'imports' }
  | {
      screen: 'entry';
      kind: MovementKind;
      series?: boolean;
      editing?: MovementDetail;
    }
  | { screen: 'catalog'; section?: CatalogSection; editor?: string };
const titles: Partial<Record<Route['screen'], string>> = {
  imports: 'Importar extrato',
  entry: 'Novo lançamento',
  catalog: 'Cadastros',
  more: 'Mais',
};
const pages: Destination[] = ['home', 'ledger', 'planning', 'more'];
const tabs = [
  { screen: 'home', label: 'Início', icon: 'home-outline' },
  { screen: 'ledger', label: 'Extrato', icon: 'list-outline' },
  { screen: 'entry', label: 'Lançar', icon: 'add' },
  { screen: 'planning', label: 'Planejar', icon: 'bar-chart-outline' },
  { screen: 'more', label: 'Mais', icon: 'ellipsis-horizontal' },
] as const satisfies ReadonlyArray<{
  screen: Route['screen'];
  label: string;
  icon: IconName;
}>;

export default function App() {
  const [profile, setProfile] = useState<LocalProfile>();
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'left', 'right']} style={shell.safe}>
        <StatusBar style="dark" />
        <KeyboardWindow style={shell.flex}>
          {!fontsLoaded && !fontError ? (
            <View style={shell.center}>
              <Loading label="Abrindo o FinCore…" />
            </View>
          ) : profile ? (
            <FinanceApp
              profile={profile}
              onSaved={setProfile}
              logout={async () => {
                await endSession();
                setProfile(undefined);
              }}
            />
          ) : (
            <Access enter={setProfile} />
          )}
        </KeyboardWindow>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function FinanceApp({
  profile,
  onSaved,
  logout,
}: {
  profile: LocalProfile;
  onSaved: (profile: LocalProfile) => void;
  logout: () => Promise<void>;
}) {
  const sync = useNotificationSync(api);
  const name = profile.name || profile.email.split('@')[0];
  const [route, setRoute] = useState<Route>({ screen: 'home' });
  const [parents, setParents] = useState<Route[]>([]);
  const [selectedMovement, setSelectedMovement] = useState<string>();
  const [hideHomeValues, setHideHomeValues] = useState(false);
  const [data, setData] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [seriesKind, setSeriesKind] = useState<'income' | 'expense'>();
  const [revision, setRevision] = useState(0);
  const { bottom } = useSafeAreaInsets();

  useEffect(() => {
    let active = true;
    setRefreshing(true);
    setError('');
    Promise.all([
      api.get<Overview>('/overview'),
      api.get<Category[]>('/categories'),
      api.get<Place[]>('/places'),
    ])
      .then(([overview, categories, places]) => {
        if (active) setData({ overview, categories, places });
      })
      .catch((failure: unknown) => {
        if (active) setError(errorMessage(failure));
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [api, revision]);

  useEffect(() => {
    let day = new Date().toDateString();
    const refreshDay = () => {
      const next = new Date().toDateString();
      if (day === next) return;
      day = next;
      setRevision((value) => value + 1);
    };
    const sub = AppState.addEventListener('change', refreshDay);
    const timer = setInterval(refreshDay, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const reload = () => setRevision((current) => current + 1);
  const go = (screen: Destination) => {
    setParents([]);
    setRoute({ screen });
  };
  const push = (next: Route) => {
    if (
      next.screen === 'entry' &&
      next.series &&
      (next.kind === 'income' || next.kind === 'expense')
    )
      setSeriesKind(next.kind);
    else if (route.screen !== 'entry') setSeriesKind(undefined);
    setParents((current) => [...current, route]);
    setRoute(next);
  };
  const back = useCallback(() => {
    setRoute(parents.at(-1) ?? { screen: 'home' });
    setParents(parents.slice(0, -1));
  }, [parents]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.screen === 'home' && !parents.length) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [back, parents.length, route.screen]);

  const startEntry = (kind: MovementKind) => push({ screen: 'entry', kind });
  // Keep the movement draft alive while the user creates a missing account or category.
  const draft =
    route.screen === 'entry'
      ? route
      : parents.findLast((parent) => parent.screen === 'entry');
  const title =
    route.screen === 'entry' && route.editing
      ? 'Corrigir lançamento'
      : route.screen === 'entry' && route.series
        ? 'Nova recorrência'
        : titles[route.screen];
  const secondary =
    route.screen === 'imports' ||
    route.screen === 'entry' ||
    route.screen === 'catalog';

  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const pageIndex = secondary ? -1 : pages.indexOf(route.screen as Destination);
  useLayoutEffect(() => {
    if (width && pageIndex >= 0)
      pager.current?.scrollTo({ x: pageIndex * width, animated: false });
  }, [width, pageIndex]);

  const renderPage = (screen: Route['screen']) => (
    <FormScroll
      key={screen}
      style={shell.flex}

      contentContainerStyle={[
        styles.container,
        shell.content,
        secondary && { paddingBottom: bottom + 23 },
      ]}
      refreshControl={
        data && screen === 'home' ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={reload}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        ) : undefined
      }
    >
      <ErrorText error={error} />
      {error && <Button title="Atualizar dados" onPress={reload} />}
      {!data && !error && <Loading label="Carregando suas finanças…" />}
      {data && screen === 'home' && (
        <HomeScreen
          name={name}
          api={api}
          data={data}
          revision={revision}
          hidden={hideHomeValues}
          toggleValues={() => setHideHomeValues((current) => !current)}
          newEntry={startEntry}
          openMovement={setSelectedMovement}
          open={(next, accountId) => {
            if (next === 'ledger') go(next);
            else if (next === 'catalog')
              push({
                screen: 'catalog',
                editor: data.overview.accounts.some(
                  (account) => !account.archived,
                )
                  ? accountId
                  : 'new',
              });
          }}
        />
      )}
      {data && screen === 'ledger' && (
        <LedgerScreen
          api={api}
          data={data}
          revision={revision}
          openMovement={setSelectedMovement}
          onNew={() => startEntry('expense')}
        />
      )}
      {data && screen === 'planning' && (
        <PlanningScreen
          seriesKind={seriesKind}
          onCreateSeries={(kind) =>
            push({ screen: 'entry', kind, series: true })
          }
          revision={revision}
          api={api}
          data={data}
          onChanged={reload}
        />
      )}
      {screen === 'imports' && data && (
        <ImportsScreen api={api} data={data} onChanged={reload} />
      )}
      {screen === 'more' && (
        <MoreScreen
          sync={sync}
          data={data}
          changed={reload}
          profile={profile}
          onSaved={onSaved}
          logout={logout}
          importFile={() => push({ screen: 'imports' })}
          open={() => push({ screen: 'catalog' })}
        />
      )}
    </FormScroll>
  );

  return (
    <>
      <View style={shell.appbar}>
        {secondary ? (
          <>
            <IconButton icon="arrow-back" label="Voltar" onPress={back} />
            <Text accessibilityRole="header" style={shell.barTitle}>
              {title}
            </Text>
            <View style={shell.headerSpacer} />
          </>
        ) : (
          <>
            <Brand />
            <Avatar
              name={name}
              onPress={route.screen === 'more' ? undefined : () => go('more')}
            />
          </>
        )}
      </View>
      {draft && data && (
        <View
          style={route.screen === 'entry' ? shell.flex : { display: 'none' }}
        >
          <MovementForm
            key={draft.editing?.movement.id ?? draft.kind}
            api={api}
            data={data}
            initialKind={draft.kind}
            series={draft.series}
            item={draft.editing?.movement}
            allocations={draft.editing?.allocations}
            done={(scheduled) => {
              reload();
              if (draft.editing) back();
              else if (scheduled) {
                setSeriesKind(scheduled);
                go('planning');
              } else go('ledger');
            }}
            openCatalog={(section) =>
              push({ screen: 'catalog', section, editor: 'new' })
            }
          />
        </View>
      )}
      {data && route.screen === 'catalog' ? (
        <View style={shell.flex}>
          <ErrorText error={error} />
          {error && <Button title="Atualizar dados" onPress={reload} />}
          <CatalogScreen
            api={api}
            data={data}
            onChanged={reload}
            initialSection={route.section}
            initialEditor={route.editor}
          />
        </View>
      ) : secondary ? (
        (route.screen !== 'entry' || !data) && renderPage(route.screen)
      ) : (
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          style={shell.flex}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onMomentumScrollEnd={({ nativeEvent }) => {
            const next = pages[Math.round(nativeEvent.contentOffset.x / width)];
            if (next && next !== route.screen) go(next);
          }}
        >
          {width > 0 &&
            pages.map((screen) => (
              <View
                key={screen}
                style={{ width }}
                accessibilityElementsHidden={screen !== route.screen}
                importantForAccessibility={
                  screen === route.screen ? 'auto' : 'no-hide-descendants'
                }
              >
                {renderPage(screen)}
              </View>
            ))}
        </ScrollView>
      )}
      {!secondary && (
        <View style={[shell.dock, { paddingBottom: Math.max(7, bottom) }]}>
          <View style={shell.dockInner}>
            {tabs.map(({ screen, label, icon }) => {
              const selected = screen === route.screen;
              return (
                <Pressable
                  key={screen}
                  accessibilityRole={screen === 'entry' ? 'button' : 'tab'}
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  style={[shell.tab]}
                  onPress={() =>
                    screen === 'entry' ? startEntry('expense') : go(screen)
                  }
                >
                  <View
                    style={[
                      shell.tabIcon,
                      screen === 'entry' && shell.launchIcon,
                    ]}
                  >
                    {screen !== 'entry' && (
                      <View
                        pointerEvents="none"
                        style={[
                          shell.tabIndicator,
                          { opacity: selected ? 1 : 0 },
                        ]}
                      />
                    )}
                    <Icon
                      name={icon}
                      size={screen === 'entry' ? 26 : 20}
                      color={
                        screen === 'entry'
                          ? colors.white
                          : selected
                            ? colors.green
                            : colors.muted
                      }
                    />
                  </View>
                  <Text
                    style={[
                      shell.tabLabel,
                      selected && { color: colors.green },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {!!selectedMovement && data && (
        <MovementPanel
          key={selectedMovement}
          id={selectedMovement}
          api={api}
          data={data}
          close={() => setSelectedMovement(undefined)}
          changed={() => {
            setSelectedMovement(undefined);
            reload();
          }}
          edit={(editing) => {
            setSelectedMovement(undefined);
            push({ screen: 'entry', kind: editing.movement.kind, editing });
          }}
        />
      )}
    </>
  );
}

function Avatar({ name, onPress }: { name: string; onPress?: () => void }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toLocaleUpperCase('pt-BR');
  const text = <Text style={shell.initials}>{initials || 'FC'}</Text>;
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Menu e perfil"
      onPress={onPress}
      style={shell.avatar}
    >
      {text}
    </Pressable>
  ) : (
    <View style={shell.avatar}>{text}</View>
  );
}

function MoreScreen({
  importFile,
  sync,
  data,
  changed,
  open,
  profile,
  onSaved,
  logout,
}: {
  profile: LocalProfile;
  onSaved: (profile: LocalProfile) => void;
  logout: () => Promise<void>;
  importFile: () => void;
  open: () => void;
  sync: ReturnType<typeof useNotificationSync>;
  data: Catalog | null;
  changed: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const name = profile.name || profile.email.split('@')[0];
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Mais
      </Text>
      <Card style={shell.profile}>
        <Avatar name={name} onPress={() => setEditing(true)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.label}>{name}</Text>
          <Text style={styles.hint} numberOfLines={1}>
            {profile.email}
          </Text>
          <Text style={styles.hint} numberOfLines={1}>
            Dados locais · Sem sincronização
          </Text>
        </View>
      </Card>
      {editing && (
        <ProfileEditor
          profile={profile}
          onSaved={onSaved}
          close={() => setEditing(false)}
        />
      )}
      <Card style={shell.menu}>
        <MenuRow
          icon="person-outline"
          title="Minha conta"
          subtitle="Editar nome e e-mail"
          onPress={() => setEditing(true)}
        />
        <MenuRow
          divided
          icon="document-text-outline"
          title="Importar extrato"
          subtitle="Revisar arquivo CSV ou OFX"
          onPress={importFile}
        />
        <MenuRow
          divided
          icon="albums-outline"
          title="Cadastros"
          subtitle="Contas, categorias e locais"

          onPress={open}
        />
      </Card>
      {data && (
        <Card>
          <Automation sync={sync} api={api} data={data} changed={changed} />
        </Card>
      )}
      <Submit title="Sair" variant="quiet" submit={logout} />
      <Text style={[styles.hint, { textAlign: 'center' }]}>
        FinCore · Versão {expo.version}
      </Text>
    </>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
  divided,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
  divided?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[shell.menuRow, divided && styles.divider]}
    >
      <IconBadge name={icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.label}>{title}</Text>
        <Text style={styles.hint}>{subtitle}</Text>
      </View>
      <Icon name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

const shell = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  authContent: {
    width: '100%',
    maxWidth: 465,
    alignSelf: 'center',
    paddingTop: 27,
  },
  appbar: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    minHeight: 57,
    paddingHorizontal: 18,
    paddingVertical: 6,
    backgroundColor: colors.canvas,
    ...styles.between,
  },
  barTitle: {
    flex: 1,
    fontFamily: fonts.heavy,
    color: colors.ink,
    fontSize: 17,
    textAlign: 'center',
    letterSpacing: -0.35,
  },
  headerSpacer: { width: 42 },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: fonts.heavy, color: colors.green, fontSize: 11 },
  loginHero: {
    backgroundColor: colors.forest,
    borderRadius: 21,
    minHeight: 119,
    padding: 17,
    gap: 10,
    overflow: 'hidden',
  },
  heroDecoration: {
    position: 'absolute',
    top: -82,
    right: -57,
    width: 205,
    height: 205,
    borderRadius: 103,
    borderWidth: 1,
    borderColor: '#4D7C6F',
    backgroundColor: '#194E3E',
  },
  loginCaption: {
    color: colors.bright,
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  dock: {
    borderTopWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingTop: 4,
  },
  dockInner: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 5,
  },
  tab: {
    flex: 1,
    minHeight: 49,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    paddingBottom: 3,
  },
  tabIcon: {
    minWidth: 36,
    height: 27,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Keep the rounded native drawable mounted; only its visibility changes.
  tabIndicator: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.green,
  },
  launchIcon: {
    width: 41,
    height: 35,
    borderRadius: 12,
    backgroundColor: colors.green,
  },
  tabLabel: {
    fontFamily: fonts.bold,
    fontSize: 10,
    color: colors.muted,
    textAlign: 'center',
  },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  menu: { paddingVertical: 0, paddingHorizontal: 12, gap: 0 },
  menuRow: {
    minHeight: 63,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 7,
  },
});
