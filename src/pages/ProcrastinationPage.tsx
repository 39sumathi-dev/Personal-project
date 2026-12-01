import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  Hourglass,
  Play,
  Repeat2,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Task } from '@/types';
import { EmptyState } from '@/components/common/EmptyState';
import { PostponeModal } from '@/components/common/PostponeModal';
import { TaskDetailModal } from '@/components/common/TaskDetailModal';
import { getProcrastinationStats } from '@/utils/analytics';
import { daysPending, PRIORITY_META } from '@/utils/date';
import { cn } from '@/utils/helpers';

export const ProcrastinationPage: React.FC = () => {
  const navigate = useNavigate();
  const tasks = useAppStore((s) => s.tasks);
  const categories = useAppStore((s) => s.categories);
  const startFocusTimer = useAppStore((s) => s.startFocusTimer);

  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const stats = useMemo(() => getProcrastinationStats(tasks), [tasks]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const topPostponedCategory = useMemo(() => {
    let bestName = 'None';
    let bestCount = 0;
    stats.categoryPostponements.forEach((count, catId) => {
      if (count > bestCount) {
        bestCount = count;
        bestName = categoryMap.get(catId) || 'Other';
      }
    });
    return { name: bestName, count: bestCount };
  }, [stats.categoryPostponements, categoryMap]);

  const trackedItems = useMemo(() => {
    const map = new Map<string, Task>();
    stats.overdue.forEach((t) => map.set(t.id, t));
    stats.postponed.forEach((t) => map.set(t.id, t));
    return Array.from(map.values()).sort(
      (a, b) =>
        b.postponementCount - a.postponementCount ||
        daysPending(b) - daysPending(a)
    );
  }, [stats.overdue, stats.postponed]);

  const reasonList = useMemo(
    () =>
      Array.from(stats.reasonCounts.entries()).sort((a, b) => b[1] - a[1]),
    [stats.reasonCounts]
  );

  const categoryBreakdown = useMemo(
    () =>
      Array.from(stats.categoryPostponements.entries())
        .map(([catId, count]) => ({
          name: categoryMap.get(catId) || 'Other',
          count,
        }))
        .sort((a, b) => b.count - a.count),
    [stats.categoryPostponements, categoryMap]
  );

  const handleStartNow = (task: Task) => {
    startFocusTimer('pomodoro', { taskId: task.id });
    navigate('/focus');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-content-primary">
          Procrastination & Delay Patterns
        </h2>
        <p className="text-xs text-content-secondary">
          Objective visibility into overdue tasks, reschedule counts, and recurring friction points.
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="pos-card p-4">
          <div className="flex items-center justify-between text-xs text-content-secondary">
            <span>Overdue Tasks</span>
            <AlertCircle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-content-primary">
            {stats.overdue.length}
          </div>
        </div>

        <div className="pos-card p-4">
          <div className="flex items-center justify-between text-xs text-content-secondary">
            <span>Postponed Tasks</span>
            <CalendarClock className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-content-primary">
            {stats.postponed.length}
          </div>
        </div>

        <div className="pos-card p-4">
          <div className="flex items-center justify-between text-xs text-content-secondary">
            <span>Repeatedly Postponed (2+)</span>
            <Repeat2 className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-content-primary">
            {stats.repeatedlyPostponed.length}
          </div>
        </div>

        <div className="pos-card p-4">
          <div className="flex items-center justify-between text-xs text-content-secondary">
            <span>Most Delayed Category</span>
            <Hourglass className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-lg font-semibold text-content-primary truncate">
            {topPostponedCategory.count > 0
              ? `${topPostponedCategory.name} (${topPostponedCategory.count})`
              : 'None'}
          </div>
        </div>
      </div>

      {trackedItems.length === 0 ? (
        <EmptyState
          icon={Hourglass}
          title="No overdue or postponed tasks"
          description="When tasks pass their due date or get rescheduled, they appear here so you can examine patterns and jump straight into execution."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Task List */}
          <div className="pos-card p-5 lg:col-span-8 space-y-3">
            <h3 className="text-sm font-semibold text-content-primary">
              Tasks Requiring Attention ({trackedItems.length})
            </h3>
            <div className="space-y-2.5">
              {trackedItems.map((task) => {
                const pendingDays = daysPending(task);
                const lastEntry =
                  task.postponementHistory[task.postponementHistory.length - 1];
                const repeated = task.postponementCount >= 2;
                const prio = PRIORITY_META[task.priority];

                return (
                  <div
                    key={task.id}
                    className={cn(
                      'rounded-xl border p-3.5 transition-colors',
                      repeated
                        ? 'border-amber-500/35 bg-amber-500/5'
                        : 'border-border-subtle bg-surface-2/40'
                    )}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div
                        onClick={() => setSelectedTask(task)}
                        className="min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-content-primary">
                            {task.title}
                          </span>
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 text-[10px] font-medium border',
                              prio.bg,
                              prio.color,
                              prio.border
                            )}
                          >
                            {prio.label}
                          </span>
                          {repeated && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                              Repeatedly moved ({task.postponementCount}x)
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-content-muted">
                          <span>
                            {categoryMap.get(task.categoryId) || 'Other'}
                          </span>
                          <span>• Pending {pendingDays} day(s)</span>
                          {task.dueDate && <span>• Due {task.dueDate}</span>}
                          {lastEntry && (
                            <span>• Last reason: {lastEntry.reason}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartNow(task)}
                          className="pos-btn-primary py-1.5 px-3 text-xs"
                        >
                          <Play className="h-3.5 w-3.5" /> Start Now
                        </button>
                        <button
                          type="button"
                          onClick={() => setPostponeTarget(task)}
                          className="pos-btn-secondary py-1.5 px-3 text-xs"
                        >
                          Reschedule
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Procrastination Report */}
          <div className="lg:col-span-4 space-y-5">
            <div className="pos-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-content-primary">
                Recorded Reasons
              </h3>
              {reasonList.length === 0 ? (
                <p className="text-xs text-content-muted">
                  No reschedule reasons logged yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {reasonList.map(([reason, count]) => (
                    <div
                      key={reason}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-content-secondary">{reason}</span>
                      <span className="rounded bg-surface-2 px-2 py-0.5 font-mono text-content-primary">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pos-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-content-primary">
                Most Postponed Categories
              </h3>
              {categoryBreakdown.length === 0 ? (
                <p className="text-xs text-content-muted">
                  No category postponements recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {categoryBreakdown.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="text-content-secondary">{item.name}</span>
                      <span className="rounded bg-surface-2 px-2 py-0.5 font-mono text-content-primary">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <PostponeModal
        task={postponeTarget}
        onClose={() => setPostponeTarget(null)}
      />

      <TaskDetailModal
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onRequestPostpone={(t) => setPostponeTarget(t)}
      />
    </div>
  );
};
