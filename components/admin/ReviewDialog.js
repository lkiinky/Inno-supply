'use client';
import { useEffect, useRef } from 'react';

export default function ReviewDialog({ title, action, busy, onBack, onConfirm, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog className="review-dialog" ref={dialog} aria-label={title}
      onCancel={(e) => { e.preventDefault(); if (!busy) onBack(); }}>
      <header><small>ขั้นตอน 2 จาก 2 · ตรวจสอบก่อนบันทึก</small><h2>{title}</h2></header>
      <div className="review-body">{children}</div>
      <footer>
        <button type="button" className="btn outline" disabled={busy} onClick={onBack}>กลับไปแก้ไข</button>
        <button type="button" className="btn" disabled={busy} onClick={onConfirm}>{busy ? 'กำลังบันทึก…' : action}</button>
      </footer>
    </dialog>
  );
}
