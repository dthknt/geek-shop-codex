'use client';

import { useState } from 'react';
import { formatPrice, type Product } from '@/app/core/models/product';
import { useCart } from '@/app/store/modules/cart/useCart';
import { useProductFilters, type ProductSort } from '@/app/store/modules/products/useProductFilters';
import Button from '@/components/ui/atoms/Button/Button';
import Icon from '@/components/ui/atoms/Icon/Icon';
import Input from '@/components/ui/atoms/Input/Input';
import Select from '@/components/ui/atoms/Select/Select';
import Breadcrumb from '@/components/ui/molecules/Breadcrumb/Breadcrumb';
import DataTable, { type DataTableColumn } from '@/components/ui/molecules/DataTable/DataTable';
import Modal from '@/components/ui/molecules/Modal/Modal';
import ProductCard from '@/components/ui/molecules/ProductCard/ProductCard';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import { useProducts } from '@/hooks/useProducts/useProducts';
import styles from './Products.module.css';

const nameCollator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
const compareBy: Record<ProductSort, (a: Product, b: Product) => number> = {
  name: (a, b) => nameCollator.compare(a.name, b.name),
  priceAscending: (a, b) => a.price - b.price,
  priceDescending: (a, b) => b.price - a.price,
};
const priceRanges = [
  { id: 'any', label: 'Todos os preços', min: -Infinity, max: Infinity },
  { id: 'low', label: 'Até R$ 100', min: 0, max: 100 },
  { id: 'medium', label: 'Acima de R$ 100 até R$ 250', min: 100, max: 250 },
  { id: 'high', label: 'Acima de R$ 250', min: 250, max: Infinity },
];
const pageSize = 9;

function normalizeSearch(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

export default function Products({ initialSearch = '' }: { initialSearch?: string }) {
  const { data, isPending, isError, isFetching, error, refetch } = useProducts();
  const add = useCart((state) => state.add);
  const sort = useProductFilters((state) => state.sort);
  const setSort = useProductFilters((state) => state.setSort);
  const [search, setSearch] = useState(initialSearch);
  const [priceRange, setPriceRange] = useState(priceRanges[0]);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Product>();
  const normalizedSearch = normalizeSearch(search);
  const matches = data
    ?.filter(
      ({ name, price }) =>
        normalizeSearch(name).includes(normalizedSearch) && price > priceRange.min && price <= priceRange.max,
    )
    .sort(compareBy[sort]);
  const pageCount = Math.ceil((matches?.length ?? 0) / pageSize);
  const currentPage = Math.min(page, Math.max(1, pageCount));
  const rows = matches?.slice((currentPage - 1) * pageSize, currentPage * pageSize) ?? [];

  const columns: DataTableColumn<Product>[] = [
    { id: 'name', heading: 'Produto', render: (product) => product.name },
    { id: 'price', heading: 'Preço', render: (product) => formatPrice(product.price) },
    {
      id: 'details',
      heading: 'Detalhes',
      render: (product) => (
        <Button variant="secondary" aria-label={`Ver detalhes de ${product.name}`} onClick={() => setSelected(product)}>
          Ver detalhes
        </Button>
      ),
    },
    {
      id: 'cart',
      heading: 'Carrinho',
      render: (product) => (
        <Button aria-label={`Adicionar ${product.name} ao carrinho`} onClick={() => add(product)}>
          <Icon name="cart" /> Adicionar
        </Button>
      ),
    },
  ];

  return (
    <main className="shopPage">
      <Breadcrumb current="Catálogo" />
      <div className={styles.catalog}>
        <aside>
          <ShopHeading as="h2">Filtrar por preço</ShopHeading>
          <fieldset className="shopPanel">
            <legend className="sr-only">Faixa de preço</legend>
            {priceRanges.map((range) => (
              <label key={range.id} className={styles.filter}>
                <input
                  type="radio"
                  name="priceRange"
                  value={range.id}
                  checked={priceRange.id === range.id}
                  onChange={() => {
                    setPriceRange(range);
                    setPage(1);
                  }}
                />
                {range.label}
              </label>
            ))}
          </fieldset>
        </aside>
        <section className={styles.results}>
          <ShopHeading as="h1">Produtos</ShopHeading>
          <div className={styles.toolbar}>
            <Input
              label="Buscar por nome"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <Select
              label="Ordenar por"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as ProductSort);
                setPage(1);
              }}
            >
              <option value="name">Nome</option>
              <option value="priceAscending">Menor preço</option>
              <option value="priceDescending">Maior preço</option>
            </Select>
            <div className={styles.views} aria-label="Visualização" role="group">
              <Button
                variant={view === 'grid' ? 'primary' : 'secondary'}
                aria-label="Exibir em grade"
                aria-pressed={view === 'grid'}
                onClick={() => setView('grid')}
              >
                <Icon name="grid" />
              </Button>
              <Button
                variant={view === 'list' ? 'primary' : 'secondary'}
                aria-label="Exibir em lista"
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
              >
                <Icon name="list" />
              </Button>
            </div>
          </div>
          {isPending ? (
            <p role="status" className="shopPanel">
              Carregando produtos…
            </p>
          ) : null}
          {isError ? (
            <div className={styles.error}>
              <p role="alert">{error.message}</p>
              <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : null}
          {rows.length > 0 ? (
            view === 'grid' ? (
              <ul className={styles.cards} aria-label="Catálogo de produtos">
                {rows.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} onDetails={() => setSelected(product)} />
                  </li>
                ))}
              </ul>
            ) : (
              <DataTable
                caption="Catálogo de produtos"
                rows={rows}
                columns={columns}
                getRowKey={(product) => product.id}
              />
            )
          ) : null}
          {matches?.length === 0 ? (
            <p className="shopPanel" role="status">
              {data?.length
                ? priceRange.id === 'any'
                  ? 'Nenhum produto corresponde à busca.'
                  : 'Nenhum produto corresponde aos filtros.'
                : 'Nenhum produto cadastrado.'}
            </p>
          ) : null}
          {pageCount > 1 ? (
            <nav className={styles.pagination} aria-label="Paginação do catálogo">
              <Button variant="secondary" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
                Anterior
              </Button>
              <span aria-live="polite">
                Página {currentPage} de {pageCount}
              </span>
              <Button variant="secondary" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>
                Próxima
              </Button>
            </nav>
          ) : null}
        </section>
      </div>
      <Modal
        isOpen={selected !== undefined}
        title={selected?.name ?? 'Detalhes do produto'}
        closeLabel="Fechar"
        onClose={() => setSelected(undefined)}
      >
        {selected ? <p>{selected.description}</p> : null}
      </Modal>
    </main>
  );
}
