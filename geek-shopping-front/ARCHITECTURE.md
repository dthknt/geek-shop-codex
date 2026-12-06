# Arquitetura do Geek Shopping Front

O grupo `app/(dashboard)` compartilha o `StoreShell` nas cinco páginas da loja. Cada `page.tsx` abre a funcionalidade correspondente em `components/feature/`. A rota `/products` usa o parâmetro `q` como valor inicial de busca.

```mermaid
flowchart LR
  Shell["StoreShell"] --> Home["/"]
  Shell --> Products["/products"]
  Shell --> Cart["/cart"]
  Shell --> Checkout["/checkout"]
  Shell --> Contact["/contact"]
  Home --> Query["useProducts"]
  Products --> Query
  Query --> Http["Axios /api/product/v1"]
  Http --> API["Next.js rewrite → API de produtos"]
  Home --> State["Zustand / carrinho"]
  Products --> State
  Cart --> State
  Checkout --> State
```

## Dados e estado

- `app/core/api/products.ts` chama o cliente Axios e recebe o sinal de cancelamento do TanStack Query por meio de `useProducts`. O interceptor central normaliza falhas. `API_BACKEND_ORIGIN` define o destino do rewrite do Next.js.
- TanStack Query mantém o estado da API. Busca, faixa de preço, visualização e paginação pertencem à tela do catálogo. O store de filtros guarda a ordenação durante a navegação.
- `useCart` mantém itens e quantidades e persiste somente esses dados em `localStorage`. O `StoreShell` reidrata o carrinho após a montagem no navegador. O subtotal soma preços em centavos.
- Checkout e contato validam formulários no cliente. A revisão de checkout usa estado local da página e preserva o carrinho.

## Design system

`styles/tokens` define cores, tipografia, espaçamento e raio. CSS Modules aplicam o visual nos elementos reutilizáveis e nas telas. O catálogo e a página inicial compartilham `ProductCard`. Os componentes também incluem `Button`, `Input`, `Select`, `Icon`, `Breadcrumb`, `ShopHeading`, `DataTable` e `Modal`.

Código e identificadores usam inglês. Textos de interface usam português do Brasil. Para a próxima página, crie uma funcionalidade com seu CSS Module, associe uma rota no layout da loja e reutilize os componentes de `components/ui`. Use a skill [geeksh-visual](./.agents/skills/geeksh-visual/SKILL.md) como guia de adaptação.

Veja o [README](./README.md) para os comandos de execução e validação.
