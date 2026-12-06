import type { Product } from '@/app/core/models/product';
import { api } from './httpClient';

export async function listProducts(signal?: AbortSignal): Promise<Product[]> {
  const { data } = await api.get<Product[]>('/product/v1', { signal });
  return data;
}
