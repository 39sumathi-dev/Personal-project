export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';
export type TaskStatus = 'not_started' | 'in_progress' | 'completed' | 'cancelled';

export type RecurrenceType =
  | 'none'
  | 'daily'
  | 'weekdays'
  | 'weekly'
  | 'monthly'
  | 'custom';

export interface RecurrenceRule {
  type: RecurrenceType;
  interval?: number;
  endDate?: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface TaskAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  lastModified: number;
  note?: string;
}

export type PostponementReason =
  | 'Not interested'
  | 'Too difficult'
  | "Don't know where to start"
  | 'Waiting for someone'
  | 'Distracted'
  | 'Not enough time'
  | 'Other';

export interface PostponementEntry {
  id: string;
  date: string;
  previousDueDate?: string;
  newDueDate?: string;
  reason: PostponementReason;
  note?: string;
}

export interface TimeBlock {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate?: string;
  dueDate?: string;
  dueTime?: string;
  scheduledBlock?: TimeBlock;
  categoryId: string;
  projectId?: string;
  tags: string[];
  estimatedDuration: number; // minutes
  actualDuration: number;    // minutes
  subtasks: Subtask[];
  checklist: ChecklistItem[];
  notes: string;
  recurrence: RecurrenceRule;
  attachments: TaskAttachment[];
  archived: boolean;
  archivedAt?: string;
  inMyDay?: string; // yyyy-MM-dd
  isBig3?: string;  // yyyy-MM-dd
  big3Order?: number;
  postponementCount: number;
  postponementHistory: PostponementEntry[];
  reminderMinutesBefore?: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  isDefault?: boolean;
}

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';

export interface Project {
  id: string;
  name: string;
  description: string;
  startDate: string;
  targetDate: string;
  status: ProjectStatus;
  priority: TaskPriority;
  color: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type HabitFrequency = 'daily' | 'weekdays' | 'custom';

export interface Habit {
  id: string;
  name: string;
  description: string;
  frequency: HabitFrequency;
  customDays?: number[]; // 0 = Sun ... 6 = Sat
  targetCount: number;
  targetUnit?: string;
  startDate: string;
  reminderTime?: string;
  color: string;
  archived: boolean;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // yyyy-MM-dd
  status: 'completed' | 'skipped';
  count?: number;
  updatedAt: string;
}

export type FocusModeType = 'pomodoro' | 'short_break' | 'long_break' | 'custom';

export interface FocusSession {
  id: string;
  taskId?: string;
  taskTitle?: string;
  mode: FocusModeType;
  plannedMinutes: number;
  actualSeconds: number;
  startedAt: string;
  endedAt: string;
  completed: boolean;
}

export interface ActiveFocusTimer {
  isRunning: boolean;
  isPaused: boolean;
  mode: FocusModeType;
  taskId?: string;
  startedAtMs: number;
  accumulatedElapsedMs: number;
  lastResumedAtMs: number | null;
  plannedDurationMs: number;
  completedPomodorosInCycle: number;
}

export interface DailyReview {
  id: string;
  date: string; // yyyy-MM-dd
  dayStartedAt?: string;
  dayEndedAt?: string;
  big3TaskIds: string[];
  dailyNotes: string;
  plannedSummary: string;
  completedSummary: string;
  postponedSummary: string;
  distractions: string;
  improvements: string;
  updatedAt: string;
}

export type JournalMood =
  | 'energized'
  | 'focused'
  | 'calm'
  | 'neutral'
  | 'tired'
  | 'stressed';

export interface JournalEntry {
  id: string;
  date: string; // yyyy-MM-dd
  title: string;
  content: string;
  mood?: JournalMood;
  highlights: string[];
  challenges: string;
  lessonsLearned: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  type: 'task_due' | 'habit_reminder' | 'focus' | 'system';
  title: string;
  message: string;
  relatedId?: string;
  route?: string;
  read: boolean;
  createdAt: string;
  dedupeKey?: string;
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentColor = 'indigo' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet';
export type DensityMode = 'comfortable' | 'compact';

export interface AppSettings {
  theme: ThemeMode;
  accentColor: AccentColor;
  density: DensityMode;
  pomodoroMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  big3Limit: number;
  weekStartDay: 0 | 1;
  workingHoursStart: string;
  workingHoursEnd: string;
  appName: string;
  displayName: string;
  dateFormat: 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
  timeFormat: '12h' | '24h';
  defaultRoute: string;
  browserNotificationsEnabled: boolean;
}

export interface PersistedAppData {
  schemaVersion: number;
  lastSavedAt: string;
  tasks: Task[];
  categories: Category[];
  projects: Project[];
  habits: Habit[];
  habitLogs: HabitLog[];
  focusSessions: FocusSession[];
  activeTimer: ActiveFocusTimer | null;
  dailyReviews: Record<string, DailyReview>;
  journalEntries: JournalEntry[];
  notifications: NotificationItem[];
  settings: AppSettings;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
