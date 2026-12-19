# Erudio — ponto de retomada

O Codex confirmou `erudio@erudio-marketplace` instalado e habilitado pela configuração local. 
O App Server carregou as 11 skills no workspace do GeekShopping, incluindo `complete-story`, 
e não as encontrou na consulta fora do workspace. 
O [README](../../erudio/README.md) descreve o fluxo e o [contrato da história](../../erudio/skills/implement-story/STORY-CONTRACT.md) define seus estados e critérios.

## Pendências

- [x] **Testar o fechamento interativo no Codex.** A história [`teste-fechamento-erudio`](stories/teste-fechamento-erudio.md) cobriu a lacuna, o comando responsável, o mapeamento dos critérios e o débito DT-01. A recusa manteve `Plano Implementado` pendente. Após corrigir DT-01 e obter confirmação explícita, a verificação final passou com 12 checagens, incluindo `Plano Implementado` concluído e a seção `Fechamento`. A sugestão de próxima entrega foi **Catálogo e detalhe**, conforme o [macroplano](macroplano-geek-shopping.md).
- [x] **Adaptar os quatro revisores para o Codex.** Os perfis `code-reviewer`, `perf-reviewer`, `security-reviewer` e `tech-debt-reviewer` foram convertidos para TOML em [`erudio/agents/`](../../erudio/agents/) e registrados na [configuração do projeto](../../.codex/config.toml). O Codex expôs os quatro perfis como opções de delegação. O CLI executou os perfis de código e débitos sobre a história de teste. Em 16/12/2026, o cache instalado do Erudio recebeu as skills atualizadas e os 13 arquivos de skills e referências foram conferidos por hash.
- [x] **Verificar o comportamento dos revisores.** Os quatro perfis nativos revisaram o mesmo diff delimitado em [`teste-revisores-erudio`](stories/teste-revisores-erudio.md). Os relatórios e achados foram registrados. A auditoria de débitos funcionou por caminho e por história, e o diff e a tabela de estados permaneceram intactos durante a revisão. No cenário Auto, o achado alto REV-05 interrompeu o fluxo antes da auditoria de débitos e da atualização de estado. O fluxo retomou após a decisão explícita do usuário. A comparação Git, os seis casos executados e as revisões nativas confirmaram a correção.

A [verificação automatizada](checks/verify-erudio-closure.ps1) pode conferir o cenário antes da confirmação, em modo `Pending`, e após a confirmação, em modo `Closed`.
