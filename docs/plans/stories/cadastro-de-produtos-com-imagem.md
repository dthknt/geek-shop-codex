✅ Concluído · ⏳ Pendente · 🚧 Bloqueado · ⚪ Não se aplica

| Estado | Etapa | Data |
| --- | --- | --- |
| ✅ | Planejamento | 17/12/2026 20:38 |
| ✅ | Plano aprovado | 17/12/2026 20:44 |
| ✅ | Implementação do Backend | 18/12/2026 15:41 |
| ✅ | Implementação do Frontend | 18/12/2026 22:08 |
| ⏳ | Implementação dos testes de Backend | 17/12/2026 12:22 |
| ⏳ | Implementação dos testes de Frontend | 17/12/2026 12:22 |
| ⏳ | Implementação dos testes de Integração | 17/12/2026 12:22 |
| ⏳ | Agente de Code Review | 17/12/2026 12:22 |
| ⏳ | Agente de Review de Performance | 17/12/2026 12:22 |
| ⏳ | Agente de Review de Segurança | 17/12/2026 12:22 |
| ⏳ | Plano Implementado | 17/12/2026 12:22 |

# Cadastro de produtos com imagem

## Contexto

O CRUD da API já persiste nome, descrição e preço em MySQL. A Home consulta a API real e exibe os quatro primeiros itens retornados. Esta história acrescenta um formulário simples para cadastrar um produto com imagem. A Home passa a exibir os quatro cadastros mais recentes e oferece uma listagem paginada de todo o catálogo antes do rodapé.

- Revisão do plano — 2. Inclui a listagem paginada sob demanda na Home.
- Aprovação explícita da revisão 2 — registrada em 17/12/2026 20:44. O usuário respondeu “sim” à pergunta “Você aprova a revisão 2 do plano?”.
- Durante a implementação, o usuário definiu o limite adicional de 20 megapixels somados entre os quadros de cada imagem.
- Referências — [Macroplano](../macroplano-geek-shopping.md), [contrato da API](../../specs/backend/contrato-da-api.md), [modelo e migrações](../../specs/backend/modelo-de-dados-e-migracoes.md) e [requisitos da Home](../../specs/frontend/telas-e-modulos.md).

## Escopo

- API Spring Boot, migração da tabela `product`, formulário de criação no front Next.js, seção de recentes e seção **Todos os produtos** na Home.
- Cadastro pelo formulário e pela nova operação de upload disponíveis no ambiente local de desenvolvimento, sem login. Consultas e operações do contrato legado seguem disponíveis conforme a configuração vigente.
- Testes de back-end, de interface e de integração, seguidos pelos reviews previstos no fluxo.
- Fora da história ficam login, painel administrativo, edição ou substituição de imagem, exclusão pela interface, mudanças em `/products` ou no detalhe, busca e filtros na Home, categorias, atributos, SKUs, distinção entre produtos físicos e digitais, gestão manual de publicação e destaque, estoque, avaliações, carrinho e checkout. A história é um recorte da primeira etapa do macroplano.

## Regras de negócio

| Regra | Fonte |
| --- | --- |
| R1. O formulário reutiliza nome, descrição e preço com as validações atuais e exige uma imagem por novo cadastro. | Refinamento e [DTO atual](../../../geek-shopping-api/src/main/java/br/com/erudio/data/dto/ProductDTO.java). |
| R2. O conteúdo da imagem e o tipo do arquivo ficam na mesma linha da tabela `product`. JPEG, PNG e WebP estão sujeitos a dois limites por arquivo, 5 MB e 20 megapixels somados entre os quadros. | Refinamento da revisão 2 e limite adicional definido pelo usuário durante a implementação. |
| R3. A criação bem-sucedida disponibiliza o item imediatamente. A Home mostra até quatro produtos, dos mais novos para os mais antigos, pela ordem de criação. | Refinamento. |
| R4. Registros anteriores e registros criados pelo contrato JSON legado podem continuar sem imagem. Nesses casos, a Home usa a imagem padrão. | Compatibilidade do [contrato da API](../../specs/backend/contrato-da-api.md) e proposta apresentada no refinamento. |
| R5. A seção **Todos os produtos** inclui todo o catálogo, inclusive os quatro recentes, em páginas de 12 produtos. A primeira consulta ocorre quando a seção entra na área visível. As páginas seguintes são consultadas pela navegação **Anterior** e **Próxima**. Voltar à área visível por rolagem na mesma visita não repete a consulta. | Refinamento da revisão 2 e [contrato da API](../../specs/backend/contrato-da-api.md). |
| R6. Acima da listagem, **Última consulta** exibe a data e a hora locais do recebimento da última resposta bem-sucedida, inclusive ao trocar de página. A seção começa com o botão **Busca Avançada**, que abre `/products`. | Refinamento da revisão 2 e destino proposto para reaproveitar a busca existente. |

