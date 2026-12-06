import Link from 'next/link';
import styles from './Breadcrumb.module.css';

export default function Breadcrumb({ current, catalog = false }: { current: string; catalog?: boolean }) {
  return (
    <nav aria-label="Caminho da página" className={styles.breadcrumb}>
      <ol>
        <li>
          <Link href="/">Início</Link>
        </li>
        {catalog ? (
          <li>
            <Link href="/products">Catálogo</Link>
          </li>
        ) : null}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}
