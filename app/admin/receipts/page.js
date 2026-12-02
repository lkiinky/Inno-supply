'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import DocTabs from '@/components/admin/DocTabs';
import { baht, thaiMonth, todayISO } from '@/lib/format';
import { slashDate } from '@/lib/docs';

const METHOD = { cash: 'เงินสด', transfer: 'โอน', cheque: 'เช็ค' };

export default function ReceiptsPage() {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [q, setQ] = useState('');
  const { data, error, loading } = useApi('/api/admin/receipts?month=' + month);
  const unpaid = useApi('/api/admin/receipts/unpaid');
  const s = q.trim().toLowerCase();
  const rows = (data || []).filter((r) => !s || [r.doc_no, r.cust_name, r.invoices].some((v) => (v || '').toLowerCase().includes(s)));
  const sum = rows.filter((r) => r.status === 'active').reduce((a, r) => a + Number(r.received), 0);
  const owed = (unpaid.data || []).reduce((a, r) => a + Number(r.total) - Number(r.paid), 0);

  return (
    <>
      <DocTabs current="receipt" />
      <PageHead title="ใบเสร็จรับเงิน" sub="รับชำระตามใบกำกับภาษี / ใบส่งของที่ออกไปแล้ว — ใบเดียวหรือหลายใบ ชำระบางส่วนได้">
        <Link className="btn" href="/admin/receipts/new">+ ออกใบเสร็จ</Link>
      </PageHead>
      {unpaid.data && (
        <div className="kpis">
          <div className="kpi"><small>ยอดค้างชำระทั้งหมด</small><b>฿{baht(owed)}</b><span>{unpaid.data.length} ใบกำกับ</span></div>
          <div className="kpi"><small>รับเงินแล้ว {thaiMonth(month)}</small><b>฿{baht(sum)}</b><span>{rows.filter((r) => r.status === 'active').length} ใบเสร็จ</span></div>
        </div>
      )}
      <div className="toolbar">
        <label className="month-pick">เดือน <input type="month" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        <input type="search" className="search" placeholder="ค้นหาเลขที่ ลูกค้า เลขใบกำกับ…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาใบเสร็จ" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th className="hide-sm">ชำระโดย</th><th className="r">รับสุทธิ</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.status === 'void' ? 'muted-row' : ''}>
                      <td><Link href={'/admin/receipts/' + r.id}><b>{r.doc_no}</b></Link>{r.status === 'void' && <span className="tag void">ยกเลิก</span>}</td>
                      <td>{slashDate(r.doc_date)}{r.created_by_name && <small className="sub-note">โดย {r.created_by_name}</small>}</td>
                      <td>{r.cust_name}<small className="sub-note">{r.invoices}</small></td>
                      <td className="hide-sm">{METHOD[r.method] || r.method}</td>
                      <td className="r">฿{baht(r.received)}{Number(r.wht) > 0 && <small className="sub-note">หัก ณ ที่จ่าย ฿{baht(r.wht)}</small>}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={3}>รวม {thaiMonth(month)} (ไม่นับที่ยกเลิก)</td><td className="hide-sm" /><td className="r"><b>฿{baht(sum)}</b></td></tr></tfoot>
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.length ? 'ไม่พบใบเสร็จตามที่ค้นหา' : `ยังไม่มีใบเสร็จใน${thaiMonth(month)}`}</div>}
      </Loading>
    </>
  );
}