## Backend

1. Acrescentar, via Flyway, os campos de imagem e os dados necessários para ordenar os cadastros. Preservar IDs, valores e migrações aplicadas. Registrar a data de criação tanto no upload quanto no cadastro JSON legado e preservá-la nas atualizações. Ordenar pela data decrescente com desempate por ID decrescente. Posicionar os registros anteriores à migração, cuja data é desconhecida, depois dos datados.
2. Oferecer uma operação aditiva de criação com os campos existentes e o arquivo na mesma requisição. Validar tamanho e conteúdo antes de aceitar a imagem, independentemente do nome ou do tipo informado pelo cliente. Salvar dados e imagem em uma única operação, com feedback de validação conforme o contrato de erros da API.
3. Oferecer a leitura dos quatro produtos mais recentes para a Home. Retornar os dados do card e a referência da imagem, quando houver. Entregar o arquivo em resposta própria, com o tipo de conteúdo validado. Os bytes ficam fora das respostas JSON e das consultas de listagem.
4. Preservar operações e representações do CRUD atual, inclusive o array de `GET /api/product/v1` com preço numérico. Atualizações pelo contrato legado preservam a imagem cadastrada. Documentar as operações aditivas no OpenAPI.
5. Oferecer uma consulta paginada aditiva em HAL, com metadados e links de navegação, aplicando a paginação no banco. Reutilizar os dados de card, a referência de imagem e a ordenação determinística da consulta de recentes. A listagem paginada abrange todos os registros e mantém o conteúdo binário fora da consulta.

### Implementado

| Método e rota | Comportamento |
| --- | --- |
| `POST /api/product/v1/with-image` | Cadastro multipart no perfil `local`. A parte `product` contém JSON com nome, descrição e preço. A parte `image` contém o arquivo JPEG, PNG ou WebP de até 5 MB e 20 megapixels somados entre os quadros. Retorna `201` com `Location` apontando para a consulta do produto. |
| `GET /api/product/v1/recent` | Array JSON de até quatro cards, em ordem decrescente de criação e ID. Cada card inclui `imageUrl`, com valor nulo quando não há imagem. |
| `GET /api/product/v1/page?page=0` | Catálogo HAL paginado no banco, com 12 itens por página, `_embedded.products`, metadados e links. Usa a mesma ordenação dos recentes. A requisição pode explicitar `Accept: application/hal+json`. |
| `GET /api/product/v1/{id}/image` | Envia os bytes no tipo de mídia identificado no cadastro. Responde `404` quando não encontra imagem. |
| `GET /api/product/v1` | Preserva o array JSON e a ordem por ID. A leitura passa a selecionar somente os campos do contrato legado. |
| `POST /api/product/v1` e `PUT /api/product/v1/{id}` | O cadastro JSON grava a data de criação e o OpenAPI documenta o `Location` já enviado. O PUT usa MapStruct para atualizar nome, descrição e preço, preservando ID, data e imagem. |

Arquivos alterados em `geek-shopping-api`

- Configuração e migração — `pom.xml`, `src/main/resources/application.yml` e `src/main/resources/db/migration/V3__Add_Product_Image_And_Created_At.sql`.
- Em `src/main/java/br/com/erudio/`, persistência e dados — `model/Product.java`, `repository/ProductRepository.java`, `repository/projection/ProductImage.java`, `repository/projection/ProductSummary.java`, `data/dto/ProductDTO.java`, `data/dto/ProductCardDTO.java` e `mapper/ProductMapper.java`.
- Serviços e erros — `services/ProductService.java`, `services/impl/ProductServiceImpl.java`, `services/ProductCatalogService.java`, `services/impl/ProductImageReader.java`, `exception/InvalidProductImageException.java` e `exception/handler/CustomEntityResponseHandler.java`.
- Rotas e OpenAPI — `controllers/ProductCatalogController.java`, `controllers/ProductUploadController.java`, `controllers/docs/ProductCatalogControllerDocs.java`, `controllers/docs/ProductUploadControllerDocs.java` e `controllers/docs/ProductControllerDocs.java`.

