# Erudio

O Erudio organiza a entrega de histórias do GeekShopping, da definição do escopo ao fechamento com evidências. Cada história fica em `docs/plans/stories/<slug>.md` e segue o [contrato compartilhado](skills/implement-story/STORY-CONTRACT.md).

## Ativação no Codex

O projeto usa o marketplace local [`erudio-marketplace`](.agents/plugins/marketplace.json). A [configuração do projeto](../.codex/config.toml) aponta para o diretório local `erudio` e habilita `erudio@erudio-marketplace` em sessões confiáveis do workspace. Em outra cópia do projeto, ajuste `marketplaces.erudio-marketplace.source` para o caminho absoluto do diretório `erudio`. [Ativação de plugins por projeto](https://developers.openai.com/plugins/build/plugins#enable-or-disable-a-plugin-for-a-repo)

Confira o marketplace com `codex plugin marketplace list`. Em uma sessão nova do Codex, use o seletor `$` para escolher a skill Erudio pelo nome exibido. Os identificadores com `/` abaixo são a referência para clientes que oferecem essa sintaxe. [Skills do Codex](https://learn.chatgpt.com/docs/build-skills#how-chatgpt-and-codex-use-skills)

## Fluxo e skills

Comece com `implement-story`. Cada etapa recebe o slug ou o caminho da história. Sem argumento, a skill usa a única história aberta ou pede que você escolha quando houver mais de uma. O planejamento e o fechamento pedem confirmação explícita. Cada etapa sugere a próxima e aguarda nova invocação, inclusive no modo Auto.

| Comando | O que entrega |
| --- | --- |
| [`/erudio:implement-story`](skills/implement-story/SKILL.md) | Confirma o escopo e grava o plano da história em pt-BR |
| `/erudio:implement-story aprovar <slug>` | Registra a aprovação explícita da versão apresentada |
| [`/erudio:dev-backend`](skills/dev-backend/SKILL.md) | Implementa e empacota o backend |
| [`/erudio:dev-frontend`](skills/dev-frontend/SKILL.md) | Implementa e valida a vitrine conforme o contrato da API |
| [`/erudio:dev-unit-tests`](skills/dev-unit-tests/SKILL.md) | Testa regras, serviços, mapeadores e consultas customizadas do backend |
| [`/erudio:dev-ui-tests`](skills/dev-ui-tests/SKILL.md) | Testa adapters, hooks, stores e componentes da vitrine |
| [`/erudio:dev-integration-tests`](skills/dev-integration-tests/SKILL.md) | Testa fluxos HTTP com MySQL descartável e as jornadas web aplicáveis |
| [`/erudio:agent-code-review`](skills/agent-code-review/SKILL.md) | Solicita revisão de código e registra achados |
| [`/erudio:agent-perf-review`](skills/agent-perf-review/SKILL.md) | Solicita revisão de performance e registra achados |
| [`/erudio:agent-security-review`](skills/agent-security-review/SKILL.md) | Solicita revisão de segurança e registra evidências sanitizadas |
| [`/erudio:complete-story`](skills/complete-story/SKILL.md) | Vincula critérios às evidências, confirma o encerramento e sugere a próxima história |
| [`/erudio:agent-tech-debt`](skills/agent-tech-debt/SKILL.md) | Audita débitos no fim de uma etapa ou por chamada avulsa, com história, arquivo ou diretório |

## Estados e alertas

| Estado | Significado |
| --- | --- |
| ✅ | Etapa verificada e concluída |
| ⏳ | Etapa pendente, com falha ou esperando a resolução de um achado |
| 🚧 | Etapa bloqueada por dependência externa, com motivo e condição de retomada logo abaixo da tabela |
| ⚪ | Etapa fora do escopo, com justificativa no planejamento ou decisão explícita do usuário |

Cada skill atualiza apenas a linha da própria etapa, com a data local do sistema quando o estado muda. A auditoria de débitos roda antes de concluir cada etapa e registra o resultado, sem linha própria. Um achado de severidade alta interrompe o fluxo e requer resposta explícita, inclusive no modo Auto. Achados médios e baixos aparecem nos resumos. Débito técnico novo só pode ficar em aberto após o fechamento com aceitação explícita registrada.

## Agentes e requisitos

| Agente | Revisão |
| --- | --- |
| [`code-reviewer`](agents/code-reviewer.toml) | Correção, contrato, specs e convenções |
| [`perf-reviewer`](agents/perf-reviewer.toml) | Banco, payloads, requisições e renderização |
| [`security-reviewer`](agents/security-reviewer.toml) | Validação, autorização, exposição de dados e segredos |
| [`tech-debt-reviewer`](agents/tech-debt-reviewer.toml) | Manutenção e antipráticas |

- O Codex carrega os quatro agentes pela [configuração do projeto](../.codex/config.toml). Cada skill seleciona seu agente pelo nome. Os perfis herdam as permissões da sessão e instruem os revisores a fazer apenas inspeção local. Para impor somente leitura via sandbox, selecione esse modo na sessão que delega. A sessão principal registra os relatórios na história. Quando o agente de débito estiver indisponível, a auditoria obrigatória ao fim da etapa usa o passe local do contrato. [Subagentes no Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- As skills de implementação e testes consultam os plugins locais `erudio-spring-boot` e `erudio-frontend`, as instruções dos subprojetos e as [specs do GeekShopping](../docs/specs/).
- Backend usa JDK 25 e o Maven Wrapper. Frontend usa Node.js 24 e npm. Os testes integrados da API precisam de Docker e Testcontainers com MySQL 8.4. As jornadas web aplicáveis usam Playwright com Chromium e serviços de teste isolados.
- Git permite limitar a revisão ao diff da história. Quando o histórico está indisponível, a revisão usa os arquivos registrados na história e explicita a falta de comparação.
