'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Modal, Field, Msg, ChoiceInput, TERM_CHOICES } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';
import { baht } from '@/lib/format';
import { fmtTaxId, slashDate, DOC_TYPES } from '@/lib/docs';

const NEW_CUST = { name: '', tax_id: '', branch: 'สำนักงานใหญ่', address: '', phone: '', email: '', contact: '', payment_term: '', salesperson: '', name_en: '', address_en: '', code: '' };

function CustomerProfile({ id }) {
  const { data, loading, error } = useApi('/api/admin/customers/' + id + '?profile=1');
  return (
    <section className="wide customer-summary">
      <Loading loading={loading} error={error}>
        {data && <>
          <div className="customer-metrics">
            <div>ยอดซื้อสะสม · {data.summary.invoices} ใบ<b>฿{baht(data.summary.purchased)}</b></div>
            <div>ยอดค้างชำระ<b>฿{baht(data.summary.outstanding)}</b></div>
          </div>
          <small>รวมใบกำกับและใบส่งของทุกเดือน ยกเว้นรายการยกเลิก</small>
          {data.products.length > 0 && <details open>
            <summary>สินค้าที่ซื้อบ่อย · เรียงตามจำนวนใบ</summary>
            {data.products.map((p, index) => (
              <div className="review-line" key={index}><span>{index + 1}. {p.name}</span><b>{p.orders} ใบ</b></div>
            ))}
          </details>}
        </>}
      </Loading>
    </section>
  );
}

