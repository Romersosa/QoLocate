import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  MapPin,
  Home,
  Zap,
  MessageSquare,
  FileText,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const MENU_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/users', icon: Users, label: 'Users' },
  { to: '/subscriptions', icon: CreditCard, label: 'Subscriptions' },
  { to: '/cities', icon: MapPin, label: 'Cities & Scores' },
  { to: '/barangays', icon: Home, label: 'Barangays by City' },
  { to: '/pipeline', icon: Zap, label: 'Data Pipeline' },
  { to: '/feedback', icon: MessageSquare, label: 'Resident Comments' },
  { to: '/activity-logs', icon: FileText, label: 'Activity Logs' },
];

function SidebarNav({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate: (to: string) => void;
}) {
  const location = useLocation();

  return (
    <nav className="flex flex-col gap-1 px-2 py-2">
      {MENU_ITEMS.map(({ to, icon: Icon, label }) => {
        const active = location.pathname === to || location.pathname.startsWith(`${to}/`);
        return (
          <button
            key={to}
            type="button"
            onClick={() => onNavigate(to)}
            title={collapsed ? label : undefined}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              active && 'bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary',
              collapsed && 'justify-center px-0'
            )}
          >
            <Icon className="size-4 shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </button>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div
      className={cn(
        'flex h-16 items-center border-b border-sidebar-border px-4',
        collapsed && 'justify-center px-0'
      )}
    >
      {collapsed ? (
        <span className="text-xl font-semibold text-sidebar-foreground">Q</span>
      ) : (
        <div className="leading-tight">
          <p className="text-lg font-semibold text-sidebar-foreground">QoLocate</p>
          <p className="text-xs text-sidebar-foreground/50">Admin Panel</p>
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex h-full min-h-svh bg-muted/40">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col bg-sidebar transition-[width] duration-200 md:flex',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <Brand collapsed={collapsed} />
        <SidebarNav collapsed={collapsed} onNavigate={navigate} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background px-4">
          <div className="flex items-center gap-2">
            {/* Mobile drawer */}
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-60 bg-sidebar p-0 text-sidebar-foreground">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <Brand collapsed={false} />
                <SidebarNav
                  collapsed={false}
                  onNavigate={(to) => {
                    navigate(to);
                    setDrawerOpen(false);
                  }}
                />
              </SheetContent>
            </Sheet>

            <Button
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
