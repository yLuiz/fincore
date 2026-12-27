import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import type { FinanceApi } from './api';
import type {
  CsvDelimiter,
  CsvMapping,
  CsvPreview,
  Preview,
  StatementFile,
} from './importTypes';
import type { Account } from './types';
import {
  Card,
  Choices,
  Field,
  IconBadge,
  SelectField,
  Submit,
  styles,
} from './ui';

const limit = 1024 * 1024;
const delimiterChoices = [
  { value: ';', label: 'Ponto e vírgula' },
  { value: ',', label: 'Vírgula' },
  { value: '\t', label: 'Tabulação' },
] as const;
const columnLabels = {
  date: 'Data',
  description: 'Descrição',
  signed: 'Valor com sinal',
  credit: 'Crédito',
  debit: 'Débito',
  currency: 'Moeda (opcional)',
  externalId: 'ID bancário (opcional)',
} as const;
type Column = keyof typeof columnLabels;

export function ImportUpload({
  api,
  accounts,
  openBatch,
}: {
  api: FinanceApi;
  accounts: Account[];
  openBatch: (id: string) => void;
}) {
  const [accountId, setAccountId] = useState(
    accounts.length === 1 ? accounts[0].id : '',
  );
  const [file, setFile] = useState<StatementFile>();
  const [preview, setPreview] = useState<Preview>();
  const [statement, setStatement] = useState('');
  const [previewVersion, setPreviewVersion] = useState(0);
  const read = async (
    next: StatementFile,
    options?: { delimiter: CsvDelimiter; hasHeader: boolean },
  ) => {
    const result = await api.write<Preview>('/imports/preview', 'POST', {
      ...next,
      ...options,
    });
    setPreview(result);
    setStatement(
      result.format === 'ofx' && result.statements.length === 1
        ? String(result.statements[0].index)
        : '',
    );
    setPreviewVersion((current) => current + 1);
  };
  const submit = async (
    settings: { csv: CsvMapping } | { statement: number },
  ) => {
    if (!accountId || !file)
      throw new Error('Selecione a conta e o arquivo de extrato.');
    const batch = await api.write<{ id: string }>('/imports', 'POST', {
      ...file,
      ...settings,
      accountId,
    });
    openBatch(batch.id);
  };
  return (
    <Card>
      <View style={upload.header}>
        <IconBadge name="document-text-outline" size={44} />
        <Text
          accessibilityRole="header"
          style={[styles.section, { textAlign: 'center' }]}
        >
          {file ? file.filename : 'Selecionar um extrato'}
        </Text>
        <Text style={styles.hint}>
          {file ? file.format.toUpperCase() : 'CSV ou OFX'}
        </Text>
      </View>
      <Text style={styles.hint}>
        Leitura local, sem enviar o arquivo ao banco ou à nuvem. Só os
        lançamentos que você confirmar alteram o saldo.
      </Text>
      {!accounts.length && (
        <Text style={styles.hint}>
          Cadastre uma conta ativa antes de importar.
        </Text>
      )}
      <Submit
        title={file ? 'Escolher outro arquivo' : 'Escolher arquivo'}
        variant={file ? 'secondary' : 'primary'}
        icon="folder-open-outline"
        submit={async () => {
          const result = await getDocumentAsync({
            type: '*/*',
            copyToCacheDirectory: true,
          });
          if (result.canceled) return;
          const asset = result.assets[0];
          const extension = /\.(csv|ofx)$/i.exec(asset.name)?.[1].toLowerCase();
          const picked = new File(asset.uri);
          let next: StatementFile;
          try {
            if (extension !== 'csv' && extension !== 'ofx')
              throw new Error('Escolha um arquivo com extensão .csv ou .ofx.');
            if ((asset.size ?? picked.size) > limit)
              throw new Error('O arquivo precisa ter até 1 MiB.');
            const content = await picked.base64();
            if (!content || content.length > Math.ceil(limit / 3) * 4)
              throw new Error(
                'Escolha um arquivo de até 1 MiB com movimentações.',
              );
            next = { filename: asset.name, format: extension, content };
          } finally {
            if (picked.uri.startsWith(Paths.cache.uri) && picked.exists) {
              try {
                picked.delete();
              } catch {
                /* The cached copy expires independently of the selected file. */
              }
            }
          }
          setFile(next);
          setPreview(undefined);
          await read(next);
        }}
      />
      {file && (
        <SelectField
          label="Conta do app"
          icon="wallet-outline"
          value={accountId}
          options={accounts.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={setAccountId}
          searchable
        />
      )}
      {file && (
        <Text style={styles.hint}>
          Use uma conta cujo saldo inicial não inclua as movimentações a
          importar. Se o mesmo lote já existir, ele será reaberto.
        </Text>
      )}
      {file && !preview && (
        <Submit title="Ler arquivo selecionado" submit={() => read(file)} />
      )}
      {file && preview?.format === 'csv' && (
        <CsvConfiguration
          key={previewVersion}
          preview={preview}
          reread={(options) => read(file, options)}
          submit={(csv) => submit({ csv })}
        />
      )}
      {preview?.format === 'ofx' && (
        <>
          <SelectField
            label="Conta no arquivo OFX"
            value={statement}
            options={preview.statements.map((entry) => ({
              value: String(entry.index),
              label: `${entry.label} · ${entry.currency || 'moeda ausente'} · ${entry.count} itens`,
            }))}
            onChange={setStatement}
          />
          <Submit
            title="Preparar lote para revisão"
            submit={async () => {
              if (!statement)
                throw new Error('Selecione a conta no arquivo OFX.');
              await submit({ statement: Number(statement) });
            }}
          />
        </>
      )}
    </Card>
  );
}

const upload = StyleSheet.create({
  header: { alignItems: 'center', gap: 5, paddingVertical: 4 },
});

function CsvConfiguration({
  preview,
  reread,
  submit,
}: {
  preview: CsvPreview;
  reread: (options: {
    delimiter: CsvDelimiter;
    hasHeader: boolean;
  }) => Promise<void>;
  submit: (configuration: CsvMapping) => Promise<void>;
}) {
  const { suggested, columns, samples } = preview;
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(
    suggested.delimiter ?? ';',
  );
  const [header, setHeader] = useState<'yes' | 'no'>(
    suggested.hasHeader === false ? 'no' : 'yes',
  );
  const [dateFormat, setDateFormat] = useState<CsvMapping['dateFormat']>(
    suggested.dateFormat ?? 'dmy',
  );
  const [decimal, setDecimal] = useState<CsvMapping['decimal']>(
    suggested.decimal ?? 'comma',
  );
  const [mode, setMode] = useState<'signed' | 'separate'>(
    suggested.signed == null && suggested.credit != null
      ? 'separate'
      : 'signed',
  );
  const [issuer, setIssuer] = useState('');
  const [mapping, setMapping] = useState<Partial<Record<Column, string>>>(() =>
    Object.fromEntries(
      (Object.keys(columnLabels) as Column[]).map((column) => [
        column,
        suggested[column] == null ? '' : String(suggested[column] + 1),
      ]),
    ),
  );
  const needsRead =
    delimiter !== suggested.delimiter ||
    (header === 'yes') !== suggested.hasHeader;
  const column = (key: Column, required = true) => {
    const raw = mapping[key]?.trim();
    if (!raw && !required) return undefined;
    const value = Number(raw);
    if (
      !raw ||
      !/^\d+$/.test(raw) ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > columns.length
    ) {
      throw new Error(`Informe uma coluna válida para ${columnLabels[key]}.`);
    }
    return value - 1;
  };
  const renderColumn = (key: Column) => (
    <Field
      key={key}
      placeholder="Ex.: 1"
      label={`Coluna de ${columnLabels[key]}`}
      value={mapping[key] ?? ''}
      onChangeText={(value) =>
        setMapping((current) => ({ ...current, [key]: value }))
      }
      keyboardType="numeric"
      maxLength={3}
    />
  );
  return (
    <>
      <Choices
        label="Separador de colunas"
        value={delimiter}
        options={delimiterChoices}
        onChange={setDelimiter}
      />
      <Choices
        label="Primeira linha é o cabeçalho?"
        value={header}
        options={[
          { value: 'yes', label: 'Sim' },
          { value: 'no', label: 'Não' },
        ]}
        onChange={setHeader}
      />
      {needsRead ? (
        <Submit
          title="Atualizar colunas do CSV"
          submit={() => reread({ delimiter, hasHeader: header === 'yes' })}
        />
      ) : (
        <>
          <Text style={styles.hint}>
            Use os números abaixo para mapear as colunas.
          </Text>
          {columns.map((label, index) => (
            <Text key={index} style={styles.text}>
              {index + 1}. {label}
              {samples[0]?.[index] ? ` · exemplo ${samples[0][index]}` : ''}
            </Text>
          ))}
          <Choices
            label="Formato de datas"
            value={dateFormat}
            onChange={setDateFormat}
            options={[
              { value: 'dmy', label: 'Dia/mês/ano' },
              { value: 'ymd', label: 'Ano/mês/dia' },
              { value: 'mdy', label: 'Mês/dia/ano' },
            ]}
          />
          <Choices
            label="Separador decimal"
            value={decimal}
            onChange={setDecimal}
            options={[
              { value: 'comma', label: 'Vírgula (1.234,56)' },
              { value: 'dot', label: 'Ponto (1,234.56)' },
            ]}
          />
          <Choices
            label="Colunas de valores"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'signed', label: 'Valor com sinal' },
              { value: 'separate', label: 'Crédito e débito' },
            ]}
          />
          {renderColumn('date')}
          {renderColumn('description')}
          {mode === 'signed'
            ? renderColumn('signed')
            : [renderColumn('credit'), renderColumn('debit')]}
          {renderColumn('currency')}
          {renderColumn('externalId')}
          {mapping.externalId && (
            <Field
              label="Emissor do ID (opcional)"
              placeholder="Ex.: Banco do Brasil"
              value={issuer}
              onChangeText={setIssuer}
              maxLength={120}
            />
          )}
          <Text style={styles.hint}>
            Sem coluna de moeda, use um CSV em reais. Para comparar IDs entre
            arquivos, informe o mesmo emissor.
          </Text>
          <Submit
            title="Preparar lote para revisão"
            submit={async () => {
              const date = column('date');
              const description = column('description');
              if (date == null || description == null)
                throw new Error('Informe as colunas de data e descrição.');
              await submit({
                delimiter,
                hasHeader: header === 'yes',
                dateFormat,
                decimal,
                date,
                description,
                signed: mode === 'signed' ? column('signed') : undefined,
                credit: mode === 'separate' ? column('credit') : undefined,
                debit: mode === 'separate' ? column('debit') : undefined,
                currency: column('currency', false),
                externalId: column('externalId', false),
                issuer: issuer.trim() || undefined,
              });
            }}
          />
        </>
      )}
    </>
  );
}
