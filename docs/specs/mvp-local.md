# FinCore 0.1.0 — MVP local

Esta especificação prevalece sobre o plano conectado para a validação mobile.

## Critérios de aceite
- Instalação nova permite criar um acesso local com e-mail e senha, sem rede ou dados financeiros de exemplo. Restaurar a sessão ao reabrir e após atualizações. Após Mais → Sair, exigir a senha novamente. Guardar o acesso no armazenamento seguro do dispositivo. Um perfil por instalação. Cadastrar a primeira conta com saldo e data de abertura.
- Criar, editar e arquivar contas, categorias e locais. Preservar referências históricas.
- Registrar receitas, despesas, ajustes e transferências em centavos inteiros. Transferências exigem contas distintas e não alteram o total geral. Corrigir e cancelar mantendo histórico e sem contar duas vezes.
- Filtrar extrato por período e demais campos da tela. O saldo livre exclui contas restritas e reservas. Ocultar valores no painel.
- Atribuir despesas a orçamentos mensais sem exceder o valor da despesa na soma das parcelas. Reservar para metas sem duplicar dinheiro.
- Fechar e reabrir offline preserva os dados. Só confirmar gravações concluídas. Não substituir dados ilegíveis por uma base vazia.
- Sem login remoto, sincronização ou recuperação remota. Desinstalar ou limpar o armazenamento pode perder os dados. Importação bancária e conciliação ficam para uma próxima entrega local; não exibir ações sem suporte.

## Validação manual em modo avião
Criar duas contas livres com R$ 100 e R$ 0. Receber R$ 50, gastar R$ 20 e transferir R$ 30 da primeira para a segunda. Esperar R$ 100 e R$ 30. Reservar R$ 10 na primeira: livre R$ 120. Reabrir, conferir extrato e cancelar a despesa: livre R$ 140.

## Teclado e formulários

O contêiner da tela e cada modal calculam separadamente a área coberta pelo teclado. A rolagem pertence ao formulário mais próximo do campo. O foco deve ficar acima do teclado e de rodapés fixos. Botões de formulários longos devem ser alcançáveis por rolagem sem fechar o teclado.

| Área | Campos cobertos |
| --- | --- |
| Acesso | E-mail e senha |
| Contas | Nome, instituição, restrição e saldo inicial |
| Categorias e locais | Nome e detalhes |
| Lançamentos e correções | Valor, origem da receita, atribuições de orçamento, observações e ajustes |
| Planejamento | Nome, limite, valor-alvo, aportes e retiradas |
| Seletores pesquisáveis | Busca nos modais de seleção, inclusive filtros do extrato |
| Importação (fora do MVP) | Campos que usam o mesmo componente de entrada; fluxo não validado |

Regressão: abrir o teclado no último campo, alternar o foco, digitar em campo multilinha, rolar até salvar e dispensar o teclado. Conferir que o formulário volta à altura original. Repetir em tela e em modal.


## Campos pré-preenchidos e senha

- [x] O componente Field seleciona o conteúdo já preenchido ao receber foco antes da primeira edição. Digitar 150 sobre o saldo inicial 0,00 resulta em 150. Tocar e sair sem digitar preserva o valor.
- [x] Depois da primeira alteração, voltar ao mesmo campo montado permite editar parte do conteúdo. Reabrir o formulário inicia uma nova edição. Exemplo visual de campo vazio não é texto gravado.
- [x] A regra é compartilhada por campos de texto e valores, inclusive e-mail lembrado, nomes, limites e correções. Datas e seletores não são entradas de texto livre.
- [x] Senha inicialmente mascarada. Mostrar senha e Ocultar senha alternam a visibilidade sem alterar o valor. O olho do painel controla somente os valores financeiros do Início.

As marcas indicam implementação. Consulte a [cobertura de testes](../VALIDACAO-0.1.0.md) por dispositivo.
