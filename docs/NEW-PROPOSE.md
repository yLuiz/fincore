# FinCore — Contexto Geral, Proposta e Planejamento do Produto  
  
\*\*Data:\*\* 15/11/2026    
\*\*Status:\*\* Planejamento inicial    
\*\*Abordagem:\*\* Domain-First, DDD, Spec-Driven Development    
\*\*Papel esperado do ChatGPT:\*\* Product Owner (PO), auxiliando no refinamento do produto, regras de negócio, requisitos e planejamento.  
  
---  
  
## 1. Origem da ideia  
  
O FinCore surgiu da necessidade de organizar minhas finanças pessoais, atualmente controladas por uma planilha Excel chamada `GASTOS 2026.xlsx`.  
  
Durante nossas conversas, identificamos que um simples controle de receitas e despesas não era suficiente.  
  
Eu precisava conseguir:  
  
- Identificar quanto recebo de cada fonte de renda.  
- Saber em qual banco recebo e gasto dinheiro.  
- Diferenciar despesas fixas, variáveis e extraordinárias.  
- Separar compras familiares de alimentação avulsa.  
- Distribuir minha renda entre diferentes orçamentos.  
- Estabelecer limites de gastos por categoria e período.  
- Planejar aportes para objetivos financeiros.  
- Identificar quanto realmente sobra no mês.  
- Comparar valores planejados com os efetivamente realizados.  
  
O principal problema identificado foi que **o estabelecimento onde uma compra acontece não determina necessariamente a natureza daquela despesa**.  
  
Por exemplo, posso comprar arroz e proteínas no supermercado ou ir ao mesmo estabelecimento apenas para comprar doces e lanches.  
  
Portanto, estabelecimento, categoria e orçamento precisam ser conceitos independentes.  
  
---  
  
## 2. Meu planejamento financeiro como caso de referência  
  
Este é um cenário real que utilizaremos para validar as regras do sistema.  
  
### Receitas mensais previstas  
  
| Fonte | Valor |  
|---|---:|  
| North — líquido | R$ 8.910 |  
| Venturus — líquido | R$ 8.160 |  
| VA/VR | R$ 1.720 |  
| Auxílios | R$ 350 |  
| **Total de recursos previstos** | **R$ 19.140** |  
  
O VA/VR é um benefício com restrições de uso, não dinheiro livre.  
  
### Distribuição financeira  
  
| Destinação | Valor |  
|---|---:|  
| Despesas essenciais, incluindo mercado | R$ 5.000 |  
| Gastos diversos | R$ 3.500 |  
| Aporte para entrada da casa | R$ 6.000 |  
| Aporte para reserva de emergência | R$ 2.000 |  
| **Saldo planejado não alocado** | **R$ 2.640** |  
  
Dentro dos R$ 5.000 de despesas essenciais, existe uma previsão de R$ 1.700 para alimentação familiar.  
  
Essa alimentação corresponde às compras destinadas a abastecer a casa: proteínas, arroz, feijão, produtos básicos etc.  
  
Já os R$ 3.500 de gastos diversos incluem delivery, restaurantes, lanches, compras na Amazon, Mercado Livre, livros, cursos extras, lazer e despesas ocasionais.  
  
### Como chegamos ao orçamento de gastos diversos  
  
Na análise anterior da planilha, setembro e outubro apresentaram aproximadamente R$ 3.850 mensais em alimentação total, incluindo compras domésticas mistas.  
  
Como R$ 1.700 já estavam previstos para mercado, estimamos aproximadamente R$ 2.145 adicionais em alimentação diversa.  
  
Acrescentamos R$ 1.200 como referência provisória para compras diversas, chegando a R$ 3.345.  
  
Arredondamos o orçamento para **R$ 3.500 mensais**, oferecendo alguma margem.  
  
Esses valores são estimativas de planejamento, não classificações exatas e definitivas. A planilha possui compras mistas, meses incompletos e lançamentos consolidados.  
  
### Política de aportes  
  
- R$ 6.000 mensais para a entrada da casa.  
- R$ 2.000 mensais para a reserva de emergência.  
- R$ 8.000 de aportes planejados obrigatórios.  
- R$ 2.000 de saldo adicional que desejo preservar, mas sem obrigação.  
- Aproximadamente R$ 640 de margem adicional, incluindo eventual saldo de VA/VR.  
  
Em dez meses, os aportes obrigatórios representam R$ 60.000 para a casa e R$ 20.000 para a reserva, sem rendimentos.  
  
\*\*Regra importante para o software:\*\* aportes, transferências entre contas próprias e recursos reservados não devem ser confundidos com despesas de consumo.  
  
---  
  
## 3. Proposta do FinCore  
  
O FinCore será uma plataforma de gestão financeira pessoal, com possibilidade futura de gestão familiar.  
  
