import React, { useMemo, useState } from 'react';
import {
  differenceInMinutes,
  format,
  parseISO,
  startOfWeek,
  subDays,
} from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import {
  DateRangeFilter,
  filterByDateRange,
  getMostProductiveTimePeriod,
} from '@/utils/analytics';
import { formatDuration, isTaskOverdue } from '@/utils/date';
import { EmptyState } from '@/components/common/EmptyState';
import { cn } from '@/utils/helpers';

export const AnalyticsPage: React.FC = () => {
  const tasks = useAppStore((s) => s.tasks);
  const categories = useAppStore((s) => s.categories);
  const focusSessions = useAppStore((s) => s.focusSessions);

  const [range, setRange] = useState<DateRangeFilter>('30d');
  const [trendMode, setTrendMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const filteredTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          filterByDateRange(t.createdAt, range) ||
          filterByDateRange(t.completedAt, range)
      ),
    [tasks, range]
  );

  const filteredSessions = useMemo(
    () => focusSessions.filter((s) => filterByDateRange(s.startedAt, range)),
    [focusSessions, range]
  );

  // Task metrics
  const taskMetrics = useMemo(() => {
    const totalCreated = tasks.filter((t) =>
      filterByDateRange(t.createdAt, range)
    ).length;
    const completed = filteredTasks.filter((t) => t.status === 'completed');
    const pending = filteredTasks.filter(
      (t) => !t.archived && t.status !== 'completed' && t.status !== 'cancelled'
    );
    const overdue = pending.filter((t) => isTaskOverdue(t));
    const completionPct =
      filteredTasks.length > 0
        ? Math.round((completed.length / filteredTasks.length) * 100)
        : 0;

    // Average completion time (from createdAt to completedAt, or actualDuration if logged)
    const durations = completed
      .map((t) => {
        if (t.actualDuration > 0) return t.actualDuration;
        if (t.completedAt && t.createdAt) {
          return Math.max(
            1,
            differenceInMinutes(parseISO(t.completedAt), parseISO(t.createdAt))
          );
        }
        return 0;
      })
      .filter((d) => d > 0);

    const avgCompletionMins =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : 0;

    return {
      totalCreated,
      completedCount: completed.length,
      pendingCount: pending.length,
      overdueCount: overdue.length,
      completionPct,
      avgCompletionMins,
    };
  }, [tasks, filteredTasks, range]);

  // Focus metrics
  const focusMetrics = useMemo(() => {
    const workSessions = filteredSessions.filter(
      (s) => s.mode === 'pomodoro' || s.mode === 'custom'
    );
    const totalSeconds = workSessions.reduce((a, s) => a + s.actualSeconds, 0);
    const totalHours = (totalSeconds / 3600).toFixed(1);
    const avgSessionMins =
      workSessions.length > 0
        ? Math.round(totalSeconds / workSessions.length / 60)
        : 0;
    const completedPomodoros = filteredSessions.filter(
      (s) => s.mode === 'pomodoro' && s.completed
    ).length;

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const dailyFocusMins = Math.round(
      workSessions
        .filter((s) => s.startedAt.slice(0, 10) === todayStr)
        .reduce((a, s) => a + s.actualSeconds, 0) / 60
    );

    const weekStartStr = format(
      startOfWeek(new Date(), { weekStartsOn: 1 }),
      'yyyy-MM-dd'
    );
    const weeklyFocusMins = Math.round(
      workSessions
        .filter((s) => s.startedAt.slice(0, 10) >= weekStartStr)
        .reduce((a, s) => a + s.actualSeconds, 0) / 60
    );

    const mostProductivePeriod = getMostProductiveTimePeriod(workSessions);

    return {
      totalHours,
      avgSessionMins,
      dailyFocusMins,
      weeklyFocusMins,
      completedPomodoros,
      mostProductivePeriod,
      workSessionsCount: workSessions.length,
    };
  }, [filteredSessions]);

  // Most productive day of week
  const mostProductiveDay = useMemo(() => {
    const completed = filteredTasks.filter(
      (t) => t.status === 'completed' && t.completedAt
    );
    if (completed.length === 0) return 'Insufficient data';
    const dayCounts = new Map<string, number>();
    completed.forEach((t) => {
      if (!t.completedAt) return;
      const dayName = format(parseISO(t.completedAt), 'EEEE');
      dayCounts.set(dayName, (dayCounts.get(dayName) || 0) + 1);
    });
    let bestDay = 'Insufficient data';
    let bestVal = 0;
    dayCounts.forEach((val, key) => {
      if (val > bestVal) {
        bestVal = val;
        bestDay = `${key} (${val})`;
      }
    });
    return bestDay;
  }, [filteredTasks]);

  // Trend chart data (daily / weekly / monthly) calculated strictly from real data
  const trendData = useMemo(() => {
    const completed = filteredTasks.filter(
      (t) => t.status === 'completed' && t.completedAt
    );
    const workSessions = filteredSessions.filter(
      (s) => s.mode === 'pomodoro' || s.mode === 'custom'
    );

    if (trendMode === 'daily') {
      const daysCount = range === '7d' ? 7 : range === '30d' ? 14 : 30;
      const now = new Date();
      return Array.from({ length: daysCount }, (_, i) => {
        const d = subDays(now, daysCount - 1 - i);
        const key = format(d, 'yyyy-MM-dd');
        return {
          label: format(d, 'MMM d'),
          completed: completed.filter(
            (t) => t.completedAt!.slice(0, 10) === key
          ).length,
          focusMinutes: Math.round(
            workSessions
              .filter((s) => s.startedAt.slice(0, 10) === key)
              .reduce((sum, s) => sum + s.actualSeconds, 0) / 60
          ),
        };
      });
    }

    if (trendMode === 'weekly') {
      const buckets = new Map<
        string,
        { label: string; completed: number; focusMinutes: number }
      >();
      completed.forEach((t) => {
        const wk = format(
          startOfWeek(parseISO(t.completedAt!), { weekStartsOn: 1 }),
          'yyyy-MM-dd'
        );
        const cur = buckets.get(wk) || {
          label: `Wk ${wk.slice(5)}`,
          completed: 0,
          focusMinutes: 0,
        };
        cur.completed += 1;
        buckets.set(wk, cur);
      });
      workSessions.forEach((s) => {
        const wk = format(
          startOfWeek(parseISO(s.startedAt), { weekStartsOn: 1 }),
          'yyyy-MM-dd'
        );
        const cur = buckets.get(wk) || {
          label: `Wk ${wk.slice(5)}`,
          completed: 0,
          focusMinutes: 0,
        };
        cur.focusMinutes += Math.round(s.actualSeconds / 60);
        buckets.set(wk, cur);
      });
      return Array.from(buckets.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([, val]) => val);
    }

    // Monthly
    const buckets = new Map<
      string,
      { label: string; completed: number; focusMinutes: number }
    >();
    completed.forEach((t) => {
      const m = t.completedAt!.slice(0, 7);
      const cur = buckets.get(m) || {
        label: m,
        completed: 0,
        focusMinutes: 0,
      };
      cur.completed += 1;
      buckets.set(m, cur);
    });
    workSessions.forEach((s) => {
      const m = s.startedAt.slice(0, 7);
      const cur = buckets.get(m) || {
        label: m,
        completed: 0,
        focusMinutes: 0,
      };
      cur.focusMinutes += Math.round(s.actualSeconds / 60);
      buckets.set(m, cur);
    });
    return Array.from(buckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, val]) => val);
  }, [filteredTasks, filteredSessions, trendMode, range]);

  // Tasks completed per category
  const categoryChartData = useMemo(() => {
    const completed = filteredTasks.filter((t) => t.status === 'completed');
    return categories
      .map((c) => ({
        name: c.name,
        color: c.color,
        count: completed.filter((t) => t.categoryId === c.id).length,
      }))
      .filter((c) => c.count > 0);
  }, [filteredTasks, categories]);

  // Procrastination breakdown
  const procrastinationMetrics = useMemo(() => {
    const postponed = filteredTasks.filter((t) => t.postponementCount > 0);
    const repeatedly = filteredTasks.filter((t) => t.postponementCount >= 2);
    const reasonMap = new Map<string, number>();
    postponed.forEach((t) => {
      t.postponementHistory.forEach((entry) => {
        if (filterByDateRange(entry.date, range)) {
          reasonMap.set(entry.reason, (reasonMap.get(entry.reason) || 0) + 1);
        }
      });
    });
    const reasonsData = Array.from(reasonMap.entries()).map(
      ([reason, count]) => ({ reason, count })
    );
    return {
      postponedCount: postponed.length,
      repeatedCount: repeatedly.length,
      reasonsData,
    };
  }, [filteredTasks, range]);

  const hasAnyData = tasks.length > 0 || focusSessions.length > 0;

  return (
    <div className="space-y-6">
      {/* Header + Date Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-content-primary">
            Productivity & Execution Analytics
          </h2>
          <p className="text-xs text-content-secondary">
            Computed strictly from your locally recorded tasks, focus sessions, and postponement logs.
          </p>
        </div>

        <div className="flex items-center rounded-xl border border-border-subtle bg-surface-1 p-1 self-start sm:self-auto">
          {[
            { id: '7d', label: 'Last 7 days' },
            { id: '30d', label: 'Last 30 days' },
            { id: '90d', label: 'Last 90 days' },
            { id: 'all', label: 'All time' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id as DateRangeFilter)}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                range === opt.id
                  ? 'bg-accent-soft text-accent'
                  : 'text-content-secondary hover:text-content-primary'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {!hasAnyData ? (
        <EmptyState
          icon={BarChart3}
          title="Insufficient data for analytics"
          description="Create and complete tasks or run focus sessions to populate real productivity trends and reports."
        />
      ) : (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="pos-card p-4">
              <div className="text-xs text-content-secondary">Tasks Created</div>
              <div className="mt-1.5 text-2xl font-semibold text-content-primary">
                {taskMetrics.totalCreated}
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-secondary">Completed</div>
              <div className="mt-1.5 text-2xl font-semibold text-emerald-400">
                {taskMetrics.completedCount}
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-secondary">Completion Rate</div>
              <div className="mt-1.5 text-2xl font-semibold text-accent">
                {taskMetrics.completionPct}%
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-secondary">Avg Completion</div>
              <div className="mt-1.5 text-2xl font-semibold text-content-primary">
                {taskMetrics.avgCompletionMins > 0
                  ? formatDuration(taskMetrics.avgCompletionMins)
                  : '—'}
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-secondary">Total Focus</div>
              <div className="mt-1.5 text-2xl font-semibold text-sky-400">
                {focusMetrics.totalHours}h
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-secondary">Pomodoros Done</div>
              <div className="mt-1.5 text-2xl font-semibold text-amber-400">
                {focusMetrics.completedPomodoros}
              </div>
            </div>
          </div>

          {/* Secondary Insight Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="pos-card p-4">
              <div className="text-xs text-content-muted">Pending / Overdue</div>
              <div className="mt-1 text-sm font-semibold text-content-primary">
                {taskMetrics.pendingCount} pending •{' '}
                <span className="text-rose-400">
                  {taskMetrics.overdueCount} overdue
                </span>
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-muted">Most Productive Day</div>
              <div className="mt-1 text-sm font-semibold text-content-primary">
                {mostProductiveDay}
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-muted">
                Peak Focus Window
              </div>
              <div className="mt-1 text-sm font-semibold text-content-primary">
                {focusMetrics.mostProductivePeriod}
              </div>
            </div>
            <div className="pos-card p-4">
              <div className="text-xs text-content-muted">
                Daily / Weekly / Avg Focus
              </div>
              <div className="mt-1 text-sm font-semibold text-content-primary">
                {formatDuration(focusMetrics.dailyFocusMins)} /{' '}
                {formatDuration(focusMetrics.weeklyFocusMins)} /{' '}
                {formatDuration(focusMetrics.avgSessionMins)}
              </div>
            </div>
          </div>

          {/* Trend Chart + Category Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="pos-card p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-content-primary">
                    Completion & Focus Trend
                  </h3>
                  <p className="text-xs text-content-muted">
                    Tasks completed vs focus minutes logged
                  </p>
                </div>
                <div className="flex items-center rounded-lg border border-border-subtle bg-surface-2 p-0.5">
                  {(['daily', 'weekly', 'monthly'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTrendMode(m)}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-[11px] font-medium capitalize',
                        trendMode === m
                          ? 'bg-surface-1 text-accent'
                          : 'text-content-secondary'
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {trendData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-content-muted">
                  No completions or focus sessions in this date window.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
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
                      <Line
                        type="monotone"
                        dataKey="completed"
                        name="Completed Tasks"
                        stroke="#6366f1"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="focusMinutes"
                        name="Focus (min)"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Completed Tasks per Category */}
            <div className="pos-card p-5 lg:col-span-4">
              <h3 className="text-sm font-semibold text-content-primary">
                Completed by Category
              </h3>
              <p className="text-xs text-content-muted mb-3">
                Distribution across categories
              </p>

              {categoryChartData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-content-muted text-center">
                  Complete tasks to view category breakdown.
                </div>
              ) : (
                <div className="h-64 flex flex-col justify-between">
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryChartData}
                          dataKey="count"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={68}
                          paddingAngle={3}
                        >
                          {categoryChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#181c24',
                            borderColor: 'rgba(255,255,255,0.12)',
                            borderRadius: '10px',
                            fontSize: '12px',
                            color: '#f1f3f5',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {categoryChartData.map((c) => (
                      <span
                        key={c.name}
                        className="inline-flex items-center gap-1.5 text-[11px] text-content-secondary"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        {c.name} ({c.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Procrastination Analytics */}
          <div className="pos-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-content-primary">
                  Procrastination Analytics
                </h3>
                <p className="text-xs text-content-muted">
                  {procrastinationMetrics.postponedCount} postponed tasks •{' '}
                  {procrastinationMetrics.repeatedCount} repeatedly postponed (2+)
                </p>
              </div>
            </div>

            {procrastinationMetrics.reasonsData.length === 0 ? (
              <div className="py-8 text-center text-xs text-content-muted">
                No postponement reasons logged in the selected period.
              </div>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={procrastinationMetrics.reasonsData}
                    layout="vertical"
                    margin={{ left: 20 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148,163,184,0.12)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#9ca3af', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="reason"
                      tick={{ fill: '#9ca3af', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={150}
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
                      dataKey="count"
                      name="Occurrences"
                      fill="#f59e0b"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
