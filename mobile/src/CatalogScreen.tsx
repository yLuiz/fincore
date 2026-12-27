import { SwipePages } from './SwipePages';
import { FormScroll } from './KeyboardForm';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Touch as Pressable } from './ui';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { FinanceApi } from './api';
import { DateField } from './DateField';
import { accountIcons } from './HomeScreen';
import {
  accountKinds,
  categoryKinds,
  type Account,
  type AccountKind,
  type Catalog,
  type Category,
  type CategoryKind,
  type Place,
} from './types';
import {
  Card,
  Button,
  Choices,
  EmptyState,
  Field,
  Icon,
  IconBadge,
  Sheet,
  Submit,
  colors,
  editMoney,
  localDate,
  money,
  optionsOf,
  parseMoney,
  styles,
} from './ui';

const sections = {
  accounts: 'Contas',
  categories: 'Categorias',
  places: 'Estabelecimentos',
} as const;
export type CatalogSection = keyof typeof sections;
type FormProps = { api: FinanceApi; done: () => void };

export function CatalogScreen({
  data,
  api,
  onChanged,
  initialSection = 'accounts',
  initialEditor = null,
}: {
  data: Catalog;
  api: FinanceApi;
  onChanged: () => void;
  initialSection?: CatalogSection;
  initialEditor?: string | null;
}) {
  const [section, setSection] = useState<CatalogSection>(initialSection);
  const [editing, setEditing] = useState(initialEditor);
  const done = () => {
    setEditing(null);
    onChanged();
  };
  const account = data.overview.accounts.find(({ id }) => id === editing);
  const category = data.categories.find(({ id }) => id === editing);
  const place = data.places.find(({ id }) => id === editing);
  const { bottom } = useSafeAreaInsets();
  const singular = {
    accounts: 'conta',
    categories: 'categoria',
    places: 'estabelecimento',
  };
  const options = optionsOf(sections);
  return (
    <>
      <View
        style={[catalog.content, { paddingHorizontal: 18, paddingVertical: 7 }]}
      >
        <Choices
          label=""
          value={section}
          options={options}
          segmented
          onChange={(next) => {
            setSection(next);
            setEditing(null);
          }}
        />
      </View>
      {editing && (
        <Sheet
          title={
            (editing === 'new' ? 'Adicionar ' : 'Editar ') + singular[section]
          }
          close={() => setEditing(null)}
        >
          {section === 'accounts' && (
            <AccountEditor key={editing} item={account} api={api} done={done} />
          )}
          {section === 'categories' && (
            <CategoryEditor
              key={editing}
              item={category}
              api={api}
              done={done}
            />
          )}
          {section === 'places' && (
            <PlaceEditor key={editing} item={place} api={api} done={done} />
          )}
        </Sheet>
      )}
      <SwipePages
        pages={options.map((o) => o.value)}
        selected={section}
        onChange={setSection}
      >
        {(page) => (
          <CatalogPage
            section={page}
            data={data}
            singular={singular[page]}
            setEditing={(id) => {
              setSection(page);
              setEditing(id);
            }}
            bottom={bottom}
          />
        )}
      </SwipePages>
    </>
  );
}

