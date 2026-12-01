import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Clock,
  Menu,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { formatTimerSeconds } from '@/utils/date';
import { formatDistanceToNow } from 'date-fns';

interface TopBarProps {
  onOpenMobileNav: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/tasks': 'My Tasks',
  '/my-day': 'My Day',
  '/calendar': 'Calendar',
  '/projects': 'Projects',
  '/focus': 'Focus Mode',
  '/procrastination': 'Procrastination Tracker',
  '/habits': 'Habit Tracker',
  '/analytics': 'Analytics',
  '/journal': 'Daily Journal',
  '/archive': 'Archive',
  '/settings': 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileNav }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const settings = useAppStore((s) => s.settings);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const notifications = useAppStore((s) => s.notifications);
  const notificationsOpen = useAppStore((s) => s.notificationsOpen);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore(
    (s) => s.markAllNotificationsRead
  );
  const clearNotifications = useAppStore((s) => s.clearNotifications);
  const activeTimer = useAppStore((s) => s.activeTimer);

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!activeTimer || !activeTimer.isRunning) {
      setRemainingSeconds(null);
      return;
    }

    const computeRemaining = () => {
      const runningDelta =
        !activeTimer.isPaused && activeTimer.lastResumedAtMs
          ? Math.max(0, Date.now() - activeTimer.lastResumedAtMs)
          : 0;
      const elapsed = activeTimer.accumulatedElapsedMs + runningDelta;
      const remMs = Math.max(0, activeTimer.plannedDurationMs - elapsed);
      setRemainingSeconds(Math.ceil(remMs / 1000));
    };

    computeRemaining();
    const id = window.setInterval(computeRemaining, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Personal OS';
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border-subtle bg-surface-0/85 backdrop-blur-md px-4 lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-content-secondary hover:bg-surface-2 hover:text-content-primary"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="truncate text-base sm:text-lg font-semibold tracking-tight text-content-primary">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        {remainingSeconds !== null && (
          <Link
            to="/focus"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-xs font-mono font-medium text-accent hover:opacity-90 transition-opacity"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatTimerSeconds(remainingSeconds)}</span>
            {activeTimer?.isPaused && (
              <span className="text-[10px] uppercase">Paused</span>
            )}
          </Link>
        )}

        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-1 px-2.5 py-1.5 text-xs text-content-secondary hover:border-border-strong hover:text-content-primary transition-colors"
          title="Search & Command Palette (Ctrl + K)"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search or jump...</span>
          <kbd className="hidden sm:inline-block rounded border border-border-subtle bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-content-muted">
            Ctrl+K
          </kbd>
        </button>

        {/* Quick Add */}
        <button
          type="button"
          onClick={() => openQuickAdd()}
          className="pos-btn-primary py-1.5 px-3 text-xs sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Quick Add</span>
        </button>

        {/* Notifications Panel */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            aria-label="Toggle reminders and notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface-1 text-content-secondary hover:text-content-primary hover:border-border-strong transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setNotificationsOpen(false)}
              />
              <div className="absolute right-0 mt-2 z-50 w-80 sm:w-96 rounded-xl border border-border-strong bg-surface-1 shadow-elevated overflow-hidden">
                <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
                  <div>
                    <h3 className="text-xs font-semibold text-content-primary">
                      Reminders & Notifications
                    </h3>
                    <p className="text-[11px] text-content-muted">
                      Local in-app reminders while Personal OS is open
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {notifications.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          title="Mark all read"
                          className="rounded p-1 text-content-muted hover:bg-surface-2 hover:text-content-primary"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={clearNotifications}
                          title="Clear all"
                          className="rounded p-1 text-content-muted hover:bg-surface-2 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-border-subtle">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-content-muted">
                      No active reminders or notifications right now.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotificationsOpen(false);
                          if (n.route) navigate(n.route);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-surface-2/70 transition-colors ${
                          !n.read ? 'bg-accent-soft/30' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-medium text-content-primary">
                            {n.title}
                          </span>
                          {!n.read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-content-secondary line-clamp-2">
                          {n.message}
                        </p>
                        <span className="mt-1 block text-[10px] text-content-muted">
                          {formatDistanceToNow(new Date(n.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Local Personal Identity */}
        <Link
          to="/settings"
          title="Personal preferences"
          className="hidden sm:flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-1 px-2.5 py-1.5 text-xs font-medium text-content-primary hover:border-border-strong transition-colors"
        >
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-accent">
            <User className="h-3 w-3" />
          </div>
          <span className="max-w-[96px] truncate">
            {settings.displayName || 'Operator'}
          </span>
        </Link>
      </div>
    </header>
  );
};
