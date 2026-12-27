# Histórico do FinCore

## 0.1.0 — 25 e 26/12/2026

Todas as alterações abaixo pertencem à mesma versão de teste Android.

- Mais → Importar extrato: prévia local de CSV e OFX, lotes persistentes e revisão individual com conciliação, criação categorizada, duplicidade e descarte.

- Mais → Minha conta: personalize a saudação e as iniciais pelo nome de exibição. Para mudar o e-mail de acesso local, confirme a senha atual.

- Planejar → Resumo mensal: receitas, despesas, orçamentos, aportes e resultado do mês, sem repetir valores já atribuídos a orçamentos. Inclui benefícios restritos e não soma saldo anterior. A estimativa de aporte divide o restante de cada meta com prazo pelos meses disponíveis, começando no mês seguinte ao cadastro (ou à primeira consulta para metas antigas), no máximo no mês do vencimento. Não movimenta dinheiro.

- Planejar → Recorrências: crie uma receita ou despesa diretamente na sub-aba. A frequência começa mensal e a confirmação é manual por padrão nesses atalhos.

- Recorrências: total dos itens exibidos por aba, com indicação do valor fora da projeção. Escolha a ordem por valor e use **Definir como padrão** para gravá-la apenas na aba atual.

- Planejar → Recorrências: sub-abas Receitas e Despesas, com data e saldo projetado compartilhados.

- Corrigido o alinhamento inicial dos atalhos de lançamento após a medição das páginas no Android.

- Valores em reais: digite somente os números, começando pelos centavos. A vírgula e os pontos são automáticos; apagar desloca o valor no sentido inverso.

### Orçamentos e cofrinhos

- Cofrinhos → ⋮ → Ajustar saldo reservado: informe o total já guardado e se a diferença já integra a conta. Ajustes aparecem no histórico sem virar receita ou aporte mensal. O objetivo não limita aportes.

- Atalhos nos cofrinhos: Aportar, Retirar e Histórico. Arquivados permitem apenas consultar o histórico.

- Em **Planejar → Cofrinhos → ⋮**, edite nome, objetivo e prazo. Exclua apenas cofrinhos vazios sem histórico. Arquive os vazios ou encerre os que têm saldo para liberá-lo na conta. Consulte o histórico em **Ver arquivados**.

- Em **Planejar → Orçamentos**, escolha o mês, edite o orçamento e marque as categorias automáticas. Despesas novas e notificações lançadas usam esse limite. Para dividir ou não vincular, escolha a opção manual no lançamento. A configuração vale para o mês escolhido.
- **Planejar → Cofrinhos** reúne as metas existentes, aportes, retiradas e despesas. Em **Lançar → Despesa → Pagar com**, selecione um cofrinho para usar a reserva. A conta é selecionada automaticamente. O saldo total diminui, mas o saldo livre não. Disponível para despesas avulsas.
- [Plano e regras de cálculo](docs/specs/orcamentos-cofrinhos.md).

### Primeira entrega local
- Acesso criado no próprio aparelho, sem servidor. Cadastros, saldos, extrato, transferências, ajustes, correções e cancelamentos com histórico.
- Orçamentos mensais, atribuição de despesas, metas, aportes e retiradas. Persistência local em SQLite.
- Painel com saudação, saldo disponível, totais do mês, resultado líquido e opção de ocultar valores.
- A primeira entrega não incluía importação; a revisão posterior adicionou CSV e OFX em Mais.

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
