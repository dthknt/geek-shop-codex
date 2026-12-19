# Contrato da API

## HTTP, representações e evolução

A API usa JSON e rotas versionadas. Seguir a convenção existente `/api/{recurso}/v1` ao definir novas famílias de operações. Declarar os tipos de mídia nos endpoints que recebem ou entregam representação. Usar DTOs de entrada para delimitar os dados graváveis e DTOs de saída para expor o resultado do caso de uso.

| Área | Contrato arquitetural |
| --- | --- |
| Catálogo | Consulta de produtos publicados, com busca, filtros, ordenação, paginação e detalhe. Para a nova listagem, seguir a convenção Erudio de paginação com HAL em JSON, incluindo metadados e links de navegação. |
| Carrinho | Criar, recuperar e alterar o carrinho persistido. A API verifica o vínculo com o identificador opaco em toda operação sobre o carrinho. O plano micro define o transporte e o ciclo de vida desse identificador. |
| Checkout | Expor revisão e confirmação da compra. A revisão retorna subtotal, desconto, frete e total calculados pela API. A confirmação revalida as condições vigentes. |
| Cupom, pedido e pagamento | O resultado da validação do cupom entra no cálculo da compra. Respostas de checkout e pedido comunicam o resultado da tentativa e a situação da compra. A exposição de dados do pedido deve ficar restrita ao visitante autorizado ou à operação em ambiente restrito. Informar um e-mail, por si só, identifica o visitante no checkout. |

Durante a transição, preservar `GET /api/product/v1` como array JSON com `id`, `name`, `description` e `price` numérico. A consulta paginada é aditiva e o front migra explicitamente para ela. A implementação do catálogo deve considerar o CRUD atual ao separar as leituras da vitrine das operações de gestão. [Controller atual](../../../geek-shopping-api/src/main/java/br/com/erudio/controllers/ProductController.java) · [Consumidor no front](../../../geek-shopping-front/app/core/api/products.ts) · [Tipo Product no front](../../../geek-shopping-front/app/core/models/product.ts)

Usar `200` para consultas e atualizações com resposta, `201` com `Location` quando a operação criar um recurso endereçável e `204` para sucesso sem corpo. Documentar a semântica de cada operação no OpenAPI, inclusive quando uma tentativa de pagamento é processada com resultado de recusa.

## Validação e erros

- Declarar restrições de formato, obrigatoriedade e limites nos DTOs e parâmetros com Jakarta Bean Validation. Nas operações com `*ControllerDocs`, declarar as restrições de parâmetros, inclusive `@Valid`, na interface. A implementação herda essas restrições.
- Validar no serviço as regras que dependem do domínio, como endereço obrigatório em compra física, SKU disponível, elegibilidade do cupom e possibilidade de confirmar um pedido no estado vigente. Recalcular valores no servidor.
- Preservar as chaves de campo ou parâmetro no objeto `errors` quando o erro de validação incluir violações. Isso vale também para erros de campos do corpo agrupados em `ParameterErrors`.

| Origem | Representação HTTP |
| --- | --- |
| Validação de entrada e falhas do framework | `ProblemDetail` com `application/problem+json`. Exemplos incluem `400` por corpo inválido ou violação de restrição, `406` e `415` quando aplicáveis. |
| Falha de domínio | `ExceptionResponse` com `application/json`, contendo `timestamp`, `message` e `details`. Exemplos incluem `404` para recurso ausente e `400` para requisição inválida de domínio. Documentar por operação os conflitos de estado previstos. |
| Falha inesperada tratada pelo manipulador global | `500` com `ExceptionResponse` e mensagem pública genérica. A causa fica registrada no log da aplicação. |

## OpenAPI e CORS

Manter as operações documentadas em `*ControllerDocs` e usar `@Tag` no controller. Descrever os códigos, cabeçalhos, tipos de mídia e exemplos que cada operação realmente retorna. O documento OpenAPI fica em `/v3/api-docs` e a interface em `/swagger-ui/index.html`.

Configurar as origens permitidas por ambiente usando `CORS_ALLOWED_ORIGINS`. O contrato de cada integração explicita os métodos e cabeçalhos necessários. Caso o carrinho use credenciais do navegador, o plano micro especifica sua compatibilidade com CORS e com o proxy do front.

**Skills de referência** — `web-config`, `swagger`, `swagger-advanced`, `bean-validation`, `exception-handling`, `pagination` e `hateoas`. [Contrato atual](../../../geek-shopping-api/src/main/java/br/com/erudio/controllers/docs/ProductControllerDocs.java) · [Tratamento de erros](../../../geek-shopping-api/src/main/java/br/com/erudio/exception/handler/CustomEntityResponseHandler.java)
