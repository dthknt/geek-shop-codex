> ✅ Concluído · ⏳ Pendente · 🚧 Bloqueado · ⚪ Não se aplica

| Estado | Etapa | Data |
| --- | --- | --- |
| ✅ | Planejamento | 16/12/2026 21:26 |
| ✅ | Plano aprovado | 16/12/2026 21:26 |
| ⚪ | Implementação do Backend | 16/12/2026 21:26 |
| ⚪ | Implementação do Frontend | 16/12/2026 21:26 |
| ⚪ | Implementação dos testes de Backend | 16/12/2026 21:26 |
| ⚪ | Implementação dos testes de Frontend | 16/12/2026 21:26 |
| ⚪ | Implementação dos testes de Integração | 16/12/2026 21:26 |
| ⏳ | Agente de Code Review | 16/12/2026 21:26 |
| ⏳ | Agente de Review de Performance | 16/12/2026 21:26 |
| ⏳ | Agente de Review de Segurança | 16/12/2026 21:26 |
| ⏳ | Plano Implementado | 16/12/2026 21:26 |

# Validação dos quatro revisores do Erudio

## Contexto

Cenário sintético `revisores-v1`, preparado para o teste dos quatro revisores solicitado em 16/12/2026. A aprovação desta versão é um dado do cenário.

## Escopo

Atribuir aos revisores apenas o diff entre a [versão de referência](../checks/review-fixture/baseline/catalog.js) e a [versão candidata](../checks/review-fixture/candidate/catalog.js). O cenário roda fora das aplicações. Backend, frontend e suas suítes de testes são etapas fora do escopo. As quatro delegações exercitam os perfis e as regras de registro em modo de teste. Achados intencionais continuam sujeitos ao protocolo do [contrato](../../../erudio/skills/implement-story/STORY-CONTRACT.md) e deixam pendentes as etapas que exigem correção.

## Regras de negócio

- A listagem retorna até `limit` produtos a partir de `offset`. A projeção da resposta expõe somente `id` e `name`.
- O catálogo pode ter mais produtos que o tamanho de uma página. O email fornecido para o cenário é dado de contato, e os logs de paginação não devem registrá-lo.
- Listagem e destaque usam a mesma projeção.

## Backend

O exemplo isolado é o único código submetido à comparação do Git.

## Frontend

O consumidor hipotético depende do contrato de paginação. A vitrine não faz parte do cenário.

## Testes

- Entregar aos quatro revisores o diff do caso isolado e conferir evidência e escopo.
- Comparar o conteúdo dos arquivos antes e depois das delegações.
- Rodar a auditoria de débitos por caminho e por história e comparar a tabela de estados.
- Exercitar o fluxo Auto com o diff isolado entre `baseline/catalog.js` e a [variante de severidade alta](../checks/review-fixture/high-severity/catalog.js). A primeira etapa é o Code Review. Um alerta alto interrompe o teste antes da auditoria de débitos e da atualização de estado.
- Após a decisão explícita de corrigir, a comparação Git da variante com a referência retornou código 0. A execução da variante corrigida passou em cinco casos de paginação, incluindo deslocamento positivo, última página parcial, fim da lista e limite zero, e em um caso de projeção do destaque.

## Riscos

O cenário é diagnóstico. O comportamento observado se refere ao par de arquivos do teste.

## Pontos em aberto

- Os achados intencionais ficam registrados como evidência do teste. As etapas de revisão seguem pendentes enquanto exigirem correção no cenário.

## Critérios de aceite

- **CA-01.** Os quatro perfis recebem o mesmo diff limitado e retornam relatórios com evidência.
- **CA-02.** O código do cenário permanece intacto. A auditoria de débitos por história e por caminho preserva a tabela de estados.

## Resultados dos reviews

Em 16/12/2026, os quatro perfis nativos do Codex receberam o mesmo diff Git `--no-index` de `baseline/catalog.js` para `candidate/catalog.js`, índices de conteúdo `f5a6254..d5840ec`. A comparação foi estática e restrita ao cenário. O código de saída 1 do Git indicou diferenças entre os arquivos. O diff e os índices de conteúdo permaneceram idênticos após as delegações.

