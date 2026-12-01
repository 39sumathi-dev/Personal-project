import React, { Suspense, lazy, useEffect, useRef } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { DashboardPage } from '@/pages/DashboardPage';
import { TasksPage } from '@/pages/TasksPage';
import { MyDayPage } from '@/pages/MyDayPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ArchivePage } from '@/pages/ArchivePage';
import { useAppStore } from '@/store/useAppStore';

// Lazy-load heavier modules (Recharts, Calendar grids, Focus, Journal, Settings)
const CalendarPage = lazy(() =>
  import('@/pages/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const FocusModePage = lazy(() =>
  import('@/pages/FocusModePage').then((m) => ({ default: m.FocusModePage }))
);
const ProcrastinationPage = lazy(() =>
  import('@/pages/ProcrastinationPage').then((m) => ({
    default: m.ProcrastinationPage,
  }))
);
const HabitsPage = lazy(() =>
  import('@/pages/HabitsPage').then((m) => ({ default: m.HabitsPage }))
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const JournalPage = lazy(() =>
  import('@/pages/JournalPage').then((m) => ({ default: m.JournalPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const PageLoader: React.FC = () => (
  <div className="flex h-64 items-center justify-center">
    <div className="flex items-center gap-2.5 text-xs text-content-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      Loading module...
    </div>
  </div>
);

const InitialRouteHandler: React.FC = () => {
  const defaultRoute = useAppStore((s) => s.settings.defaultRoute);
  const location = useLocation();
  const navigate = useNavigate();
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    if (location.pathname === '/' && defaultRoute && defaultRoute !== '/') {
      navigate(defaultRoute, { replace: true });
    }
  }, [defaultRoute, location.pathname, navigate]);

  return null;
};

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <InitialRouteHandler />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/my-day" element={<MyDayPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/focus" element={<FocusModePage />} />
              <Route path="/procrastination" element={<ProcrastinationPage />} />
              <Route path="/habits" element={<HabitsPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/journal" element={<JournalPage />} />
              <Route path="/archive" element={<ArchivePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
