'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatPrice } from '@/app/core/models/product';
import { cartSubtotal, useCart } from '@/app/store/modules/cart/useCart';
import Button from '@/components/ui/atoms/Button/Button';
import Icon from '@/components/ui/atoms/Icon/Icon';
import Input from '@/components/ui/atoms/Input/Input';
import Select from '@/components/ui/atoms/Select/Select';
import Breadcrumb from '@/components/ui/molecules/Breadcrumb/Breadcrumb';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import styles from './Checkout.module.css';

const states = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];

type AddressSection = 'billing' | 'shipping';

interface OrderPreview {
  email: string;
  recipient: string;
  street: string;
  city: string;
}

function AddressFields({ section }: { section: AddressSection }) {
  return (
    <>
      <Input
        label="Rua ou avenida"
        name={`${section}-street`}
        autoComplete={`${section} address-line1`}
        pattern={'.*\\S.*'}
        required
      />
      <Input label="Número" name={`${section}-number`} pattern={'.*\\S.*'} required maxLength={16} />
      <Input label="Complemento (opcional)" name={`${section}-complement`} autoComplete={`${section} address-line2`} />
      <Input
        label="CEP"
        name={`${section}-zip`}
        autoComplete={`${section} postal-code`}
        inputMode="numeric"
        pattern="[0-9]{5}-?[0-9]{3}"
        maxLength={9}
        title="Digite os oito dígitos do CEP"
        required
      />
      <Input
        label="Cidade"
        name={`${section}-city`}
        autoComplete={`${section} address-level2`}
        pattern={'.*\\S.*'}
        required
      />
      <Select
        label="Estado"
        name={`${section}-state`}
        autoComplete={`${section} address-level1`}
        defaultValue=""
        required
      >
        <option value="" disabled>
          Selecione
        </option>
        {states.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </Select>
    </>
  );
}

export default function Checkout() {
  const items = useCart((state) => state.items);
  const [alternateAddress, setAlternateAddress] = useState(false);
  const [preview, setPreview] = useState<OrderPreview>();
  const previewRef = useRef<HTMLElement>(null);
  const hasItems = items.length > 0;
  const subtotal = cartSubtotal(items);

  useEffect(() => {
    if (preview) previewRef.current?.focus();
  }, [preview]);

  function preparePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasItems) return;

    const data = new FormData(event.currentTarget);
    const section = alternateAddress ? 'shipping' : 'billing';
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const number = value(`${section}-number`);
    const extra = value(`${section}-complement`);
    setPreview({
      email: value('email'),
      recipient: alternateAddress ? value('shipping-name') : [value('first-name'), value('last-name')].join(' '),
      street: [value(`${section}-street`), number, extra].filter(Boolean).join(', '),
      city: [value(`${section}-city`), value(`${section}-state`), value(`${section}-zip`)].join(' · '),
    });
  }

  return (
    <main className="shopPage">
      <Breadcrumb current="Checkout" catalog />
      <ShopHeading as="h1">Checkout</ShopHeading>
      <form className={styles.layout} onSubmit={preparePreview} onChange={() => setPreview(undefined)}>
        <div className={styles.addresses}>
          <section className={styles.section} aria-label="Dados de cobrança">
            <ShopHeading>Dados de cobrança</ShopHeading>
            <div className={`shopPanel ${styles.fields}`}>
              <Input label="Nome" name="first-name" autoComplete="billing given-name" pattern={'.*\\S.*'} required />
              <Input
                label="Sobrenome"
                name="last-name"
                autoComplete="billing family-name"
                pattern={'.*\\S.*'}
                required
              />
              <Input label="E-mail" name="email" type="email" autoComplete="billing email" required />
              <Input label="Celular" name="phone" type="tel" autoComplete="billing tel" required />
              <AddressFields section="billing" />
              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={alternateAddress}
                  aria-controls="shipping-address"
                  onChange={(event) => setAlternateAddress(event.target.checked)}
                />
                Usar outro endereço para entrega
              </label>
            </div>
          </section>
          <fieldset
            id="shipping-address"
            hidden={!alternateAddress}
            disabled={!alternateAddress}
            className={styles.section}
          >
            <legend>Endereço de entrega</legend>
            <div className={`shopPanel ${styles.fields}`}>
              <Input
                label="Nome do destinatário"
                name="shipping-name"
                autoComplete="shipping name"
                pattern={'.*\\S.*'}
                required
              />
              <AddressFields section="shipping" />
            </div>
          </fieldset>
        </div>

        <div className={styles.summary}>
          <section aria-label="Resumo do pedido">
            <ShopHeading>Resumo do pedido</ShopHeading>
            <div className={`shopPanel ${styles.receipt}`}>
              {hasItems ? (
                <>
                  <ul className={styles.products}>
                    {items.map(({ product, quantity }) => (
                      <li className={styles.line} key={product.id}>
                        <span>
                          {quantity} × {product.name}
                        </span>
                        <span>{formatPrice((Math.round(product.price * 100) * quantity) / 100)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className={styles.amounts}>
                    <div className={styles.line}>
                      <dt>Subtotal</dt>
                      <dd>{formatPrice(subtotal)}</dd>
                    </div>
                    <div className={styles.line}>
                      <dt>Frete</dt>
                      <dd>A calcular</dd>
                    </div>
                  </dl>
                  <Link className={styles.textLink} href="/cart">
                    Editar carrinho
                  </Link>
                </>
              ) : (
                <>
                  <p>Seu carrinho está vazio.</p>
                  <Link className={styles.textLink} href="/products">
                    Explorar catálogo
                  </Link>
                </>
              )}
            </div>
          </section>
          <section aria-label="Pagamento">
            <ShopHeading>Pagamento</ShopHeading>
            <div className={`shopPanel ${styles.payment}`}>
              <p>Checkout demonstrativo. Você pode revisar os dados aqui. O pagamento depende de integração.</p>
              <Button className={styles.reviewButton} disabled={!hasItems} type="submit">
                Revisar dados
              </Button>
            </div>
          </section>
          {preview && hasItems ? (
            <section className={`shopPanel ${styles.preview}`} ref={previewRef} tabIndex={-1}>
              <h2>
                <Icon name="check" /> Dados para revisão
              </h2>
              <p>
                {preview.recipient}
                <br />
                {preview.street}
                <br />
                {preview.city}
              </p>
              <p>{preview.email}</p>
              <p>Esta revisão fica nesta tela. O pedido ainda não foi enviado.</p>
            </section>
          ) : null}
        </div>
      </form>
    </main>
  );
}
