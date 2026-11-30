'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Msg, PageHead, Field } from '@/components/admin/ui';
import { baht, bahtText, num, todayISO } from '@/lib/format';

const SELLER_KEY = 'innoSeller';
const newLine = () => ({ key: Math.random(), item_id: '', name: '', qty: '1', unit: '', unit_price: '' });
const toNum = (v) => { const n = Number(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };

export default function NewSale() {
  const router = useRouter();
  const { api } = useAdmin();
  const items = useApi('/api/admin/items');
  const meta = useApi('/api/admin/customers');
  const [docDate, setDocDate] = useState(todayISO());
  const [seller, setSeller] = useState('');
  const [cust, setCust] = useState({ name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '' });
  const [lines, setLines] = useState([newLine()]);
  const [vat, setVat] = useState(true);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { try { setSeller(localStorage.getItem(SELLER_KEY) || ''); } catch {} }, []);

  const stock = items.data || [];
  const byId = useMemo(() => Object.fromEntries(stock.map((it) => [String(it.id), it])), [stock]);
  const customers = meta.data?.customers || [];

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

  const sub = lines.reduce((s, l) => s + Math.round(toNum(l.qty) * toNum(l.unit_price) * 100), 0) / 100;
  const vatAmt = vat ? Math.round(sub * 7) / 100 : 0;
  const total = sub + vatAmt;
  const taxDigits = cust.tax_id.replace(/\D/g, '');

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    for (const [i, l] of lines.entries()) {
      const it = byId[l.item_id];
      if (it && toNum(l.qty) > it.qty) return setMsg({ kind: 'err', text: `บรรทัดที่ ${i + 1}: สต็อก “${it.name}” เหลือแค่ ${num(it.qty)} ${it.unit}` });
    }
    setBusy(true);
    try {
      try { localStorage.setItem(SELLER_KEY, seller); } catch {}
      const s = await api('/api/admin/sales', {
        method: 'POST',
        body: {
          doc_date: docDate, salesperson: seller, vat, note,
          customer: { ...cust, tax_id: taxDigits },
          lines: lines.filter((l) => l.item_id || l.name).map((l) => ({ item_id: l.item_id || null, name: l.name, qty: toNum(l.qty), unit: l.unit, unit_price: toNum(l.unit_price) })),
        },
      });
      router.push('/admin/sales/' + s.id + '?new=1');
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <PageHead title="ออกใบกำกับภาษี" sub="กรอกข้อมูลลูกค้าและสินค้า เมื่อบันทึกแล้วระบบจะออกเลขที่และตัดสต็อกให้" />
      <div className="sale-grid">
        <section className="card">
          <h2 className="card-title">ข้อมูลเอกสาร</h2>
          <div className="form-grid">
            <Field label="วันที่ *"><input type="date" required value={docDate} max={todayISO()} onChange={(e) => setDocDate(e.target.value)} /></Field>
            <Field label="พนักงานขาย"><input value={seller} onChange={(e) => setSeller(e.target.value)} list="sellerList" placeholder="ชื่อผู้ขาย" /></Field>
          </div>
          <h2 className="card-title" style={{ marginTop: 18 }}>ลูกค้า (ผู้ซื้อ)</h2>
          <div className="form-grid">
            <Field label="ชื่อลูกค้า / บริษัท *" wide hint={customers.length ? 'พิมพ์เพื่อเลือกลูกค้าเดิม ข้อมูลจะเติมให้อัตโนมัติ' : ''}>
              <input required value={cust.name} onChange={(e) => setCustName(e.target.value)} list="custList" placeholder="เช่น บริษัท ตัวอย่าง จำกัด" />
            </Field>
            <Field label="เลขประจำตัวผู้เสียภาษี" hint={taxDigits && taxDigits.length !== 13 ? `ต้องมี 13 หลัก (ตอนนี้ ${taxDigits.length})` : ''}>
              <input inputMode="numeric" value={cust.tax_id} onChange={(e) => setCust({ ...cust, tax_id: e.target.value })} placeholder="13 หลัก" />
            </Field>
            <Field label="สาขา"><input value={cust.branch} onChange={(e) => setCust({ ...cust, branch: e.target.value })} placeholder="สำนักงานใหญ่ / สาขาที่ 00001" /></Field>
            <Field label="ที่อยู่" wide><textarea rows={2} value={cust.address} onChange={(e) => setCust({ ...cust, address: e.target.value })} placeholder="ที่อยู่ตามที่จดทะเบียน" /></Field>
            <Field label="เบอร์โทร"><input type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} /></Field>
          </div>
        </section>

        <section className="card">
          <h2 className="card-title">รายการสินค้า</h2>
          <div className="lines">
            {lines.map((l, i) => {
              const it = byId[l.item_id];
              const over = it && toNum(l.qty) > it.qty;
              return (
                <div className="line" key={l.key}>
                  <div className="line-no">{i + 1}</div>
                  <Field label="สินค้าจากสต็อก" wide>
                    <select value={l.item_id} onChange={(e) => pickItem(i, e.target.value)}>
                      <option value="">— ไม่ตัดสต็อก (พิมพ์ชื่อเอง) —</option>
                      {stock.map((s) => <option key={s.id} value={s.id} disabled={s.qty <= 0}>{s.name} (เหลือ {num(s.qty)} {s.unit})</option>)}
                    </select>
                  </Field>
                  {!l.item_id && <Field label="ชื่อรายการ *" wide><input required value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} placeholder="เช่น ค่าทำแพ็คกิ้งไม้ตามแบบ" /></Field>}
                  <Field label="จำนวน *" hint={over ? `เกินสต็อก (เหลือ ${num(it.qty)})` : ''}>
                    <input required inputMode="numeric" className={over ? 'bad' : ''} value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value.replace(/[^0-9]/g, '') })} />
                  </Field>
                  <Field label="หน่วย"><input value={l.unit} onChange={(e) => setLine(i, { unit: e.target.value })} placeholder="ชิ้น" /></Field>
                  <Field label="ราคา/หน่วย *"><input required inputMode="decimal" value={l.unit_price} onChange={(e) => setLine(i, { unit_price: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="0.00" /></Field>
                  <div className="line-amt"><small>จำนวนเงิน</small><b>{baht(toNum(l.qty) * toNum(l.unit_price))}</b></div>
                  {lines.length > 1 && <button type="button" className="ib del line-del" aria-label={'ลบบรรทัดที่ ' + (i + 1)} onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>}
                </div>
              );
            })}
          </div>
          <button type="button" className="btn outline small" onClick={() => setLines([...lines, newLine()])}>+ เพิ่มรายการ</button>

          <div className="totals">
            <label className="chk"><input type="checkbox" checked={vat} onChange={(e) => setVat(e.target.checked)} /> คิดภาษีมูลค่าเพิ่ม 7%</label>
            <dl>
              <dt>รวมเป็นเงิน</dt><dd>{baht(sub)}</dd>
              <dt>ภาษีมูลค่าเพิ่ม {vat ? '7%' : '(ไม่คิด)'}</dt><dd>{baht(vatAmt)}</dd>
              <dt className="grand">จำนวนเงินรวมทั้งสิ้น</dt><dd className="grand">฿{baht(total)}</dd>
            </dl>
            <p className="baht-text">({bahtText(total)})</p>
          </div>
          <Field label="หมายเหตุ (แสดงบนใบกำกับ)" wide><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น เงื่อนไขการชำระเงิน" /></Field>
          <Msg msg={msg} />
          <div className="bar">
            <span className="spacer" />
            <button type="button" className="btn outline" onClick={() => router.back()}>ยกเลิก</button>
            <button className="btn" disabled={busy || sub <= 0}>{busy ? 'กำลังบันทึก…' : 'บันทึกและออกใบกำกับ'}</button>
          </div>
        </section>
      </div>
      <datalist id="custList">{customers.map((c) => <option key={c.id} value={c.name}>{c.tax_id || ''}</option>)}</datalist>
      <datalist id="sellerList">{(meta.data?.salespeople || []).map((s) => <option key={s} value={s} />)}</datalist>
    </form>
  );
}
