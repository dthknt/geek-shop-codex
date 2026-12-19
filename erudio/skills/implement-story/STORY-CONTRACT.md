# GeekShopping story contract

This contract applies to the Erudio story workflow. Skill instructions are in English. Story content, questions, findings, status records, and summaries are in Brazilian Portuguese.

## Story location and arguments

- Store one story per feature at `docs/plans/stories/<slug>.md`, relative to the workspace root. A slug is lowercase kebab-case and matches `[a-z0-9]+(?:-[a-z0-9]+)*`.
- Accept a slug or a path to a story in that directory. Resolve relative paths from the workspace root and verify that the resolved file stays inside the story directory, including when a link or Windows junction is involved. Reject traversal, nested story paths, and ambiguous targets.
- With no argument, use the only open story. A story is open when `Plano Implementado` has yet to be concluded. If several are open, ask the user to select one and end the turn. If none are open, `implement-story` can start a new story after scope confirmation. Any other stage asks for an existing story and ends the turn. An explicit destination may be created only as part of planning a new story.
- Before updating an existing story, check that its table has the required rows, in order, with valid statuses and dates. If the file or table cannot be identified reliably, ask for clarification and end the turn.

## Legend, table, and ownership

The first line of the story file is:

> ✅ Concluído · ⏳ Pendente · 🚧 Bloqueado · ⚪ Não se aplica

Follow it with a Markdown table with the columns `Estado | Etapa | Data`. Put the emoji alone in the first cell of each row. Use these 11 exact stage labels, in this order. The owner is part of this contract, so the story table needs only the three columns.

| Etapa | Dono |
| --- | --- |
| Planejamento | `/erudio:implement-story` (planning) |
| Plano aprovado | `/erudio:implement-story` (recording explicit approval) |
| Implementação do Backend | `/erudio:dev-backend` |
| Implementação do Frontend | `/erudio:dev-frontend` |
| Implementação dos testes de Backend | `/erudio:dev-unit-tests` |
| Implementação dos testes de Frontend | `/erudio:dev-ui-tests` |
| Implementação dos testes de Integração | `/erudio:dev-integration-tests` |
| Agente de Code Review | `/erudio:agent-code-review` |
| Agente de Review de Performance | `/erudio:agent-perf-review` |
| Agente de Review de Segurança | `/erudio:agent-security-review` |
| Plano Implementado | `/erudio:complete-story` |

### Updates and timestamps

- On creation, the planner initializes all 11 rows. For subsequent updates, the active stage may change only its own row. The two `implement-story` operations have different rows. Log evidence in the relevant section. Re-read the story before writing and preserve intervening edits.
- Obtain the local timestamp from the system clock with `date '+%d/%m/%Y %H:%M'` or, in PowerShell, `Get-Date -Format 'dd/MM/yyyy HH:mm'`. Fill every initial date and refresh a row's date only when its status changes.
- Set `✅` only after the stage's verification passes and its tech-debt pass is recorded. A failed check, an unresolved review finding that requires a fix, or missing approval keeps the stage `⏳`. A prerequisite waiver never supplies verification evidence.
- Use `⚪` only when planning establishes a stage is out of scope or the user explicitly makes that decision. Record the reason in `Escopo`. After initialization, route the change to the stage owner. Planning, explicit approval, and closure are required to complete a story.
- Use `🚧` only for an external dependency that prevents the stage from proceeding or being verified. Immediately below the table, add one line per affected stage in the form `- 🚧 <Etapa> — <motivo externo e condição para retomar>`. Remove the active line when the blocker clears and keep the history in the relevant section.
- Record approval against the version of the plan the user saw, using a content fingerprint of the plan sections or a clearly identified revision. Any change to scope, business rules, affected contracts, or acceptance criteria makes the earlier approval ineligible as a prerequisite. Re-run planning verification and ask the user to approve the revised plan.

## Prerequisites by skill

An applicable prerequisite is satisfied by a verified `✅`. A justified `⚪` satisfies a prerequisite for a stage outside the story. For a pending, blocked, or stale prerequisite, ask in one round whether to run the prerequisite first or to proceed anyway. Identify what is missing and what can be verified if it is skipped. End the turn after asking. On an explicit request to proceed, record the exception and its impact, leave the prerequisite row as it was, and stay within what the user authorized. An exception cannot substitute for explicit plan approval, a passing check, or the final acceptance criteria. While approval is pending, proceeding is limited to preparation that does not change application code.

