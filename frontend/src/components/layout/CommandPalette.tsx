import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { COMMAND_ACTIONS } from '@/config/navigation';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function CommandPalette({ open, onClose }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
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
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[15vh]"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-[520px] overflow-hidden rounded-lg border border-border bg-background shadow-lg"
        role="dialog"
        aria-label="Paleta de comandos"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="size-[18px] shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar páginas e ações..."
            className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <ul className="max-h-[320px] overflow-y-auto py-1">
          {filtered.map((action) => (
            <li key={action.id}>
              <button
                type="button"
                className={cn(
                  'w-full px-4 py-2.5 text-left text-sm',
                  'hover:bg-accent hover:text-accent-foreground',
                )}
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
            <li className="px-4 py-6 text-center text-sm text-muted-foreground">
              Nenhum resultado
            </li>
          )}
        </ul>
        <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
          ESC para fechar
        </p>
      </div>
    </div>
  );
}
