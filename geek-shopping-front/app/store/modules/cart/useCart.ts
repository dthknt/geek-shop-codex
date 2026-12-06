import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Product } from '@/app/core/models/product';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartStore {
  items: CartItem[];
  add: (product: Product) => void;
  setQuantity: (id: number, quantity: number) => void;
  remove: (id: number) => void;
}

export const useCart = create<CartStore>()(
  persist(
    (set) => ({
      items: [],
      add: (product) =>
        set(({ items }) => {
          const existing = items.find((item) => item.product.id === product.id);
          if (!existing) return { items: [...items, { product, quantity: 1 }] };
          return {
            items: items.map((item) =>
              item.product.id === product.id ? { product, quantity: Math.min(item.quantity + 1, 99) } : item,
            ),
          };
        }),
      setQuantity: (id, quantity) => {
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;
        set(({ items }) => ({ items: items.map((item) => (item.product.id === id ? { ...item, quantity } : item)) }));
      },
      remove: (id) => set(({ items }) => ({ items: items.filter((item) => item.product.id !== id) })),
    }),
    {
      name: 'geek-shopping-cart',
      skipHydration: true,
      partialize: ({ items }) => ({ items }),
    },
  ),
);

export function cartSubtotal(items: CartItem[]) {
  return items.reduce((sum, { product, quantity }) => sum + Math.round(product.price * 100) * quantity, 0) / 100;
}
