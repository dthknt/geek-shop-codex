'use client';

import Image from 'next/image';
import { useState } from 'react';
import Icon from '@/components/ui/atoms/Icon/Icon';
import styles from './VendorMarquee.module.css';

const vendors = Array.from({ length: 8 }, (_, index) => `/assets/multishop/img/vendor-${index + 1}.jpg`);

export default function VendorMarquee() {
  const [paused, setPaused] = useState(false);

  return (
    <section className={styles.marquee} aria-label="Logotipos do template">
      <div className={styles.viewport} data-paused={paused}>
        <div className={styles.track} id="vendor-track" aria-hidden="true">
          {[...vendors, ...vendors].map((src, index) => (
            <div className={index >= vendors.length ? `${styles.tile} ${styles.copy}` : styles.tile} key={index}>
              <Image src={src} alt="" width={150} height={150} unoptimized />
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={styles.toggle}
        aria-controls="vendor-track"
        aria-label={paused ? 'Retomar movimento dos logotipos' : 'Pausar movimento dos logotipos'}
        onClick={() => setPaused(!paused)}
      >
        <Icon name={paused ? 'play' : 'pause'} />
      </button>
    </section>
  );
}
