# Dados e contrato com a API

O cliente Axios central usa `/api` na mesma origem. O Next.js encaminha as chamadas para o destino configurado em `API_BACKEND_ORIGIN`. As operações do cliente seguem a versão por recurso em `/api/{recurso}/v1`. Os adaptadores convertem DTOs e representações HAL em dados consumíveis pela interface e preservam metadados e links de navegação. O OpenAPI publicado em `/v3/api-docs` registra os detalhes por operação. [Contrato da API](../backend/contrato-da-api.md) · [Configuração atual](../../../geek-shopping-front/next.config.ts)

| Capacidade | Contrato estabelecido e consumo pelo front | Fechamento no plano micro |
| --- | --- | --- |
| Legado | `GET /api/product/v1` permanece durante a transição e retorna o array com `id`, `name`, `description` e `price` numérico. A mudança de consumidor é explícita. | Momento de migração da Home e do catálogo. |
| Catálogo e detalhe | Consulta aditiva de publicados, com busca, filtros, ordenação e paginação HAL. O detalhe apresenta imagens, descrição, preço, disponibilidade e opções vendáveis. | Rotas, parâmetros, seleção de destaques, relações HAL, identificadores e DTOs. |
| Carrinho | Criar, recuperar e alterar o carrinho da API com itens por SKU e quantidade. A API valida o vínculo com o identificador opaco em cada operação. | Transporte e ciclo de vida do identificador, compatibilidade com proxy e CORS, expiração e transição dos carrinhos locais. |
| Revisão e confirmação | A revisão retorna subtotal, desconto, frete e total. A confirmação revalida as condições, cria o pedido e reserva estoque físico enquanto o pagamento é processado. Mudanças relevantes exigem nova revisão. | DTOs, formato monetário, endereço, seleção de frete e resposta que sinaliza revisão necessária. |
| Cupom | Exibir o desconto ou o motivo da rejeição devolvido pela API. O desconto efetivo integra a revisão e o pedido. | Operação de validação, regras de combinação, limites e arredondamento. |
| Pedido e pagamento | A resposta informa a situação do pedido e o resultado da tentativa. A aprovação confirma o pedido uma única vez. Falha ou expiração libera a reserva. Consultas ao pedido exigem autorização do visitante. | Mecanismo de acesso, estados expostos, acionamento, semântica da recusa, idempotência, novas tentativas e resultados tardios. |

O e-mail identifica o comprador durante o checkout. O acesso aos dados do pedido exige a autorização prevista pelo back-end. Valores comerciais exibidos na revisão e na confirmação vêm da API. [Módulos do back-end](../backend/modulos.md)

## Respostas e erros

Tratar `200` com representação, `201` com `Location` na criação de recurso endereçável e `204` como sucesso sem corpo. Usar o status e a representação documentados para distinguir resultado comercial da tentativa de pagamento, erro de domínio e falha técnica.

Normalizar `ProblemDetail` (`application/problem+json`) e `ExceptionResponse` (`application/json`). Preservar status, mensagem pública e chaves de `errors` quando houver violações. Associar mensagens aos campos correspondentes e exibir feedback geral para falhas da operação. Códigos de conflito, cabeçalhos, tipos de mídia e exemplos específicos ficam no OpenAPI. [Contrato da API](../backend/contrato-da-api.md)
