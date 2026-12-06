import type { Key, ReactNode } from 'react';
import styles from './DataTable.module.css';

export interface DataTableColumn<Row> {
  id: string;
  heading: string;
  render: (row: Row) => ReactNode;
}

interface DataTableProps<Row> {
  caption: string;
  rows: readonly Row[];
  columns: readonly DataTableColumn<Row>[];
  getRowKey: (row: Row) => Key;
}

export default function DataTable<Row>({ caption, rows, columns, getRowKey }: DataTableProps<Row>) {
  return (
    <div className={styles.container}>
      <table className={styles.table}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ id, heading }) => (
              <th key={id} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map(({ id, render }) => (
                <td key={id}>{render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
