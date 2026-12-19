# Visão e stack

A GeekShopping é uma loja simulada para o Brasil. O visitante compra com um e-mail válido e pode combinar itens físicos e digitais em um pedido em reais (BRL). A API mantém o carrinho, calcula os valores da compra e valida a disponibilidade. Pagamento, frete, expedição e emissão fiscal são simulados. [Macroplano](../../plans/macroplano-geek-shopping.md)

## Entrega

| Etapa | Resultado esperado |
| --- | --- |
| Catálogo e detalhe | Evoluir os produtos já cadastrados para publicar itens físicos e digitais, com opções de compra, busca, filtros e detalhe. |
| Compra de ponta a ponta | Integrar carrinho persistido na API, identificação do visitante, cupom, frete, pagamento simulado e pedido. Cobrir compras físicas, digitais e mistas. |
| Operação e relacionamento | Completar painel restrito ao ambiente de simulação, expedição, documento fiscal, acesso digital, avaliações, notificações, contato e newsletter. |

Os seis módulos descritos nestas specs cobrem o caminho da vitrine até a confirmação da compra. Estoque, identificação, endereço e frete participam diretamente desse caminho. Os efeitos da confirmação formam os pontos de integração com a operação. A conclusão do macroplano inclui a liberação do conteúdo digital, o acompanhamento da remessa e do documento fiscal no painel, avaliações na vitrine, newsletter e contato.

Login e contas de cliente ficam para uma etapa futura. Rastreio do cliente, cancelamento após a compra e devolução são evoluções propostas. Campanhas de ofertas, favoritos e comparação ficam fora do escopo aprovado.

## Base tecnológica

| Camada | Stack e convenção |
| --- | --- |
| Aplicação | Java 25 LTS, Spring Boot com Spring MVC e Maven Wrapper. |
| Dados | MySQL 8.4 como referência de execução e testes, Spring Data JPA, Hibernate e Flyway com migrações SQL nativas do MySQL. |
| Contrato | JSON, Jakarta Bean Validation, springdoc/OpenAPI e MapStruct para conversão de entidades e DTOs. |
| Verificação | JUnit, Mockito, `@DataJpaTest`, Testcontainers com MySQL e REST Assured para fluxos HTTP. |

O `pom.xml` declara Spring Boot 4.2.0, MapStruct 1.6.3 e springdoc 3.2.1. O Maven Wrapper está fixado na versão 3.9.11 por compatibilidade com o importador do IntelliJ. Usar as versões gerenciadas pelo BOM do Spring Boot quando disponíveis e propriedades Maven para dependências que exigem versão explícita. [POM](../../../geek-shopping-api/pom.xml) · [Configuração do wrapper](../../../geek-shopping-api/.mvn/wrapper/maven-wrapper.properties) · [Preferências do projeto](../../../geek-shopping-api/AGENTS.md)

Hoje a API expõe o CRUD de `Product`, único modelo de negócio implementado. A vitrine consome a lista de produtos, guarda o carrinho no navegador e usa um checkout local de demonstração. [API atual](../../../geek-shopping-api/README.md) · [Arquitetura do front](../../../geek-shopping-front/ARCHITECTURE.md)

**Skills de referência** — `code-organization`, `maven-config` e `integration-testing`.
