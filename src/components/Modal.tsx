import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useT } from '../i18n/useT';

interface ModalProps {
  children: ReactNode;
  onClose: () => void;
  label: string;
  width?: number;
  className?: string;
  showClose?: boolean;
}

export function Modal({ children, onClose, label, width = 520, className, showClose = true }: ModalProps) {
  const t = useT();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`modal ${className ?? ''}`} style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={label}>
        {showClose && (
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label={t('misc.modalClose')} title={t('misc.closeTitle')}>
            <X size={18} />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
