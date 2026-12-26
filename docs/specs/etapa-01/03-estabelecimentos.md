# MVP — Estabelecimentos

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero selecionar locais que uso com frequência para registrar compras e consultar meus gastos por estabelecimento.

## Comportamento

- Cadastrar um estabelecimento com nome e, se necessário, um identificador de filial ou outro detalhe para diferenciar locais homônimos.
- Pesquisar estabelecimentos pelo nome e selecionar um cadastro existente ao lançar uma despesa. O local é opcional quando o usuário desconhece o estabelecimento ou quando a despesa não tem um local associado.
- O mesmo estabelecimento pode ser usado em despesas de contas, formas de pagamento e categorias diferentes.
- Renomear, arquivar e reativar estabelecimentos. A alteração de nome preserva as referências, e locais arquivados continuam visíveis em lançamentos e filtros do histórico.

## Critérios de aceite

- Depois de cadastrar um supermercado, o usuário consegue selecioná-lo em duas compras. O filtro pelo estabelecimento retorna as duas.
- O mesmo supermercado aceita uma compra em Alimentação paga com Caju e outra em Higiene paga pelo Banco.
- Depois de arquivar o estabelecimento, ele deixa de aparecer nas opções de novos gastos, e as compras anteriores continuam no histórico.
