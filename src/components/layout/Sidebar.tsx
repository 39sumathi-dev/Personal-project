import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Flame,
  FolderKanban,
  Hourglass,
  LayoutDashboard,
  Moon,
  Settings,
  Sun,
  SunMedium,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { APP_VERSION } from '@/services/persistence';
import { cn, exportJsonBackup } from '@/utils/helpers';
import { format } from 'date-fns';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/my-day', label: 'My Day', icon: SunMedium },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/focus', label: 'Focus Mode', icon: Clock3 },
  { to: '/procrastination', label: 'Procrastination', icon: Hourglass },
  { to: '/habits', label: 'Habits', icon: Flame },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/journal', label: 'Daily Journal', icon: BookOpen },
  { to: '/archive', label: 'Archive', icon: Archive },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
}) => {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const setCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const exportAllData = useAppStore((s) => s.exportAllData);
  const addToast = useAppStore((s) => s.addToast);

  const cycleTheme = () => {
    const next = settings.theme === 'dark' ? 'light' : 'dark';
    updateSettings({ theme: next });
  };

  const handleBackup = () => {
    exportJsonBackup(exportAllData());
    addToast({
      type: 'success',
      title: 'Backup exported',
      description: 'Saved JSON snapshot to your downloads.',
    });
  };

  const currentDateLabel = format(new Date(), 'EEE, MMM d');

  const content = (
    <div className="flex h-full flex-col bg-surface-1 border-r border-border-subtle">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between px-3.5 border-b border-border-subtle">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground font-bold text-sm shadow-sm">
            P
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-content-primary tracking-tight">
                {settings.appName || 'Personal OS'}
              </div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-content-muted">
                Command Centre
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-content-muted hover:bg-surface-2 hover:text-content-primary transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden flex h-7 w-7 items-center justify-center rounded-md text-content-muted hover:bg-surface-2 hover:text-content-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-content-secondary hover:bg-surface-2 hover:text-content-primary',
                  collapsed && 'justify-center px-2'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom utility strip */}
      <div className="border-t border-border-subtle p-2.5 space-y-2">
        {!collapsed && (
          <div className="flex items-center justify-between px-2 py-1 text-xs text-content-secondary">
            <span>{currentDateLabel}</span>
            <span className="font-mono text-[11px] text-content-muted">
              v{APP_VERSION}
            </span>
          </div>
        )}

        <div
          className={cn(
            'flex items-center gap-1',
            collapsed ? 'flex-col' : 'justify-between'
          )}
        >
          <button
            type="button"
            onClick={cycleTheme}
            title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-content-secondary hover:text-content-primary hover:border-border-strong transition-colors"
          >
            {settings.theme === 'light' ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
            {!collapsed && (
              <span>{settings.theme === 'light' ? 'Dark' : 'Light'}</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleBackup}
            title="Export JSON data backup"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-content-secondary hover:text-content-primary hover:border-border-strong transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            {!collapsed && <span>Backup</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200',
          collapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
