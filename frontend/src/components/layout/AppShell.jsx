import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, Search } from 'lucide-react';
import { clearStoredAuth } from '../../auth/session';
import { ADMIN_NAV, NAV_SECTIONS } from '../../config/navigation';
import CommandPalette from './CommandPalette';
import styles from './AppShell.module.css';

const SIDEBAR_KEY = 'sidebarCollapsed';
const SECTIONS_KEY = 'navSectionsOpen';

function loadSectionsState() {
  try {
    const raw = localStorage.getItem(SECTIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(SIDEBAR_KEY) === 'true',
  );
  const [sectionsOpen, setSectionsOpen] = useState(loadSectionsState);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const userEmail = localStorage.getItem('userEmail') ?? '';
  const userRole = localStorage.getItem('userRole') ?? '';
  const tenantSlug = localStorage.getItem('tenantSlug') ?? 'default';
  const isSuperAdmin = userRole === 'SUPER_ADMIN';

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify(sectionsOpen));
  }, [sectionsOpen]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function toggleSection(id) {
    setSectionsOpen((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleLogout() {
    clearStoredAuth();
    navigate('/login', { replace: true });
  }

  const breadcrumb = location.pathname
    .replace('/dashboard', '')
    .split('/')
    .filter(Boolean)
    .join(' / ') || 'visão geral';

  return (
    <>
      <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarTop}>
            {!collapsed && (
              <div className={styles.brand}>
                <strong>Monitoria</strong>
                <span>{tenantSlug}</span>
              </div>
            )}
            <button
              type="button"
              className={styles.collapseBtn}
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            >
              {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>
          </div>

          <nav className={styles.nav}>
            {NAV_SECTIONS.map((section) => {
              const isOpen = sectionsOpen[section.id] !== false;
              return (
                <div key={section.id} className={styles.section}>
                  {section.label && !collapsed && (
                    <button
                      type="button"
                      className={styles.sectionLabel}
                      onClick={() => toggleSection(section.id)}
                    >
                      <span>{section.label}</span>
                      <ChevronDown
                        size={14}
                        className={isOpen ? styles.chevronOpen : ''}
                      />
                    </button>
                  )}
                  {(collapsed || isOpen || !section.label) && (
                    <div className={styles.sectionItems}>
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            title={collapsed ? item.label : undefined}
                            className={({ isActive }) =>
                              `${styles.navLink} ${isActive ? styles.navActive : ''}`
                            }
                          >
                            <Icon size={18} aria-hidden />
                            {!collapsed && <span>{item.label}</span>}
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {isSuperAdmin && (
              <NavLink
                to={ADMIN_NAV.to}
                title={collapsed ? ADMIN_NAV.label : undefined}
                className={({ isActive }) =>
                  `${styles.navLink} ${styles.adminLink} ${isActive ? styles.navActive : ''}`
                }
              >
                <ADMIN_NAV.icon size={18} aria-hidden />
                {!collapsed && <span>{ADMIN_NAV.label}</span>}
              </NavLink>
            )}
          </nav>

          <div className={styles.sidebarFooter}>
            {!collapsed && <span className={styles.userEmail}>{userEmail}</span>}
            <button type="button" className={styles.logoutBtn} onClick={handleLogout} title="Sair">
              <LogOut size={18} />
              {!collapsed && <span>Sair</span>}
            </button>
          </div>
        </aside>

        <div className={styles.main}>
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <span className={styles.breadcrumb}>{breadcrumb}</span>
            </div>
            <div className={styles.topbarRight}>
              <button
                type="button"
                className={styles.cmdBtn}
                onClick={() => setPaletteOpen(true)}
              >
                <Search size={16} />
                <span>Comandos</span>
                <kbd>Ctrl+K</kbd>
              </button>
              <span className={styles.roleBadge}>{userRole}</span>
            </div>
          </header>
          <div className={styles.content}>
            <Outlet />
          </div>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
