import React from 'react';
import {
  Calendar,
  Check,
  Clock,
  FolderKanban,
  Play,
  Repeat,
  Star,
} from 'lucide-react';
import { Task } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import {
  formatDisplayDate,
  formatDisplayTime,
  formatDuration,
  isTaskOverdue,
  PRIORITY_META,
  todayKey,
} from '@/utils/date';
import { cn } from '@/utils/helpers';

interface TaskCardProps {
  task: Task;
  onSelect: (task: Task) => void;
  onStartFocus?: (task: Task) => void;
  compact?: boolean;
  showBig3Toggle?: boolean;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onSelect,
  onStartFocus,
  compact = false,
  showBig3Toggle = true,
}) => {
  const categories = useAppStore((s) => s.categories);
  const projects = useAppStore((s) => s.projects);
  const settings = useAppStore((s) => s.settings);
  const toggleTaskComplete = useAppStore((s) => s.toggleTaskComplete);
  const toggleBig3 = useAppStore((s) => s.toggleBig3);
  const addToast = useAppStore((s) => s.addToast);

  const category = categories.find((c) => c.id === task.categoryId);
  const project = task.projectId
    ? projects.find((p) => p.id === task.projectId)
    : undefined;
  const overdue = isTaskOverdue(task);
  const isCompleted = task.status === 'completed';
  const today = todayKey();
  const isBig3Today = task.isBig3 === today;
  const prio = PRIORITY_META[task.priority];

  const handleBig3 = (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = toggleBig3(task.id, today);
    if (!res.ok && res.reason) {
      addToast({ type: 'warning', title: res.reason });
    }
  };

  return (
    <div
      onClick={() => onSelect(task)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(task);
        }
      }}
      className={cn(
        'group flex items-start gap-3 rounded-xl border border-border-subtle bg-surface-1 px-3.5 transition-all cursor-pointer hover:border-border-strong hover:bg-surface-2/40',
        compact ? 'py-2.5' : 'py-3',
        isCompleted && 'opacity-65'
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleTaskComplete(task.id);
        }}
        aria-label={isCompleted ? 'Mark incomplete' : 'Mark complete'}
        className={cn(
          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
          isCompleted
            ? 'border-accent bg-accent text-white'
            : 'border-border-strong bg-surface-2 hover:border-accent'
        )}
      >
        {isCompleted && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'text-sm font-medium text-content-primary',
              isCompleted && 'line-through text-content-muted'
            )}
          >
            {task.title}
          </span>
          <span
            className={cn(
              'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
              prio.bg,
              prio.color,
              prio.border
            )}
          >
            {prio.label}
          </span>
          {task.recurrence.type !== 'none' && (
            <span
              className="inline-flex items-center gap-1 text-[10px] text-content-muted"
              title={`Repeats ${task.recurrence.type}`}
            >
              <Repeat className="h-3 w-3" />
            </span>
          )}
          {task.postponementCount > 0 && (
            <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
              Moved {task.postponementCount}x
            </span>
          )}
        </div>

        {!compact && task.description && (
          <p className="mt-0.5 text-xs text-content-secondary line-clamp-1">
            {task.description}
          </p>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-content-muted">
          {category && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: category.color }}
              />
              {category.name}
            </span>
          )}
          {project && (
            <span className="inline-flex items-center gap-1 text-content-secondary">
              <FolderKanban className="h-3 w-3" />
              {project.name}
            </span>
          )}
          {task.dueDate && (
            <span
              className={cn(
                'inline-flex items-center gap-1',
                overdue && 'text-rose-400 font-medium'
              )}
            >
              <Calendar className="h-3 w-3" />
              {formatDisplayDate(task.dueDate, settings.dateFormat)}
              {task.dueTime && ` • ${formatDisplayTime(task.dueTime, settings.timeFormat)}`}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {task.actualDuration > 0
              ? `${formatDuration(task.actualDuration)} / ${formatDuration(task.estimatedDuration)}`
              : formatDuration(task.estimatedDuration)}
          </span>
          {task.subtasks.length > 0 && (
            <span>
              {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length} subtasks
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {showBig3Toggle && !isCompleted && (
          <button
            type="button"
            onClick={handleBig3}
            title={isBig3Today ? 'Remove from Today Big 3' : 'Pin to Today Big 3'}
            className={cn(
              'rounded-lg p-1.5 transition-colors',
              isBig3Today
                ? 'text-amber-400 bg-amber-500/10'
                : 'text-content-muted opacity-0 group-hover:opacity-100 hover:bg-surface-2 hover:text-content-primary'
            )}
          >
            <Star className={cn('h-3.5 w-3.5', isBig3Today && 'fill-amber-400')} />
          </button>
        )}
        {onStartFocus && !isCompleted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStartFocus(task);
            }}
            title="Start focus session on this task"
            className="rounded-lg p-1.5 text-content-muted opacity-0 group-hover:opacity-100 hover:bg-accent-soft hover:text-accent transition-all"
          >
            <Play className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
