import styles from './MetricCard.module.css';

export default function MetricCard({ label, value, hint, tone = 'default' }) {
  return (
    <article className={`${styles.card} ${styles[tone] ?? ''}`}>
      <p className={styles.label}>{label}</p>
      <p className={styles.value}>{value}</p>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
    </article>
  );
}
