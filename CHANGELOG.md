# Histórico do FinCore

## 0.1.0 — 25 e 26/12/2026

Todas as alterações abaixo pertencem à mesma versão de teste Android.

### Primeira entrega local
- Acesso criado no próprio aparelho, sem servidor. Cadastros, saldos, extrato, transferências, ajustes, correções e cancelamentos com histórico.
- Orçamentos mensais, atribuição de despesas, metas, aportes e retiradas. Persistência local em SQLite.
- Painel com saudação, saldo disponível, totais do mês, resultado líquido e opção de ocultar valores.
- Importação e conciliação ficaram fora da navegação local.

### Ajustes após uso no aparelho
- Olho para mostrar ou ocultar a senha sem apagar a digitação.
- Redimensionamento e rolagem de formulários com teclado aberto, inclusive em modais e observações multilinha.
- Nova marca no login, cabeçalho, abertura e ícone adaptativo do Android.
- Seleção do conteúdo pré-preenchido antes da primeira edição. Voltar ao campo editado permite corrigir apenas uma parte.
- Sessão persistente até **Mais → Sair**. A primeira atualização de uma versão sem sessão salva exige um último login. Atualizações seguintes reutilizam a sessão ativa.

Consulte as [evidências e pendências](docs/VALIDACAO-0.1.0.md).

### Automação Android — aguardando validação
- Captura opcional por aplicativo, revisão, conciliação e regras locais. A sincronização na entrada é uma segunda camada opcional, desligada por padrão. A consulta manual continua disponível como alternativa.
- [Decisões, implementação e limites](docs/ARQUITETURA-LOCAL.md#notificações-financeiras-no-android) · [Critérios de aceite](docs/VALIDACAO-0.1.0.md).
