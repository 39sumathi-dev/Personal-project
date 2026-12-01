import { format, isWithinInterval, parseISO, subDays } from 'date-fns';
import {
  FocusSession,
  Habit,
  HabitLog,
  PostponementReason,
  Task,
} from '@/types';
import {
  isHabitScheduledForDate,
  isTaskOverdue,
  safeParseDate,
  todayKey,
} from './date';

export function getDashboardMetrics(
  tasks: Task[],
  habits: Habit[],
  habitLogs: HabitLog[],
  focusSessions: FocusSession[],
  refDate: string = todayKey()
) {
  const activeTasks = tasks.filter((t) => !t.archived && t.status !== 'cancelled');
  const todayTasks = activeTasks.filter(
    (t) => t.dueDate === refDate || t.inMyDay === refDate
  );
  const completedTodayTasks = todayTasks.filter((t) => t.status === 'completed');
  const pendingTasks = activeTasks.filter((t) => t.status !== 'completed');
  const overdueTasks = activeTasks.filter((t) => isTaskOverdue(t, refDate));

  const big3Tasks = activeTasks
    .filter((t) => t.isBig3 === refDate)
    .sort((a, b) => (a.big3Order ?? 99) - (b.big3Order ?? 99));

  // Focus time today (work sessions only)
  const todayFocusSeconds = focusSessions
    .filter(
      (s) =>
        (s.mode === 'pomodoro' || s.mode === 'custom') &&
        s.startedAt.slice(0, 10) === refDate
    )
    .reduce((acc, s) => acc + s.actualSeconds, 0);

  const todayFocusMinutes = Math.round(todayFocusSeconds / 60);

  // Habits scheduled today
  const scheduledHabitsToday = habits.filter((h) =>
    isHabitScheduledForDate(h, refDate)
  );
  const completedHabitsToday = scheduledHabitsToday.filter((h) =>
    habitLogs.some(
      (l) => l.habitId === h.id && l.date === refDate && l.status === 'completed'
    )
  );

  const dailyCompletionRate =
    todayTasks.length > 0
      ? Math.round((completedTodayTasks.length / todayTasks.length) * 100)
      : 0;

  const habitCompletionRate =
    scheduledHabitsToday.length > 0
      ? Math.round(
          (completedHabitsToday.length / scheduledHabitsToday.length) * 100
        )
      : 0;

  // Productivity score (0-100) derived strictly from actual activity today
  const hasAnyTodayWork =
    todayTasks.length > 0 ||
    scheduledHabitsToday.length > 0 ||
    todayFocusMinutes > 0;

  let productivityScore = 0;
  if (hasAnyTodayWork) {
    const taskScore =
      todayTasks.length > 0
        ? (completedTodayTasks.length / todayTasks.length) * 45
        : 0;
    const big3Completed = big3Tasks.filter((t) => t.status === 'completed').length;
    const big3Score =
      big3Tasks.length > 0 ? (big3Completed / big3Tasks.length) * 20 : 0;
    const focusScore = Math.min(20, (todayFocusMinutes / 120) * 20);
    const habitScore =
      scheduledHabitsToday.length > 0
        ? (completedHabitsToday.length / scheduledHabitsToday.length) * 15
        : 0;

    // Normalize weights to available components so score stays fair
    const maxPossible =
      (todayTasks.length > 0 ? 45 : 0) +
      (big3Tasks.length > 0 ? 20 : 0) +
      20 +
      (scheduledHabitsToday.length > 0 ? 15 : 0);

    const raw = taskScore + big3Score + focusScore + habitScore;
    productivityScore =
      maxPossible > 0 ? Math.min(100, Math.round((raw / maxPossible) * 100)) : 0;
  }

  // Last 7 days productivity & focus chart
  const baseDate = safeParseDate(refDate) || new Date();
  const weeklyData = Array.from({ length: 7 }, (_, idx) => {
    const d = subDays(baseDate, 6 - idx);
    const dKey = format(d, 'yyyy-MM-dd');
    const completedCount = tasks.filter(
      (t) => t.completedAt && t.completedAt.slice(0, 10) === dKey
    ).length;
    const focusMins = Math.round(
      focusSessions
        .filter(
          (s) =>
            (s.mode === 'pomodoro' || s.mode === 'custom') &&
            s.startedAt.slice(0, 10) === dKey
        )
        .reduce((sum, s) => sum + s.actualSeconds, 0) / 60
    );
    return {
      date: dKey,
      label: format(d, 'EEE'),
      completedTasks: completedCount,
      focusMinutes: focusMins,
    };
  });

  // Current overall productivity streak (consecutive days with >=1 completed task, focus session, or completed habit)
  let currentStreak = 0;
  for (let i = 0; i < 365; i++) {
    const dKey = format(subDays(baseDate, i), 'yyyy-MM-dd');
    const didTask = tasks.some(
      (t) => t.completedAt && t.completedAt.slice(0, 10) === dKey
    );
    const didFocus = focusSessions.some(
      (s) =>
        (s.mode === 'pomodoro' || s.mode === 'custom') &&
        s.startedAt.slice(0, 10) === dKey &&
        s.actualSeconds >= 60
    );
    const didHabit = habitLogs.some(
      (l) => l.date === dKey && l.status === 'completed'
    );
    if (didTask || didFocus || didHabit) {
      currentStreak += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }

  return {
    totalTasksToday: todayTasks.length,
    completedTasksToday: completedTodayTasks.length,
    pendingTasksCount: pendingTasks.length,
    overdueTasksCount: overdueTasks.length,
    todayFocusMinutes,
    productivityScore,
    dailyCompletionRate,
    habitCompletionRate,
    scheduledHabitsTodayCount: scheduledHabitsToday.length,
    completedHabitsTodayCount: completedHabitsToday.length,
    currentStreak,
    weeklyData,
    big3Tasks,
  };
}

export type DateRangeFilter = '7d' | '30d' | '90d' | 'all';

export function filterByDateRange(
  isoDate: string | undefined,
  range: DateRangeFilter,
  refDate: Date = new Date()
): boolean {
  if (!isoDate) return false;
  if (range === 'all') return true;
  const parsed = safeParseDate(isoDate.slice(0, 10));
  if (!parsed) return false;
  const days = range === '7d' ? 6 : range === '30d' ? 29 : 89;
  const start = subDays(refDate, days);
  return isWithinInterval(parsed, {
    start: new Date(start.getFullYear(), start.getMonth(), start.getDate()),
    end: new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 23, 59, 59),
  });
}

