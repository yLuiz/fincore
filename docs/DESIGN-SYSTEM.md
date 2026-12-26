# Sistema visual — FinCore 0.1.0

## Marca

![Assinatura FinCore](app/fincore-marca.png)

As duas faixas do F representam entradas e saídas; o ponto representa o saldo. Use a [assinatura principal](../mobile/assets/brand/fincore.svg) sobre fundo claro e a [inversa](../mobile/assets/brand/fincore-inversa.svg) sobre verde-floresta. Reserve ao redor pelo menos o diâmetro do ponto. Não estique ou recorte a marca.

O [componente Brand](../mobile/src/Brand.tsx) usa a assinatura em PNG com 210 × 52 no acesso e 126 × 31 no cabeçalho. O [símbolo](../mobile/assets/brand/simbolo.svg) identifica a abertura. O ícone Android tem primeiro plano, fundo verde e variante monocromática definidos na [configuração Expo](../mobile/app.json). Ao alterar a marca, atualize também os arquivos rasterizados, gere o projeto nativo e confira o ícone com máscaras diferentes. [Prancha de aplicações](app/marca.html).

## Paleta e componentes

Os valores abaixo vêm de [ui.tsx](../mobile/src/ui.tsx). Medidas em unidades lógicas do React Native.

| Uso | Cores |
| --- | --- |
| Fundo, cartão e campo | canvas #F4F7F3 · white #FFFFFF · field #F8FAF7 |
| Texto, apoio e divisórias | ink #162B23 · muted #50645B · line #DCE5DD |
| Ação principal e painel de saldo | green #11664D · forest #103D31 |
| Seleção, destaque e fundo suave | mint #E6F4EB · bright #C7F0D6 · pale #EDF3EF |
| Despesas e erros | coral #A13F35 · blush #F9EBE6 |
| Avisos | amber #805A33 · warm #F7EDE1 |

- **Manrope:** título 28/800, seção 17/800, rótulo 14/700, corpo 14/500, apoio 12/500. O app também carrega 600 para ênfase intermediária. Valor destacado: 34.
- **Layout:** margem horizontal 18, intervalo 15. Cartão branco com borda 1, raio 17, preenchimento 14 e intervalo 11.
- **Ações:** botões primários para confirmar, discretos para ações secundárias e destrutivos para cancelamento ou arquivamento. Usar Submit para bloquear envios repetidos enquanto a gravação está pendente e exibir erros.
- **Campos:** rótulo visível, prefixo R$ separado do texto monetário, tamanho de entrada 16 e altura mínima de 74 para texto multilinha. Usar Field dentro de FormScroll e Sheet para painéis. Ver [regras de interação](specs/mvp-local.md).
- **Navegação:** Início, Extrato, Lançar, Planejar e Mais. Lançar é a ação central. Usar Ionicons e rótulos acessíveis para ações apenas com ícone. Distinguir entradas e saídas por sinal e texto, além da cor.
