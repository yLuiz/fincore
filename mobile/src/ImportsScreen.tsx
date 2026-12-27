import { Touch as Pressable } from './ui';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { FinanceApi } from './api';
import { ImportUpload } from './ImportUpload';
import {
  importStatus,
  type Batch,
  type ImportItem,
  type ItemDetail,
  type Page,
} from './importTypes';
import {
  movementKinds,
  paymentMethods,
  type Catalog,
  type PaymentMethod,
} from './types';
import {
  Card,
  Button,
  Choices,
  EmptyState,
  ErrorText,
  Field,
  Icon,
  IconBadge,
  Loading,
  SectionHeader,
  SelectField,
  Submit,
  colors,
  displayDate,
  fonts,
  money,
  optionsOf,
  styles,
} from './ui';
import { useResource } from './useResource';

const pageSize = 40;

export function ImportsScreen({
  api,
  data,
  onChanged,
}: {
  api: FinanceApi;
  data: Catalog;
  onChanged: () => void;
}) {
  const [batchId, setBatchId] = useState('');
  const [offset, setOffset] = useState(0);
  const batches = useResource<Page<Batch>>(
    api,
    batchId ? null : `/imports?offset=${offset}`,
  );
  if (batchId)
    return (
      <BatchReview
        key={batchId}
        batchId={batchId}
        api={api}
        data={data}
        onChanged={onChanged}
        close={() => {
          setBatchId('');
          batches.reload();
        }}
      />
    );
  return (
    <>
      <ImportUpload
        api={api}
        accounts={data.overview.accounts.filter(({ archived }) => !archived)}
        openBatch={setBatchId}
      />
      <SectionHeader title="Lotes recentes" />
      <ErrorText error={batches.error} />
      {batches.error && (
        <Button title="Atualizar lotes" onPress={batches.reload} />
      )}
      {!batches.data && !batches.error && <Loading label="Carregando lotes…" />}
      {batches.data?.items.length === 0 && (
        <EmptyState
          icon="document-text-outline"
          title="Nenhum extrato importado"
        />
      )}
      {!!batches.data?.items.length && (
        <Card style={imports.list}>
          {batches.data.items.map((batch, index, items) => (
            <Pressable
              key={batch.id}
              accessibilityRole="button"
              accessibilityLabel={'Abrir ' + batch.filename}
              onPress={() => setBatchId(batch.id)}
              style={[imports.line, index < items.length - 1 && styles.divider]}
            >
              <IconBadge name="document-text-outline" tone="amber" />
              <View style={imports.details}>
                <Text style={styles.label} numberOfLines={1}>
                  {batch.filename}
                </Text>
                <Text style={styles.hint} numberOfLines={1}>
                  {accountName(data, batch.accountId)} ·{' '}
                  {new Date(batch.createdAt).toLocaleDateString('pt-BR')}
                </Text>
                <Text style={batch.pending ? imports.pending : styles.hint}>
                  {batch.pending
                    ? `${batch.pending} para revisar`
                    : `${batch.total - batch.invalid} itens revisados`}
                  {batch.invalid ? ` · ${batch.invalid} inválidos` : ''}
                </Text>
              </View>
              <Icon name="chevron-forward" color={colors.muted} size={17} />
            </Pressable>
          ))}
        </Card>
      )}
      <Pages
        offset={offset}
        next={batches.data?.nextOffset}
        change={setOffset}
      />
    </>
  );
}

function BatchReview({
  batchId,
  api,
  data,
  onChanged,
  close,
}: {
  batchId: string;
  api: FinanceApi;
  data: Catalog;
  onChanged: () => void;
  close: () => void;
}) {
  const [itemId, setItemId] = useState('');
  const [offset, setOffset] = useState(0);
  const batch = useResource<Page<ImportItem> & { batch: Batch }>(
    api,
    `/imports/${batchId}/items?offset=${offset}`,
  );
  if (itemId)
    return (
      <ItemReview
        key={itemId}
        itemId={itemId}
        api={api}
        data={data}
        close={() => setItemId('')}
        done={() => {
          setItemId('');
          batch.reload();
          onChanged();
        }}
      />
    );
  return (
    <>
      <Text style={styles.heading}>
        {batch.data?.batch.filename ?? 'Lote de extrato'}
      </Text>
      {batch.data && (
        <Text style={styles.hint}>
          {accountName(data, batch.data.batch.accountId)} ·{' '}
          {batch.data.batch.format.toUpperCase()}
        </Text>
      )}
      <View style={styles.row}>
        <Button
          title="Voltar aos lotes"
          icon="arrow-back"
          variant="quiet"
          size="small"
          onPress={close}
        />
      </View>
      <ErrorText error={batch.error} />
      {batch.error && <Button title="Atualizar lote" onPress={batch.reload} />}
      {!batch.data && !batch.error && <Loading label="Carregando itens…" />}
      {batch.data?.items.map((item) => (
        <Card key={item.id}>
          <ItemSummary item={item} />
          <Button
            variant={item.status === 'pending' ? 'primary' : 'secondary'}
            title={item.status === 'pending' ? 'Revisar item' : 'Ver item'}
            onPress={() => setItemId(item.id)}
          />
        </Card>
      ))}
      <Pages offset={offset} next={batch.data?.nextOffset} change={setOffset} />
    </>
  );
}

