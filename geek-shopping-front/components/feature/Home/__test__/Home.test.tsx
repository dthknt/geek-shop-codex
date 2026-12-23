/* Exercita as duas vitrines da Home, incluindo a consulta acionada pela visibilidade. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listProductPage, listRecentProducts } from '@/app/core/api/catalog';
import type { CatalogProduct, ProductPage } from '@/app/core/models/catalog';
import { useCart } from '@/app/store/modules/cart/useCart';
import Home from '../Home';

vi.mock('@/app/core/api/catalog');

const products: CatalogProduct[] = Array.from({ length: 13 }, (_, index) => ({
  id: index + 1,
  name: `Produto ${index + 1}`,
  description: 'Produto do catálogo',
  price: 49.9,
  imageUrl: index === 0 ? '/api/product/v1/1/image' : null,
}));

const firstPage: ProductPage = {
  products: products.slice(0, 12),
  metadata: { size: 12, totalElements: 13, totalPages: 2, number: 0 },
  links: { self: { href: '/api/product/v1/page?page=0' }, next: { href: '/api/product/v1/page?page=1' } },
};

const secondPage: ProductPage = {
  products: products.slice(12),
  metadata: { size: 12, totalElements: 13, totalPages: 2, number: 1 },
  links: { self: { href: '/api/product/v1/page?page=1' }, prev: { href: '/api/product/v1/page?page=0' } },
};

const emptyPage: ProductPage = {
  products: [],
  metadata: { size: 12, totalElements: 0, totalPages: 0, number: 0 },
  links: { self: { href: '/api/product/v1/page?page=0' } },
};

type VisibilityListener = (entries: Array<Pick<IntersectionObserverEntry, 'isIntersecting' | 'target'>>) => void;
class TestVisibilityObserver {
  static current: TestVisibilityObserver;
  private readonly targets = new Set<Element>();

  constructor(private readonly callback: VisibilityListener) {
    TestVisibilityObserver.current = this;
  }

  observe(target: Element) {
    this.targets.add(target);
  }

  disconnect() {
    this.targets.clear();
  }

  emit(target: Element, isIntersecting: boolean) {
    if (this.targets.has(target)) {
      this.callback([{ target, isIntersecting }]);
    }
  }
}

function showSection(section: HTMLElement, isIntersecting = true) {
  act(() => TestVisibilityObserver.current.emit(section, isIntersecting));
}

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <Home showProductRegistration />
    </QueryClientProvider>,
  );
  return {
    all: screen.getByRole('region', { name: 'Todos os produtos' }),
    recent: within(screen.getByRole('region', { name: 'Produtos em destaque' })),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(listRecentProducts).mockResolvedValue([]);
  useCart.setState({ items: [] });
  vi.stubGlobal('IntersectionObserver', TestVisibilityObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Home', () => {
  it('displays the recent products with their real photo or the existing illustration', async () => {
    const request = Promise.withResolvers<CatalogProduct[]>();
    vi.mocked(listRecentProducts).mockReturnValueOnce(request.promise);
    const { recent } = renderHome();

    expect(recent.getByRole('status')).toHaveTextContent('Carregando produtos');
    expect(recent.getByRole('link', { name: 'Cadastrar produto' })).toHaveAttribute('href', '/products/new');
    request.resolve(products.slice(0, 4));

    const cards = await recent.findAllByRole('article');
    expect(cards).toHaveLength(4);
    expect(within(cards[0]).getByRole('link', { name: 'Produto 1' })).toBeVisible();
    const photo = within(cards[0]).getByAltText<HTMLImageElement>('');
    expect(photo.src).toBe(new URL('/api/product/v1/1/image', window.location.href).href);
    expect(cards[1].querySelector('img')).not.toBeInTheDocument();
    expect(cards[1].querySelector(':scope > div > span[aria-hidden="true"]')).toBeVisible();

    fireEvent.error(photo);

    expect(cards[0].querySelector('img')).not.toBeInTheDocument();
    expect(cards[0].querySelector(':scope > div > span[aria-hidden="true"]')).toBeVisible();
  });

  it('shows the recent-products error and retries into the empty state', async () => {
    vi.mocked(listRecentProducts).mockRejectedValueOnce(new Error('Falha de consulta')).mockResolvedValueOnce([]);
    const { recent } = renderHome();

    expect(await recent.findByRole('alert')).toHaveTextContent('O catálogo está indisponível');
    fireEvent.click(recent.getByRole('button', { name: 'Tentar novamente' }));
    expect(await recent.findByText('Nenhum produto está disponível no momento.')).toBeVisible();
    expect(listRecentProducts).toHaveBeenCalledTimes(2);
  });

  it('waits for visibility, loads twelve items, and never refetches solely on reentry', async () => {
    const request = Promise.withResolvers<ProductPage>();
    vi.mocked(listProductPage).mockReturnValueOnce(request.promise);
    const { all } = renderHome();
    const section = within(all);

    expect(screen.getByRole('main').lastElementChild).toBe(all);
    expect(section.getByRole('link', { name: 'Busca Avançada' })).toHaveAttribute('href', '/products');
    showSection(all, false);
    expect(listProductPage).not.toHaveBeenCalled();
    expect(section.queryByText(/Última consulta/)).not.toBeInTheDocument();

    showSection(all);
    expect(section.getByRole('status')).toHaveTextContent('Carregando produtos');
    expect(listProductPage).toHaveBeenCalledWith(0, expect.any(AbortSignal));
    request.resolve(firstPage);

    expect(await section.findAllByRole('article')).toHaveLength(12);
    expect(section.getByText(/Última consulta/)).toBeVisible();
    expect(section.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    expect(section.getByRole('button', { name: 'Próxima' })).toBeEnabled();

    showSection(all, false);
    showSection(all);
    expect(listProductPage).toHaveBeenCalledTimes(1);
  });

  it('preserves the last successful page and time on failure, then retries the requested page', async () => {
    const page1At = new Date('2026-12-19T21:00:00.000Z');
    const page2At = new Date('2026-12-19T21:05:00.000Z');
    const now = vi.spyOn(Date, 'now').mockReturnValue(page1At.valueOf());
    const missing = Promise.withResolvers<ProductPage>();
    const retried = Promise.withResolvers<ProductPage>();
    vi.mocked(listProductPage)
      .mockResolvedValueOnce(firstPage)
      .mockReturnValueOnce(missing.promise)
      .mockReturnValueOnce(retried.promise)
      .mockResolvedValueOnce(firstPage);
    const { all } = renderHome();
    const section = within(all);
    showSection(all);

    expect(await section.findByText('Página 1 de 2')).toBeVisible();
    expect(all.querySelector('time')).toHaveAttribute('datetime', page1At.toISOString());
    now.mockReturnValue(page2At.valueOf());
    const next = section.getByRole('button', { name: 'Próxima' });
    next.focus();
    fireEvent.click(next);
    expect(all).toHaveFocus();
    expect(next).toBeDisabled();
    expect(section.getByText('Carregando produtos…')).toBeVisible();
    expect(all.querySelector('time')).toHaveAttribute('datetime', page1At.toISOString());

    missing.reject(new Error('Falha de consulta'));
    expect(await section.findByRole('alert')).toHaveTextContent('Não foi possível carregar esta página');
    expect(section.getByText('Página 1 de 2')).toBeVisible();
    expect(section.getByRole('link', { name: 'Produto 1' })).toBeVisible();
    expect(all.querySelector('time')).toHaveAttribute('datetime', page1At.toISOString());
    const retry = section.getByRole('button', { name: 'Tentar novamente' });
    retry.focus();
    fireEvent.click(retry);
    expect(all).toHaveFocus();
    expect(listProductPage).toHaveBeenNthCalledWith(3, 1, expect.any(AbortSignal));
    retried.resolve(secondPage);

    expect(await section.findByText('Página 2 de 2')).toBeVisible();
    expect(section.getAllByRole('article')).toHaveLength(1);
    expect(section.getByRole('link', { name: 'Produto 13' })).toBeVisible();
    expect(all.querySelector('time')).toHaveAttribute('datetime', page2At.toISOString());
    expect(next).toBeDisabled();

    fireEvent.click(section.getByRole('button', { name: 'Anterior' }));
    expect(await section.findByText('Página 1 de 2')).toBeVisible();
    expect(listProductPage).toHaveBeenNthCalledWith(4, 0, expect.any(AbortSignal));
  });

  it('offers retry when the first request fails and displays an empty catalog after success', async () => {
    vi.mocked(listProductPage).mockRejectedValueOnce(new Error('Falha de consulta')).mockResolvedValueOnce(emptyPage);
    const { all } = renderHome();
    const section = within(all);
    showSection(all);

    expect(await section.findByRole('alert')).toBeVisible();
    expect(all.querySelector('time')).not.toBeInTheDocument();
    fireEvent.click(section.getByRole('button', { name: 'Tentar novamente' }));

    expect(await section.findByText('Nenhum produto disponível nesta página.')).toBeVisible();
    expect(listProductPage).toHaveBeenNthCalledWith(2, 0, expect.any(AbortSignal));
    expect(section.getByText(/Última consulta/)).toBeVisible();
    expect(section.queryByRole('navigation')).not.toBeInTheDocument();
  });
});
