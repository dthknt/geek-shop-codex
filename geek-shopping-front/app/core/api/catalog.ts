/* Consome as rotas do catálogo e adapta as respostas HAL e o envio multipart. */
import type {
  CatalogProduct,
  CreateProductInput,
  ProductPage,
  ProductPageLinks,
  ProductPageMetadata,
} from '@/app/core/models/catalog';
import type { Product } from '@/app/core/models/product';
import { ApiError, api } from './httpClient';

interface ProductPageResponse {
  _embedded?: { products?: CatalogProduct[] };
  _links?: ProductPageLinks;
  page: ProductPageMetadata;
}

export async function listRecentProducts(signal?: AbortSignal): Promise<CatalogProduct[]> {
  const { data } = await api.get<CatalogProduct[]>('/product/v1/recent', { signal });
  return data;
}

export async function listProductPage(page: number, signal?: AbortSignal): Promise<ProductPage> {
  const { data } = await api.get<ProductPageResponse>('/product/v1/page', {
    params: { page },
    headers: { Accept: 'application/hal+json' },
    signal,
  });
  return { products: data._embedded?.products ?? [], metadata: data.page, links: data._links ?? {} };
}

export async function createProduct({ name, description, price, image }: CreateProductInput): Promise<Product> {
  const decimal = price.trim().replace(',', '.').replace(/^0+(?=\d)/, '');
  if (!/^\d{1,63}(?:\.\d{1,2})?$/.test(decimal) || Number(decimal) <= 0) {
    const message = 'Informe um preço maior que zero com até duas casas decimais.';
    throw new ApiError(message, undefined, { price: message });
  }

  const fields = JSON.stringify({ name: name.trim(), description: description.trim() });
  const product = fields.slice(0, -1) + `,"price":${decimal}}`;
  const form = new FormData();
  form.append('product', new Blob([product], { type: 'application/json' }));
  form.append('image', image);
  const { data } = await api.post<Product>('/product/v1/with-image', form);
  return data;
}
