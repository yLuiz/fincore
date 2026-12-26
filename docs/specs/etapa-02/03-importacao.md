# Pós-MVP — Importação CSV e OFX

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero carregar um extrato da minha conta para revisar os itens antes de registrá-los no app.

Depende de [contas](../etapa-01/01-contas.md). Os itens recebidos seguem para [conciliação](04-conciliacao.md).

## Comportamento

- Selecionar a conta de destino do extrato. Cada lote corresponde a uma única conta do usuário. Se o arquivo OFX contiver várias contas, identificar qual extrato do arquivo será associado antes de continuar.
- No CSV, identificar ou mapear as colunas de data, valor e descrição, além de identificador externo quando disponível. Aceitar uma coluna de valor com sinal ou colunas separadas para crédito e débito. Reconhecer a configuração de data e separadores numéricos antes de interpretar os valores.
- Normalizar cada item para data efetiva, valor em centavos, direção de entrada ou saída e descrição original. Preservar o identificador bancário quando fornecido e a posição original do item no arquivo.
- Apresentar os itens válidos e indicar os erros por linha ou registro. Itens anteriores à data-base, futuros, em outra moeda ou inválidos ficam indisponíveis para confirmação. Nenhum item altera o saldo durante a leitura.
- A nova leitura do mesmo arquivo para a mesma conta reutiliza o lote e suas decisões anteriores quando o mapeamento e o extrato selecionado forem os mesmos. Um novo mapeamento, quando houver itens já confirmados, exige revisar possíveis correspondências como em qualquer novo lote.

## Critérios de aceite

- Um CSV com saída de R&#36; 80 e entrada de R&#36; 1.500 apresenta as duas direções e os valores corretos. O saldo permanece igual até o usuário resolver os itens.
- Um OFX válido preserva o identificador externo de cada item que o possui. Um arquivo com mais de uma conta permite escolher somente o extrato da conta que será usado no lote.
- Uma linha com data inválida tem erro identificável e os demais itens válidos podem seguir para conciliação.
- Abrir pela segunda vez o mesmo arquivo, para a mesma conta e com a mesma configuração, recupera o lote existente sem recriar os itens.
