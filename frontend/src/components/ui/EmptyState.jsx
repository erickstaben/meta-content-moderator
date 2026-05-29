import styles from './EmptyState.module.css';

export default function EmptyState({ title, description, action }) {
  return (
    <div className={styles.empty}>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
