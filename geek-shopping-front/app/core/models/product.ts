export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatPrice(price: number) {
  return currency.format(price);
}
