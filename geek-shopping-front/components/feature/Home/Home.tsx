/* Compõe a Home da loja com as vitrines de produtos recentes e do catálogo. */
'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import Button from '@/components/ui/atoms/Button/Button';
import Icon, { type IconName } from '@/components/ui/atoms/Icon/Icon';
import ShopHeading from '@/components/ui/molecules/ShopHeading/ShopHeading';
import { useRecentProducts } from '@/hooks/useCatalog/useCatalog';
import AllProductsSection from './AllProductsSection';
import CatalogProductGrid from './CatalogProductGrid';
import VendorMarquee from './VendorMarquee/VendorMarquee';
import styles from './Home.module.css';

const assets = '/assets/multishop/img';

const slides = [
  {
    image: 'carousel-1.jpg',
    title: 'Seu mundo geek',
    description: 'Acessórios para o seu setup e presentes para quem curte cultura geek.',
    href: '/products',
    action: 'Ver catálogo',
  },
  {
    image: 'carousel-2.jpg',
    title: 'Monte seu setup',
    description: 'Encontre teclados e mouses para estudar, trabalhar e jogar.',
    href: '/products?q=teclado',
    action: 'Ver teclados',
  },
  {
    image: 'carousel-3.jpg',
    title: 'Presentes geek',
    description: 'Encontre uma caneca para presentear ou deixar na sua mesa.',
    href: '/products?q=caneca',
    action: 'Ver canecas',
  },
];

const highlights = [
  { image: 'offer-1.jpg', title: 'Explore a loja', href: '/products', action: 'Ver produtos' },
  { image: 'offer-2.jpg', title: 'Escolha seu presente', href: '/products', action: 'Conferir catálogo' },
];

const shortcuts: { href: string; title: string; icon: IconName }[] = [
  { href: '/products', title: 'Catálogo', icon: 'grid' },
  { href: '/products?q=teclado', title: 'Teclados', icon: 'keyboard' },
  { href: '/products?q=mouse', title: 'Mouses', icon: 'mouse' },
  { href: '/contact', title: 'Atendimento', icon: 'support' },
];

function FeaturedCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const slide = slides[activeIndex];

  function step(offset: number) {
    setActiveIndex((current) => (current + offset + slides.length) % slides.length);
  }

  return (
    <section className={styles.carousel} aria-label="Destaques da loja" aria-roledescription="carrossel">
      <Image
        key={slide.image}
        src={`${assets}/${slide.image}`}
        alt=""
        fill
        sizes="(min-width: 992px) 66vw, 100vw"
        loading={activeIndex === 0 ? 'eager' : undefined}
        className={styles.photo}
      />
      <div aria-live="polite" className={styles.slideContent}>
        <h1>{slide.title}</h1>
        <p>{slide.description}</p>
        <Link className={styles.slideLink} href={slide.href}>
          {slide.action}
        </Link>
      </div>
      <button
        className={`${styles.step} ${styles.previous}`}
        type="button"
        onClick={() => step(-1)}
        aria-label="Destaque anterior"
      >
        <Icon name="left" />
      </button>
      <button
        className={`${styles.step} ${styles.next}`}
        type="button"
        onClick={() => step(1)}
        aria-label="Próximo destaque"
      >
        <Icon name="right" />
      </button>
      <div className={styles.indicators} role="group" aria-label="Selecionar destaque">
        {slides.map(({ title }, index) => (
          <button
            type="button"
            key={title}
            aria-pressed={activeIndex === index}
            aria-label={`Mostrar ${title}`}
            onClick={() => setActiveIndex(index)}
          />
        ))}
      </div>
    </section>
  );
}

export default function Home({ showProductRegistration = false }: { showProductRegistration?: boolean }) {
  const { data: featured, isPending, isError, isFetching, refetch } = useRecentProducts();

  return (
    <main className={`shopPage ${styles.page}`}>
      <div className={styles.hero}>
        <FeaturedCarousel />
        <div className={styles.highlights}>
          {highlights.map(({ image, title, href, action }) => (
            <section key={title} className={styles.highlight}>
              <Image
                src={`${assets}/${image}`}
                alt=""
                fill
                sizes="(min-width: 992px) 33vw, 100vw"
                className={styles.photo}
              />
              <div className={styles.highlightContent}>
                <h2>{title}</h2>
                <Link className="shopButton" href={href}>
                  {action}
                </Link>
              </div>
            </section>
          ))}
        </div>
      </div>

      <nav className={styles.shortcuts} aria-label="Acesso rápido">
        {shortcuts.map(({ href, title, icon }) => (
          <Link href={href} key={title}>
            <Icon name={icon} />
            {title}
          </Link>
        ))}
      </nav>

      <section aria-label="Produtos em destaque">
        <ShopHeading>Produtos em destaque</ShopHeading>
        {showProductRegistration ? (
          <div className={styles.catalogHeader}>
            <Link className="shopButton" href="/products/new">
              Cadastrar produto
            </Link>
          </div>
        ) : null}
        {isPending ? (
          <p className="shopPanel" role="status">
            Carregando produtos…
          </p>
        ) : null}
        {isError ? (
          <div className={`shopPanel ${styles.status}`}>
            <p role="alert">O catálogo está indisponível no momento.</p>
            <Button disabled={isFetching} onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : null}
        {featured?.length === 0 ? <p className="shopPanel">Nenhum produto está disponível no momento.</p> : null}
        {featured?.length ? <CatalogProductGrid products={featured} /> : null}
      </section>
      <VendorMarquee />
      <AllProductsSection />
    </main>
  );
}
