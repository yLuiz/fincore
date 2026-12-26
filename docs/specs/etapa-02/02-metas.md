# Pós-MVP — Metas e reservas

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero separar parte do dinheiro para um objetivo e saber quanto ainda está disponível para outras despesas.

Depende de [contas](../etapa-01/01-contas.md) e [consulta de saldos](../etapa-01/06-saldos.md).

## Comportamento

- Criar meta com nome, valor-alvo positivo, conta de uso livre e prazo opcional. A meta começa sem valor reservado.
- Registrar aportes e retiradas manuais com valor positivo. Um aporte separa parte do saldo livre da conta vinculada. A retirada devolve valor reservado ao saldo livre nessa mesma conta, até o total reservado na meta.
- O saldo livre disponível por conta é o saldo financeiro menos o total reservado nela. O consolidado livre soma esses valores. Novos aportes só são registrados até o saldo livre positivo da conta. A validação e o aporte são atômicos para que duas operações concorrentes não usem o mesmo dinheiro.
- Uma movimentação real registrada depois da reserva pode deixar o saldo livre negativo. Nesse caso, o app informa a insuficiência, preserva a reserva em seu histórico e permite ao usuário liberar parte do valor reservado.
- Exibir valor reservado, faltante até o objetivo e progresso. Atingir o alvo não encerra a meta automaticamente, e o valor faltante tem mínimo de zero.
- Reservas não alteram o saldo financeiro da conta nem os totais de receitas e despesas. Enquanto houver valor reservado, a conta não pode ser arquivada ou alterada para uso restrito.

## Critérios de aceite

- Reservar R&#36; 300 de uma conta livre com R&#36; 1.000 para uma meta de R&#36; 1.200 preserva o saldo da conta, deixa R&#36; 700 livres e mostra 25% de progresso e R&#36; 900 faltantes.
- Retirar R&#36; 100 da meta devolve R&#36; 100 ao saldo livre e deixa R&#36; 200 reservados. Tentar retirar acima do valor reservado retorna erro.
- Se R&#36; 300 já estiverem reservados e uma despesa real de R&#36; 800 for registrada nessa conta de R&#36; 1.000, o saldo financeiro passa para R&#36; 200, e o saldo livre da conta indica insuficiência de R&#36; 100.
- Com R&#36; 700 livres, dois aportes concorrentes de R&#36; 500 não podem ambos ser confirmados. Reenviar um aporte confirmado retorna o resultado anterior.
