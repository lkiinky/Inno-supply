'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import DocTabs from '@/components/admin/DocTabs';
import { baht, num, thaiMonth, todayISO } from '@/lib/format';
import { slashDate } from '@/lib/docs';

export default function DocsPage() {
  const [type, setType] = useState('quote');
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [q, setQ] = useState('');
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('type') === 'invoice') setType('invoice');
  }, []);
  const { data, error, loading } = useApi(`/api/admin/sales?type=${type}&month=${month}`);
  const s = q.trim().toLowerCase();
  const rows = (data || []).filter((r) => !s || [r.doc_no, r.cust_name, r.cust_tax_id, r.salesperson, r.created_by_name].some((v) => (v || '').toLowerCase().includes(s)));
  const sum = rows.filter((r) => r.status === 'active' && !r.unit_only).reduce((a, r) => a + Number(r.total), 0);
  const isQuote = type === 'quote';

  function pick(t) {
    setType(t);
    window.history.replaceState(null, '', '/admin/sales' + (t === 'invoice' ? '?type=invoice' : ''));
  }

  return (
    <>
      <DocTabs current={type} onPick={pick} />
      <PageHead title={isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}
        sub={isQuote ? 'เสนอราคาให้ลูกค้า (ไม่ตัดสต็อก) — ลูกค้าสั่งแล้วกด “ออกใบกำกับ” ในใบนั้น' : 'ส่งของ + เรียกเก็บเงิน (ตัดสต็อก นับเป็นยอดขาย) — รับเงินแล้วออกใบเสร็จ'}>
        <Link className="btn" href={'/admin/sales/new?type=' + type}>+ {isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}</Link>
      </PageHead>
      <div className="toolbar">
        <label className="month-pick">เดือน <input type="month" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        <input type="search" className="search" placeholder="ค้นหาเลขที่ ลูกค้า พนักงานขาย ผู้ออก…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาเอกสาร" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th className="hide-sm">{isQuote ? 'สถานะ' : 'การชำระ'}</th><th className="r">ยอดรวม</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.status === 'void' ? 'muted-row' : ''}>
                      <td><Link href={'/admin/sales/' + r.id}><b>{r.doc_no}</b></Link>{r.status === 'void' && <span className="tag void">ยกเลิก</span>}</td>
                      <td>{slashDate(r.doc_date)}{r.created_by_name && <small className="sub-note" title="ผู้ออกเอกสาร">โดย {r.created_by_name}</small>}</td>
                      <td>{r.cust_name}{r.salesperson && <small className="sub-note">{r.salesperson}</small>}</td>
                      <td className="hide-sm">{isQuote ? (r.invoice_count ? (() => {
                        const shipped = Number(r.shipped || 0);
                        const ordered = r.ordered == null ? null : Number(r.ordered);
                        const left = ordered == null ? null : ordered - shipped;
                        const u = r.unit || '';
                        return <>
                          <span className="tag ok">ส่งแล้ว {num(shipped)}{u ? ' ' + u : ''}</span>
                          <small className="sub-note">{r.invoice_count} งวด{ordered != null ? ` · สั่ง ${num(ordered)} · ${left > 0 ? 'เหลือ ' + num(left) + (u ? ' ' + u : '') : left === 0 ? 'ครบแล้ว' : 'เกิน ' + num(-left)}` : ''}</small>
                        </>;
                      })() : r.status === 'active' ? 'รอลูกค้าสั่ง' : '') : r.status !== 'active' ? '' : Number(r.paid) >= Number(r.total) ? <span className="tag ok">ชำระแล้ว</span> : Number(r.paid) > 0 ? <small>ค้าง ฿{baht(Number(r.total) - Number(r.paid))}</small> : <small className="muted">ค้างชำระ</small>}</td>
                      <td className="r">{r.unit_only ? <small className="muted">ราคาต่อหน่วย</small> : '฿' + baht(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={3}>รวม {thaiMonth(month)} (ไม่นับที่ยกเลิก)</td><td className="hide-sm" /><td className="r"><b>฿{baht(sum)}</b></td></tr></tfoot>
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.length ? 'ไม่พบเอกสารตามที่ค้นหา' : `ยังไม่มี${isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}ใน${thaiMonth(month)}`}</div>}
      </Loading>
    </>
  );
}
