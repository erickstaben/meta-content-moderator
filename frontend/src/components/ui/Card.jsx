import styles from './Card.module.css';

export default function Card({ title, actions, children, className = '', style }) {
  return (
    <section className={`${styles.card} ${className}`} style={style}>
      {(title || actions) && (
        <header className={styles.header}>
          {title ? <h2 className={styles.title}>{title}</h2> : <span />}
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </header>
      )}
      <div className={styles.body}>{children}</div>
    </section>
  );
}
