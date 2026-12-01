import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addDays,
  endOfMonth,
  format,
  startOfMonth,
  subDays,
} from 'date-fns';
import {
  Check,
  Edit3,
  Flame,
  Plus,
  SkipForward,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Habit, HabitFrequency } from '@/types';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  calculateHabitStreaks,
  isHabitScheduledForDate,
  todayKey,
} from '@/utils/date';
import { cn } from '@/utils/helpers';

const HABIT_COLORS = [
  '#10b981',
  '#6366f1',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HabitsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const habits = useAppStore((s) => s.habits);
  const habitLogs = useAppStore((s) => s.habitLogs);
  const createHabit = useAppStore((s) => s.createHabit);
  const updateHabit = useAppStore((s) => s.updateHabit);
  const deleteHabit = useAppStore((s) => s.deleteHabit);
  const setHabitLogStatus = useAppStore((s) => s.setHabitLogStatus);
  const addToast = useAppStore((s) => s.addToast);

  const today = todayKey();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Habit | null>(null);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);

  // Form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [targetCount, setTargetCount] = useState(1);
  const [targetUnit, setTargetUnit] = useState('session');
  const [startDate, setStartDate] = useState(today);
  const [reminderTime, setReminderTime] = useState('');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [error, setError] = useState('');

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived),
    [habits]
  );

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!selectedHabitId && activeHabits.length > 0) {
      setSelectedHabitId(activeHabits[0].id);
    }
  }, [activeHabits, selectedHabitId]);

  const openCreate = () => {
    setEditingHabit(null);
    setName('');
    setDescription('');
    setFrequency('daily');
    setCustomDays([1, 3, 5]);
    setTargetCount(1);
    setTargetUnit('session');
    setStartDate(todayKey());
    setReminderTime('');
    setColor(HABIT_COLORS[0]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setName(habit.name);
    setDescription(habit.description);
    setFrequency(habit.frequency);
    setCustomDays(habit.customDays || [1, 3, 5]);
    setTargetCount(habit.targetCount);
    setTargetUnit(habit.targetUnit || 'time');
    setStartDate(habit.startDate);
    setReminderTime(habit.reminderTime || '');
    setColor(habit.color);
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Habit name is required.');
      return;
    }
    if (editingHabit) {
      updateHabit(editingHabit.id, {
        name: name.trim(),
        description,
        frequency,
        customDays: frequency === 'custom' ? customDays : undefined,
        targetCount: Math.max(1, targetCount),
        targetUnit: targetUnit.trim() || 'time',
        startDate,
        reminderTime: reminderTime || undefined,
        color,
      });
      addToast({ type: 'success', title: 'Habit updated' });
    } else {
      const created = createHabit({
        name: name.trim(),
        description,
        frequency,
        customDays: frequency === 'custom' ? customDays : undefined,
        targetCount: Math.max(1, targetCount),
        targetUnit: targetUnit.trim() || 'time',
        startDate,
        reminderTime: reminderTime || undefined,
        color,
      });
      setSelectedHabitId(created.id);
      addToast({ type: 'success', title: 'Habit created' });
    }
    setModalOpen(false);
  };

  const last7Days = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(base, 6 - i);
      return {
        date: format(d, 'yyyy-MM-dd'),
        short: format(d, 'EEE'),
        dayNum: format(d, 'd'),
      };
    });
  }, []);

  const currentMonthDays = useMemo(() => {
    const now = new Date();
    const start = startOfMonth(now);
    const end = endOfMonth(now);
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, []);

  const selectedHabit =
    activeHabits.find((h) => h.id === selectedHabitId) || activeHabits[0] || null;

  const getLogStatus = (habitId: string, dateStr: string) =>
    habitLogs.find((l) => l.habitId === habitId && l.date === dateStr)?.status ||
    null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-content-primary">
            Habit Tracker
          </h2>
          <p className="text-xs text-content-secondary">
            Build daily consistency. Skipping a day intentionally preserves your streak without penalty.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="pos-btn-primary text-xs self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> New Habit
        </button>
      </div>

      {activeHabits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No habits tracked yet"
          description="Create habits like Deep Work, Exercise, Reading, or Hydration to monitor streaks and weekly consistency."
          actionLabel="Create First Habit"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Daily Checklist & Weekly Progress */}
          <div className="lg:col-span-7 space-y-5">
            <section className="pos-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-content-primary">
                Today&apos;s Habits ({format(new Date(), 'MMM d')})
              </h3>
              <div className="space-y-2.5">
                {activeHabits.map((habit) => {
                  const status = getLogStatus(habit.id, today);
                  const streaks = calculateHabitStreaks(habit, habitLogs, today);
                  const scheduledToday = isHabitScheduledForDate(habit, today);

                  return (
                    <div
                      key={habit.id}
                      onClick={() => setSelectedHabitId(habit.id)}
                      className={cn(
                        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors',
                        selectedHabit?.id === habit.id
                          ? 'border-accent bg-accent-soft/15'
                          : 'border-border-subtle bg-surface-2/40 hover:border-border-strong'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: habit.color }}
                          />
                          <span className="text-sm font-medium text-content-primary truncate">
                            {habit.name}
                          </span>
                          {!scheduledToday && (
                            <span className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-content-muted">
                              Rest day
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-content-muted">
                          <span>
                            Target: {habit.targetCount} {habit.targetUnit}
                          </span>
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <Flame className="h-3 w-3" /> {streaks.currentStreak}d streak
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Trophy className="h-3 w-3" /> Best: {streaks.longestStreak}d
                          </span>
                          {habit.reminderTime && (
                            <span>Reminder: {habit.reminderTime}</span>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setHabitLogStatus(
                              habit.id,
                              today,
                              status === 'completed' ? null : 'completed'
                            )
                          }
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                            status === 'completed'
                              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                              : 'border-border-subtle bg-surface-1 text-content-secondary hover:border-emerald-500/40'
                          )}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {status === 'completed' ? 'Done' : 'Complete'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHabitLogStatus(
                              habit.id,
                              today,
                              status === 'skipped' ? null : 'skipped'
                            )
                          }
                          title="Skip today without breaking streak"
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                            status === 'skipped'
                              ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                              : 'border-border-subtle bg-surface-1 text-content-muted hover:text-content-primary'
                          )}
                        >
                          <SkipForward className="h-3.5 w-3.5" /> Skip
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(habit)}
                          className="rounded-lg p-1.5 text-content-muted hover:bg-surface-2 hover:text-content-primary"
                          title="Edit habit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(habit)}
                          className="rounded-lg p-1.5 text-content-muted hover:bg-surface-2 hover:text-rose-400"
                          title="Delete habit"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Weekly Progress Grid */}
            <section className="pos-card p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-content-primary mb-3">
                Last 7 Days Progress
              </h3>
              <table className="w-full min-w-[480px] text-xs">
                <thead>
                  <tr className="text-content-muted border-b border-border-subtle">
                    <th className="py-2 text-left font-medium">Habit</th>
                    {last7Days.map((d) => (
                      <th key={d.date} className="py-2 text-center font-medium">
                        <div>{d.short}</div>
                        <div className="text-[10px] font-normal">{d.dayNum}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/50">
                  {activeHabits.map((habit) => (
                    <tr key={habit.id}>
                      <td className="py-2.5 pr-3 font-medium text-content-primary truncate max-w-[160px]">
                        {habit.name}
                      </td>
                      {last7Days.map((d) => {
                        const status = getLogStatus(habit.id, d.date);
                        return (
                          <td key={d.date} className="py-2 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                const next =
                                  status === 'completed'
                                    ? 'skipped'
                                    : status === 'skipped'
                                    ? null
                                    : 'completed';
                                setHabitLogStatus(habit.id, d.date, next);
                              }}
                              title={`${habit.name} on ${d.date} (click to cycle: Done → Skip → Clear)`}
                              className={cn(
                                'mx-auto flex h-7 w-7 items-center justify-center rounded-lg border text-[11px] transition-colors',
                                status === 'completed'
                                  ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                                  : status === 'skipped'
                                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                                  : 'border-border-subtle bg-surface-2/40 text-content-muted hover:border-border-strong'
                              )}
                            >
                              {status === 'completed'
                                ? '✓'
                                : status === 'skipped'
                                ? '–'
                                : ''}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Monthly Habit Calendar */}
          <div className="lg:col-span-5 pos-card p-5 space-y-4">
            {selectedHabit && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-content-primary">
                      {selectedHabit.name} — {format(new Date(), 'MMMM yyyy')}
                    </h3>
                    <p className="text-xs text-content-muted mt-0.5">
                      Click any date to toggle Completed / Skipped / Clear
                    </p>
                  </div>
                </div>

                {(() => {
                  const streaks = calculateHabitStreaks(
                    selectedHabit,
                    habitLogs,
                    today
                  );
                  const monthCompleted = currentMonthDays.filter(
                    (d) =>
                      getLogStatus(
                        selectedHabit.id,
                        format(d, 'yyyy-MM-dd')
                      ) === 'completed'
                  ).length;

                  return (
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-lg border border-border-subtle bg-surface-2/50 p-2.5">
                        <div className="text-[10px] text-content-muted">
                          Current Streak
                        </div>
                        <div className="mt-0.5 text-base font-semibold text-amber-400">
                          {streaks.currentStreak}d
                        </div>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-surface-2/50 p-2.5">
                        <div className="text-[10px] text-content-muted">
                          Longest Streak
                        </div>
                        <div className="mt-0.5 text-base font-semibold text-content-primary">
                          {streaks.longestStreak}d
                        </div>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-surface-2/50 p-2.5">
                        <div className="text-[10px] text-content-muted">
                          This Month
                        </div>
                        <div className="mt-0.5 text-base font-semibold text-emerald-400">
                          {monthCompleted}d
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((l, i) => (
                    <div
                      key={i}
                      className="text-[10px] font-semibold text-content-muted py-1"
                    >
                      {l}
                    </div>
                  ))}
                  {Array.from(
                    { length: currentMonthDays[0].getDay() },
                    (_, i) => (
                      <div key={`pad-${i}`} />
                    )
                  )}
                  {currentMonthDays.map((day) => {
                    const dStr = format(day, 'yyyy-MM-dd');
                    const status = getLogStatus(selectedHabit.id, dStr);
                    const isToday = dStr === today;
                    return (
                      <button
                        key={dStr}
                        type="button"
                        onClick={() => {
                          const next =
                            status === 'completed'
                              ? 'skipped'
                              : status === 'skipped'
                              ? null
                              : 'completed';
                          setHabitLogStatus(selectedHabit.id, dStr, next);
                        }}
                        className={cn(
                          'h-9 rounded-lg border text-xs font-medium transition-colors',
                          status === 'completed'
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                            : status === 'skipped'
                            ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                            : 'border-border-subtle bg-surface-2/30 text-content-secondary hover:border-border-strong',
                          isToday && 'ring-1 ring-accent'
                        )}
                      >
                        {format(day, 'd')}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-4 text-[11px] text-content-muted pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded bg-emerald-500/40" /> Completed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded bg-sky-500/40" /> Skipped (neutral)
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Habit Name
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Exercise, Reading, Deep Work..."
              className="pos-input"
            />
            {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="pos-input resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                className="pos-input"
              >
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="custom">Custom days</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="pos-input"
              />
            </div>
          </div>

          {frequency === 'custom' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-content-secondary">
                Scheduled Days
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_NAMES.map((dayName, idx) => {
                  const active = customDays.includes(idx);
                  return (
                    <button
                      key={dayName}
                      type="button"
                      onClick={() =>
                        setCustomDays((prev) =>
                          active ? prev.filter((d) => d !== idx) : [...prev, idx]
                        )
                      }
                      className={cn(
                        'rounded-lg border px-2.5 py-1 text-xs font-medium',
                        active
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-border-subtle bg-surface-2 text-content-secondary'
                      )}
                    >
                      {dayName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Target
              </label>
              <input
                type="number"
                min={1}
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Unit
              </label>
              <input
                type="text"
                value={targetUnit}
                onChange={(e) => setTargetUnit(e.target.value)}
                placeholder="pages / min"
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Reminder Time
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="pos-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-content-secondary">
              Colour
            </label>
            <div className="flex items-center gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    'h-7 w-7 rounded-full border-2',
                    color === c ? 'border-white scale-110' : 'border-transparent opacity-75'
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="pos-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="pos-btn-primary">
              {editingHabit ? 'Save Habit' : 'Create Habit'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            deleteHabit(confirmDelete.id);
            addToast({ type: 'info', title: 'Habit deleted' });
          }
        }}
        title="Delete Habit"
        description={`Delete "${confirmDelete?.name}" and its completion history?`}
        confirmLabel="Delete Habit"
      />
    </div>
  );
};
