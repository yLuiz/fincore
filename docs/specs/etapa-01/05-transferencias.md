# MVP — Transferências entre contas

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero registrar o dinheiro que movi entre minhas contas, mantendo corretos os dois saldos e os totais de receitas e despesas.

Depende de [contas](01-contas.md) e usa as regras de correção e repetição de [receitas e despesas](04-receitas-e-despesas.md).

## Comportamento

- Informar origem, destino, valor positivo em reais e data efetiva. Forma de pagamento e observação são opcionais. As contas devem ser diferentes, ativas, pertencer ao mesmo usuário e, nesta etapa, ser de uso livre. A data deve estar dentro do período válido das duas contas.
- Registrar a transferência como uma operação com saída da origem e entrada no destino. Os dois efeitos são confirmados juntos.
- O extrato identifica ambas as contas e informa a direção quando filtrado por uma conta. A transferência fica fora dos totais de receitas e despesas.
- Tarifas cobradas pela instituição podem ser registradas como uma despesa própria.
- Corrigir ou cancelar uma transferência reverte os efeitos das duas contas juntos e preserva o histórico. Repetir a mesma solicitação não muda os saldos de novo.

## Critérios de aceite

- Transferir R&#36; 200 do Banco A para o Banco B reduz o primeiro saldo e aumenta o segundo em R&#36; 200. O total livre consolidado e os totais de receitas e despesas do período permanecem iguais.
- A operação inteira é recusada se origem e destino forem iguais, se uma conta não estiver disponível para movimentação ou se alguma conta for de uso restrito.
- Uma falha ao salvar a entrada no destino também impede a saída da origem.
- Cancelar uma transferência restaura os dois saldos. O extrato conserva o registro da transferência como cancelada.