function CatalogPage({
  section,
  data,
  singular,
  setEditing,
  bottom,
}: {
  section: CatalogSection;
  data: Catalog;
  singular: string;
  setEditing: (id: string) => void;
  bottom: number;
}) {
  const records =
    section === 'accounts'
      ? data.overview.accounts
      : section === 'categories'
        ? data.categories
        : data.places;
  return (
    <FormScroll
      style={{ flex: 1 }}
      contentContainerStyle={[
        styles.container,
        catalog.content,
        { paddingBottom: bottom + 23 },
      ]}
    >
      {records.length === 0 ? (
        <EmptyState
          icon={
            section === 'accounts'
              ? 'wallet-outline'
              : section === 'categories'
                ? 'pricetag-outline'
                : 'location-outline'
          }
          title={
            section === 'accounts'
              ? 'Nenhuma conta cadastrada'
              : section === 'categories'
                ? 'Nenhuma categoria cadastrada'
                : 'Nenhum estabelecimento cadastrado'
          }
        />
      ) : (
        <Card style={catalog.list}>
          {records.map((record, index) => {
            const isAccount = 'balanceCents' in record;
            const icon = isAccount
              ? accountIcons[record.kind]
              : 'detail' in record
                ? 'location-outline'
                : 'pricetag-outline';
            const subtitle = record.archived
              ? 'Arquivado'
              : isAccount
                ? record.restricted
                  ? record.restriction || 'Uso restrito'
                  : record.institution || 'Uso livre'
                : 'kind' in record
                  ? categoryKinds[record.kind]
                  : record.detail;
            return (
              <Pressable
                key={record.id}
                accessibilityRole="button"
                accessibilityLabel={'Editar ' + record.name}
                onPress={() => setEditing(record.id)}
                style={[
                  catalog.row,
                  index < records.length - 1 && styles.divider,
                ]}
              >
                <IconBadge
                  name={icon}
                  size={37}
                  tone={isAccount && record.restricted ? 'amber' : 'green'}
                />
                <View style={catalog.grow}>
                  <Text style={styles.label} numberOfLines={1}>
                    {record.name}
                  </Text>
                  {!!subtitle && (
                    <Text style={styles.hint} numberOfLines={1}>
                      {subtitle}
                    </Text>
                  )}
                </View>
                {isAccount && (
                  <Text
                    style={[styles.number, catalog.balance]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {money(record.balanceCents)}
                  </Text>
                )}
                <Icon name="chevron-forward" size={15} color={colors.muted} />
              </Pressable>
            );
          })}
        </Card>
      )}
      <Button
        title={'Adicionar ' + singular}
        icon="add"
        variant="primary"
        onPress={() => setEditing('new')}
      />
    </FormScroll>
  );
}

function AccountEditor({ item, api, done }: FormProps & { item?: Account }) {
  const [name, setName] = useState(item?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(item?.kind ?? 'bank');
  const [institution, setInstitution] = useState(item?.institution ?? '');
  const [restricted, setRestricted] = useState(
    item?.restricted ? 'restricted' : 'free',
  );
  const [restriction, setRestriction] = useState(item?.restriction ?? '');
  const [amount, setAmount] = useState(
    item ? editMoney(item.openingCents) : '00,00',
  );
  const [date, setDate] = useState(item?.openingDate ?? localDate());
  const save = async (archived?: boolean) => {
    await api.write(
      item ? `/accounts/${item.id}` : '/accounts',
      item ? 'PATCH' : 'POST',
      {
        name,
        kind,
        institution,
        restricted: restricted === 'restricted',
        restriction: restricted === 'restricted' ? restriction : undefined,
        openingCents: parseMoney(amount, true),
        openingDate: date,
        archived,
      },
    );
    done();
  };
  return (
    <>
      <Field
        label="Nome da conta"
        placeholder="Ex.: Conta corrente"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      <Choices
        label="Tipo de conta"
        value={kind}
        options={optionsOf(accountKinds)}
        onChange={(next) => {
          setKind(next);
          if (!item) setRestricted(next === 'benefit' ? 'restricted' : 'free');
        }}
      />
      <Field
        label="Instituição (opcional)"
        placeholder="Ex.: Banco do Brasil"
        value={institution}
        onChangeText={setInstitution}
        maxLength={120}
      />
      <Choices
        label="Uso do saldo"
        value={restricted}
        onChange={setRestricted}
        options={[
          { value: 'free', label: 'Livre' },
          { value: 'restricted', label: 'Restrito' },
        ]}
      />
      {restricted === 'restricted' && (
        <Field
          label="Restrição de uso"
          placeholder="Ex.: Apenas alimentação"
          value={restriction}
          onChangeText={setRestriction}
          maxLength={200}
        />
      )}
      <Field
        label="Saldo inicial"
        signed
        prefix="R$"
        value={amount}
        onChangeText={setAmount}
      />
      <DateField
        label="Data-base"
        value={date}
        onChange={setDate}
        maximumDate={new Date()}
      />
      <Submit title="Salvar conta" submit={() => save()} />
      {item && (
        <Submit
          title={item.archived ? 'Reativar conta' : 'Arquivar conta'}
          variant={item.archived ? 'secondary' : 'danger'}
          submit={() => save(!item.archived)}
        />
      )}
    </>
  );
}

function CategoryEditor({ item, api, done }: FormProps & { item?: Category }) {
  const [name, setName] = useState(item?.name ?? '');
  const [kind, setKind] = useState<CategoryKind>(item?.kind ?? 'expense');
  const save = async (archived?: boolean) => {
    await api.write(
      item ? `/categories/${item.id}` : '/categories',
      item ? 'PATCH' : 'POST',
      { name, kind, archived },
    );
    done();
  };
  return (
    <>
      <Field
        label="Nome da categoria"
        placeholder="Ex.: Transporte"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      {item ? (
        <Text style={styles.hint}>{categoryKinds[kind]}</Text>
      ) : (
        <Choices
          label="Tipo da categoria"
          value={kind}
          options={optionsOf(categoryKinds)}
          onChange={setKind}
        />
      )}
      <Submit title="Salvar categoria" submit={() => save()} />
      {item && (
        <Submit
          title={item.archived ? 'Reativar categoria' : 'Arquivar categoria'}
          variant={item.archived ? 'secondary' : 'danger'}
          submit={() => save(!item.archived)}
        />
      )}
    </>
  );
}

function PlaceEditor({ item, api, done }: FormProps & { item?: Place }) {
  const [name, setName] = useState(item?.name ?? '');
  const [detail, setDetail] = useState(item?.detail ?? '');
  const save = async (archived?: boolean) => {
    await api.write(
      item ? `/places/${item.id}` : '/places',
      item ? 'PATCH' : 'POST',
      { name, detail, archived },
    );
    done();
  };
  return (
    <View style={styles.stack}>
      <Field
        label="Nome do estabelecimento"
        placeholder="Ex.: Mercado Central"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      <Field
        label="Filial ou detalhe (opcional)"
        placeholder="Ex.: Unidade Centro"
        value={detail}
        onChangeText={setDetail}
        maxLength={160}
      />
      <Submit title="Salvar estabelecimento" submit={() => save()} />
      {item && (
        <Submit
          title={
            item.archived
              ? 'Reativar estabelecimento'
              : 'Arquivar estabelecimento'
          }
          variant={item.archived ? 'secondary' : 'danger'}
          submit={() => save(!item.archived)}
        />
      )}
    </View>
  );
}

const catalog = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  list: { paddingHorizontal: 11, paddingVertical: 1, gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    minHeight: 59,
    gap: 8,
  },
  grow: { flex: 1, minWidth: 0, gap: 1 },
  balance: { fontSize: 13, maxWidth: '40%' },
});