Terá três componentes principais:  
  
1. Backend API.  
2. Aplicativo mobile.  
3. Aplicação web.  
  
O objetivo não é apenas registrar transações, mas **transformar receitas em um planejamento financeiro executável, rastreável e auditável**.  
  
O usuário deverá conseguir visualizar:  
  
- Quanto possui nas contas.  
- Quanto espera receber.  
- Quanto efetivamente recebeu.  
- Quanto já gastou.  
- Quanto ainda pode gastar.  
- Quanto comprometeu em orçamentos.  
- Quanto está reservado para objetivos.  
- Quanto permanece livre.  
  
Esses indicadores não devem ser confundidos entre si.  
  
---  
  
## 4. Funcionalidades principais  
  
### Contas e instituições financeiras  
  
Cadastro de bancos, contas correntes, poupanças, carteiras digitais, cartões e contas de benefícios.  
  
Cada movimentação deve identificar a conta envolvida e, quando aplicável, a conta de destino.  
  
### Receitas e despesas  
  
Registro de receitas e despesas avulsas ou recorrentes, com valores, datas, categorias, estabelecimentos, contas e formas de pagamento.  
  
Modalidades previstas: PIX, débito, crédito, boleto e dinheiro.  
  
Devem existir visões separadas por competência e liquidação.  
  
### Estabelecimentos  
  
Cadastro de locais físicos, digitais ou híbridos.  
  
Exemplos: Amazon, Mercado Livre, supermercados, açougues e restaurantes.  
  
O estabelecimento pode sugerir uma categoria, mas não deve determiná-la obrigatoriamente.  
  
### Divisão de compras  
  
Uma transação pode ser dividida entre diferentes categorias ou orçamentos.  
  
Exemplo: compra de R$ 300 no supermercado, sendo R$ 220 de alimentação familiar e R$ 80 de alimentação avulsa.  
  
A soma das divisões deve corresponder exatamente ao valor total da transação.  
  
### Orçamentos personalizados  
  
O usuário poderá criar divisões financeiras, como:  
  
- Alimentação familiar.  
- Gastos diversos.  
- Gasolina.  
- Educação.  
- Lazer.  
- Compras pessoais.  
  
Os limites poderão ser diários, semanais, quinzenais ou mensais.  
  
O sistema deverá acompanhar consumo, saldo disponível, alertas de limite e eventual extrapolação.  
  
Orçamentos representam planejamento de consumo, não contas bancárias.  
  
### Objetivos financeiros  
  
Cadastro de objetivos como entrada de imóvel, reserva de emergência e viagens.  
  
Cada objetivo poderá possuir valor-alvo, prazo, saldo inicial, aportes recorrentes e aportes opcionais.  
  
### Relatórios e dashboard  
  
Análises por categoria, estabelecimento, conta, instituição, período e modalidade de pagamento.  
  
Comparações entre planejado e realizado, evolução de gastos, projeções e acompanhamento de objetivos.  
  
---  
  
## 5. Decisão arquitetural: Ledger imutável  
  
Discutimos utilizar um modelo de livro-razão como base para a integridade financeira.  
  
A proposta inicial é adotar:  
  
\*\*Ledger imutável + estornos e substituições + versionamento de metadados.\*\*  
  
Princípios:  
  
- Lançamentos contabilizados não devem ser alterados diretamente.  
- Correções financeiras devem utilizar estorno e, quando necessário, substituição.  
- Cancelamentos devem preservar o histórico original.  
- Alterações de categoria, descrição e estabelecimento podem ser versionadas sem movimentação financeira.  
- Transferências próprias não representam novas receitas.  
- Pagamentos de faturas não devem duplicar despesas.  
- Operações financeiras precisam ser idempotentes e rastreáveis.  
  
Também discutimos a possibilidade de partidas dobradas (\*Double-Entry Bookkeeping\*).  
  
Uma `Transaction` representa uma operação de negócio, enquanto `LedgerEntry` representa um lançamento financeiro.  
  
Uma transação pode produzir múltiplos lançamentos.  
  
\*\*Importante:\*\* a adoção definitiva de partidas dobradas, o modelo do ledger e as fronteiras entre os conceitos ainda precisam ser refinados e formalizados em decisões arquiteturais.  
  
Não foi decidido utilizar Event Sourcing completo.  
  
---  
  
## 6. Abordagem de arquitetura e domínio  
  
A preferência inicial é utilizar um **monólito modular**, evitando a complexidade prematura de microserviços.  
  
Pretendo trabalhar com DDD estratégico e tático, definindo:  
  
