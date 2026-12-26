import {
  decodeStatement,
  ofxStatements,
  parseCsv,
  parseOfx,
  previewCsv,
} from './statement-parser';

describe('Leitura de extratos', () => {
  it('preserva descrições entre aspas, identifica a posição e lê centavos exatos', () => {
    const csv =
      'Data;Valor;Descrição\n29/02/2024;-1.234,56;"Loja; filial\nCompra ""especial"""\n31/02/2024;50,00;Data inválida';
    expect(previewCsv(csv).suggested).toMatchObject({
      delimiter: ';',
      decimal: 'comma',
      dateFormat: 'dmy',
    });
    expect(
      parseCsv(csv, {
        delimiter: ';',
        hasHeader: true,
        dateFormat: 'dmy',
        decimal: 'comma',
        date: 0,
        signed: 1,
        description: 2,
      }),
    ).toMatchObject([
      {
        position: 3,
        effectiveDate: '2024-02-29',
        amountCents: '123456',
        direction: 'debit',
        description: 'Loja; filial\nCompra "especial"',
        issue: null,
      },
      { position: 4, issue: 'Data inválida.' },
    ]);
  });

  it('lê arquivos UTF-16 e Windows-1252 sem alterar os acentos', () => {
    const utf16 = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from('Descrição', 'utf16le'),
    ]);
    const latin = Buffer.from('Descrição', 'latin1');
    expect(decodeStatement(utf16.toString('base64')).text).toBe('Descrição');
    expect(decodeStatement(latin.toString('base64')).text).toBe('Descrição');
    expect(() => decodeStatement('??')).toThrow();
  });

  it('lê OFX XML e ignora tags presentes em comentários', () => {
    const text = `<?xml version="1.0"?><OFX><!-- <STMTRS> -->
      <STMTRS><CURDEF>BRL</CURDEF><BANKACCTFROM><BANKID>01</BANKID><ACCTID>1234</ACCTID></BANKACCTFROM>
      <BANKTRANLIST><STMTTRN><DTPOSTED>20261205130201.000[-3:BRT]</DTPOSTED>
        <TRNAMT>4.30</TRNAMT><FITID>0001</FITID><NAME>Pão &amp; Café</NAME>
      </STMTTRN></BANKTRANLIST></STMTRS></OFX>`;
    const [statement] = ofxStatements(text);
    expect(statement.label).toBe('Conta 1 · final 1234');
    expect(parseOfx(statement)).toMatchObject([
      {
        effectiveDate: '2026-12-05',
        amountCents: '430',
        direction: 'credit',
        description: 'Pão & Café',
        externalId: '0001',
        issue: null,
      },
    ]);
    expect(() => ofxStatements('<OFX><STMTRS></OFX>')).toThrow();
  });
});
