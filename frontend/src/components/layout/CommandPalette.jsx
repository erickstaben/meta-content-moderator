import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { COMMAND_ACTIONS } from '../../config/navigation';
import styles from './CommandPalette.module.css';

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ACTIONS;
    return COMMAND_ACTIONS.filter((a) => a.label.toLowerCase().includes(q));
  }, [query]);

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div
        className={styles.panel}
        role="dialog"
        aria-label="Paleta de comandos"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.search}>
          <Search size={18} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar páginas e ações..."
          />
        </div>
        <ul className={styles.list}>
          {filtered.map((action) => (
            <li key={action.id}>
              <button
                type="button"
                onClick={() => {
                  navigate(action.path);
                  onClose();
                }}
              >
                {action.label}
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className={styles.empty}>Nenhum resultado</li>
          )}
        </ul>
        <p className={styles.hint}>ESC para fechar</p>
      </div>
    </div>
  );
}
