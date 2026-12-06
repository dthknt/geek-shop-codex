import styles from './Icon.module.css';

const glyphs = {
  search: '\uf002',
  cart: '\uf07a',
  menu: '\uf0c9',
  down: '\uf107',
  left: '\uf104',
  right: '\uf105',
  check: '\uf00c',
  shipping: '\uf48b',
  exchange: '\uf362',
  support: '\uf2a0',
  heart: '\uf004',
  box: '\uf466',
  plus: '\uf067',
  pause: '\uf04c',
  play: '\uf04b',
  minus: '\uf068',
  close: '\uf00d',
  mail: '\uf0e0',
  list: '\uf03a',
  grid: '\uf009',
  arrow: '\uf062',
  keyboard: '\uf11c',
  mouse: '\uf245',
  mug: '\uf7b6',
} as const;

export type IconName = keyof typeof glyphs;

export default function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <span aria-hidden="true" className={[styles.icon, className].filter(Boolean).join(' ')}>
      {glyphs[name]}
    </span>
  );
}
