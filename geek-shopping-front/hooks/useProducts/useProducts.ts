import { useQuery } from '@tanstack/react-query';
import { listProducts } from '@/app/core/api/products';

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: ({ signal }) => listProducts(signal),
  });
}
