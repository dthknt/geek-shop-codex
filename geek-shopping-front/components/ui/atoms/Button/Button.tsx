import type { ComponentProps } from 'react';
import styles from './Button.module.css';

interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary';
}

export default function Button({ variant = 'primary', type = 'button', className, ...props }: ButtonProps) {
  return (
    <button {...props} type={type} className={[styles.button, styles[variant], className].filter(Boolean).join(' ')} />
  );
}
