# Visão e stack

A vitrine atende o público brasileiro em pt-BR e BRL. Um visitante pode comprar produtos físicos e digitais no mesmo pedido e se identifica por e-mail no checkout. Pagamento e frete são simulados. A entrega começa por catálogo e detalhe, segue pela compra integrada e chega aos módulos de operação e relacionamento. Login e contas ficam para uma etapa futura. [Macroplano](../../plans/macroplano-geek-shopping.md)

| Dependência | Papel |
| --- | --- |
| Node.js 24 LTS e npm | Execução, instalação e scripts do projeto |
| Next.js 16 App Router, React 19 e TypeScript | Rotas, layouts, renderização e tipagem |
| TanStack Query 5 | Consultas, mutações e cache de dados remotos |
| Zustand 5 | Estado de interface compartilhado |
| Axios 1 | Transporte HTTP centralizado |
| Tailwind CSS 4, CSS Modules e tokens CSS | Utilitários, estilos por componente e identidade visual |
| ESLint, Prettier, Vitest e Testing Library | Análise estática, formatação e testes |

As versões da tabela descrevem a base do app. O manifesto e o lockfile registram as dependências efetivas. As convenções vêm de `erudio-frontend:guide` e `erudio-frontend:scaffold`, com as práticas visuais de `visual-identity` e os componentes de `scaffold-advanced` conforme a jornada exigir. [Manifesto](../../../geek-shopping-front/package.json)
