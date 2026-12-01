import React, { useRef, useState } from 'react';
import {
  Bell,
  Database,
  Download,
  FileSpreadsheet,
  HardDrive,
  Palette,
  Plus,
  Sliders,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { AccentColor, AppSettings, DensityMode, ThemeMode } from '@/types';
import { getStorageStats } from '@/services/persistence';
import { exportJsonBackup, exportTasksCsv } from '@/utils/helpers';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { cn } from '@/utils/helpers';

const ACCENT_OPTIONS: Array<{ id: AccentColor; label: string; hex: string }> = [
  { id: 'indigo', label: 'Indigo', hex: '#6366f1' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e' },
  { id: 'violet', label: 'Violet', hex: '#8b5cf6' },
];

export const SettingsPage: React.FC = () => {
  const settings = useAppStore((s) => s.settings);
  const tasks = useAppStore((s) => s.tasks);
  const categories = useAppStore((s) => s.categories);
  const projects = useAppStore((s) => s.projects);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const addCategory = useAppStore((s) => s.addCategory);
  const deleteCategory = useAppStore((s) => s.deleteCategory);
  const exportAllData = useAppStore((s) => s.exportAllData);
  const importBackupJson = useAppStore((s) => s.importBackupJson);
  const clearAllData = useAppStore((s) => s.clearAllData);
  const loadSampleDataset = useAppStore((s) => s.loadSampleDataset);
  const removeSampleDataset = useAppStore((s) => s.removeSampleDataset);
  const addToast = useAppStore((s) => s.addToast);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#6366f1');

  const storageStats = getStorageStats();
  const hasSampleData =
    tasks.some((t) => t.id.startsWith('sample-')) ||
    projects.some((p) => p.id.startsWith('sample-'));

  const browserPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported';

  const handleToggleBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      addToast({
        type: 'warning',
        title: 'Browser notifications are not supported in this browser.',
      });
      return;
    }

    if (settings.browserNotificationsEnabled) {
      updateSettings({ browserNotificationsEnabled: false });
      addToast({ type: 'info', title: 'Browser notifications disabled' });
      return;
    }

    const permission = await window.Notification.requestPermission();
    if (permission === 'granted') {
      updateSettings({ browserNotificationsEnabled: true });
      addToast({
        type: 'success',
        title: 'Browser notifications enabled',
        description: 'Active while Personal OS is open in your browser.',
      });
    } else {
      updateSettings({ browserNotificationsEnabled: false });
      addToast({
        type: 'warning',
        title: 'Notification permission not granted',
        description: 'In-app reminders remain active.',
      });
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = importBackupJson(content);
      if (!result.ok) {
        setImportError(result.error || 'Invalid backup file.');
        addToast({
          type: 'error',
          title: 'Import rejected',
          description: result.error || 'Backup file failed validation.',
        });
      } else {
        setImportError(null);
        addToast({
          type: 'success',
          title: 'Backup restored',
          description: 'All data validated and imported successfully.',
        });
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const projMap = new Map(projects.map((p) => [p.id, p.name]));
    exportTasksCsv(tasks, catMap, projMap);
    addToast({ type: 'success', title: 'CSV exported' });
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    addCategory(newCatName.trim(), newCatColor);
    setNewCatName('');
    addToast({ type: 'success', title: 'Category added' });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-base font-semibold text-content-primary">
          System Settings
        </h2>
        <p className="text-xs text-content-secondary">
          Configure appearance, focus intervals, local notifications, and offline data backups.
        </p>
      </div>

      {/* Appearance */}
      <section className="pos-card p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
          <Palette className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-content-primary">
            Appearance
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-content-secondary">
              Theme
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-border-subtle bg-surface-2 p-1">
              {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSettings({ theme: mode })}
                  className={cn(
                    'rounded-md py-1.5 text-xs font-medium capitalize transition-colors',
                    settings.theme === mode
                      ? 'bg-surface-1 text-accent shadow-sm'
                      : 'text-content-secondary hover:text-content-primary'
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-content-secondary">
              Interface Density
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border-subtle bg-surface-2 p-1">
              {(['comfortable', 'compact'] as DensityMode[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateSettings({ density: d })}
                  className={cn(
                    'rounded-md py-1.5 text-xs font-medium capitalize transition-colors',
                    settings.density === d
                      ? 'bg-surface-1 text-accent shadow-sm'
                      : 'text-content-secondary hover:text-content-primary'
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-content-secondary">
              Accent Colour
            </label>
            <div className="flex items-center gap-2 pt-1">
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => updateSettings({ accentColor: opt.id })}
                  className={cn(
                    'h-7 w-7 rounded-full border-2 transition-transform',
                    settings.accentColor === opt.id
                      ? 'border-content-primary scale-110'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  )}
                  style={{ backgroundColor: opt.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Productivity Settings */}
      <section className="pos-card p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
          <Sliders className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-content-primary">
            Productivity & Focus Defaults
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Pomodoro Duration (min)
            </label>
            <input
              type="number"
              min={5}
              max={120}
              value={settings.pomodoroMinutes}
              onChange={(e) =>
                updateSettings({
                  pomodoroMinutes: Math.max(5, Number(e.target.value) || 25),
                })
              }
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Short Break (min)
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={settings.shortBreakMinutes}
              onChange={(e) =>
                updateSettings({
                  shortBreakMinutes: Math.max(1, Number(e.target.value) || 5),
                })
              }
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Long Break (min)
            </label>
            <input
              type="number"
              min={5}
              max={60}
              value={settings.longBreakMinutes}
              onChange={(e) =>
                updateSettings({
                  longBreakMinutes: Math.max(5, Number(e.target.value) || 15),
                })
              }
              className="pos-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Daily Big Limit
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={settings.big3Limit}
              onChange={(e) =>
                updateSettings({
                  big3Limit: Math.min(5, Math.max(1, Number(e.target.value) || 3)),
                })
              }
              className="pos-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Week Start Day
            </label>
            <select
              value={settings.weekStartDay}
              onChange={(e) =>
                updateSettings({ weekStartDay: Number(e.target.value) as 0 | 1 })
              }
              className="pos-input"
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Working Hours
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={settings.workingHoursStart}
                onChange={(e) =>
                  updateSettings({ workingHoursStart: e.target.value })
                }
                className="pos-input"
              />
              <input
                type="time"
                value={settings.workingHoursEnd}
                onChange={(e) =>
                  updateSettings({ workingHoursEnd: e.target.value })
                }
                className="pos-input"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Personal Preferences */}
      <section className="pos-card p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
          <User className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-content-primary">
            Personal Preferences
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Application Name
            </label>
            <input
              type="text"
              value={settings.appName}
              onChange={(e) => updateSettings({ appName: e.target.value })}
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Display Name
            </label>
            <input
              type="text"
              value={settings.displayName}
              onChange={(e) => updateSettings({ displayName: e.target.value })}
              className="pos-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Default Landing Screen
            </label>
            <select
              value={settings.defaultRoute}
              onChange={(e) => updateSettings({ defaultRoute: e.target.value })}
              className="pos-input"
            >
              <option value="/">Dashboard</option>
              <option value="/my-day">My Day</option>
              <option value="/tasks">My Tasks</option>
              <option value="/focus">Focus Mode</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Date Format
            </label>
            <select
              value={settings.dateFormat}
              onChange={(e) =>
                updateSettings({
                  dateFormat: e.target.value as AppSettings['dateFormat'],
                })
              }
              className="pos-input"
            >
              <option value="MMM d, yyyy">Dec 1, 2026</option>
              <option value="dd/MM/yyyy">01/12/2026</option>
              <option value="MM/dd/yyyy">12/01/2026</option>
              <option value="yyyy-MM-dd">2026-12-01</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Time Format
            </label>
            <select
              value={settings.timeFormat}
              onChange={(e) =>
                updateSettings({
                  timeFormat: e.target.value as AppSettings['timeFormat'],
                })
              }
              className="pos-input"
            >
              <option value="24h">24-hour (14:30)</option>
              <option value="12h">12-hour (2:30 PM)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Local Reminders & Browser Notifications */}
      <section className="pos-card p-5 space-y-3">
        <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
          <Bell className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold text-content-primary">
            Local Reminders & Browser Notifications
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-content-primary">
              Browser Desktop Alerts (Status: {browserPermission})
            </div>
            <p className="mt-0.5 text-xs text-content-secondary">
              Because Personal OS runs 100% locally in your browser without a backend server, browser notifications require explicit permission and fire only while the application tab is open.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleBrowserNotifications}
            className={
              settings.browserNotificationsEnabled
                ? 'pos-btn-primary shrink-0 text-xs'
                : 'pos-btn-secondary shrink-0 text-xs'
            }
          >
            {settings.browserNotificationsEnabled
              ? 'Enabled (Click to Disable)'
              : 'Enable Browser Alerts'}
          </button>
        </div>
      </section>

      {/* Custom Categories */}
      <section className="pos-card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-content-primary">
          Task Categories ({categories.length})
        </h3>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-2 px-3 py-1.5 text-xs"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: cat.color }}
              />
              <span className="text-content-primary font-medium">{cat.name}</span>
              {!cat.isDefault && (
                <button
                  type="button"
                  onClick={() => deleteCategory(cat.id)}
                  className="text-content-muted hover:text-rose-400"
                  aria-label={`Delete category ${cat.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
        <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New custom category name..."
            className="pos-input max-w-xs text-xs"
          />
          <input
            type="color"
            value={newCatColor}
            onChange={(e) => setNewCatColor(e.target.value)}
            className="h-9 w-11 rounded-lg border border-border-subtle bg-surface-2 p-1 cursor-pointer"
            title="Category color"
          />
          <button type="submit" className="pos-btn-secondary text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Category
          </button>
        </form>
      </section>

      {/* Data Management */}
      <section className="pos-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-semibold text-content-primary">
              Data Management & Local Storage
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-content-muted">
            <HardDrive className="h-3.5 w-3.5" />
            {storageStats.usedKB} KB used (~{storageStats.estimatedQuotaMB} MB browser limit)
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              exportJsonBackup(exportAllData());
              addToast({ type: 'success', title: 'JSON backup downloaded' });
            }}
            className="pos-btn-primary text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export All Data (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="pos-btn-secondary text-xs"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="pos-btn-secondary text-xs"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Download Tasks (CSV)
          </button>

          {hasSampleData ? (
            <button
              type="button"
              onClick={() => {
                removeSampleDataset();
                addToast({ type: 'info', title: 'Sample data removed' });
              }}
              className="pos-btn-secondary text-xs"
            >
              Remove Sample Data
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                loadSampleDataset();
                addToast({ type: 'success', title: 'Sample data loaded' });
              }}
              className="pos-btn-secondary text-xs"
            >
              Load Sample Data
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/20 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear All Data
          </button>
        </div>

        {importError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            Import validation failed: {importError}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearAllData();
          addToast({
            type: 'info',
            title: 'Workspace cleared',
            description: 'All local Personal OS data has been reset.',
          });
        }}
        title="Clear All Application Data"
        description="This permanently erases all tasks, projects, habits, focus sessions, daily reviews, journal entries, and custom settings from local storage. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear Everything"
      />
    </div>
  );
};
