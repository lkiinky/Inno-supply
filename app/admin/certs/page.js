'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import DocTabs from '@/components/admin/DocTabs';
import { thaiMonth, todayISO } from '@/lib/format';
import { slashDate } from '@/lib/docs';

export default function CertsPage() {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [q, setQ] = useState('');
  const { data, error, loading } = useApi('/api/admin/certs?month=' + month);
  const s = q.trim().toLowerCase();
  const rows = (data || []).filter((r) => !s || [r.cert_no, r.shipper_name, r.description, r.doc_no].some((v) => (v || '').toLowerCase().includes(s)));

  return (
    <>
      <DocTabs current="cert" />
      <PageHead title="ใบ Cer (ISPM 15)" sub="Certificate of Heat Treatment — ออกจากหน้าใบกำกับได้เลย (ปุ่ม “ออกใบ Cer”) ระบบเติมชื่อลูกค้าและรายการพาเลทให้">
        <Link className="btn" href="/admin/certs/new">+ ออกใบ Cer</Link>
      </PageHead>
      <div className="toolbar">
        <label className="month-pick">เดือน <input type="month" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        <input type="search" className="search" placeholder="ค้นหาเลขที่ ลูกค้า ขนาด เลขใบกำกับ…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาใบ Cer" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>เลขที่</th><th>วันที่</th><th>Shipper</th><th className="hide-sm">ใบกำกับ</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.status === 'void' ? 'muted-row' : ''}>
                      <td><Link href={'/admin/certs/' + r.id}><b>{r.cert_no}</b></Link>{r.status === 'void' && <span className="tag void">ยกเลิก</span>}</td>
                      <td>{slashDate(r.cert_date)}{r.created_by_name && <small className="sub-note">โดย {r.created_by_name}</small>}</td>
                      <td>{r.shipper_name}<small className="sub-note">{(r.description || '').split('\n').join(' · ')}</small></td>
                      <td className="hide-sm">{r.sale_id ? <Link href={'/admin/sales/' + r.sale_id}>{r.doc_no}</Link> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.length ? 'ไม่พบใบ Cer ตามที่ค้นหา' : `ยังไม่มีใบ Cer ใน${thaiMonth(month)}`}</div>}
      </Loading>
    </>
  );
}
