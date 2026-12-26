# MVP — Receitas e despesas

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero registrar uma entrada ou saída e indicar qual conta ela afeta, para que os saldos correspondam às movimentações que já ocorreram.

Depende de [contas](01-contas.md), [categorias](02-categorias.md) e [estabelecimentos](03-estabelecimentos.md).

## Comportamento

- Informar tipo, valor positivo em reais, data efetiva, conta ativa e categoria compatível. A data deve estar entre a data-base da conta e hoje, inclusive.
- Em receita, informar opcionalmente a origem do dinheiro, como empregador, cliente ou reembolso. Em despesa, escolher opcionalmente um estabelecimento cadastrado. A forma de pagamento e a observação também são opcionais.
- Receita aumenta e despesa reduz exatamente o saldo da conta escolhida. Um lançamento manual representa algo que já aconteceu. Caso o saldo fique negativo, o app registra o fato e exibe o saldo resultante.
- Mudanças de categoria, estabelecimento, origem, forma de pagamento ou observação preservam o histórico e o saldo. Ao corrigir a conta, o valor, a data ou o tipo, o app reverte o efeito original e aplica o lançamento corrigido na mesma operação. O cancelamento reverte o efeito e preserva o registro.
- Para corrigir um saldo de abertura divergente após o primeiro lançamento, registrar um ajuste identificado separadamente no histórico. O ajuste representa apenas a diferença, usa a data-base da conta, exige motivo e afeta o saldo sem entrar nos totais de receitas e despesas.
- Reenviar a mesma operação após uma falha de comunicação retorna o resultado da primeira tentativa, sem aplicar outra movimentação. Reutilizar a mesma identificação de operação com dados diferentes retorna um conflito.

## Critérios de aceite

- Receber R&#36; 1.500 no Banco com origem Salário aumenta apenas o saldo do Banco. A origem não cria uma conta.
- Registrar R&#36; 80 em Alimentação no supermercado cadastrado usando Caju reduz apenas o saldo do Caju. O registro mostra separadamente que é uma despesa, qual foi a categoria e qual foi o local.
- Alterar a categoria da compra preserva os saldos. Ao corrigir a conta de uma compra de R&#36; 80 do Caju para o Banco, o app devolve R&#36; 80 ao saldo do Caju, desconta R&#36; 80 do Banco e mantém a versão anterior no histórico.
- Cancelar a compra corrigida devolve R&#36; 80 à conta que financiou a versão vigente. Reenviar o cancelamento por falha de rede não devolve o valor novamente.
- Se um pagamento de R&#36; 60 é registrado numa conta com R&#36; 50, o saldo passa a −R&#36; 10. Um ajuste documentado de R&#36; 20 posteriormente eleva o saldo para R&#36; 10 sem aparecer como receita.
