import {
  AppSettings,
  Category,
  PersistedAppData,
} from '@/types';

export const STORAGE_KEY = 'personal_os_data_v1';
export const CURRENT_SCHEMA_VERSION = 1;
export const APP_VERSION = '1.0.0';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-business', name: 'Business', color: '#6366f1', isDefault: true },
  { id: 'cat-development', name: 'Development', color: '#3b82f6', isDefault: true },
  { id: 'cat-client', name: 'Client Work', color: '#8b5cf6', isDefault: true },
  { id: 'cat-personal', name: 'Personal', color: '#10b981', isDefault: true },
  { id: 'cat-learning', name: 'Learning', color: '#f59e0b', isDefault: true },
  { id: 'cat-finance', name: 'Finance', color: '#14b8a6', isDefault: true },
  { id: 'cat-health', name: 'Health', color: '#ef4444', isDefault: true },
  { id: 'cat-travel', name: 'Travel', color: '#06b6d4', isDefault: true },
  { id: 'cat-other', name: 'Other', color: '#64748b', isDefault: true },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accentColor: 'indigo',
  density: 'comfortable',
  pomodoroMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  big3Limit: 3,
  weekStartDay: 1,
  workingHoursStart: '09:00',
  workingHoursEnd: '18:00',
  appName: 'Personal OS',
  displayName: 'Operator',
  dateFormat: 'MMM d, yyyy',
  timeFormat: '24h',
  defaultRoute: '/',
  browserNotificationsEnabled: false,
};

export function createInitialData(): PersistedAppData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastSavedAt: new Date().toISOString(),
    tasks: [],
    categories: DEFAULT_CATEGORIES,
    projects: [],
    habits: [],
    habitLogs: [],
    focusSessions: [],
    activeTimer: null,
    dailyReviews: {},
    journalEntries: [],
    notifications: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateAndNormalizeData(raw: unknown): {
  valid: boolean;
  data: PersistedAppData;
  error?: string;
} {
  if (!isObject(raw)) {
    return {
      valid: false,
      data: createInitialData(),
      error: 'Backup payload must be a JSON object.',
    };
  }

  if (typeof raw.schemaVersion !== 'number' || raw.schemaVersion < 1) {
    return {
      valid: false,
      data: createInitialData(),
      error: 'Missing or invalid schemaVersion field.',
    };
  }

  const requiredArrays: Array<keyof PersistedAppData> = [
    'tasks',
    'categories',
    'projects',
    'habits',
    'habitLogs',
    'focusSessions',
    'journalEntries',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(raw[key])) {
      return {
        valid: false,
        data: createInitialData(),
        error: `Invalid or missing "${String(key)}" array in backup data.`,
      };
    }
  }

  if (!isObject(raw.settings)) {
    return {
      valid: false,
      data: createInitialData(),
      error: 'Invalid or missing "settings" object in backup data.',
    };
  }

  // Validate task entries minimally so malformed objects don't crash UI
  const tasks = (raw.tasks as unknown[]).filter(
    (t): t is PersistedAppData['tasks'][number] =>
      isObject(t) && typeof t.id === 'string' && typeof t.title === 'string'
  );

  const categories = (raw.categories as unknown[]).filter(
    (c): c is Category =>
      isObject(c) && typeof c.id === 'string' && typeof c.name === 'string'
  );

  const projects = (raw.projects as unknown[]).filter(
    (p): p is PersistedAppData['projects'][number] =>
      isObject(p) && typeof p.id === 'string' && typeof p.name === 'string'
  );

  const habits = (raw.habits as unknown[]).filter(
    (h): h is PersistedAppData['habits'][number] =>
      isObject(h) && typeof h.id === 'string' && typeof h.name === 'string'
  );

  const habitLogs = (raw.habitLogs as unknown[]).filter(
    (l): l is PersistedAppData['habitLogs'][number] =>
      isObject(l) && typeof l.id === 'string' && typeof l.habitId === 'string'
  );

  const focusSessions = (raw.focusSessions as unknown[]).filter(
    (s): s is PersistedAppData['focusSessions'][number] =>
      isObject(s) && typeof s.id === 'string' && typeof s.actualSeconds === 'number'
  );

  const journalEntries = (raw.journalEntries as unknown[]).filter(
    (j): j is PersistedAppData['journalEntries'][number] =>
      isObject(j) && typeof j.id === 'string' && typeof j.date === 'string'
  );

  const notifications = Array.isArray(raw.notifications)
    ? (raw.notifications as unknown[]).filter(
        (n): n is PersistedAppData['notifications'][number] =>
          isObject(n) && typeof n.id === 'string' && typeof n.title === 'string'
      )
    : [];

  const dailyReviews = isObject(raw.dailyReviews)
    ? (raw.dailyReviews as PersistedAppData['dailyReviews'])
    : {};

  const activeTimer = isObject(raw.activeTimer)
    ? (raw.activeTimer as unknown as PersistedAppData['activeTimer'])
    : null;

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings as Partial<AppSettings>),
  };

  return {
    valid: true,
    data: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastSavedAt:
        typeof raw.lastSavedAt === 'string'
          ? raw.lastSavedAt
          : new Date().toISOString(),
      tasks,
      categories: categories.length > 0 ? categories : DEFAULT_CATEGORIES,
      projects,
      habits,
      habitLogs,
      focusSessions,
      activeTimer,
      dailyReviews,
      journalEntries,
      notifications,
      settings,
    },
  };
}

export function loadFromStorage(): {
  data: PersistedAppData;
  corrupted: boolean;
  error?: string;
} {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { data: createInitialData(), corrupted: false };
    }
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return { data: createInitialData(), corrupted: false };
    }
    const parsed: unknown = JSON.parse(serialized);
    const result = validateAndNormalizeData(parsed);
    if (!result.valid) {
      return {
        data: createInitialData(),
        corrupted: true,
        error: result.error,
      };
    }
    return { data: result.data, corrupted: false };
  } catch (err) {
    return {
      data: createInitialData(),
      corrupted: true,
      error:
        err instanceof Error
          ? err.message
          : 'Failed to parse stored Personal OS data.',
    };
  }
}

export function saveToStorage(data: PersistedAppData): {
  ok: boolean;
  error?: string;
} {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'LocalStorage is unavailable.' };
    }
    const payload: PersistedAppData = {
      ...data,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastSavedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to save to LocalStorage (storage quota may be exceeded).',
    };
  }
}

export function getStorageStats(): {
  usedBytes: number;
  usedKB: string;
  estimatedQuotaMB: string;
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || '';
    const bytes = new Blob([raw]).size;
    return {
      usedBytes: bytes,
      usedKB: (bytes / 1024).toFixed(2),
      estimatedQuotaMB: '5.00',
    };
  } catch {
    return { usedBytes: 0, usedKB: '0.00', estimatedQuotaMB: '5.00' };
  }
}
