import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, Search } from 'lucide-react';
import { clearStoredAuth } from '@/auth/session';
import { BrandMark } from '@/components/brand/BrandMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ADMIN_NAV, NAV_SECTIONS } from '@/config/navigation';
import { cn } from '@/lib/utils';
import CommandPalette from './CommandPalette';

const SIDEBAR_KEY = 'sidebarCollapsed';
const SECTIONS_KEY = 'navSectionsOpen';

function loadSectionsState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SECTIONS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function formatRole(role: string) {
  if (role === 'SUPER_ADMIN') return 'Super admin';
  if (role === 'TENANT_ADMIN') return 'Admin';
  return role;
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
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function toggleSection(id: string) {
    setSectionsOpen((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleLogout() {
    clearStoredAuth();
    navigate('/login', { replace: true });
  }

  const breadcrumb =
    location.pathname
      .replace('/dashboard', '')
      .split('/')
      .filter(Boolean)
      .join(' / ') || 'visão geral';

  return (
    <>
      <div className="flex min-h-screen">
        <aside
          className={cn(
            'flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200',
            collapsed ? 'w-[72px]' : 'w-[260px]',
          )}
        >
          <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-3">
            {!collapsed && (
              <div className="flex min-w-0 items-center gap-2.5 px-1">
                <BrandMark variant="dark" className="h-7 w-7 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">
                    Monitoria
                  </p>
                  <p className="truncate text-xs text-sidebar-foreground">{tenantSlug}</p>
                </div>
              </div>
            )}
            {collapsed && <BrandMark variant="dark" className="mx-auto h-7 w-7" />}
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          </div>

          <nav className="flex-1 overflow-y-auto p-2">
            {NAV_SECTIONS.map((section) => {
              const isOpen = sectionsOpen[section.id] !== false;
              return (
                <div key={section.id} className="mb-1">
                  {section.label && !collapsed && (
                    <button
                      type="button"
                      className="mb-1 flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/70 hover:text-sidebar-accent-foreground"
                      onClick={() => toggleSection(section.id)}
                    >
                      <span>{section.label}</span>
                      <ChevronDown
                        className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-180')}
                      />
                    </button>
                  )}
                  {(collapsed || isOpen || !section.label) && (
                    <div className="space-y-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            title={collapsed ? item.label : undefined}
                            className={({ isActive }) =>
                              cn(
                                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
                                isActive
                                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                                collapsed && 'justify-center px-2',
                              )
                            }
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden />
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
                  cn(
                    'mt-2 flex items-center gap-2.5 rounded-md border border-sidebar-border px-2.5 py-2 text-sm transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent',
                    collapsed && 'justify-center',
                  )
                }
              >
                <ADMIN_NAV.icon className="h-4 w-4 shrink-0" aria-hidden />
                {!collapsed && <span>{ADMIN_NAV.label}</span>}
              </NavLink>
            )}
          </nav>

          <div className="border-t border-sidebar-border p-2">
            {!collapsed && (
              <p className="mb-2 truncate px-2 text-xs text-sidebar-foreground">{userEmail}</p>
            )}
            <Button
              variant="ghost"
              className={cn(
                'w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                collapsed && 'justify-center px-2',
              )}
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Sair</span>}
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm">
            <span className="text-sm capitalize text-muted-foreground">{breadcrumb}</span>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" className="hidden gap-2 sm:flex" onClick={() => setPaletteOpen(true)}>
                <Search className="h-3.5 w-3.5" />
                Comandos
                <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium">Ctrl+K</kbd>
              </Button>
              <Badge variant="secondary" className="font-normal">
                {formatRole(userRole)}
              </Badge>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-4 md:p-6">
            <Outlet />
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
