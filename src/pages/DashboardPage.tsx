import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  ListTodo,
  Play,
  Plus,
  Sparkles,
  Star,
  SunMedium,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from 'recharts';
import { motion } from 'framer-motion';
import { useAppStore } from '@/store/useAppStore';
import { getDashboardMetrics } from '@/utils/analytics';
import {
  formatDisplayDate,
  formatDisplayTime,
  formatDuration,
  PRIORITY_META,
  todayKey,
} from '@/utils/date';
import { Task } from '@/types';
import { TaskDetailModal } from '@/components/common/TaskDetailModal';
import { PostponeModal } from '@/components/common/PostponeModal';
import { Modal } from '@/components/common/Modal';
import { cn } from '@/utils/helpers';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const tasks = useAppStore((s) => s.tasks);
  const habits = useAppStore((s) => s.habits);
  const habitLogs = useAppStore((s) => s.habitLogs);
  const focusSessions = useAppStore((s) => s.focusSessions);
  const settings = useAppStore((s) => s.settings);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const toggleTaskComplete = useAppStore((s) => s.toggleTaskComplete);
  const toggleBig3 = useAppStore((s) => s.toggleBig3);
  const startFocusTimer = useAppStore((s) => s.startFocusTimer);
  const loadSampleDataset = useAppStore((s) => s.loadSampleDataset);
  const addToast = useAppStore((s) => s.addToast);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [big3PickerOpen, setBig3PickerOpen] = useState(false);

  const today = todayKey();

  const metrics = useMemo(
    () => getDashboardMetrics(tasks, habits, habitLogs, focusSessions, today),
    [tasks, habits, habitLogs, focusSessions, today]
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.archived && t.status !== 'cancelled'),
    [tasks]
  );

  const todaySchedule = useMemo(() => {
    return activeTasks
      .filter(
        (t) =>
          (t.dueDate === today || t.inMyDay === today) &&
          (t.dueTime || t.scheduledBlock)
      )
      .sort((a, b) => {
        const timeA = a.scheduledBlock?.startTime || a.dueTime || '23:59';
        const timeB = b.scheduledBlock?.startTime || b.dueTime || '23:59';
        return timeA.localeCompare(timeB);
      });
  }, [activeTasks, today]);

  const upcoming7Days = useMemo(() => {
    const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');
    const inSevenDays = format(addDays(new Date(), 7), 'yyyy-MM-dd');
    return activeTasks
      .filter(
        (t) =>
          t.status !== 'completed' &&
          t.dueDate &&
          t.dueDate >= tomorrow &&
          t.dueDate <= inSevenDays
      )
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  }, [activeTasks]);

  const isEmptyWorkspace =
    tasks.length === 0 && habits.length === 0 && focusSessions.length === 0;

  const summaryCards = [
    {
      label: 'Tasks Today',
      value: metrics.totalTasksToday,
      icon: ListTodo,
      accent: 'text-sky-400',
    },
    {
      label: 'Completed Today',
      value: metrics.completedTasksToday,
      icon: CheckCircle2,
      accent: 'text-emerald-400',
    },
    {
      label: 'Pending Tasks',
      value: metrics.pendingTasksCount,
      icon: Target,
      accent: 'text-indigo-400',
    },
    {
      label: 'Overdue',
      value: metrics.overdueTasksCount,
      icon: AlertCircle,
      accent: metrics.overdueTasksCount > 0 ? 'text-rose-400' : 'text-content-muted',
    },
    {
      label: 'Focus Today',
      value: formatDuration(metrics.todayFocusMinutes),
      icon: Clock,
      accent: 'text-violet-400',
    },
    {
      label: 'Productivity Score',
      value: `${metrics.productivityScore}%`,
      icon: TrendingUp,
      accent: 'text-amber-400',
    },
  ];

  const handleStartTaskFocus = (task: Task) => {
    startFocusTimer('pomodoro', { taskId: task.id });
    navigate('/focus');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* Greeting + Quick Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-content-primary">
            Welcome back, {settings.displayName || 'Operator'}
          </h2>
          <p className="text-xs text-content-secondary mt-0.5">
            {format(new Date(), 'EEEE, MMMM d, yyyy')} — Single-source local command centre
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickAdd({ dueDate: today, inMyDay: today })}
            className="pos-btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Create Task
          </button>
          <button
            type="button"
            onClick={() => navigate('/focus')}
            className="pos-btn-secondary text-xs"
          >
            <Play className="h-3.5 w-3.5 text-accent" /> Focus Session
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-day')}
            className="pos-btn-secondary text-xs"
          >
            <SunMedium className="h-3.5 w-3.5 text-amber-400" /> Start My Day
          </button>
          <button
            type="button"
            onClick={() => navigate('/habits?new=1')}
            className="pos-btn-secondary text-xs"
          >
            <Flame className="h-3.5 w-3.5 text-emerald-400" /> Add Habit
          </button>
          <button
            type="button"
            onClick={() => navigate('/journal?new=1')}
            className="pos-btn-secondary text-xs"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" /> Daily Journal
          </button>
        </div>
      </div>

      {isEmptyWorkspace && (
        <div className="pos-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-accent/30 bg-accent-soft/20">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-content-primary">
                Your Personal OS workspace is clean and ready
              </h3>
              <p className="mt-0.5 text-xs text-content-secondary">
                Create your first task, project, or habit — or optionally load a sample dataset to explore every dashboard chart and workflow. You can remove sample data anytime in Settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              loadSampleDataset();
              addToast({
                type: 'success',
                title: 'Sample dataset loaded',
                description: 'You can remove sample data anytime from Settings.',
              });
            }}
            className="pos-btn-secondary shrink-0 text-xs"
          >
            <Database className="h-3.5 w-3.5" /> Load Sample Data
          </button>
        </div>
      )}

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="pos-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-content-secondary">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <div className="mt-2.5 text-2xl font-semibold tracking-tight text-content-primary">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Big 3 + Schedule + Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Big 3 */}
        <section className="pos-card p-5 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
              <h3 className="text-sm font-semibold text-content-primary">
                Today&apos;s Big {settings.big3Limit}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setBig3PickerOpen(true)}
              className="text-xs font-medium text-accent hover:underline"
            >
              Select tasks
            </button>
          </div>

          {metrics.big3Tasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle py-8 px-4 text-center">
              <p className="text-xs text-content-secondary">
                No Big {settings.big3Limit} priorities selected for today.
              </p>
              <button
                type="button"
                onClick={() => setBig3PickerOpen(true)}
                className="mt-3 pos-btn-secondary text-xs"
              >
                Choose Top {settings.big3Limit} Tasks
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {metrics.big3Tasks.map((task, idx) => {
                const prio = PRIORITY_META[task.priority];
                const done = task.status === 'completed';
                return (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTask(task)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border border-amber-500/25 bg-surface-2/60 p-3 cursor-pointer hover:border-amber-500/50 transition-all',
                      done && 'opacity-65'
                    )}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTaskComplete(task.id);
                      }}
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold',
                        done
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-amber-400/60 text-amber-400 hover:bg-amber-400/10'
                      )}
                      aria-label="Toggle Big 3 task completion"
                    >
                      {done ? '✓' : idx + 1}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          'text-sm font-medium text-content-primary truncate',
                          done && 'line-through text-content-muted'
                        )}
                      >
                        {task.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-content-muted">
                        <span className={prio.color}>{prio.label}</span>
                        {task.dueTime && (
                          <span>
                            • {formatDisplayTime(task.dueTime, settings.timeFormat)}
                          </span>
                        )}
                        <span>• {done ? 'Completed' : 'Active'}</span>
                      </div>
                    </div>
                    {!done && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartTaskFocus(task);
                        }}
                        className="pos-btn-primary py-1 px-2.5 text-xs shrink-0"
                      >
                        <Play className="h-3 w-3" /> Start
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Today's Schedule */}
        <section className="pos-card p-5 lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-content-primary">
              Today&apos;s Schedule
            </h3>
            <Link
              to="/my-day"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              My Day <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {todaySchedule.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle py-8 px-4 text-center">
              <p className="text-xs text-content-secondary">
                No time-scheduled tasks for today yet.
              </p>
              <Link to="/my-day" className="mt-3 pos-btn-secondary text-xs">
                Plan Today&apos;s Blocks
              </Link>
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-64 pr-1">
              {todaySchedule.map((task) => {
                const timeLabel = task.scheduledBlock
                  ? `${formatDisplayTime(task.scheduledBlock.startTime, settings.timeFormat)} – ${formatDisplayTime(task.scheduledBlock.endTime, settings.timeFormat)}`
                  : formatDisplayTime(task.dueTime, settings.timeFormat);
                return (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTask(task)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-2/50 px-3 py-2 cursor-pointer hover:border-border-strong"
                  >
                    <div className="min-w-0">
                      <div
                        className={cn(
                          'text-xs font-medium text-content-primary truncate',
                          task.status === 'completed' && 'line-through text-content-muted'
                        )}
                      >
                        {task.title}
                      </div>
                      <div className="text-[11px] font-mono text-content-muted">
                        {timeLabel}
                      </div>
                    </div>
                    <span
                      className={cn(
                        'text-[10px] font-medium px-1.5 py-0.5 rounded',
                        task.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-surface-3 text-content-secondary'
                      )}
                    >
                      {task.status === 'completed' ? 'Done' : formatDuration(task.estimatedDuration)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming 7 Days */}
        <section className="pos-card p-5 lg:col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-content-primary">
              Next 7 Days
            </h3>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              Calendar <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {upcoming7Days.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle py-8 px-4 text-center">
              <Calendar className="h-4 w-4 text-content-muted mb-1.5" />
              <p className="text-xs text-content-secondary">
                No upcoming tasks in the next 7 days.
              </p>
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-64 pr-1">
              {upcoming7Days.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTask(t)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-2/40 px-3 py-2 cursor-pointer hover:border-border-strong"
                >
                  <span className="truncate text-xs font-medium text-content-primary">
                    {t.title}
                  </span>
                  <span className="shrink-0 text-[11px] text-content-muted">
                    {formatDisplayDate(t.dueDate, settings.dateFormat)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Productivity Overview Charts & Habit Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="pos-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-content-primary">
                Weekly Task Completions
              </h3>
              <p className="text-xs text-content-muted">
                Daily completion rate today: {metrics.dailyCompletionRate}%
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-accent hover:underline"
            >
              Full Analytics
            </Link>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.weeklyData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.12)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={26}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#181c24',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f3f5',
                  }}
                />
                <Bar
                  dataKey="completedTasks"
                  name="Completed Tasks"
                  fill="#6366f1"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="pos-card p-5 lg:col-span-4">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-content-primary">
              Focus Time (7 Days)
            </h3>
            <p className="text-xs text-content-muted">
              Minutes logged across work sessions
            </p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.weeklyData}>
                <defs>
                  <linearGradient id="focusFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.12)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#9ca3af', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#181c24',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f1f3f5',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="focusMinutes"
                  name="Focus (min)"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#focusFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="pos-card p-5 lg:col-span-3 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-content-primary">
              Consistency & Habits
            </h3>
            <p className="text-xs text-content-muted mt-0.5">
              Measured strictly from recorded execution
            </p>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-border-subtle bg-surface-2/60 p-3.5">
                <div className="flex items-center justify-between text-xs text-content-secondary">
                  <span>Habit Completion Today</span>
                  <span className="font-semibold text-content-primary">
                    {metrics.completedHabitsTodayCount}/{metrics.scheduledHabitsTodayCount}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-surface-3 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${metrics.habitCompletionRate}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border-subtle bg-surface-2/60 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-content-secondary">
                    Current Active Streak
                  </div>
                  <div className="mt-0.5 text-xl font-semibold text-content-primary">
                    {metrics.currentStreak} day{metrics.currentStreak === 1 ? '' : 's'}
                  </div>
                </div>
                <Flame
                  className={cn(
                    'h-7 w-7',
                    metrics.currentStreak > 0
                      ? 'text-amber-400'
                      : 'text-content-muted'
                  )}
                />
              </div>
            </div>
          </div>

          <Link
            to="/habits"
            className="mt-4 pos-btn-secondary w-full text-xs justify-center"
          >
            Open Habit Tracker
          </Link>
        </div>
      </div>

      {/* Big 3 Picker Modal */}
      <Modal
        open={big3PickerOpen}
        onClose={() => setBig3PickerOpen(false)}
        title={`Select Today's Big ${settings.big3Limit}`}
        subtitle="Pin up to three non-negotiable tasks for today."
        size="md"
      >
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {activeTasks.filter((t) => t.status !== 'completed').length === 0 ? (
            <p className="py-6 text-center text-xs text-content-muted">
              No active pending tasks available. Create one first.
            </p>
          ) : (
            activeTasks
              .filter((t) => t.status !== 'completed')
              .map((t) => {
                const pinned = t.isBig3 === today;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      const res = toggleBig3(t.id, today);
                      if (!res.ok && res.reason) {
                        addToast({ type: 'warning', title: res.reason });
                      }
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors',
                      pinned
                        ? 'border-amber-500/40 bg-amber-500/10 text-content-primary'
                        : 'border-border-subtle bg-surface-2/40 text-content-secondary hover:border-border-strong'
                    )}
                  >
                    <span className="truncate font-medium">{t.title}</span>
                    <Star
                      className={cn(
                        'h-4 w-4 shrink-0',
                        pinned
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-content-muted'
                      )}
                    />
                  </button>
                );
              })
          )}
        </div>
      </Modal>

      <TaskDetailModal
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onRequestPostpone={(t) => setPostponeTarget(t)}
      />

      <PostponeModal
        task={postponeTarget}
        onClose={() => setPostponeTarget(null)}
      />
    </motion.div>
  );
};
