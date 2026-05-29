import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { clearStoredAuth } from '../../auth/session';
import Button from '../ui/Button';
import styles from './AppShell.module.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Visao geral', end: true },
  { to: '/dashboard/profiles', label: 'Perfis licenciados' },
  { to: '/dashboard/ingestion', label: 'Ingestao' },
];

export default function AppShell() {
  const navigate = useNavigate();
  const userEmail = localStorage.getItem('userEmail') ?? '';
  const tenantSlug = localStorage.getItem('tenantSlug') ?? 'default';

  function handleLogout() {
    clearStoredAuth();
    navigate('/login', { replace: true });
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <strong>Monitoria</strong>
          <span>Tenant: {tenantSlug}</span>
        </div>

        <nav className={styles.nav}>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navActive : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <span className={styles.userEmail}>{userEmail}</span>
          <button type="button" className={styles.sidebarLogout} onClick={handleLogout}>
            Sair
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <Button variant="secondary" onClick={handleLogout}>
            Terminar sessao
          </Button>
        </header>
        <div className={styles.content}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
