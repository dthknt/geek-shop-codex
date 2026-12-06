'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useCart } from '@/app/store/modules/cart/useCart';
import Icon from '@/components/ui/atoms/Icon/Icon';
import StoreFooter from './StoreFooter/StoreFooter';
import styles from './StoreShell.module.css';

const links = [
  { url: '/', label: 'Início' },
  { url: '/products', label: 'Catálogo' },
  { url: '/cart', label: 'Carrinho' },
  { url: '/checkout', label: 'Checkout' },
  { url: '/contact', label: 'Contato' },
];

export default function StoreShell({ children }: { children: ReactNode }) {
  const route = usePathname();
  const router = useRouter();
  const count = useCart((state) => state.items.reduce((total, item) => total + item.quantity, 0));
  const [mobileMenu, setMobileMenu] = useState(false);
  const [pagesMenu, setPagesMenu] = useState(false);

  useEffect(() => {
    void useCart.persist?.rehydrate();
  }, []);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('query') ?? '').trim();
    router.push(query ? '/products?' + new URLSearchParams({ q: query }).toString() : '/products');
  }

  function closeMenus() {
    setMobileMenu(false);
    setPagesMenu(false);
  }

  return (
    <>
      <a href="#main-content" className={styles.skip}>
        Ir para o conteúdo
      </a>
      <header className={styles.header}>
        <div className={styles.top}>
          <Link href="/products">Comprar</Link>
          <Link href="/contact">Atendimento</Link>
        </div>
        <div className={styles.masthead}>
          <Link href="/" aria-label="Geek Shopping, início" className={styles.logo} onClick={closeMenus}>
            <span>Geek</span>
            <span>Shopping</span>
          </Link>
          <form className={styles.search} role="search" onSubmit={search}>
            <input name="query" type="search" aria-label="Buscar no catálogo" placeholder="Buscar produtos" />
            <button aria-label="Buscar" type="submit">
              <Icon name="search" />
            </button>
          </form>
          <Link href="/contact" className={styles.desktopHelp}>
            Atendimento<strong>Fale conosco</strong>
          </Link>
        </div>
        <div
          className={styles.bar}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeMenus();
          }}
        >
          <div className={styles.categories}>
            <button
              type="button"
              aria-expanded={pagesMenu}
              aria-controls="catalog-menu"
              onClick={() => setPagesMenu(!pagesMenu)}
            >
              <Icon name="list" /> Explorar catálogo <Icon name="down" />
            </button>
            <div hidden={!pagesMenu} id="catalog-menu" className={styles.dropdown}>
              <Link href="/products" onClick={closeMenus}>
                Todos os produtos
              </Link>
              <Link href="/products?q=teclado" onClick={closeMenus}>
                Teclados
              </Link>
              <Link href="/products?q=mouse" onClick={closeMenus}>
                Mouses
              </Link>
              <Link href="/products?q=caneca" onClick={closeMenus}>
                Canecas
              </Link>
            </div>
          </div>
          <button
            className={styles.menuToggle}
            type="button"
            aria-expanded={mobileMenu}
            aria-controls="store-navigation"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            <Icon name="menu" /> Menu
          </button>
          <nav id="store-navigation" aria-label="Menu principal" className={styles.nav} data-open={mobileMenu}>
            {links.map(({ url, label }) => (
              <Link href={url} key={url} aria-current={route === url ? 'page' : undefined} onClick={closeMenus}>
                {label}
              </Link>
            ))}
          </nav>
          <Link
            href="/cart"
            className={styles.cart}
            aria-label={`Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}
            onClick={closeMenus}
          >
            <Icon name="cart" />
            <span>{count}</span>
          </Link>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      <StoreFooter />
    </>
  );
}
