# Geek Shopping

Projeto de uma loja virtual em português do Brasil. 
A vitrine em Next.js exibe o catálogo mantido pela API em Spring Boot, que armazena os produtos no MySQL. 
O carrinho é mantido no navegador.

| Módulo | Responsabilidade | Documentação |
| --- | --- | --- |
| `geek-shopping-api` | Cadastro, consulta, atualização e exclusão de produtos | [README da API](./geek-shopping-api/README.md) |
| `geek-shopping-front` | Vitrine, catálogo e fluxo de compra | [README do front](./geek-shopping-front/README.md) |

## Como os módulos se conectam

Ao abrir o catálogo, o navegador consulta `/api/product/v1` no endereço da loja. O front encaminha a requisição à API, que consulta o MySQL e devolve os dados exibidos na vitrine. Checkout e contato são demonstrações locais.

## Executar o projeto completo

1. Prepare o banco e inicie a API conforme o [README da API](./geek-shopping-api/README.md).
2. Em outro terminal, inicie a loja conforme o [README do front](./geek-shopping-front/README.md).
3. Abra o [catálogo local](http://localhost:3000/products) e confira se os produtos da API aparecem. Adicione um produto e abra o carrinho para percorrer o fluxo da vitrine.
