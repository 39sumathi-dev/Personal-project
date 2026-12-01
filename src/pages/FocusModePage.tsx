import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Square,
  Target,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { FocusModeType } from '@/types';
import {
  formatDuration,
  formatTimerSeconds,
  todayKey,
} from '@/utils/date';
import { cn } from '@/utils/helpers';
import { format } from 'date-fns';

export const FocusModePage: React.FC = () => {
  const tasks = useAppStore((s) => s.tasks);
  const settings = useAppStore((s) => s.settings);
  const activeTimer = useAppStore((s) => s.activeTimer);
  const focusSessions = useAppStore((s) => s.focusSessions);

  const startFocusTimer = useAppStore((s) => s.startFocusTimer);
  const pauseFocusTimer = useAppStore((s) => s.pauseFocusTimer);
  const resumeFocusTimer = useAppStore((s) => s.resumeFocusTimer);
  const finishFocusTimer = useAppStore((s) => s.finishFocusTimer);
  const resetFocusTimerCycle = useAppStore((s) => s.resetFocusTimerCycle);
  const toggleTaskComplete = useAppStore((s) => s.toggleTaskComplete);
  const addToast = useAppStore((s) => s.addToast);

  const [selectedMode, setSelectedMode] = useState<FocusModeType>(
    activeTimer?.mode || 'pomodoro'
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    activeTimer?.taskId || ''
  );
  const [customMinutes, setCustomMinutes] = useState<number>(45);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    settings.pomodoroMinutes * 60
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const autoCompletedRef = useRef(false);

  const activeTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.archived &&
          t.status !== 'completed' &&
          t.status !== 'cancelled'
      ),
    [tasks]
  );

  const currentTaskId = activeTimer?.isRunning
    ? activeTimer.taskId || ''
    : selectedTaskId;

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === currentTaskId) || null,
    [tasks, currentTaskId]
  );

  // Sync mode/task when navigated from another screen with activeTimer started
  useEffect(() => {
    if (activeTimer?.isRunning) {
      setSelectedMode(activeTimer.mode);
      if (activeTimer.taskId) setSelectedTaskId(activeTimer.taskId);
    }
  }, [activeTimer?.isRunning, activeTimer?.mode, activeTimer?.taskId]);

  const plannedSecondsForIdle = useMemo(() => {
    if (selectedMode === 'pomodoro') return settings.pomodoroMinutes * 60;
    if (selectedMode === 'short_break') return settings.shortBreakMinutes * 60;
    if (selectedMode === 'long_break') return settings.longBreakMinutes * 60;
    return Math.max(1, customMinutes) * 60;
  }, [selectedMode, settings, customMinutes]);

  // Timestamp-accurate timer tick (remains accurate across inactive tabs)
  useEffect(() => {
    if (!activeTimer || !activeTimer.isRunning) {
      autoCompletedRef.current = false;
      setRemainingSeconds(plannedSecondsForIdle);
      setElapsedSeconds(0);
      return;
    }

    const syncClock = () => {
      const runningDelta =
        !activeTimer.isPaused && activeTimer.lastResumedAtMs
          ? Math.max(0, Date.now() - activeTimer.lastResumedAtMs)
          : 0;
      const totalElapsedMs = activeTimer.accumulatedElapsedMs + runningDelta;
      const remMs = Math.max(0, activeTimer.plannedDurationMs - totalElapsedMs);
      setElapsedSeconds(Math.floor(totalElapsedMs / 1000));
      setRemainingSeconds(Math.ceil(remMs / 1000));

      if (remMs <= 0 && !autoCompletedRef.current) {
        autoCompletedRef.current = true;
        const completed = finishFocusTimer(true);
        if (completed) {
          addToast({
            type: 'success',
            title: 'Session complete',
            description: `Recorded ${Math.round(completed.actualSeconds / 60)}m.`,
          });
        }
      }
    };

    syncClock();
    const id = window.setInterval(syncClock, 500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeTimer, plannedSecondsForIdle, finishFocusTimer, addToast]);

  const today = todayKey();
  const todayFocusMinutes = useMemo(() => {
    const secs = focusSessions
      .filter(
        (s) =>
          (s.mode === 'pomodoro' || s.mode === 'custom') &&
          s.startedAt.slice(0, 10) === today
      )
      .reduce((sum, s) => sum + s.actualSeconds, 0);
    return Math.round(secs / 60);
  }, [focusSessions, today]);

  const totalPlannedSeconds = activeTimer?.isRunning
    ? Math.max(1, Math.round(activeTimer.plannedDurationMs / 1000))
    : Math.max(1, plannedSecondsForIdle);

  const progressRatio = activeTimer?.isRunning
    ? Math.min(1, Math.max(0, 1 - remainingSeconds / totalPlannedSeconds))
    : 0;

  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const cycleCount = activeTimer?.completedPomodorosInCycle ?? 0;

  const handleStart = () => {
    startFocusTimer(selectedMode, {
      taskId: selectedTaskId || undefined,
      customMinutes: selectedMode === 'custom' ? customMinutes : undefined,
    });
  };

  const handleStopEarly = () => {
    const saved = finishFocusTimer(false);
    if (saved) {
      addToast({
        type: 'info',
        title: 'Session stopped & saved',
        description: `Recorded ${formatTimerSeconds(saved.actualSeconds)} actual time.`,
      });
    } else {
      addToast({
        type: 'info',
        title: 'Session cancelled',
        description: 'Sessions under 5 seconds are not logged.',
      });
    }
  };

  const isRunning = Boolean(activeTimer?.isRunning);
  const isPaused = Boolean(activeTimer?.isPaused);

  return (
    <div className="space-y-6">
      {/* Main Focus Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="pos-card p-6 sm:p-8 lg:col-span-7 flex flex-col items-center text-center">
          {/* Mode Switcher */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-2 p-1">
            {[
              { id: 'pomodoro', label: `Pomodoro (${settings.pomodoroMinutes}m)` },
              {
                id: 'short_break',
                label: `Short Break (${settings.shortBreakMinutes}m)`,
              },
              {
                id: 'long_break',
                label: `Long Break (${settings.longBreakMinutes}m)`,
              },
              { id: 'custom', label: 'Custom' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={isRunning}
                onClick={() => setSelectedMode(m.id as FocusModeType)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                  selectedMode === m.id
                    ? 'bg-surface-1 text-accent shadow-sm'
                    : 'text-content-secondary hover:text-content-primary disabled:opacity-50'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          {selectedMode === 'custom' && !isRunning && (
            <div className="mt-4 flex items-center gap-2 text-xs">
              <label className="text-content-secondary">Duration (minutes):</label>
              <input
                type="number"
                min={1}
                max={240}
                value={customMinutes}
                onChange={(e) =>
                  setCustomMinutes(Math.max(1, Number(e.target.value) || 25))
                }
                className="pos-input w-24 text-center py-1"
              />
            </div>
          )}

          {/* Circular Countdown Display */}
          <div className="relative my-8 flex items-center justify-center">
            <svg className="h-64 w-64 -rotate-90" viewBox="0 0 260 260">
              <circle
                cx="130"
                cy="130"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-surface-2"
              />
              <circle
                cx="130"
                cy="130"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className={cn(
                  'transition-all duration-300',
                  selectedMode === 'short_break' || selectedMode === 'long_break'
                    ? 'text-emerald-400'
                    : 'text-accent'
                )}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-content-muted">
                {selectedMode.replace('_', ' ')}
              </span>
              <div className="mt-1 font-mono text-5xl font-semibold tracking-tight text-content-primary">
                {formatTimerSeconds(remainingSeconds)}
              </div>
              {isRunning && (
                <span className="mt-2 text-xs text-content-secondary">
                  Elapsed: {formatTimerSeconds(elapsedSeconds)}
                </span>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!isRunning ? (
              <button
                type="button"
                onClick={handleStart}
                className="pos-btn-primary px-6 py-2.5 text-sm"
              >
                <Play className="h-4 w-4" /> Start Session
              </button>
            ) : (
              <>
                {isPaused ? (
                  <button
                    type="button"
                    onClick={resumeFocusTimer}
                    className="pos-btn-primary px-5 py-2.5 text-sm"
                  >
                    <Play className="h-4 w-4" /> Resume
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={pauseFocusTimer}
                    className="pos-btn-secondary px-5 py-2.5 text-sm"
                  >
                    <Pause className="h-4 w-4" /> Pause
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStopEarly}
                  className="pos-btn-secondary px-5 py-2.5 text-sm text-rose-400 hover:text-rose-300"
                >
                  <Square className="h-4 w-4" /> End & Log Time
                </button>
              </>
            )}
          </div>

          {/* Pomodoro Cycle Indicator */}
          <div className="mt-6 flex items-center gap-3 text-xs text-content-secondary">
            <span>Pomodoro Cycle:</span>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    idx < cycleCount ? 'bg-accent' : 'bg-surface-3'
                  )}
                />
              ))}
            </div>
            <span className="text-content-muted">{cycleCount}/4</span>
            {cycleCount === 0 && focusSessions.some((s) => s.mode === 'pomodoro') && (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Coffee className="h-3.5 w-3.5" /> Ready for long break
              </span>
            )}
            <button
              type="button"
              onClick={resetFocusTimerCycle}
              title="Reset cycle counter"
              className="text-content-muted hover:text-content-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right Side: Task Context & Daily Summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Task Selector & Details */}
          <div className="pos-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-accent" />
              <h3 className="text-sm font-semibold text-content-primary">
                Target Task
              </h3>
            </div>

            <select
              value={currentTaskId}
              disabled={isRunning}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="pos-input"
              aria-label="Select task for focus session"
            >
              <option value="">Free focus (no linked task)</option>
              {activeTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>

            {selectedTask ? (
              <div className="rounded-xl border border-border-subtle bg-surface-2/50 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium text-content-primary">
                    {selectedTask.title}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(selectedTask.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface-1 px-2 py-1 text-[11px] font-medium text-emerald-400 hover:border-emerald-500/40 shrink-0"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Complete
                  </button>
                </div>
                {selectedTask.description && (
                  <p className="text-xs text-content-secondary leading-relaxed">
                    {selectedTask.description}
                  </p>
                )}
                <div className="flex items-center gap-4 text-[11px] text-content-muted pt-1">
                  <span>
                    Actual logged: {formatDuration(selectedTask.actualDuration)}
                  </span>
                  <span>
                    Estimate: {formatDuration(selectedTask.estimatedDuration)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-content-muted">
                Choose a task to automatically attribute elapsed focus minutes to its actual duration.
              </p>
            )}
          </div>

          {/* Daily Focus Stat & Session History */}
          <div className="pos-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-content-primary">
                  Today&apos;s Focus Time
                </h3>
              </div>
              <span className="text-lg font-semibold text-emerald-400">
                {formatDuration(todayFocusMinutes)}
              </span>
            </div>

            <div className="border-t border-border-subtle pt-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2.5">
                Recent Sessions ({focusSessions.length})
              </h4>
              {focusSessions.length === 0 ? (
                <p className="text-xs text-content-muted py-4 text-center">
                  Completed or logged focus sessions will appear here.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {focusSessions.slice(0, 20).map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface-2/40 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-content-primary">
                          {session.taskTitle ||
                            session.mode.replace('_', ' ').toUpperCase()}
                        </div>
                        <div className="text-[11px] text-content-muted">
                          {format(new Date(session.startedAt), 'MMM d, HH:mm')} •{' '}
                          {session.completed ? 'Completed' : 'Stopped early'}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-medium text-content-secondary shrink-0">
                        {formatTimerSeconds(session.actualSeconds)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
