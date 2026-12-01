import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Flame,
  FolderKanban,
  Plus,
  Search,
  Tag,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

const NAV_COMMANDS = [
  { id: 'nav-dash', label: 'Go to Dashboard', route: '/', shortcut: 'D' },
  { id: 'nav-tasks', label: 'Go to My Tasks', route: '/tasks', shortcut: 'T' },
  { id: 'nav-day', label: 'Go to My Day', route: '/my-day' },
  { id: 'nav-cal', label: 'Go to Calendar', route: '/calendar' },
  { id: 'nav-proj', label: 'Go to Projects', route: '/projects' },
  { id: 'nav-focus', label: 'Go to Focus Mode', route: '/focus' },
  { id: 'nav-proc', label: 'Go to Procrastination Tracker', route: '/procrastination' },
  { id: 'nav-hab', label: 'Go to Habits', route: '/habits' },
  { id: 'nav-ana', label: 'Go to Analytics', route: '/analytics' },
  { id: 'nav-jour', label: 'Go to Daily Journal', route: '/journal' },
  { id: 'nav-arch', label: 'Go to Archive', route: '/archive' },
  { id: 'nav-set', label: 'Go to Settings', route: '/settings' },
];

export const CommandPalette: React.FC = () => {
  const navigate = useNavigate();
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const categories = useAppStore((s) => s.categories);
  const habits = useAppStore((s) => s.habits);
  const journalEntries = useAppStore((s) => s.journalEntries);

  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchedNav = NAV_COMMANDS.filter((c) =>
      c.label.toLowerCase().includes(q)
    );

    if (!q) {
      return {
        nav: matchedNav.slice(0, 6),
        tasks: tasks.filter((t) => !t.archived).slice(0, 4),
        projects: projects.slice(0, 3),
        categories: [] as typeof categories,
        habits: [] as typeof habits,
        journal: [] as typeof journalEntries,
      };
    }

    return {
      nav: matchedNav,
      tasks: tasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q) ||
            t.tags.some((tag) => tag.toLowerCase().includes(q))
        )
        .slice(0, 6),
      projects: projects
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        )
        .slice(0, 4),
      categories: categories
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 4),
      habits: habits
        .filter(
          (h) =>
            !h.archived &&
            (h.name.toLowerCase().includes(q) ||
              h.description.toLowerCase().includes(q))
        )
        .slice(0, 4),
      journal: journalEntries
        .filter(
          (j) =>
            j.title.toLowerCase().includes(q) ||
            j.content.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [query, tasks, projects, categories, habits, journalEntries]);

  if (!open) return null;

  const go = (route: string) => {
    setOpen(false);
    navigate(route);
  };

  const hasAnyResults =
    results.nav.length > 0 ||
    results.tasks.length > 0 ||
    results.projects.length > 0 ||
    results.categories.length > 0 ||
    results.habits.length > 0 ||
    results.journal.length > 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/65 backdrop-blur-[2px] pt-[12vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-border-strong bg-surface-1 shadow-elevated overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-3">
          <Search className="h-4 w-4 text-content-muted shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, projects, categories, habits, journal, or commands..."
            className="w-full bg-transparent text-sm text-content-primary placeholder:text-content-muted focus:outline-none"
          />
          <kbd className="rounded border border-border-subtle bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-content-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {/* Quick Action */}
          <div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openQuickAdd({ title: query.trim() || undefined });
              }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-accent hover:bg-accent-soft transition-colors"
            >
              <span className="flex items-center gap-2">
                <Plus className="h-3.5 w-3.5" />
                {query.trim()
                  ? `Create task "${query.trim()}"`
                  : 'Create new task'}
              </span>
              <kbd className="rounded border border-border-subtle bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-content-muted">
                N
              </kbd>
            </button>
          </div>

          {results.tasks.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted">
                Tasks
              </div>
              {results.tasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => go(`/tasks?highlight=${t.id}`)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-surface-2 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <CheckSquare className="h-3.5 w-3.5 text-content-muted shrink-0" />
                    <span className="truncate text-content-primary font-medium">
                      {t.title}
                    </span>
                  </span>
                  <span className="text-[11px] text-content-muted shrink-0 ml-2">
                    {t.dueDate || t.priority}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.projects.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted">
                Projects
              </div>
              {results.projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go(`/projects?project=${p.id}`)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-surface-2 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <FolderKanban className="h-3.5 w-3.5 text-content-muted" />
                    <span className="text-content-primary font-medium">
                      {p.name}
                    </span>
                  </span>
                  <span className="text-[11px] text-content-muted capitalize">
                    {p.status.replace('_', ' ')}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.categories.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted">
                Categories
              </div>
              {results.categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => go(`/tasks?category=${c.id}`)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-surface-2 transition-colors"
                >
                  <Tag className="h-3.5 w-3.5 text-content-muted" />
                  <span className="text-content-primary">{c.name}</span>
                </button>
              ))}
            </div>
          )}

          {results.habits.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted">
                Habits
              </div>
              {results.habits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => go('/habits')}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs hover:bg-surface-2 transition-colors"
                >
                  <Flame className="h-3.5 w-3.5 text-content-muted" />
                  <span className="text-content-primary">{h.name}</span>
                </button>
              ))}
            </div>
          )}

          {results.journal.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted">
                Journal Entries
              </div>
              {results.journal.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => go('/journal')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-surface-2 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <BookOpen className="h-3.5 w-3.5 text-content-muted shrink-0" />
                    <span className="truncate text-content-primary">
                      {j.title}
                    </span>
                  </span>
                  <span className="text-[11px] text-content-muted ml-2">
                    {j.date}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.nav.length > 0 && (
            <div>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-content-muted">
                Navigation
              </div>
              {results.nav.map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => go(cmd.route)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-content-secondary hover:bg-surface-2 hover:text-content-primary transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <ArrowRight className="h-3.5 w-3.5 text-content-muted" />
                    <span>{cmd.label}</span>
                  </span>
                  {cmd.shortcut && (
                    <kbd className="rounded border border-border-subtle bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-content-muted">
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              ))}
            </div>
          )}

          {!hasAnyResults && (
            <div className="py-6 text-center text-xs text-content-muted">
              No matching records found for "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
