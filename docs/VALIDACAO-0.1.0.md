# Validação da 0.1.0 — 26/12/2026

Os itens marcados foram observados durante o desenvolvimento. Os testes de interface foram manuais ou conduzidos por ADB, não fazem parte do comando npm test.

## Evidências

- [x] TypeScript sem erros e cinco testes aprovados, repetidos na revisão documental.
- [x] [Testes de lógica local](../mobile/tests/local.test.mjs): saldos, extrato, reservas, orçamento e cancelamento após reabrir o adaptador; falha de gravação e saldo restrito; documento ilegível; aportes concorrentes e despesa após reserva; correção e rejeição de versão antiga. O armazenamento é simulado, não o SQLite físico.
- [x] Android: compilação do APK de teste e instalação sobre a versão existente no Motorola Edge 70 Fusion.
- [x] Motorola: criação do acesso, login após encerrar o processo e identificação da marca na tela de acesso.
- [x] Emulador Android: teclado aberto no acesso e no saldo inicial; botão de salvar alcançável por rolagem. Observação da despesa inteiramente visível acima do rodapé após o ajuste.
- [x] Emulador: ao digitar 150 sobre 0,00, o campo passou a 150. Após mudar e recuperar o foco, acrescentar 2 resultou em 1502.
- [x] Emulador: após login e reinstalação com preservação de dados, abriu o painel. Após Sair e encerramento do processo, voltou ao login.

## Regressão pendente no aparelho físico

Usar dados de teste e registrar a versão, o dispositivo e o resultado ao repetir.

- [ ] Executar o [roteiro em modo avião](specs/mvp-local.md) e conferir os valores após encerrar e reabrir o processo.
- [ ] Atualizar por USB com sessão ativa. Comparar saldos, histórico e metas antes/depois. Reiniciar o Android e verificar a sessão. Sair, reabrir e confirmar que exige senha.
- [ ] Verificar o olho da senha nos dois sentidos, sem alteração do texto; rejeitar senha incorreta.
- [ ] Repetir o teste de teclado em cadastros, seletores, planejamento e correções. Conferir que tocar e sair sem digitar preserva valores e que é possível corrigir parte do texto.
- [ ] Conferir ícone normal e temático, abertura, login e cabeçalho. Verificar leitura com fonte ampliada.
- [ ] Arquivar e reativar cadastros; conferir filtros e referências históricas. Tentar transferir para a mesma conta e exceder a soma permitida de atribuições.

## Decisões de 26/12/2026 — Aguardando validação

Cada caixa registra o aceite do usuário, não o resultado da compilação.

- [ ] Importação local: testar CSV e OFX, conferir conta, colunas e prévia sem débito. Verificar linhas inválidas, vinculação, descarte, criação com orçamento, retomada e duplicidade ao repetir o arquivo.

- [ ] Início: exibir no máximo os dois primeiros nomes na saudação, preservando o nome completo em Minha conta.

- [ ] Mais → Minha conta: verificar saudação e iniciais após salvar e reabrir, rejeição de nome vazio e exigência de senha apenas na troca de e-mail. Conferir sessão e dados locais preservados.

- [ ] Cofrinhos: ajustar o total já reservado dentro e fora do saldo da conta, conferir saldo livre, histórico e projeção. Aportar acima do objetivo e reduzir a meta sem retirar dinheiro.

- [ ] Resumo mensal: alternar meses e conferir receitas, recorrências, gastos avulsos, limites sem duplicação, aportes estimados, comprometimento e resultado. Verificar que consultar previsões não efetua aportes nem antecipa lançamentos.

- [ ] Nova recorrência: conferir atalhos nas duas sub-abas, inclusive vazias, frequência mensal editável, confirmação manual e retorno à aba correta ao salvar ou voltar.

- [ ] Recorrências: conferir total por aba e valor fora da projeção. Testar ordem decrescente inicial, inversão temporária e persistência independente ao definir o padrão e reabrir.

- [ ] Recorrências: alternar Receitas e Despesas, conferir listas por tipo, estado vazio, data e saldo projetado comuns e acesso às ações de cada ocorrência.

- [ ] Abrir Despesa, Receita e Transferir pelo Início. Conferir aba, cor do valor, campos e botão de salvar ao abrir e ao deslizar.

- [ ] Cofrinhos: verificar os atalhos Aportar e Retirar lado a lado e Histórico abaixo, com ícones e abertura direta. Arquivados devem mostrar somente Histórico.

