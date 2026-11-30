'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Msg, PageHead, Field } from '@/components/admin/ui';
import { baht, bahtText, num, todayISO } from '@/lib/format';
import { DOC_TYPES, dueDate, slashDate } from '@/lib/docs';

const SELLER_KEY = 'innoSeller';
const QUOTE_NOTE = '*บริการส่งขั้นต่ำ 50 ตัวขึ้นไป*';
const newLine = () => ({ key: Math.random(), item_id: '', name: '', qty: '1', unit: '', unit_price: '', discount_pct: '' });
const toNum = (v) => { const n = Number(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
const lineAmt = (l) => Math.round(toNum(l.qty) * toNum(l.unit_price) * (100 - Math.min(100, toNum(l.discount_pct)))) / 100;

export default function NewDoc() {
  const router = useRouter();
  const { api } = useAdmin();
  const items = useApi('/api/admin/items');
  const meta = useApi('/api/admin/customers');
  const team = useApi('/api/admin/salespeople');
  const [copyOf, setCopyOf] = useState(null);
  const [editOf, setEditOf] = useState(null);
  const [lead, setLead] = useState(null);
  const [fromQuote, setFromQuote] = useState(null); // ออกใบกำกับจากใบเสนอราคา
  const [unitOnly, setUnitOnly] = useState(true); // ใบเสนอราคา: เสนอราคาต่อหน่วย
  const [type, setType] = useState('quote');
  const [docDate, setDocDate] = useState(todayISO());
  const [seller, setSeller] = useState('');
  const [head, setHead] = useState({ subject: '', attention: '', price_valid: '7 วัน', payment_term: '', delivery: '', reference: '' });
  const [cust, setCust] = useState({ name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '' });
  const [lines, setLines] = useState([newLine()]);
  const [vat, setVat] = useState(true);
  const [note, setNote] = useState(QUOTE_NOTE);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try { setSeller(localStorage.getItem(SELLER_KEY) || ''); } catch {}
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('type');
    if (t === 'invoice') { setType('invoice'); setNote(''); }
    // คัดลอกจากเอกสารเดิม (?copy=ID) = เลขที่ใหม่ วันที่วันนี้ · แก้ไขใบเสนอราคา (?edit=ID) = เลขที่เดิม
    const copyId = Number(sp.get('copy'));
    const eid = Number(sp.get('edit'));
    const leadId = Number(sp.get('lead'));
    const custId = Number(sp.get('customer'));
    if (custId) {
      api('/api/admin/customers/' + custId).then((c) => {
        setCust({ name: c.name, tax_id: c.tax_id || '', branch: c.branch || '', address: c.address || '', phone: c.phone || '' });
      }).catch(() => {});
    }
    if (leadId) {
      api('/api/admin/leads/' + leadId).then((l) => {
        setLead(l);
        setType('quote');
        setHead((h) => ({ ...h, attention: 'คุณ' + l.name }));
        setCust((c) => ({ ...c, name: l.company || l.name, phone: l.phone || '' }));
      }).catch((e) => setMsg({ kind: 'err', text: 'โหลดคำขอไม่สำเร็จ: ' + e.message }));
    }
    // ออกใบกำกับจากใบเสนอราคา (?from=ID): ราคาตามที่เสนอ ใส่จำนวนที่ลูกค้าสั่งจริง
    const fromId = Number(sp.get('from'));
    if (copyId || eid || fromId) {
      api('/api/admin/sales/' + (eid || copyId || fromId)).then((s) => {
        if (eid) { setEditOf(s); setDocDate(s.doc_date); } else if (fromId) setFromQuote(s); else setCopyOf(s.doc_no);
        if (fromId) setType('invoice'); else if (!t) setType(s.doc_type);
        setUnitOnly(!!s.unit_only);
        setSeller(s.salesperson || '');
        setHead({ subject: s.subject || '', attention: s.attention || '', price_valid: s.price_valid || '', payment_term: s.payment_term || '', delivery: s.delivery || '', reference: fromId ? s.doc_no : '' });
        setCust({ name: s.cust_name, tax_id: s.cust_tax_id || '', branch: s.cust_branch || '', address: s.cust_address || '', phone: s.cust_phone || '' });
        setVat(Number(s.vat_rate) > 0);
        setNote(fromId && s.note === QUOTE_NOTE ? '' : s.note || '');
        setLines(s.lines.map((l) => ({
          key: Math.random(), item_id: l.item_id ? String(l.item_id) : '', name: l.name, unit: l.unit || '',
          // ใบเสนอราคาแบบราคาต่อหน่วย: เว้นจำนวนว่างไว้ให้ใส่ยอดที่ลูกค้าสั่ง
          qty: fromId && s.unit_only ? '' : String(l.qty),
          unit_price: String(Number(l.unit_price)), discount_pct: Number(l.discount_pct) ? String(Number(l.discount_pct)) : '',
        })));
      }).catch((e) => setMsg({ kind: 'err', text: 'โหลดเอกสารไม่สำเร็จ: ' + e.message }));
    }
  }, [api]);

  const sellers = (team.data || []).filter((p) => p.active || p.name === seller);
  const sellerPhone = (team.data || []).find((p) => p.name === seller)?.phone || '';

  const isQuote = type === 'quote';
  const stock = items.data || [];
  const byId = useMemo(() => Object.fromEntries(stock.map((it) => [String(it.id), it])), [stock]);
  const customers = meta.data?.customers || [];
  const setH = (k) => (e) => setHead({ ...head, [k]: e.target.value });

  function switchType(t) {
    setType(t);
    if (t === 'quote' && !note) setNote(QUOTE_NOTE);
    if (t === 'invoice' && note === QUOTE_NOTE) setNote('');
  }
  function setCustName(name) {
    const hit = customers.find((c) => c.name === name);
    setCust(hit ? { name: hit.name, tax_id: hit.tax_id || '', branch: hit.branch || '', address: hit.address || '', phone: hit.phone || '' } : { ...cust, name });
  }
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
  const gross = lines.reduce((s, l) => s + Math.round(toNum(qtyOf(l)) * toNum(l.unit_price) * 100), 0) / 100;
  const sub = lines.reduce((s, l) => s + Math.round(lineAmt({ ...l, qty: qtyOf(l) }) * 100), 0) / 100;
  const vatAmt = vat ? Math.round(sub * 7) / 100 : 0;
  const total = sub + vatAmt;
  const taxDigits = cust.tax_id.replace(/\D/g, '');

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (!isQuote) {
      for (const [i, l] of lines.entries()) {
        const it = byId[l.item_id];
        if (it?.track_stock && toNum(l.qty) > it.qty) return setMsg({ kind: 'err', text: `บรรทัดที่ ${i + 1}: สต็อก “${it.name}” เหลือแค่ ${num(it.qty)} ${it.unit}` });
      }
    }
    setBusy(true);
    try {
      try { localStorage.setItem(SELLER_KEY, seller); } catch {}
      const s = await api(editOf ? '/api/admin/sales/' + editOf.id : '/api/admin/sales', {
        method: editOf ? 'PUT' : 'POST',
        body: {
          type, doc_date: docDate, salesperson: seller, sales_phone: sellerPhone, vat, note, ...head,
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
      router.push('/admin/sales/' + s.id + (editOf ? '?edited=1' : '?new=1'));
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <PageHead
        title={editOf ? 'แก้ไขใบเสนอราคา ' + editOf.doc_no : fromQuote ? 'ออกใบกำกับภาษีจาก ' + fromQuote.doc_no : 'ออก' + DOC_TYPES[type].label}
        sub={editOf ? 'แก้ราคาหรือรายละเอียดได้ เลขที่เอกสารเดิม'
          : fromQuote ? 'ราคาตามใบเสนอราคา — ใส่จำนวนที่ลูกค้าสั่งจริง ลบรายการที่ไม่ได้สั่งได้ (ออกได้หลายครั้งจากใบเสนอราคาเดียว)'
          : (copyOf ? `คัดลอกจาก ${copyOf} — ตรวจแล้วกดบันทึก จะได้เลขที่ใหม่ · ` : '') + (isQuote ? 'เสนอราคาต่อหน่วย ลูกค้าสั่งเมื่อไหร่ค่อยออกใบกำกับพร้อมจำนวนจริง' : 'บันทึกแล้วระบบจะออกเลขที่ให้')}>
        {!editOf && !lead && !fromQuote && (
          <div className="seg" role="tablist" aria-label="ประเภทเอกสาร">
            {Object.entries(DOC_TYPES).map(([k, v]) => <button key={k} type="button" aria-selected={type === k} onClick={() => switchType(k)}>{v.label}</button>)}
          </div>
        )}
      </PageHead>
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
            <Field label="วันที่ *"><input type="date" required value={docDate} max={todayISO()} onChange={(e) => setDocDate(e.target.value)} /></Field>
            <Field label="พนักงานขาย" hint={team.data && !team.data.length ? 'ยังไม่มีรายชื่อ — เพิ่มที่เมนู ตั้งค่า' : sellerPhone ? 'เบอร์ฝ่ายขายบนเอกสาร: ' + sellerPhone : ''}>
              <select value={seller} onChange={(e) => setSeller(e.target.value)}>
                <option value="">— ไม่ระบุ —</option>
                {sellers.map((p) => <option key={p.id} value={p.name}>{p.name}{p.phone ? ' · ' + p.phone : ''}</option>)}
                {seller && !sellers.some((p) => p.name === seller) && <option value={seller}>{seller}</option>}
              </select>
            </Field>
            {isQuote && <Field label="เรื่อง / Subject" wide><input value={head.subject} onChange={setH('subject')} placeholder="เช่น ใบเสนอปรับราคาพาเลทไม้" /></Field>}
            {!isQuote && <Field label="อ้างอิง / Reference" hint="เช่น เลขที่ใบสั่งซื้อ (PO) ของลูกค้า"><input value={head.reference} onChange={setH('reference')} placeholder="PO-xxxx" /></Field>}
            <Field label="กำหนดยืนราคา"><input value={head.price_valid} onChange={setH('price_valid')} placeholder="7 วัน" /></Field>
            <Field label="ชำระภายใน" hint={!isQuote && dueDate(docDate, head.payment_term) ? 'ครบกำหนดชำระ ' + slashDate(dueDate(docDate, head.payment_term)) : ''}>
              <input value={head.payment_term} onChange={setH('payment_term')} list="payList" placeholder="เช่น 45 วัน" />
            </Field>
            <Field label="กำหนดส่งสินค้า"><input value={head.delivery} onChange={setH('delivery')} placeholder="เช่น 7-10 วัน" /></Field>
          </div>
          <h2 className="card-title" style={{ marginTop: 18 }}>ลูกค้า</h2>
          <div className="form-grid">
            <Field label="บริษัท / Company *" wide hint={customers.length ? 'พิมพ์เพื่อเลือกลูกค้าเดิม ข้อมูลจะเติมให้อัตโนมัติ' : ''}>
              <input required value={cust.name} onChange={(e) => setCustName(e.target.value)} list="custList" placeholder="เช่น บริษัท ตัวอย่าง จำกัด (มหาชน)" />
            </Field>
            {isQuote && <Field label="เรียน / Dear"><input value={head.attention} onChange={setH('attention')} placeholder="เช่น คุณลูกค้า" /></Field>}
            <Field label="เบอร์โทร"><input type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} /></Field>
            <Field label="ที่อยู่ / Address" wide><textarea rows={2} value={cust.address} onChange={(e) => setCust({ ...cust, address: e.target.value })} placeholder="ที่อยู่ตามที่จดทะเบียน" /></Field>
            <Field label="เลขประจำตัวผู้เสียภาษี" hint={taxDigits && taxDigits.length !== 13 ? `ต้องมี 13 หลัก (ตอนนี้ ${taxDigits.length})` : ''}>
              <input inputMode="numeric" value={cust.tax_id} onChange={(e) => setCust({ ...cust, tax_id: e.target.value })} placeholder="13 หลัก" />
            </Field>
            <Field label="สาขา" hint="สำนักงานใหญ่ หรือเลขสาขา เช่น 00001"><input value={cust.branch} onChange={(e) => setCust({ ...cust, branch: e.target.value })} /></Field>
          </div>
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
                    <Field label={fromQuote ? 'จำนวนที่สั่ง *' : 'จำนวน *'} hint={over ? `เกินสต็อก (เหลือ ${num(it.qty)})` : ''}>
                      <div className={'qty-unit' + (fromQuote && !l.qty ? ' need' : '')}>
                        <input required inputMode="numeric" aria-label="จำนวน" className={over ? 'bad' : ''} value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value.replace(/[^0-9]/g, '') })} placeholder={fromQuote ? 'กี่ตัว?' : ''} autoFocus={fromQuote && i === 0} />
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
          <div className="bar">
            <span className="spacer" />
            <button type="button" className="btn outline" onClick={() => router.back()}>ยกเลิก</button>
            <button className="btn" disabled={busy || sub <= 0}>{busy ? 'กำลังบันทึก…' : editOf ? 'บันทึกการแก้ไข' : 'บันทึกและออก' + DOC_TYPES[type].label}</button>
          </div>
        </section>
      </div>
      <datalist id="custList">{customers.map((c) => <option key={c.id} value={c.name}>{c.tax_id || ''}</option>)}</datalist>
      <datalist id="unitList2">{['ตัว', 'แผ่น', 'ท่อน', 'ชิ้น', 'ชุด', 'ใบ', 'งาน'].map((u) => <option key={u} value={u} />)}</datalist>
      <datalist id="payList">{['เงินสด', '30 วัน', '45 วัน', '60 วัน'].map((s) => <option key={s} value={s} />)}</datalist>
    </form>
  );
}
