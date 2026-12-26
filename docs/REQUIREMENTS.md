# Especificação de Requisitos — Sistema de Gestão Financeira Pessoal

## 1. Visão geral

Desenvolver um sistema web de gestão financeira pessoal, com foco em controle financeiro, análise de despesas, planejamento orçamentário, investimentos, patrimônio e projeções financeiras.

O sistema deverá centralizar as informações financeiras do usuário, permitindo registrar, importar, categorizar, consultar e analisar movimentações de diferentes instituições financeiras e fontes de renda.

A solução deverá priorizar precisão dos cálculos, rastreabilidade das movimentações, facilidade de lançamento e visualização de indicadores financeiros.

**Objetivo principal:** fornecer uma visão consolidada da situação financeira atual, histórica e projetada do usuário, permitindo decisões fundamentadas em dados.

## 2. Gestão de contas financeiras

### RF001 — Cadastro de contas

Permitir cadastrar e gerenciar diferentes contas financeiras:

- Contas correntes e poupanças.
- Contas de pagamento.
- Carteiras digitais.
- Dinheiro em espécie.
- Contas de investimento.
- Contas de pessoa física e pessoa jurídica.

Cada conta deverá possuir identificação, instituição, tipo, saldo inicial, moeda e situação (ativa/inativa).

### RF002 — Consolidação de saldos

Apresentar saldos individuais e consolidados, distinguindo:

- Saldo disponível.
- Saldo contábil.
- Saldo projetado.
- Saldo reservado para metas.
- Saldo consolidado de contas PF.
- Saldo consolidado de contas PJ.

Transferências entre contas próprias não deverão ser contabilizadas como receitas ou despesas.

## 3. Gestão de receitas

### RF003 — Registro de receitas

Permitir cadastrar receitas provenientes de diferentes fontes:

- Salários de diferentes empregadores.
- Pró-labore.
- Distribuição de lucros da PJ.
- Prestação de serviços e freelances.
- Rendimentos de investimentos.
- Recebimento de empréstimos concedidos.
- Reembolsos.
- Outras receitas extraordinárias.

Cada receita deverá conter valor, origem, data de competência, data de recebimento, conta de destino, categoria, recorrência e observações.

### RF004 — Receitas brutas e líquidas

Distinguir receitas brutas, descontos, tributos e receitas efetivamente recebidas.

O sistema não deverá descontar novamente impostos já considerados em um valor líquido informado.

### RF005 — Receitas recorrentes

Permitir configurar recebimentos recorrentes mensais ou com outras periodicidades, utilizados na projeção do fluxo de caixa.

## 4. Gestão de despesas

### RF006 — Registro de despesas

Permitir cadastrar despesas com:

- Descrição.
- Valor.
- Data da compra.
- Data de pagamento.
- Data de competência.
- Conta ou cartão utilizado.
- Categoria e subcategoria.
- Estabelecimento ou favorecido.
- Forma de pagamento.
- Situação: prevista, pendente, paga ou cancelada.
- Observações e comprovantes.

### RF007 — Classificação de despesas

Distinguir despesas:

- Fixas: aluguel, financiamento, internet, assinaturas e mensalidades.
- Variáveis: alimentação, transporte, lazer, delivery e compras.
- Extraordinárias: manutenção, emergências e despesas pontuais.
- Transferências patrimoniais: aportes, resgates e movimentações entre contas próprias.

Uma despesa poderá possuir classificações complementares, como essencial/não essencial e recorrente/eventual.

### RF008 — Categorias e subcategorias

Permitir categorias personalizadas e hierárquicas.

Categorias iniciais sugeridas:

1. Alimentação
   - Supermercado
   - Açougue
   - Hortifruti
   - Restaurantes
   - Delivery
   - Água e bebidas
2. Moradia
   - Construção e reforma
   - Energia
   - Internet
   - Manutenção
3. Transporte
   - Financiamento de veículo
   - Combustível
   - Manutenção
   - Lavagem