- [ ] Máscara bancária: digitar 1000010 e conferir 10.000,10, apagar até limpar e testar edição, colagem e saldo negativo nos campos em reais.

- [ ] Menu ⋮ dos cofrinhos: testar edição de nome, objetivo e prazo, exclusão sem movimentações, arquivamento com histórico e encerramento com liberação do saldo. Conferir que arquivados não aparecem para novas despesas.

- [ ] Orçamentos: vincular categorias por mês, conferir consumo de despesa e notificação, divisão manual, ausência de vínculo e bloqueio de duplicidade.
- [ ] Cofrinhos: pagar despesa avulsa, conferir conta, saldo livre, extrato e histórico; testar saldo insuficiente, correção e estorno.

- [ ] Planejar: conferir os dois limites mensais de janeiro a dezembro de 2027 no lugar das respectivas recorrências, o consumo por vinculação de despesas e a meta anual sem aporte inicial. Verificar preservação do saldo e histórico.
- [ ] Planejar → Recorrências: conferir as previsões das 12 abas mensais de 2027, sem duplicar a aba geral, valores zerados ou poupança como despesa. Validar contas, início e fim de cada série, último dia do mês quando indicado e dia 1º quando não houver data. Confirmar que nenhuma previsão altera o saldo ou o extrato antes da confirmação manual.

- [ ] Navegação principal: deslizar entre Início, Extrato, Planejar e Mais mostrando a próxima tela. Lançar continua uma ação.
- [ ] Toque: opacidade suave, sem retângulo temporário; manter arredondado o indicador da aba ativa.
- [ ] Campos: exemplos, máscaras em reais e datas em calendário personalizado em português.
- [ ] Teclado: o painel ativo se ajusta, o fundo permanece parado e o campo em edição continua acessível.
- [ ] Painéis: abrir de baixo para cima, sem fade; descer ao selecionar uma opção, fechar pelo X, pelo fundo ou pelo botão Voltar.
- [ ] Arraste vertical: expandir pela alça, recolher e fechar para baixo. Rolar listas compridas sem fechar no meio da rolagem.
- [ ] Cadastros: deslizar nos dois sentidos entre Contas, Categorias e Estabelecimentos, com prévia durante o gesto. Conferir troca por toque, rolagem vertical independente e abertura do editor da seção correta.
- [ ] Lançamentos: ao tocar ou deslizar, conferir a aba ativa e o campo de valor (fundo, R$ e números) em rosa avermelhado suave para Despesa, verde para Receita e azul-bebê para Transferência. Verificar a leitura com o campo vazio e preenchido.
- [ ] Novo lançamento: deslizar horizontalmente entre Despesa, Receita e Transferência com prévia e rascunhos independentes. Também aceitar toque. Correções respeitam os tipos permitidos.
- [ ] Repetição: despesas e receitas semanais, quinzenais (15 dias), mensais ou anuais, com quantidade, data final ou até cancelar. Confirmar manualmente ou efetivar no vencimento ao usar o app.
- [ ] Parcelas: dividir o total em meses, distribuir centavos restantes nas primeiras parcelas e exibir a numeração no extrato.
- [ ] Planejar → Recorrências: separar saldo atual da projeção; editar valor/observação ou cancelar uma ocorrência, esta e próximas ou todas as pendentes sem alterar o histórico.
- [ ] Título livre opcional, independente da observação: categoria em destaque, título um pouco menor e conta abaixo no início e no extrato. Preservar o título nas parcelas e no histórico.
- [ ] Pagamento por crédito: escolher Crédito e conferir o registro no extrato. Nesta versão a despesa efetivada ainda abate o saldo.

**Proposta sem aceite de escopo:** cadastro de cartões, limite, fechamento, faturas e débito bancário apenas no pagamento da fatura. Não confundir com a opção Crédito.

### Notificações Android — aguardando validação

