# MVP — Consulta de saldos

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero saber quanto sobrou em cada conta e quanto posso usar livremente, considerando que parte dos recursos pode estar em contas de benefício.

Depende de [contas](01-contas.md), [receitas e despesas](04-receitas-e-despesas.md) e [transferências](05-transferencias.md).

## Comportamento

- O saldo atual de uma conta é o saldo inicial mais os efeitos financeiros vigentes das movimentações registradas. Cada efeito é aplicado uma vez, inclusive ajustes, correções e estornos.
- Mostrar o saldo individual das contas ativas, o total livre e o total de uso restrito. O total livre soma as contas livres. O total restrito soma as contas restritas. Se os dois totais forem somados, o indicador deve ser identificado como total em contas.
- Valores negativos entram nos totais com seu sinal. A conta com saldo negativo fica identificada na consulta.
- Saldo atual e resultado do período têm significados distintos. O saldo inclui o valor de abertura e os efeitos das transferências e dos ajustes. O resultado do período é a diferença entre receitas e despesas ocorridas no intervalo.
- Depois do MVP, a [spec de metas](../etapa-02/02-metas.md) acrescenta o desconto de valores reservados no saldo livre disponível.

## Critérios de aceite

- Com R&#36; 1.000 no Banco, R&#36; 300 no Caju e R&#36; 100 em Voucher, a consulta mostra R&#36; 1.000 livres e R&#36; 400 restritos.
- Depois de gastar R&#36; 80 no Caju, essa conta mostra R&#36; 220 e o total restrito passa para R&#36; 320. O total livre permanece em R&#36; 1.000.
- Com uma conta livre em R&#36; 1.000 e outra em −R&#36; 50, o consolidado livre é R&#36; 950.
- Corrigir ou cancelar um gasto atualiza a consulta uma única vez. As contas afetadas por uma transferência refletem a mesma operação confirmada.
