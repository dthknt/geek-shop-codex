/* Recebe os dados e a imagem do produto e apresenta o resultado do cadastro. */
'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/app/core/api/httpClient';
import { MAX_PRODUCT_IMAGE_BYTES } from '@/app/core/models/catalog';
import Button from '@/components/ui/atoms/Button/Button';
import Input from '@/components/ui/atoms/Input/Input';
import Breadcrumb from '@/components/ui/molecules/Breadcrumb/Breadcrumb';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import { useCreateProduct } from '@/hooks/useCatalog/useCatalog';
import styles from './ProductRegistration.module.css';

export default function ProductRegistration() {
  const mutation = useCreateProduct();
  const [imageError, setImageError] = useState<string>();
  const apiError = mutation.error instanceof ApiError ? mutation.error : undefined;
  const fields = apiError?.fields;
  const imageMessage = imageError ?? fields?.image;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const image = values.get('image');
    if (!(image instanceof File) || image.size === 0 || image.size > MAX_PRODUCT_IMAGE_BYTES) {
      mutation.reset();
      setImageError(
        image instanceof File && image.size > MAX_PRODUCT_IMAGE_BYTES
          ? 'A imagem deve ter no máximo 5 MB.'
          : 'Selecione uma imagem para o produto.',
      );
      return;
    }

    setImageError(undefined);
    mutation.mutate(
      {
        name: String(values.get('name') ?? ''),
        description: String(values.get('description') ?? ''),
        price: String(values.get('price') ?? ''),
        image,
      },
      { onSuccess: () => form.reset() },
    );
  }

  return (
    <main className="shopPage">
      <Breadcrumb current="Cadastrar produto" />
      <ShopHeading as="h1">Cadastrar produto</ShopHeading>
      <form className={`shopPanel ${styles.form}`} onSubmit={submit} aria-busy={mutation.isPending}>
        <fieldset disabled={mutation.isPending} aria-label="Dados do produto">
          <Input
            label="Nome"
            name="name"
            required
            maxLength={150}
            aria-invalid={!!fields?.name}
            aria-describedby={fields?.name ? 'product-name-error' : undefined}
          />
          {fields?.name ? <p id="product-name-error">{fields.name}</p> : null}
          <div className={styles.description}>
            <label htmlFor="product-description">Descrição</label>
            <textarea
              id="product-description"
              name="description"
              required
              maxLength={255}
              rows={4}
              aria-invalid={!!fields?.description}
              aria-describedby={fields?.description ? 'product-description-error' : undefined}
            />
          </div>
          {fields?.description ? <p id="product-description-error">{fields.description}</p> : null}
          <Input
            label="Preço (R$)"
            name="price"
            inputMode="decimal"
            required
            aria-invalid={!!fields?.price}
            aria-describedby={fields?.price ? 'product-price-error' : undefined}
          />
          {fields?.price ? <p id="product-price-error">{fields.price}</p> : null}
          <Input
            label="Imagem"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={() => {
              setImageError(undefined);
              if (fields?.image) mutation.reset();
            }}
            aria-invalid={!!imageMessage}
            aria-describedby={imageMessage ? 'product-image-help product-image-error' : 'product-image-help'}
          />
          <p id="product-image-help" className={styles.help}>
            JPEG, PNG ou WebP. Até 5 MB e 20 megapixels somados entre os quadros.
          </p>
          {imageMessage ? <p id="product-image-error" role="alert">{imageMessage}</p> : null}
          <div className={styles.actions}>
            <Button type="submit">{mutation.isPending ? 'Cadastrando…' : 'Cadastrar produto'}</Button>
            <Link href="/">Voltar à Home</Link>
          </div>
        </fieldset>
        {mutation.isError ? (
          <p role="alert" className={styles.error}>
            {mutation.error.message || 'Não foi possível cadastrar o produto.'}
          </p>
        ) : null}
        {mutation.data ? <p role="status">Produto {mutation.data.name} cadastrado com sucesso.</p> : null}
      </form>
    </main>
  );
}
