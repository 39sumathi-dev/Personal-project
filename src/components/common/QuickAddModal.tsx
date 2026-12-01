import React, { useEffect, useState } from 'react';
import { Calendar, Clock, FolderKanban, Sparkles, Tag } from 'lucide-react';
import { Modal } from './Modal';
import { useAppStore } from '@/store/useAppStore';
import { TaskPriority } from '@/types';
import { todayKey } from '@/utils/date';

export const QuickAddModal: React.FC = () => {
  const open = useAppStore((s) => s.quickAddOpen);
  const defaults = useAppStore((s) => s.quickAddDefaults);
  const setQuickAddOpen = useAppStore((s) => s.setQuickAddOpen);
  const categories = useAppStore((s) => s.categories);
  const projects = useAppStore((s) => s.projects);
  const createTask = useAppStore((s) => s.createTask);
  const addToast = useAppStore((s) => s.addToast);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [categoryId, setCategoryId] = useState('cat-personal');
  const [projectId, setProjectId] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('30');
  const [addToMyDay, setAddToMyDay] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTitle(defaults.title || '');
      setDescription('');
      setPriority('medium');
      setDueDate(defaults.dueDate || '');
      setDueTime('');
      setCategoryId(defaults.categoryId || categories[0]?.id || 'cat-personal');
      setProjectId(defaults.projectId || '');
      setEstimatedDuration('30');
      setAddToMyDay(Boolean(defaults.inMyDay));
      setError('');
    }
  }, [open, defaults, categories]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }

    const duration = Math.max(5, Number(estimatedDuration) || 30);
    createTask({
      title: title.trim(),
      description: description.trim(),
      priority,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      categoryId,
      projectId: projectId || undefined,
      estimatedDuration: duration,
      inMyDay: addToMyDay ? todayKey() : undefined,
    });

    addToast({
      type: 'success',
      title: 'Task created',
      description: title.trim(),
    });
    setQuickAddOpen(false);
  };

  return (
    <Modal
      open={open}
      onClose={() => setQuickAddOpen(false)}
      title="Quick Add Task"
      subtitle="Press Enter to create immediately, or add optional metadata."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="What needs to be executed?"
            className="pos-input text-base font-medium py-2.5"
          />
          {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
        </div>

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional description or context..."
          rows={2}
          className="pos-input resize-none"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
              <Sparkles className="h-3.5 w-3.5" /> Priority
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
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
              <Tag className="h-3.5 w-3.5" /> Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="pos-input"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
              <Calendar className="h-3.5 w-3.5" /> Due Date
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="pos-input"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
              <Clock className="h-3.5 w-3.5" /> Due Time & Est. (min)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="pos-input"
              />
              <input
                type="number"
                min={5}
                step={5}
                value={estimatedDuration}
                onChange={(e) => setEstimatedDuration(e.target.value)}
                className="pos-input"
                title="Estimated duration in minutes"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
              <FolderKanban className="h-3.5 w-3.5" /> Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="pos-input"
            >
              <option value="">No project</option>
              {projects
                .filter((p) => p.status !== 'archived')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>

          <label className="flex items-center gap-2 pt-4 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={addToMyDay}
              onChange={(e) => setAddToMyDay(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong bg-surface-2 text-accent focus:ring-accent"
            />
            <span className="text-xs font-medium text-content-primary">
              Add to My Day
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <button
            type="button"
            onClick={() => setQuickAddOpen(false)}
            className="pos-btn-secondary"
          >
            Cancel
          </button>
          <button type="submit" className="pos-btn-primary">
            Create Task
          </button>
        </div>
      </form>
    </Modal>
  );
};
