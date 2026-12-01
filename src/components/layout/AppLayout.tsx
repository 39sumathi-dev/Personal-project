import React, { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from './CommandPalette';
import { QuickAddModal } from '@/components/common/QuickAddModal';
import { ToastContainer } from '@/components/common/ToastContainer';
import { useAppStore } from '@/store/useAppStore';

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

export const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const settings = useAppStore((s) => s.settings);
  const storageCorrupted = useAppStore((s) => s.storageCorrupted);
  const storageError = useAppStore((s) => s.storageError);
  const dismissStorageWarning = useAppStore((s) => s.dismissStorageWarning);
  const commandPaletteOpen = useAppStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const quickAddOpen = useAppStore((s) => s.quickAddOpen);
  const setQuickAddOpen = useAppStore((s) => s.setQuickAddOpen);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const setNotificationsOpen = useAppStore((s) => s.setNotificationsOpen);
  const evaluateDueReminders = useAppStore((s) => s.evaluateDueReminders);

  // Sync theme, accent, density
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      let effectiveDark = settings.theme === 'dark';
      if (settings.theme === 'system') {
        effectiveDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      root.classList.toggle('dark', effectiveDark);
    };

    applyTheme();
    root.setAttribute('data-accent', settings.accentColor);
    root.setAttribute('data-density', settings.density);
    document.title = `${settings.appName || 'Personal OS'} — Productivity Command Centre`;

    if (settings.theme === 'system') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', applyTheme);
      return () => mql.removeEventListener('change', applyTheme);
    }
  }, [settings.theme, settings.accentColor, settings.density, settings.appName]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      if (e.key === 'Escape') {
        if (commandPaletteOpen) setCommandPaletteOpen(false);
        if (quickAddOpen) setQuickAddOpen(false);
        setNotificationsOpen(false);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey || isTypingElement(e.target)) {
        return;
      }
      if (commandPaletteOpen || quickAddOpen) return;

      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        openQuickAdd();
      } else if (key === 'd') {
        e.preventDefault();
        navigate('/');
      } else if (key === 't') {
        e.preventDefault();
        navigate('/tasks');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commandPaletteOpen,
    quickAddOpen,
    navigate,
    openQuickAdd,
    setCommandPaletteOpen,
    setQuickAddOpen,
    setNotificationsOpen,
  ]);

  // Evaluate local reminders on mount & every 30s
  useEffect(() => {
    evaluateDueReminders();
    const id = window.setInterval(() => {
      evaluateDueReminders();
    }, 30000);
    return () => window.clearInterval(id);
  }, [evaluateDueReminders]);

  return (
    <div className="min-h-screen flex bg-surface-0 text-content-primary">
      <Sidebar
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />

        {(storageCorrupted || storageError) && (
          <div className="mx-4 lg:mx-6 mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {storageError ||
                  'Stored browser data was invalid and safely reset to a clean state.'}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissStorageWarning}
              className="p-1 hover:text-white"
              aria-label="Dismiss warning"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <CommandPalette />
      <QuickAddModal />
      <ToastContainer />
    </div>
  );
};
