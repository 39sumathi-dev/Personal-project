import { create } from 'zustand';
import {
  ActiveFocusTimer,
  AppSettings,
  Category,
  DailyReview,
  FocusModeType,
  FocusSession,
  Habit,
  HabitLog,
  JournalEntry,
  NotificationItem,
  PersistedAppData,
  PostponementReason,
  Project,
  Task,
  TimeBlock,
  ToastMessage,
} from '@/types';
import {
  createInitialData,
  DEFAULT_CATEGORIES,
  DEFAULT_SETTINGS,
  loadFromStorage,
  saveToStorage,
  validateAndNormalizeData,
} from '@/services/persistence';
import { getNextRecurrenceDate, todayKey } from '@/utils/date';
import { generateId } from '@/utils/helpers';
import { buildSampleDataset } from '@/utils/sampleData';

export interface QuickAddDefaults {
  title?: string;
  dueDate?: string;
  projectId?: string;
  categoryId?: string;
  inMyDay?: string;
}

interface AppStore extends PersistedAppData {
  // Hydration / persistence status
  storageCorrupted: boolean;
  storageError: string | null;

  // Ephemeral UI state
  toasts: ToastMessage[];
  commandPaletteOpen: boolean;
  quickAddOpen: boolean;
  quickAddDefaults: QuickAddDefaults;
  sidebarCollapsed: boolean;
  notificationsOpen: boolean;

  // UI Actions
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  openQuickAdd: (defaults?: QuickAddDefaults) => void;
  setQuickAddOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  dismissStorageWarning: () => void;

  // Task Actions
  createTask: (
    input: Partial<Task> & Pick<Task, 'title'>
  ) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => Task | null;
  archiveTask: (id: string) => void;
  unarchiveTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;
  postponeTask: (
    id: string,
    newDueDate: string,
    reason: PostponementReason,
    note?: string
  ) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  toggleChecklistItem: (taskId: string, itemId: string) => void;
  toggleBig3: (taskId: string, dateStr?: string) => { ok: boolean; reason?: string };
  toggleInMyDay: (taskId: string, dateStr?: string) => void;
  setTaskTimeBlock: (taskId: string, block?: TimeBlock) => void;

  // Category Actions
  addCategory: (name: string, color: string) => Category;
  deleteCategory: (id: string) => void;

