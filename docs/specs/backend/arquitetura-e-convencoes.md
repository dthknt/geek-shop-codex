# Arquitetura e convenções

O back-end é uma aplicação Spring Boot com módulos de negócio dentro do mesmo processo. Os módulos usam os pacotes planos por camada sob `br.com.erudio`. `Startup` é o ponto de entrada.

## Pacotes e responsabilidades

| Pacote | Responsabilidade |
| --- | --- |
| `controllers` e `controllers.docs` | Entrada HTTP, códigos de resposta e interfaces `*ControllerDocs` com o contrato OpenAPI e as restrições dos parâmetros. |
| `services` | Interfaces `*Service` com os contratos dos casos de uso. |
| `services.impl` | Classes `*ServiceImpl` com regras de negócio, coordenação entre módulos e conversão por meio dos mapeadores. |
| `repository` | Persistência e consultas Spring Data JPA. Declarar consultas específicas quando o caso de uso exigir filtro, ordenação, projeção ou controle de concorrência. |
| `model` | Entidades JPA e relacionamentos persistidos. |
| `data.dto` e `mapper` | Contratos de entrada e saída e mapeadores MapStruct. Sempre expor DTOs nas respostas HTTP. |
| `exception` e `exception.handler` | Exceções de domínio, `ExceptionResponse` e tratamento global das respostas de erro. |
| `config` | Configuração compartilhada de CORS, negociação de conteúdo e OpenAPI. |

Injetar dependências pelo construtor e manter os campos injetados como `final`. Usar identificadores em inglês e textos ao consumidor em português, incluindo mensagens de validação, erros de domínio e descrições do OpenAPI. Entidades e DTOs usam construtores e acessores explícitos, com a convenção Erudio para `equals` e `hashCode`. O projeto dispensa Lombok e comentários no código gerado. Toda classe Java deve ser declarada em nível superior, inclusive fixtures, configurações de teste e DTOs auxiliares. A proibição abrange classes internas, aninhadas estáticas e locais.

## Transações e consistência

- Injetar os serviços pelo tipo da interface. Anotar a classe de implementação com `@Service` e definir nela os limites transacionais. Leituras podem usar transações de somente leitura. Carregar a informação necessária ao DTO dentro do caso de uso, com `open-in-view: false`.
- Na confirmação do checkout, reavaliar os dados da revisão e persistir o pedido e as reservas físicas de forma consistente. Se a criação falhar, o estoque e o pedido devem refletir o resultado da transação.
- Processar o resultado do pagamento com transições que protejam o pedido de confirmações repetidas ou concorrentes. A aprovação efetiva confirma o pedido uma única vez. Falha ou expiração libera a reserva física associada sem liberar duas vezes nem invalidar uma confirmação já efetivada.
- A confirmação persistida autoriza os efeitos de expedição, fiscal, notificação e acesso digital. Repetir o processamento deve preservar o resultado anterior. Os planos micro definem a coordenação, as chaves de idempotência e a estratégia de concorrência.

## Configuração e logs

Usar `application.yml`, obter credenciais por variáveis de ambiente e configurar origens CORS por ambiente. Manter `ddl-auto: none`, `check_nullability: true` e `open-in-view: false`. O YAML de teste acompanha as configurações compartilhadas e usa a conexão do container nas suítes de persistência e HTTP.

Usar SLF4J com mensagens parametrizadas. Correlacionar operações com identificadores próprios do pedido ou da tentativa. Omitir segredos, tokens de carrinho, e-mails e endereços dos logs operacionais.

**Skills de referência** — `code-organization`, `code-style`, `spring-data-jpa`, `exception-handling` e `web-config`. [Preferências e convenções da API](../../../geek-shopping-api/AGENTS.md)
