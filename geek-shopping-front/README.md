# Geek Shopping Front

Loja em português do Brasil construída com Next.js App Router, TypeScript, TanStack Query, Zustand e Axios. A identidade visual usa a paleta amarela e cinza do MultiShop, com assets locais e crédito ao HTML Codex no rodapé.

## Executar localmente

Use Node.js 24 LTS e npm. Na pasta `geek-shopping-front`:

```powershell
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000). O navegador consulta `GET /api/product/v1`. O Next.js encaminha `/api` para `http://localhost:8080` por padrão. Para mudar o destino, copie `.env.example` para `.env.local` e configure `API_BACKEND_ORIGIN`. Um valor vazio permite usar o encaminhamento do próprio ambiente. Reinicie o servidor após a alteração.

## Páginas

| Rota        | Fluxo                                                                     |
| ----------- | ------------------------------------------------------------------------- |
| `/`         | Carrossel, navegação rápida e produtos em destaque                        |
| `/products` | Catálogo real, busca, faixa de preço, ordenação, grade, tabela e detalhes |
| `/cart`     | Quantidades, remoção e subtotal com persistência no navegador             |
| `/checkout` | Resumo do carrinho e revisão local dos dados de cobrança e entrega        |
| `/contact`  | Formulário de contato com validação local                                 |

O catálogo usa ícones ilustrativos nos cartões porque o contrato de produtos fornece nome, descrição e preço. Checkout e contato funcionam como demonstrações locais. A loja ainda depende de serviços para cálculo de frete, criação de pedidos, pagamentos e envio de mensagens. Os dados preenchidos nesses formulários ficam na página.

## Comandos

- `npm run typecheck` gera tipos de rotas e verifica o TypeScript.
- `npm run lint` executa ESLint.
- `npm test` executa Vitest.
- `npm run test:coverage` gera o relatório em `coverage/`.
- `npm run build` prepara o build de produção e `npm start` o serve na porta 3000.

Consulte [ARCHITECTURE.md](./ARCHITECTURE.md) para o fluxo entre as camadas. A skill [geeksh-visual](./.agents/skills/geeksh-visual/SKILL.md) reúne os tokens adotados e os critérios de revisão.
