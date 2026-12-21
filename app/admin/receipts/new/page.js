'use client';
import ReviewDialog from '@/components/admin/ReviewDialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, Msg, PageHead, Field } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';
import { baht, thaiMonth, todayISO } from '@/lib/format';
import { dueDate, slashDate } from '@/lib/docs';

const METHODS = [['transfer', 'โอนเงิน'], ['cash', 'เงินสด'], ['cheque', 'เช็ค']];
const WHT = [[0, 'ไม่หัก'], [1, '1%'], [2, '2%'], [3, '3% (จ้างทำของ)'], [5, '5%']];
const satang = (v) => Math.round(Number(String(v).replace(/,/g, '')) * 100) || 0;
const custKey = (r) => (r.customer_id ? 'c' + r.customer_id : 'n:' + r.cust_name);

export default function NewReceipt() {
  const router = useRouter();
  const { api } = useAdmin();
  const { data, error, loading } = useApi('/api/admin/receipts/unpaid');
  const [billing, setBilling] = useState('');
  const [cust, setCust] = useState('');
  const [picked, setPicked] = useState({}); // sale_id -> amount (ข้อความ)
  const [selectedDate, setDocDate] = useState(null);
  const [billDate,setBillDate] = useState('');
  const [method, setMethod] = useState('transfer');
  const [bank, setBank] = useState('');
  const [chequeNo, setChequeNo] = useState('');
  const [chequeDate, setChequeDate] = useState('');
  const [whtPct, setWhtPct] = useState(0);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);

  const left = (r) => Number(r.total) - Number(r.paid);
  // ลูกค้าที่มียอดค้าง
  const customers = useMemo(() => {
    const m = new Map();
    for (const r of data || []) {
      const k = custKey(r);
      const c = m.get(k) || { key: k, name: r.cust_name, branch: r.cust_branch, count: 0, owed: 0 };
      c.count += 1; c.owed += left(r);
      m.set(k, c);
    }
    return [...m.values()];
  }, [data]);
  const [month,setMonth] = useState('');
  const [billIds,setBillIds] = useState([]);
  const available = (data || []).filter(r => custKey(r) === cust && (!billing || billIds.includes(r.id)));
  const invoices = available.filter(r => r.doc_date.startsWith(month));

  // ?invoice=ID = เปิดจากหน้าใบกำกับ: เลือกลูกค้าและติ๊กใบนั้นให้
  useEffect(() => {
    if (!data) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('bill')) {
      const ids = params.getAll('sale').map(Number);
      const rows = data.filter(r => ids.includes(r.id));
      if (rows.length) {
        setBillIds(ids);
        setBillDate(params.get('billDate') || '');
        setBilling(params.get('bill'));
        setCust(custKey(rows[0]));
        setPicked(Object.fromEntries(rows.map(r => [r.id, left(r).toFixed(2)])));
      }
      return;
    }
    const id = Number(new URLSearchParams(window.location.search).get('invoice'));
    const inv = data.find((r) => r.id === id);
    if (inv) { setCust(custKey(inv)); setPicked({ [inv.id]: String(left(inv)) }); }
  }, [data]);

  function pickCustomer(k) {
    setBilling('');
    setDocDate(null);
    setMonth('');
    setCust(k);
    const list = (data || []).filter((r) => custKey(r) === k);
    setPicked(list.length === 1 ? { [list[0].id]: String(left(list[0])) } : {});
  }
  function toggle(r) {
    setPicked((p) => {
      const n = { ...p };
      if (n[r.id] !== undefined) delete n[r.id]; else n[r.id] = String(left(r));
      return n;
    });
  }

  const chosen = invoices.filter((r) => picked[r.id] !== undefined);
  const earliest = chosen.reduce((d,r)=>r.doc_date>d?r.doc_date:d,billing?billDate:'');
  const docDate = selectedDate ?? (earliest>todayISO()?earliest:todayISO());
  const advance = docDate>todayISO();
  const warning = advance && <p className="wide" role="alert">ใบเสร็จล่วงหน้า {slashDate(docDate)} · การยืนยันจะบันทึกรับเงินและตัดยอดค้างทันที โปรดยืนยันเมื่อได้รับเงินแล้วเท่านั้น</p>;
  const amount = chosen.reduce((a, r) => a + satang(picked[r.id]), 0);
  const base = chosen.reduce((a, r) => a + (Number(r.total) > 0 ? Math.round((satang(picked[r.id]) * Number(r.subtotal)) / Number(r.total)) : 0), 0);
  const wht = Math.round((base * whtPct) / 100);
  const received = amount - wht;

  function submit(e) {
    e.preventDefault();
    if (busy || review) return;
    setMsg(null);
    if (!chosen.length) return setMsg({ kind: 'err', text: 'ติ๊กเลือกใบกำกับที่ลูกค้าชำระอย่างน้อย 1 ใบ' });
    const over = chosen.find((r) => satang(picked[r.id]) > Math.round(left(r) * 100));
    if (over) return setMsg({ kind: 'err', text: `${over.doc_no} ค้างชำระ ฿${baht(left(over))} — ยอดที่ใส่เกิน` });
    if (chosen.some((r) => satang(picked[r.id]) <= 0)) return setMsg({ kind: 'err', text: 'ยอดรับแต่ละใบต้องมากกว่าศูนย์' });
    setReview(true);
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api('/api/admin/receipts', {
        method: 'POST',
        body: {
          billing_no: billing, doc_date: docDate, confirm_advance: advance, method, bank, cheque_no: chequeNo, cheque_date: chequeDate, wht_pct: whtPct, note,
          lines: chosen.map((r) => ({ sale_id: r.id, amount: Number(String(picked[r.id]).replace(/,/g, '')) })),
        },
      });
      router.push('/admin/receipts/' + r.id + '?new=1');
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setReview(false);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {billing && <p>อ้างอิงใบวางบิล {billing} · เลือกเฉพาะใบกำกับในบิลนี้</p>}
      <PageHead title="ออกใบเสร็จรับเงิน" sub="เลือกลูกค้า แล้วติ๊กใบกำกับที่ลูกค้าจ่าย — แก้ยอดได้ถ้าจ่ายไม่เต็ม" />
      <Loading error={error} loading={loading}>
        {!customers.length ? (
          <div className="empty">ไม่มีใบกำกับค้างชำระ — ทุกใบรับเงินครบแล้ว <Link className="text-link" href="/admin/sales?type=invoice">ดูใบกำกับภาษี</Link></div>
        ) : (
          <div className="sale-grid">
            <section className="card">
              <h2 className="card-title">ลูกค้าและใบกำกับที่ชำระ</h2>
              <Field label="ลูกค้า *" wide>
                <select value={cust} onChange={(e) => pickCustomer(e.target.value)} required>
                  <option value="">— เลือกลูกค้าที่มียอดค้าง —</option>
                  {customers.map((c) => <option key={c.key} value={c.key}>{c.name}{c.branch && c.branch !== 'สำนักงานใหญ่' ? ` (${/^\d+$/.test(c.branch) ? 'สาขา ' + c.branch : c.branch})` : ''} · ค้าง {c.count} ใบ ฿{baht(c.owed)}</option>)}
                </select>
              </Field>
              {cust && <Field label="เดือนที่ออกใบกำกับ" wide>
                <select value={month} onChange={e=>{
                  const m=e.target.value;
                  setMonth(m);
                  setPicked(Object.fromEntries(available.filter(r=>m && r.doc_date.startsWith(m)).map(r=>[r.id,left(r).toFixed(2)])));
                }}>
                  <option value="">ทุกเดือน · เลือกเอง</option>
                  {[...new Set(available.map(r=>r.doc_date.slice(0,7)))].sort().reverse().map(m=><option key={m} value={m}>{thaiMonth(m)} · เลือกทั้งเดือน</option>)}
                </select>
              </Field>}
              {cust && (
                <div className="rc-inv" role="group" aria-label="ใบกำกับค้างชำระ">
                  {invoices.map((r) => {
                    const on = picked[r.id] !== undefined;
                    const due = dueDate(r.doc_date, r.payment_term);
                    const late = due && due < todayISO();
                    return (
                      <label key={r.id} className={on ? 'on' : ''}>
                        <input type="checkbox" checked={on} onChange={() => toggle(r)} />
                        <span>
                          <b>{r.doc_no}</b> · {slashDate(r.doc_date)} · <b>ค้าง ฿{baht(left(r))}</b>
                          <small className="sub-note">
                            ยอด ฿{baht(r.total)}{Number(r.paid) > 0 ? ` · ชำระแล้ว ฿${baht(r.paid)}` : ''}
                            {due ? ` · ครบกำหนด ${slashDate(due)}` : ''}{late && <span className="tag void">เกินกำหนด</span>}
                          </small>
                        </span>
                        <input inputMode="decimal" aria-label={'ยอดชำระ ' + r.doc_no} disabled={!on} value={on ? picked[r.id] : ''}
                          onChange={(e) => setPicked((p) => ({ ...p, [r.id]: e.target.value.replace(/[^0-9.,]/g, '') }))} />
                      </label>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="card">
              <h2 className="card-title">การชำระเงิน</h2>
              <div className="form-grid">
                <Field label="วันที่รับเงิน *"><input type="date" required value={docDate} min={earliest || undefined} onChange={(e) => setDocDate(e.target.value)} /></Field>
                {docDate<earliest ? <p className="wide">วันที่รับเงินต้องตั้งแต่ {slashDate(earliest)} <button type="button" className="btn outline" onClick={()=>setDocDate(null)}>ใช้วันที่แนะนำ</button></p> : warning}
                <Field label="ชำระโดย">
                  <div className="seg" role="tablist">
                    {METHODS.map(([k, v]) => <button key={k} type="button" aria-selected={method === k} onClick={() => setMethod(k)}>{v}</button>)}
                  </div>
                </Field>
                {method !== 'cash' && <Field label="ธนาคาร"><input value={bank} onChange={(e) => setBank(e.target.value)} placeholder="เช่น กสิกรไทย" /></Field>}
                {method === 'cheque' && <Field label="เลขที่เช็ค *"><input required value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} /></Field>}
                {method === 'cheque' && <Field label="เช็คลงวันที่"><input type="date" value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} /></Field>}
                <Field label="หัก ณ ที่จ่าย" hint="คิดจากยอดก่อน VAT · ลูกค้าต้องให้หนังสือรับรองการหักภาษี (50 ทวิ)">
                  <select value={whtPct} onChange={(e) => setWhtPct(Number(e.target.value))}>
                    {WHT.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Field>
                <Field label="หมายเหตุ" wide><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น โอนเข้าบัญชีบริษัท 12/12" /></Field>
              </div>
              <div className="rc-sum" style={{ marginTop: 14 }}>
                <span>รวมเงิน ({chosen.length} ใบ)</span><b>฿{baht(amount / 100)}</b>
                <span>หัก ณ ที่จ่าย {whtPct ? whtPct + '%' : ''}</span><b>฿{baht(wht / 100)}</b>
                <span className="grand">รับเงินสุทธิ</span><span className="grand">฿{baht(received / 100)}</span>
              </div>
              <Msg msg={msg} />
              <div className="modal-actions">
                <Link className="btn outline" href="/admin/receipts">ยกเลิก</Link>
                <button className="btn" disabled={busy || !chosen.length}><Icon name="check" /> ตรวจสอบก่อนบันทึก →</button>
              </div>
            </section>
          </div>
        )}
      </Loading>
      {review && (
        <ReviewDialog title="ทวนใบเสร็จรับเงิน" action={advance?"ยืนยันรับเงินและออกใบเสร็จล่วงหน้า":"ยืนยันออกใบเสร็จ"} busy={busy} onBack={() => setReview(false)} onConfirm={save}>
          {warning}
          <b>{chosen[0]?.cust_name}</b> · {slashDate(docDate)}
          <p>{METHODS.find(([key]) => key === method)?.[1]} {method !== 'cash' && bank}
            {method === 'cheque' && ' · ' + chequeNo + ' ' + slashDate(chequeDate)}</p>
          {chosen.map((r) => (
            <div key={r.id} className="review-line">
              <span>{r.doc_no}<small className="sub-note">เหลือค้าง ฿{baht(left(r) - satang(picked[r.id]) / 100)}</small></span>
              <b>฿{baht(satang(picked[r.id]) / 100)}</b>
            </div>
          ))}
          <div className="review-line">รวมรับชำระ<b>฿{baht(amount / 100)}</b></div>
          <div className="review-line">หัก ณ ที่จ่าย {whtPct}%<b>฿{baht(wht / 100)}</b></div>
          <div className="review-line final">รับสุทธิ<b>฿{baht(received / 100)}</b></div>
          {note && <p>{note}</p>}
        </ReviewDialog>
      )}
    </form>
  );
}
