import React, { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Modal } from './Modal';
import { PostponementReason, Task } from '@/types';
import { addDays, format } from 'date-fns';
import { useAppStore } from '@/store/useAppStore';

const REASONS: PostponementReason[] = [
  'Not enough time',
  'Too difficult',
  "Don't know where to start",
  'Waiting for someone',
  'Distracted',
  'Not interested',
  'Other',
];

interface PostponeModalProps {
  task: Task | null;
  onClose: () => void;
}

export const PostponeModal: React.FC<PostponeModalProps> = ({ task, onClose }) => {
  const postponeTask = useAppStore((s) => s.postponeTask);
  const addToast = useAppStore((s) => s.addToast);

  const [newDate, setNewDate] = useState('');
  const [reason, setReason] = useState<PostponementReason>('Not enough time');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (task) {
      setNewDate(format(addDays(new Date(), 1), 'yyyy-MM-dd'));
      setReason('Not enough time');
      setNote('');
      setError('');
    }
  }, [task]);

  if (!task) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate) {
      setError('Select a new due date.');
      return;
    }
    postponeTask(task.id, newDate, reason, note.trim() || undefined);
    addToast({
      type: 'info',
      title: 'Task rescheduled',
      description: `Moved "${task.title}" to ${newDate}`,
    });
    onClose();
  };

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title="Reschedule Task"
      subtitle="Recording why a task moved helps surface patterns objectively."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-lg border border-border-subtle bg-surface-2 px-3 py-2">
          <div className="text-xs text-content-muted">Task</div>
          <div className="text-sm font-medium text-content-primary truncate">
            {task.title}
          </div>
          {task.postponementCount > 0 && (
            <div className="mt-1 text-xs text-content-secondary">
              Previously rescheduled {task.postponementCount} time
              {task.postponementCount === 1 ? '' : 's'}.
            </div>
          )}
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
            <CalendarClock className="h-3.5 w-3.5" /> New Due Date
          </label>
          <input
            type="date"
            value={newDate}
            onChange={(e) => {
              setNewDate(e.target.value);
              if (error) setError('');
            }}
            className="pos-input"
          />
          {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-content-secondary">
            Primary Reason
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as PostponementReason)}
            className="pos-input"
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-content-secondary">
            Context Note (Optional)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What blocked execution or what should happen next?"
            className="pos-input resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="pos-btn-secondary">
            Cancel
          </button>
          <button type="submit" className="pos-btn-primary">
            Save & Reschedule
          </button>
        </div>
      </form>
    </Modal>
  );
};
