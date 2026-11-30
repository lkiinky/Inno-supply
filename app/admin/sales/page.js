'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import { baht, thaiDate, thaiMonth, todayISO } from '@/lib/format';

export default function SalesPage() {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [q, setQ] = useState('');
  const { data, error, loading } = useApi('/api/admin/sales?month=' + month);
  const s = q.trim().toLowerCase();
  const rows = (data || []).filter((r) => !s || [r.doc_no, r.cust_name, r.cust_tax_id, r.salesperson].some((v) => (v || '').toLowerCase().includes(s)));
  const sum = rows.filter((r) => r.status === 'active').reduce((a, r) => a + Number(r.total), 0);

  return (
    <>
      <PageHead title="ขาย / ใบกำกับภาษี" sub="ทุกการขายออกเลขที่ใบกำกับเรียงต่อกัน และตัดสต็อกอัตโนมัติ">
        <Link className="btn" href="/admin/sales/new">+ ออกใบกำกับภาษี</Link>
      </PageHead>
      <div className="toolbar">
        <label className="month-pick">เดือน <input type="month" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        <input type="search" className="search" placeholder="ค้นหาเลขที่ ลูกค้า พนักงานขาย…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหารายการขาย" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th className="hide-sm">พนักงานขาย</th><th className="r">ยอดรวม</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={'click' + (r.status === 'void' ? ' muted-row' : '')}>
                      <td><Link href={'/admin/sales/' + r.id}><b>{r.doc_no}</b></Link>{r.status === 'void' && <span className="tag void">ยกเลิก</span>}</td>
                      <td>{thaiDate(r.doc_date)}</td>
                      <td>{r.cust_name}{r.cust_tax_id && <small className="sub-note">{r.cust_tax_id}</small>}</td>
                      <td className="hide-sm">{r.salesperson}</td>
                      <td className="r">฿{baht(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={3}>รวม {thaiMonth(month)} (ไม่นับที่ยกเลิก)</td><td className="hide-sm" /><td className="r"><b>฿{baht(sum)}</b></td></tr></tfoot>
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.length ? 'ไม่พบรายการตามที่ค้นหา' : 'ยังไม่มีการขายใน' + thaiMonth(month)}</div>}
      </Loading>
    </>
  );
}
