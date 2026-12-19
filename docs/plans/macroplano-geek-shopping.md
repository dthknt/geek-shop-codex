# GeekShopping — macroplano

A GeekShopping será uma loja simulada para o Brasil, em reais. Um mesmo pedido poderá combinar produtos físicos e digitais. Nesta etapa, a compra será feita como visitante, com um e-mail válido. Pagamento, frete, expedição e emissão fiscal serão simulados.

## Ponto de partida

- A [API Spring Boot](../geek-shopping-api/README.md) já cadastra, consulta, atualiza e exclui produtos no MySQL. `Product` é a única entidade de negócio implementada, e o catálogo evoluirá a partir dos registros existentes.
- O [front Next.js](../geek-shopping-front/README.md) já consome o catálogo na home e na listagem. Tem busca, filtro de preço, ordenação e paginação local. O detalhe abre em modal, e o carrinho persiste no navegador. Checkout, contato e newsletter ainda são demonstrações locais.
- O MultiShop orienta a jornada da [home](../MultiShop/index.html) e do [catálogo](../MultiShop/shop.html) até o [carrinho](../MultiShop/cart.html) e o [checkout](../MultiShop/checkout.html), com uma [página de contato](../MultiShop/contact.html).

## Módulos da primeira entrega

| Módulo | Entidades principais | Regras de negócio |
| --- | --- | --- |
| Catálogo e vitrine | Produto, Categoria, Imagem, Atributo, SKU | Exibir produtos publicados, com destaques, busca, filtros e página de detalhe. O detalhe apresenta imagens, descrição, preço, disponibilidade, opções de compra e avaliações. |
| Estoque físico | Saldo, Reserva, Movimentação | Controlar a disponibilidade por item vendável. Liberar a reserva quando o pagamento falhar ou expirar. |
| Identificação e endereços | Cliente, Endereço | Identificar o comprador pelo e-mail informado. Exigir endereço de entrega quando o pedido incluir itens físicos. |
| Carrinho, cupons e checkout | Carrinho, Item do carrinho, Cupom | Aceitar pedidos físicos, digitais e mistos. A API valida preços, estoque e elegibilidade do cupom. O cliente confere subtotal, desconto, frete e total antes de confirmar. |
| Frete e entrega física | Opção de frete, Remessa | Simular custo e prazo a partir do destino e dos itens físicos. Iniciar a expedição simulada após a confirmação da compra. |
| Pedidos, pagamentos e fiscal | Pedido, Item do pedido, Pagamento, Documento fiscal simulado | Preservar os itens, preços e descontos da compra. A aprovação do pagamento confirma o pedido uma única vez e aciona a emissão fiscal simulada. |
| Entrega digital | Conteúdo digital, Acesso digital | Após a confirmação do pagamento, liberar o conteúdo por um link protegido enviado por e-mail. A liberação é independente da expedição física. |
| Avaliações | Avaliação | Exibir notas e comentários no detalhe do produto. A regra proposta vincula a avaliação a uma compra confirmada, inclusive de visitante, e permite moderação no painel. |
| Painel administrativo | Registro de operação | Gerir catálogo, estoque, conteúdo digital, cupons e avaliações. Acompanhar pedidos, remessas e emissão fiscal. Disponibilizar o painel em ambiente restrito de simulação. |
| Contato, notificações e newsletter | Mensagem de contato, Notificação, Inscrição | Encaminhar o formulário ao atendimento, enviar a confirmação do pedido e permitir inscrição e descadastro da newsletter. A inscrição é opcional e independente da compra. |

## Ordem de entrega

1. **Catálogo e detalhe.** Evoluir o cadastro existente, publicar produtos físicos e digitais e integrar o detalhe à vitrine.
2. **Compra de ponta a ponta.** Integrar carrinho, checkout de visitante, cupom, frete, pagamento e pedido. Cobrir carrinhos físicos, digitais e mistos.
3. **Operação e relacionamento.** Completar painel administrativo, expedição, acesso digital, emissão fiscal, avaliações, formulário de contato e newsletter.

## Critério de conclusão

Um visitante consegue comprar um item físico e um digital no mesmo pedido, aplicar um cupom, conferir o frete dos itens físicos, receber a confirmação e acessar o conteúdo digital. A equipe consegue acompanhar o pedido, a remessa e o documento fiscal no painel. A vitrine oferece avaliações, inscrição na newsletter e contato funcional.

## Limites da primeira entrega

Login e contas de acesso ficam para uma etapa futura. Rastreio para o cliente, cancelamento após a compra e devolução seguem como evoluções propostas. Campanhas de ofertas, favoritos e comparação ficam fora do escopo aprovado.

O detalhamento segue a ordem combinada. Primeiro vêm as specs de backend, depois as specs de frontend e, por fim, o plano micro de cada módulo.
