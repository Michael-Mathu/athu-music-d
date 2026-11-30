import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

export function Dialog({
  open,
  onClose,
  children,
  width,
  label,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const target =
        ref.current?.querySelector<HTMLElement>('[data-autofocus]') ??
        ref.current?.querySelector<HTMLElement>('input, textarea, select, button');
      target?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="dialog-scrim"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-label={label} style={width ? { width } : undefined}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Delete',
  icon = 'trash',
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  icon?: IconName;
  danger?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} label={title} width={400}>
      <div className="dialog-icon" style={danger ? { background: 'color-mix(in srgb, var(--danger) 16%, transparent)', color: 'var(--danger)' } : undefined}>
        <Icon name={icon} size={24} />
      </div>
      <div className="dialog-title">{title}</div>
      {description && <p className="dialog-desc">{description}</p>}
      <div className="dialog-actions">
        <button type="button" className="btn btn-gray" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          data-autofocus
          className={`btn ${danger ? 'btn-danger' : 'btn-filled'}`}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

export function PromptDialog({
  open,
  onClose,
  onSubmit,
  title,
  description,
  placeholder,
  submitLabel = 'Create',
  icon = 'playlist',
  initialValue = '',
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (value: string) => void;
  title: string;
  description?: string;
  placeholder?: string;
  submitLabel?: string;
  icon?: IconName;
  initialValue?: string;
}) {
  const [value, setValue] = useState(initialValue);
  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  const submit = () => {
    const v = value.trim();
    if (!v) return;
    onSubmit(v);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} label={title} width={420}>
      <div className="dialog-icon">
        <Icon name={icon} size={24} />
      </div>
      <div className="dialog-title">{title}</div>
      {description && <p className="dialog-desc">{description}</p>}
      <label className="field lg">
        <input
          data-autofocus
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
          maxLength={120}
        />
      </label>
      <div className="dialog-actions">
        <button type="button" className="btn btn-gray" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-filled" disabled={!value.trim()} onClick={submit}>
          {submitLabel}
        </button>
      </div>
    </Dialog>
  );
}
