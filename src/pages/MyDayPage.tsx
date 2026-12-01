import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Moon,
  Play,
  Plus,
  Star,
  SunMedium,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Task } from '@/types';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskDetailModal } from '@/components/common/TaskDetailModal';
import { PostponeModal } from '@/components/common/PostponeModal';
import { Modal } from '@/components/common/Modal';
import { formatDisplayTime, formatDuration, todayKey } from '@/utils/date';
import { cn } from '@/utils/helpers';

function buildHourSlots(startStr: string, endStr: string): string[] {
  const startHr = Math.max(5, Math.min(22, Number(startStr.split(':')[0]) || 9));
  const endHr = Math.max(startHr + 1, Math.min(23, Number(endStr.split(':')[0]) || 18));
  const slots: string[] = [];
  for (let h = startHr; h <= endHr; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
  }
  return slots;
}

export const MyDayPage: React.FC = () => {
  const navigate = useNavigate();
  const today = todayKey();

  const tasks = useAppStore((s) => s.tasks);
  const settings = useAppStore((s) => s.settings);
  const dailyReviews = useAppStore((s) => s.dailyReviews);
  const toggleInMyDay = useAppStore((s) => s.toggleInMyDay);
  const toggleTaskComplete = useAppStore((s) => s.toggleTaskComplete);
  const setTaskTimeBlock = useAppStore((s) => s.setTaskTimeBlock);
  const updateDailyReview = useAppStore((s) => s.updateDailyReview);
  const startMyDaySession = useAppStore((s) => s.startMyDaySession);
  const endMyDaySession = useAppStore((s) => s.endMyDaySession);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const startFocusTimer = useAppStore((s) => s.startFocusTimer);
  const addToast = useAppStore((s) => s.addToast);

  const review = dailyReviews[today];
  const [dailyNotes, setDailyNotes] = useState(review?.dailyNotes || '');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  // Start My Day modal
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [draftBig3, setDraftBig3] = useState<string[]>([]);

  // End My Day modal
  const [endModalOpen, setEndModalOpen] = useState(false);
  const [plannedSummary, setPlannedSummary] = useState('');
  const [completedSummary, setCompletedSummary] = useState('');
  const [postponedSummary, setPostponedSummary] = useState('');
  const [distractions, setDistractions] = useState('');
  const [improvements, setImprovements] = useState('');

  useEffect(() => {
    setDailyNotes(review?.dailyNotes || '');
  }, [review?.dailyNotes]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.archived && t.status !== 'cancelled'),
    [tasks]
  );

  const todayTasks = useMemo(
    () =>
      activeTasks.filter((t) => t.dueDate === today || t.inMyDay === today),
    [activeTasks, today]
  );

  const pendingToday = useMemo(
    () => todayTasks.filter((t) => t.status !== 'completed'),
    [todayTasks]
  );

  const completedToday = useMemo(
    () => todayTasks.filter((t) => t.status === 'completed'),
    [todayTasks]
  );

  const big3Tasks = useMemo(
    () =>
      todayTasks
        .filter((t) => t.isBig3 === today)
        .sort((a, b) => (a.big3Order ?? 99) - (b.big3Order ?? 99)),
    [todayTasks, today]
  );

  const unscheduledTasks = useMemo(
    () =>
      activeTasks.filter(
        (t) =>
          t.status !== 'completed' &&
          t.dueDate !== today &&
          t.inMyDay !== today
      ),
    [activeTasks, today]
  );

  const totalPlannedMinutes = useMemo(
    () => pendingToday.reduce((sum, t) => sum + t.estimatedDuration, 0),
    [pendingToday]
  );

  const progressPct =
    todayTasks.length > 0
      ? Math.round((completedToday.length / todayTasks.length) * 100)
      : 0;

  const hourSlots = useMemo(
    () => buildHourSlots(settings.workingHoursStart, settings.workingHoursEnd),
    [settings.workingHoursStart, settings.workingHoursEnd]
  );

  const openStartMyDay = () => {
    setDraftBig3(big3Tasks.map((t) => t.id));
    setStartModalOpen(true);
  };

  const openEndMyDay = () => {
    setPlannedSummary(
      review?.plannedSummary ||
        `${todayTasks.length} tasks planned (${formatDuration(
          todayTasks.reduce((s, t) => s + t.estimatedDuration, 0)
        )} estimated).`
    );
    setCompletedSummary(
      review?.completedSummary ||
        completedToday.map((t) => `• ${t.title}`).join('\n') ||
        'No tasks completed yet.'
    );
    setPostponedSummary(
      review?.postponedSummary ||
        pendingToday.map((t) => `• ${t.title}`).join('\n') ||
        'None'
    );
    setDistractions(review?.distractions || '');
    setImprovements(review?.improvements || '');
    setEndModalOpen(true);
  };

  const handleAssignHourSlot = (taskId: string, startHour: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const hr = Number(startHour.split(':')[0]);
    const durHours = Math.max(1, Math.ceil(task.estimatedDuration / 60));
    const endHr = Math.min(23, hr + durHours);
    setTaskTimeBlock(taskId, {
      startTime: startHour,
      endTime: `${String(endHr).padStart(2, '0')}:00`,
    });
    addToast({
      type: 'success',
      title: 'Time block scheduled',
      description: `${task.title} at ${formatDisplayTime(startHour, settings.timeFormat)}`,
    });
  };

  const workingSpanMinutes = useMemo(() => {
    const [sh, sm] = settings.workingHoursStart.split(':').map(Number);
    const [eh, em] = settings.workingHoursEnd.split(':').map(Number);
    return Math.max(60, eh * 60 + em - (sh * 60 + sm));
  }, [settings.workingHoursStart, settings.workingHoursEnd]);

  const overloaded =
    totalPlannedMinutes > workingSpanMinutes || pendingToday.length > 8;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="pos-card p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <SunMedium className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-content-primary">
              {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </h2>
            {review?.dayStartedAt && !review?.dayEndedAt && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                Session Active
              </span>
            )}
            {review?.dayEndedAt && (
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-400">
                Day Reviewed
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-content-secondary">
            {completedToday.length} of {todayTasks.length} today&apos;s tasks completed •{' '}
            {formatDuration(totalPlannedMinutes)} remaining workload
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openQuickAdd({ dueDate: today, inMyDay: today })}
            className="pos-btn-secondary text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add to Today
          </button>
          <button
            type="button"
            onClick={openStartMyDay}
            className="pos-btn-primary text-xs"
          >
            <SunMedium className="h-3.5 w-3.5" /> Start My Day
          </button>
          <button
            type="button"
            onClick={openEndMyDay}
            className="pos-btn-secondary text-xs"
          >
            <Moon className="h-3.5 w-3.5" /> End My Day
          </button>
        </div>
      </div>

      {/* Daily Progress Bar */}
      <div className="pos-card p-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-medium text-content-secondary">
            Daily Execution Progress
          </span>
          <span className="font-semibold text-content-primary">{progressPct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-surface-2 overflow-hidden">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {overloaded && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Workload alert: {pendingToday.length} pending tasks (
              {formatDuration(totalPlannedMinutes)}) may exceed your{' '}
              {formatDuration(workingSpanMinutes)} working window. Consider deferring lower-priority items.
            </span>
          </div>
        )}
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left column: Big 3 + Today's Tasks + Unscheduled */}
        <div className="lg:col-span-7 space-y-5">
          {/* Daily Big 3 */}
          <section className="pos-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                <h3 className="text-sm font-semibold text-content-primary">
                  Daily Big {settings.big3Limit}
                </h3>
              </div>
              <button
                type="button"
                onClick={openStartMyDay}
                className="text-xs text-accent hover:underline"
              >
                Configure
              </button>
            </div>
            {big3Tasks.length === 0 ? (
              <p className="text-xs text-content-muted py-2">
                Click the star icon on any task or use &quot;Start My Day&quot; to designate your top {settings.big3Limit}.
              </p>
            ) : (
              <div className="space-y-2">
                {big3Tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    compact
                    onSelect={setSelectedTask}
                    onStartFocus={(t) => {
                      startFocusTimer('pomodoro', { taskId: t.id });
                      navigate('/focus');
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Scheduled Today */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
                Today&apos;s Active Tasks ({pendingToday.length})
              </h3>
              <span className="text-[11px] text-content-muted">
                Drag tasks onto the timeline to time-block
              </span>
            </div>
            {pendingToday.length === 0 ? (
              <div className="pos-card p-6 text-center text-xs text-content-muted">
                No pending tasks scheduled for today. Pull tasks from the backlog below or add a new one.
              </div>
            ) : (
              <div className="space-y-2">
                {pendingToday.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={() => setDraggedTaskId(task.id)}
                  >
                    <TaskCard
                      task={task}
                      onSelect={setSelectedTask}
                      onStartFocus={(t) => {
                        startFocusTimer('pomodoro', { taskId: t.id });
                        navigate('/focus');
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Completed Today */}
          {completedToday.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Completed Today (
                {completedToday.length})
              </h3>
              <div className="space-y-2">
                {completedToday.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    compact
                    onSelect={setSelectedTask}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Unscheduled / Backlog pool */}
          <section className="pos-card p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
              Unscheduled / Other Active Tasks ({unscheduledTasks.length})
            </h3>
            {unscheduledTasks.length === 0 ? (
              <p className="text-xs text-content-muted">
                All active tasks are already in today&apos;s plan.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {unscheduledTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={() => setDraggedTaskId(task.id)}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface-2/40 px-3 py-2"
                  >
                    <div
                      onClick={() => setSelectedTask(task)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="truncate text-xs font-medium text-content-primary">
                        {task.title}
                      </div>
                      <div className="text-[11px] text-content-muted">
                        {formatDuration(task.estimatedDuration)}
                        {task.dueDate ? ` • Due ${task.dueDate}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleInMyDay(task.id, today)}
                      className="pos-btn-secondary py-1 px-2.5 text-[11px] shrink-0"
                    >
                      <Plus className="h-3 w-3" /> Add to Today
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Time-blocked Schedule & Daily Notes */}
        <div className="lg:col-span-5 space-y-5">
          {/* Time-blocked schedule */}
          <section className="pos-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-content-primary">
                <Clock className="h-4 w-4 text-accent" /> Time-Blocked Schedule
              </h3>
              <span className="text-[11px] text-content-muted">
                Drop or pick a task
              </span>
            </div>

            <div className="space-y-1.5 max-h-[440px] overflow-y-auto pr-1">
              {hourSlots.map((slot) => {
                const blockedTasks = todayTasks.filter(
                  (t) => t.scheduledBlock?.startTime === slot
                );
                return (
                  <div
                    key={slot}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedTaskId) {
                        handleAssignHourSlot(draggedTaskId, slot);
                        setDraggedTaskId(null);
                      }
                    }}
                    className="flex items-stretch gap-2.5 rounded-lg border border-border-subtle bg-surface-2/30 p-2 min-h-[44px]"
                  >
                    <div className="w-16 shrink-0 font-mono text-[11px] text-content-muted pt-0.5">
                      {formatDisplayTime(slot, settings.timeFormat)}
                    </div>
                    <div className="flex-1 space-y-1">
                      {blockedTasks.length > 0 ? (
                        blockedTasks.map((bt) => (
                          <div
                            key={bt.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-accent/30 bg-accent-soft px-2.5 py-1.5 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => toggleTaskComplete(bt.id)}
                              className={cn(
                                'truncate text-left font-medium',
                                bt.status === 'completed'
                                  ? 'line-through text-content-muted'
                                  : 'text-content-primary'
                              )}
                            >
                              {bt.title}
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  startFocusTimer('pomodoro', { taskId: bt.id });
                                  navigate('/focus');
                                }}
                                title="Focus"
                                className="p-0.5 text-accent hover:opacity-80"
                              >
                                <Play className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setTaskTimeBlock(bt.id, undefined)}
                                title="Clear time block"
                                className="p-0.5 text-content-muted hover:text-rose-400"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAssignHourSlot(e.target.value, slot);
                            }
                          }}
                          aria-label={`Assign task to ${slot}`}
                          className="w-full bg-transparent text-[11px] text-content-muted focus:outline-none cursor-pointer"
                        >
                          <option value="">+ Assign task to {slot}...</option>
                          {pendingToday.map((pt) => (
                            <option key={pt.id} value={pt.id}>
                              {pt.title} ({formatDuration(pt.estimatedDuration)})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Daily Notes */}
          <section className="pos-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-content-primary">
                Daily Scratchpad & Notes
              </h3>
              <span className="text-[11px] text-content-muted">Auto-saved</span>
            </div>
            <textarea
              rows={5}
              value={dailyNotes}
              onChange={(e) => {
                setDailyNotes(e.target.value);
                updateDailyReview(today, { dailyNotes: e.target.value });
              }}
              placeholder="Capture intentions, blockers, or quick meeting notes for today..."
              className="pos-input resize-y"
            />
          </section>
        </div>
      </div>

      {/* Start My Day Modal */}
      <Modal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        title="Start My Day"
        subtitle="Review today's workload and lock in your top 3 priorities."
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border-subtle bg-surface-2/60 p-3">
              <div className="text-[11px] text-content-muted">Pending Today</div>
              <div className="mt-1 text-lg font-semibold text-content-primary">
                {pendingToday.length} tasks
              </div>
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface-2/60 p-3">
              <div className="text-[11px] text-content-muted">Est. Workload</div>
              <div className="mt-1 text-lg font-semibold text-content-primary">
                {formatDuration(totalPlannedMinutes)}
              </div>
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface-2/60 p-3">
              <div className="text-[11px] text-content-muted">Working Window</div>
              <div className="mt-1 text-lg font-semibold text-content-primary">
                {formatDuration(workingSpanMinutes)}
              </div>
            </div>
          </div>

          {overloaded && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <strong>Heavy plan detected:</strong> Your scheduled estimates exceed your available working hours or recommended 8-task cap. Prioritize 3 essentials and defer the rest.
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-content-secondary">
                Select up to {settings.big3Limit} Big Priorities ({draftBig3.length}/
                {settings.big3Limit})
              </span>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {activeTasks
                .filter((t) => t.status !== 'completed')
                .map((task) => {
                  const selected = draftBig3.includes(task.id);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        if (selected) {
                          setDraftBig3((prev) =>
                            prev.filter((id) => id !== task.id)
                          );
                        } else if (draftBig3.length < settings.big3Limit) {
                          setDraftBig3((prev) => [...prev, task.id]);
                        } else {
                          addToast({
                            type: 'warning',
                            title: `Maximum ${settings.big3Limit} Big tasks allowed`,
                          });
                        }
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors',
                        selected
                          ? 'border-amber-500/40 bg-amber-500/10 text-content-primary'
                          : 'border-border-subtle bg-surface-2/40 text-content-secondary'
                      )}
                    >
                      <span className="truncate font-medium">{task.title}</span>
                      <span className="shrink-0 text-[11px] text-content-muted">
                        {formatDuration(task.estimatedDuration)}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStartModalOpen(false)}
              className="pos-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                startMyDaySession(today, draftBig3);
                setStartModalOpen(false);
                addToast({
                  type: 'success',
                  title: 'Day session started',
                  description: `Locked in ${draftBig3.length} Big priorities for today.`,
                });
              }}
              className="pos-btn-primary"
            >
              Begin Day Session <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Modal>

      {/* End My Day Review Modal */}
      <Modal
        open={endModalOpen}
        onClose={() => setEndModalOpen(false)}
        title="End My Day — Daily Review"
        subtitle="Reflect honestly and save today's review locally."
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            endMyDaySession(today, {
              plannedSummary,
              completedSummary,
              postponedSummary,
              distractions,
              improvements,
            });
            setEndModalOpen(false);
            addToast({
              type: 'success',
              title: 'Daily review saved',
              description: `Saved reflection for ${today}.`,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              What did I plan?
            </label>
            <textarea
              rows={2}
              value={plannedSummary}
              onChange={(e) => setPlannedSummary(e.target.value)}
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              What did I complete?
            </label>
            <textarea
              rows={3}
              value={completedSummary}
              onChange={(e) => setCompletedSummary(e.target.value)}
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              What did I postpone?
            </label>
            <textarea
              rows={2}
              value={postponedSummary}
              onChange={(e) => setPostponedSummary(e.target.value)}
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              What distracted me?
            </label>
            <textarea
              rows={2}
              value={distractions}
              onChange={(e) => setDistractions(e.target.value)}
              placeholder="Context switches, notifications, unclear scope..."
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              What should I improve tomorrow?
            </label>
            <textarea
              rows={2}
              value={improvements}
              onChange={(e) => setImprovements(e.target.value)}
              placeholder="One concrete adjustment for tomorrow..."
              className="pos-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEndModalOpen(false)}
              className="pos-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="pos-btn-primary">
              Save Daily Review
            </button>
          </div>
        </form>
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
    </div>
  );
};
