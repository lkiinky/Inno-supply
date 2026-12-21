'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, Modal, Field, Msg } from '@/components/admin/ui';
import DocSheet from '@/components/admin/DocSheet';
import SendDoc from '@/components/admin/SendDoc';
import DocPreview, { printDoc } from '@/components/admin/DocPreview';
import DocNav from '@/components/admin/DocNav';
import Icon from '@/components/admin/Icon';
import { docTitle, priceValidUntil, slashDate } from '@/lib/docs';
import { baht, num, when, todayISO } from '@/lib/format';

function VoidForm({ sale, onDone, onClose }) {
  const { api } = useAdmin();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [affected, setAffected] = useState(null); // ทุกใบที่จะถูกยกเลิกไปด้วย
  const isQuote = sale.doc_type === 'quote';
  useEffect(() => {
    api('/api/admin/sales/' + sale.id, { method: 'POST', body: { action: 'void', preview: true } })
      .then((j) => setAffected(j.affected)).catch((e) => setMsg({ kind: 'err', text: e.message }));
  }, [api, sale.id]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/admin/sales/' + sale.id, { method: 'POST', body: { action: 'void', reason } });
      onDone();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }
  const linked = (affected || []).filter((x) => !x.main);
  return (
    <Modal title={'ยกเลิก ' + sale.doc_no} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <p className="wide muted" style={{ margin: 0 }}>
          เลขที่เอกสารจะยังอยู่ในระบบ (ห้ามลบตามหลักบัญชี){isQuote ? '' : ' ไม่นับในยอดขาย และสินค้าจะถูกคืนเข้าสต็อก'}
        </p>
        {affected === null ? <div className="wide muted">กำลังตรวจเอกสารที่ผูกกัน…</div> : linked.length > 0 && (
          <div className="msg warn wide void-list">
            <b>จะยกเลิกเอกสารที่ผูกกันไปด้วย {linked.length} ใบ:</b>
            <ul>
              {linked.map((x) => <li key={x.kind + x.id}>{x.label} <b>{x.no}</b>{x.note ? <small> — {x.note}</small> : null}</li>)}
            </ul>
          </div>
        )}
        <Field label="เหตุผลที่ยกเลิก *" wide><input required autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ลูกค้าขอเปลี่ยนชื่อผู้ซื้อ ออกใบใหม่แทน" /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ไม่ยกเลิก</button>
          <button className="btn danger" disabled={busy || !reason.trim() || affected === null}>{busy ? 'กำลังยกเลิก…' : linked.length ? `ยกเลิกทั้งหมด ${linked.length + 1} ใบ` : 'ยืนยันยกเลิก'}</button>
        </div>
      </form>
    </Modal>
  );
}

