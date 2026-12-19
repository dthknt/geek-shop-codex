# Arquitetura e convenções

| Local | Responsabilidade |
| --- | --- |
| `app/(dashboard)/` | Rotas da loja, páginas finas e layout que compõe o `StoreShell` |
| `components/feature/<Name>/` | Composição das telas, interação e subcomponentes do fluxo |
| `components/ui/atoms/` e `components/ui/molecules/` | Primitivas e composições reutilizáveis com dados e ações recebidos por props |
| `hooks/use<Thing>/` | Consultas, mutações e fachadas de estado compartilhado quando necessárias |
| `app/core/api/` e `app/core/models/` | Cliente HTTP, operações por recurso, adaptação de representações da API e tipos usados pela aplicação |
| `app/store/modules/<scope>/` | Estado de interface compartilhado, organizado por escopo |
| `styles/tokens/` e `public/` | Variáveis de design por categoria e assets locais |

As páginas compõem features. As features usam UI e hooks. Os hooks chamam operações tipadas da camada de dados ou acessam stores de interface. O cliente HTTP e os modelos ficam abaixo dessa composição. A UI reutilizável recebe callbacks e propriedades, mantendo navegação comercial e mutações nas features ou nos hooks.

Manter layouts e páginas como componentes de servidor onde possível. Colocar a fronteira cliente no provider e nas partes que usam hooks de cliente, eventos ou APIs do navegador. O shell compartilhado centraliza cabeçalho, navegação e rodapé.

Usar PascalCase para componentes, identificadores em inglês e textos de interface em pt-BR. Colocar componente, CSS Module e subcomponentes na pasta da feature. Expor a entrada pública da feature em `index.ts`. Componentes compartilhados podem usar import direto. Colocar testes próximos ao código em `__test__/`. [Arquitetura atual](../../../geek-shopping-front/ARCHITECTURE.md)
