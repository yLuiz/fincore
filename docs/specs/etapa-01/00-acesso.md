# MVP — Autenticação e autorização

[Voltar ao plano](../../PLANO-APP.md)

Como usuário, quero entrar no app e acessar minhas movimentações e meus cadastros com uma sessão pessoal.

## Comportamento

- Entrar com e-mail e senha. O usuário de teste é provisionado localmente pelo comando de seed da API, que gera uma senha ou usa uma senha fornecida pelo operador.
- A API guarda a senha como um hash com salt e limita tentativas de login. A sessão expira em sete dias e é revogada ao sair. A API guarda o hash do token, e o app guarda a credencial da sessão no armazenamento seguro do dispositivo.
- A API determina o titular a partir da sessão. Contas, categorias, estabelecimentos, lançamentos, histórico e filtros são consultados e alterados dentro desse titular.
- Sessões inválidas ou expiradas levam o usuário de volta ao login. Login e a verificação pública de disponibilidade da API ficam acessíveis antes da sessão.

## Critérios de aceite

- O usuário provisionado consegue entrar. Uma senha incorreta retorna uma mensagem genérica de credencial inválida.
- Uma chamada financeira sem sessão válida é recusada.
- Duas sessões de usuários distintos veem apenas seus próprios dados. Informar o ID de uma conta, um lançamento ou um recurso de outro usuário no filtro ou no corpo também é recusado.
- Sair revoga a sessão e o mesmo token não volta a acessar a API.
