import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AIcon } from './icons.jsx';
import { api } from './api.js';

/* ── Notifications (toasts) ─────────────────────────────────────────── */

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((text, kind = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, text, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast--${t.kind}`}>
            <AIcon name={t.kind === 'error' ? 'x' : 'check'} size={16} />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ── Fenêtre modale ─────────────────────────────────────────────────── */

export function Modal({ title, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.activeElement;
    ref.current?.querySelector('input, button, textarea, select')?.focus();
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="modal-scrim" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal__head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer"><AIcon name="x" /></button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__foot">{footer}</footer>}
      </div>
    </div>
  );
}

/* ── Confirmation (remplace window.confirm) ─────────────────────────── */

const ConfirmContext = createContext(async () => false);
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const confirm = useCallback(opts => new Promise(resolve => setState({ ...opts, resolve })), []);
  const close = value => { state?.resolve(value); setState(null); };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <Modal title={state.title || 'Confirmer'} onClose={() => close(false)} size="sm"
          footer={<>
            <Button variant="ghost" onClick={() => close(false)}>Annuler</Button>
            <Button variant={state.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{state.confirmLabel || 'Confirmer'}</Button>
          </>}>
          <p className="modal__text">{state.message}</p>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

/* ── Briques d'interface ────────────────────────────────────────────── */

export function Button({ variant = 'primary', icon, children, loading, className = '', ...props }) {
  return (
    <button type="button" className={`abtn abtn--${variant} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading ? <Spinner /> : icon && <AIcon name={icon} size={16} />}
      {children && <span>{children}</span>}
    </button>
  );
}

export const Spinner = ({ size = 16 }) => <span className="spinner" style={{ width: size, height: size }} aria-label="Chargement" />;

export function IconButton({ icon, label, onClick, variant = '', disabled }) {
  return (
    <button type="button" className={`icon-btn ${variant ? `icon-btn--${variant}` : ''}`} onClick={onClick} disabled={disabled} title={label} aria-label={label}>
      <AIcon name={icon} size={16} />
    </button>
  );
}

export function PageHeader({ title, subtitle, actions, back }) {
  return (
    <header className="page-head">
      <div className="page-head__text">
        {back}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, description, children, actions, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card__head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className="card__body">{children}</div>
    </section>
  );
}

export const Badge = ({ children, tone = 'neutral' }) => <span className={`badge badge--${tone}`}>{children}</span>;

export function EmptyState({ icon = 'inbox', title, text, action }) {
  return (
    <div className="empty">
      <span className="empty__icon"><AIcon name={icon} size={26} /></span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Switch({ checked, onChange, label, description }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={Boolean(checked)} onChange={e => onChange(e.target.checked)} />
      <span className="switch__track"><span /></span>
      {(label || description) && (
        <span className="switch__text">
          {label && <strong>{label}</strong>}
          {description && <small>{description}</small>}
        </span>
      )}
    </label>
  );
}

export function Skeleton({ rows = 4 }) {
  return (
    <div className="skeleton">
      {Array.from({ length: rows }, (_, i) => <span key={i} style={{ width: `${90 - (i % 3) * 15}%` }} />)}
    </div>
  );
}

/* ── Chargement de données ──────────────────────────────────────────── */

export function useApi(url) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const load = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: null }));
    try { setState({ data: await api.get(url), loading: false, error: null }); }
    catch (err) { setState({ data: null, loading: false, error: err }); }
  }, [url]);
  useEffect(() => { load(); }, [load]);
  const setData = useCallback(fn => setState(s => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), []);
  return { ...state, reload: load, setData };
}

/** Avertit avant de quitter la page avec des modifications non enregistrées */
export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

export const formatDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Date(d).toLocaleString('fr-FR', opts) : '';

export function timeAgo(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`;
  return formatDate(d);
}

export const formatBytes = b => (b < 1024 ? `${b} o` : b < 1048576 ? `${(b / 1024).toFixed(0)} Ko` : `${(b / 1048576).toFixed(1)} Mo`);