4. Saúde
   - Farmácia
   - Consultas
   - Academia
5. Educação
   - Cursos
   - Livros
   - Idiomas
6. Assinaturas
   - Streaming
   - Inteligência artificial
   - Serviços digitais
7. Lazer
   - Passeios
   - Eventos
   - Confraternizações
8. Impostos e taxas
9. Compras pessoais
10. Presentes e despesas familiares

O usuário deverá poder criar, editar, mesclar, arquivar e reorganizar categorias.

### RF009 — Divisão de lançamentos

Permitir que uma única transação seja distribuída entre várias categorias.

Exemplo: uma compra de R$ 389,80 no supermercado poderá conter R$ 320,00 em alimentação e R$ 69,80 em produtos de limpeza.

A soma das divisões deverá corresponder exatamente ao valor original.

### RF010 — Reclassificação e filtros

Permitir excluir ou incluir categorias específicas em relatórios sem alterar os lançamentos originais.

Exemplo: calcular gastos com alimentação desconsiderando delivery, bebidas e despesas de churrasco.

## 5. Gestão de cartões de crédito

### RF011 — Cadastro de cartões

Permitir cadastrar cartões com instituição, limite, dia de fechamento, vencimento e conta responsável pelo pagamento.

### RF012 — Controle de faturas

O sistema deverá:

- Organizar compras por fatura.
- Apresentar faturas abertas, fechadas, pagas e vencidas.
- Controlar limites utilizados e disponíveis.
- Permitir pagamentos integrais ou parciais.
- Registrar juros, multas e encargos.
- Projetar o comprometimento das próximas faturas.

### RF013 — Compras parceladas

Permitir compras parceladas com distribuição automática nas faturas futuras.

Exemplo: compra de R$ 600,00 em 3 parcelas de R$ 200,00.

Deverá ser possível visualizar o valor original, número de parcelas, parcelas pagas, parcelas pendentes e saldo restante.

**Regra fundamental:** a compra não poderá ser contabilizada novamente como despesa quando a fatura for paga. O pagamento da fatura representa liquidação de uma obrigação financeira.

## 6. Importação e conciliação financeira

### RF014 — Importação de extratos

Permitir importar extratos bancários nos formatos CSV e OFX, com possibilidade futura de integração via Open Finance.

### RF015 — Prevenção de duplicidade

Implementar mecanismo de idempotência para evitar lançamentos duplicados quando extratos importados possuírem períodos sobrepostos.

Considerar identificadores bancários, conta, valor, data, descrição normalizada e outros atributos de conciliação.

### RF016 — Conciliação

Permitir relacionar lançamentos importados com registros manuais existentes, identificando correspondências e divergências.

### RF017 — Categorização assistida

Permitir configurar regras automáticas de categorização com base em estabelecimento, descrição, tipo de movimentação e histórico.

Exemplo: movimentações identificadas como "Açougue Estrela" poderão ser sugeridas para Alimentação > Açougue.

As sugestões deverão ser revisáveis e não deverão sobrescrever classificações manuais sem autorização.

## 7. Planejamento orçamentário

### RF018 — Orçamento mensal

Permitir definir limites de gastos por categoria e subcategoria.

Exemplo:

- Alimentação: R$ 1.500.
- Transporte: R$ 1.200.
- Lazer: R$ 500.
- Assinaturas: R$ 900.

### RF019 — Previsto versus realizado

Comparar valores orçados com valores efetivamente gastos, apresentando diferenças absolutas e percentuais.

### RF020 — Indicadores orçamentários

Exibir:

- Orçamento total.
- Valor realizado.
- Valor restante.
- Percentual utilizado.
- Categorias acima do orçamento.
- Evolução mensal das despesas.
- Taxa de poupança.

## 8. Metas financeiras

### RF021 — Cadastro de metas

Permitir criar metas financeiras com:

