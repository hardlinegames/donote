import { AlertTriangle } from 'lucide-react';
import { useT } from '../i18n/useT';
import { Modal } from './Modal';

interface ConfirmModalProps {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const t = useT();
  return (
    <Modal onClose={onClose} label={title} width={420} showClose={false}>
      <div className="confirm-content">
        <div className={`confirm-icon ${danger ? 'is-danger' : ''}`}>
          <AlertTriangle size={20} strokeWidth={1.9} aria-hidden="true" />
        </div>
        <h2 className="confirm-title">{title}</h2>
        <p className="confirm-body">{body}</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {cancelLabel ?? t('common.cancel')}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => {
              onConfirm();
              onClose();
            }}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
