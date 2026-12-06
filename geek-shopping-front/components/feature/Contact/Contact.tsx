'use client';

import Link from 'next/link';
import { useState } from 'react';
import Button from '@/components/ui/atoms/Button/Button';
import Icon from '@/components/ui/atoms/Icon/Icon';
import Input from '@/components/ui/atoms/Input/Input';
import Breadcrumb from '@/components/ui/molecules/Breadcrumb/Breadcrumb';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import styles from './Contact.module.css';

export default function Contact() {
  const [preview, setPreview] = useState(false);

  return (
    <main className="shopPage">
      <Breadcrumb current="Contato" />
      <ShopHeading as="h1">Fale conosco</ShopHeading>
      <div className={styles.columns}>
        <form
          className={`shopPanel ${styles.form}`}
          onSubmit={(event) => {
            event.preventDefault();
            setPreview(true);
          }}
          onChange={() => setPreview(false)}
        >
          <Input label="Nome" name="name" autoComplete="name" required maxLength={120} />
          <Input label="E-mail" type="email" name="email" autoComplete="email" required />
          <Input label="Assunto" name="subject" required maxLength={120} />
          <div className={styles.message}>
            <label htmlFor="contact-message">Mensagem</label>
            <textarea id="contact-message" name="message" required rows={6} maxLength={2000} />
          </div>
          <Button type="submit">Validar mensagem</Button>
          {preview ? <p role="status">Mensagem validada. O envio ainda não está disponível.</p> : null}
        </form>
        <aside className={`shopPanel ${styles.help}`}>
          <Icon name="support" className={styles.helpIcon} />
          <h2>Atendimento</h2>
          <p>Use este formulário para testar uma mensagem ao atendimento.</p>
          <Link href="/products">Consultar o catálogo</Link>
          <Link href="/cart">Conferir o carrinho</Link>
        </aside>
      </div>
    </main>
  );
}
