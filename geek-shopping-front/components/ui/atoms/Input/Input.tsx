import { useId, type ComponentProps } from 'react';
import styles from './Input.module.css';

interface InputProps extends ComponentProps<'input'> {
  label: string;
}

export default function Input({ id, label, className, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={styles.field}>
      <label htmlFor={inputId}>{label}</label>
      <input {...props} id={inputId} className={[styles.input, className].filter(Boolean).join(' ')} />
    </div>
  );
}
