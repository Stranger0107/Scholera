import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { FileArchive, FileText, FileVideo, File as FileGeneric, Presentation, X } from 'lucide-react';
import type { FileKind } from '../types';

/* ---------- Toasts ---------- */

interface ToastAction {
  label: string;
  onClick(): void;
}
type Push = (msg: string, opts?: { action?: ToastAction; duration?: number }) => void;

const ToastCtx = createContext<Push>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<{ id: number; text: string; action?: ToastAction }[]>([]);
  const n = useRef(0);
  const dismiss = useCallback((id: number) => setMsgs((m) => m.filter((x) => x.id !== id)), []);
  const push = useCallback<Push>(
    (text, opts) => {
      const id = ++n.current;
      setMsgs((m) => [...m, { id, text, action: opts?.action }]);
      setTimeout(() => dismiss(id), opts?.duration ?? 3200);
    },
    [dismiss],
  );
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className="toast">
            <span>{m.text}</span>
            {m.action && (
              <button
                className="toast-action"
                onClick={() => {
                  m.action!.onClick();
                  dismiss(m.id);
                }}
              >
                {m.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

/* ---------- Modal ---------- */

export function Modal({ title, onClose, children, footer }: { title: string; onClose(): void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Bits ---------- */

export function FileIcon({ kind }: { kind: FileKind }) {
  const Icon = kind === 'mp4' ? FileVideo : kind === 'zip' ? FileArchive : kind === 'pptx' ? Presentation : kind === 'other' ? FileGeneric : FileText;
  return (
    <span className="file-icon" aria-hidden>
      <Icon size={16} />
    </span>
  );
}

export function Badge({ tone, children }: { tone: 'draft' | 'ok' | 'bad' | 'new' | 'info' | 'muted'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${value}%` }} />
    </div>
  );
}

/** Tracks a media query, used to switch list/detail behaviour on phones. */
export function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}
