import type { ReactNode } from 'react';
import styles from './ShopHeading.module.css';

export default function ShopHeading({
  children,
  as: Heading = 'h2',
}: {
  children: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
}) {
  return <Heading className={styles.heading}>{children}</Heading>;
}
