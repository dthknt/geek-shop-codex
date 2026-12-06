'use client';

import Link from 'next/link';
import { formatPrice, type Product } from '@/app/core/models/product';
import { useCart } from '@/app/store/modules/cart/useCart';
import Icon, { type IconName } from '@/components/ui/atoms/Icon/Icon';
import Button from '@/components/ui/atoms/Button/Button';
import styles from './ProductCard.module.css';

function productIcon(name: string): IconName {
  const label = name.toLocaleLowerCase('pt-BR');
  if (label.includes('teclado')) return 'keyboard';
  if (label.includes('mouse')) return 'mouse';
  if (label.includes('caneca')) return 'mug';
  return 'box';
}

export default function ProductCard({ product, onDetails }: { product: Product; onDetails?: () => void }) {
  const quantity = useCart((state) => state.items.find((item) => item.product.id === product.id)?.quantity ?? 0);
  const add = useCart((state) => state.add);
  const catalogUrl = '/products?' + new URLSearchParams({ q: product.name }).toString();

  return (
    <article className={styles.card}>
      <div className={styles.media}>
        <Icon name={productIcon(product.name)} />
      </div>
      <div className={styles.body}>
        <h2>
          {onDetails ? (
            <button type="button" onClick={onDetails} aria-label={`Ver detalhes de ${product.name}`}>
              {product.name}
            </button>
          ) : (
            <Link href={catalogUrl}>{product.name}</Link>
          )}
        </h2>
        <p className={styles.price}>{formatPrice(product.price)}</p>
        <Button
          disabled={quantity >= 99}
          onClick={() => add(product)}
          aria-label={`Adicionar ${product.name} ao carrinho`}
        >
          <Icon name="cart" /> Adicionar
        </Button>
        {quantity > 0 ? <small aria-live="polite">{quantity} no carrinho</small> : null}
      </div>
    </article>
  );
}
