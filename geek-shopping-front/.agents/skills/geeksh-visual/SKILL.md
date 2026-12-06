---
name: geeksh-visual
description: Aplique e revise a identidade visual da Geek Shopping no projeto geek-shopping-front. Use ao criar ou alterar telas, componentes, tokens, ícones e layouts da loja. Consulte a referência local MultiShop quando a alteração exigir comparação de fidelidade.
---

# Identidade visual da Geek Shopping

Use `styles/tokens/` como fonte dos valores. A identidade veio da adaptação do MultiShop, distribuído por HTML Codex. Mantenha o crédito no rodapé e a licença em `public/assets/multishop/LICENSE.txt`.

| Token                                           | Valor                           | Uso                                              |
| ----------------------------------------------- | ------------------------------- | ------------------------------------------------ |
| `--brand-primary`                               | `#FFD333`                       | CTA, faixa de categorias e destaques             |
| `--brand-secondary`                             | `#3D464D`                       | Texto sobre amarelo, navegação, rodapé e títulos |
| `--background`                                  | `#F5F5F5`                       | Fundo contínuo da loja                           |
| `--surface`                                     | `#FFFFFF`                       | Painéis, formulários e cartões                   |
| `--outline`                                     | `#CED4DA`                       | Bordas dos campos e linhas tracejadas            |
| `--text-muted`                                  | `#5B646C`                       | Texto secundário                                 |
| `--error`, `--error-surface`, `--error-outline` | `#B32637`, `#F8D7DA`, `#F5C6CB` | Texto, fundo e borda de erro                     |

Roboto local é a fonte de interface. Use o peso 700 em títulos e o 500 em ações. Use espaçamento do sistema, com 30 px entre colunas principais, recuos laterais de 15 px em telas estreitas e 63 px a partir de 1200 px. Botões, campos e painéis têm cantos retos. A marca é o wordmark tipográfico Geek Shopping em dois blocos. Os ícones de interface usam `Icon` com o subconjunto Solid local do Font Awesome 5.

## Composição

- `StoreShell` define cabeçalho, busca, navegação e contagem do carrinho. Use o layout de `app/(dashboard)` em novas páginas da loja. `StoreFooter` reproduz as quatro colunas do MultiShop e a faixa inferior de crédito e bandeiras ilustrativas.
- `VendorMarquee` encerra a home com os oito logotipos originais. Preserve 29 px entre cartões, a progressão de dois a seis cartões por largura e os controles de pausa e redução de movimento.
- Use `shopPage` para os recuos, `shopPanel` para painéis brancos e `Breadcrumb` no começo das páginas internas.
- Use `ShopHeading` para títulos com linha tracejada. Use `Button` para ações e a classe `shopButton` em links com aparência de botão. Use `Input` e `Select` para campos com rótulo.
- Use `ProductCard` para apresentar produtos reais, `DataTable` para listagens tabulares e `Modal` para detalhes. Cada produto sem imagem pode usar o ícone ilustrativo já previsto pelo cartão.
- Mantenha páginas como pontos de entrada finos. Use `components/feature/` para as telas, CSS Modules para estilos locais e identificadores em inglês. Os textos visíveis usam português do Brasil.

## Revisão antes da entrega

1. Confira tokens, contraste, rótulos dos campos, foco visível e operação por teclado. Dê nome acessível aos botões com ícone e mantenha o ícone decorativo para leitores de tela.
2. Verifique estados de carregamento, vazio e falha. Use dados do endpoint de produtos e sinalize quando uma operação comercial for demonstrativa.
3. Compare a rota com o HTML, CSS, JS e assets correspondentes em `../MultiShop`, tomando `geek-shopping-front` como diretório de trabalho. Confira a cascata, os estilos de ícones, os estados gerados em execução e o espaçamento de colunas.
4. Abra a tela em desktop e celular. Confira recuos, quebra de colunas, foco dos controles e redução de movimento.
5. Execute `npm run typecheck`, `npm run lint`, `npm test` e `npm run build`. Para um caso novo de design, componha os elementos já disponíveis. Se a referência e os tokens deixarem uma decisão visual sem definição, confirme com o usuário.
