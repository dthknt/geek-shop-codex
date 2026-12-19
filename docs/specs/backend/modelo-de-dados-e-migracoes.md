# Modelo de dados e migrações

## Modelo lógico

| Entidade ou conjunto | Relações e invariantes |
| --- | --- |
| Produto, categoria, imagem e atributo | O produto concentra os dados da vitrine e a condição de publicação. Categorias apoiam a navegação. Imagens e atributos descrevem o produto e suas opções. |
| SKU | Cada SKU pertence a um produto e identifica uma opção vendável física ou digital. Carrinho, estoque e pedido referenciam a opção comprada. Um produto sem variações ainda precisa de uma opção vendável para entrar no carrinho. |
| Saldo, reserva e movimentação | O saldo físico é controlado por SKU. A reserva vincula quantidade à compra em andamento. Aprovação efetiva a baixa. Falha ou expiração libera a reserva. Movimentações registram alterações de estoque. Itens digitais dispensam a reserva física. |
| Cliente e endereço | O checkout identifica o visitante pelo e-mail informado. Endereço de entrega faz parte da compra com itens físicos. O pedido preserva os dados de contato e de entrega utilizados na confirmação. |
| Carrinho e item de carrinho | A API persiste o carrinho de visitante e seus itens. Cada item associa SKU e quantidade positiva ao carrinho. Um identificador opaco protege o acesso do visitante ao próprio carrinho, inclusive antes da identificação por e-mail. |
| Cupom | Identificado por código. A regra de elegibilidade determina se o desconto pode entrar no cálculo da compra. O pedido preserva a aplicação do cupom e o desconto efetivo. |
| Pedido e item de pedido | O pedido retém o registro da compra, com itens, quantidades, preços e descontos aplicados, subtotal, frete e total. Alterações futuras no catálogo, no endereço cadastrado ou no cupom preservam esse histórico. |
| Pagamento | O registro de pagamento associa o resultado simulado ao pedido e permite identificar ocorrências repetidas. Somente a aprovação efetiva pode confirmar a compra. |

Frete simulado considera destino e itens físicos. Remessa, documento fiscal e acesso digital derivam da compra confirmada. A visão de responsabilidades está em [Módulos](modulos.md).

## Convenções de persistência

- Usar `BigDecimal` no Java e `DECIMAL` no MySQL para valores monetários em BRL. Manter duas casas decimais nos valores registrados para a compra. Especificar a precisão dos novos campos e os pontos de arredondamento nos planos micro, de forma consistente entre cálculo, contrato e banco.
- Usar chaves primárias e estrangeiras compatíveis com o esquema MySQL, restrições `NOT NULL` alinhadas às entidades, unicidade para identificadores de negócio quando aplicável e índices conforme as consultas. Usar tipos de `java.time` para datas e instantes, enums persistidos como texto e estratégia de carregamento explícita nas associações.
- Preservar o histórico do pedido quando um produto deixa de ser publicado, torna-se indisponível ou muda de preço. Planejar o ciclo de vida do catálogo de modo que referências históricas continuem válidas.

## Evolução do esquema

O Flyway controla o esquema e os dados provisionados por migração. As migrações são **exclusivamente SQL nativo do MySQL**, em `src/main/resources/db/migration`, com nomes `V<numero>__<Descricao>.sql`. Migrações em Java e alterações de esquema delegadas ao Hibernate são proibidas.

1. Preservar as migrações aplicadas. `V1` cria a tabela `product` com ID, nome, descrição e preço `DECIMAL(65,2)` positivo. `V2` insere os três produtos de exemplo.
2. Iniciar a evolução pela próxima versão, `V3`, com DDL separado de DML e arquivos sequenciais por mudança. Criar as estruturas novas e preservar os IDs e dados dos produtos existentes.
3. Preencher os dados necessários para que os produtos legados tenham uma opção vendável quando forem publicados no catálogo novo. Definir no plano micro os critérios de classificação, publicação e saldo inicial. Aplicar restrições que dependam de dados preenchidos somente depois do preenchimento.
4. Verificar a sequência completa em um banco vazio e a atualização de um banco no estado de `V2` com produtos existentes, conforme [Qualidade e testes](qualidade-e-testes.md).

**Skills de referência** — `spring-data-jpa` e `flyway-migrations`. [DDL atual](../../../geek-shopping-api/src/main/resources/db/migration/V1__Create_Table_Product.sql) · [Dados iniciais](../../../geek-shopping-api/src/main/resources/db/migration/V2__Insert_Data_In_Product.sql)
