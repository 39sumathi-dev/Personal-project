import React, { useEffect, useState } from 'react';
import {
  Archive,
  Calendar,
  CheckSquare,
  Copy,
  Paperclip,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { useAppStore } from '@/store/useAppStore';
import {
  ChecklistItem,
  RecurrenceType,
  Subtask,
  Task,
  TaskAttachment,
  TaskPriority,
  TaskStatus,
} from '@/types';
import { formatFileSize, generateId } from '@/utils/helpers';
import { formatDisplayDate } from '@/utils/date';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onRequestPostpone?: (task: Task) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  onClose,
  onRequestPostpone,
}) => {
  const navigate = useNavigate();
  const categories = useAppStore((s) => s.categories);
  const projects = useAppStore((s) => s.projects);
  const settings = useAppStore((s) => s.settings);
  const updateTask = useAppStore((s) => s.updateTask);
  const deleteTask = useAppStore((s) => s.deleteTask);
  const duplicateTask = useAppStore((s) => s.duplicateTask);
  const archiveTask = useAppStore((s) => s.archiveTask);
  const unarchiveTask = useAppStore((s) => s.unarchiveTask);
  const addCategory = useAppStore((s) => s.addCategory);
  const startFocusTimer = useAppStore((s) => s.startFocusTimer);
  const addToast = useAppStore((s) => s.addToast);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('not_started');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [categoryId, setCategoryId] = useState('cat-personal');
  const [projectId, setProjectId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState(30);
  const [actualDuration, setActualDuration] = useState(0);
  const [notes, setNotes] = useState('');
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('none');
  const [recurrenceInterval, setRecurrenceInterval] = useState(2);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newChecklistText, setNewChecklistText] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setPriority(task.priority);
    setStatus(task.status);
    setStartDate(task.startDate || '');
    setDueDate(task.dueDate || '');
    setDueTime(task.dueTime || '');
    setCategoryId(task.categoryId);
    setProjectId(task.projectId || '');
    setTagsInput(task.tags.join(', '));
    setEstimatedDuration(task.estimatedDuration);
    setActualDuration(task.actualDuration);
    setNotes(task.notes);
    setRecurrenceType(task.recurrence.type);
    setRecurrenceInterval(task.recurrence.interval || 2);
    setRecurrenceEndDate(task.recurrence.endDate || '');
    setSubtasks(task.subtasks);
    setChecklist(task.checklist);
    setAttachments(task.attachments);
    setError('');
    setShowNewCat(false);
  }, [task]);

  if (!task) return null;

  const handleSave = () => {
    if (!title.trim()) {
      setError('Task title cannot be empty.');
      return;
    }
    const tags = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    updateTask(task.id, {
      title: title.trim(),
      description,
      priority,
      status,
      startDate: startDate || undefined,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      categoryId,
      projectId: projectId || undefined,
      tags,
      estimatedDuration: Math.max(1, Number(estimatedDuration) || 30),
      actualDuration: Math.max(0, Number(actualDuration) || 0),
      notes,
      recurrence: {
        type: recurrenceType,
        interval: recurrenceType === 'custom' ? Math.max(1, recurrenceInterval) : undefined,
        endDate: recurrenceEndDate || undefined,
      },
      subtasks,
      checklist,
      attachments,
    });
    addToast({ type: 'success', title: 'Task updated' });
    onClose();
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: generateId('st'), title: newSubtaskTitle.trim(), completed: false },
    ]);
    setNewSubtaskTitle('');
  };

  const handleAddChecklist = () => {
    if (!newChecklistText.trim()) return;
    setChecklist((prev) => [
      ...prev,
      { id: generateId('cl'), text: newChecklistText.trim(), checked: false },
    ]);
    setNewChecklistText('');
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const mapped: TaskAttachment[] = Array.from(files).map((f) => ({
      id: generateId('att'),
      name: f.name,
      size: f.size,
      type: f.type || 'file',
      lastModified: f.lastModified,
    }));
    setAttachments((prev) => [...prev, ...mapped]);
    e.target.value = '';
  };

  const handleAddCustomCategory = () => {
    if (!newCatName.trim()) return;
    const cat = addCategory(newCatName.trim(), '#6366f1');
    setCategoryId(cat.id);
    setNewCatName('');
    setShowNewCat(false);
    addToast({ type: 'success', title: `Category "${cat.name}" created` });
  };

  return (
    <>
      <Modal
        open={Boolean(task)}
        onClose={onClose}
        title="Task Details"
        subtitle={`Created ${formatDisplayDate(task.createdAt.slice(0, 10), settings.dateFormat)}`}
        size="xl"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  startFocusTimer('pomodoro', { taskId: task.id });
                  onClose();
                  navigate('/focus');
                }}
                className="pos-btn-secondary text-xs"
              >
                <Play className="h-3.5 w-3.5 text-accent" /> Focus Now
              </button>
              {onRequestPostpone && task.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestPostpone(task);
                  }}
                  className="pos-btn-secondary text-xs"
                >
                  <Calendar className="h-3.5 w-3.5" /> Reschedule
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  duplicateTask(task.id);
                  addToast({ type: 'success', title: 'Task duplicated' });
                  onClose();
                }}
                className="pos-btn-ghost text-xs"
                title="Duplicate task"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </button>
              {task.archived ? (
                <button
                  type="button"
                  onClick={() => {
                    unarchiveTask(task.id);
                    addToast({ type: 'info', title: 'Task restored from archive' });
                    onClose();
                  }}
                  className="pos-btn-ghost text-xs"
                >
                  <Archive className="h-3.5 w-3.5" /> Restore
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    archiveTask(task.id);
                    addToast({ type: 'info', title: 'Task archived' });
                    onClose();
                  }}
                  className="pos-btn-ghost text-xs"
                >
                  <Archive className="h-3.5 w-3.5" /> Archive
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="pos-btn-ghost text-xs text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="pos-btn-secondary">
                Cancel
              </button>
              <button type="button" onClick={handleSave} className="pos-btn-primary">
                Save Changes
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              className="pos-input text-base font-medium"
            />
            {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed context, acceptance criteria, or links..."
              className="pos-input resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="pos-input"
              >
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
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
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-content-secondary">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewCat((v) => !v)}
                  className="text-[11px] text-accent hover:underline"
                >
                  {showNewCat ? 'Cancel' : '+ Custom'}
                </button>
              </div>
              {showNewCat ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Category name"
                    className="pos-input py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomCategory}
                    className="pos-btn-primary py-1.5 px-2.5 text-xs"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="pos-input"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Due Time
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="pos-input"
              >
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Est. Duration (min)
              </label>
              <input
                type="number"
                min={1}
                value={estimatedDuration}
                onChange={(e) => setEstimatedDuration(Number(e.target.value))}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Actual Duration (min)
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={actualDuration}
                onChange={(e) => setActualDuration(Number(e.target.value))}
                className="pos-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="deep-work, client, q4"
                className="pos-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-content-secondary">
                Recurrence
              </label>
              <select
                value={recurrenceType}
                onChange={(e) => setRecurrenceType(e.target.value as RecurrenceType)}
                className="pos-input"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom interval (days)</option>
              </select>
            </div>
            {recurrenceType === 'custom' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-content-secondary">
                  Every N Days
                </label>
                <input
                  type="number"
                  min={1}
                  value={recurrenceInterval}
                  onChange={(e) => setRecurrenceInterval(Number(e.target.value))}
                  className="pos-input"
                />
              </div>
            )}
            {recurrenceType !== 'none' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-content-secondary">
                  Recurrence End Date
                </label>
                <input
                  type="date"
                  value={recurrenceEndDate}
                  onChange={(e) => setRecurrenceEndDate(e.target.value)}
                  className="pos-input"
                />
              </div>
            )}
          </div>

          {/* Subtasks & Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border-subtle bg-surface-2/40 p-3.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2.5">
                Subtasks ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
              </h4>
              <div className="space-y-1.5 mb-2.5">
                {subtasks.map((st) => (
                  <div key={st.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={st.completed}
                      onChange={() =>
                        setSubtasks((prev) =>
                          prev.map((item) =>
                            item.id === st.id
                              ? { ...item, completed: !item.completed }
                              : item
                          )
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-border-strong text-accent"
                    />
                    <span
                      className={
                        st.completed
                          ? 'flex-1 text-content-muted line-through text-xs'
                          : 'flex-1 text-content-primary text-xs'
                      }
                    >
                      {st.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSubtasks((prev) => prev.filter((item) => item.id !== st.id))
                      }
                      className="text-content-muted hover:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="Add subtask..."
                  className="pos-input py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  className="pos-btn-secondary py-1.5 px-2.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-2/40 p-3.5">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2.5">
                <CheckSquare className="h-3.5 w-3.5" /> Checklist (
                {checklist.filter((c) => c.checked).length}/{checklist.length})
              </h4>
              <div className="space-y-1.5 mb-2.5">
                {checklist.map((cl) => (
                  <div key={cl.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={cl.checked}
                      onChange={() =>
                        setChecklist((prev) =>
                          prev.map((item) =>
                            item.id === cl.id
                              ? { ...item, checked: !item.checked }
                              : item
                          )
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-border-strong text-accent"
                    />
                    <span
                      className={
                        cl.checked
                          ? 'flex-1 text-content-muted line-through text-xs'
                          : 'flex-1 text-content-primary text-xs'
                      }
                    >
                      {cl.text}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setChecklist((prev) => prev.filter((item) => item.id !== cl.id))
                      }
                      className="text-content-muted hover:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newChecklistText}
                  onChange={(e) => setNewChecklistText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddChecklist();
                    }
                  }}
                  placeholder="Add checklist item..."
                  className="pos-input py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddChecklist}
                  className="pos-btn-secondary py-1.5 px-2.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Working notes or execution log..."
              className="pos-input resize-y"
            />
          </div>

          {/* Local File Attachment References */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-medium text-content-secondary">
                <Paperclip className="h-3.5 w-3.5" /> Local File References
              </label>
              <label className="cursor-pointer text-xs font-medium text-accent hover:underline">
                + Attach File Reference
                <input
                  type="file"
                  multiple
                  onChange={handleFileAttach}
                  className="hidden"
                />
              </label>
            </div>
            {attachments.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-2 px-2.5 py-1.5 text-xs"
                  >
                    <Paperclip className="h-3 w-3 text-content-muted" />
                    <span className="text-content-primary font-medium">{att.name}</span>
                    <span className="text-content-muted">
                      ({formatFileSize(att.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      className="text-content-muted hover:text-rose-400"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-content-muted">
                No file references attached (stores filename & metadata locally).
              </p>
            )}
          </div>

          {/* Postponement History */}
          {task.postponementHistory.length > 0 && (
            <div className="rounded-xl border border-border-subtle bg-surface-2/40 p-3.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-content-secondary mb-2">
                Reschedule History ({task.postponementCount})
              </h4>
              <div className="space-y-1.5">
                {task.postponementHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-border-subtle/50 pb-1.5 last:border-0 last:pb-0"
                  >
                    <span className="text-content-primary font-medium">
                      {entry.reason}
                    </span>
                    <span className="text-content-secondary">
                      {entry.previousDueDate || 'Unscheduled'} → {entry.newDueDate}
                    </span>
                    {entry.note && (
                      <p className="w-full text-content-muted">{entry.note}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          deleteTask(task.id);
          addToast({ type: 'info', title: 'Task deleted' });
          onClose();
        }}
        title="Delete Task"
        description={`Are you sure you want to permanently delete "${task.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
      />
    </>
  );
};
