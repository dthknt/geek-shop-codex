'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import Button from '@/components/ui/atoms/Button/Button';
import Icon from '@/components/ui/atoms/Icon/Icon';
import styles from './StoreFooter.module.css';

const shopLinks = [
  { href: '/', label: 'Início' },
  { href: '/products', label: 'Catálogo' },
  { href: '/cart', label: 'Carrinho' },
  { href: '/checkout', label: 'Checkout' },
  { href: '/contact', label: 'Contato' },
];

const customerLinks = [
  { href: '/cart', label: 'Meu carrinho' },
  { href: '/checkout', label: 'Revisar pedido' },
  { href: '/contact', label: 'Atendimento' },
];

function FooterLinks({ title, items }: { title: string; items: typeof shopLinks }) {
  return (
    <nav aria-label={title} className={styles.links}>
      <h2>{title}</h2>
      <ul>
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link href={href}>
              <Icon name="right" /> {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function StoreFooter() {
  const [newsletterPreview, setNewsletterPreview] = useState(false);

  return (
    <footer className={styles.footer}>
      <div className={styles.columns}>
        <section className={styles.contact}>
          <h2>Fale conosco</h2>
          <p>Acessórios e produtos para o dia a dia geek.</p>
          <ul>
            <li>
              <Link href="/products">
                <Icon name="box" /> Catálogo da Geek Shopping
              </Link>
            </li>
            <li>
              <Link href="/contact">
                <Icon name="mail" /> Formulário de contato
              </Link>
            </li>
            <li>
              <Link href="/contact">
                <Icon name="support" /> Central de atendimento
              </Link>
            </li>
          </ul>
        </section>
        <FooterLinks title="Acesso rápido" items={shopLinks} />
        <FooterLinks title="Minha compra" items={customerLinks} />
        <section className={styles.newsletter}>
          <h2>Newsletter</h2>
          <p>Novidades e lançamentos da Geek Shopping.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setNewsletterPreview(true);
            }}
            onChange={() => setNewsletterPreview(false)}
          >
            <label htmlFor="footer-email" className="sr-only">
              Seu e-mail
            </label>
            <input id="footer-email" name="email" type="email" autoComplete="email" placeholder="Seu e-mail" required />
            <Button type="submit">Cadastrar</Button>
          </form>
          {newsletterPreview ? (
            <p className={styles.newsletterStatus} role="status">
              O cadastro por e-mail ainda não está disponível.
            </p>
          ) : null}
          <h3>Atalhos da loja</h3>
          <div className={styles.shortcuts}>
            <Link href="/products" aria-label="Catálogo">
              <Icon name="grid" />
            </Link>
            <Link href="/cart" aria-label="Carrinho">
              <Icon name="cart" />
            </Link>
            <Link href="/checkout" aria-label="Checkout">
              <Icon name="check" />
            </Link>
            <Link href="/contact" aria-label="Contato">
              <Icon name="mail" />
            </Link>
          </div>
        </section>
      </div>
      <div className={styles.bottom}>
        <p>
          © <Link href="/">Geek Shopping</Link>. Todos os direitos reservados. Design original por{' '}
          <a href="https://htmlcodex.com">HTML Codex</a>.
        </p>
        <Image
          src="/assets/multishop/img/payments.png"
          alt="Bandeiras de pagamento ilustrativas"
          width={255}
          height={22}
          unoptimized
        />
      </div>
    </footer>
  );
}
