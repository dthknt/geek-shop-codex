import { create } from 'zustand';

export type ProductSort = 'name' | 'priceAscending' | 'priceDescending';

interface ProductFilters {
  sort: ProductSort;
  setSort: (sort: ProductSort) => void;
}

export const useProductFilters = create<ProductFilters>((set) => ({
  sort: 'name',
  setSort: (sort) => set({ sort }),
}));
