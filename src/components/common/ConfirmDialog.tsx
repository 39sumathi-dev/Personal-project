import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
}) => {
  return (
    <Modal open={open} onClose={onClose} size="sm" title={title}>
      <div className="flex items-start gap-3">
        <div
          className={
            destructive
              ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400'
              : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent'
          }
        >
          <AlertTriangle className="h-4 w-4" />
        </div>
        <p className="text-sm text-content-secondary leading-relaxed">
          {description}
        </p>
      </div>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className="pos-btn-secondary">
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={
            destructive
              ? 'inline-flex items-center justify-center rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-500 transition-colors'
              : 'pos-btn-primary'
          }
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};