Empacotamento em Windows com JDK 25, usando `.\mvnw.cmd -q clean package -DskipTests`. A primeira execução falhou na validação TLS do Maven Central. A execução final com os certificados confiáveis do Windows, incluindo o limite de 20 megapixels, teve código de saída 0. Os testes foram pulados. A API e o MySQL não foram iniciados nesta etapa. A cobertura HTTP, a migração e o OpenAPI gerado serão verificados na integração.

MapStruct e a documentação de `Location` foram alinhados após confirmação do usuário. O ajuste de `DB_PASSWORD` foi reservado para outra mudança.

## Frontend

1. Reutilizar os componentes de formulário e o cliente de API para coletar nome, descrição, preço e arquivo. Exibir o resultado do envio e associar erros aos campos pertinentes, inclusive os retornados pela API.
2. Conectar os cards de recentes da Home à sua consulta atualizada. Reutilizar a apresentação dos cards e os estados de carregamento, vazio e erro. Usar a imagem armazenada quando disponível e a imagem padrão quando o registro não tiver foto. Ao reabrir ou recarregar a Home após um cadastro, a consulta deve refletir o novo item.
3. Posicionar **Todos os produtos** imediatamente antes do rodapé. Iniciar a primeira consulta apenas quando a seção entrar na área visível. Manter a página carregada se o usuário sair da área e voltar. Usar **Anterior** e **Próxima** para carregar a página solicitada, com base nos metadados da API. Reutilizar os cards e exibir estados de carregamento, vazio e erro. Em caso de falha, manter a última página carregada como referência para os controles. Com a seção visível, oferecer nova tentativa para a página cuja consulta falhou.
4. No início da seção, incluir **Busca Avançada** com destino a `/products`. Acima dos resultados, exibir **Última consulta** em formato local. Exibir o horário a partir da primeira resposta bem-sucedida e mantê-lo enquanto a próxima resposta estiver pendente ou falhar.

### Implementado

- Na Home, os destaques consomem `GET /api/product/v1/recent`. A seção **Todos os produtos**, imediatamente antes do rodapé, consulta `GET /api/product/v1/page` com `Accept: application/hal+json` na primeira entrada na área visível e nas ações de paginação. O adaptador preserva metadados e links HAL. **Busca Avançada** aponta para `/products`.
- As vitrines exibem carregamento, vazio, erro e nova tentativa. A página e a data e hora da última resposta bem-sucedida são preservadas durante o carregamento e a falha. A nova tentativa solicita a página que falhou. Os cards exibem `imageUrl` do catálogo e usam a ilustração existente quando não há foto ou ela falha.
- Em desenvolvimento, a Home dá acesso a `/products/new`. A rota usa `POST /api/product/v1/with-image` com a parte JSON `product` e o arquivo `image`. A API exige o perfil `local`. O formulário exibe estado de envio, erros de campo ou gerais e confirmação de sucesso. A mutação invalida a consulta de recentes e a do catálogo legado. O artefato de produção registra status 404 em `/products/new`.
- Arquivos em `geek-shopping-front` — `app/(dashboard)/page.tsx`, `app/(dashboard)/products/new/page.tsx`, `app/core/models/catalog.ts`, `app/core/api/catalog.ts`, `app/core/api/httpClient.ts` e `hooks/useCatalog/useCatalog.ts`.
- Componentes e estilos — `components/feature/Home/Home.tsx`, `Home.module.css`, `AllProductsSection.tsx` e `CatalogProductGrid.tsx` na mesma pasta. `components/feature/ProductRegistration/ProductRegistration.tsx` e `ProductRegistration.module.css`. `components/ui/molecules/ProductCard/ProductCard.tsx` e `ProductCard.module.css`.
- Verificação final — `npm run typecheck`, `npm run lint` e `npm run build` retornaram código 0. Os testes e a execução em navegador com a API real ficam para as etapas previstas, incluindo visibilidade, tráfego, teclado, upload e responsividade.

## Testes

