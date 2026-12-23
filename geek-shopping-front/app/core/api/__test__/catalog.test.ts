/* Verifica o contrato HTTP do catálogo e a adaptação das respostas para o front-end. */
import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct, listProductPage, listRecentProducts } from '../catalog';
import { ApiError, api } from '../httpClient';

const adapter = vi.fn<AxiosAdapter>();
const originalAdapter = api.defaults.adapter;
const product = { id: 7, name: 'Caneca geek', description: 'Caneca de cerâmica', price: 49.9 };
const card = { ...product, imageUrl: '/api/product/v1/7/image' };
const metadata = { size: 12, totalElements: 25, totalPages: 3, number: 1 };
const links = {
  prev: { href: '/api/product/v1/page?page=0&size=12' },
  self: { href: '/api/product/v1/page?page=1' },
  next: { href: '/api/product/v1/page?page=2&size=12' },
};

function reply(config: InternalAxiosRequestConfig, status: number, data: unknown, headers = new AxiosHeaders()) {
  return { config, status, statusText: String(status), data, headers };
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  adapter.mockReset();
  api.defaults.adapter = adapter;
});

afterEach(() => {
  api.defaults.adapter = originalAdapter;
});

describe('catalog API', () => {
  it('requests HAL and preserves the product cards, pagination metadata and links', async () => {
    adapter.mockImplementation(async (config) =>
      reply(config, 200, { _embedded: { products: [card] }, _links: links, page: metadata }),
    );
    const signal = new AbortController().signal;

    await expect(listProductPage(1, signal)).resolves.toEqual({ products: [card], metadata, links });

    const [[request]] = adapter.mock.calls;
    expect(request).toMatchObject({ baseURL: '/api', url: '/product/v1/page', params: { page: 1 }, signal });
    expect(request.headers.get('Accept')).toBe('application/hal+json');
  });

  it.each([undefined, { products: [] }])('adapts an empty HAL page with _embedded=%j', async (embedded) => {
    const emptyMetadata = { size: 12, totalElements: 0, totalPages: 0, number: 0 };
    const emptyLinks = { self: { href: '/api/product/v1/page?page=0' } };
    adapter.mockImplementation(async (config) =>
      reply(config, 200, {
        ...(embedded ? { _embedded: embedded } : {}),
        _links: emptyLinks,
        page: emptyMetadata,
      }),
    );

    await expect(listProductPage(0)).resolves.toEqual({ products: [], metadata: emptyMetadata, links: emptyLinks });
  });

  it('requests the recent products as an array with optional image references', async () => {
    const recent = [card, { ...product, id: 3, imageUrl: null }];
    adapter.mockImplementation(async (config) => reply(config, 200, recent));

    await expect(listRecentProducts()).resolves.toEqual(recent);
    expect(adapter.mock.calls[0][0].url).toBe('/product/v1/recent');
  });

  it('creates a product with JSON and image parts and accepts 201 with Location', async () => {
    const headers = new AxiosHeaders({ Location: '/api/product/v1/7' });
    adapter.mockImplementation(async (config) => reply(config, 201, product, headers));
    const image = new File(['foto'], 'caneca.png', { type: 'image/png' });

    await expect(
      createProduct({ name: product.name, description: product.description, price: '49,90', image }),
    ).resolves.toEqual(product);

    expect(adapter).toHaveBeenCalledTimes(1);
    const [[request]] = adapter.mock.calls;
    expect(request).toMatchObject({ method: 'post', url: '/product/v1/with-image' });
    const form = request.data as FormData;
    expect(Array.from(form.keys())).toEqual(['product', 'image']);
    const json = form.get('product') as Blob;
    expect(json.type).toBe('application/json');
    const serialized = await readBlob(json);
    expect(serialized).toContain('"price":49.90');
    expect(JSON.parse(serialized)).toEqual({ name: product.name, description: product.description, price: 49.9 });
    expect(form.get('image')).toBe(image);
  });

  it.each([
    { status: 400, detail: 'Falha na validação', fields: { name: 'O nome é obrigatório.' } },
    { status: 413, detail: 'Falha na validação da imagem', fields: { image: 'A imagem deve ter no máximo 5 MB.' } },
  ])('normalizes a ProblemDetail response with status $status', async ({ status, detail, fields }) => {
    adapter.mockImplementation(async (config) => {
      throw new AxiosError(
        'Request failed',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        reply(config, status, { detail, errors: fields }),
      );
    });

    const result = createProduct({
      name: product.name,
      description: product.description,
      price: '49,90',
      image: new File(['foto'], 'caneca.png', { type: 'image/png' }),
    });

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status, message: detail, fields });
  });

  it('normalizes transport failures separately from HTTP responses', async () => {
    adapter.mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK));

    const result = listProductPage(0);

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status: undefined, message: 'Não foi possível conectar à API.' });
  });
});
