# UI, estado e design system

| Estado | Responsável |
| --- | --- |
| Catálogo, detalhe, carrinho, revisão e pedido | A API é a fonte de verdade. TanStack Query gerencia leitura, cache e mutações nas integrações de cliente. |
| Busca, filtros, ordenação e página do catálogo | A URL guarda parâmetros navegáveis. Os parâmetros da consulta identificam a entrada de cache correspondente. |
| Estado compartilhado de interface | Zustand, quando mais de uma parte da interface precisar do mesmo estado local. |
| Campos, seleção provisória e feedback do formulário | Estado local da feature. A revisão exibida usa os totais retornados pela API. |

Depois de uma mutação, atualizar o cache com a resposta canônica ou invalidar as consultas afetadas. Desabilitar o envio enquanto a confirmação está em andamento e apresentar a resposta do back-end para recuperar o fluxo após um conflito ou falha. O plano micro do carrinho define como a sessão de visitante é recuperada. [Dados e contrato com a API](dados-e-contrato-com-a-api.md)

## Design system

Usar a identidade MultiShop adotada pelo app. Centralizar cores, tipografia, espaçamento e raios em tokens, com CSS Modules para os estilos locais e Tailwind para utilitários. Reutilizar os atoms de entrada e ação e as molecules de navegação, tabela e diálogo. Compor cartões, resumos e formulários nas features, usando props para entregar conteúdo e ações às partes reutilizáveis.

Prever layout responsivo, labels associados aos campos, navegação por teclado, foco visível e gerenciamento de foco em diálogos. Expor erros junto ao campo e feedback perceptível durante carregamento, envio e mudança de estado. Usar o shell e os assets locais já adotados pelo projeto. [Guia visual do app](../../../geek-shopping-front/.agents/skills/geeksh-visual/SKILL.md)
