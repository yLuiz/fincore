# Pós-MVP — Conciliação e duplicidades

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero conferir cada item importado para vincular gastos já registrados ou incluir novos lançamentos sem contar o mesmo gasto duas vezes.

Depende de [importação](03-importacao.md), [receitas e despesas](../etapa-01/04-receitas-e-despesas.md) e [transferências](../etapa-01/05-transferencias.md).

## Comportamento

- Para cada item válido, oferecer as ações de vincular a uma movimentação existente, criar uma receita ou despesa, ou descartar o item com motivo registrado. Um item também pode permanecer pendente para revisão posterior.
- Usar conta, direção, valor e data para sugerir correspondências. A descrição ajuda na revisão. Coincidência por esses campos, mesmo quando há um único candidato, precisa de confirmação do usuário.
- Um identificador bancário confiável, dentro da mesma conta e da mesma origem emissora, reconhece itens já registrados. Se o identificador se repetir com dados financeiros incompatíveis, sinalizar divergência para revisão.
- Vincular um item preserva a movimentação original e o saldo da conta. Em uma transferência, o item corresponde à saída da conta de origem ou à entrada na conta de destino. Se houver extratos das duas contas, cada lado da transferência pode ser conciliado separadamente.
- A criação de nova movimentação usa o valor, a data, a direção e a conta do item. O usuário informa a categoria e pode completar os demais dados do lançamento. Um item que corresponda a uma transferência pode ficar pendente enquanto o usuário registra a transferência e depois vincula o item.
- Confirmar o resultado do item e, quando aplicável, gravar a nova movimentação na mesma operação. Repetições e confirmações concorrentes do mesmo item recuperam o resultado já confirmado em vez de criar outro lançamento.
- Preservar o histórico de decisões. Se uma movimentação vinculada for cancelada ou corrigida de forma incompatível com os dados importados, o item volta à revisão. Atualizar a movimentação e o estado da conciliação juntos. Uma reclassificação que preserve conta, direção, valor e data mantém o vínculo.

## Critérios de aceite

- Vincular um débito importado de R&#36; 80 à despesa manual correspondente mantém o saldo. O item passa a aparecer como conciliado.
- Importar o mesmo débito em extratos de períodos sobrepostos, com um identificador bancário confiável, reconhece a correspondência e não gera nova despesa.
- Duas compras legítimas de mesmo valor, data e descrição podem coexistir se o usuário confirmar que são distintas. Uma coincidência sem identificador confiável não elimina automaticamente nenhuma das compras.
- Importar a saída e a entrada de uma transferência já registrada permite vincular os dois itens sem criar receita ou despesa.
- Se duas confirmações do mesmo item ocorrem em paralelo, só uma movimentação é criada. Se o lançamento vinculado for cancelado, o saldo é atualizado e o item volta à revisão.
