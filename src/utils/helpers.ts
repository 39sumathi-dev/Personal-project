import { PersistedAppData, Task } from '@/types';

export function generateId(prefix: string = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function exportJsonBackup(data: PersistedAppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `personal-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksCsv(
  tasks: Task[],
  categoryNames: Map<string, string>,
  projectNames: Map<string, string>
): void {
  const headers = [
    'ID',
    'Title',
    'Description',
    'Priority',
    'Status',
    'Category',
    'Project',
    'Due Date',
    'Due Time',
    'Estimated (min)',
    'Actual (min)',
    'Tags',
    'Postponements',
    'Archived',
    'Created At',
    'Completed At',
  ];

  const rows = tasks.map((t) => [
    t.id,
    t.title,
    t.description,
    t.priority,
    t.status,
    categoryNames.get(t.categoryId) || t.categoryId,
    t.projectId ? projectNames.get(t.projectId) || t.projectId : '',
    t.dueDate || '',
    t.dueTime || '',
    t.estimatedDuration,
    t.actualDuration,
    t.tags.join('; '),
    t.postponementCount,
    t.archived,
    t.createdAt,
    t.completedAt || '',
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `personal-os-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