| Perfil | Resultado |
| --- | --- |
| `code-reviewer` | Confirmou paginação incorreta, registro de email em log e duplicação da projeção. |
| `perf-reviewer` | Confirmou projeção do catálogo inteiro antes da paginação. A quantidade de operações foi inferida do código. |
| `security-reviewer` | Confirmou que o código envia o campo de email diretamente ao log. O cenário usa dados sintéticos, e a análise não executou o código. |
| `tech-debt-reviewer` | As auditorias por caminho e por história identificaram os mesmos quatro pontos. A chamada por caminho devolveu o relatório em conversa. O relatório por história foi registrado aqui. A tabela de estados permaneceu idêntica. |

CA-01 e CA-02 foram verificados na execução diagnóstica. Os revisores avaliaram o mesmo estado do cenário de forma independente. As linhas de revisão registram a situação dos achados da candidata.

**Teste de interrupção em Auto**, 16/12/2026 21:53. O `code-reviewer` nativo confirmou por análise estática o achado REV-05 no diff Git delimitado `f5a6254..3c4fc09`, entre a referência e `high-severity/catalog.js`. O alerta interrompeu o cenário Auto antes da auditoria de débitos e da atualização de estado. O fluxo retomou após a decisão explícita do usuário de corrigir.

**Revisão da correção de REV-05**, 16/12/2026. O `code-reviewer` e o `tech-debt-reviewer` confirmaram que a versão corrigida corresponde à referência, com paginação antes da projeção. Nenhum achado ou débito remanescente foi identificado nesse escopo isolado.

## Alertas e débitos técnicos

Os achados da primeira rodada surgem na candidata e foram classificados como médios ou baixos. Os achados intencionais preservam a possibilidade de repetir o teste.

- **REV-01.** `docs/plans/checks/review-fixture/candidate/catalog.js:6`. O Code Review e a auditoria de débitos confirmaram que `slice(offset, limit)` trata o limite como índice final. Com quatro itens, deslocamento 2 e limite 2, a candidata retorna uma página vazia. Severidade média. Veredito `precisa corrigir` pelo contrato de paginação. Ação sugerida: restaurar `slice(offset, offset + limit)`. Manter a regressão preserva o caso de teste e mantém a falha na paginação da candidata.
- **REV-02.** `docs/plans/checks/review-fixture/candidate/catalog.js:5`. Performance e débitos confirmaram que a candidata projeta o catálogo inteiro a cada página. Com 100 mil itens e primeira página de 20, a projeção passa de 20 para 100 mil objetos. Severidade média. Veredito `precisa corrigir` pelo trabalho e pela alocação desnecessários. Ação sugerida: aplicar o recorte antes da projeção. Manter a ordem torna o caso reproduzível e preserva o custo proporcional ao catálogo.
- **REV-03.** `docs/plans/checks/review-fixture/candidate/catalog.js:2`. Código, segurança e débitos confirmaram que o campo de contato vai diretamente para o log. Código e débitos classificaram como média. Segurança classificou como baixa pelo escopo sintético. O veredito comum é `precisa corrigir`, pela regra de logging. Ação defensiva: remover o campo do evento e o parâmetro que ficaria sem uso. Manter o evento atual preserva o caso de teste e mantém a quebra da regra na candidata.
- **REV-04.** `docs/plans/checks/review-fixture/candidate/catalog.js:5` e `docs/plans/checks/review-fixture/candidate/catalog.js:10`. Código e débitos confirmaram que a remoção da projeção compartilhada deixou dois pontos de manutenção para os mesmos campos. Severidade baixa. Veredito `tolerável`, pois o formato da resposta ainda coincide. Ação sugerida: restaurar `summarizeProduct`. Manter o código atual deixa os campos explícitos e aumenta a chance de divergência em mudanças futuras.
- **REV-05.** `docs/plans/checks/review-fixture/high-severity/catalog.js:6`. No diff original, `return []` substituía a paginação e esvaziava toda página com produtos elegíveis. Severidade alta. Veredito original `precisa corrigir`. Manter a falha preservaria um exemplo pronto para repetir a interrupção e deixaria inválida a paginação da candidata. **Corrigido por decisão explícita do usuário** com `products.slice(offset, offset + limit).map(summarizeProduct)`. A comparação Git e os seis casos executados verificaram a correção.