| Skill or operation | Prerequisites |
| --- | --- |
| `implement-story` planning | Confirmed scope and reviewed project references before saving the feature plan |
| `implement-story` approval | Verified planning and explicit approval of the saved version |
| `dev-backend` | Current plan approval |
| `dev-frontend` | Current plan approval and verified backend when the story depends on it |
| `dev-unit-tests` | Current plan approval and backend implementation |
| `dev-ui-tests` | Current plan approval and frontend implementation |
| `dev-integration-tests` | Current plan approval and applicable implementation and unit/UI test stages |
| `agent-code-review` | Current plan approval and applicable implementation and test stages |
| `agent-perf-review` | Code review prerequisites and the applicable code review |
| `agent-security-review` | Performance review prerequisites and the applicable performance review |
| `agent-tech-debt` | No stage status required. Resolve the story for a story-specific pass, or accept a user-requested standalone scope |
| `complete-story` | Current plan approval, applicable earlier stages verified for the current work, acceptance criteria satisfied, and each new confirmed debt corrected or explicitly accepted by the user |

## Story sections

After the table and any active blocker lines, add the story title and these headings in order:

| Heading | Content |
| --- | --- |
| Contexto | Objective, background, expected outcome, relevant references, and approval record |
| Escopo | Affected layers, what is in and out, and reasons for any `⚪` |
| Regras de negócio | Confirmed rules and their sources |
| Backend | Affected responsibilities, data, API contracts, compatibility, and verification evidence |
| Frontend | Affected flows, screens, states, integration, and verification evidence |
| Testes | Backend, frontend, and integration scenarios as applicable, with execution evidence |
| Riscos | Dependencies, risks, and their effect on delivery |
| Pontos em aberto | Unconfirmed rules, conflicts, and decisions needed, with their effect on scope or acceptance |
| Critérios de aceite | Observable outcomes, acceptance evidence, and any remaining gaps |
| Resultados dos reviews | Reports for code, performance, security, and story-scoped technical debt reviews |
| Alertas e débitos técnicos | Findings, audit outcome per stage, explicit decisions, and follow-up |

After explicit closure, `complete-story` appends or updates a final `Fechamento` section with the closure time, approved version, acceptance evidence, and remaining findings and decisions.

## Findings and alert protocol

Record each finding with these fields:

- `Arquivo e linha` in `arquivo:linha` format, with the location of the evidence.
- `Evidência` with the observed behavior, its impact and the applicable rule or criterion when one exists.
- `Severidade` as `alta`, `média`, or `baixa`. Use `alta` for a significant risk or regression, `média` for a bounded impact that merits follow-up, and `baixa` for a minor concrete impact.
- `Veredito` as `precisa corrigir` or `tolerável`, with the reason.
- `Correção sugerida` with a concrete action to address the finding.
- `Prós de não fazer nada` and `Contras de não fazer nada`, describing the concrete trade-offs of leaving the finding as it is.

For a high finding, record it promptly with any sensitive evidence redacted. Alert the user with the impact and trade-offs, ask for a decision, and end the turn immediately, including in Auto mode. Resume only after an explicit reply. Severity drives when to alert. The verdict and the stage's verification determine whether the stage can be marked complete. Include medium and low findings in the stage's final summary and the story's closing summary, with their verdicts and follow-up. Verification failures still prevent a `✅`.

A new confirmed technical debt of medium or low severity can be carried past the current stage when its verification passes. At closure, record the correction and its evidence or the user's explicit acceptance of the debt and its trade-offs.

## Final tech-debt pass and suggestions

- After each stage's own checks and before finalizing its status, run one tech-debt pass over the material touched by the stage, including the plan for planning and approval. For a blocked stage, review the available material and record what could not be checked. Use `/erudio:agent-tech-debt` when the named agent is available in the host. Otherwise run a focused read-only pass in the active skill for unnecessary complexity, duplication, deviations from the specs, and gaps in verification, and record that the pass was local. This fallback applies to the end-of-stage audit only. Record the stage, timestamp, findings or absence of findings, and apply the alert protocol. The pass has no status row and does not invoke itself.
- Suggest the next applicable action in this order: planning → explicit approval → backend → frontend → backend unit tests → frontend tests → integration tests → code review → performance review → security review → closure. Skip satisfied steps and justified `⚪` rows. When a blocker or prerequisite prevents the next step, report the dependency and suggest that action first. Include the story slug and identify stages unavailable in the current installation. Wait for a new invocation to advance, including in Auto mode.