- Nome e descrição.
- Valor-alvo.
- Valor acumulado.
- Data desejada.
- Prioridade.
- Conta vinculada.
- Aporte mensal planejado.

Exemplos:

- Construção ou reforma da casa.
- Reserva de emergência.
- Aquisição de bens.
- Viagens.
- Acumulação de patrimônio.

### RF022 — Acompanhamento de metas

Calcular automaticamente:

- Percentual concluído.
- Valor restante.
- Aporte necessário por mês.
- Previsão de conclusão.
- Diferença entre planejamento e execução.

### RF023 — Simulações

Permitir simular alterações nos aportes e avaliar como elas modificam a data prevista de conclusão.

Exemplo: comparar aportes mensais de R$ 3.000, R$ 5.000 e R$ 7.000 para uma meta de R$ 50.000.

Aportes em metas deverão ser tratados como alocação patrimonial, não como despesas de consumo. Gastos efetivos da obra deverão ser registrados separadamente.

## 9. Investimentos e patrimônio

### RF024 — Carteira de investimentos

Permitir registrar investimentos como:

- CDB e aplicações vinculadas ao CDI.
- Tesouro Direto.
- Ações.
- Fundos imobiliários.
- Fundos de investimento.
- Criptomoedas.
- Outros ativos.

### RF025 — Movimentações de investimentos

Registrar aportes, resgates, compras, vendas, rendimentos, dividendos, amortizações, taxas e impostos.

Distinguir rendimento recebido de ganho ou perda na venda de ativos.

### RF026 — Simulador de investimentos

Permitir projeções de acumulação patrimonial considerando:

- Capital inicial.
- Aportes recorrentes.
- Taxa de rendimento estimada.
- Prazo.
- Inflação estimada.
- Tributação aplicável.
- Juros compostos.

Permitir cenários conservador, base e otimista, com parâmetros editáveis.

### RF027 — Evolução patrimonial

Apresentar patrimônio financeiro e patrimônio líquido, considerando ativos e passivos.

Separar dinheiro disponível, investimentos, bens, dívidas e obrigações.

Não confundir valorização de patrimônio com receita recebida.

## 10. Planejamento de fluxo de caixa

### RF028 — Projeção financeira

Projetar entradas, saídas e saldos para os próximos 3, 6, 12 e 24 meses.

Considerar receitas recorrentes, despesas fixas, faturas futuras, parcelamentos, metas e movimentações previstas.

### RF029 — Simulação de cenários

Permitir simular:

- Redução de gastos por categoria.
- Aumento ou perda de receitas.
- Novas despesas recorrentes.
- Compras parceladas.
- Alteração de aportes.
- Gastos extraordinários.
- Mudanças no custo tributário.

As simulações não deverão modificar dados reais até que o usuário confirme sua aplicação.

### RF030 — Capacidade de economia

Calcular o valor potencialmente disponível para poupança e investimento após despesas e obrigações previstas.

Diferenciar saldo de caixa, resultado financeiro do período e capacidade de poupança.

## 11. Gestão financeira PJ

### RF031 — Controle de faturamento

Permitir registrar faturamento por cliente, contrato, nota fiscal e competência.

### RF032 — Controle tributário

Permitir acompanhar:

- DAS.
- DARF.
- INSS.
- IRRF, quando aplicável.
- Honorários contábeis.
- Pró-labore.
- Distribuição de lucros.
- Outras obrigações tributárias.

Os cálculos tributários deverão utilizar parâmetros configuráveis e regras versionadas por período, sem assumir alíquotas fixas universais.

### RF033 — Separação PF/PJ

Manter separação entre patrimônio e movimentações de pessoa física e jurídica.

Transferências PJ → PF deverão possuir natureza identificável, como pró-labore, distribuição de lucros ou reembolso.

Evitar contabilizar a mesma receita duas vezes na visão financeira consolidada.

### RF034 — Resultado financeiro PJ

