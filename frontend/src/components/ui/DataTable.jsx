import EmptyState from './EmptyState';
import styles from './DataTable.module.css';

export default function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  loading = false,
  error = null,
  emptyTitle = 'Sem dados',
  emptyDescription,
  emptyAction,
  onRetry,
}) {
  if (loading) {
    return <div className={styles.state}>A carregar...</div>;
  }

  if (error) {
    return (
      <div className={styles.state}>
        <p>{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Tentar novamente
          </button>
        )}
      </div>
    );
  }

  if (!rows?.length) {
    return (
      <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
    );
  }

  const gridTemplate = columns.map((c) => c.width ?? '1fr').join(' ');

  return (
    <div className={styles.wrap}>
      <div className={`${styles.row} ${styles.head}`} style={{ gridTemplateColumns: gridTemplate }}>
        {columns.map((col) => (
          <span key={col.key}>{col.header}</span>
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={rowKey(row)}
          className={styles.row}
          style={{ gridTemplateColumns: gridTemplate }}
        >
          {columns.map((col) => (
            <div key={col.key} className={styles.cell}>
              {col.render ? col.render(row) : row[col.key]}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
