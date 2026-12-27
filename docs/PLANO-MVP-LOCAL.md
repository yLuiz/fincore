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

## Entrega técnica — aguardando validação

O [checklist de aceite](VALIDACAO-0.1.0.md) separa o resultado dos testes da validação pelo usuário.

- **Extratos:** [importação local CSV/OFX](../mobile/README.md#importar-extrato), mapeamento, revisão por item, conciliação e detecção de duplicidades. A prévia não cria lançamentos.
- **Planejamento:** [orçamentos por categoria e cofrinhos](specs/orcamentos-cofrinhos.md), [recorrências por tipo e valor](specs/recorrencias-ordenacao.md) e resumo mensal. O resumo soma despesas e apenas a parte dos limites ainda não coberta, além dos aportes. O resultado inclui benefícios restritos e não inclui o saldo anterior.
- **Perfil e lançamentos:** nome de exibição, alteração de e-mail com senha, saudação com até dois nomes, digitação em centavos e correção dos atalhos de lançamento.

## Próximos passos propostos, em ordem de prioridade

- [ ] Completar os testes no aparelho, incluindo o [roteiro em modo avião](specs/mvp-local.md) e a conferência de dados financeiros após atualização.
- [ ] Validar o uso cotidiano: registrar dificuldades ao lançar, corrigir e localizar despesas.
- [ ] Planejar backup e restauração, proteção adicional do banco e recuperação de acesso. Testar restauração antes de usar dados insubstituíveis.
- [ ] Validar CSV e OFX de bancos diferentes, arquivos sobrepostos e lançamentos já registrados por notificações. Conferir saldos antes e depois de vincular itens. A primeira versão não cria transferências pelo importador.
- [ ] Exportar extrato: definir formatos, período e contas. Conferir acentos, datas, centavos, transferências e cancelamentos. Exportar um relatório não substitui o backup restaurável.
- [ ] Importar PDF: distinguir documentos com texto de digitalizações, sinalizar linhas ambíguas e apresentar prévia antes da conciliação. Não registrar automaticamente valores incertos.
- [ ] No porte para iOS, avaliar [Apple Pay, Carteira e alternativas de captura](IDEIAS.md#captura-de-transações-por-notificações).
- [ ] Medir leitura e gravação com históricos maiores antes de decidir pela normalização das tabelas.

Sem datas ou números de versão definidos para essas propostas. Backend, sincronização e web não são pré-requisitos para validar o MVP.

## Ideias em avaliação — sem versão definida

- [ ] Avaliar um **assistente financeiro por IA no app e no WhatsApp**, com ferramentas MCP para consultar saldos e registrar movimentações por conversa. [Ver proposta, riscos e critérios de avaliação](IDEIAS.md#assistente-financeiro).