Apresentar faturamento, despesas operacionais, tributos, pró-labore, resultado e valores disponíveis para distribuição, distinguindo fluxo de caixa de lucro contábil e respeitando as regras aplicáveis.

## 12. Empréstimos e obrigações

### RF035 — Contas a receber e pagar

Registrar empréstimos concedidos ou recebidos, dívidas pessoais e outros compromissos.

Cada obrigação deverá possuir valor original, saldo devedor, credor/devedor, vencimentos e histórico de pagamentos.

### RF036 — Controle de amortizações

Permitir pagamentos parciais, quitação e acompanhamento de atrasos.

Empréstimos recebidos e devoluções de principal não deverão ser classificados automaticamente como receitas ou despesas operacionais.

## 13. Dashboard financeiro

### RF037 — Indicadores principais

A página inicial deverá apresentar:

- Receitas totais.
- Receitas líquidas.
- Despesas fixas.
- Despesas variáveis.
- Despesas totais.
- Saldo do período.
- Saldo disponível.
- Total investido.
- Patrimônio líquido.
- Taxa de poupança.
- Faturas em aberto.
- Obrigações futuras.

### RF038 — Visualizações gráficas

Implementar gráficos para:

- Distribuição de despesas por categoria.
- Evolução de receitas e despesas.
- Comparação mensal dos últimos 12 meses.
- Fluxo de caixa projetado.
- Evolução patrimonial.
- Progresso de metas.
- Previsto versus realizado.
- Tendências de gastos recorrentes.

### RF039 — Filtros e comparações

Permitir filtros por período, categoria, subcategoria, conta, cartão, estabelecimento, forma de pagamento e situação.

Permitir comparações entre meses, trimestres e anos.

## 14. Relatórios financeiros

### RF040 — Relatórios detalhados

Disponibilizar relatórios de:

- Receitas e despesas.
- Gastos por estabelecimento.
- Gastos por categoria.
- Gastos fixos e variáveis.
- Cartões e parcelamentos.
- Patrimônio e investimentos.
- Evolução de metas.
- Fluxo de caixa.
- Resultado financeiro PJ.

### RF041 — Exportação

Permitir exportar relatórios em CSV, XLSX e PDF.

### RF042 — Análises personalizadas

Permitir consultas como:

- Quanto gastei com alimentação sem delivery?
- Quanto gastei no cartão Nubank?
- Quais foram os cinco estabelecimentos com maiores despesas?
- Quanto economizei em comparação ao mês anterior?
- Qual percentual da minha renda foi destinado a investimentos?
- Quanto do meu orçamento já está comprometido?

## 15. Regras de negócio fundamentais

**RN001 — Precisão monetária:** utilizar representação decimal exata ou valores inteiros em centavos. Não utilizar ponto flutuante binário para cálculos financeiros.

**RN002 — Integridade:** toda transação deverá possuir identificação única e histórico de alterações.

**RN003 — Idempotência:** importações repetidas não deverão criar lançamentos duplicados.

**RN004 — Transferências:** movimentações entre contas próprias não deverão aumentar receitas ou despesas consolidadas.

**RN005 — Cartões:** compras e pagamentos de faturas deverão ser tratados separadamente, evitando dupla contabilização.

**RN006 — Competência e caixa:** permitir relatórios por data de competência e por data de efetiva liquidação, com critérios explícitos.

**RN007 — Parcelamentos:** manter vínculo entre compra original, parcelas e respectivas faturas.

**RN008 — Investimentos:** distinguir aportes, resgates, rendimentos e valorização patrimonial.

**RN009 — Metas:** transferir dinheiro para uma reserva não deverá representar despesa de consumo.

**RN010 — Tributos:** valores líquidos informados não deverão sofrer descontos tributários duplicados.

**RN011 — Consolidação PF/PJ:** eliminar dupla contagem em transferências internas consolidadas, preservando a natureza contábil de cada operação.

**RN012 — Auditoria:** alterações, exclusões e conciliações deverão possuir rastreabilidade.

