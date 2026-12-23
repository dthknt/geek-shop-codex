# Geek Shopping API

API REST de produtos do Geek Shopping.

## Stack principal

- **Java 25 e Maven** — linguagem e build.
- **Spring Boot 4.2, Spring MVC e Spring HATEOAS** — API REST e paginação em HAL.
- **Spring Data JPA, Hibernate e MySQL 8.4** — persistência relacional.
- **Flyway** — migrações versionadas do banco.
- **MapStruct** — mapeamento entre entidades e DTOs.
- **springdoc-openapi e Swagger UI** — documentação da API.
- **JUnit 5, REST Assured e Testcontainers** — testes automatizados, incluindo integração HTTP com MySQL descartável.

## Executar

Configure `JAVA_HOME` para um JDK 25. O MySQL deve estar disponível em `localhost:3306`, com o banco `geek-shopping` e o usuário `root`. A senha é lida de `DB_PASSWORD` e não fica no código.

```powershell
$env:DB_PASSWORD = Read-Host 'Senha do MySQL local'
.\mvnw.cmd spring-boot:run
```

O Flyway cria a tabela `product` e insere três produtos na primeira execução. As migrações aplicadas não são executadas novamente. O banco precisa existir antes de iniciar a aplicação.

As variáveis opcionais `DB_URL`, `DB_USERNAME` e `CORS_ALLOWED_ORIGINS` substituem os valores locais. Por padrão, CORS permite `http://localhost:3000` e `http://localhost:8080`, com credenciais. A API recebe e retorna JSON.

Swagger UI: <http://localhost:8080/swagger-ui/index.html>.
OpenAPI: <http://localhost:8080/v3/api-docs>.

## Produtos

| Método | Rota | Resultado |
|---|---|---|
| GET | `/api/product/v1` | Lista os produtos, ordenados pelo ID |
| GET | `/api/product/v1/{id}` | Consulta um produto |
| POST | `/api/product/v1` | Cria um produto; retorna 201 e o cabeçalho Location |
| PUT | `/api/product/v1/{id}` | Substitui os dados de um produto existente |
| DELETE | `/api/product/v1/{id}` | Exclui um produto; retorna 204 |

Corpo para POST e PUT:

```json
{
  "name": "Headset",
  "description": "Headset USB com microfone",
  "price": 199.90
}
```

O servidor gera o ID na criação; na atualização, o ID da URL identifica o produto. Um ID enviado no corpo é ignorado. Nome e descrição são obrigatórios, com limites de 150 e 255 caracteres. O preço deve ser positivo e ter até duas casas decimais.

Produtos inexistentes retornam 404. Dados inválidos retornam 400. Erros de domínio usam `timestamp`, `message` e `details`; erros do Spring usam ProblemDetail, com `errors` por campo nas falhas de validação. As mensagens da aplicação estão em português.

## Build e testes

```powershell
.\mvnw.cmd clean package
.\mvnw.cmd test
.\mvnw.cmd '-Dtest=ProductServiceTest,ProductControllerTest' test
```

Os testes de serviço e MVC não precisam de banco. `StartupTests` usa MySQL 8.4 em Testcontainers e é ignorado quando Docker não está disponível; mantenha Docker ativo para executar também esse teste. Os testes não usam o banco local.

Para executar manualmente as migrações no MySQL local, defina `DB_PASSWORD` e execute:

```powershell
.\mvnw.cmd flyway:migrate
```

O JAR é gerado em `target/geek-shopping-0.0.1-SNAPSHOT.jar` e também pode ser iniciado com `java -jar target/geek-shopping-0.0.1-SNAPSHOT.jar` após definir `DB_PASSWORD`.
