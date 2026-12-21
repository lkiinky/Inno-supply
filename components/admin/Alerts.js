'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { baht } from '@/lib/format';
import { slashDate } from '@/lib/docs';

export default function Alerts({ api, onLeads }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let controller;
    const refresh = () => {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      api('/api/admin/alerts', { signal }).then((result) => {
        if (!signal.aborted) { setData(result); onLeads(result.leads); setError(''); }
      }).catch((e) => { if (!signal.aborted) setError(e.message); });
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('alerts-changed', refresh);
    return () => {
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('alerts-changed', refresh);
    };
  }, [api, onLeads]);

  const count = data && data.leads + data.low + data.due.length;
  const close = () => dialog.current.close();
  return (
    <>
      <button className="alert-toggle" type="button" aria-haspopup="dialog" aria-label={error ? 'โหลดแจ้งเตือนไม่สำเร็จ' : 'แจ้งเตือน ' + (count ?? 0) + ' รายการ'} onClick={() => {
        dialog.current.showModal();
        window.dispatchEvent(new Event('alerts-changed'));
      }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4zM10 21h4" />
        </svg>
        <span className="alert-label">แจ้งเตือน</span>{error ? <span className="nav-count">!</span> : count > 0 && <span className="nav-count">{count}</span>}
      </button>
      <dialog ref={dialog} className="review-dialog alert-dialog" aria-label="แจ้งเตือน">
        <header><button type="button" className="ib" onClick={close} aria-label="ปิด">✕</button><h2>แจ้งเตือน</h2></header>
        <div className="review-body">
          {error ? <p role="alert">{error}</p> : !data ? <p>กำลังโหลด…</p> : <>
            <Link href="/admin/leads" onClick={close}>คำขอใบเสนอราคาใหม่ <b>{data.leads} รายการ →</b></Link>
            <Link href="/admin/stock?filter=low" onClick={close}>สินค้าถึงจุดสั่งเพิ่ม <b>{data.low} รายการ →</b></Link>
            <h3>ค้างรับถึงกำหนด · {data.due.length} ใบ</h3>
            <small>เฉพาะใบที่ระบุเงินสดหรือจำนวนวันเครดิต</small>
            {data.due.map((r) => (
              <Link key={r.id} href={'/admin/sales/' + r.id} onClick={close}>
                <span>{r.cust_name}<small className="sub-note">{r.doc_no} · {r.due === data.today ? 'ครบวันนี้' : 'เกินกำหนด ' + slashDate(r.due)}</small></span>
                <b>฿{baht(r.balance)}</b>
              </Link>
            ))}
          </>}
        </div>
      </dialog>
    </>
  );
}
