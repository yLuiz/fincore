# MVP — Categorias

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero classificar receitas e despesas para entender de onde vêm minhas entradas e para onde vão meus gastos.

## Comportamento

- Criar, renomear, arquivar e reativar categorias de receita ou despesa. O nome deve ser único por tipo entre as categorias ativas, ignorando maiúsculas e espaços nas extremidades.
- Toda receita ou despesa usa uma categoria ativa do tipo correspondente no momento do lançamento. Transferências seguem suas próprias regras.
- A categoria é independente da conta, da forma de pagamento e do estabelecimento. Compras no mesmo local podem ter categorias diferentes.
- Categorias arquivadas continuam vinculadas ao histórico e disponíveis nos filtros. Mudar o nome de uma categoria atualiza seu rótulo, preservando a associação dos lançamentos.

## Critérios de aceite

- Duas compras no mesmo supermercado podem ser registradas em Alimentação e Higiene, respectivamente.
- Selecionar uma categoria de despesa em uma receita retorna um erro e preserva o saldo.
- Arquivar Alimentação mantém visíveis as compras anteriores e impede novas classificações nessa categoria até a reativação.
