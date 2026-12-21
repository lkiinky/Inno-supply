'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import { withPayment } from '@/lib/payment.mjs';
import Link from 'next/link';
import { Fragment, Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useApi, Loading, PageHead, MonthPicker } from '@/components/admin/ui';
import DocTabs from '@/components/admin/DocTabs';
import { baht, num, thaiMonth, todayISO } from '@/lib/format';
import { slashDate } from '@/lib/docs';

// แปลงแถว PO เป็นยอดสั่ง/ส่งแล้ว/คงเหลือ (ยกมาจากหน้า PO เดิมที่ยุบเข้ามา)
function poCalc(r) {
  const ordered = r.ordered == null ? null : Number(r.ordered);
  const shipped = Number(r.shipped || 0);      // ส่งแล้วจริง = งวดที่ถึงวันแล้ว
  const pending = Number(r.pending || 0);       // รอจัดส่ง = งวดที่ลงวันล่วงหน้า ยังไม่ถึงวัน
  const remaining = ordered == null ? null : ordered - shipped - pending;
  const open = ordered == null || remaining > 0; // ยังค้างส่ง หรือ ยังไม่ตั้งยอด
  return { ordered, shipped, pending, remaining, open, unit: r.unit || '' };
}

export default function DocsPage() {
  return <Suspense fallback={<Loading loading />}><SalesList /></Suspense>;
}

const paymentLabels = {
  all: 'ทั้งหมด', unpaid: 'ยังไม่ชำระ', partial: 'ชำระบางส่วน', paid: 'ชำระครบ', void: 'ยกเลิก',
};