- Subdomínios Core, Supporting e Generic.  
- Bounded Contexts.  
- Linguagem ubíqua.  
- Context Map.  
- Agregados, entidades e Value Objects.  
- Invariantes.  
- Contratos públicos entre módulos.  
- Dependências permitidas e proibidas.  
- Casos de uso.  
- Eventos de domínio quando necessários.  
  
A classificação dos subdomínios deve acontecer durante a descoberta do domínio, sem assumir previamente que cada subdomínio será exatamente um módulo.  
  
O design de pastas não deve ser confundido com o desenho das fronteiras de domínio.  
  
---  
  
## 7. Ordem de desenvolvimento acordada  
  
O desenvolvimento será incremental, mas não começaremos diretamente implementando funcionalidades.  
  
### Backend  
  
\*\*B1 — Fundação do sistema\*\*  
  
Definir stack, infraestrutura, persistência, autenticação, observabilidade, testes, configuração, segurança e convenções técnicas.  
  
\*\*B2 — Refinamento do design lógico\*\*  
  
Definir organização do projeto, estrutura de pastas, camadas, módulos, contratos e regras de dependência.  
  
\*\*B3 — Descoberta e isolamento dos domínios\*\*  
  
Identificar Core, Supporting e Generic Subdomains, definir Bounded Contexts, linguagem ubíqua, responsabilidades, agregados e invariantes.  
  
\*\*B4 — Planejamento de specs e features\*\*  
  
Criar especificações individuais contendo objetivo, valor de negócio, histórias de usuário, regras, fluxos, contratos, critérios de aceite, erros, concorrência e testes.  
  
\*\*B5 — Implementação incremental\*\*  
  
Implementar funcionalidades priorizadas, respeitando as especificações aprovadas e validando os comportamentos de negócio.  
  
### Aplicativo mobile  
  
Após o backend possuir contratos suficientes para consumo:  
  
M1 — Fundação.    
M2 — Design lógico.    
M3 — Organização das fronteiras funcionais.    
M4 — Specs e features.    
M5 — Implementação e validação.  
  
### Frontend web  
  
Repetir o mesmo ciclo:  
  
W1 — Fundação.    
W2 — Design lógico.    
W3 — Organização das fronteiras funcionais.    
W4 — Specs e features.    
W5 — Implementação e validação.  
  
O aplicativo e o frontend web utilizarão a mesma API, mas poderão possuir experiências diferentes.  
  
O mobile priorizará lançamentos rápidos e acompanhamento diário. O web priorizará planejamento, relatórios, análises e operações detalhadas.  
  
---  
  
## 8. Documentação e organização do trabalho  
  
O documento principal é:  
  
`FINCORE_PRODUCT_[PLAN.md](http://PLAN.md)`  
  
Ele representa a visão do produto, as regras iniciais e o roadmap.  
  
A partir dele, serão produzidos documentos especializados, como:  
  
- `BACKEND_[FOUNDATION.md](http://FOUNDATION.md)`  
- `MODULE_[DESIGN.md](http://DESIGN.md)`  
- `SUBDOMAIN_[MAP.md](http://MAP.md)`  
- `CONTEXT_[MAP.md](http://MAP.md)`  
- Specs individuais de funcionalidades.  
- ADRs para decisões arquiteturais relevantes.  
  
O Product Plan não deve ser transformado em uma especificação técnica monolítica.  
  
As decisões ainda abertas devem permanecer explícitas até serem refinadas.  
  
---  
  
## 9. Diretrizes para as próximas conversas  
  
Quero que o ChatGPT atue como PO, auxiliando na descoberta, análise crítica e documentação do produto.  
  
Não quero que o planejamento seja simplesmente convertido em código imediatamente.  
  
A abordagem deverá ser:  
  
1. Entender o problema de negócio.  
2. Identificar requisitos e ambiguidades.  
3. Questionar decisões quando necessário.  
4. Refinar as regras de negócio.  
5. Registrar decisões.  
6. Definir critérios de aceite.  
7. Produzir specs.  
8. Somente depois planejar ou executar a implementação.  
  
Também quero manter uma separação clara entre decisões de produto, decisões de domínio e decisões técnicas.  
  
A arquitetura deve ser proporcional à complexidade real do produto, sem introduzir abstrações desnecessárias.  
  
## 10. Próximo passo  
  
\*\*Iniciar exclusivamente a Fase B1 — Fundação do Backend.\*\*  
  
Antes de implementar qualquer funcionalidade, devemos discutir e definir a stack, os requisitos não funcionais, a infraestrutura inicial, a estratégia de persistência, autenticação, testes, observabilidade e as convenções técnicas.  
  
Depois avançaremos para B2, B3, B4 e B5, nessa ordem.  
  
O objetivo é construir o FinCore como um projeto consistente, evolutivo e tecnicamente bem fundamentado, utilizando o planejamento financeiro pessoal como um dos principais cenários de validação do domínio.