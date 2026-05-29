import styles from './StatusBadge.module.css';

const TONE_CLASS = {
  success: styles.success,
  warning: styles.warning,
  danger: styles.danger,
  neutral: styles.neutral,
  info: styles.info,
};

export default function StatusBadge({ tone = 'neutral', children }) {
  return (
    <span className={`${styles.badge} ${TONE_CLASS[tone] ?? styles.neutral}`}>{children}</span>
  );
}