**RN013 — Exclusão lógica:** preferir arquivamento, cancelamento ou estorno para registros financeiros já consolidados.

**RN014 — Classificação:** uma transação poderá possuir múltiplas categorias, desde que a soma dos valores classificados corresponda ao valor total.

**RN015 — Projeções:** distinguir valores reais, previstos, estimados e simulados.

## 16. Requisitos não funcionais

### RNF001 — Segurança

Implementar autenticação, autorização, proteção de dados sensíveis e controle de acesso aos recursos financeiros.

### RNF002 — Integridade transacional

Operações que alterem múltiplos saldos, obrigações ou lançamentos deverão preservar consistência transacional.

### RNF003 — Desempenho

Consultas, dashboards e relatórios deverão possuir desempenho adequado mesmo com vários anos de histórico financeiro.

### RNF004 — Responsividade

A aplicação deverá funcionar adequadamente em desktop, tablet e dispositivos móveis.

### RNF005 — Observabilidade

Implementar logs estruturados, métricas, rastreamento de erros e auditoria de operações críticas, evitando exposição de dados financeiros sensíveis.

### RNF006 — Backup e recuperação

Disponibilizar mecanismos de backup, recuperação e exportação integral dos dados do usuário.

### RNF007 — Testabilidade

Regras financeiras deverão ser testáveis de forma isolada, incluindo cálculos monetários, parcelamentos, transferências, conciliações e projeções.

### RNF008 — Evolutividade

Permitir evolução modular, com separação clara de responsabilidades entre contas, lançamentos, cartões, orçamentos, investimentos, metas, tributação e relatórios.

## 17. Priorização do desenvolvimento

### MVP — Controle financeiro essencial

Implementar inicialmente:

1. Cadastro de contas financeiras.
2. Registro manual de receitas e despesas.
3. Categorias e subcategorias.
4. Transferências entre contas.
5. Cartões de crédito e parcelamentos.
6. Importação CSV/OFX com prevenção de duplicidades.
7. Dashboard com indicadores essenciais.
8. Relatórios mensais e filtros.
9. Despesas fixas e recorrentes.
10. Comparação entre receitas, despesas e saldo disponível.

### Segunda fase — Planejamento financeiro

Implementar:

1. Orçamentos mensais.
2. Metas financeiras.
3. Projeção de fluxo de caixa.
4. Simulação de cenários.
5. Controle de empréstimos.
6. Relatórios comparativos de 12 meses.
7. Alertas de vencimentos e estouro de orçamento.

### Terceira fase — Patrimônio e inteligência financeira

Implementar:

1. Carteira de investimentos.
2. Evolução patrimonial.
3. Simulação de juros compostos.
4. Controle financeiro PJ.
5. Análises avançadas.
6. Categorização assistida.
7. Integração bancária via Open Finance, quando viável.

## 18. Diretrizes para análise e implementação

Antes de implementar, transformar esta especificação em:

1. Mapa de capacidades de negócio.
2. Glossário de termos financeiros.
3. Regras e invariantes de domínio.
4. Casos de uso e fluxos principais.
5. Histórias de usuário com critérios de aceitação.
6. Modelo conceitual de domínio.
7. Identificação de possíveis Bounded Contexts.
8. Contratos de API.
9. Modelo de persistência.
10. Estratégia de testes automatizados.

Utilizar Domain-Driven Design de forma pragmática, evitando complexidade arquitetural desnecessária.

Considerar inicialmente um monólito modular, preservando separação entre domínios e permitindo evolução futura.

Não iniciar a implementação completa antes de validar o modelo financeiro, principalmente as regras de transferências, cartões, parcelamentos, competência, fluxo de caixa e patrimônio.

**Resultado esperado:** um sistema confiável e evolutivo que permita acompanhar a vida financeira, compreender padrões de consumo, planejar despesas futuras, controlar obrigações, construir patrimônio e tomar decisões financeiras fundamentadas em dados.
