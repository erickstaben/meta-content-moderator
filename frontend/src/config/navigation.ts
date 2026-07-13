import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  FileText,
  LayoutDashboard,
  ListOrdered,
  Radio,
  Scale,
  Settings,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
};

export type NavSection = {
  id: string;
  label?: string;
  items: NavItem[];
};

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'main',
    items: [{ to: '/dashboard', label: 'Visão geral', icon: LayoutDashboard, end: true }],
  },
  {
    id: 'monitoring',
    label: 'Monitorização',
    items: [
      { to: '/dashboard/profiles', label: 'Licenciados', icon: Users },
      { to: '/dashboard/contents', label: 'Conteúdos', icon: FileText },
      { to: '/dashboard/alerts', label: 'Alertas', icon: AlertTriangle },
    ],
  },
  {
    id: 'operations',
    label: 'Operações',
    items: [
      { to: '/dashboard/ingestion', label: 'Ingestão', icon: Radio },
      { to: '/dashboard/queue', label: 'Fila', icon: ListOrdered },
    ],
  },
  {
    id: 'config',
    label: 'Configuração',
    items: [
      { to: '/dashboard/rules', label: 'Regras', icon: Scale },
      { to: '/dashboard/billing', label: 'Utilização', icon: Wallet },
      { to: '/dashboard/settings', label: 'Definições', icon: Settings },
    ],
  },
];

export const ADMIN_NAV: NavItem = {
  to: '/dashboard/admin',
  label: 'Consola provider',
  icon: Shield,
};

export type CommandAction = {
  id: string;
  label: string;
  path: string;
};

export const COMMAND_ACTIONS: CommandAction[] = [
  { id: 'nav-dashboard', label: 'Ir para Visão geral', path: '/dashboard' },
  { id: 'nav-profiles', label: 'Ir para Licenciados', path: '/dashboard/profiles' },
  { id: 'nav-contents', label: 'Ir para Conteúdos', path: '/dashboard/contents' },
  { id: 'nav-alerts', label: 'Ir para Alertas', path: '/dashboard/alerts' },
  { id: 'nav-ingestion', label: 'Ir para Ingestão', path: '/dashboard/ingestion' },
  { id: 'nav-queue', label: 'Ir para Fila', path: '/dashboard/queue' },
  { id: 'nav-rules', label: 'Ir para Regras', path: '/dashboard/rules' },
  { id: 'nav-settings', label: 'Ir para Definições', path: '/dashboard/settings' },
  { id: 'action-new-profile', label: 'Novo licenciado', path: '/dashboard/profiles?action=new' },
];