Ver [decisão de plataformas e proposta técnica](IDEIAS.md#captura-de-transações-por-notificações). Acesso opcional em Mais → Automação. O iOS permanece como escopo futuro.

- [ ] Android: testar Google Pay/Carteira, Nubank, Inter, PicPay, Mercado Pago, Itaú e um banco sem regra específica. Permitir somente fontes escolhidas e apresentar casos ambíguos para revisão.
- [ ] Uma compra avisada por carteira e banco deve gerar uma sugestão de conciliação. Duas compras legítimas de mesmo valor não devem ser descartadas. Recusas, ofertas e códigos de autenticação não geram gastos.
- [ ] Validar revisão de conta, categoria, forma, título e valor. Descartar não altera o saldo. Lembrar associação é opcional e pode ser desfeito.
- [ ] Modo automático desligado por padrão: validar somente novos avisos elegíveis após cinco minutos, sem duplicidade aparente e com correspondência de regra salva. Conferir que pausar impede novas capturas.
- [ ] Conferir conexão, número de fontes e estado da captura em Mais → Automação. Com fontes selecionadas, sincronizar os avisos ativos mesmo com a captura pausada. Repetir sem duplicar pendentes, confirmados ou descartados. Avisos recuperados exigem revisão. Não há recuperação de notificações removidas.
- [ ] Interruptores em Automação e na revisão: tocar no texto ou no trilho. Conferir botão branco à esquerda com traço quando desligado e à direita com marca de seleção quando ligado. Salvar preferências mesmo sem fontes, sem processar notificações até selecionar aplicativos.
- [ ] Em instalação nova ou atualizada, confirmar que “Sincronizar notificações ao abrir o app” começa desligado. Verificar que a escolha persiste e não muda a captura contínua nem o lançamento automático.
- [ ] Com acesso e fontes selecionadas, pausar a captura, deixar um aviso reconhecível na bandeja, ativar a sincronização na entrada e voltar do segundo plano. Conferir o relatório “Ao abrir”, a sugestão para revisão e o saldo inalterado.
- [ ] Reabrir o app e sincronizar manualmente sem duplicar a sugestão. Alternar abas não deve mudar o horário do relatório. Desligar a opção e verificar que somente a varredura manual continua disponível com a captura pausada.
- [ ] Testar uma notificação real com a interface fechada e captura habilitada. Conferir a fila ao reabrir. Distinguir esse teste de uma parada forçada pelo sistema.
- [ ] iOS, no porte: verificar caminhos para Apple Pay/Carteira e registrar limitações e alternativas.

### Evidências técnicas — não equivalem ao aceite

26/12/2026, 17:11:52 — atualização no Motorola sem desinstalar. TypeScript, 12 testes e build Android passaram. Conferidos na tela de despesa os fundos da aba (#FBEAE9) e do valor (#FCF0EF).

26/12/2026, 16:17:21 (relógio do aparelho): atualização no Motorola Edge 70 Fusion via instalação no lugar, com data da primeira instalação preservada. TypeScript, nove testes locais e build Android passaram. No aparelho, o painel Pagamento expandiu pelo cabeçalho, recolheu e fechou em dois arrastes para baixo. O deslize lateral mudou de Despesa para Receita e depois Transferência. Nenhum lançamento de teste foi salvo no celular. Título e observação distintos foram conferidos em parcelas na base de teste.

26/12/2026, 16:44:38 — atualização Android no Motorola com data de primeira instalação preservada. Build, TypeScript e 10 testes locais passaram. O teste Kotlin reproduziu os formatos da captura (Carteira e Nubank), exemplos simulados de PIX e avisos a ignorar. Verificados o registro do serviço, a tela Mais → Automação e a busca de aplicativos. A autorização não foi concedida pelo agente. Recepção real, variações de cada banco e confirmação do usuário seguem pendentes.

26/12/2026, 16:49:40 — atualização Android no lugar, abertura confirmada. TypeScript, build Android e dez testes passaram. O Motorola mostrou permissão concedida, serviço conectado, zero fontes e captura pausada. Não foram habilitadas fontes em nome do usuário; sincronização com avisos reais aguarda configuração e validação.

26/12/2026, 16:54:09 — atualização no lugar e abertura confirmadas pelo Android. Build, TypeScript e 12 testes passaram, incluindo preferência ausente/desligada, permissão, fontes e retorno do segundo plano. O Motorola estava em repouso na conferência visual. Não foi ativada a preferência pelo agente; o teste com avisos reais aguarda aceite.

26/12/2026, 16:56:55 — atualização no Motorola, abertura confirmada e primeira instalação preservada. TypeScript, 12 testes e build Android passaram. A sincronização apareceu ligada após reabrir o painel; o trilho verde e o botão à direita foram conferidos no aparelho. A lista de fontes estava vazia e a captura contínua pausada. Aceite pendente.

26/12/2026, 17:06:58 — navegação de Cadastros e cores de Lançamentos. TypeScript, 12 testes locais e build Android passaram. Atualização no lugar e abertura confirmadas no Motorola. Validação visual pendente: havia um painel aberto durante a verificação.