- Back-end — validações dos campos e do arquivo, criação, rejeição sem persistência parcial, leitura da imagem e regressão do CRUD legado. Verificar a ordem dos recentes com cadastros de ambos os fluxos, registros anteriores à migração e empate de datas. Verificar que editar um produto preserva sua posição na ordem de criação.
- Interface — preenchimento e envio do formulário, feedback de validação e sucesso, fotos e imagem padrão nos cards, carregamento, vazio e erro da Home.
- Integração — migrações em MySQL vazio e sobre V2 com dados legados. Exercitar o fluxo HTTP de cadastro, recuperação da imagem e leitura de recentes com MySQL em container. Verificar no front conectado à API real que um cadastro aparece na Home com a imagem enviada. Seguir as [rotinas do back-end](../../specs/backend/qualidade-e-testes.md) e [do front-end](../../specs/frontend/qualidade-e-testes.md).
- Integração em configuração não local — acessar diretamente a rota do formulário e enviar uma requisição direta à nova operação de upload. Ambos devem ficar indisponíveis e a tentativa de escrita não pode criar registro. Verificar que a Home ainda consulta os produtos e que a imagem já cadastrada continua acessível.
- Listagem paginada — no fluxo HTTP com MySQL, verificar metadados, navegação e ordem estável com mais de 12 registros, incluindo os mais recentes e os registros sem foto. No adaptador do front, verificar a preservação de metadados e links com uma resposta HAL representativa. Na interface, verificar a visibilidade, a ausência de nova requisição ao voltar à seção, os limites de navegação, a atualização do horário no sucesso, o estado vazio e o destino de **Busca Avançada**. Simular falha ao abrir a página 2 com a página 1 já carregada e verificar que a nova tentativa consulta a página 2. Com front e API juntos, verificar pela rede que a consulta paginada só começa quando a seção entra na área visível.

## Riscos

- As imagens aumentam o volume armazenado no MySQL. Limitar o upload e excluir o conteúdo binário das consultas de listagem e das respostas JSON.
- A consulta de recentes e a consulta paginada têm momentos diferentes. Verificar a listagem pelo tráfego da própria operação paginada, inclusive ao entrar na seção pela segunda vez.
- O cadastro sem login depende da configuração de ambiente. Verificar que tanto o formulário quanto a nova operação de escrita ficam restritos ao ambiente local.
- A verificação da migração e do fluxo HTTP depende de Docker e MySQL em container.

## Pontos em aberto

- Definir na etapa de back-end os caminhos das operações aditivas e a configuração de ambiente. Confirmar no OpenAPI e na integração que o contrato legado foi preservado.

## Critérios de aceite

1. No ambiente local, o usuário preenche nome, descrição e preço, anexa uma imagem válida e recebe a confirmação do cadastro. Os dados e o conteúdo recuperável da imagem pertencem ao mesmo registro de `product`. (R1, R2)
2. A API recusa no novo fluxo imagem ausente, acima do limite ou de formato inválido. A interface informa o erro aplicável e a rejeição não cria produto nem imagem. (R1, R2)
3. Após cadastrar um item, a Home consultada novamente mostra o produto com a imagem enviada. Com cinco ou mais registros, exibe apenas os quatro mais recentes, em ordem decrescente e estável para os dois fluxos de criação. Uma atualização de produto não altera sua ordem de criação. (R3)
4. Produtos legados preservam IDs e valores após a migração. Quando um deles aparece na Home sem foto, recebe a imagem padrão. O CRUD JSON existente continua funcional e atualizações desses campos preservam uma foto já cadastrada. (R4)
5. Fora do ambiente local, o formulário e a nova operação de upload ficam indisponíveis. A Home continua consultando o catálogo real.
6. Em uma visita que abre a Home com **Todos os produtos** fora da área visível, a API recebe a consulta de recentes e só recebe a primeira consulta paginada quando a seção entra na área visível. Sair da seção e voltar por rolagem mantém a página carregada sem repetir a consulta. (R5)
7. Com mais de 12 produtos, a primeira página contém 12 itens, inclusive os recentes. **Próxima** e **Anterior** navegam entre as páginas e ficam indisponíveis nos respectivos limites. A última página exibe os itens restantes, e os cards usam as imagens do catálogo ou a imagem padrão. (R4, R5)
8. A seção fica imediatamente antes do rodapé. No início dela, **Busca Avançada** leva a `/products`. Acima dos resultados, **Última consulta** mostra data e hora locais da última resposta bem-sucedida. O horário aparece no primeiro sucesso, atualiza ao receber outra página com sucesso e permanece durante espera ou falha. Uma resposta vazia apresenta o estado vazio. Se a página 2 falhar após o carregamento da página 1, os controles continuam referenciando a página 1 e a nova tentativa solicita a página 2. (R5, R6)

## Resultados dos reviews

