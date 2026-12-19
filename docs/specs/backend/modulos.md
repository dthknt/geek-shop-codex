# Módulos

A jornada começa com um SKU publicado e termina com um pedido confirmado ou uma tentativa malsucedida. O estoque físico, a identificação do visitante e o frete participam do checkout. A confirmação do pedido habilita os efeitos de operação.

```mermaid
flowchart LR
    Catalogo["Catálogo"] --> Carrinho["Carrinho persistido"]
    Carrinho --> Checkout["Checkout"]
    Checkout --> Cupom["Cupom"]
    Checkout --> Estoque["Estoque físico"]
    Checkout --> Frete["Frete simulado"]
    Checkout --> Pedido["Pedido"]
    Pedido --> Pagamento["Pagamento simulado"]
    Pagamento -->|"Aprovação"| Confirmacao["Confirmação do pedido"]
    Pagamento -->|"Falha ou expiração"| Liberacao["Liberação da reserva física"]
    Confirmacao --> Operacao["Expedição, acesso digital, fiscal e notificação"]
```

## Catálogo

Publica produtos físicos e digitais, evoluindo os registros existentes. A vitrine consulta destaques, pesquisa, filtros, ordenação, páginas e detalhe. O detalhe agrega imagens, descrição, preço, disponibilidade, opções de compra e avaliações quando essa integração estiver disponível. A opção comprável é o SKU. A disponibilidade física apresentada pela vitrine depende do estoque e é reavaliada no checkout. A transição do consumidor atual segue o [contrato da API](contrato-da-api.md).

## Carrinho

Persiste na API a seleção de SKUs e quantidades do visitante. A API identifica o carrinho por um identificador opaco e verifica seu acesso em toda consulta ou alteração. O navegador pode guardar a informação necessária para retomar o carrinho. O checkout usa as quantidades persistidas e verifica novamente preço e disponibilidade. O plano micro define como aproveitar os carrinhos que já existem no navegador.

## Checkout

Identifica o comprador por um e-mail válido. Solicita endereço de entrega quando houver itens físicos e calcula opções de frete simulado usando o destino e esses itens. Em compra exclusivamente digital o frete é zero e o endereço de entrega é dispensado. A revisão apresenta subtotal, desconto, frete e total. A confirmação usa dados atuais do catálogo, estoque, cupom e frete. Mudanças que afetem a possibilidade ou os valores da compra exigem nova revisão antes de concluir. A confirmação do checkout cria o pedido e protege a disponibilidade física por meio da reserva enquanto o pagamento é processado.

## Pedido

Registra os itens, quantidades, valores e dados de contato e entrega vigentes na compra. A aprovação do pagamento confirma o pedido uma única vez. A repetição do processamento preserva a confirmação anterior, os valores registrados e a quantidade de estoque consumida. A confirmação autoriza emissão fiscal simulada e notificação. Pedidos com itens físicos originam a expedição simulada. Itens digitais dão origem a acesso por link protegido enviado por e-mail, independente da expedição física.

## Cupom

Avalia o código e a elegibilidade conforme as condições vigentes da compra. Informa ao checkout o desconto aplicável e o motivo da rejeição quando couber. O checkout aplica o desconto nos totais e a confirmação preserva seu valor efetivo no pedido. Tipos de desconto, regras de combinação, limites de uso e arredondamento ficam para o plano micro.

## Pagamento simulado

Processa uma tentativa associada ao pedido e registra aprovação, falha ou expiração conforme o cenário simulado. A aprovação aciona a confirmação do pedido. Falha ou expiração libera as reservas relacionadas. Resultados repetidos ou incompatíveis com o estado atual devem preservar a consistência do pedido e do estoque. Os planos micro definem como acionar a simulação, a política de novas tentativas e o tratamento de resultados atrasados.

## Pontos de integração com a operação

O painel restrito acompanha pedidos, remessas e documentos fiscais e administra catálogo, estoque, conteúdo digital, cupons e avaliações. A regra proposta para avaliações vincula a avaliação a uma compra confirmada, inclusive de visitante, com moderação pelo painel. Contato e newsletter integram a etapa de operação e relacionamento. A inscrição na newsletter é opcional e independente da compra. [Macroplano](../../plans/macroplano-geek-shopping.md)
