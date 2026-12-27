# Orçamentos por categoria e cofrinhos — MVP local

## Plano
1. Estender o documento local com campos opcionais, mantendo os dados anteriores.
2. Centralizar os cálculos na gravação de movimentos. Expor escolhas no planejamento e no lançamento, e origem no extrato.
3. Testar regras e reversões, validar TypeScript e atualizar o Motorola sem apagar dados.

## Especificação e aceite
- Um orçamento mensal aceita várias categorias de despesa. Cada categoria aponta para no máximo um orçamento no mês. Sem vínculo não há consumo automático. Configuração não reescreve histórico.
- Uma nova despesa, inclusive de notificação ou ocorrência, consome o valor integral conforme categoria e mês efetivo. A divisão manual ou a escolha de não vincular prevalece. Cancelamento desfaz o consumo.
- Uma meta existente é um cofrinho ligado a uma conta. Na despesa avulsa, escolher o cofrinho determina a conta. Debitar o total da conta e o reservado uma única vez, mantendo o livre. Não financiar automaticamente séries com reservas.
- Impedir valor superior à reserva e conta incompatível. Correção ou cancelamento deve compensar o débito anterior na mesma transação, com histórico e identificação no extrato. Não apagar aportes nem retiradas.

## Ciclo de vida dos cofrinhos
- Edição preserva conta e histórico; objetivo é uma referência, não um limite. Aportes podem ultrapassá-lo e o percentual pode superar 100%.
- Excluir somente sem saldo nem movimentações. Arquivar com saldo zero preserva as consultas.
- Encerrar confirma o valor, registra a retirada e arquiva atomicamente, sem gerar receita. Estornos posteriores voltam ao saldo livre, sem reativar a reserva.

## Saldo inicial e ajustes
- Informar o total reservado. Registrar a diferença no histórico sem classificar como receita, despesa ou aporte mensal.
- Se o valor já integra a conta, mover apenas a diferença entre saldo livre e reserva, validando disponibilidade. Se estava fora da conta, ajustar o saldo total e o reservado juntos, sem mudar o livre.
- Não aceitar valor negativo nem ajustar a partir de saldo desatualizado. Manter o ajuste no patrimônio após encerrar o cofrinho.
