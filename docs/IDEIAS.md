# Ideias para o FinCore

## Captura de transações por notificações

**Android — prioridade atual, aguardando validação no aparelho.** Começar por Google Pay (Carteira do Google), Nubank, Inter, PicPay, Mercado Pago e Itaú. A lista orienta os testes, não limita os bancos aceitos.

Proposta a validar: após consentimento, processar localmente apenas origens escolhidas. Separar identificação do aplicativo, extração genérica de dados e vínculo com conta/cartão. Usar regras específicas só para ambiguidades ou formatos não reconhecidos. Não persistir notificações alheias, códigos de acesso ou texto bruto desnecessário. Revisão por padrão. Associação opcional por pacote, tipo, meio de pagamento, final identificado e estabelecimento. O modo automático é opt-in e processa sugestões elegíveis ao usar o aplicativo, não em tempo real.

**iOS — pendente para o porte.** Avaliar Apple Pay/Carteira, Atalhos, permissões, disponibilidade regional e alternativas de importação. Não presumir que o mecanismo de leitura de notificações do Android exista no iOS.

## Assistente financeiro

**Status:** em avaliação. Não faz parte do MVP 0.1.0 e não há compromisso de implementação.

**Hipótese:** registrar uma despesa por mensagem pode ser mais rápido do que preencher o formulário, sem aumentar os erros. O mesmo assistente poderia atender no app e no WhatsApp.

### Exemplo de uso

1. Usuário: “Gastei 85,90 no supermercado hoje pelo Pix do Nubank.”
2. O assistente prepara uma despesa de R$ 85,90, mostra a data, a conta, o pagamento e sugere Alimentação. Se houver duas contas possíveis, pergunta qual usar.
3. O usuário escolhe **Confirmar**, **Editar** ou **Cancelar**. Só a confirmação grava o lançamento. Trata-se de registro financeiro, não de executar um Pix.
4. O bot informa o resultado. Se o celular estiver offline, o lançamento confirmado no servidor aparece no app após a sincronização.

### O que avaliar

- **Primeiro experimento:** comparar o formulário atual com um protótipo de conversa dentro do app, usando dados fictícios. Medir tempo, correções e lançamentos duplicados antes de investir no canal externo.
- **Integração:** avaliar a API oficial do WhatsApp, um webhook no backend e ferramentas MCP restritas aos serviços do FinCore. Comparar MCP com chamadas diretas aos mesmos serviços. A IA não deve acessar o banco diretamente.
- **Funcionamento offline:** preservar o uso local do SQLite. Para escritas externas, definir sincronização, tratamento de conflitos e identificação única das operações. O MVP atual não recebe mensagens externas.
- **Segurança:** verificar o vínculo do número com o perfil, permitir revogação, validar permissões e regras financeiras no servidor, exigir confirmação de cada escrita e impedir duplicações em reenvios. Definir quais dados podem sair do aparelho, retenção, auditoria e custos por interação.
- **Possíveis expansões:** consultas ao extrato e aos orçamentos, receitas, transferências entre contas, aportes em metas, áudios e leitura de comprovantes.
