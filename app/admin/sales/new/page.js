'use client';
import ReviewDialog from '@/components/admin/ReviewDialog';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Msg, PageHead, Field, ChoiceInput, TERM_CHOICES, isDesktop } from '@/components/admin/ui';
import { baht, bahtText, num, todayISO } from '@/lib/format';
import { DOC_TYPES, dueDate, slashDate, fmtTaxId, priceValidUntil } from '@/lib/docs';
import Icon from '@/components/admin/Icon';

const QUOTE_NOTE = '*บริการส่งขั้นต่ำ 200 ตัวขึ้นไป*';
const newLine = () => ({ key: Math.random(), item_id: '', name: '', qty: '1', unit: '', unit_price: '', discount_pct: '' });
const toNum = (v) => { const n = Number(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
// จำนวน: ตัวเลข + ทศนิยมไม่เกิน 2 ตำแหน่ง
const cleanQty = (v) => (v.replace(/[^0-9.]/g, '').match(/^\d*(\.\d{0,2})?/) || [''])[0];
const grossSatang = (l) => Math.round(toNum(l.qty) * Math.round(toNum(l.unit_price) * 100));
const lineAmt = (l) => {
  const discount = Math.min(100, Math.round(toNum(l.discount_pct) * 100) / 100);
  return Math.round(grossSatang(l) * (100 - discount) / 100) / 100;
};

export default function NewDoc() {
  const router = useRouter();
  const { api, user } = useAdmin();
  const items = useApi('/api/admin/items');
  const meta = useApi('/api/admin/customers');
  const [copyOf, setCopyOf] = useState(null);
  const [editOf, setEditOf] = useState(null);
  const [lead, setLead] = useState(null);
  const [fromQuote, setFromQuote] = useState(null); // ออกใบกำกับจากใบเสนอราคา
  const [unitOnly, setUnitOnly] = useState(true); // ใบเสนอราคา: เสนอราคาต่อหน่วย
  const [type, setType] = useState('quote');
  const [docDate, setDocDate] = useState(todayISO());
  const [head, setHead] = useState({ subject: '', attention: '', price_valid: '7 วัน', payment_term: '', delivery: '', reference: '' });
  const [cust, setCust] = useState({ name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '' });
  const [lines, setLines] = useState([newLine()]);
  const [vat, setVat] = useState(true);
  const [withCert, setWithCert] = useState(true); // ใบกำกับ: ออกใบ Cer ต่อเลย (ส่งมอบพร้อมกัน)
  const [note, setNote] = useState(QUOTE_NOTE);
  const [msg, setMsg] = useState(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);

  // คอม: เปิดหน้ามาพิมพ์ค้นหาลูกค้าได้เลย · มือถือ: ไม่ focus (ไม่ให้คีย์บอร์ดเด้ง/หน้าเลื่อนหนี)
  const custRef = useRef(null);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (!sp.get('edit') && !sp.get('from') && isDesktop()) custRef.current?.focus();
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('type');
    if (t === 'invoice') { setType('invoice'); setNote(''); }
    // คัดลอกจากเอกสารเดิม (?copy=ID) = เลขที่ใหม่ วันที่วันนี้ · แก้ไขใบเสนอราคา (?edit=ID) = เลขที่เดิม
    const copyId = Number(sp.get('copy'));
    const eid = Number(sp.get('edit'));
    const leadId = Number(sp.get('lead'));
    const custId = Number(sp.get('customer'));
    if (custId) {
      api('/api/admin/customers/' + custId).then(pickCustomer).catch(() => {});
    }
    if (leadId) {
      api('/api/admin/leads/' + leadId).then((l) => {
        setLead(l);
        setType('quote');
        setHead((h) => ({ ...h, attention: 'คุณ' + l.name }));
        setCust((c) => ({ ...c, name: l.company || l.name, phone: l.phone || '' }));
        setManual(true);
      }).catch((e) => setMsg({ kind: 'err', text: 'โหลดคำขอไม่สำเร็จ: ' + e.message }));
    }
    // ออกใบกำกับจากใบเสนอราคา (?from=ID): ราคาตามที่เสนอ ใส่จำนวนที่ลูกค้าสั่งจริง
    const fromId = Number(sp.get('from'));
    if (copyId || eid || fromId) {
      api('/api/admin/sales/' + (eid || copyId || fromId)).then((s) => {
        if (eid) { setEditOf(s); setDocDate(s.doc_date); } else if (fromId) setFromQuote(s); else setCopyOf(s.doc_no);
        if (fromId) setType('invoice'); else if (!t) setType(s.doc_type);
        setUnitOnly(!!s.unit_only);
        setHead({ subject: s.subject || '', attention: s.attention || '', price_valid: s.price_valid || '', payment_term: s.payment_term || '', delivery: s.delivery || '', reference: fromId ? s.doc_no : '' });
        setCust({ id: s.customer_id || undefined, name: s.cust_name, tax_id: s.cust_tax_id || '', branch: s.cust_branch || '', address: s.cust_address || '', phone: s.cust_phone || '' });
        setVat(Number(s.vat_rate) > 0);
        setNote(fromId && s.note === QUOTE_NOTE ? '' : s.note || '');
        // ยอดสั่งตาม PO (ถ้าตั้งไว้) ไว้โชว์ยอดคงเหลือตอนออกใบกำกับงวดถัดไป
        const ordMap = Object.fromEntries((s.orders || []).map((o) => [o.id, o]));
        setLines(s.lines.map((l) => {
          const o = fromId ? ordMap[l.id] : null;
          return {
            key: Math.random(), item_id: l.item_id ? String(l.item_id) : '', name: l.name, unit: l.unit || '',
            // ใบเสนอราคาแบบราคาต่อหน่วย: เว้นจำนวนว่างไว้ให้ใส่ยอดที่ลูกค้าสั่ง
            qty: fromId && s.unit_only ? '' : String(Number(l.qty)),
            unit_price: String(Number(l.unit_price)), discount_pct: Number(l.discount_pct) ? String(Number(l.discount_pct)) : '',
            po: o && o.order_qty != null ? { order: o.order_qty, shipped: o.shipped } : null,
          };
        }));
      }).catch((e) => setMsg({ kind: 'err', text: 'โหลดเอกสารไม่สำเร็จ: ' + e.message }));
    }
  }, [api]);

  // พนักงานขายบนเอกสาร = คนที่ออก (แก้ใบเสนอราคา = คงคนเดิม)
  const seller = editOf?.salesperson ? { name: editOf.salesperson, phone: editOf.sales_phone } : user;

  const isQuote = type === 'quote';
  // เปิดจากใบเสนอราคาที่ถูกยกเลิก / แก้ใบที่ยกเลิกแล้ว = บันทึกไม่ได้ (บอกตั้งแต่เปิดหน้า ไม่ต้องรอกดบันทึก)
  const blockedBy = fromQuote?.status === 'void' ? `ใบเสนอราคา ${fromQuote.doc_no} ถูกยกเลิกแล้ว ออกใบกำกับจากใบนี้ไม่ได้ — กด “คัดลอกเป็นใบใหม่” ในใบนั้นเพื่อเริ่มชุดใหม่`
    : editOf?.status === 'void' ? `ใบเสนอราคา ${editOf.doc_no} ถูกยกเลิกแล้ว แก้ไขไม่ได้` : '';
  const stock = items.data || [];
  const byId = useMemo(() => Object.fromEntries(stock.map((it) => [String(it.id), it])), [stock]);
  const customers = meta.data?.customers || [];
  const setH = (k) => (e) => setHead({ ...head, [k]: e.target.value });

  function switchType(t) {
    setType(t);
    if (t === 'quote' && !note) setNote(QUOTE_NOTE);
    if (t === 'invoice' && note === QUOTE_NOTE) setNote('');
  }
  // เลือกลูกค้าจากรายชื่อ: เติมข้อมูล + ผู้ติดต่อ + เครดิต + เซลล์ประจำ ให้อัตโนมัติ
  function pickCustomer(c) {
    setCust({ id: c.id, name: c.name, tax_id: c.tax_id || '', branch: c.branch || '', address: c.address || '', phone: c.phone || '' });
    setHead((h) => ({ ...h, attention: c.contact || h.attention, payment_term: c.payment_term || h.payment_term }));
    setManual(false);
    setCustQ('');
  }
  const [manual, setManual] = useState(false);
  const [custQ, setCustQ] = useState('');
  const custHits = useMemo(() => {
    const s = custQ.trim().toLowerCase();
    if (!s) return customers.slice(0, 6);
    const d = s.replace(/\D/g, '');
    return customers.filter((c) => [c.name, c.contact, c.phone].some((v) => (v || '').toLowerCase().includes(s)) || (d.length >= 3 && (c.tax_id || '').includes(d))).slice(0, 8);
  }, [customers, custQ]);
  function setLine(i, patch) {
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }
  function pickItem(i, id) {
    const it = byId[id];
    setLine(i, it ? { item_id: id, name: it.name, unit: it.unit, unit_price: Number(it.price) ? String(Number(it.price)) : '' } : { item_id: '', name: '', unit: '' });
  }

  // ใบเสนอราคาแบบราคาต่อหน่วย: ไม่ใส่จำนวน (คิดเป็น 1 หน่วย) ไม่แสดงยอดรวม
  const uo = isQuote && unitOnly;
  const qtyOf = (l) => (uo ? '1' : l.qty);
  const gross = lines.reduce((s, l) => s + grossSatang({ ...l, qty: qtyOf(l) }), 0) / 100;
  const sub = lines.reduce((s, l) => s + Math.round(lineAmt({ ...l, qty: qtyOf(l) }) * 100), 0) / 100;
  const vatAmt = vat ? Math.round(Math.round(sub * 100) * 7 / 100) / 100 : 0;
  const total = sub + vatAmt;
  const taxDigits = cust.tax_id.replace(/\D/g, '');

  function submit(e) {
    e.preventDefault();
    if (busy || review) return;
    setMsg(null);
    if (!cust.name.trim()) return setMsg({ kind: 'err', text: 'กรุณาเลือกลูกค้า หรือกด “ลูกค้าใหม่ (กรอกเอง)”' });
    if (!isQuote) {
      for (const [i, l] of lines.entries()) {
        const it = byId[l.item_id];
        if (it?.track_stock && toNum(l.qty) > it.qty) return setMsg({ kind: 'err', text: `บรรทัดที่ ${i + 1}: สต็อก “${it.name}” เหลือแค่ ${num(it.qty)} ${it.unit}` });
      }
    }
    if (blockedBy || sub <= 0) return;
    if (lines.some((l) => toNum(qtyOf(l)) <= 0 || toNum(l.discount_pct) > 100)) {
      return setMsg({ kind: 'err', text: 'ตรวจสอบจำนวนและส่วนลดแต่ละรายการ' });
    }
    setReview(true);
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const s = await api(editOf ? '/api/admin/sales/' + editOf.id : '/api/admin/sales', {
        method: editOf ? 'PUT' : 'POST',
        body: {
          type, doc_date: docDate, vat, note, ...head,
          reference: isQuote ? '' : head.reference,
          unit_only: uo,
          ref_id: fromQuote?.id || null,
          customer: { ...cust, tax_id: taxDigits },
          lines: lines.filter((l) => l.item_id || l.name).map((l) => ({
            item_id: l.item_id || null, name: l.name, qty: toNum(qtyOf(l)), unit: l.unit,
            unit_price: toNum(l.unit_price), discount_pct: toNum(l.discount_pct),
          })),
        },
      });
      if (lead) await api('/api/admin/leads/' + lead.id, { method: 'PATCH', body: { status: 'quoted', sale_id: s.id } }).catch(() => {});
      // ใบกำกับ + ติ๊ก "ออกใบ Cer ต่อเลย" = ไปหน้าใบ Cer ที่เติมข้อมูลจากใบกำกับนี้ให้
      if (!isQuote && withCert) router.push('/admin/certs/new?sale=' + s.id);
      else router.push('/admin/sales/' + s.id + (editOf ? '?edited=1' : '?new=1'));
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setReview(false);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <PageHead
        title={editOf ? 'แก้ไขใบเสนอราคา ' + editOf.doc_no : fromQuote ? 'ออกใบกำกับภาษีจาก ' + fromQuote.doc_no : 'ออก' + DOC_TYPES[type].label}
        sub={editOf ? 'แก้ราคาหรือรายละเอียดได้ เลขที่เอกสารเดิม'
          : fromQuote ? (fromQuote.invoices?.length ? `งวดที่ ${fromQuote.invoices.length + 1} (ส่งไปแล้ว ${fromQuote.invoices.length} งวด) — ` : '') + 'ราคาตามใบเสนอราคา — ใส่จำนวนที่ส่งงวดนี้ ลบรายการที่ไม่ได้ส่งได้ · ลูกค้าสั่งครั้งเดียวแต่ส่งหลายงวด ออกใบกำกับแยกแต่ละงวดได้'
          : (copyOf ? `คัดลอกจาก ${copyOf} — ตรวจแล้วกดบันทึก จะได้เลขที่ใหม่ · ` : '') + (isQuote ? 'เสนอราคาต่อหน่วย ลูกค้าสั่งเมื่อไหร่ค่อยออกใบกำกับพร้อมจำนวนจริง' : 'บันทึกแล้วระบบจะออกเลขที่ให้')}>
        {!editOf && !lead && !fromQuote && (
          <div className="seg" role="tablist" aria-label="ประเภทเอกสาร">
            {Object.entries(DOC_TYPES).map(([k, v]) => <button key={k} type="button" aria-selected={type === k} onClick={() => switchType(k)}>{v.label}</button>)}
          </div>
        )}
      </PageHead>
      {fromQuote && priceValidUntil(fromQuote) && priceValidUntil(fromQuote) < todayISO() && (
        <div className="msg warn" role="alert">⚠ ใบเสนอราคา {fromQuote.doc_no} ยืนราคาถึง {slashDate(priceValidUntil(fromQuote))} — หมดอายุแล้ว ตรวจราคาให้เป็นปัจจุบันก่อนออกใบกำกับ</div>
      )}
      {blockedBy && <div className="msg err" role="alert">{blockedBy}</div>}
      {lead && (
        <div className="lead-box">
          <b>คำขอจากเว็บ #{lead.id}</b> · {lead.name}{lead.company ? ' · ' + lead.company : ''} · {lead.phone}{lead.email ? ' · ' + lead.email : ''}
          {lead.product && <div>สนใจ: {lead.product}</div>}
          {lead.detail && <div className="lead-detail">“{lead.detail}”</div>}
        </div>
      )}
      <div className="sale-grid">
        <section className="card">
          <h2 className="card-title">ข้อมูลเอกสาร</h2>
          <div className="form-grid">
            <Field label="วันที่ *" hint="ลงย้อนหลังหรือล่วงหน้าได้ (ตามวันจริง)"><input type="date" required value={docDate} onChange={(e) => setDocDate(e.target.value)} /></Field>
            <div className="fld">
              <span>พนักงานขาย</span>
              <div className="seller-box">{seller.name}{seller.phone ? ' · ' + seller.phone : ''}</div>
              <small>
                {editOf ? 'คนที่ออกใบนี้ครั้งแรก' : 'คุณเป็นผู้ออกเอกสารนี้'}
                {seller.phone ? ' — เบอร์นี้ขึ้นบนหัวเอกสารเป็น “ฝ่ายขาย”' : !editOf && <> — ยังไม่มีเบอร์ฝ่ายขาย <Link className="text-link" href="/admin/account">ใส่เบอร์ที่บัญชีของฉัน</Link></>}
              </small>
            </div>
            {isQuote && <Field label="เรื่อง / Subject" wide><input value={head.subject} onChange={setH('subject')} placeholder="เช่น ใบเสนอปรับราคาพาเลทไม้" /></Field>}
            {!isQuote && <Field label="อ้างอิง / Reference" hint="เช่น เลขที่ใบสั่งซื้อ (PO) ของลูกค้า"><input value={head.reference} onChange={setH('reference')} placeholder="PO-xxxx" /></Field>}
            <Field label="กำหนดยืนราคา"><ChoiceInput ariaLabel="กำหนดยืนราคา" value={head.price_valid} onChange={(v) => setHead({ ...head, price_valid: v })} options={TERM_CHOICES.price} placeholder="เช่น 20 วัน" /></Field>
            <Field label="ชำระภายใน" hint={!isQuote && dueDate(docDate, head.payment_term) ? 'ครบกำหนดชำระ ' + slashDate(dueDate(docDate, head.payment_term)) : ''}>
              <ChoiceInput ariaLabel="ชำระภายใน" value={head.payment_term} onChange={(v) => setHead({ ...head, payment_term: v })} options={TERM_CHOICES.payment} placeholder="เช่น 120 วัน" />
            </Field>
            <Field label="กำหนดส่งสินค้า"><ChoiceInput ariaLabel="กำหนดส่งสินค้า" value={head.delivery} onChange={(v) => setHead({ ...head, delivery: v })} options={TERM_CHOICES.delivery} placeholder="เช่น ส่งภายในวันที่ 15" /></Field>
          </div>
          <h2 className="card-title" style={{ marginTop: 18 }}>ลูกค้า</h2>
          {cust.name && !manual ? (
            // เลือกลูกค้าแล้ว: แสดงสรุป ไม่ต้องกรอก
            <div className="cust-card">
              <div>
                <b>{cust.name}</b>
                {cust.address && <div>{cust.address}</div>}
                <small className="muted">
                  {[cust.tax_id && 'Tax ID ' + fmtTaxId(cust.tax_id), cust.branch, cust.phone].filter(Boolean).join(' · ') || 'ยังไม่มีเลขภาษี/ที่อยู่'}
                </small>
              </div>
              <div className="row-actions">
                <button type="button" className="btn outline small" onClick={() => setManual(true)}><Icon name="edit" /> แก้</button>
                <button type="button" className="btn outline small" onClick={() => { setCust({ name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '' }); setManual(false); }}>เปลี่ยนลูกค้า</button>
              </div>
            </div>
          ) : !manual ? (
            // ยังไม่เลือก: ค้นหาจากรายชื่อลูกค้า
            <div className="cust-pick">
              <input type="search" ref={custRef} value={custQ} onChange={(e) => setCustQ(e.target.value)} placeholder="ค้นหาลูกค้า: ชื่อ ผู้ติดต่อ เบอร์โทร เลขภาษี…" aria-label="ค้นหาลูกค้า" />
              <ul className="cust-hits">
                {custHits.map((c) => (
                  <li key={c.id}><button type="button" onClick={() => pickCustomer(c)}>
                    <b>{c.name}</b>
                    <small>{[c.contact, c.phone, c.payment_term && 'เครดิต ' + c.payment_term].filter(Boolean).join(' · ') || (c.tax_id ? 'Tax ID ' + fmtTaxId(c.tax_id) : '')}</small>
                  </button></li>
                ))}
                {!custHits.length && <li className="muted none">{customers.length ? 'ไม่พบลูกค้าที่ค้นหา' : 'ยังไม่มีลูกค้าในระบบ'}</li>}
              </ul>
              <button type="button" className="btn outline small" onClick={() => { setManual(true); setCust({ ...cust, id: undefined, name: custQ.trim() }); }}><Icon name="plus" /> ลูกค้าใหม่ (กรอกเอง)</button>
            </div>
          ) : (
            // กรอกเอง (ลูกค้าใหม่ หรือแก้ข้อมูลลูกค้าที่เลือก)
            <div className="form-grid">
              <Field label="บริษัท / Company *" wide hint={cust.id ? 'แก้แล้วจะอัปเดตข้อมูลลูกค้ารายนี้ด้วย' : 'ลูกค้าใหม่จะถูกบันทึกไว้ เลือกได้ครั้งหน้า'}>
                <input required value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} placeholder="เช่น บริษัท ตัวอย่าง จำกัด (มหาชน)" />
              </Field>
              <Field label="เบอร์โทร"><input type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} /></Field>
              <Field label="สาขา" hint="สำนักงานใหญ่ หรือเลขสาขา เช่น 00001"><input value={cust.branch} onChange={(e) => setCust({ ...cust, branch: e.target.value })} /></Field>
              <Field label="ที่อยู่ / Address" wide><textarea rows={2} value={cust.address} onChange={(e) => setCust({ ...cust, address: e.target.value })} placeholder="ที่อยู่ตามที่จดทะเบียน" /></Field>
              <Field label="เลขประจำตัวผู้เสียภาษี" hint={taxDigits && taxDigits.length !== 13 ? `ต้องมี 13 หลัก (ตอนนี้ ${taxDigits.length})` : ''}>
                <input inputMode="numeric" value={cust.tax_id} onChange={(e) => setCust({ ...cust, tax_id: e.target.value })} placeholder="13 หลัก" />
              </Field>
              <div className="fld" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn outline small" onClick={() => setManual(false)}>{cust.id ? 'เสร็จ' : 'ค้นหาลูกค้าเดิมแทน'}</button>
              </div>
            </div>
          )}
          {isQuote && (
            <div className="form-grid" style={{ marginTop: 12 }}>
              <Field label="เรียน / Dear" wide><input value={head.attention} onChange={setH('attention')} placeholder="เช่น คุณลูกค้า" /></Field>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title" style={{ margin: 0 }}>รายการสินค้า</h2>
            {isQuote && (
              <label className="chk small-chk"><input type="checkbox" checked={unitOnly} onChange={(e) => setUnitOnly(e.target.checked)} /> เสนอราคาต่อหน่วย (ไม่ระบุจำนวน)</label>
            )}
          </div>
          <div className="lines">
            {lines.map((l, i) => {
              const it = byId[l.item_id];
              const over = !isQuote && it?.track_stock && toNum(l.qty) > it.qty;
              return (
                <div className="line" key={l.key}>
                  <div className="line-no">{i + 1}</div>
                  <Field label="สินค้า" wide>
                    <select value={l.item_id} onChange={(e) => pickItem(i, e.target.value)}>
                      <option value="">— พิมพ์ชื่อรายการเอง —</option>
                      {stock.map((s) => <option key={s.id} value={s.id} disabled={!isQuote && s.track_stock && s.qty <= 0}>{s.name} · ฿{baht(s.price)}{!isQuote && s.track_stock ? ` (เหลือ ${num(s.qty)} ${s.unit})` : ''}</option>)}
                    </select>
                  </Field>
                  {!l.item_id && <Field label="ชื่อรายการ *" wide><input required value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} placeholder="เช่น ค่าทำแพ็คกิ้งไม้ตามแบบ" /></Field>}
                  {uo ? (
                    <Field label="หน่วย">
                      {l.item_id
                        ? <div className="unit-static">{l.unit || '—'}</div>
                        : <input value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} placeholder="ตัว" list="unitList2" />}
                    </Field>
                  ) : (
                    <Field label={fromQuote ? 'จำนวนที่สั่ง *' : 'จำนวน *'} hint={over ? `เกินสต็อก (เหลือ ${num(it.qty)})` : l.po ? `ตาม PO สั่ง ${num(l.po.order)} · ส่งแล้ว ${num(l.po.shipped)} · เหลือ ${num(l.po.order - l.po.shipped)}` : ''}>
                      <div className={'qty-unit' + (fromQuote && !l.qty ? ' need' : '')}>
                        <input required inputMode="decimal" aria-label="จำนวน" className={over ? 'bad' : ''} value={l.qty} onChange={(e) => setLine(i, { qty: cleanQty(e.target.value) })} placeholder={fromQuote ? 'กี่ตัว?' : ''} autoFocus={!!fromQuote && i === 0 && isDesktop()} />
                        {l.item_id
                          ? <span className="unit-tag">{l.unit}</span>
                          : <input aria-label="หน่วย" className="unit-in" value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} placeholder="ตัว" list="unitList2" />}
                      </div>
                    </Field>
                  )}
                  <Field label="ราคา/หน่วย *"><input required inputMode="decimal" value={l.unit_price} onChange={(e) => setLine(i, { unit_price: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="0.00" /></Field>
                  <Field label="ส่วนลด %"><input inputMode="decimal" value={l.discount_pct} onChange={(e) => setLine(i, { discount_pct: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="0" /></Field>
                  <div className="line-amt"><small>{uo ? 'สุทธิ/หน่วย' : 'จำนวนเงิน'}</small><b>{baht(lineAmt({ ...l, qty: qtyOf(l) }))}</b></div>
                  {lines.length > 1 && <button type="button" className="ib del line-del" aria-label={'ลบบรรทัดที่ ' + (i + 1)} onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>}
                </div>
              );
            })}
          </div>
          <button type="button" className="btn outline small" onClick={() => setLines([...lines, newLine()])}>+ เพิ่มรายการ</button>

          <div className="totals">
            <label className="chk"><input type="checkbox" checked={vat} onChange={(e) => setVat(e.target.checked)} /> {uo ? 'ราคายังไม่รวม VAT 7% (คิดตอนออกใบกำกับ)' : 'คิดภาษีมูลค่าเพิ่ม 7%'}</label>
            {uo ? (
              <p className="muted" style={{ margin: '8px 0 0' }}>ใบเสนอราคาแบบราคาต่อหน่วยไม่มียอดรวม — ยอดเงินคำนวณตอนออกใบกำกับตามจำนวนที่ลูกค้าสั่งจริง</p>
            ) : <>
            <dl>
              <dt>รวมราคาสินค้า</dt><dd>{baht(gross)}</dd>
              <dt>ส่วนลด</dt><dd>{baht(gross - sub)}</dd>
              <dt>หลังหักส่วนลด</dt><dd>{baht(sub)}</dd>
              <dt>ภาษีมูลค่าเพิ่ม {vat ? '7%' : '(ไม่คิด)'}</dt><dd>{baht(vatAmt)}</dd>
              <dt className="grand">จำนวนเงินรวม</dt><dd className="grand">฿{baht(total)}</dd>
            </dl>
            <p className="baht-text">({bahtText(total)})</p>
            </>}
          </div>
          <Field label="หมายเหตุ / Remarks (แสดงบนเอกสาร)" wide><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <Msg msg={msg} />
          {!isQuote && (
            <label className="chk with-cert">
              <input type="checkbox" checked={withCert} onChange={(e) => setWithCert(e.target.checked)} />
              ออกใบ Cer (ISPM 15) ต่อเลย — ส่งมอบลูกค้าพร้อมใบกำกับ
            </label>
          )}
          <div className="bar">
            <span className="spacer" />
            <button type="button" className="btn outline" onClick={() => router.back()}>ยกเลิก</button>
            <button className="btn" disabled={busy || sub <= 0 || !!blockedBy}>ตรวจสอบก่อนบันทึก →</button>
          </div>
        </section>
      </div>
      <datalist id="unitList2">{['ตัว', 'แผ่น', 'ท่อน', 'ชิ้น', 'ชุด', 'ใบ', 'งาน'].map((u) => <option key={u} value={u} />)}</datalist>
      {review && (
        <ReviewDialog title={editOf ? 'ทวนการแก้ไข ' + editOf.doc_no : isQuote ? 'ทวนใบเสนอราคา' : vat ? 'ทวนใบกำกับภาษี' : 'ทวนใบส่งของ / ใบแจ้งหนี้'}
          action={editOf ? 'ยืนยันการแก้ไข' : 'ยืนยันออกเอกสาร'} busy={busy} onBack={() => setReview(false)} onConfirm={save}>
          <b>{cust.name}</b> · {slashDate(docDate)}
          <div>{taxDigits ? 'เลขผู้เสียภาษี ' + fmtTaxId(taxDigits) : 'ไม่ระบุเลขผู้เสียภาษี'} {cust.branch}</div>
          <div>{cust.address}</div>
          <p>การชำระเงิน {head.payment_term || 'ไม่ระบุ'} {head.reference && !isQuote && ' · PO ' + head.reference}</p>
          {lines.map((l, i) => (
            <div className="review-line" key={l.key}>
              <div>{i + 1}. {l.name}<small className="sub-note">
                {uo ? 'ต่อหน่วย' : num(toNum(l.qty)) + ' ' + l.unit} × ฿{baht(toNum(l.unit_price))}
                {toNum(l.discount_pct) > 0 && ' · ลด ' + l.discount_pct + '%'}
              </small></div>
              <b>฿{baht(lineAmt({ ...l, qty: qtyOf(l) }))}</b>
            </div>
          ))}
          {uo ? <p>เสนอราคาต่อหน่วย · {vat ? 'ราคายังไม่รวม VAT 7%' : 'ไม่คิด VAT'}</p> : <>
            <div className="review-line">ยอดก่อนภาษี<b>฿{baht(sub)}</b></div>
            <div className="review-line">{vat ? 'VAT 7%' : 'ไม่คิด VAT'}<b>฿{baht(vatAmt)}</b></div>
            <div className="review-line final">ยอดสุทธิ<b>฿{baht(total)}</b></div>
          </>}
          {note && <p>{note}</p>}
          {!isQuote && <small>เมื่อยืนยัน ระบบจะตัดสต็อกสินค้าที่เปิดนับไว้{withCert && ' และเปิดหน้าสร้างใบ Cer'}</small>}
        </ReviewDialog>
      )}
    </form>
  );
}