// ยอดสั่งตาม PO: ตั้งยอดที่ลูกค้าสั่งต่อสินค้า แล้วระบบไล่นับว่าส่งไปแล้วเท่าไร เหลืออีกเท่าไร (ข้ามงวด)
function PoTracker({ s, reload }) {
  const { api } = useAdmin();
  const orders = s.orders || [];
  const anySet = orders.some((o) => o.order_qty != null);
  const hasData = anySet || !!s.po_no;
  const [open, setOpen] = useState(false);
  const [vals, setVals] = useState(() => Object.fromEntries(orders.map((o) => [o.id, o.order_qty == null ? '' : String(o.order_qty)])));
  const [poNo, setPoNo] = useState(s.po_no || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!orders.length) return null;

  async function save() {
    setBusy(true); setMsg(null);
    try {
      await api('/api/admin/sales/' + s.id, { method: 'POST', body: { action: 'set_order', orders: vals, po_no: poNo } });
      setOpen(false); reload();
    } catch (e) { setMsg({ kind: 'err', text: e.message }); setBusy(false); }
  }

  if (open) {
    return (
      <div className="po-track card" style={{ marginTop: 12, padding: 12 }}>
        <b>ยอดที่ลูกค้าสั่งตาม PO</b>
        <p className="muted" style={{ margin: '2px 0 8px', fontSize: '.85rem' }}>ใส่จำนวนที่ลูกค้าสั่งทั้งหมดต่อสินค้า — ระบบจะไล่นับยอดคงเหลือให้ทุกงวด (เว้นว่าง = ไม่นับ)</p>
        <div className="form-grid">
          <Field label="เลขที่ PO ของลูกค้า" wide hint="พิมพ์บนใบส่งสินค้าในช่องหมายเหตุ">
            <input value={poNo} onChange={(e) => setPoNo(e.target.value)} placeholder="เช่น PO-2026-00123" />
          </Field>
          {orders.map((o) => (
            <Field key={o.id} label={o.name} hint={o.shipped ? `ส่งไปแล้ว ${num(o.shipped)} ${o.unit}` : ''}>
              <div className="qty-unit">
                <input inputMode="decimal" value={vals[o.id] ?? ''} placeholder="กี่ตัว?"
                  onChange={(e) => setVals({ ...vals, [o.id]: e.target.value.replace(/[^0-9.]/g, '') })} />
                <span className="unit-tag">{o.unit || 'ตัว'}</span>
              </div>
            </Field>
          ))}
        </div>
        <Msg msg={msg} />
        <div className="modal-actions" style={{ marginTop: 10 }}>
          <button type="button" className="btn outline" onClick={() => setOpen(false)} disabled={busy}>ยกเลิก</button>
          <button type="button" className="btn" onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึกยอดสั่ง'}</button>
        </div>
      </div>
    );
  }

  if (!hasData) {
    return <WriteOnly><button type="button" className="btn outline small" style={{ marginTop: 10 }} onClick={() => setOpen(true)}><Icon name="plus" /> ตั้งยอดสั่งตาม PO (ไล่นับยอดคงเหลือ)</button></WriteOnly>;
  }

  return (
    <div className="po-track" style={{ marginTop: 12 }}>
      <b>ยอดสั่งตาม PO</b>
      {s.po_no && <div>เลขที่ PO ลูกค้า: <b>{s.po_no}</b></div>}
      <ul className="po-rows">
        {orders.filter((o) => o.order_qty != null).map((o) => {
          const left = o.order_qty - o.shipped;
          return (
            <li key={o.id}>
              {o.name} — สั่ง <b>{num(o.order_qty)}</b> · ส่งแล้ว {num(o.shipped)} · {' '}
              {left > 0 ? <span className="tag ok">เหลือ {num(left)} {o.unit}</span>
                : left === 0 ? <span className="tag ok">ส่งครบแล้ว</span>
                  : <span className="tag void">เกินยอดสั่ง {num(-left)} {o.unit}</span>}
            </li>
          );
        })}
      </ul>
      <WriteOnly><button type="button" className="btn outline small" onClick={() => setOpen(true)}><Icon name="edit" /> แก้ยอดสั่ง</button></WriteOnly>
    </div>
  );
}

