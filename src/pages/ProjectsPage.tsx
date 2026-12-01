import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Edit3,
  FolderKanban,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Project, ProjectStatus, Task, TaskPriority } from '@/types';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskDetailModal } from '@/components/common/TaskDetailModal';
import { PostponeModal } from '@/components/common/PostponeModal';
import { formatDisplayDate, PRIORITY_META, todayKey } from '@/utils/date';
import { cn } from '@/utils/helpers';

const PROJECT_COLORS = [
  '#6366f1',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#06b6d4',
];

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const settings = useAppStore((s) => s.settings);
  const createProject = useAppStore((s) => s.createProject);
  const updateProject = useAppStore((s) => s.updateProject);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const openQuickAdd = useAppStore((s) => s.openQuickAdd);
  const startFocusTimer = useAppStore((s) => s.startFocusTimer);
  const addToast = useAppStore((s) => s.addToast);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    searchParams.get('project')
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);

  // Project form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(todayKey());
  const [targetDate, setTargetDate] = useState(todayKey());
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const paramId = searchParams.get('project');
    if (paramId) setActiveProjectId(paramId);
  }, [searchParams]);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== 'archived'),
    [projects]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const getProjectMetrics = (projectId: string) => {
    const related = tasks.filter(
      (t) => !t.archived && t.projectId === projectId
    );
    const completed = related.filter((t) => t.status === 'completed');
    const pending = related.filter(
      (t) => t.status !== 'completed' && t.status !== 'cancelled'
    );
    const progress =
      related.length > 0
        ? Math.round((completed.length / related.length) * 100)
        : 0;
    const upcomingDeadlines = pending
      .filter((t) => Boolean(t.dueDate))
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
      .slice(0, 3);

    return {
      related,
      completedCount: completed.length,
      pendingCount: pending.length,
      totalCount: related.length,
      progress,
      upcomingDeadlines,
    };
  };

  const openCreateModal = () => {
    setEditingProject(null);
    setName('');
    setDescription('');
    setStartDate(todayKey());
    setTargetDate(todayKey());
    setStatus('active');
    setPriority('medium');
    setColor(PROJECT_COLORS[0]);
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setName(project.name);
    setDescription(project.description);
    setStartDate(project.startDate);
    setTargetDate(project.targetDate);
    setStatus(project.status);
    setPriority(project.priority);
    setColor(project.color);
    setNotes(project.notes);
    setError('');
    setModalOpen(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }

    if (editingProject) {
      updateProject(editingProject.id, {
        name: name.trim(),
        description,
        startDate,
        targetDate,
        status,
        priority,
        color,
        notes,
      });
      addToast({ type: 'success', title: 'Project updated' });
    } else {
      const created = createProject({
        name: name.trim(),
        description,
        startDate,
        targetDate,
        status,
        priority,
        color,
        notes,
      });
      setActiveProjectId(created.id);
      addToast({ type: 'success', title: 'Project created' });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-content-primary">
            Personal Projects
          </h2>
          <p className="text-xs text-content-secondary">
            Organize multi-step initiatives, track completion, and inspect upcoming deadlines.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="pos-btn-primary text-xs self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      {activeProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create a project to group related tasks, monitor deadlines, and track progress."
          actionLabel="Create Project"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Project Overview Grid/List */}
          <div className="lg:col-span-5 space-y-3">
            {activeProjects.map((project) => {
              const stats = getProjectMetrics(project.id);
              const isSelected = selectedProject?.id === project.id;
              return (
                <div
                  key={project.id}
                  onClick={() => setActiveProjectId(project.id)}
                  className={cn(
                    'pos-card p-4 cursor-pointer transition-all hover:border-border-strong',
                    isSelected && 'border-accent ring-1 ring-accent/30'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: project.color }}
                      />
                      <h3 className="truncate text-sm font-semibold text-content-primary">
                        {project.name}
                      </h3>
                    </div>
                    <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[10px] font-medium capitalize text-content-secondary shrink-0">
                      {project.status.replace('_', ' ')}
                    </span>
                  </div>

                  {project.description && (
                    <p className="mt-1.5 text-xs text-content-secondary line-clamp-2">
                      {project.description}
                    </p>
                  )}

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-content-muted mb-1">
                      <span>
                        {stats.completedCount}/{stats.totalCount} tasks
                      </span>
                      <span>{stats.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${stats.progress}%`,
                          backgroundColor: project.color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-content-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> Target{' '}
                      {formatDisplayDate(project.targetDate, settings.dateFormat)}
                    </span>
                    <span className={PRIORITY_META[project.priority].color}>
                      {PRIORITY_META[project.priority].label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Project Detail Pane */}
          <div className="lg:col-span-7">
            {!selectedProject ? (
              <div className="pos-card p-10 text-center text-xs text-content-muted">
                Select a project on the left to inspect tasks, progress, deadlines, and notes.
              </div>
            ) : (
              (() => {
                const stats = getProjectMetrics(selectedProject.id);
                return (
                  <div className="pos-card p-5 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: selectedProject.color }}
                          />
                          <h3 className="text-lg font-semibold text-content-primary">
                            {selectedProject.name}
                          </h3>
                        </div>
                        {selectedProject.description && (
                          <p className="mt-1 text-xs text-content-secondary">
                            {selectedProject.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            openQuickAdd({ projectId: selectedProject.id })
                          }
                          className="pos-btn-primary py-1.5 px-3 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Task
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(selectedProject)}
                          className="pos-btn-secondary py-1.5 px-2.5 text-xs"
                          title="Edit project"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(selectedProject)}
                          className="pos-btn-ghost py-1.5 px-2.5 text-xs text-rose-400 hover:text-rose-300"
                          title="Delete project"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-xl border border-border-subtle bg-surface-2/50 p-3">
                        <div className="text-[11px] text-content-muted">Total Tasks</div>
                        <div className="mt-1 text-lg font-semibold text-content-primary">
                          {stats.totalCount}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border-subtle bg-surface-2/50 p-3">
                        <div className="text-[11px] text-content-muted">Completed</div>
                        <div className="mt-1 text-lg font-semibold text-emerald-400">
                          {stats.completedCount}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border-subtle bg-surface-2/50 p-3">
                        <div className="text-[11px] text-content-muted">Pending</div>
                        <div className="mt-1 text-lg font-semibold text-content-primary">
                          {stats.pendingCount}
                        </div>
                      </div>
                      <div className="rounded-xl border border-border-subtle bg-surface-2/50 p-3">
                        <div className="text-[11px] text-content-muted">Progress</div>
                        <div className="mt-1 text-lg font-semibold text-accent">
                          {stats.progress}%
                        </div>
                      </div>
                    </div>

                    {/* Upcoming Deadlines */}
                    {stats.upcomingDeadlines.length > 0 && (
                      <div className="rounded-xl border border-border-subtle bg-surface-2/40 p-3.5">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2">
                          Upcoming Deadlines
                        </h4>
                        <div className="space-y-1.5">
                          {stats.upcomingDeadlines.map((t) => (
                            <div
                              key={t.id}
                              onClick={() => setSelectedTask(t)}
                              className="flex items-center justify-between text-xs cursor-pointer hover:text-accent"
                            >
                              <span className="truncate">{t.title}</span>
                              <span className="text-content-muted shrink-0 ml-2">
                                {formatDisplayDate(t.dueDate, settings.dateFormat)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Project Notes */}
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-content-secondary">
                        Project Notes
                      </label>
                      <textarea
                        rows={3}
                        value={selectedProject.notes}
                        onChange={(e) =>
                          updateProject(selectedProject.id, {
                            notes: e.target.value,
                          })
                        }
                        placeholder="Architecture decisions, scope notes, or milestones..."
                        className="pos-input resize-y"
                      />
                    </div>

                    {/* Related Tasks */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-content-secondary">
                        Project Tasks ({stats.related.length})
                      </h4>
                      {stats.related.length === 0 ? (
                        <p className="text-xs text-content-muted py-3">
                          No tasks associated with this project yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {stats.related.map((task) => (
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
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? 'Edit Project' : 'Create Project'}
        size="md"
      >
        <form onSubmit={handleSaveProject} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Project Name
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Q4 Platform Release"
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
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Target Completion
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="pos-input"
              >
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="pos-input"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-content-secondary">
              Project Colour
            </label>
            <div className="flex items-center gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    'h-7 w-7 rounded-full border-2 transition-transform',
                    color === c
                      ? 'border-white scale-110'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  )}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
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
              {editingProject ? 'Save Project' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            deleteProject(confirmDelete.id, false);
            if (activeProjectId === confirmDelete.id) setActiveProjectId(null);
            addToast({ type: 'info', title: 'Project deleted' });
          }
        }}
        title="Delete Project"
        description={`Delete "${confirmDelete?.name}"? Tasks linked to this project will be kept as standalone tasks.`}
        confirmLabel="Delete Project"
      />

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
