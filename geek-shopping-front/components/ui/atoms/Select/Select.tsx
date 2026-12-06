import { useId, type ComponentProps } from 'react';
import styles from './Select.module.css';

interface SelectProps extends ComponentProps<'select'> {
  label: string;
}

export default function Select({ id, label, className, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={styles.field}>
      <label htmlFor={selectId}>{label}</label>
      <select {...props} id={selectId} className={[styles.select, className].filter(Boolean).join(' ')} />
    </div>
  );
}
