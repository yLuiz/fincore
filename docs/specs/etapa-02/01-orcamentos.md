# Pós-MVP — Orçamentos mensais

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero definir quanto posso gastar por mês em grupos como Alimentação familiar e Gastos diversos, e comparar os limites com as despesas registradas.

Depende de [receitas e despesas](../etapa-01/04-receitas-e-despesas.md) e [extrato](../etapa-01/07-extrato.md).

## Comportamento

- Criar um orçamento com nome, mês de referência e limite positivo em reais. Ajustar o limite mantém a relação com as despesas já atribuídas.
- Atribuir manualmente toda a despesa ou parte dela a um ou mais orçamentos do mês em que ela ocorreu. A soma das atribuições não pode exceder o valor da despesa. O restante pode ficar sem orçamento.
- A atribuição orçamentária é independente da categoria e do estabelecimento. A mesma despesa pode manter uma só categoria e repartir seu valor entre orçamentos. A divisão não cria novas despesas nem movimenta saldo bancário.
- Calcular consumo pela soma das atribuições vigentes. Exibir valor restante quando o consumo estiver abaixo do limite e valor excedente quando estiver acima. Registrar gastos reais mesmo se o orçamento estourar.
- Cancelar uma despesa remove seu consumo. Uma correção que diminua o valor abaixo do total atribuído ou mude o mês exige revisar as atribuições junto com a correção. Alterações que preservem a validade das atribuições mantêm o vínculo.

## Critérios de aceite

- Com um limite mensal de 500 reais e despesas atribuídas de 220 reais, o orçamento mostra 220 reais consumidos e 280 reais restantes.
- Em uma compra de 300 reais, atribuir 220 reais a Alimentação familiar e 80 reais a Gastos diversos. O extrato mostra a compra de 300 reais, e cada orçamento mostra a parcela que recebeu.
- Se o usuário tentar atribuir 310 reais de uma compra de 300 reais, o app informa o erro e mantém as atribuições anteriores. Quando as despesas ultrapassam o limite mensal, o orçamento mostra o valor excedente.
- Cancelar a compra retira seu valor de ambos os orçamentos e do total de despesas. Alterar apenas a categoria da compra mantém suas atribuições.
