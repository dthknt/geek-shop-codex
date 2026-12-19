/* Exibe a listagem paginada, suas ações e o horário da última consulta. */
import Link from 'next/link';
import Button from '@/components/ui/atoms/Button/Button';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import { useCatalogPages } from '@/hooks/useCatalog/useCatalog';
import CatalogProductGrid from './CatalogProductGrid';
import styles from './Home.module.css';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

export default function AllProductsSection() {
  const { sectionRef, loaded, failedPage, isLoading, loadPage } = useCatalogPages();
  const current = loaded?.page;

  function goToPage(page: number) {
    sectionRef.current?.focus({ preventScroll: true });
    void loadPage(page);
  }

  return (
    <section aria-label="Todos os produtos" ref={sectionRef} tabIndex={-1}>
      <ShopHeading>Todos os produtos</ShopHeading>
      <div className={styles.catalogHeader}>
        <Link href="/products" className="shopButton" prefetch={false}>
          Busca Avançada
        </Link>
        {loaded ? (
          <p className={styles.lastQuery}>
            Última consulta:{' '}
            <time dateTime={new Date(loaded.receivedAt).toISOString()}>{dateTime.format(loaded.receivedAt)}</time>
          </p>
        ) : null}
      </div>
      {isLoading ? (
        <p className="shopPanel" role="status">
          Carregando produtos…
        </p>
      ) : null}
      {failedPage !== undefined ? (
        <div className={`shopPanel ${styles.status}`}>
          <p role="alert">Não foi possível carregar esta página de produtos.</p>
          <Button onClick={() => goToPage(failedPage)}>Tentar novamente</Button>
        </div>
      ) : null}
      {current && current.products.length === 0 ? (
        <p className="shopPanel">Nenhum produto disponível nesta página.</p>
      ) : null}
      {current?.products.length ? <CatalogProductGrid products={current.products} /> : null}
      {current && (current.metadata.totalPages > 1 || current.links.prev) ? (
        <nav className={styles.pagination} aria-label="Paginação de todos os produtos">
          <Button
            variant="secondary"
            disabled={isLoading || !current.links.prev}
            onClick={() => goToPage(current.metadata.number - 1)}
          >
            Anterior
          </Button>
          <span role="status">
            Página {current.metadata.number + 1} de {current.metadata.totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={isLoading || !current.links.next}
            onClick={() => goToPage(current.metadata.number + 1)}
          >
            Próxima
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
