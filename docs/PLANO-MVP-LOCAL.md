# FinCore 0.1.0 — Entrega e próximos passos

As caixas marcadas indicam trabalho realizado no MVP local. Não significam que todas as regras do produto conectado foram validadas. Veja o [registro de testes](VALIDACAO-0.1.0.md).

## Implementação concluída

- [x] Substituir o acesso remoto pelo cadastro e login locais, com senha inicialmente oculta, botão de visibilidade, sessão persistente e saída explícita.
- [x] Persistir dados em SQLite, serializar gravações e recalcular saldos em centavos.
- [x] Criar, editar, arquivar e reativar contas, categorias e estabelecimentos.
- [x] Separar saldo livre, restrito e reservado; ocultar valores no painel.
- [x] Registrar receitas, despesas, transferências e ajustes de abertura.
- [x] Consultar extrato por período, conta, tipo, categoria e local; consultar cancelados, corrigir e acompanhar histórico.
- [x] Criar orçamentos mensais, ajustar limites e distribuir despesas entre orçamentos.
- [x] Criar metas por conta e acompanhar aportes, retiradas e progresso.
- [x] Adaptar telas e modais ao teclado e selecionar valores pré-preenchidos para substituição.
- [x] Criar o tour HTML e aplicar a marca ao aplicativo Android.
- [x] Validar TypeScript, executar cinco testes automatizados, gerar o APK e atualizar o Motorola Edge 70 Fusion por USB.

## Próximos passos propostos, em ordem de prioridade

- [ ] Completar os testes no aparelho, incluindo o [roteiro em modo avião](specs/mvp-local.md) e a conferência de dados financeiros após atualização.
- [ ] Validar o uso cotidiano: registrar dificuldades ao lançar, corrigir e localizar despesas.
- [ ] Planejar backup e restauração, proteção adicional do banco e recuperação de acesso. Testar restauração antes de usar dados insubstituíveis.
- [ ] Implementar [importação CSV/OFX](specs/etapa-02/03-importacao.md) e [conciliação](specs/etapa-02/04-conciliacao.md) locais com prevenção de duplicidades.
- [ ] Medir leitura e gravação com históricos maiores antes de decidir pela normalização das tabelas.

Sem datas ou números de versão definidos para essas propostas. Backend, sincronização e web não são pré-requisitos para validar o MVP.

## Ideias em avaliação — sem versão definida

- [ ] Avaliar um **assistente financeiro por IA no app e no WhatsApp**, com ferramentas MCP para consultar saldos e registrar movimentações por conversa. [Ver proposta, riscos e critérios de avaliação](IDEIAS.md#assistente-financeiro).
