# MVP — Extrato e resumo do período

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero encontrar minhas movimentações e somar entradas e saídas em um período para conferir como usei meu dinheiro.

Depende de [receitas e despesas](04-receitas-e-despesas.md) e [transferências](05-transferencias.md).

## Comportamento

- Consultar movimentações em um intervalo inclusivo de datas efetivas, da mais recente para a mais antiga. Usar um critério estável quando duas movimentações tiverem a mesma data.
- Combinar filtros por conta, tipo, categoria e estabelecimento. Os filtros incluem categorias e estabelecimentos arquivados usados no histórico. Filtrar por conta encontra transferências em que a conta foi origem ou destino.
- Cada item apresenta data, tipo, valor e conta. Categoria, estabelecimento, origem da receita, forma de pagamento e observação aparecem quando registrados. Transferências identificam as duas contas.
- O resumo apresenta receitas, despesas e o resultado de caixa do período para o conjunto filtrado. Transferências, ajustes de abertura e operações canceladas ficam fora desses totais.
- A consulta normal usa os dados vigentes. O detalhe da movimentação apresenta as versões e os cancelamentos registrados. Uma opção de consulta ao histórico permite recuperar movimentações canceladas.

## Critérios de aceite

- Filtrar o mês por conta Caju e pelo supermercado retorna apenas os lançamentos que atendem aos dois filtros. O total corresponde ao conjunto encontrado.
- Filtrar pela conta que recebeu uma transferência mostra a entrada como transferência. A mesma operação não aumenta o total de receitas.
- Com R&#36; 1.500 de receitas, R&#36; 400 de despesas e R&#36; 200 transferidos entre contas próprias, o resultado do período é R&#36; 1.100.
- Depois de cancelar uma despesa, o valor sai do resumo e o usuário ainda consegue consultar o cancelamento no histórico.