function SalesList() {
  const [payment, setPayment] = useState('all');
  const params = useSearchParams();
  const selectedMonth = params.get('month');
  const [quoteStatus, setQuoteStatus] = useState('all');
  const [order, setOrder] = useState('date');
  const type = params.get('type') === 'invoice' ? 'invoice' : 'quote';
  const [view, setView] = useState('list'); // list = รายการใบ, po = เปิด PO / ค้างส่ง (เฉพาะใบเสนอราคา)
  const [poFilter, setPoFilter] = useState('open'); // ในมุมมอง PO: open = ค้างส่ง, all = ทั้งหมด
  const [openId, setOpenId] = useState(null); // แถว PO ที่กดขยายดูงวด
  const [month, setMonth] = useState(/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) ? selectedMonth : todayISO().slice(0, 7));
  const [q, setQ] = useState('');
  const isQuote = type === 'quote';
  const poView = isQuote && view === 'po';
  // มุมมอง PO ดึงจาก /api/admin/po (ไม่จำกัดเดือน — เป็น worklist ของค้างส่ง), ที่เหลือดึงรายการใบตามเดือน
  const { data, error, loading } = useApi(poView ? '/api/admin/po' : `/api/admin/sales?type=${type}&month=${month}`);
  const s = q.trim().toLowerCase();

  function pick(t) {
    setView('list');
    setOrder('date');
    setPayment('all');
    setQuoteStatus('all');
    setQ('');
    window.history.replaceState(null, '', '/admin/sales' + (t === 'invoice' ? '?type=invoice' : ''));
  }
  function switchView(v) { setView(v); setQ(''); setOpenId(null); }

  // ปุ่มสลับมุมมอง (เฉพาะใบเสนอราคา): รายการใบ ↔ เปิด PO / ค้างส่ง
  const ViewSeg = isQuote ? (
    <div className="seg view-seg" role="tablist" aria-label="มุมมองใบเสนอราคา">
      <button role="tab" aria-selected={!poView} onClick={() => switchView('list')}>ใบเสนอราคา</button>
      <button role="tab" aria-selected={poView} onClick={() => switchView('po')}>เปิด PO / ค้างส่ง</button>
    </div>
  ) : null;

  // ================= มุมมอง PO (ยุบหน้า PO เดิมเข้ามา) =================
  if (poView) {
    const all = (data || []).map((r) => ({ ...r, c: poCalc(r) }));
    const rows = all
      .filter((r) => poFilter === 'all' || r.c.open)
      .filter((r) => !s || [r.po_no, r.doc_no, r.cust_name].some((v) => (v || '').toLowerCase().includes(s)));
    const openCount = all.filter((r) => r.c.open).length;
    return (
      <>
        <DocTabs current={type} onPick={pick} />
        <PageHead title="ใบเสนอราคา" sub="เสนอราคาให้ลูกค้า — เปิด PO แล้วไล่นับการส่งแต่ละงวดได้">
          <WriteOnly><Link className="btn" href="/admin/sales/new?type=quote">+ ใบเสนอราคา</Link></WriteOnly>
        </PageHead>
        {ViewSeg}
        <div className="toolbar">
          <div className="seg" role="tablist" aria-label="กรอง PO">
            <button role="tab" aria-selected={poFilter === 'open'} onClick={() => setPoFilter('open')}>ค้างส่ง{openCount ? ` (${openCount})` : ''}</button>
            <button role="tab" aria-selected={poFilter === 'all'} onClick={() => setPoFilter('all')}>ทั้งหมด</button>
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
                      <th>ลูกค้า</th>
                      <th className="r">สั่ง</th>
                      <th className="r">ส่งแล้ว</th>
                      <th className="r">คงเหลือ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const { ordered, shipped, pending, remaining, unit } = r.c;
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
                            <td>{r.cust_name}</td>
                            <td className="r">{ordered != null ? num(ordered) + u : <span className="muted">ยังไม่ตั้งยอด</span>}</td>
                            <td className="r">{num(shipped)}{u}{pending > 0 && <small className="sub-note po-pending">รอจัดส่ง {num(pending)}{u}</small>}</td>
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
                                  {invs.map((v, i) => {
                                    const future = String(v.doc_date || '').slice(0, 10) > todayISO();
                                    return (
                                    <li key={v.id} className={future ? 'ins-future' : ''}>
                                      <span className="po-ins-no">งวด {i + 1}</span>
                                      <Link href={'/admin/sales/' + v.id}>{v.doc_no}</Link>
                                      <span className="po-ins-date">{slashDate(v.doc_date)}</span>
                                      <span className="po-ins-qty">{v.qty != null ? num(v.qty) + (v.unit ? ' ' + v.unit : u) : ''}</span>
                                      <span className="po-ins-amt">฿{baht(v.total)}</span>
                                      <span className="po-ins-flag">{future && <span className="tag warn">รอจัดส่ง</span>}</span>
                                    </li>
                                    );
                                  })}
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
              {data?.length ? (poFilter === 'open' ? 'ไม่มี PO ที่ค้างส่ง' : 'ไม่พบ PO ตามที่ค้นหา')
                : 'ยังไม่มีใบสั่งซื้อ — เปิด PO ได้โดยตั้งยอดสั่งตาม PO ในใบเสนอราคา'}
            </div>
          )}
        </Loading>
      </>
    );
  }

  // ================= รายการใบเสนอราคา / ใบกำกับภาษี =================
  const matches = (data || []).filter((r) => !s || [r.doc_no, r.cust_name, r.cust_tax_id, r.salesperson, r.created_by_name].some((v) => (v || '').toLowerCase().includes(s)));
  const counts = { all: matches.length, unpaid: 0, partial: 0, paid: 0, void: 0 };
  const invoices = isQuote ? [] : matches.map(withPayment);
  for (const r of invoices) counts[r.payment]++;
  const rows = isQuote ? matches.filter((r) => {
    if (quoteStatus === 'all') return true;
    if (quoteStatus === 'void') return r.status === 'void';
    return r.status === 'active' && (quoteStatus === 'converted' ? Number(r.invoice_count) > 0 : !Number(r.invoice_count));
  }) : invoices.filter((r) => {
    return payment === 'all' || payment === r.payment;
  });
  if (order === 'customer') rows.sort((a,b) => (a.cust_name || '').localeCompare(b.cust_name || '', 'th'));
  if (order === 'due' && !isQuote) rows.sort((a,b) => b.balanceSatang - a.balanceSatang);
  if (order === 'total') rows.sort((a,b) => Number(b.total) - Number(a.total));
  const due = isQuote ? 0 : rows.reduce((n, r) => n + r.balanceSatang, 0) / 100;
  const sum = rows.filter((r) => r.status === 'active' && !r.unit_only).reduce((a, r) => a + Number(r.total), 0);

  return (
    <>
      <DocTabs current={type} onPick={pick} />
      <PageHead title={isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}
        sub={isQuote ? 'เสนอราคาให้ลูกค้า (ไม่ตัดสต็อก) — ลูกค้าสั่งแล้วกด “ออกใบกำกับ” ในใบนั้น' : 'ส่งของ + เรียกเก็บเงิน (ตัดสต็อก นับเป็นยอดขาย) — รับเงินแล้วออกใบเสร็จ'}>
        <WriteOnly><Link className="btn" href={'/admin/sales/new?type=' + type}>+ {isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}</Link></WriteOnly>
      </PageHead>
      {ViewSeg}
      <div className="toolbar">
        <MonthPicker value={month} onChange={setMonth} />
        <input type="search" className="search" placeholder="ค้นหาเลขที่ ลูกค้า พนักงานขาย ผู้ออก…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาเอกสาร" />
        {isQuote && <select aria-label="สถานะใบเสนอราคา" value={quoteStatus} onChange={(e) => setQuoteStatus(e.target.value)}>
          <option value="all">ทุกสถานะ</option><option value="waiting">ยังไม่ออกใบกำกับ</option>
          <option value="converted">ออกใบกำกับแล้ว</option><option value="void">ยกเลิก</option>
        </select>}
        <select aria-label="เรียงเอกสาร" value={order} onChange={(e) => setOrder(e.target.value)}>
          <option value="date">ตามวันที่</option><option value="customer">ตามชื่อลูกค้า</option>
          {!isQuote && <option value="total">ยอดรวมมากก่อน</option>}
          {!isQuote && <option value="due">ค้างรับมากก่อน</option>}
        </select>
      </div>
      <Loading error={error} loading={loading}>
        {!isQuote && <>
          <div className="payment-filters" role="group" aria-label="กรองตามการชำระเงิน">
            {Object.entries(paymentLabels).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={payment === key} onClick={() => setPayment(key)}>
                {label}<strong>{counts[key]} ใบ</strong>
              </button>
            ))}
          </div>
          <p className="payment-summary" aria-live="polite">
            <span>{thaiMonth(month)} · แสดง {rows.length} ใบ</span>
            <b>ค้างรับจากรายการที่แสดง ฿{baht(due)}</b>
          </p>
        </>}
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th>{isQuote ? 'สถานะ' : 'การชำระ'}</th>{!isQuote && <th className="r">ยอดรวม</th>}</tr></thead>
                <tbody>
                  {(() => {
                  const renderRow = (r) => (
                    <tr key={r.id} className={r.status === 'void' ? 'muted-row' : ''}>
                      <td><Link href={'/admin/sales/' + r.id}><b>{r.doc_no}</b></Link>{r.status === 'void' && <span className="tag void">ยกเลิก</span>}</td>
                      <td>{slashDate(r.doc_date)}{r.created_by_name && <small className="sub-note" title="ผู้ออกเอกสาร">โดย {r.created_by_name}</small>}</td>
                      <td>{r.cust_name}{r.salesperson && <small className="sub-note">{r.salesperson}</small>}</td>
                      <td>{isQuote ? (r.invoice_count ? (() => {
                        const shipped = Number(r.shipped || 0);
                        const pending = Number(r.pending || 0);
                        const ordered = r.ordered == null ? null : Number(r.ordered);
                        const left = ordered == null ? null : ordered - shipped - pending;
                        const u = r.unit || '';
                        const us = u ? ' ' + u : '';
                        return <>
                          <span className="tag ok">ส่งแล้ว {num(shipped)}{us}</span>
                          {pending > 0 && <span className="tag warn">รอจัดส่ง {num(pending)}{us}</span>}
                          <small className="sub-note">{r.invoice_count} งวด{ordered != null ? ` · สั่ง ${num(ordered)} · ${left > 0 ? 'เหลือ ' + num(left) + us : left === 0 ? 'ครบแล้ว' : 'เกิน ' + num(-left)}` : ''}</small>
                        </>;
                      })() : r.status === 'active' ? (r.carried ? <span className="tag warn">รอส่ง</span> : <span className="muted">รอลูกค้าสั่ง</span>) : '') : r.payment === 'void' ? '' : r.payment === 'paid' ? <span className="tag ok">ชำระแล้ว</span> : r.payment === 'partial' ? <><span className="tag warn">ชำระบางส่วน</span><small className="sub-note">ค้าง ฿{baht(r.balanceSatang / 100)}</small></> : <span className="tag warn">ยังไม่ชำระ</span>}</td>
                      {!isQuote && <td className="r">{r.unit_only ? <small className="muted">ราคาต่อหน่วย</small> : '฿' + baht(r.total)}</td>}
                    </tr>
                  );
                  // แยกกลุ่ม: ใบค้างส่งยกมาจากเดือนก่อน (บนสุด) / ใบของเดือนนี้ — ชัดว่าทำไมมีใบข้ามเดือน
                  const carried = rows.filter((r) => r.carried);
                  const current = rows.filter((r) => !r.carried);
                  if (isQuote && carried.length) return (<>
                    <tr className="group-head warn"><td colSpan={4}>ค้างส่งจากเดือนก่อน</td></tr>
                    {carried.map(renderRow)}
                    {current.length > 0 && <tr className="group-head"><td colSpan={4}>ใบเสนอราคาเดือน{thaiMonth(month)}</td></tr>}
                    {current.map(renderRow)}
                  </>);
                  return rows.map(renderRow);
                  })()}
                </tbody>
                {!isQuote && <tfoot><tr><td colSpan={3}>ยอดเอกสารที่แสดง {thaiMonth(month)} (ไม่นับที่ยกเลิก)</td><td /><td className="r"><b>฿{baht(sum)}</b></td></tr></tfoot>}
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.length ? 'ไม่พบเอกสารตามตัวกรอง' : `ยังไม่มี${isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}ใน${thaiMonth(month)}`}</div>}
      </Loading>
    </>
  );
}
