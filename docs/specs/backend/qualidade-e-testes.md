# Qualidade e testes

## Suítes obrigatórias

| Camada | Ferramentas e responsabilidade |
| --- | --- |
| Serviços | JUnit e Mockito. Exercitar regras, transições e orquestração dos serviços com dependências de persistência e integração simuladas no teste. Cobrir retornos, exceções e efeitos esperados. |
| Persistência | `@DataJpaTest` com MySQL 8.4 via Testcontainers. Usar o banco fornecido pelo container e aplicar as migrações Flyway. Exercitar consultas, mapeamentos JPA, relacionamentos e restrições, incluindo o envio efetivo do SQL ao banco nos casos de integridade. |
| Fluxos HTTP | Contexto Spring Boot completo, REST Assured e MySQL 8.4 via Testcontainers. Enviar requisições HTTP à aplicação iniciada para testar em conjunto a validação, os serviços, as transações, o banco e a serialização. |

Compartilhar a configuração de integração em classes Java de nível superior. Preparar dados e limpar efeitos de modo que os testes executem isoladamente e que nenhum cenário dependa da ordem de execução de outro. O banco local de desenvolvimento fica fora das suítes. Testes MVC existentes podem continuar como cobertura localizada. A aceitação dos fluxos depende dos testes HTTP no contexto completo.

## Cenários de aceitação

| Cenário | Verificação |
| --- | --- |
| Catálogo e integração com o front | Dados existentes preservados, produtos publicados consultáveis por filtro e página e formato do array legado preservado durante a migração do consumidor. |
| Carrinho de visitante | Itens e quantidades persistidos e recuperáveis. Outro visitante, sem o identificador correspondente, fica impedido de consultar ou alterar o carrinho. |
| Compra física | Exige endereço, calcula frete simulado dos itens físicos e reserva a quantidade disponível. |
| Compra digital | Dispensa endereço de entrega e reserva física, mantém frete zero e habilita o acesso digital após aprovação. |
| Compra mista | Mantém itens físicos e digitais no mesmo pedido. Frete e reserva consideram os itens físicos. A liberação digital pode ocorrer enquanto a expedição física segue seu próprio fluxo. |
| Cupom e revalidação | Aplica desconto elegível, rejeita cupom inválido e impede a confirmação quando preço ou disponibilidade mudam de forma que exija nova revisão. |
| Falha, expiração e concorrência | Libera reservas após falha ou expiração. Impede que confirmações concorrentes excedam o estoque e que a repetição do mesmo resultado duplique a confirmação ou seus efeitos. |
| Contrato e erros | Verifica status, cabeçalhos relevantes, JSON, `ProblemDetail` com erros de campo, `ExceptionResponse`, CORS e disponibilidade da documentação OpenAPI. |
| Migrações | Aplica todas as migrações em um MySQL vazio. Em outro cenário, prepara a base até `V2` com dados legados, aplica as novas versões e verifica identidades, valores e integridade. |

## Execução

Executar `./mvnw.cmd test` a partir de `geek-shopping-api` com JDK 25 e Docker em execução. Usar `./mvnw.cmd clean package` para verificar o empacotamento. Conferir os relatórios de teste para verificar que as suítes de persistência e HTTP rodaram com MySQL em container. Uma execução em que essas suítes sejam puladas conta como verificação parcial.

**Skills de referência** — `testing`, `spring-data-jpa`, `integration-testing` e `flyway-migrations`. [Comandos e verificação histórica](../../../geek-shopping-api/AGENTS.md)