export default function DocDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { api } = useAdmin();
  const { data: s, error, loading, reload } = useApi('/api/admin/sales/' + id);
  const [copy, setCopy] = useState('ต้นฉบับ');
  const [voiding, setVoiding] = useState(false);
  const [sending, setSending] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [edited, setEdited] = useState(false);
  const [newCerts, setNewCerts] = useState(0);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { const sp = new URLSearchParams(window.location.search); setIsNew(sp.get('new') === '1'); setEdited(sp.get('edited') === '1'); setNewCerts(Number(sp.get('certs')) || 0); }, [id]);

  const isQuote = s?.doc_type === 'quote';
  // ลูกค้าสั่งแล้ว = เปิด PO หรือออกใบกำกับ (งวด) แล้ว → ราคาล็อก ไม่ต้องเตือนหมดอายุยืนราคา
  const ordered = !!s?.po_no || (s?.invoices?.length > 0);
  return (
    <Loading error={error} loading={loading}>
      {s && (
        <div className="doc-detail">
          <div className="no-print">
            {isNew && <div className="msg ok">✓ ออก{docTitle(s).label} {s.doc_no} เรียบร้อย{isQuote ? '' : ' และตัดสต็อกแล้ว'}</div>}
            {edited && <div className="msg ok">✓ บันทึกการแก้ไข {s.doc_no} แล้ว</div>}
            {newCerts > 0 && <div className="msg ok">✓ ออกใบ Cer {newCerts} ใบ (ชนิดละ 1 ใบ) — ดู/แก้ไขแต่ละใบได้จากปุ่มด้านล่าง</div>}
            <Msg msg={msg} />
            <div className="adm-head">
              <div>
                <div className="back-nav"><Link className="text-link" href={'/admin/sales' + (isQuote ? '?type=quote' : '')}>← {isQuote ? 'ใบเสนอราคา' : 'ใบกำกับภาษี'}ทั้งหมด</Link><DocNav nav={s.nav} base="/admin/sales/" /></div>
                <h1>{s.doc_no} {s.status === 'void' && <span className="tag void">ยกเลิกแล้ว</span>}</h1>
                {s.created_by_name && <p className="muted">ออกโดย {s.created_by_name}{s.created_at ? ' · ' + when(s.created_at) : ''}</p>}
                {s.status === 'void' && <p className="muted">เหตุผล: {s.void_reason}</p>}
                {s.status === 'active' && priceValidUntil(s) && (
                  ordered
                    ? <p className="muted"><span className="tag ok">ยืนยันราคาแล้ว</span> ลูกค้าสั่งแล้ว — ราคาล็อกตามใบนี้</p>
                    : <p className="muted">ยืนราคาถึง {slashDate(priceValidUntil(s))}{priceValidUntil(s) < todayISO() && <span className="tag void">หมดอายุยืนราคาแล้ว</span>}</p>
                )}
                {s.ref && <p className="muted">ออกจากใบเสนอราคา <Link className="docref" href={'/admin/sales/' + s.ref.id}>{s.ref.doc_no}</Link>{s.po?.no ? <> · PO {s.po.no}</> : ''}</p>}
                {!isQuote && s.status === 'active' && (() => {
                  const owe = Number(s.total) - Number(s.paid || 0);
                  const rcs = (s.receipts || []).filter((x) => x.status === 'active');
                  return (
                    <p className="muted">
                      {owe <= 0 ? <span className="tag ok">ชำระครบแล้ว</span> : Number(s.paid) > 0 ? <>ชำระแล้ว ฿{baht(s.paid)} · <b>ค้าง ฿{baht(owe)}</b></> : <b>ค้างชำระ ฿{baht(owe)}</b>}
                      {rcs.length > 0 && <> · ใบเสร็จ {rcs.map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link className="docref" href={'/admin/receipts/' + x.id}>{x.doc_no}</Link></span>)}</>}
                      {(s.certs || []).some((x) => x.status === 'active') && <> · ใบ Cer {s.certs.filter((x) => x.status === 'active').map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link className="docref" href={'/admin/certs/' + x.id}>{x.cert_no}</Link></span>)}</>}
                    </p>
                  );
                })()}
                {s.invoices?.length > 0 && (() => {
                  // ส่งหลายงวด: แต่ละงวดออกใบกำกับแยก (รวมจำนวนได้เมื่อทุกงวดหน่วยเดียวกัน)
                  const units = [...new Set(s.invoices.map((v) => v.unit || ''))];
                  const sumQty = units.length === 1 && units[0] ? s.invoices.reduce((n, v) => n + Number(v.qty || 0), 0) : null;
                  return (
                    <div className="muted lots">
                      <b>ส่งแล้ว {s.invoices.length} งวด{sumQty != null ? ` · รวม ${num(sumQty)} ${units[0]}` : ''}</b>
                      <ol>
                        {s.invoices.map((v) => (
                          <li key={v.id}><Link className="docref" href={'/admin/sales/' + v.id}>{v.doc_no}</Link> · {slashDate(v.doc_date)}{v.qty != null ? ` · ${num(v.qty)} ${v.unit || ''}` : ''} · ฿{baht(v.total)}</li>
                        ))}
                      </ol>
                    </div>
                  );
                })()}
                {isQuote && s.status === 'active' && <PoTracker s={s} reload={reload} />}
              </div>
              <div className="adm-head-actions doc-actions">
                {/* ขั้นต่อไปที่ทำบ่อยที่สุดอยู่หน้าสุด (มือถือ = ปุ่มเต็มแถวบนสุด) */}
                <WriteOnly>{isQuote && s.status === 'active' && (
                  <Link className="btn main" href={'/admin/sales/new?type=invoice&from=' + s.id}><Icon name="doc" /> {s.invoices?.length ? 'ส่งงวดถัดไป → ออกใบกำกับอีกใบ' : 'ลูกค้าสั่ง → ออกใบกำกับ'}</Link>
                )}
                {!isQuote && s.status === 'active' && Number(s.total) - Number(s.paid || 0) > 0 && (
                  <Link className="btn main" href={'/admin/receipts/new?invoice=' + s.id}><Icon name="receipt" /> ออกใบเสร็จ</Link>
                )}</WriteOnly>
                {s.status === 'active' && <button className="btn" onClick={() => setSending(true)}><Icon name="send" /> ส่ง / PDF</button>}
                <WriteOnly>{isQuote && s.status === 'active' && !s.converted && (
                  <Link className="btn outline" href={'/admin/sales/new?edit=' + s.id}><Icon name="edit" /> แก้ไขราคา</Link>
                )}</WriteOnly>
                {!isQuote && s.status === 'active' && (() => {
                  // มีใบ Cer แล้ว: เปิดใบเดิม (กดซ้ำจะได้เลขใหม่) — ออกเพิ่มต้องยืนยันก่อน
                  const active = (s.certs || []).filter((x) => x.status === 'active');
                  if (!active.length) return <WriteOnly><Link className="btn outline" href={'/admin/certs/new?sale=' + s.id}><Icon name="cert" /> ออกใบ Cer</Link></WriteOnly>;
                  return <>
                    {active.map((x) => <Link key={x.id} className="btn outline" href={'/admin/certs/' + x.id}><Icon name="cert" /> ดูใบ Cer {x.cert_no}</Link>)}
                    <WriteOnly><Link className="btn outline small" href={'/admin/certs/new?sale=' + s.id}
                      onClick={(e) => { if (!confirm(`ใบกำกับนี้มีใบ Cer ${active.map((x) => x.cert_no).join(', ')} แล้ว
ออกใบ Cer ใบใหม่ (เลขใหม่) เพิ่มอีกใบ?

ถ้าจะแก้ใบเดิม ให้กด "ดูใบ Cer" แล้วกดแก้ไข`)) e.preventDefault(); }}>
                      + ออกใบ Cer เพิ่ม</Link></WriteOnly>
                  </>;
                })()}
                <WriteOnly><Link className="btn outline" href={'/admin/sales/new?copy=' + s.id}><Icon name="copy" /> คัดลอกเป็นใบใหม่</Link></WriteOnly>
                <button className="btn outline" onClick={() => printDoc('doc-pages')}><Icon name="print" /> พิมพ์</button>
                <div className="seg" role="tablist" aria-label="ฉบับที่พิมพ์">
                  {['ต้นฉบับ', 'สำเนา'].map((c) => <button key={c} type="button" aria-selected={copy === c} onClick={() => setCopy(c)}>{c}</button>)}
                </div>
                <WriteOnly>{s.status === 'active' && <button className="btn outline danger-o" onClick={() => setVoiding(true)}>ยกเลิก</button>}</WriteOnly>
              </div>
            </div>
          </div>
          <DocPreview id="doc-pages"><DocSheet s={s} copy={copy} /></DocPreview>
          {sending && <SendDoc s={s} copy={copy} containerId="doc-pages" onClose={() => setSending(false)} />}
          {voiding && <VoidForm sale={s} onClose={() => setVoiding(false)} onDone={() => { setVoiding(false); reload(); }} />}
        </div>
      )}
    </Loading>
  );
}
