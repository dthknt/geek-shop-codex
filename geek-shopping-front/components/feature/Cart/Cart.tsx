'use client';

import Link from 'next/link';
import { formatPrice } from '@/app/core/models/product';
import { cartSubtotal, useCart, type CartItem } from '@/app/store/modules/cart/useCart';
import Button from '@/components/ui/atoms/Button/Button';
import Icon from '@/components/ui/atoms/Icon/Icon';
import Breadcrumb from '@/components/ui/molecules/Breadcrumb/Breadcrumb';
import DataTable, { type DataTableColumn } from '@/components/ui/molecules/DataTable/DataTable';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import styles from './Cart.module.css';

export default function Cart() {
  const items = useCart((state) => state.items);
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);
  const units = items.reduce((total, item) => total + item.quantity, 0);

  const columns: DataTableColumn<CartItem>[] = [
    {
      id: 'product',
      heading: 'Produto',
      render: ({ product }) => (
        <span className={styles.product}>
          <span className={styles.productIcon}>
            <Icon name="box" />
          </span>
          {product.name}
        </span>
      ),
    },
    {
      id: 'price',
      heading: 'Preço',
      render: ({ product }) => <span className={styles.money}>{formatPrice(product.price)}</span>,
    },
    {
      id: 'quantity',
      heading: 'Quantidade',
      render: ({ product, quantity }) => (
        <div className={styles.quantity} role="group" aria-label={'Quantidade de ' + product.name}>
          <Button
            className={styles.step}
            aria-label={'Diminuir quantidade de ' + product.name}
            disabled={quantity <= 1}
            onClick={() => setQuantity(product.id, quantity - 1)}
          >
            <Icon name="minus" />
          </Button>
          <input
            key={quantity}
            className={styles.units}
            type="number"
            min={1}
            max={99}
            defaultValue={quantity}
            aria-label={'Unidades de ' + product.name}
            onBlur={(event) => {
              const field = event.currentTarget;
              if (!field.value || !field.validity.valid) {
                field.value = String(quantity);
                return;
              }
              setQuantity(product.id, field.valueAsNumber);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
          <Button
            className={styles.step}
            aria-label={'Aumentar quantidade de ' + product.name}
            disabled={quantity >= 99}
            onClick={() => setQuantity(product.id, quantity + 1)}
          >
            <Icon name="plus" />
          </Button>
        </div>
      ),
    },
    {
      id: 'lineTotal',
      heading: 'Total',
      render: (item) => <span className={styles.money}>{formatPrice(cartSubtotal([item]))}</span>,
    },
    {
      id: 'remove',
      heading: 'Remover',
      render: ({ product }) => (
        <Button className={styles.remove} aria-label={'Remover ' + product.name} onClick={() => remove(product.id)}>
          <Icon name="close" />
        </Button>
      ),
    },
  ];

  return (
    <main className="shopPage">
      <Breadcrumb current="Carrinho" catalog />
      <ShopHeading as="h1">Carrinho</ShopHeading>

      {items.length === 0 ? (
        <section className={'shopPanel ' + styles.empty}>
          <Icon name="cart" className={styles.emptyIcon} />
          <h2>Seu carrinho está vazio</h2>
          <Link className="shopButton" href="/products">
            Explorar catálogo
          </Link>
        </section>
      ) : (
        <div className={styles.layout}>
          <div className={styles.table}>
            <DataTable
              caption="Itens do carrinho"
              rows={items}
              columns={columns}
              getRowKey={(item) => item.product.id}
            />
          </div>
          <aside>
            <ShopHeading>Resumo do carrinho</ShopHeading>
            <div className={'shopPanel ' + styles.summary}>
              <dl>
                <div className={styles.summaryRow}>
                  <dt>Itens</dt>
                  <dd>{units}</dd>
                </div>
                <div className={styles.summaryRow}>
                  <dt>Frete</dt>
                  <dd>A calcular</dd>
                </div>
                <div className={styles.summaryRow + ' ' + styles.subtotal}>
                  <dt>Subtotal dos produtos</dt>
                  <dd className={styles.money}>{formatPrice(cartSubtotal(items))}</dd>
                </div>
              </dl>
              <Link className="shopButton" href="/checkout">
                Ir para o checkout
              </Link>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
