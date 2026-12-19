# Specs do back-end da GeekShopping

Estas especificações orientam a evolução de `geek-shopping-api`, a integração com a vitrine e os planos micro de implementação. As regras de negócio partem do [macroplano](../../plans/macroplano-geek-shopping.md). As convenções partem das skills `erudio-spring-boot` e das preferências registradas no [AGENTS.md da API](../../../geek-shopping-api/AGENTS.md).

## Índice

| Documento | O que consultar |
| --- | --- |
| [Visão e stack](visao-e-stack.md) | Escopo da loja, sequência de entrega e base tecnológica. |
| [Arquitetura e convenções](arquitetura-e-convencoes.md) | Pacotes, responsabilidades, configuração e transações. |
| [Modelo de dados e migrações](modelo-de-dados-e-migracoes.md) | Entidades, invariantes e evolução do MySQL com Flyway. |
| [Contrato da API](contrato-da-api.md) | HTTP, JSON, validação, erros e compatibilidade com a vitrine. |
| [Módulos](modulos.md) | Catálogo, carrinho, checkout, pedido, cupom e pagamento simulado. |
| [Qualidade e testes](qualidade-e-testes.md) | Testes de serviço, persistência, contrato HTTP e migrações. |
| [Alinhamento do código atual](alinhamento-do-codigo-atual.md) | Evidências, divergências das convenções e lacunas funcionais. |

## Como usar

Leia visão, arquitetura, modelo e contrato antes de preparar o plano micro de um módulo. Use qualidade e alinhamento para definir as verificações e os ajustes do código existente. Cada plano micro detalha rotas e payloads, estados completos, consultas, estratégias de concorrência e arquivos SQL da sua entrega.
