# Telas e módulos

| Tela ou etapa | Ações e dados | Estados visíveis |
| --- | --- | --- |
| Home (`/`) | Apresentar produtos em destaque, abrir o detalhe e encaminhar ao catálogo completo. | Carregamento, destaques disponíveis, seção vazia e falha de consulta. |
| Catálogo (`/products`) | Buscar, filtrar, ordenar e paginar produtos publicados usando a API. Abrir o detalhe de um produto. | Carregamento, resultados, ausência de correspondências e erro com opção de consultar novamente. |
| Detalhe do produto | Mostrar imagens, descrição, preço, disponibilidade e opções. Selecionar SKU e adicionar ao carrinho. Prever a exibição de avaliações quando integradas. | Disponível, indisponível, produto ausente e resultado da inclusão. |
| Carrinho (`/cart`) | Recuperar itens persistidos, alterar quantidades, remover SKUs e avançar ao checkout. | Recuperação, vazio, alteração em andamento, item indisponível e falha de atualização. |
| Checkout (`/checkout`) | Informar e-mail. Para compra física ou mista, informar endereço de entrega e selecionar frete simulado. Para compra digital, apresentar frete zero e dispensar endereço de entrega. Revisar subtotal, desconto, frete e total da API e confirmar. | Validação de campos, revisão em andamento, revisão disponível, mudança de condições que exige nova revisão e falha de confirmação. |
| Cupom no checkout | Informar código e conferir sua elegibilidade e o desconto no resumo da revisão. | Validação em andamento, cupom aplicado e rejeição com o motivo devolvido pela API. |
| Pagamento simulado | Acompanhar a tentativa associada à confirmação da compra. | Processamento, aprovação, falha ou expiração simulada e falha técnica da integração. |
| Pedido | Exibir situação, itens, quantidades e valores registrados. Exigir acesso autorizado para recuperar o pedido. | Confirmação, situação retornada para a tentativa malsucedida, pedido indisponível e acesso recusado. |

A jornada física e a digital podem coexistir em um pedido. O frete e a reserva se aplicam aos itens físicos. Após a aprovação, a entrega digital ocorre por link protegido enviado por e-mail e segue independentemente da expedição física. Painel, expedição, emissão fiscal, notificações, avaliações, contato e newsletter entram como integrações da etapa de operação e relacionamento. Os planos micro definem as novas rotas de interface e como o visitante aciona ou acompanha a simulação. [Macroplano](../../plans/macroplano-geek-shopping.md) · [Módulos do back-end](../backend/modulos.md)
