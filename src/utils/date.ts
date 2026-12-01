import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  subDays,
} from 'date-fns';
import {
  AppSettings,
  Habit,
  HabitLog,
  RecurrenceRule,
  Task,
  TaskPriority,
} from '@/types';

export function todayKey(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function safeParseDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  return isValid(parsed) ? parsed : null;
}

export function formatDisplayDate(
  dateStr?: string,
  dateFormat: AppSettings['dateFormat'] = 'MMM d, yyyy'
): string {
  const parsed = safeParseDate(dateStr);
  if (!parsed) return '—';
  return format(parsed, dateFormat);
}

export function formatDisplayTime(
  timeStr?: string,
  timeFormat: AppSettings['timeFormat'] = '24h'
): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  if (timeFormat === '24h') {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDuration(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function formatTimerSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isTaskOverdue(task: Task, refDate: string = todayKey()): boolean {
  if (
    task.archived ||
    task.status === 'completed' ||
    task.status === 'cancelled' ||
    !task.dueDate
  ) {
    return false;
  }
  return task.dueDate < refDate;
}

export function daysPending(task: Task, refDate: string = todayKey()): number {
  const created = safeParseDate(task.createdAt.slice(0, 10));
  const ref = safeParseDate(refDate);
  if (!created || !ref) return 0;
  return Math.max(0, differenceInCalendarDays(ref, created));
}

export function getNextRecurrenceDate(
  currentDueDate: string,
  recurrence: RecurrenceRule
): string | null {
  if (recurrence.type === 'none') return null;
  const base = safeParseDate(currentDueDate) || new Date();
  let next: Date;

  switch (recurrence.type) {
    case 'daily':
      next = addDays(base, 1);
      break;
    case 'weekdays': {
      next = addDays(base, 1);
      while (next.getDay() === 0 || next.getDay() === 6) {
        next = addDays(next, 1);
      }
      break;
    }
    case 'weekly':
      next = addWeeks(base, 1);
      break;
    case 'monthly':
      next = addMonths(base, 1);
      break;
    case 'custom': {
      const interval = Math.max(1, recurrence.interval || 1);
      next = addDays(base, interval);
      break;
    }
    default:
      return null;
  }

  const nextStr = format(next, 'yyyy-MM-dd');
  if (recurrence.endDate && nextStr > recurrence.endDate) {
    return null;
  }
  return nextStr;
}

export function isHabitScheduledForDate(habit: Habit, dateStr: string): boolean {
  if (habit.archived) return false;
  if (dateStr < habit.startDate) return false;
  const parsed = safeParseDate(dateStr);
  if (!parsed) return false;
  const day = parsed.getDay();
  if (habit.frequency === 'daily') return true;
  if (habit.frequency === 'weekdays') return day >= 1 && day <= 5;
  if (habit.frequency === 'custom') {
    const days = habit.customDays || [];
    return days.includes(day);
  }
  return true;
}

export function calculateHabitStreaks(
  habit: Habit,
  logs: HabitLog[],
  refDate: string = todayKey()
): { currentStreak: number; longestStreak: number } {
  const logMap = new Map<string, HabitLog>();
  for (const log of logs) {
    if (log.habitId === habit.id) {
      logMap.set(log.date, log);
    }
  }

  // Calculate longest streak from startDate up to refDate
  const start = safeParseDate(habit.startDate);
  const end = safeParseDate(refDate);
  if (!start || !end || start > end) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 0;
  let running = 0;
  const totalDays = Math.min(3650, differenceInCalendarDays(end, start) + 1);

  for (let i = 0; i < totalDays; i++) {
    const dStr = format(addDays(start, i), 'yyyy-MM-dd');
    if (!isHabitScheduledForDate(habit, dStr)) continue;
    const log = logMap.get(dStr);
    if (log?.status === 'completed') {
      running += 1;
      if (running > longest) longest = running;
    } else if (log?.status === 'skipped') {
      // Skipped days do not break the streak nor increment it
      continue;
    } else {
      // Allow today to still be pending without wiping out yesterday's streak during longest check
      if (dStr !== refDate) {
        running = 0;
      }
    }
  }

  // Calculate current streak backwards from refDate
  let current = 0;
  for (let i = 0; i < totalDays; i++) {
    const dStr = format(subDays(end, i), 'yyyy-MM-dd');
    if (dStr < habit.startDate) break;
    if (!isHabitScheduledForDate(habit, dStr)) continue;
    const log = logMap.get(dStr);
    if (log?.status === 'completed') {
      current += 1;
    } else if (log?.status === 'skipped') {
      continue;
    } else {
      if (i === 0) {
        // Today not yet completed doesn't kill yesterday's active streak
        continue;
      }
      break;
    }
  }

  return { currentStreak: current, longestStreak: Math.max(longest, current) };
}

export const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; color: string; bg: string; border: string }
> = {
  critical: {
    label: 'Critical',
    color: 'text-rose-400',
    bg: 'bg-rose-500/12',
    border: 'border-rose-500/30',
  },
  high: {
    label: 'High',
    color: 'text-amber-400',
    bg: 'bg-amber-500/12',
    border: 'border-amber-500/30',
  },
  medium: {
    label: 'Medium',
    color: 'text-sky-400',
    bg: 'bg-sky-500/12',
    border: 'border-sky-500/30',
  },
  low: {
    label: 'Low',
    color: 'text-slate-400',
    bg: 'bg-slate-500/12',
    border: 'border-slate-500/30',
  },
};
