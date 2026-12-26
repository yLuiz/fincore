# MVP — Contas financeiras

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero cadastrar as contas e carteiras que uso para saber onde está o dinheiro e escolher de onde saiu cada gasto.

## Comportamento

- Cadastrar nome, tipo, saldo inicial e data-base. A instituição é opcional. Os tipos iniciais são conta bancária, carteira digital, dinheiro em espécie e conta de benefício.
- Classificar cada conta como de uso livre ou restrito. Nas contas de uso restrito, registrar uma descrição da restrição, como alimentação. O app usa essa classificação ao consolidar saldos.
- O saldo inicial é o valor da conta no início da data-base, antes das movimentações daquele dia. A data-base deve ser hoje ou uma data anterior. Para registrar uma movimentação mais antiga, a data-base da conta precisa ser igual ou anterior à data da movimentação, com o saldo de abertura correspondente.
- O usuário pode ajustar saldo inicial e data-base enquanto a conta não tem histórico financeiro. Após o primeiro lançamento, divergências são corrigidas no histórico da conta, conforme a [spec de receitas e despesas](04-receitas-e-despesas.md).
- Contas só podem ser arquivadas com saldo zerado. O histórico continua disponível. Para criar, corrigir ou cancelar um lançamento que mude o saldo de uma conta arquivada, é preciso reativá-la primeiro.

## Critérios de aceite

- Cadastrar Banco com R&#36; 1.000 e Caju Alimentação com R&#36; 300 mantém os dois saldos separados. Caju aparece como restrito e a descrição da restrição pode ser consultada.
- Um lançamento na própria data-base usa o saldo inicial como ponto de partida. Um lançamento anterior à data-base é recusado com a data mínima permitida.
- Após registrar uma despesa, o sistema bloqueia mudanças retroativas no saldo inicial e na data-base.
- Uma conta com saldo diferente de zero não pode ser arquivada. Após zerar e arquivar, ela sai das opções de novos lançamentos e continua consultável no extrato.
