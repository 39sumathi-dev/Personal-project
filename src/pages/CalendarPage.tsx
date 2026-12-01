import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Task } from '@/types';
import { TaskDetailModal } from '@/components/common/TaskDetailModal';
import { PostponeModal } from '@/components/common/PostponeModal';
import {
  formatDisplayTime,
  PRIORITY_META,
  todayKey,
} from '@/utils/date';
import { cn } from '@/utils/helpers';

type CalendarView = 'month' | 'week' | 'day' | 'agenda';

export const CalendarPage: React.FC = () => {
  const tasks = useAppStore((s) => s.tasks);
  const settings = useAppStore((s) => s.settings);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const updateTask = useAppStore((s) => s.updateTask);
  const addToast = useAppStore((s) => s.addToast);

  const [view, setView] = useState<CalendarView>('month');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const today = todayKey();

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.archived && t.status !== 'cancelled'),
    [tasks]
  );

  // Build map of dateStr -> tasks (includes dueDate + recurring task projections in current visible window)
  const calendarDays = useMemo(() => {
    if (view === 'month') {
      const start = startOfWeek(startOfMonth(cursorDate), {
        weekStartsOn: settings.weekStartDay,
      });
      const end = endOfWeek(endOfMonth(cursorDate), {
        weekStartsOn: settings.weekStartDay,
      });
      const days: Date[] = [];
      let d = start;
      while (d <= end) {
        days.push(d);
        d = addDays(d, 1);
      }
      return days;
    }
    if (view === 'week') {
      const start = startOfWeek(cursorDate, {
        weekStartsOn: settings.weekStartDay,
      });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    return [cursorDate];
  }, [view, cursorDate, settings.weekStartDay]);

  const tasksForDate = (dateStr: string): Array<Task & { isProjected?: boolean }> => {
    const direct = activeTasks.filter((t) => t.dueDate === dateStr);
    // Project upcoming recurring tasks visually on future dates within visible range
    const projected: Array<Task & { isProjected?: boolean }> = [];
    for (const t of activeTasks) {
      if (
        t.status !== 'completed' &&
        t.recurrence.type !== 'none' &&
        t.dueDate &&
        dateStr > t.dueDate
      ) {
        if (t.recurrence.endDate && dateStr > t.recurrence.endDate) continue;
        const dayOfWeek = new Date(dateStr + 'T12:00:00').getDay();
        const dueDayOfWeek = new Date(t.dueDate + 'T12:00:00').getDay();
        const dueDayOfMonth = Number(t.dueDate.slice(8, 10));
        const curDayOfMonth = Number(dateStr.slice(8, 10));

        const matches =
          t.recurrence.type === 'daily' ||
          (t.recurrence.type === 'weekdays' && dayOfWeek >= 1 && dayOfWeek <= 5) ||
          (t.recurrence.type === 'weekly' && dayOfWeek === dueDayOfWeek) ||
          (t.recurrence.type === 'monthly' && curDayOfMonth === dueDayOfMonth);

        if (matches) {
          projected.push({ ...t, isProjected: true });
        }
      }
    }
    return [...direct, ...projected].sort((a, b) =>
      (a.dueTime || '23:59').localeCompare(b.dueTime || '23:59')
    );
  };

  const navigateStep = (dir: -1 | 1) => {
    if (view === 'month') {
      setCursorDate((d) => (dir === 1 ? addMonths(d, 1) : subMonths(d, 1)));
    } else if (view === 'week') {
      setCursorDate((d) => (dir === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    } else {
      setCursorDate((d) => addDays(d, dir));
    }
  };

  const handleDropOnDate = (dateStr: string) => {
    if (!draggedTaskId) return;
    updateTask(draggedTaskId, { dueDate: dateStr });
    setDraggedTaskId(null);
    addToast({
      type: 'info',
      title: 'Task moved',
      description: `Rescheduled to ${dateStr}`,
    });
  };

  const agendaTasks = useMemo(() => {
    return activeTasks
      .filter((t) => Boolean(t.dueDate))
      .sort((a, b) => {
        const cmp = (a.dueDate || '').localeCompare(b.dueDate || '');
        if (cmp !== 0) return cmp;
        return (a.dueTime || '23:59').localeCompare(b.dueTime || '23:59');
      });
  }, [activeTasks]);

  const headerTitle =
    view === 'month'
      ? format(cursorDate, 'MMMM yyyy')
      : view === 'week'
      ? `Week of ${format(
          startOfWeek(cursorDate, { weekStartsOn: settings.weekStartDay }),
          'MMM d, yyyy'
        )}`
      : view === 'day'
      ? format(cursorDate, 'EEEE, MMMM d, yyyy')
      : 'Agenda Timeline';

  const weekdayLabels =
    settings.weekStartDay === 1
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-border-subtle bg-surface-1">
            <button
              type="button"
              onClick={() => navigateStep(-1)}
              className="p-2 text-content-secondary hover:text-content-primary"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date())}
              className="px-2.5 py-1.5 text-xs font-medium text-content-primary hover:bg-surface-2"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigateStep(1)}
              className="p-2 text-content-secondary hover:text-content-primary"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h2 className="text-base font-semibold text-content-primary ml-1">
            {headerTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-border-subtle bg-surface-1 p-1">
            {(['month', 'week', 'day', 'agenda'] as CalendarView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                  view === v
                    ? 'bg-accent-soft text-accent'
                    : 'text-content-secondary hover:text-content-primary'
                )}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              openQuickAdd({ dueDate: format(cursorDate, 'yyyy-MM-dd') })
            }
            className="pos-btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Task
          </button>
        </div>
      </div>

      {/* Month & Week Grid */}
      {(view === 'month' || view === 'week') && (
        <div className="pos-card overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 border-b border-border-subtle bg-surface-2/40">
              {weekdayLabels.map((label) => (
                <div
                  key={label}
                  className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-content-muted"
                >
                  {label}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-border-subtle">
              {calendarDays.map((day) => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const dayTasks = tasksForDate(dateStr);
                const isToday = dateStr === today;
                const inMonth =
                  view === 'week' || isSameMonth(day, cursorDate);

                return (
                  <div
                    key={dateStr}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnDate(dateStr)}
                    className={cn(
                      'p-2 flex flex-col gap-1.5 transition-colors',
                      view === 'month' ? 'min-h-[118px]' : 'min-h-[340px]',
                      !inMonth && 'bg-surface-0/40 opacity-55'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                          isToday
                            ? 'bg-accent text-white'
                            : 'text-content-secondary'
                        )}
                      >
                        {format(day, 'd')}
                      </span>
                      <button
                        type="button"
                        onClick={() => openQuickAdd({ dueDate: dateStr })}
                        title={`Create task on ${dateStr}`}
                        className="rounded p-0.5 text-content-muted hover:bg-surface-2 hover:text-content-primary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1 overflow-y-auto max-h-[160px]">
                      {dayTasks.map((task, idx) => {
                        const prio = PRIORITY_META[task.priority];
                        const done = task.status === 'completed';
                        return (
                          <div
                            key={`${task.id}-${idx}`}
                            draggable={!task.isProjected}
                            onDragStart={() => setDraggedTaskId(task.id)}
                            onClick={() => setSelectedTask(task)}
                            className={cn(
                              'flex items-center gap-1.5 rounded-md border px-1.5 py-1 text-[11px] cursor-pointer truncate transition-opacity',
                              prio.bg,
                              prio.border,
                              done && 'opacity-50 line-through',
                              task.isProjected && 'border-dashed opacity-75'
                            )}
                          >
                            {task.isProjected && (
                              <Repeat className="h-2.5 w-2.5 shrink-0 text-content-muted" />
                            )}
                            <span className="truncate font-medium text-content-primary">
                              {task.dueTime
                                ? `${formatDisplayTime(task.dueTime, settings.timeFormat)} `
                                : ''}
                              {task.title}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Day View */}
      {view === 'day' && (
        <div className="pos-card p-5 space-y-3">
          {(() => {
            const dateStr = format(cursorDate, 'yyyy-MM-dd');
            const items = tasksForDate(dateStr);
            if (items.length === 0) {
              return (
                <div className="py-10 text-center text-xs text-content-muted">
                  No tasks scheduled for {dateStr}. Click &quot;Add Task&quot; to schedule one.
                </div>
              );
            }
            return items.map((task, idx) => (
              <div
                key={`${task.id}-${idx}`}
                onClick={() => setSelectedTask(task)}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-2/50 px-4 py-3 cursor-pointer hover:border-border-strong"
              >
                <div className="min-w-0">
                  <div
                    className={cn(
                      'text-sm font-medium text-content-primary',
                      task.status === 'completed' &&
                        'line-through text-content-muted'
                    )}
                  >
                    {task.title}
                  </div>
                  <div className="text-xs text-content-muted mt-0.5">
                    {task.dueTime
                      ? formatDisplayTime(task.dueTime, settings.timeFormat)
                      : 'All day'}{' '}
                    • {PRIORITY_META[task.priority].label}
                    {task.isProjected && ' • Recurring occurrence'}
                  </div>
                </div>
                <span className="text-xs text-content-secondary capitalize">
                  {task.status.replace('_', ' ')}
                </span>
              </div>
            ));
          })()}
        </div>
      )}

      {/* Agenda View */}
      {view === 'agenda' && (
        <div className="pos-card p-5 space-y-3">
          {agendaTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-content-muted">
              No dated tasks found. Add due dates to tasks to populate your agenda.
            </div>
          ) : (
            agendaTasks.map((task) => (
              <div
                key={task.id}
                onClick={() => setSelectedTask(task)}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-2/40 px-4 py-3 cursor-pointer hover:border-border-strong"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-content-muted w-24 shrink-0">
                    {task.dueDate}
                  </span>
                  <span
                    className={cn(
                      'text-sm font-medium text-content-primary truncate',
                      task.status === 'completed' &&
                        'line-through text-content-muted'
                    )}
                  >
                    {task.title}
                  </span>
                </div>
                <span
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                    PRIORITY_META[task.priority].bg,
                    PRIORITY_META[task.priority].color,
                    PRIORITY_META[task.priority].border
                  )}
                >
                  {PRIORITY_META[task.priority].label}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      <TaskDetailModal
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onRequestPostpone={(t) => setPostponeTarget(t)}
      />

      <PostponeModal
        task={postponeTarget}
        onClose={() => setPostponeTarget(null)}
      />
    </div>
  );
};
