import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Providers from '@/app/providers';
import { listProducts } from '@/app/core/api/products';
import { useProductFilters } from '@/app/store/modules/products/useProductFilters';
import Products from '../Products';

vi.mock('@/app/core/api/products');

describe('Products', () => {
  beforeEach(() => {
    vi.mocked(listProducts).mockReset();
    useProductFilters.setState({ sort: 'name' });
  });

  it('lists products from the API and filters by name', async () => {
    vi.mocked(listProducts).mockResolvedValue([
      { id: 1, name: 'Caneca geek', description: 'Caneca de cerâmica', price: 45 },
      { id: 2, name: 'Camiseta pixel', description: 'Camiseta de algodão', price: 70 },
    ]);

    render(
      <Providers>
        <Products />
      </Providers>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Carregando produtos');
    const products = await screen.findByRole('list', { name: 'Catálogo de produtos' });
    expect(within(products).getByText('Caneca geek')).toBeVisible();
    expect(within(products).getByText('Camiseta pixel')).toBeVisible();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar por nome' }), { target: { value: 'CANECA' } });

    expect(within(products).getByText('Caneca geek')).toBeVisible();
    expect(within(products).queryByText('Camiseta pixel')).not.toBeInTheDocument();
  });

  it('shows the empty state when the API returns no products', async () => {
    vi.mocked(listProducts).mockResolvedValue([]);
    render(
      <Providers>
        <Products />
      </Providers>,
    );
    expect(await screen.findByText('Nenhum produto cadastrado.')).toBeVisible();
  });
});
