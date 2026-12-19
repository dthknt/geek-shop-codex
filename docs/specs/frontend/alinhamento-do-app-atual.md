# Alinhamento do app atual

A auditoria descreve o código de `geek-shopping-front/`. O app já adota App Router, páginas finas, features, Axios, TanStack Query, Zustand, tokens e CSS Modules. [Arquitetura atual](../../../geek-shopping-front/ARCHITECTURE.md)

## Convenções Erudio

| Comportamento atual | Referência e impacto | Alinhamento previsto |
| --- | --- | --- |
| As features de página têm `index.ts`. A UI compartilhada usa imports diretos. | `scaffold` define entrada pública para a feature. Os imports diretos de componentes são uma escolha local. | Registrar a convenção e manter a organização atual. [Feature de catálogo](../../../geek-shopping-front/components/feature/Products/index.ts) |
| `ProductCard` conhece navegação, carrinho e limite local de quantidade. | `scaffold` e `visual-identity` orientam UI reutilizável desacoplada das regras comerciais. | Passar dados e ações por props e manter a integração comercial nos hooks ou nas features. [ProductCard](../../../geek-shopping-front/components/ui/molecules/ProductCard/ProductCard.tsx) |
| Paginação fica na feature do catálogo. | `scaffold-advanced` oferece paginação reutilizável. O controle atual acompanha a divisão local da lista. | Adaptar o controle aos metadados da API na migração e extrair o componente compartilhado quando houver composição reutilizável. [Products](../../../geek-shopping-front/components/feature/Products/Products.tsx) |
| O app usa proxy na mesma origem e versão por recurso. | Os exemplos de `scaffold` usam `NEXT_PUBLIC_API_URL` e `/api/v1`. O app tem uma topologia própria alinhada ao back-end. | Documentar o rewrite com `API_BACKEND_ORIGIN` e a convenção do contrato. [Configuração do Next.js](../../../geek-shopping-front/next.config.ts) |
| Tokens e assets seguem a identidade MultiShop. O guia de projeto orienta detalhe em modal. | `visual-identity` preserva a identidade do protótipo. O macroplano prevê página de detalhe. | Preservar a identidade e documentar a página de produto como destino da navegação. [Guia visual](../../../geek-shopping-front/.agents/skills/geeksh-visual/SKILL.md) |
| A cobertura inclui camada de dados e stores. A suíte existente concentra-se na listagem. | O exemplo de configuração de `scaffold` exclui API e stores da cobertura. A configuração local permite medir código de integração. | Preservar a cobertura local e incluir cenários de contrato e compra na implementação. [Configuração](../../../geek-shopping-front/vitest.config.mts) · [Suíte de catálogo](../../../geek-shopping-front/components/feature/Products/__test__/Products.test.tsx) |

## Contrato da API

| Hoje | Impacto frente às specs do back-end | Alinhamento previsto |
| --- | --- | --- |
| O cliente consome o array de `GET /api/product/v1`. A Home usa os primeiros registros como destaques. Busca, filtros, ordenação e paginação são locais. | O consumo atual é compatível com o legado. A nova consulta de publicados usa HAL com paginação e filtros na API. | Migrar explicitamente quando a nova consulta estiver disponível e definir destaques no plano micro. [Cliente](../../../geek-shopping-front/app/core/api/products.ts) · [Home](../../../geek-shopping-front/components/feature/Home/Home.tsx) · [Catálogo](../../../geek-shopping-front/components/feature/Products/Products.tsx) |
| O detalhe reaproveita o registro do catálogo em modal. O tipo legado só contém ID, nome, descrição e preço. | O detalhe precisa de imagens, disponibilidade e opções de compra por SKU. | Consultar dados próprios na página de detalhe e enviar o SKU selecionado ao carrinho. [Tipo atual](../../../geek-shopping-front/app/core/models/product.ts) · [Catálogo](../../../geek-shopping-front/components/feature/Products/Products.tsx) |
| O Zustand persiste produtos e quantidades em `localStorage` e calcula o subtotal local. | A API persiste o carrinho por SKU e valida o vínculo com o identificador opaco. | Migrar o estado remoto para TanStack Query e fechar o aproveitamento dos carrinhos locais no plano micro. [Store atual](../../../geek-shopping-front/app/store/modules/cart/useCart.ts) |
| Checkout exige endereço em toda compra, calcula prévia local e deixa o frete em aberto. | Endereço de entrega depende dos itens físicos. A revisão da API fornece todos os valores e a confirmação revalida condições. | Integrar revisão, frete, cupom e confirmação, com retorno à revisão quando a compra mudar. [Checkout atual](../../../geek-shopping-front/components/feature/Checkout/Checkout.tsx) |
| O fluxo termina na prévia do checkout. | Cupom, criação e acesso autorizado ao pedido e resultado da tentativa de pagamento ainda carecem de integração. | Consumir as respostas da API para exibir desconto, situação do pedido e resultado da tentativa. [Checkout atual](../../../geek-shopping-front/components/feature/Checkout/Checkout.tsx) |
| O interceptor preserva mensagem e status. | As chaves de `errors` previstas em `ProblemDetail` se perdem antes de chegar aos formulários. | Normalizar as duas representações e preservar violações por campo ou parâmetro. [Cliente HTTP atual](../../../geek-shopping-front/app/core/api/httpClient.ts) |

[Contrato da API](../backend/contrato-da-api.md) · [Módulos do back-end](../backend/modulos.md)