- Planejamento, 17/12/2026 12:27 — `tech-debt-reviewer`. Revisão documental do plano contra o contrato da história, o macroplano e as specs aplicáveis. A listagem anterior registrou a ausência da história antes da criação. A comparação Git ficou indisponível por falha de execução no ambiente. O agente revalidou as duas correções e não identificou novas lacunas nos trechos alterados. A verificação desta etapa foi documental.
- Planejamento da revisão 2, 17/12/2026 20:38 — `tech-debt-reviewer`. Passe documental sobre a paginação sob demanda, com a revisão 1 como referência textual. A comparação Git ficou indisponível por falha de execução no ambiente. Os dois achados foram corrigidos e revalidados.
- Plano aprovado, 17/12/2026 20:44 — `tech-debt-reviewer`. Passe documental da revisão 2 contra o contrato, o escopo e os critérios de aceite. A comparação Git ficou indisponível por falha de execução no ambiente. O parecer foi favorável ao registro da aprovação, com uma lacuna de cobertura de baixa severidade em P5.

- Implementação do Backend, 18/12/2026 15:41 — `tech-debt-reviewer`. Revisão estática dos arquivos alterados. O Git ficou indisponível por falha de execução. O agente revalidou B1 e B2 e conferiu o limite final de 20 megapixels.

- Implementação do Frontend, 18/12/2026 22:08 — `tech-debt-reviewer`. Revisão estática da implementação, com comparação Git indisponível por falha no ambiente. F1 foi corrigido e revalidado por inspeção. F2 foi registrado como tolerável para a etapa.

## Alertas e débitos técnicos

- F1 · `geek-shopping-front/components/feature/Home/AllProductsSection.tsx:15` · média · precisava corrigir. A troca de estado removia ou desabilitava o botão acionado e podia perder o foco de teclado. Manter a lógica inicial simplificava a troca de estados e deixava o usuário sem referência de foco. Corrigido e revalidado com foco em uma região persistente durante as ações manuais.
- F2 · `geek-shopping-front/app/core/models/product.ts:5` · baixa · tolerável. Preços acima da precisão numérica do JavaScript podem ser arredondados nos cards mesmo que o upload envie o decimal com exatidão. Manter o contrato numérico preserva a compatibilidade da API e deixa a exibição sujeita a arredondamento em valores muito altos. Para corrigir, fornecer o decimal exato na leitura aditiva e formatá-lo preservando a precisão.

- B1 · `geek-shopping-api/src/main/java/br/com/erudio/services/impl/ProductImageReader.java:56` · média · precisava corrigir. Ler apenas as dimensões reduzia o custo de validação e permitia aceitar arquivos truncados. Corrigido e revalidado com leitura por quadro e orçamento acumulado de 20 megapixels.
- B2 · `geek-shopping-api/src/main/java/br/com/erudio/controllers/docs/ProductUploadControllerDocs.java:21` · baixa · tolerável. As anotações iniciais eram mais curtas e deixavam lacunas nas respostas de erro. Corrigido e revalidado nas declarações. A integração conferirá o OpenAPI gerado.

- P1 · `docs/plans/stories/cadastro-de-produtos-com-imagem.md:45` · média · precisava corrigir. A regra anterior permitia interpretar a recência de forma diferente nos cadastros JSON e com upload. Manter o texto daria flexibilidade à persistência e poderia excluir itens recém-criados dos primeiros resultados. Corrigido e revalidado com data de criação para ambos os fluxos, desempate e cobertura da ordem após edição.
- P2 · `docs/plans/stories/cadastro-de-produtos-com-imagem.md:60` · média · precisava corrigir. A restrição local não tinha um cenário integrado explícito. Manter a matriz mais curta deixaria sem cobertura o acesso direto e a continuidade das leituras públicas. Corrigido e revalidado com cenário fora do ambiente local para formulário, upload, ausência de persistência, Home e leitura de imagem.
- P3 · `docs/plans/stories/cadastro-de-produtos-com-imagem.md:57` · média · precisava corrigir. A recuperação de erro não especificava a página da nova tentativa. Manter a redação daria flexibilidade à implementação e permitiria repetir a página errada. Corrigido e revalidado com preservação da última página carregada e nova tentativa da página que falhou.
- P4 · `docs/plans/stories/cadastro-de-produtos-com-imagem.md:66` · baixa · tolerável. A matriz da interface não previa verificar os links HAL no adaptador. Manter a matriz mais curta deixaria essa parte do contrato sem evidência. Corrigido e revalidado com teste previsto para metadados e links em uma resposta HAL representativa.
- P5 · `docs/plans/stories/cadastro-de-produtos-com-imagem.md:66` · baixa · tolerável. A matriz prevê atualizar o horário no sucesso e deixa implícita a verificação de que o valor permanece durante espera ou falha, já exigida pelo critério 8. Manter a matriz concisa evita repetir o critério e deixa essa asserção sem indicação explícita no cenário de teste. Sugestão para os testes de interface — verificar a retenção do horário durante a transição e a falha da página 2.