export function getProcrastinationStats(tasks: Task[]) {
  const active = tasks.filter((t) => !t.archived && t.status !== 'cancelled');
  const overdue = active.filter((t) => isTaskOverdue(t));
  const postponed = active.filter((t) => t.postponementCount > 0);
  const repeatedlyPostponed = active.filter((t) => t.postponementCount >= 2);

  const reasonCounts = new Map<PostponementReason, number>();
  const categoryPostponements = new Map<string, number>();

  for (const t of tasks) {
    if (t.postponementCount > 0) {
      categoryPostponements.set(
        t.categoryId,
        (categoryPostponements.get(t.categoryId) || 0) + t.postponementCount
      );
      for (const entry of t.postponementHistory) {
        reasonCounts.set(entry.reason, (reasonCounts.get(entry.reason) || 0) + 1);
      }
    }
  }

  return {
    overdue,
    postponed,
    repeatedlyPostponed,
    reasonCounts,
    categoryPostponements,
  };
}

export function getMostProductiveTimePeriod(focusSessions: FocusSession[]): string {
  const workSessions = focusSessions.filter(
    (s) => (s.mode === 'pomodoro' || s.mode === 'custom') && s.actualSeconds > 0
  );
  if (workSessions.length === 0) return 'Insufficient data';

  const buckets = {
    'Morning (05:00–11:59)': 0,
    'Afternoon (12:00–16:59)': 0,
    'Evening (17:00–21:59)': 0,
    'Night (22:00–04:59)': 0,
  };

  for (const s of workSessions) {
    const hr = parseISO(s.startedAt).getHours();
    if (hr >= 5 && hr < 12) buckets['Morning (05:00–11:59)'] += s.actualSeconds;
    else if (hr >= 12 && hr < 17) buckets['Afternoon (12:00–16:59)'] += s.actualSeconds;
    else if (hr >= 17 && hr < 22) buckets['Evening (17:00–21:59)'] += s.actualSeconds;
    else buckets['Night (22:00–04:59)'] += s.actualSeconds;
  }

  let best = 'Insufficient data';
  let max = 0;
  for (const [label, secs] of Object.entries(buckets)) {
    if (secs > max) {
      max = secs;
      best = label;
    }
  }
  return best;
}
