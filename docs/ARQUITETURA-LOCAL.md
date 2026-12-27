# Arquitetura offline — FinCore 0.1.0

## Fluxo de uma operação

1. [App.tsx](../mobile/App.tsx) inicia o Expo/React Native, carrega fontes e coordena acesso, rotas, painel e recarga dos cadastros.
2. [Access.tsx](../mobile/src/Access.tsx) lê o SecureStore. Sem perfil, oferece criação; com perfil e sem sessão válida, solicita senha; com sessão correspondente, abre o painel.
3. As telas usam o contrato FinanceApi de [api.ts](../mobile/src/api.ts). O aplicativo injeta o adaptador de [local.ts](../mobile/src/local.ts) com expo-sqlite/kv-store. Caminhos como /movements identificam operações locais, não requisições HTTP.
4. A escrita entra em uma fila por instância. Cada operação relê o documento, aplica as regras, recalcula o resumo e grava o documento inteiro. A interface confirma após a gravação. Leituras aguardam a fila. Uma falha é devolvida ao formulário sem bloquear a próxima operação.

## O que fica no aparelho

| Armazenamento e chave | Conteúdo e ciclo de vida |
| --- | --- |
| SecureStore: fincore.access.v1 | Nome de exibição opcional, e-mail normalizado e senha no armazenamento protegido do sistema. A senha é comparada localmente. Não há conta remota. |
| SecureStore: fincore.session.v1 | E-mail da sessão ativa. Sair remove apenas esta chave. Não há expiração automática. |
| SQLite: fincore.local | Documento JSON de versão 1. Não há criptografia adicional do banco. O login não substitui o bloqueio do aparelho. |

O [modelo de dados](../mobile/src/types.ts) usa identificadores em texto. O contador seq gera novos IDs. O documento contém:

- **accounts, categories, places:** cadastros e estado de arquivamento. A conta registra valor inicial, data-base e restrição de uso.
- **movements:** lançamento vigente, atribuições a orçamentos e histórico de versões com data e cópia dos dados. Corrigir substitui a versão vigente; cancelar exclui seu efeito dos totais, sem apagar o histórico.
- **imports:** lotes, linhas interpretadas, identificadores bancários e decisões. O [leitor](../mobile/src/statementParser.ts) processa o arquivo no aparelho. A [conciliação](../mobile/src/localImports.ts) usa conta, data, valor e direção. Criar um lançamento e registrar a decisão compartilham a mesma gravação. O arquivo original não integra o documento.
- **series:** regras, exceções e ocorrências resolvidas. A ordem padrão de cada sub-aba é uma preferência SQLite separada do documento financeiro.
- **budgets:** mês, limite e categorias automáticas opcionais. Consumo é a soma das atribuições de lançamentos não cancelados.
- **goals, entries:** metas por conta e registros de aporte positivo ou retirada negativa agrupados pelo ID da meta.

Valores monetários persistidos usam centavos em texto; os cálculos usam BigInt. Datas financeiras são locais no formato AAAA-MM-DD e meses usam AAAA-MM. O histórico registra o instante em ISO.

**Saldo disponível = total das contas − saldos restritos − reservas.** Transferências debitam e creditam contas distintas e não contam como receita ou despesa. Reservar saldo existente não altera o total. Ajustar uma reserva externa altera o total e o reservado pela mesma diferença, sem gerar receita. Pagar com um cofrinho reduz ambos, preservando o saldo livre. Uma despesa posterior pode deixar o disponível negativo sem apagar a reserva.

## Evolução dos dados

A versão do documento é independente da versão do APK. Somente a ausência da chave cria um estado vazio. JSON ilegível, versão desconhecida ou estrutura básica incompatível interrompem a leitura; não há reparo automático. A validação estrutural não verifica cada campo interno.

Em uma futura mudança de formato, implementar a conversão da versão anterior antes de rejeitá-la. Validar IDs, vínculos, saldos, históricos e reservas em uma cópia, testar falhas e só substituir o original após validação. Hoje não há migrador, exportação nem restauração implementados.

## Notificações financeiras no Android

**Decisão de 26/12/2026 — aguardando validação.** Os controles em **Mais → Automação** são independentes. Autorizar o serviço no Android não seleciona aplicativos nem ativa opções. O usuário escolhe as fontes, por exemplo, Carteira do Google e Nubank. As preferências podem ser salvas antes da seleção de aplicativos. Sem fontes não há leitura. Remover uma fonte impede novas leituras dela, sem apagar o histórico nem redefinir as preferências.

| Controle | Quando atua | Efeito |
| --- | --- | --- |
| Capturar compras e PIX | Na chegada de um aviso ao serviço Android conectado, inclusive sem a interface aberta | Filtra as fontes permitidas e enfileira sugestões reconhecidas. Uma parada forçada pode interromper a entrega. |
| Sincronizar notificações ao abrir o app | Uma vez ao iniciar a sessão autenticada em primeiro plano e a cada retorno do segundo plano | Desligado por padrão, inclusive para instalações antigas. Consulta avisos ainda ativos das fontes permitidas, mesmo com a captura contínua pausada. |
| Sincronizar agora | Somente ao tocar no botão | Recuperação manual, independente das duas opções anteriores. |
| Automático para regras salvas | Ao processar a fila de captura contínua, após cinco minutos | Exige adesão separada, regra correspondente e alta confiança. Não efetiva avisos recuperados por sincronização. |

### Fluxo e limites

- [Automação](../mobile/src/Automation.tsx) acompanha o ciclo de vida a partir da sessão, acima das abas. Alternar telas, abrir modais e atualizar a fila não dispara nova varredura. A [regra de entrada](../mobile/src/alertRules.ts) exige opção ligada, permissão e pelo menos uma fonte. A preferência local `syncOnOpen` não depende das regras financeiras.
- O [serviço Android](../mobile/notifications/FinancialAlerts.kt) confere novamente a preferência antes da consulta automática. Se o serviço estiver desconectado, solicita reconexão; a entrada admite até duas novas tentativas, espaçadas em 1,5 s. O resultado na tela indica origem, horário, quantidade examinada, novos avisos, conhecidos e eventual falta de espaço.
- A consulta usa apenas notificações ativas. Não recupera avisos dispensados ou substituídos e não consulta extratos bancários. O [interpretador](../mobile/notifications/PaymentParser.kt) pode não reconhecer formatos diferentes, textos ocultos ou mensagens com vários valores.
- Captura e sincronização compartilham a fila local de até 300 sugestões. Pacote, ID e instante de publicação identificam um aviso. A fila e os IDs já tratados impedem reimportar o mesmo aviso. Avisos distintos da carteira e do banco com mesmo tipo e valor em até cinco minutos são candidatos à conciliação, não descartes automáticos.
- Revisar ou descartar em **Mais → Automação → Para revisar**. A [camada local](../mobile/src/local.ts) registra os IDs tratados junto com a movimentação antes da remoção da fila. Uma sincronização, por si só, não altera o saldo.
- O [plugin Expo](../mobile/withAlerts.js) registra o serviço e copia os fontes Kotlin no prebuild. Alterações nativas exigem regenerar o projeto Android e compilar novo APK. O porte para iOS continua em [avaliação separada](IDEIAS.md#captura-de-transações-por-notificações).
