import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createInitialData,
  loadFromStorage,
  STORAGE_KEY,
  validateAndNormalizeData,
} from '@/services/persistence';
import { useAppStore } from '@/store/useAppStore';
import { getDashboardMetrics, getProcrastinationStats } from '@/utils/analytics';
import { calculateHabitStreaks, todayKey } from '@/utils/date';

// Minimal localStorage mock for Node Vitest environment
const mockStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  value: {
    localStorage: {
      getItem: (key: string) => mockStorage.get(key) ?? null,
      setItem: (key: string, val: string) => {
        mockStorage.set(key, val);
      },
      removeItem: (key: string) => {
        mockStorage.delete(key);
      },
      clear: () => mockStorage.clear(),
    },
  },
  writable: true,
});

describe('Personal OS Core Store & Persistence', () => {
  beforeEach(() => {
    mockStorage.clear();
    useAppStore.getState().clearAllData();
  });

  it('creates, edits, duplicates, archives, completes, and deletes a task with persistence', () => {
    const store = useAppStore.getState();
    const created = store.createTask({
      title: 'Build release pipeline',
      priority: 'high',
      dueDate: todayKey(),
      estimatedDuration: 60,
    });

    expect(useAppStore.getState().tasks).toHaveLength(1);
    expect(mockStorage.get(STORAGE_KEY)).toContain('Build release pipeline');

    // Edit
    store.updateTask(created.id, { title: 'Build CI/CD pipeline', priority: 'critical' });
    expect(useAppStore.getState().tasks[0].title).toBe('Build CI/CD pipeline');
    expect(useAppStore.getState().tasks[0].priority).toBe('critical');

    // Duplicate
    const dup = store.duplicateTask(created.id);
    expect(dup).not.toBeNull();
    expect(useAppStore.getState().tasks).toHaveLength(2);

    // Complete
    store.toggleTaskComplete(created.id);
    const completedTask = useAppStore.getState().tasks.find((t) => t.id === created.id);
    expect(completedTask?.status).toBe('completed');
    expect(completedTask?.completedAt).toBeTruthy();

    // Archive & Unarchive
    store.archiveTask(created.id);
    expect(useAppStore.getState().tasks.find((t) => t.id === created.id)?.archived).toBe(true);
    store.unarchiveTask(created.id);
    expect(useAppStore.getState().tasks.find((t) => t.id === created.id)?.archived).toBe(false);

    // Reload from LocalStorage
    const reloaded = loadFromStorage();
    expect(reloaded.corrupted).toBe(false);
    expect(reloaded.data.tasks).toHaveLength(2);

    // Delete
    store.deleteTask(created.id);
    expect(useAppStore.getState().tasks).toHaveLength(1);
  });

  it('spawns next recurring task on completion', () => {
    const store = useAppStore.getState();
    const t = store.createTask({
      title: 'Daily standup notes',
      dueDate: '2026-12-01',
      recurrence: { type: 'daily' },
    });

    store.toggleTaskComplete(t.id);
    const allTasks = useAppStore.getState().tasks;
    expect(allTasks).toHaveLength(2);
    const nextTask = allTasks.find((item) => item.id !== t.id);
    expect(nextTask?.dueDate).toBe('2026-12-02');
    expect(nextTask?.status).toBe('not_started');
  });

  it('creates projects and associates tasks', () => {
    const store = useAppStore.getState();
    const project = store.createProject({
      name: 'Personal OS Launch',
      priority: 'critical',
    });
    store.createTask({
      title: 'Deploy to Vercel',
      projectId: project.id,
    });
    const projectTasks = useAppStore
      .getState()
      .tasks.filter((t) => t.projectId === project.id);
    expect(projectTasks).toHaveLength(1);
  });

  it('tracks habits and preserves streaks on skipped days', () => {
    const store = useAppStore.getState();
    const habit = store.createHabit({
      name: 'Read 20 Pages',
      startDate: '2026-11-28',
      frequency: 'daily',
    });

    store.setHabitLogStatus(habit.id, '2026-11-28', 'completed');
    store.setHabitLogStatus(habit.id, '2026-11-29', 'skipped');
    store.setHabitLogStatus(habit.id, '2026-11-30', 'completed');
    store.setHabitLogStatus(habit.id, '2026-12-01', 'completed');

    const streaks = calculateHabitStreaks(
      habit,
      useAppStore.getState().habitLogs,
      '2026-12-01'
    );
    expect(streaks.currentStreak).toBe(3);
    expect(streaks.longestStreak).toBe(3);
  });

  it('tracks focus sessions accurately with timestamps and updates task actualDuration', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));

    const store = useAppStore.getState();
    const task = store.createTask({ title: 'Deep architecture work', estimatedDuration: 60 });

    store.startFocusTimer('pomodoro', { taskId: task.id });
    vi.advanceTimersByTime(10 * 60 * 1000); // 10 mins
    store.pauseFocusTimer();
    vi.advanceTimersByTime(5 * 60 * 1000); // paused for 5 mins (should not count)
    store.resumeFocusTimer();
    vi.advanceTimersByTime(5 * 60 * 1000); // 5 more active mins = 15 mins total

    const session = store.finishFocusTimer(false);
    expect(session).not.toBeNull();
    expect(session?.actualSeconds).toBe(900);

    const updatedTask = useAppStore.getState().tasks.find((t) => t.id === task.id);
    expect(updatedTask?.actualDuration).toBe(15);

    vi.useRealTimers();
  });

  it('records task postponement history and analytics accurately', () => {
    const store = useAppStore.getState();
    const t = store.createTask({ title: 'Tax filing', dueDate: '2026-11-29' });

    store.postponeTask(t.id, '2026-11-30', 'Not interested');
    store.postponeTask(t.id, '2026-12-02', 'Not enough time', 'Busy day');

    const updated = useAppStore.getState().tasks.find((item) => item.id === t.id)!;
    expect(updated.postponementCount).toBe(2);
    expect(updated.postponementHistory).toHaveLength(2);

    const procStats = getProcrastinationStats(useAppStore.getState().tasks);
    expect(procStats.repeatedlyPostponed).toHaveLength(1);
    expect(procStats.reasonCounts.get('Not interested')).toBe(1);
  });

  it('calculates real dashboard metrics and saves daily reviews', () => {
    const store = useAppStore.getState();
    const today = todayKey();
    const t1 = store.createTask({ title: 'Priority 1', dueDate: today });
    const t2 = store.createTask({ title: 'Priority 2', dueDate: today });

    store.startMyDaySession(today, [t1.id]);
    store.toggleTaskComplete(t1.id);
    store.endMyDaySession(today, {
      plannedSummary: '2 tasks',
      completedSummary: 'Priority 1',
      postponedSummary: 'Priority 2',
      distractions: 'None',
      improvements: 'Start earlier',
    });

    const state = useAppStore.getState();
    expect(state.dailyReviews[today].improvements).toBe('Start earlier');

    const metrics = getDashboardMetrics(
      state.tasks,
      state.habits,
      state.habitLogs,
      state.focusSessions,
      today
    );
    expect(metrics.totalTasksToday).toBe(2);
    expect(metrics.completedTasksToday).toBe(1);
    expect(metrics.dailyCompletionRate).toBe(50);
    expect(metrics.big3Tasks).toHaveLength(1);
    expect(t2.id).toBeTruthy();
  });

  it('exports JSON, imports valid JSON, and rejects corrupted JSON safely', () => {
    const store = useAppStore.getState();
    store.createTask({ title: 'Exported task' });
    store.updateSettings({ theme: 'light' });

    const exported = JSON.stringify(store.exportAllData());

    store.clearAllData();
    expect(useAppStore.getState().tasks).toHaveLength(0);

    const importOk = store.importBackupJson(exported);
    expect(importOk.ok).toBe(true);
    expect(useAppStore.getState().tasks).toHaveLength(1);
    expect(useAppStore.getState().settings.theme).toBe('light');

    // Corrupted JSON test
    const badJson = store.importBackupJson('{ not valid json');
    expect(badJson.ok).toBe(false);

    // Invalid schema test
    const badSchema = store.importBackupJson(JSON.stringify({ foo: 'bar' }));
    expect(badSchema.ok).toBe(false);
    // Existing valid data must remain intact when import fails
    expect(useAppStore.getState().tasks).toHaveLength(1);

    // Corrupted localStorage load fallback
    const validated = validateAndNormalizeData(createInitialData());
    expect(validated.valid).toBe(true);
    mockStorage.set(STORAGE_KEY, 'corrupted-json');
    const loaded = loadFromStorage();
    expect(loaded.corrupted).toBe(true);
    expect(loaded.data.tasks).toEqual([]);
  });

  it('switches themes, saves journal entries, and cleanly loads/removes sample data', () => {
    const store = useAppStore.getState();

    // Theme & preferences
    store.updateSettings({
      theme: 'light',
      accentColor: 'emerald',
      density: 'compact',
      displayName: 'Alex',
    });
    expect(useAppStore.getState().settings.theme).toBe('light');
    expect(useAppStore.getState().settings.accentColor).toBe('emerald');

    // Journal CRUD
    const entry = store.createJournalEntry({
      date: todayKey(),
      title: 'Deep work review',
      content: 'Protected morning focus block.',
      mood: 'focused',
      highlights: ['Shipped v1'],
      challenges: 'Context switching',
      lessonsLearned: 'Batch emails at 16:00',
    });
    expect(useAppStore.getState().journalEntries).toHaveLength(1);
    store.updateJournalEntry(entry.id, { title: 'Updated review' });
    expect(useAppStore.getState().journalEntries[0].title).toBe('Updated review');

    // User task + sample data load & remove
    store.createTask({ title: 'User owned task' });
    store.loadSampleDataset();
    expect(useAppStore.getState().tasks.length).toBeGreaterThan(1);
    expect(useAppStore.getState().projects.length).toBeGreaterThan(0);

    store.removeSampleDataset();
    expect(useAppStore.getState().tasks).toHaveLength(1);
    expect(useAppStore.getState().tasks[0].title).toBe('User owned task');
    expect(useAppStore.getState().projects).toHaveLength(0);

    store.deleteJournalEntry(entry.id);
    expect(useAppStore.getState().journalEntries).toHaveLength(0);
  });
});