function CustomerHistory({ id }) {
  const [page, setPage] = useState(1);
  const [showVoided, setShowVoided] = useState(false);
  const { data, loading, error } = useApi('/api/admin/customers/' + id + '?history=' + page + (showVoided ? '&includeVoid=1' : ''));
  return (
    <details className="wide customer-history" open>
      <summary>ประวัติเอกสารทุกเดือน · หน้า {page}</summary>
      <label className="chk">
        <input type="checkbox" checked={showVoided} onChange={(e) => {
          setShowVoided(e.target.checked);
          setPage(1);
        }} />
        แสดงเอกสารที่ยกเลิกด้วย
      </label>
      <Loading loading={loading} error={error}>
        {!data?.docs.length && <p className="muted">{showVoided ? 'ยังไม่มีเอกสาร' : 'ไม่มีเอกสารที่ยังใช้งานอยู่'}</p>}
        <ul className="list compact">
          {data?.docs.map((d) => {
            const receipt = d.doc_type === 'receipt';
            return (
              <li key={d.doc_type + d.id}>
                <Link href={(receipt ? '/admin/receipts/' : '/admin/sales/') + d.id}>
                  <div><b>{d.doc_no}</b> {d.status === 'void' && <span className="tag void">ยกเลิก</span>}
                    <small className="sub-note">{receipt ? 'ใบเสร็จรับเงิน' : DOC_TYPES[d.doc_type]?.label} · {slashDate(d.doc_date)}</small>
                  </div>
                  <span className="amt">{d.unit_only ? 'ราคาต่อหน่วย' : '฿' + baht(d.total)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Loading>
      {page > 1 && <button type="button" className="btn outline small" onClick={() => setPage(page - 1)}>ใหม่กว่า</button>}
      {data?.more && <button type="button" className="btn outline small" onClick={() => setPage(page + 1)}>เก่ากว่า</button>}
    </details>
  );
}

function CustomerForm({ id, onDone, onDeleted, onClose }) {
  const { api, readOnly } = useAdmin();
  const isNew = !id;
  const { data, error, loading } = useApi(isNew ? null : '/api/admin/customers/' + id);
  const team = useApi('/api/admin/team');
  const [f, setF] = useState(isNew ? NEW_CUST : null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const v = f || data;
  const set = (k) => (e) => setF({ ...v, [k]: e.target.value });
  const sellers = team.data || [];
  const canDelete = !isNew && data && (data.docs?.length || 0) === 0; // ไม่มีเอกสารผูก = ลบได้ (ลูกค้าเทส)

  async function remove() {
    if (!confirm(`ลบลูกค้า “${data.name}” ?\nลบได้เพราะยังไม่มีเอกสารผูก — การลบนี้ย้อนกลับไม่ได้`)) return;
    setBusy(true); setMsg(null);
    try {
      await api('/api/admin/customers/' + id, { method: 'DELETE' });
      onDeleted(data.name);
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const c = isNew
        ? await api('/api/admin/customers', { method: 'POST', body: v })
        : await api('/api/admin/customers/' + id, { method: 'PATCH', body: v });
      onDone(c, isNew);
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? 'เพิ่มลูกค้า' : 'ข้อมูลลูกค้า'} onClose={onClose} wide>
      <Loading error={error} loading={!isNew && loading}>
        {v && (
          <form className="form-grid" onSubmit={readOnly ? (e) => e.preventDefault() : save}>
            {!isNew && <CustomerProfile id={id} />}
            {!isNew && <CustomerHistory id={id} />}
            <fieldset className="form-grid wide customer-fields" disabled={readOnly}>
            <Field label="ชื่อลูกค้า / บริษัท *" wide><input required autoFocus={isNew} value={v.name || ''} onChange={set('name')} placeholder="เช่น บริษัท ตัวอย่าง จำกัด" /></Field>
            <Field label="รหัสลูกค้า" hint="พิมพ์บนใบกำกับ เช่น T004"><input value={v.code || ''} onChange={set('code')} placeholder="เช่น T004" /></Field>
            <Field label="เลขประจำตัวผู้เสียภาษี"><input inputMode="numeric" value={v.tax_id || ''} onChange={set('tax_id')} placeholder="13 หลัก" /></Field>
            <Field label="สาขา"><input value={v.branch || ''} onChange={set('branch')} placeholder="สำนักงานใหญ่ / 00001" /></Field>
            <Field label="ที่อยู่ (ตามที่จดทะเบียน)" wide><textarea rows={2} value={v.address || ''} onChange={set('address')} /></Field>
            <Field label="ชื่อภาษาอังกฤษ (ใบ Cer)" wide hint="ใช้บนใบ Certificate ISPM 15 · ออกใบ Cer ครั้งแรกแล้วระบบเติมให้เองก็ได้"><input value={v.name_en || ''} onChange={set('name_en')} placeholder="เช่น ABC COMPANY CO.,LTD." /></Field>
            <Field label="ที่อยู่ภาษาอังกฤษ (ใบ Cer)" wide><textarea rows={2} value={v.address_en || ''} onChange={set('address_en')} placeholder={'เช่น 99 Moo 1, Tambon Sample,\nAmphoe Muang, Province 10000'} /></Field>
            <Field label="ผู้ติดต่อ (เรียน)"><input value={v.contact || ''} onChange={set('contact')} placeholder="เช่น คุณลูกค้า ฝ่ายจัดซื้อ" /></Field>
            <Field label="เบอร์โทร"><input type="tel" value={v.phone || ''} onChange={set('phone')} /></Field>
            <Field label="อีเมล"><input type="email" value={v.email || ''} onChange={set('email')} /></Field>
            <Field label="เครดิต / ชำระภายใน" hint="เติมให้อัตโนมัติตอนออกเอกสาร">
              <ChoiceInput ariaLabel="เครดิต" value={v.payment_term || ''} onChange={(x) => setF({ ...v, payment_term: x })} options={TERM_CHOICES.payment} placeholder="เช่น 120 วัน" />
            </Field>
            <Field label="เซลล์ที่ดูแล">
              <select value={v.salesperson || ''} onChange={set('salesperson')}>
                <option value="">— ไม่ระบุ —</option>
                {sellers.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                {v.salesperson && !sellers.some((p) => p.name === v.salesperson) && <option value={v.salesperson}>{v.salesperson}</option>}
              </select>
            </Field>
            </fieldset>
            {!readOnly && !isNew && <p className="muted wide">การแก้ไขมีผลเฉพาะเอกสารที่ออกหลังจากนี้</p>}
            <Msg msg={msg} />
            <div className="modal-actions wide">
              <WriteOnly>{canDelete && <button type="button" className="btn outline danger" style={{ marginRight: 'auto' }} onClick={remove} disabled={busy}><Icon name="trash" /> ลบลูกค้า</button>}</WriteOnly>
              <button type="button" className="btn outline" onClick={onClose}>ปิด</button>
              <WriteOnly>{!isNew && <Link className="btn outline" href={'/admin/sales/new?type=quote&customer=' + id}><Icon name="doc" /> ออกใบเสนอราคา</Link>}
              <button className="btn" disabled={busy}><Icon name="check" /> {busy ? 'กำลังบันทึก…' : 'บันทึก'}</button></WriteOnly>
            </div>
          </form>
        )}
      </Loading>
    </Modal>
  );
}

export default function CustomersPage() {
  const { data, error, loading, reload } = useApi('/api/admin/customers');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [flash, setFlash] = useState(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const d = s.replace(/\D/g, '');
    return (data?.customers || []).filter((c) => !s ||
      [c.name, c.phone, c.email, c.address, c.contact, c.salesperson].some((v) => (v || '').toLowerCase().includes(s)) ||
      (d && (c.tax_id || '').includes(d)));
  }, [data, q]);

  return (
    <>
      <PageHead title="ลูกค้า" sub="เพิ่มลูกค้าไว้ล่วงหน้า ตอนออกเอกสารแค่ค้นหาแล้วเลือก ไม่ต้องกรอกใหม่ทุกครั้ง">
        <WriteOnly><button className="btn" onClick={() => setEditing('new')}><Icon name="plus" /> เพิ่มลูกค้า</button></WriteOnly>
      </PageHead>
      <Msg msg={flash} />
      <div className="toolbar">
        <input type="search" className="search" placeholder="ค้นหาชื่อ เลขภาษี เบอร์โทร…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาลูกค้า" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>ลูกค้า</th><th className="hide-sm">ติดต่อ</th><th className="hide-sm">เซลล์ที่ดูแล</th><th className="r">ล่าสุด</th></tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="click" onClick={() => setEditing(c.id)}>
                      <td>
                        <button type="button" className="linklike" onClick={(e) => { e.stopPropagation(); setEditing(c.id); }}><b>{c.name}</b></button>
                        <small className="sub-note">{c.tax_id ? 'Tax ID ' + fmtTaxId(c.tax_id) + (c.branch ? ' · ' + c.branch : '') : 'ไม่มีเลขภาษี'}</small>
                      </td>
                      <td className="hide-sm">{c.phone || c.contact ? <>{c.phone || ''}{c.phone && c.contact && <small className="sub-note">{c.contact}</small>}{!c.phone && c.contact && c.contact}</> : <span className="muted">–</span>}</td>
                      <td className="hide-sm">{c.salesperson || <span className="muted">–</span>}</td>
                      <td className="r">{c.last_date ? slashDate(c.last_date) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.customers?.length ? 'ไม่พบลูกค้าตามที่ค้นหา' : 'ยังไม่มีลูกค้า — กด “เพิ่มลูกค้า” หรือออกเอกสารแล้วระบบจะเพิ่มให้เอง'}</div>}
      </Loading>
      {editing && (
        <CustomerForm id={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onDone={(c, isNew) => { setEditing(null); setFlash({ kind: 'ok', text: isNew ? '✓ เพิ่ม “' + c.name + '” แล้ว — เลือกได้ตอนออกเอกสาร' : '✓ บันทึกข้อมูลลูกค้าแล้ว' }); reload(); }}
          onDeleted={(name) => { setEditing(null); setFlash({ kind: 'ok', text: '✓ ลบลูกค้า “' + name + '” แล้ว' }); reload(); }} />
      )}
    </>
  );
}
