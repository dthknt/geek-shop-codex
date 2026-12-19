# Qualidade e testes

Usar Vitest e Testing Library para testar comportamento observável e adaptação do contrato. Colocar suítes em `__test__/`, próximas ao código exercitado. Usar respostas representativas do OpenAPI nas integrações simuladas e incluir os cenários de compra nas verificações integradas de cada plano micro.

| Área | Cenários de aceitação |
| --- | --- |
| Catálogo | Array legado durante a transição, adaptação HAL com metadados e links, alteração dos parâmetros do catálogo, resultados vazios, erro e detalhe com seleção de SKU. |
| HTTP | `201` com `Location`, `204` sem corpo, erro `ProblemDetail` com mensagens por campo, `ExceptionResponse` e falha de transporte. |
| Carrinho | Recuperação do carrinho do visitante, vazio, alteração de quantidades, remoção, item indisponível e reconciliação após falha. |
| Checkout e cupom | Compra física com endereço e frete, digital sem endereço e com frete zero, mista em um pedido, cupom elegível e rejeitado, mudança de preço ou disponibilidade que exige nova revisão. |
| Pagamento e pedido | Aprovação, falha e expiração simuladas, falha técnica, repetição da confirmação sem duplicar pedido e consulta com acesso autorizado ou recusado. |
| Interface | Navegação por teclado, foco nos diálogos, legibilidade em larguras móveis e feedback associado aos campos. |

Para mudanças no app, executar `npm run lint`, `npm run typecheck`, `npm test` e `npm run build` na pasta do front-end. Usar `npm run test:coverage` para examinar a cobertura de features, hooks e camada de dados conforme o plano micro. [Comandos do app](../../../geek-shopping-front/README.md) · [Qualidade no back-end](../backend/qualidade-e-testes.md)
