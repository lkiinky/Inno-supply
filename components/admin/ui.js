'use client';
import { useEffect, useState, useCallback } from 'react';
import { useAdmin } from './AdminShell';

// จอคอม (เมาส์ + จอกว้าง) — มือถือไม่ควร focus ช่องเองตอนเปิดหน้า (คีย์บอร์ดเด้ง + หน้าเลื่อนหนี)
export const isDesktop = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine) and (min-width: 900px)').matches;

// โหลดข้อมูลจาก API พร้อม loading / error / reload
export function useApi(path) {
  const { api } = useAdmin();
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);

  useEffect(() => {
    setResult(null);
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    api(path, { signal }).then(
      (data) => { if (!signal.aborted) setResult({ path, version, data, error: '' }); },
      (e) => { if (!signal.aborted) setResult({ path, version, data: null, error: e.message }); },
    );
    return () => controller.abort();
  }, [api, path, version]);

  // ระหว่างเปลี่ยนแท็บ/เดือน อย่าแสดงผลจากคำขอเดิมแม้เพียงเฟรมเดียว
  const current = result?.path === path && result?.version === version;
  return {
    data: current ? result.data : null,
    error: current ? result.error : '',
    loading: !!path && !current,
    reload,
  };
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

// ตัวเลือกที่ใช้บ่อย (เงื่อนไขชำระ / กำหนดส่ง / ยืนราคา)
export const TERM_CHOICES = {
  payment: ['เงินสด', '7 วัน', '15 วัน', '30 วัน', '45 วัน', '60 วัน', '90 วัน'],
  delivery: ['ภายใน 3 วัน', '3-5 วัน', '7-10 วัน', '10-15 วัน', '15-20 วัน', '30 วัน'],
  price: ['7 วัน', '15 วัน', '30 วัน', '60 วัน'],
};

// เลือกจากรายการ หรือ "อื่น ๆ" แล้วพิมพ์เอง
export function ChoiceInput({ value, onChange, options, placeholder = 'ระบุ…', ariaLabel }) {
  const isOther = !!value && !options.includes(value);
  const [other, setOther] = useState(isOther);
  useEffect(() => { if (value && !options.includes(value)) setOther(true); }, [value, options]);
  if (other) {
    return (
      <div className="choice-other">
        <input autoFocus={!value} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={ariaLabel} />
        <button type="button" className="ib" title="เลือกจากรายการ" aria-label="เลือกจากรายการ" onClick={() => { setOther(false); onChange(''); }}>▾</button>
      </div>
    );
  }
  return (
    <select value={value} aria-label={ariaLabel} onChange={(e) => (e.target.value === '__other' ? (setOther(true), onChange('')) : onChange(e.target.value))}>
      <option value="">— ไม่ระบุ —</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
      <option value="__other">อื่น ๆ (พิมพ์เอง)…</option>
    </select>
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

// ตัวเลือกเดือน: ปุ่ม ‹ › เลื่อนทีละเดือน (กดง่าย) + ช่องปฏิทินไว้กระโดดไกล — ใช้ทุกหน้าหลังบ้าน
export function MonthPicker({ value, onChange }) {
  const shift = (n) => {
    const [y, m] = (value || '').split('-').map(Number);
    if (!y || !m) return;
    const d = new Date(y, m - 1 + n, 1);
    onChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  return (
    <div className="month-pick">
      <span>เดือน</span>
      <button type="button" className="mp-nav" aria-label="เดือนก่อนหน้า" onClick={() => shift(-1)}>‹</button>
      <input type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="เลือกเดือน" />
      <button type="button" className="mp-nav" aria-label="เดือนถัดไป" onClick={() => shift(1)}>›</button>
    </div>
  );
}
