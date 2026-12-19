/* Define os modelos de cadastro, cards e paginação do catálogo. */
import type { Product } from './product';

export interface CatalogProduct extends Product {
  imageUrl: string | null;
}

export interface ProductPageMetadata {
  size: number;
  totalElements: number;
  totalPages: number;
  number: number;
}

export type ProductPageLinks = Partial<Record<'first' | 'prev' | 'self' | 'next' | 'last', { href: string }>>;

export interface ProductPage {
  products: CatalogProduct[];
  metadata: ProductPageMetadata;
  links: ProductPageLinks;
}

export interface CreateProductInput {
  name: string;
  description: string;
  price: string;
  image: File;
}

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
