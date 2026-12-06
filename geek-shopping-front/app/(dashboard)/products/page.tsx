import type { Metadata } from 'next';
import Products from '@/components/feature/Products';

export const metadata: Metadata = { title: 'Catálogo | Geek Shopping' };

export default async function ProductsPage({ searchParams }: PageProps<'/products'>) {
  const { q } = await searchParams;
  const query = typeof q === 'string' ? q : '';
  return <Products key={query} initialSearch={query} />;
}