  // Project Actions
  createProject: (input: Partial<Project> & Pick<Project, 'name'>) => Project;
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string, deleteRelatedTasks?: boolean) => void;

  // Habit Actions
  createHabit: (input: Partial<Habit> & Pick<Habit, 'name'>) => Habit;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  setHabitLogStatus: (
    habitId: string,
    date: string,
    status: 'completed' | 'skipped' | null
  ) => void;

  // Focus Mode Actions
  startFocusTimer: (
    mode: FocusModeType,
    options?: { taskId?: string; customMinutes?: number }
  ) => void;
  pauseFocusTimer: () => void;
  resumeFocusTimer: () => void;
  finishFocusTimer: (completedFull: boolean) => FocusSession | null;
  resetFocusTimerCycle: () => void;

  // Daily Review / My Day Actions
  getOrCreateDailyReview: (dateStr?: string) => DailyReview;
  updateDailyReview: (dateStr: string, updates: Partial<DailyReview>) => void;
  startMyDaySession: (dateStr: string, big3TaskIds: string[]) => void;
  endMyDaySession: (
    dateStr: string,
    reviewData: Pick<
      DailyReview,
      | 'plannedSummary'
      | 'completedSummary'
      | 'postponedSummary'
      | 'distractions'
      | 'improvements'
    >
  ) => void;

  // Journal Actions
  createJournalEntry: (
    input: Partial<JournalEntry> & Pick<JournalEntry, 'title' | 'date'>
  ) => JournalEntry;
  updateJournalEntry: (id: string, updates: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;

  // Notifications Actions
  addNotification: (
    item: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  evaluateDueReminders: () => void;

  // Settings & Data Management
  updateSettings: (updates: Partial<AppSettings>) => void;
  exportAllData: () => PersistedAppData;
  importBackupJson: (rawJson: string) => { ok: boolean; error?: string };
  clearAllData: () => void;
  loadSampleDataset: () => void;
  removeSampleDataset: () => void;
}

const initialLoad = loadFromStorage();

function persistSnapshot(state: AppStore): { ok: boolean; error?: string } {
  const snapshot: PersistedAppData = {
    schemaVersion: state.schemaVersion,
    lastSavedAt: new Date().toISOString(),
    tasks: state.tasks,
    categories: state.categories,
    projects: state.projects,
    habits: state.habits,
    habitLogs: state.habitLogs,
    focusSessions: state.focusSessions,
    activeTimer: state.activeTimer,
    dailyReviews: state.dailyReviews,
    journalEntries: state.journalEntries,
    notifications: state.notifications,
    settings: state.settings,
  };
  return saveToStorage(snapshot);
}

export const useAppStore = create<AppStore>((set, get) => {
  const commit = (
    updater: (state: AppStore) => Partial<AppStore>
  ): void => {
    set((state) => {
      const patch = updater(state);
      const nextState = { ...state, ...patch, lastSavedAt: new Date().toISOString() };
      const saved = persistSnapshot(nextState);
      if (!saved.ok) {
        return {
          ...patch,
          storageError: saved.error || 'Failed to save changes.',
        };
      }
      return {
        ...patch,
        lastSavedAt: nextState.lastSavedAt,
        storageError: null,
      };
    });
  };

  return {
    ...initialLoad.data,
    storageCorrupted: initialLoad.corrupted,
    storageError: initialLoad.error || null,

    toasts: [],
    commandPaletteOpen: false,
    quickAddOpen: false,
    quickAddDefaults: {},
    sidebarCollapsed: false,
    notificationsOpen: false,

    addToast: (toast) => {
      const id = generateId('toast');
      set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
      setTimeout(() => {
        get().dismissToast(id);
      }, 4000);
    },

    dismissToast: (id) =>
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

    openQuickAdd: (defaults = {}) =>
      set({ quickAddOpen: true, quickAddDefaults: defaults }),

    setQuickAddOpen: (open) =>
      set((s) => ({
        quickAddOpen: open,
        quickAddDefaults: open ? s.quickAddDefaults : {},
      })),

    setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

    setNotificationsOpen: (open) => set({ notificationsOpen: open }),

    dismissStorageWarning: () =>
      set({ storageCorrupted: false, storageError: null }),

    createTask: (input) => {
      const now = new Date().toISOString();
      const task: Task = {
        id: generateId('task'),
        title: input.title.trim(),
        description: input.description ?? '',
        priority: input.priority ?? 'medium',
        status: input.status ?? 'not_started',
        startDate: input.startDate,
        dueDate: input.dueDate,
        dueTime: input.dueTime,
        scheduledBlock: input.scheduledBlock,
        categoryId: input.categoryId ?? 'cat-personal',
        projectId: input.projectId,
        tags: input.tags ?? [],
        estimatedDuration: input.estimatedDuration ?? 30,
        actualDuration: input.actualDuration ?? 0,
        subtasks: input.subtasks ?? [],
        checklist: input.checklist ?? [],
        notes: input.notes ?? '',
        recurrence: input.recurrence ?? { type: 'none' },
        attachments: input.attachments ?? [],
        archived: false,
        inMyDay: input.inMyDay,
        isBig3: input.isBig3,
        big3Order: input.big3Order,
        postponementCount: 0,
        postponementHistory: [],
        reminderMinutesBefore: input.reminderMinutesBefore,
        createdAt: now,
        updatedAt: now,
        completedAt: input.status === 'completed' ? now : undefined,
      };
      commit((s) => ({ tasks: [task, ...s.tasks] }));
      return task;
    },

    updateTask: (id, updates) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) => {
          if (t.id !== id) return t;
          const nextStatus = updates.status ?? t.status;
          const completedAt =
            nextStatus === 'completed'
              ? t.completedAt || now
              : nextStatus !== t.status
              ? undefined
              : t.completedAt;
          return {
            ...t,
            ...updates,
            completedAt,
            updatedAt: now,
          };
        }),
      }));
    },

    deleteTask: (id) => {
      commit((s) => ({
        tasks: s.tasks.filter((t) => t.id !== id),
      }));
    },

    duplicateTask: (id) => {
      const source = get().tasks.find((t) => t.id === id);
      if (!source) return null;
      const now = new Date().toISOString();
      const copy: Task = {
        ...source,
        id: generateId('task'),
        title: `${source.title} (Copy)`,
        status: 'not_started',
        actualDuration: 0,
        archived: false,
        archivedAt: undefined,
        isBig3: undefined,
        big3Order: undefined,
        postponementCount: 0,
        postponementHistory: [],
        subtasks: source.subtasks.map((st) => ({
          ...st,
          id: generateId('st'),
          completed: false,
        })),
        checklist: source.checklist.map((cl) => ({
          ...cl,
          id: generateId('cl'),
          checked: false,
        })),
        createdAt: now,
        updatedAt: now,
        completedAt: undefined,
      };
      commit((s) => ({ tasks: [copy, ...s.tasks] }));
      return copy;
    },

    archiveTask: (id) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) =>
          t.id === id ? { ...t, archived: true, archivedAt: now, updatedAt: now } : t
        ),
      }));
    },

    unarchiveTask: (id) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) =>
          t.id === id
            ? { ...t, archived: false, archivedAt: undefined, updatedAt: now }
            : t
        ),
      }));
    },

    toggleTaskComplete: (id) => {
      const state = get();
      const target = state.tasks.find((t) => t.id === id);
      if (!target) return;

      const now = new Date().toISOString();
      const markingComplete = target.status !== 'completed';
      let spawnedRecurring: Task | null = null;

      if (markingComplete && target.recurrence.type !== 'none') {
        const baseDate = target.dueDate || todayKey();
        const nextDue = getNextRecurrenceDate(baseDate, target.recurrence);
        if (nextDue) {
          spawnedRecurring = {
            ...target,
            id: generateId('task'),
            status: 'not_started',
            dueDate: nextDue,
            actualDuration: 0,
            isBig3: undefined,
            big3Order: undefined,
            inMyDay: nextDue === todayKey() ? todayKey() : undefined,
            postponementCount: 0,
            postponementHistory: [],
            subtasks: target.subtasks.map((st) => ({
              ...st,
              id: generateId('st'),
              completed: false,
            })),
            checklist: target.checklist.map((cl) => ({
              ...cl,
              id: generateId('cl'),
              checked: false,
            })),
            createdAt: now,
            updatedAt: now,
            completedAt: undefined,
          };
        }
      }

      commit((s) => {
        const updated = s.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                status: markingComplete ? ('completed' as const) : ('not_started' as const),
                completedAt: markingComplete ? now : undefined,
                updatedAt: now,
              }
            : t
        );
        return {
          tasks: spawnedRecurring ? [spawnedRecurring, ...updated] : updated,
        };
      });

      if (spawnedRecurring) {
        get().addToast({
          type: 'info',
          title: 'Next recurring task scheduled',
          description: `"${spawnedRecurring.title}" scheduled for ${spawnedRecurring.dueDate}`,
        });
      }
    },

    postponeTask: (id, newDueDate, reason, note) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) => {
          if (t.id !== id) return t;
          const entry = {
            id: generateId('pp'),
            date: now,
            previousDueDate: t.dueDate,
            newDueDate,
            reason,
            note,
          };
          return {
            ...t,
            dueDate: newDueDate,
            postponementCount: t.postponementCount + 1,
            postponementHistory: [...t.postponementHistory, entry],
            updatedAt: now,
          };
        }),
      }));
    },

    toggleSubtask: (taskId, subtaskId) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                subtasks: t.subtasks.map((st) =>
                  st.id === subtaskId ? { ...st, completed: !st.completed } : st
                ),
                updatedAt: now,
              }
            : t
        ),
      }));
    },

    toggleChecklistItem: (taskId, itemId) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                checklist: t.checklist.map((cl) =>
                  cl.id === itemId ? { ...cl, checked: !cl.checked } : cl
                ),
                updatedAt: now,
              }
            : t
        ),
      }));
    },

    toggleBig3: (taskId, dateStr = todayKey()) => {
      const state = get();
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, reason: 'Task not found' };

      const isCurrentlyBig3 = task.isBig3 === dateStr;
      if (!isCurrentlyBig3) {
        const currentBig3 = state.tasks.filter(
          (t) => !t.archived && t.isBig3 === dateStr
        );
        if (currentBig3.length >= state.settings.big3Limit) {
          return {
            ok: false,
            reason: `Daily Big ${state.settings.big3Limit} limit reached. Remove one first.`,
          };
        }
      }

      const now = new Date().toISOString();
      commit((s) => {
        const currentCount = s.tasks.filter(
          (t) => !t.archived && t.isBig3 === dateStr
        ).length;
        return {
          tasks: s.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  isBig3: isCurrentlyBig3 ? undefined : dateStr,
                  big3Order: isCurrentlyBig3 ? undefined : currentCount + 1,
                  inMyDay: isCurrentlyBig3 ? t.inMyDay : dateStr,
                  updatedAt: now,
                }
              : t
          ),
        };
      });
      return { ok: true };
    },

    toggleInMyDay: (taskId, dateStr = todayKey()) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const active = t.inMyDay === dateStr;
          return {
            ...t,
            inMyDay: active ? undefined : dateStr,
            isBig3: active && t.isBig3 === dateStr ? undefined : t.isBig3,
            updatedAt: now,
          };
        }),
      }));
    },

    setTaskTimeBlock: (taskId, block) => {
      const now = new Date().toISOString();
      commit((s) => ({
        tasks: s.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                scheduledBlock: block,
                inMyDay: t.inMyDay || todayKey(),
                updatedAt: now,
              }
            : t
        ),
      }));
    },

    addCategory: (name, color) => {
      const cat: Category = {
        id: generateId('cat'),
        name: name.trim(),
        color,
        isDefault: false,
      };
      commit((s) => ({ categories: [...s.categories, cat] }));
      return cat;
    },

    deleteCategory: (id) => {
      commit((s) => ({
        categories: s.categories.filter((c) => c.id !== id || c.isDefault),
        tasks: s.tasks.map((t) =>
          t.categoryId === id ? { ...t, categoryId: 'cat-other' } : t
        ),
      }));
    },

    createProject: (input) => {
      const now = new Date().toISOString();
      const project: Project = {
        id: generateId('proj'),
        name: input.name.trim(),
        description: input.description ?? '',
        startDate: input.startDate ?? todayKey(),
        targetDate: input.targetDate ?? todayKey(),
        status: input.status ?? 'active',
        priority: input.priority ?? 'medium',
        color: input.color ?? '#6366f1',
        notes: input.notes ?? '',
        createdAt: now,
        updatedAt: now,
      };
      commit((s) => ({ projects: [project, ...s.projects] }));
      return project;
    },

    updateProject: (id, updates) => {
      const now = new Date().toISOString();
      commit((s) => ({
        projects: s.projects.map((p) =>
          p.id === id ? { ...p, ...updates, updatedAt: now } : p
        ),
      }));
    },

    deleteProject: (id, deleteRelatedTasks = false) => {
      commit((s) => ({
        projects: s.projects.filter((p) => p.id !== id),
        tasks: deleteRelatedTasks
          ? s.tasks.filter((t) => t.projectId !== id)
          : s.tasks.map((t) =>
              t.projectId === id ? { ...t, projectId: undefined } : t
            ),
      }));
    },

    createHabit: (input) => {
      const now = new Date().toISOString();
      const habit: Habit = {
        id: generateId('hab'),
        name: input.name.trim(),
        description: input.description ?? '',
        frequency: input.frequency ?? 'daily',
        customDays: input.customDays ?? [1, 3, 5],
        targetCount: input.targetCount ?? 1,
        targetUnit: input.targetUnit ?? 'time',
        startDate: input.startDate ?? todayKey(),
        reminderTime: input.reminderTime,
        color: input.color ?? '#10b981',
        archived: false,
        createdAt: now,
      };
      commit((s) => ({ habits: [habit, ...s.habits] }));
      return habit;
    },

    updateHabit: (id, updates) => {
      commit((s) => ({
        habits: s.habits.map((h) => (h.id === id ? { ...h, ...updates } : h)),
      }));
    },

    deleteHabit: (id) => {
      commit((s) => ({
        habits: s.habits.filter((h) => h.id !== id),
        habitLogs: s.habitLogs.filter((l) => l.habitId !== id),
      }));
    },

    setHabitLogStatus: (habitId, date, status) => {
      const now = new Date().toISOString();
      commit((s) => {
        const filtered = s.habitLogs.filter(
          (l) => !(l.habitId === habitId && l.date === date)
        );
        if (!status) {
          return { habitLogs: filtered };
        }
        const log: HabitLog = {
          id: generateId('hl'),
          habitId,
          date,
          status,
          updatedAt: now,
        };
        return { habitLogs: [...filtered, log] };
      });
    },

    startFocusTimer: (mode, options = {}) => {
      const state = get();
      const { settings } = state;
      let plannedMinutes = settings.pomodoroMinutes;
      if (mode === 'short_break') plannedMinutes = settings.shortBreakMinutes;
      else if (mode === 'long_break') plannedMinutes = settings.longBreakMinutes;
      else if (mode === 'custom' && options.customMinutes) {
        plannedMinutes = Math.max(1, options.customMinutes);
      } else if (options.customMinutes) {
        plannedMinutes = Math.max(1, options.customMinutes);
      }

      const nowMs = Date.now();
      const prevCycle = state.activeTimer?.completedPomodorosInCycle ?? 0;

      const timer: ActiveFocusTimer = {
        isRunning: true,
        isPaused: false,
        mode,
        taskId: options.taskId,
        startedAtMs: nowMs,
        accumulatedElapsedMs: 0,
        lastResumedAtMs: nowMs,
        plannedDurationMs: plannedMinutes * 60 * 1000,
        completedPomodorosInCycle: prevCycle,
      };

      // If task was not_started, move to in_progress when starting focus
      if (options.taskId) {
        const task = state.tasks.find((t) => t.id === options.taskId);
        if (task && task.status === 'not_started') {
          get().updateTask(task.id, { status: 'in_progress' });
        }
      }

      commit(() => ({ activeTimer: timer }));
    },

    pauseFocusTimer: () => {
      const timer = get().activeTimer;
      if (!timer || !timer.isRunning || timer.isPaused || !timer.lastResumedAtMs) {
        return;
      }
      const nowMs = Date.now();
      const additional = Math.max(0, nowMs - timer.lastResumedAtMs);
      commit(() => ({
        activeTimer: {
          ...timer,
          isPaused: true,
          accumulatedElapsedMs: timer.accumulatedElapsedMs + additional,
          lastResumedAtMs: null,
        },
      }));
    },

    resumeFocusTimer: () => {
      const timer = get().activeTimer;
      if (!timer || !timer.isRunning || !timer.isPaused) return;
      commit(() => ({
        activeTimer: {
          ...timer,
          isPaused: false,
          lastResumedAtMs: Date.now(),
        },
      }));
    },

    finishFocusTimer: (completedFull) => {
      const state = get();
      const timer = state.activeTimer;
      if (!timer) return null;

      const nowMs = Date.now();
      const runningDelta =
        !timer.isPaused && timer.lastResumedAtMs
          ? Math.max(0, nowMs - timer.lastResumedAtMs)
          : 0;
      const rawElapsedMs = timer.accumulatedElapsedMs + runningDelta;
      const effectiveMs = completedFull
        ? Math.min(rawElapsedMs, timer.plannedDurationMs) || timer.plannedDurationMs
        : rawElapsedMs;
      const actualSeconds = Math.max(1, Math.round(effectiveMs / 1000));
      const actualMinutes = Math.round((actualSeconds / 60) * 10) / 10;

      const task = timer.taskId
        ? state.tasks.find((t) => t.id === timer.taskId)
        : undefined;

      const isWorkSession = timer.mode === 'pomodoro' || timer.mode === 'custom';
      const session: FocusSession = {
        id: generateId('fs'),
        taskId: task?.id,
        taskTitle: task?.title,
        mode: timer.mode,
        plannedMinutes: Math.round(timer.plannedDurationMs / 60000),
        actualSeconds,
        startedAt: new Date(timer.startedAtMs).toISOString(),
        endedAt: new Date(nowMs).toISOString(),
        completed: completedFull,
      };

      const nextCycle =
        completedFull && timer.mode === 'pomodoro'
          ? (timer.completedPomodorosInCycle + 1) % 4
          : timer.completedPomodorosInCycle;

      commit((s) => ({
        focusSessions:
          actualSeconds >= 5 ? [session, ...s.focusSessions] : s.focusSessions,
        activeTimer: {
          isRunning: false,
          isPaused: false,
          mode: timer.mode,
          taskId: timer.taskId,
          startedAtMs: 0,
          accumulatedElapsedMs: 0,
          lastResumedAtMs: null,
          plannedDurationMs: timer.plannedDurationMs,
          completedPomodorosInCycle: nextCycle,
        },
        tasks:
          task && isWorkSession && actualSeconds >= 5
            ? s.tasks.map((t) =>
                t.id === task.id
                  ? {
                      ...t,
                      actualDuration: Math.round((t.actualDuration + actualMinutes) * 10) / 10,
                      updatedAt: new Date().toISOString(),
                    }
                  : t
              )
            : s.tasks,
      }));

      if (completedFull) {
        const title =
          timer.mode === 'short_break' || timer.mode === 'long_break'
            ? 'Break complete'
            : 'Focus session complete';
        const message = task
          ? `Logged ${Math.round(actualSeconds / 60)}m on "${task.title}"`
          : `Completed ${Math.round(actualSeconds / 60)}m ${timer.mode.replace('_', ' ')} session`;
        get().addNotification({
          type: 'focus',
          title,
          message,
          route: '/focus',
        });
      }

      return actualSeconds >= 5 ? session : null;
    },

    resetFocusTimerCycle: () => {
      commit((s) => ({
        activeTimer: s.activeTimer
          ? { ...s.activeTimer, completedPomodorosInCycle: 0 }
          : null,
      }));
    },

    getOrCreateDailyReview: (dateStr = todayKey()) => {
      const existing = get().dailyReviews[dateStr];
      if (existing) return existing;
      const review: DailyReview = {
        id: generateId('dr'),
        date: dateStr,
        big3TaskIds: [],
        dailyNotes: '',
        plannedSummary: '',
        completedSummary: '',
        postponedSummary: '',
        distractions: '',
        improvements: '',
        updatedAt: new Date().toISOString(),
      };
      return review;
    },

    updateDailyReview: (dateStr, updates) => {
      const existing = get().getOrCreateDailyReview(dateStr);
      const updated: DailyReview = {
        ...existing,
        ...updates,
        date: dateStr,
        updatedAt: new Date().toISOString(),
      };
      commit((s) => ({
        dailyReviews: {
          ...s.dailyReviews,
          [dateStr]: updated,
        },
      }));
    },

    startMyDaySession: (dateStr, big3TaskIds) => {
      const now = new Date().toISOString();
      const existing = get().getOrCreateDailyReview(dateStr);
      commit((s) => ({
        dailyReviews: {
          ...s.dailyReviews,
          [dateStr]: {
            ...existing,
            dayStartedAt: existing.dayStartedAt || now,
            big3TaskIds,
            updatedAt: now,
          },
        },
        tasks: s.tasks.map((t) => {
          const big3Idx = big3TaskIds.indexOf(t.id);
          if (big3Idx !== -1) {
            return {
              ...t,
              isBig3: dateStr,
              big3Order: big3Idx + 1,
              inMyDay: dateStr,
              updatedAt: now,
            };
          }
          if (t.isBig3 === dateStr) {
            return {
              ...t,
              isBig3: undefined,
              big3Order: undefined,
              updatedAt: now,
            };
          }
          return t;
        }),
      }));
    },

    endMyDaySession: (dateStr, reviewData) => {
      const now = new Date().toISOString();
      const existing = get().getOrCreateDailyReview(dateStr);
      commit((s) => ({
        dailyReviews: {
          ...s.dailyReviews,
          [dateStr]: {
            ...existing,
            ...reviewData,
            dayEndedAt: now,
            updatedAt: now,
          },
        },
      }));
    },

    createJournalEntry: (input) => {
      const now = new Date().toISOString();
      const entry: JournalEntry = {
        id: generateId('jr'),
        date: input.date,
        title: input.title.trim(),
        content: input.content ?? '',
        mood: input.mood,
        highlights: input.highlights ?? [],
        challenges: input.challenges ?? '',
        lessonsLearned: input.lessonsLearned ?? '',
        createdAt: now,
        updatedAt: now,
      };
      commit((s) => ({ journalEntries: [entry, ...s.journalEntries] }));
      return entry;
    },

    updateJournalEntry: (id, updates) => {
      const now = new Date().toISOString();
      commit((s) => ({
        journalEntries: s.journalEntries.map((j) =>
          j.id === id ? { ...j, ...updates, updatedAt: now } : j
        ),
      }));
    },

    deleteJournalEntry: (id) => {
      commit((s) => ({
        journalEntries: s.journalEntries.filter((j) => j.id !== id),
      }));
    },

    addNotification: (item) => {
      const state = get();
      if (
        item.dedupeKey &&
        state.notifications.some((n) => n.dedupeKey === item.dedupeKey)
      ) {
        return;
      }

      const notification: NotificationItem = {
        ...item,
        id: generateId('notif'),
        read: false,
        createdAt: new Date().toISOString(),
      };

      commit((s) => ({
        notifications: [notification, ...s.notifications].slice(0, 60),
      }));

      // Trigger browser notification if explicitly granted & enabled
      if (
        state.settings.browserNotificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(item.title, {
            body: item.message,
            tag: item.dedupeKey,
          });
        } catch {
          // Ignore browser Notification failures silently
        }
      }
    },

    markNotificationRead: (id) => {
      commit((s) => ({
        notifications: s.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n
        ),
      }));
    },

    markAllNotificationsRead: () => {
      commit((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, read: true })),
      }));
    },

    clearNotifications: () => {
      commit(() => ({ notifications: [] }));
    },

    evaluateDueReminders: () => {
      const state = get();
      const today = todayKey();
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();

      // Task reminders for tasks due today with a dueTime within next 30 mins or overdue today
      for (const task of state.tasks) {
        if (
          task.archived ||
          task.status === 'completed' ||
          task.status === 'cancelled'
        ) {
          continue;
        }
        if (task.dueDate === today && task.dueTime) {
          const [h, m] = task.dueTime.split(':').map(Number);
          if (!Number.isNaN(h) && !Number.isNaN(m)) {
            const taskMins = h * 60 + m;
            const lead = task.reminderMinutesBefore ?? 15;
            if (nowMins >= taskMins - lead && nowMins <= taskMins + 60) {
              state.addNotification({
                type: 'task_due',
                title: `Task due at ${task.dueTime}`,
                message: task.title,
                relatedId: task.id,
                route: '/tasks',
                dedupeKey: `task-due-${task.id}-${today}`,
              });
            }
          }
        }
      }

      // Habit reminders
      for (const habit of state.habits) {
        if (habit.archived || !habit.reminderTime) continue;
        const alreadyLogged = state.habitLogs.some(
          (l) => l.habitId === habit.id && l.date === today
        );
        if (alreadyLogged) continue;
        const [h, m] = habit.reminderTime.split(':').map(Number);
        if (!Number.isNaN(h) && !Number.isNaN(m)) {
          const habMins = h * 60 + m;
          if (nowMins >= habMins && nowMins <= habMins + 60) {
            state.addNotification({
              type: 'habit_reminder',
              title: 'Habit reminder',
              message: `Time for "${habit.name}"`,
              relatedId: habit.id,
              route: '/habits',
              dedupeKey: `habit-rem-${habit.id}-${today}`,
            });
          }
        }
      }
    },

    updateSettings: (updates) => {
      commit((s) => ({
        settings: { ...s.settings, ...updates },
      }));
    },

    exportAllData: () => {
      const s = get();
      return {
        schemaVersion: s.schemaVersion,
        lastSavedAt: new Date().toISOString(),
        tasks: s.tasks,
        categories: s.categories,
        projects: s.projects,
        habits: s.habits,
        habitLogs: s.habitLogs,
        focusSessions: s.focusSessions,
        activeTimer: s.activeTimer,
        dailyReviews: s.dailyReviews,
        journalEntries: s.journalEntries,
        notifications: s.notifications,
        settings: s.settings,
      };
    },

    importBackupJson: (rawJson) => {
      try {
        const parsed: unknown = JSON.parse(rawJson);
        const result = validateAndNormalizeData(parsed);
        if (!result.valid) {
          return { ok: false, error: result.error || 'Invalid backup structure.' };
        }
        commit(() => ({
          ...result.data,
          storageCorrupted: false,
          storageError: null,
        }));
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? `Invalid JSON: ${err.message}`
              : 'Failed to parse JSON file.',
        };
      }
    },

    clearAllData: () => {
      const fresh = createInitialData();
      commit(() => ({
        ...fresh,
        categories: DEFAULT_CATEGORIES,
        settings: { ...DEFAULT_SETTINGS },
        storageCorrupted: false,
        storageError: null,
      }));
    },

    loadSampleDataset: () => {
      const sample = buildSampleDataset();
      commit((s) => ({
        tasks: [
          ...s.tasks.filter((t) => !t.id.startsWith('sample-')),
          ...sample.tasks,
        ],
        projects: [
          ...s.projects.filter((p) => !p.id.startsWith('sample-')),
          ...sample.projects,
        ],
        habits: [
          ...s.habits.filter((h) => !h.id.startsWith('sample-')),
          ...sample.habits,
        ],
        habitLogs: [
          ...s.habitLogs.filter((l) => !l.id.startsWith('sample-')),
          ...sample.habitLogs,
        ],
        focusSessions: [
          ...s.focusSessions.filter((f) => !f.id.startsWith('sample-')),
          ...sample.focusSessions,
        ],
        journalEntries: [
          ...s.journalEntries.filter((j) => !j.id.startsWith('sample-')),
          ...sample.journalEntries,
        ],
        dailyReviews: {
          ...s.dailyReviews,
          ...sample.dailyReviews,
        },
      }));
    },

    removeSampleDataset: () => {
      commit((s) => {
        const cleanedReviews: Record<string, DailyReview> = {};
        for (const [key, rev] of Object.entries(s.dailyReviews)) {
          if (!rev.id.startsWith('sample-')) {
            cleanedReviews[key] = rev;
          }
        }
        return {
          tasks: s.tasks.filter((t) => !t.id.startsWith('sample-')),
          projects: s.projects.filter((p) => !p.id.startsWith('sample-')),
          habits: s.habits.filter((h) => !h.id.startsWith('sample-')),
          habitLogs: s.habitLogs.filter((l) => !l.id.startsWith('sample-')),
          focusSessions: s.focusSessions.filter((f) => !f.id.startsWith('sample-')),
          journalEntries: s.journalEntries.filter((j) => !j.id.startsWith('sample-')),
          dailyReviews: cleanedReviews,
        };
      });
    },
  };
});
