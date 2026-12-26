# FinCore — Plano funcional do app

> Este é o plano do produto conectado. Para consultar o que já foi entregue no Android, veja o [checklist da 0.1.0](PLANO-MVP-LOCAL.md). O MVP funciona sem servidor e já inclui orçamentos e metas, mas não importação ou conciliação.

O app deve permitir registrar o dinheiro que entrou ou saiu, identificar de qual conta saiu cada gasto e consultar quanto sobrou. As regras serão validadas no app mobile e na API que o atende. O trabalho de UI/UX e a evolução do frontend web ficam para depois.

O plano usa a visão do [NEW-PROPOSE.md](NEW-PROPOSE.md) e as regras do [REQUIREMENTS.md](REQUIREMENTS.md). A Etapa 1 é a primeira versão utilizável para acompanhar as próprias finanças. A Etapa 2 fica para depois de validar esse uso na prática.

## Etapa 1 — MVP de movimentações e saldos

| Ordem | Funcionalidade | Resultado esperado |
| --- | --- | --- |
| 0 | [Autenticação e autorização](specs/etapa-01/00-acesso.md) | Entrar com o usuário provisionado e acessar somente os próprios dados. |
| 1 | [Contas financeiras](specs/etapa-01/01-contas.md) | Cadastrar contas e carteiras como Banco, Caju Alimentação e Voucher, com seus saldos iniciais. |
| 2 | [Categorias](specs/etapa-01/02-categorias.md) | Classificar receitas e despesas com categorias reutilizáveis. |
| 3 | [Estabelecimentos](specs/etapa-01/03-estabelecimentos.md) | Cadastrar e reutilizar os locais em que os gastos ocorrem. |
| 4 | [Receitas e despesas](specs/etapa-01/04-receitas-e-despesas.md) | Registrar cada entrada ou saída na conta escolhida e corrigir lançamentos com histórico. |
| 5 | [Transferências](specs/etapa-01/05-transferencias.md) | Registrar movimentações entre contas próprias e atualizar os dois saldos juntos. |
| 6 | [Consulta de saldos](specs/etapa-01/06-saldos.md) | Conferir o saldo de cada conta, o total livre e o total de uso restrito. |
| 7 | [Extrato e resumo do período](specs/etapa-01/07-extrato.md) | Conferir as movimentações e os totais por período, conta, tipo, categoria e estabelecimento. |

**Condição de entrega do MVP.** O usuário consegue realizar este fluxo no app.

1. Cadastrar a conta bancária e as contas de benefício e informar os saldos iniciais.
2. Registrar o salário no banco. Em seguida, lançar uma despesa de R&#36; 80 no Caju com uma categoria e um estabelecimento cadastrado.
3. Conferir que os R&#36; 80 saíram do Caju, que o saldo livre do banco continua separado e que a despesa aparece com seus dados no extrato.
4. Corrigir o valor da despesa e conferir se o saldo e o extrato refletem a correção.
5. Cadastrar uma segunda conta de uso livre e registrar uma transferência entre as duas. Conferir que o valor saiu da origem e entrou no destino e que os totais de receitas e despesas ficaram iguais.

## Etapa 2 — Planejamento e extratos bancários pós-MVP

| Ordem | Funcionalidade | Resultado esperado |
| --- | --- | --- |
| 1 | [Orçamentos mensais](specs/etapa-02/01-orcamentos.md) | Definir limites e acompanhar quanto foi consumido, quanto sobra e quanto excedeu o limite. |
| 2 | [Metas e reservas](specs/etapa-02/02-metas.md) | Reservar parte do saldo livre e acompanhar o progresso de cada objetivo. |
| 3 | [Importação CSV/OFX](specs/etapa-02/03-importacao.md) | Ler um extrato da conta escolhida e preparar seus itens para conferência. |
| 4 | [Conciliação e duplicidades](specs/etapa-02/04-conciliacao.md) | Vincular itens a lançamentos existentes ou registrar novos lançamentos após revisão. |

**Condição de entrega da Etapa 2.** Uma despesa reduz o orçamento atribuído, uma reserva reduz o saldo livre sem reduzir o saldo da conta e a reimportação de um extrato deixa os saldos corretos. Importação e conciliação formam um fluxo único de entrega.

## Regras comuns

- **Conta** guarda dinheiro ou benefício. **Origem da receita** indica de onde veio o dinheiro, como salário de um empregador. **Tipo de transação** indica receita, despesa ou transferência. **Forma de pagamento** indica como a operação ocorreu, como PIX, débito, boleto, dinheiro ou voucher.
- **Categoria** descreve a natureza do gasto. **Estabelecimento** identifica onde ocorreu. **Orçamento** acompanha um limite de consumo. **Meta** reserva parte do dinheiro já existente.
- Os valores das duas etapas são em reais, com precisão de centavos. As consultas usam a data efetiva da movimentação, ou seja, o dia em que ela ocorreu no calendário local do usuário. Competência, lançamentos futuros e recorrência automática ficam para uma etapa posterior.
- Só o titular dos dados deve consultar ou alterar suas contas, cadastros e movimentações. A API deve aplicar esse controle inclusive ao receber IDs de recursos em lançamentos, filtros e importações.
- Correções e cancelamentos financeiros preservam o histórico. Repetir uma solicitação após falha de rede deve recuperar o resultado da operação original. Operações que afetam dois saldos ou alteram um lançamento e seu vínculo de conciliação precisam ser concluídas por inteiro.

## Decisões de escopo

- A primeira entrega prioriza o lançamento manual e o saldo por conta. Despesas usam uma conta e uma categoria por lançamento. O mesmo estabelecimento pode ser selecionado em quantos lançamentos forem necessários. Cadastre Caju e Voucher separadamente quando forem saldos independentes.
- Orçamentos começam com períodos mensais. Metas começam com reservas manuais vinculadas a uma conta livre. A importação cobre arquivos CSV e OFX em reais e inclui revisão antes de afetar o saldo.
- Faturas, parcelamentos, divisão de uma compra entre várias categorias ou contas, períodos de orçamento adicionais, projeções, investimentos, gestão PJ e integração bancária automática ficam no backlog.
- O app mobile do MVP será desenvolvido em React Native.
- Estornos, histórico e precisão são requisitos funcionais. A implementação do livro-razão e a adoção de partidas dobradas serão decididas na etapa técnica.

