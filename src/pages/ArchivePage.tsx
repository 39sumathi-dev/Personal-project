import React, { useMemo, useState } from 'react';
import { Archive, RotateCcw, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { formatDisplayDate } from '@/utils/date';
import { Task } from '@/types';

export const ArchivePage: React.FC = () => {
  const tasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const settings = useAppStore((s) => s.settings);
  const unarchiveTask = useAppStore((s) => s.unarchiveTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const updateProject = useAppStore((s) => s.updateProject);
  const addToast = useAppStore((s) => s.addToast);

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const archivedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.archived)
        .sort((a, b) =>
          (b.archivedAt || b.updatedAt).localeCompare(a.archivedAt || a.updatedAt)
        ),
    [tasks]
  );

  const archivedProjects = useMemo(
    () => projects.filter((p) => p.status === 'archived'),
    [projects]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-content-primary">
          Archive Vault
        </h2>
        <p className="text-xs text-content-secondary">
          Restore previously archived tasks or projects, or remove them permanently.
        </p>
      </div>

      {archivedTasks.length === 0 && archivedProjects.length === 0 ? (
        <EmptyState
          icon={Archive}
          title="Archive is empty"
          description="Tasks and projects you archive will appear here safely out of your active workspace."
        />
      ) : (
        <div className="space-y-6">
          {archivedTasks.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
                Archived Tasks ({archivedTasks.length})
              </h3>
              <div className="space-y-2">
                {archivedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="pos-card px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-content-primary truncate">
                        {task.title}
                      </div>
                      <div className="text-xs text-content-muted mt-0.5">
                        Archived{' '}
                        {formatDisplayDate(
                          (task.archivedAt || task.updatedAt).slice(0, 10),
                          settings.dateFormat
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          unarchiveTask(task.id);
                          addToast({
                            type: 'success',
                            title: 'Task restored',
                          });
                        }}
                        className="pos-btn-secondary py-1.5 px-3 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(task)}
                        className="pos-btn-ghost py-1.5 px-2.5 text-xs text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {archivedProjects.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
                Archived Projects ({archivedProjects.length})
              </h3>
              <div className="space-y-2">
                {archivedProjects.map((project) => (
                  <div
                    key={project.id}
                    className="pos-card px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-content-primary">
                        {project.name}
                      </div>
                      <div className="text-xs text-content-muted">
                        Target: {formatDisplayDate(project.targetDate, settings.dateFormat)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateProject(project.id, { status: 'active' });
                        addToast({ type: 'success', title: 'Project restored' });
                      }}
                      className="pos-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteTask(deleteTarget.id);
            addToast({ type: 'info', title: 'Task permanently deleted' });
          }
        }}
        title="Delete Permanently"
        description={`Permanently delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete Forever"
      />
    </div>
  );
};
