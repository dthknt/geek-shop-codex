import { randomUUID } from 'node:crypto';
import { expect, test as base } from '@playwright/test';
import { origins } from './origins.mjs';

const api = '/api/product/v1';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
);
const image = { name: 'produto.png', mimeType: 'image/png', buffer: png };

function uploadParts(name: string) {
  return {
    product: {
      name: 'product.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ name, description: 'Produto de integração', price: 17 })),
    },
    image,
  };
}

const test = base.extend<{ products: Set<number> }>({
  products: async ({ request }, runTest) => {
    const products = new Set<number>();
    try {
      await runTest(products);
    } finally {
      const responses = await Promise.all([...products].map((id) => request.delete(`${api}/${id}`)));
      for (const response of responses) expect(response.status()).toBe(204);
    }
  },
});

test('cadastra uma imagem no formulário e exibe o arquivo na Home', async ({ page, products }) => {
  const name = `Produto de navegador ${randomUUID()}`;
  await page.goto('/');
  await page.getByRole('link', { name: 'Cadastrar produto' }).click();
  await expect(page.getByRole('heading', { name: 'Cadastrar produto' })).toBeVisible();

  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('Descrição').fill('Cadastro verificado no navegador');
  await page.getByLabel('Preço (R$)').fill('42.50');
  await page.getByLabel('Imagem').setInputFiles(image);
  const upload = page.waitForResponse((response) =>
    new URL(response.url()).pathname === `${api}/with-image` && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Cadastrar produto' }).click();
  const response = await upload;
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  products.add(id);
  await expect(page.getByRole('main').getByRole('status')).toHaveText(`Produto ${name} cadastrado com sucesso.`);

  const photo = page.waitForResponse((result) => new URL(result.url()).pathname === `${api}/${id}/image`);
  await page.getByRole('link', { name: 'Voltar à Home' }).click();
  const recent = page.getByRole('region', { name: 'Produtos em destaque' });
  const card = recent.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
  const picture = card.locator('img');
  await expect(picture).toHaveJSProperty('src', new URL(`${api}/${id}/image`, origins.local.front).href);
  await picture.scrollIntoViewIfNeeded();
  const imageResponse = await photo;
  expect(imageResponse.status()).toBe(200);
  expect(await imageResponse.body()).toEqual(png);
  await expect.poll(() => picture.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);
});

test('consulta o catálogo quando a seção fica visível e navega pelas páginas reais', async ({ page, products, request }) => {
  const names = Array.from({ length: 13 }, (_, index) => `Catálogo web ${randomUUID()} ${index}`);
  const photoName = names.pop()!;
  for (const name of names) {
    const response = await request.post(api, { data: { name, description: 'Produto de paginação', price: 13 } });
    expect(response.status()).toBe(201);
    products.add((await response.json()).id);
  }
  const uploaded = await request.post(`${origins.local.api}${api}/with-image`, { multipart: uploadParts(photoName) });
  expect(uploaded.status()).toBe(201);
  const { id: photoId } = await uploaded.json();
  products.add(photoId);

  const requestedPages: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === `${api}/page`) requestedPages.push(url.searchParams.get('page') ?? '0');
  });
  const recent = page.waitForResponse((response) => new URL(response.url()).pathname === `${api}/recent`);
  await page.goto('/');
  expect((await recent).ok()).toBe(true);
  const catalog = page.getByRole('region', { name: 'Todos os produtos' });
  await expect(catalog).not.toBeInViewport();
  expect(requestedPages).toEqual([]);

  const panel = catalog.getByRole('link', { name: 'Busca Avançada' });
  await expect(panel).toHaveAttribute('href', '/products');
  const cards = catalog.getByRole('article');
  const pagination = catalog.getByRole('navigation', { name: 'Paginação de todos os produtos' });
  const previous = pagination.getByRole('button', { name: 'Anterior' });
  const next = pagination.getByRole('button', { name: 'Próxima' });
  const firstResponse = page.waitForResponse((response) => new URL(response.url()).pathname === `${api}/page`);
  await panel.scrollIntoViewIfNeeded();
  const first = await firstResponse;
  expect(first.ok()).toBe(true);
  const firstPage = await first.json();
  await expect(cards).toHaveCount(12);
  await expect(previous).toBeDisabled();
  await expect(cards.first().getByRole('heading')).toHaveText(photoName);
  const paginatedPhoto = cards.first().locator('img');
  await expect(paginatedPhoto).toHaveJSProperty('src', new URL(`${api}/${photoId}/image`, origins.local.front).href);
  await paginatedPhoto.scrollIntoViewIfNeeded();
  await expect.poll(() => paginatedPhoto.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);
  const fallbackCard = cards.filter({ has: page.getByRole('heading', { name: names.at(-1)!, exact: true }) });
  await expect(fallbackCard.locator('img')).toHaveCount(0);
  await expect(fallbackCard.locator(':scope > div:first-child > span[aria-hidden="true"]')).toBeVisible();
  await expect(catalog.getByText('Última consulta:')).toBeVisible();
  const firstConsultation = await catalog.locator('time').getAttribute('datetime');

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(catalog).not.toBeInViewport();
  await panel.scrollIntoViewIfNeeded();
  await expect(panel).toBeInViewport();
  await expect(cards).toHaveCount(12);
  expect(requestedPages).toEqual(['0']);

  await next.click();
  await expect(pagination.getByRole('status')).toHaveText('Página 2 de 2');
  await expect(cards).toHaveCount(firstPage.page.totalElements - 12);
  await expect(catalog.getByRole('heading', { name: names[0], exact: true })).toBeVisible();
  await expect(next).toBeDisabled();
  await expect(catalog.locator('time')).not.toHaveAttribute('datetime', firstConsultation!);
  await previous.click();
  await expect(pagination.getByRole('status')).toHaveText('Página 1 de 2');
  await expect(cards).toHaveCount(12);
  expect(requestedPages).toEqual(['0', '1', '0']);
});

test('em produção o formulário e a escrita ficam indisponíveis e a Home mantém as leituras', async ({ page, products, request }) => {
  const name = `Produto publicado ${randomUUID()}`;
  const unavailableName = `Upload fora do perfil local ${randomUUID()}`;
  const created = await request.post(`${origins.local.api}${api}/with-image`, {
    multipart: uploadParts(name),
  });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  products.add(id);
  const base = origins.production.front;

  expect((await page.goto(`${base}/products/new`))?.status()).toBe(404);
  const unavailable = await request.post(`${base}${api}/with-image`, {
    multipart: uploadParts(unavailableName),
  });
  expect(unavailable.status()).toBe(405);
  const legacy = await request.get(`${base}${api}`);
  expect(legacy.ok()).toBe(true);
  expect((await legacy.json()).map(({ name }: { name: string }) => name)).not.toContain(unavailableName);

  const recent = page.waitForResponse((response) => new URL(response.url()).pathname === `${api}/recent`);
  const photo = page.waitForResponse((response) => new URL(response.url()).pathname === `${api}/${id}/image`);
  await page.goto(base);
  expect((await recent).ok()).toBe(true);
  await expect(page.getByRole('link', { name: 'Cadastrar produto' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Produtos em destaque' }).getByRole('heading', { name, exact: true }))
    .toBeVisible();
  expect(await (await photo).body()).toEqual(png);
});
