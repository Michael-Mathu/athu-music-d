import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

interface ToastOptions {
  icon?: IconName | 'spinner';
  action?: { label: string; onClick: () => void };
  /** ms; 0 keeps it until dismissed. */
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
  message: string;
  leaving?: boolean;
}

interface ToastApi {
  toast: (message: string, opts?: ToastOptions) => number;
  update: (id: number, message: string, opts?: ToastOptions) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi>({ toast: () => 0, update: () => {}, dismiss: () => {} });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 220);
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const schedule = useCallback(
    (id: number, duration: number) => {
      const old = timers.current.get(id);
      if (old) window.clearTimeout(old);
      if (duration > 0) timers.current.set(id, window.setTimeout(() => remove(id), duration));
    },
    [remove],
  );

  const toast = useCallback(
    (message: string, opts: ToastOptions = {}) => {
      const id = nextId.current++;
      const duration = opts.duration ?? (opts.action ? 4500 : 2600);
      setItems((prev) => [...prev.slice(-2), { id, message, ...opts }]);
      schedule(id, duration);
      return id;
    },
    [schedule],
  );

  const update = useCallback(
    (id: number, message: string, opts: ToastOptions = {}) => {
      setItems((prev) => prev.map((t) => (t.id === id ? { ...t, message, ...opts, leaving: false } : t)));
      schedule(id, opts.duration ?? 2600);
    },
    [schedule],
  );

  const api = useMemo(() => ({ toast, update, dismiss: remove }), [toast, update, remove]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className="toast-stack" role="status" aria-live="polite">
          {items.map((t) => (
            <div key={t.id} className={`toast ${t.leaving ? 'is-leaving' : ''}`}>
              {t.icon === 'spinner' ? (
                <span className="toast-spinner" />
              ) : (
                <span className="toast-icon">
                  <Icon name={t.icon ?? 'check'} size={13} strokeWidth={2.4} />
                </span>
              )}
              <span>{t.message}</span>
              {t.action && (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    t.action?.onClick();
                    remove(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
