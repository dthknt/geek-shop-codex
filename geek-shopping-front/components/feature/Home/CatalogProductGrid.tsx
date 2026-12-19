/* Organiza os cards das duas vitrines de produtos da Home. */
import type { CatalogProduct } from '@/app/core/models/catalog';
import ProductCard from '@/components/ui/molecules/ProductCard/ProductCard';
import styles from './Home.module.css';

export default function CatalogProductGrid({ products }: { products: CatalogProduct[] }) {
  return (
    <ul className={styles.products}>
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} imageUrl={product.imageUrl} />
        </li>
      ))}
    </ul>
  );
}
