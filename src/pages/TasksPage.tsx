import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckSquare,
  Columns3,
  Filter,
  Layers,
  List,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Task, TaskPriority, TaskStatus } from '@/types';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskDetailModal } from '@/components/common/TaskDetailModal';
import { PostponeModal } from '@/components/common/PostponeModal';
import { EmptyState } from '@/components/common/EmptyState';
import {
  formatDisplayDate,
  isTaskOverdue,
  PRIORITY_META,
  PRIORITY_WEIGHT,
  todayKey,
} from '@/utils/date';
import { cn } from '@/utils/helpers';
import { addDays, format } from 'date-fns';

type ViewMode =
  | 'list'
  | 'kanban'
  | 'group_priority'
  | 'group_category'
  | 'group_due';

type SortOption =
  | 'recent'
  | 'oldest'
  | 'priority'
  | 'due_date'
  | 'estimated';

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'not_started', label: 'Not Started' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export const TasksPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tasks = useAppStore((s) => s.tasks);
  const categories = useAppStore((s) => s.categories);
  const projects = useAppStore((s) => s.projects);
  const settings = useAppStore((s) => s.settings);
  const createTask = useAppStore((s) => s.createTask);
  const updateTask = useAppStore((s) => s.updateTask);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const startFocusTimer = useAppStore((s) => s.startFocusTimer);
  const addToast = useAppStore((s) => s.addToast);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [searchText, setSearchText] = useState('');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>(
    searchParams.get('category') || 'all'
  );
  const [filterProject, setFilterProject] = useState<string>('all');
  const [filterDue, setFilterDue] = useState<string>('all');
  const [filterTag, setFilterTag] = useState<string>('all');

  const [inlineTitle, setInlineTitle] = useState('');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  React.useEffect(() => {
    const highlightId = searchParams.get('highlight');
    if (highlightId) {
      const match = tasks.find((t) => t.id === highlightId);
      if (match) {
        setSelectedTask(match);
        const next = new URLSearchParams(searchParams);
        next.delete('highlight');
        setSearchParams(next, { replace: true });
      }
    }
  }, [searchParams, setSearchParams, tasks]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (!t.archived) t.tags.forEach((tag) => set.add(tag));
    });
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const today = todayKey();
    const inSevenDays = format(addDays(new Date(), 7), 'yyyy-MM-dd');
    const q = searchText.trim().toLowerCase();

    const list = tasks.filter((t) => {
      if (t.archived) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q) &&
        !t.tags.some((tag) => tag.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      if (filterCategory !== 'all' && t.categoryId !== filterCategory) return false;
      if (filterProject !== 'all') {
        if (filterProject === 'none' && t.projectId) return false;
        if (filterProject !== 'none' && t.projectId !== filterProject) return false;
      }
      if (filterTag !== 'all' && !t.tags.includes(filterTag)) return false;

      if (filterDue === 'today' && t.dueDate !== today) return false;
      if (filterDue === 'overdue' && !isTaskOverdue(t, today)) return false;
      if (
        filterDue === 'upcoming' &&
        (!t.dueDate || t.dueDate < today || t.dueDate > inSevenDays)
      ) {
        return false;
      }
      if (filterDue === 'unscheduled' && t.dueDate) return false;

      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return a.createdAt.localeCompare(b.createdAt);
        case 'priority':
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        case 'due_date':
          return (a.dueDate || '9999-12-31').localeCompare(
            b.dueDate || '9999-12-31'
          );
        case 'estimated':
          return b.estimatedDuration - a.estimatedDuration;
        case 'recent':
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [
    tasks,
    searchText,
    filterPriority,
    filterStatus,
    filterCategory,
    filterProject,
    filterTag,
    filterDue,
    sortBy,
  ]);

  const handleInlineCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineTitle.trim()) return;
    createTask({
      title: inlineTitle.trim(),
      categoryId: filterCategory !== 'all' ? filterCategory : 'cat-personal',
      projectId:
        filterProject !== 'all' && filterProject !== 'none'
          ? filterProject
          : undefined,
    });
    setInlineTitle('');
    addToast({ type: 'success', title: 'Task added' });
  };

  const resetFilters = () => {
    setSearchText('');
    setFilterPriority('all');
    setFilterStatus('all');
    setFilterCategory('all');
    setFilterProject('all');
    setFilterDue('all');
    setFilterTag('all');
  };

  const groupedSections = useMemo((): Array<{
    key: string;
    label: string;
    color?: string;
    items: Task[];
  }> => {
    if (viewMode === 'group_priority') {
      const order: TaskPriority[] = ['critical', 'high', 'medium', 'low'];
      return order.map((p) => ({
        key: p,
        label: PRIORITY_META[p].label,
        items: filteredTasks.filter((t) => t.priority === p),
      }));
    }

    if (viewMode === 'group_category') {
      return categories
        .map((c) => ({
          key: c.id,
          label: c.name,
          color: c.color,
          items: filteredTasks.filter((t) => t.categoryId === c.id),
        }))
        .filter((g) => g.items.length > 0);
    }

    if (viewMode === 'group_due') {
      const today = todayKey();
      const overdue = filteredTasks.filter((t) => isTaskOverdue(t, today));
      const dueToday = filteredTasks.filter(
        (t) => !isTaskOverdue(t, today) && t.dueDate === today
      );
      const upcoming = filteredTasks.filter(
        (t) => t.dueDate && t.dueDate > today
      );
      const unscheduled = filteredTasks.filter((t) => !t.dueDate);
      return [
        { key: 'overdue', label: 'Overdue', items: overdue },
        { key: 'today', label: 'Due Today', items: dueToday },
        { key: 'upcoming', label: 'Upcoming', items: upcoming },
        { key: 'unscheduled', label: 'No Due Date', items: unscheduled },
      ].filter((g) => g.items.length > 0);
    }

    return [];
  }, [viewMode, filteredTasks, categories]);

  const handleStartFocus = (task: Task) => {
    startFocusTimer('pomodoro', { taskId: task.id });
    navigate('/focus');
  };

  return (
    <div className="space-y-5">
      {/* Header & View Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-1 p-1">
          {[
            { id: 'list', label: 'List', icon: List },
            { id: 'kanban', label: 'Kanban', icon: Columns3 },
            { id: 'group_priority', label: 'By Priority', icon: Layers },
            { id: 'group_category', label: 'By Category', icon: Filter },
            { id: 'group_due', label: 'By Due Date', icon: SlidersHorizontal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id as ViewMode)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-content-secondary hover:text-content-primary'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => openQuickAdd()}
          className="pos-btn-primary text-xs self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> New Detailed Task
        </button>
      </div>

      {/* Inline Quick Task Creator */}
      <form onSubmit={handleInlineCreate} className="flex gap-2">
        <input
          type="text"
          value={inlineTitle}
          onChange={(e) => setInlineTitle(e.target.value)}
          placeholder="Add a task and press Enter..."
          className="pos-input flex-1"
        />
        <button type="submit" className="pos-btn-primary shrink-0">
          Add
        </button>
      </form>

      {/* Filter & Sort Bar */}
      <div className="pos-card p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-content-muted" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter tasks or tags..."
              className="pos-input pl-9 text-xs"
            />
          </div>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="pos-input text-xs"
            aria-label="Filter by priority"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="pos-input text-xs"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="pos-input text-xs"
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
            className="pos-input text-xs"
            aria-label="Filter by project"
          >
            <option value="all">All Projects</option>
            <option value="none">No Project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="pos-input text-xs"
            aria-label="Sort tasks"
          >
            <option value="recent">Sort: Recently Created</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="priority">Sort: Priority</option>
            <option value="due_date">Sort: Due Date</option>
            <option value="estimated">Sort: Est. Duration</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterDue}
              onChange={(e) => setFilterDue(e.target.value)}
              className="pos-input w-auto py-1 text-xs"
              aria-label="Filter by due date"
            >
              <option value="all">Due: Any</option>
              <option value="today">Due Today</option>
              <option value="overdue">Overdue</option>
              <option value="upcoming">Next 7 Days</option>
              <option value="unscheduled">No Due Date</option>
            </select>

            {allTags.length > 0 && (
              <select
                value={filterTag}
                onChange={(e) => setFilterTag(e.target.value)}
                className="pos-input w-auto py-1 text-xs"
                aria-label="Filter by tag"
              >
                <option value="all">Tag: Any</option>
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>
                    #{tag}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-3 text-content-muted">
            <span>
              Showing {filteredTasks.length} task
              {filteredTasks.length === 1 ? '' : 's'}
            </span>
            {(searchText ||
              filterPriority !== 'all' ||
              filterStatus !== 'all' ||
              filterCategory !== 'all' ||
              filterProject !== 'all' ||
              filterDue !== 'all' ||
              filterTag !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-accent hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Task Views */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No matching tasks"
          description="Create a new task above or adjust your active filters."
          actionLabel="Create Task"
          onAction={() => openQuickAdd()}
          secondaryLabel="Reset Filters"
          onSecondaryAction={resetFilters}
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-2">
          {filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onSelect={setSelectedTask}
              onStartFocus={handleStartFocus}
            />
          ))}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedTaskId) {
                    updateTask(draggedTaskId, { status: col.id });
                    setDraggedTaskId(null);
                  }
                }}
                className="rounded-xl border border-border-subtle bg-surface-1/70 p-3 min-h-[260px]"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
                    {col.label}
                  </span>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-content-muted">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(t.id)}
                      onClick={() => setSelectedTask(t)}
                      className="rounded-xl border border-border-subtle bg-surface-1 p-3 cursor-pointer hover:border-border-strong transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-medium text-content-primary">
                          {t.title}
                        </span>
                        <span
                          className={cn(
                            'text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0',
                            PRIORITY_META[t.priority].bg,
                            PRIORITY_META[t.priority].color
                          )}
                        >
                          {PRIORITY_META[t.priority].label}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-content-muted">
                        <span>
                          {t.dueDate
                            ? formatDisplayDate(t.dueDate, settings.dateFormat)
                            : 'No due date'}
                        </span>
                        <select
                          value={t.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            updateTask(t.id, {
                              status: e.target.value as TaskStatus,
                            })
                          }
                          aria-label="Change task status"
                          className="rounded border border-border-subtle bg-surface-2 px-1.5 py-0.5 text-[10px] text-content-secondary"
                        >
                          {STATUS_COLUMNS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          {groupedSections.map((group) => (
            <div key={group.key} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                {group.color && (
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                )}
                <h3 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
                  {group.label}
                </h3>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-content-muted">
                  {group.items.length}
                </span>
              </div>
              <div className="space-y-2">
                {group.items.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onSelect={setSelectedTask}
                    onStartFocus={handleStartFocus}
                  />
                ))}
              </div>
            </div>
          ))}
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
