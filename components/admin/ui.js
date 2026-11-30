'use client';
import { useEffect, useState, useCallback } from 'react';
import { useAdmin } from './AdminShell';

// โหลดข้อมูลจาก API พร้อม loading / error / reload
export function useApi(path) {
  const { api } = useAdmin();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    if (!path) return;
    setLoading(true);
    setError('');
    api(path).then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [api, path]);
  useEffect(reload, [reload]);
  return { data, error, loading, reload, setData };
}

export function Msg({ msg }) {
  if (!msg) return null;
  return <div className={'msg ' + msg.kind} role={msg.kind === 'err' ? 'alert' : 'status'}>{msg.text}</div>;
}

export function Loading({ error, loading, children }) {
  if (error) return <div className="msg err" role="alert">{error}</div>;
  if (loading) return <div className="empty">กำลังโหลด…</div>;
  return children;
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="adm-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="adm-head-actions">{children}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="ib" aria-label="ปิด" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, children, wide }) {
  return (
    <label className={'fld' + (wide ? ' wide' : '')}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
