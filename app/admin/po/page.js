'use client';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import DocTabs from '@/components/admin/DocTabs';
import { baht, num } from '@/lib/format';
import { slashDate } from '@/lib/docs';

// แปลงแถว PO เป็นยอดสั่ง/ส่งแล้ว/คงเหลือ
function calc(r) {
  const ordered = r.ordered == null ? null : Number(r.ordered);
  const shipped = Number(r.shipped || 0);
  const remaining = ordered == null ? null : ordered - shipped;
  const open = ordered == null || remaining > 0; // ยังค้างส่ง หรือ ยังไม่ตั้งยอด
  return { ordered, shipped, remaining, open, unit: r.unit || '' };
}

export default function PoPage() {
  const [filter, setFilter] = useState('open'); // open = ค้างส่ง, all = ทั้งหมด
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null); // แถวที่กดขยายดูงวด
  const { data, error, loading } = useApi('/api/admin/po');

  const s = q.trim().toLowerCase();
  const all = (data || []).map((r) => ({ ...r, c: calc(r) }));
  const rows = all
    .filter((r) => filter === 'all' || r.c.open)
    .filter((r) => !s || [r.po_no, r.doc_no, r.cust_name].some((v) => (v || '').toLowerCase().includes(s)));
  const openCount = all.filter((r) => r.c.open).length;

  return (
    <>
      <DocTabs current="po" />
      <PageHead title="ใบสั่งซื้อ (PO)"
        sub="ยอดที่ลูกค้ายืนยันสั่งตาม PO — ตั้งยอด/ไล่นับการส่งแต่ละงวดได้ในใบเสนอราคาต้นทาง">
      </PageHead>
      <div className="toolbar">
        <div className="seg" role="tablist" aria-label="กรอง PO">
          <button role="tab" aria-selected={filter === 'open'} onClick={() => setFilter('open')}>ค้างส่ง{openCount ? ` (${openCount})` : ''}</button>
          <button role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>ทั้งหมด</button>
        </div>
        <input type="search" className="search" placeholder="ค้นหาเลข PO ใบเสนอราคา ลูกค้า…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหา PO" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>เลข PO</th>
                    <th>ใบเสนอราคา</th>
                    <th className="hide-sm">ลูกค้า</th>
                    <th className="r">สั่ง</th>
                    <th className="r">ส่งแล้ว</th>
                    <th className="r">คงเหลือ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const { ordered, shipped, remaining, unit } = r.c;
                    const u = unit ? ' ' + unit : '';
                    const invs = r.installments || [];
                    const isOpen = openId === r.id;
                    return (
                      <Fragment key={r.id}>
                        <tr>
                          <td>{r.po_no ? <b>{r.po_no}</b> : <span className="muted">— ไม่ระบุ —</span>}</td>
                          <td>
                            <Link href={'/admin/sales/' + r.id}><b>{r.doc_no}</b></Link>
                            {invs.length
                              ? <button type="button" className="po-toggle" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : r.id)}>{invs.length} งวด {isOpen ? '▾' : '▸'}</button>
                              : <small className="sub-note">{slashDate(r.doc_date)}</small>}
                          </td>
                          <td className="hide-sm">{r.cust_name}</td>
                          <td className="r">{ordered != null ? num(ordered) + u : <span className="muted">ยังไม่ตั้งยอด</span>}</td>
                          <td className="r">{num(shipped)}{u}</td>
                          <td className="r">
                            {ordered == null ? <span className="muted">—</span>
                              : remaining > 0 ? <span className="qty low">{num(remaining)}{u}</span>
                                : remaining === 0 ? <span className="tag ok">ส่งครบ</span>
                                  : <span className="qty bad">เกิน {num(-remaining)}{u}</span>}
                          </td>
                        </tr>
                        {isOpen && invs.length > 0 && (
                          <tr className="po-detail-row">
                            <td colSpan={6}>
                              <ol className="po-installments">
                                {invs.map((v, i) => (
                                  <li key={v.id}>
                                    <span className="po-ins-no">งวด {i + 1}</span>
                                    <Link href={'/admin/sales/' + v.id}>{v.doc_no}</Link>
                                    <span className="muted"> · {slashDate(v.doc_date)}</span>
                                    {v.qty != null && <span> · {num(v.qty)}{v.unit ? ' ' + v.unit : u}</span>}
                                    <span className="muted"> · ฿{baht(v.total)}</span>
                                  </li>
                                ))}
                              </ol>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="empty">
            {data?.length ? (filter === 'open' ? 'ไม่มี PO ที่ค้างส่ง' : 'ไม่พบ PO ตามที่ค้นหา')
              : 'ยังไม่มีใบสั่งซื้อ — เปิด PO ได้โดยตั้งยอดสั่งตาม PO ในใบเสนอราคา'}
          </div>
        )}
      </Loading>
    </>
  );
}