function accountName(data: Catalog, id: string) {
  return (
    data.overview.accounts.find((account) => account.id === id)?.name ?? 'Conta'
  );
}

function Pages({
  offset,
  next,
  change,
}: {
  offset: number;
  next?: number | null;
  change: (offset: number) => void;
}) {
  return (
    <View style={styles.row}>
      {offset > 0 && (
        <Button
          title="Página anterior"
          onPress={() => change(Math.max(0, offset - pageSize))}
        />
      )}
      {next != null && (
        <Button title="Próxima página" onPress={() => change(next)} />
      )}
    </View>
  );
}

function ItemSummary({ item }: { item: ImportItem }) {
  return (
    <>
      <View style={imports.summaryLine}>
        <IconBadge
          name={
            item.direction === 'credit'
              ? 'arrow-down-outline'
              : item.direction === 'debit'
                ? 'arrow-up-outline'
                : 'document-text-outline'
          }
          tone={
            item.direction === 'credit'
              ? 'green'
              : item.direction === 'debit'
                ? 'coral'
                : 'muted'
          }
        />
        <View style={imports.details}>
          <Text style={styles.label}>
            {item.description || `Registro ${item.position}`}
          </Text>
          <Text style={styles.hint}>
            {[
              item.effectiveDate && displayDate(item.effectiveDate),
              importStatus[item.status],
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        {item.amountCents && (
          <Text
            style={[styles.number, imports.amount]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
          >
            {item.direction === 'credit'
              ? '+ '
              : item.direction === 'debit'
                ? '− '
                : ''}
            {money(item.amountCents)}
          </Text>
        )}
      </View>
      {item.externalId && (
        <Text style={styles.hint}>ID bancário {item.externalId}</Text>
      )}
      {item.issue && <ErrorText error={item.issue} />}
    </>
  );
}

function ItemReview({
  itemId,
  api,
  data,
  close,
  done,
}: {
  itemId: string;
  api: FinanceApi;
  data: Catalog;
  close: () => void;
  done: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [categoryId, setCategoryId] = useState('');
  const [placeId, setPlaceId] = useState('');
  const [paymentMethod, setPayment] = useState<PaymentMethod | ''>('');
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [ignoredIdReason, setIgnoredIdReason] = useState('');
  const [action, setAction] = useState<'link' | 'create' | 'discard'>('link');
  const detail = useResource<ItemDetail>(
    api,
    `/imports/items/${itemId}?offset=${offset}`,
  );
  const item = detail.data?.item;
  const income = item?.direction === 'credit';
  const categories = data.categories.filter(
    (entry) =>
      !entry.archived && entry.kind === (income ? 'income' : 'expense'),
  );
  const decide = async (body: object) => {
    await api.write(`/imports/items/${itemId}/resolve`, 'POST', body);
    done();
  };
  const review = async (body: object) => {
    if (item?.bankConflict && !ignoredIdReason.trim())
      throw new Error('Informe por que o ID divergente deve ser ignorado.');
    await decide({
      ...body,
      ignoreBankId: item?.bankConflict || undefined,
      reason: ignoredIdReason.trim() || undefined,
    });
  };
  return (
    <>
      <Text style={styles.heading}>Conciliação</Text>
      <View style={styles.row}>
        <Button
          title="Voltar ao lote"
          icon="arrow-back"
          variant="quiet"
          size="small"
          onPress={close}
        />
      </View>
      <ErrorText error={detail.error} />
      {detail.error && (
        <Button title="Atualizar item" onPress={detail.reload} />
      )}
      {!item && !detail.error && <Loading label="Carregando item…" />}
      {item && (
        <Card>
          <ItemSummary item={item} />
        </Card>
      )}
      {item?.status === 'pending' && (
        <>
          {item.bankMatch ? (
            <Card>
              <Text style={styles.text}>
                O ID bancário coincide com um lançamento já conciliado.
              </Text>
              <Submit
                title="Reconhecer duplicidade"
                submit={() => decide({ action: 'duplicate' })}
              />
            </Card>
          ) : (
            <>
              {item.bankConflict && (
                <Card>
                  <ErrorText error="Este ID bancário já apareceu com data, valor ou direção diferentes." />
                  <Field
                    label="Motivo para seguir sem usar o ID"
                    placeholder="Explique por que ignorar o ID"
                    value={ignoredIdReason}
                    onChangeText={setIgnoredIdReason}
                    maxLength={500}
                    multiline
                  />
                </Card>
              )}
              <Choices
                label="Resolver item"
                segmented
                value={action}
                onChange={setAction}
                options={[
                  { value: 'link', label: 'Vincular existente' },
                  { value: 'create', label: 'Novo lançamento' },
                  { value: 'discard', label: 'Descartar' },
                ]}
              />
              {action === 'link' && (
                <>
                  {detail.data?.items.length === 0 && (
                    <Text style={styles.hint}>
                      Nenhum lançamento corresponde à conta, data, direção e
                      valor. Se for uma transferência, registre-a em Lançar e
                      volte a este lote.
                    </Text>
                  )}
                  {detail.data?.items.map((candidate) => (
                    <Card key={candidate.id}>
                      <Text style={styles.label}>
                        {movementKinds[candidate.kind]} ·{' '}
                        {new Date(candidate.createdAt).toLocaleString('pt-BR')}
                      </Text>
                      <Text style={styles.text}>
                        {[
                          data.categories.find(
                            ({ id }) => id === candidate.categoryId,
                          )?.name,
                          data.places.find(({ id }) => id === candidate.placeId)
                            ?.name,
                          candidate.title,
                          candidate.source,
                          candidate.note,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Lançamento sem descrição'}
                      </Text>
                      <Submit
                        title="Confirmar vínculo"
                        submit={() =>
                          review({ action: 'link', movementId: candidate.id })
                        }
                      />
                    </Card>
                  ))}
                  <Pages
                    offset={offset}
                    next={detail.data?.nextOffset}
                    change={setOffset}
                  />
                </>
              )}
              {action === 'create' && (
                <Card>
                  {!!detail.data?.items.length && (
                    <Text style={styles.hint}>
                      Há lançamentos com a mesma data e valor. Confira os
                      vínculos antes de criar outro.
                    </Text>
                  )}
                  <SelectField
                    label="Categoria"
                    icon="pricetag-outline"
                    searchable
                    value={categoryId}
                    options={categories.map(({ id, name }) => ({
                      value: id,
                      label: name,
                    }))}
                    onChange={setCategoryId}
                  />
                  {!categories.length && (
                    <Text style={styles.hint}>
                      Crie uma categoria compatível em Cadastros.
                    </Text>
                  )}
                  {income ? (
                    <Field
                      label="Origem da receita (opcional)"
                      placeholder="Ex.: Salário"
                      value={source}
                      onChangeText={setSource}
                      maxLength={120}
                    />
                  ) : (
                    <SelectField
                      label="Estabelecimento (opcional)"
                      icon="location-outline"
                      searchable
                      value={placeId}
                      onChange={setPlaceId}
                      options={[
                        { value: '', label: 'Sem estabelecimento' },
                        ...data.places
                          .filter(({ archived }) => !archived)
                          .map(({ id, name }) => ({ value: id, label: name })),
                      ]}
                    />
                  )}
                  <SelectField
                    label="Forma de pagamento (opcional)"
                    icon="card-outline"
                    value={paymentMethod}
                    onChange={setPayment}
                    options={[
                      { value: '', label: 'Sem forma' },
                      ...optionsOf(paymentMethods),
                    ]}
                  />
                  <Field
                    label="Observação (opcional)"
                    placeholder="Adicione detalhes do lançamento"
                    value={note}
                    onChangeText={setNote}
                    maxLength={500}
                    multiline
                  />
                  <Submit
                    title={income ? 'Registrar receita' : 'Registrar despesa'}
                    submit={async () => {
                      if (!categoryId)
                        throw new Error('Selecione uma categoria.');
                      await review({
                        action: 'create',
                        categoryId,
                        source: income ? source || undefined : undefined,
                        placeId: income ? undefined : placeId || undefined,
                        paymentMethod: paymentMethod || undefined,
                        note: note || undefined,
                      });
                    }}
                  />
                </Card>
              )}
              {action === 'discard' && (
                <Card>
                  <Field
                    label="Motivo do descarte"
                    placeholder="Ex.: Lançamento duplicado"
                    value={reason}
                    onChangeText={setReason}
                    maxLength={500}
                    multiline
                  />
                  <Submit
                    title="Confirmar descarte"
                    submit={() => decide({ action: 'discard', reason })}
                  />
                </Card>
              )}
            </>
          )}
        </>
      )}
      {!!detail.data?.history.length && (
        <Card>
          <Text style={styles.label}>Histórico da conciliação</Text>
          {detail.data.history.map((entry, index) => (
            <View key={index}>
              <Text style={styles.text}>
                {entry.action === 'reopened'
                  ? 'Voltou para revisão'
                  : importStatus[entry.action]}{' '}
                · {new Date(entry.recordedAt).toLocaleString('pt-BR')}
              </Text>
              {entry.reason && <Text style={styles.hint}>{entry.reason}</Text>}
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

const imports = StyleSheet.create({
  list: { paddingVertical: 0, gap: 0 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  details: { flex: 1, gap: 2 },
  pending: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 18,
    color: colors.amber,
  },
  summaryLine: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  amount: { maxWidth: '42%', fontSize: 16 },
});
