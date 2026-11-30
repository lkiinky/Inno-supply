'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Modal, Field, Msg } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';
import { baht } from '@/lib/format';
import { fmtTaxId, slashDate, DOC_TYPES } from '@/lib/docs';

function EditCustomer({ id, onDone, onClose }) {
  const { api } = useAdmin();
  const { data, error, loading } = useApi('/api/admin/customers/' + id);
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const v = f || data;
  const set = (k) => (e) => setF({ ...v, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await api('/api/admin/customers/' + id, { method: 'PATCH', body: v });
      onDone();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  return (
    <Modal title="ข้อมูลลูกค้า" onClose={onClose} wide>
      <Loading error={error} loading={loading}>
        {v && (
          <form className="form-grid" onSubmit={save}>
            <Field label="ชื่อลูกค้า / บริษัท *" wide><input required value={v.name || ''} onChange={set('name')} /></Field>
            <Field label="เลขประจำตัวผู้เสียภาษี"><input inputMode="numeric" value={v.tax_id || ''} onChange={set('tax_id')} placeholder="13 หลัก" /></Field>
            <Field label="สาขา"><input value={v.branch || ''} onChange={set('branch')} placeholder="สำนักงานใหญ่ / 00001" /></Field>
            <Field label="ที่อยู่" wide><textarea rows={2} value={v.address || ''} onChange={set('address')} /></Field>
            <Field label="เบอร์โทร"><input type="tel" value={v.phone || ''} onChange={set('phone')} /></Field>
            <Field label="อีเมล"><input type="email" value={v.email || ''} onChange={set('email')} /></Field>
            {data?.docs?.length > 0 && (
              <div className="wide">
                <div className="fld"><span>เอกสารล่าสุด</span></div>
                <ul className="list compact">
                  {data.docs.map((d) => (
                    <li key={d.id}><Link href={'/admin/sales/' + d.id}>
                      <div><b>{d.doc_no}</b> <small>{DOC_TYPES[d.doc_type]?.label} · {slashDate(d.doc_date)}</small>{d.status === 'void' && <span className="tag void">ยกเลิก</span>}</div>
                      <span className="amt">฿{baht(d.total)}</span>
                    </Link></li>
                  ))}
                </ul>
              </div>
            )}
            <p className="muted wide" style={{ margin: 0, fontSize: '.85rem' }}>แก้แล้วมีผลกับเอกสารที่ออกหลังจากนี้ เอกสารที่ออกไปแล้วจะไม่เปลี่ยน (ตามหลักบัญชี)</p>
            <Msg msg={msg} />
            <div className="modal-actions wide">
              <button type="button" className="btn outline" onClick={onClose}>ปิด</button>
              <Link className="btn outline" href={'/admin/sales/new?type=quote&customer=' + id}><Icon name="doc" /> ออกใบเสนอราคา</Link>
              <button className="btn" disabled={busy}><Icon name="check" /> {busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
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
      [c.name, c.phone, c.email, c.address].some((v) => (v || '').toLowerCase().includes(s)) ||
      (d && (c.tax_id || '').includes(d)));
  }, [data, q]);

  return (
    <>
      <PageHead title="ลูกค้า" sub="รายชื่อลูกค้าที่เคยออกเอกสาร — กดที่ชื่อเพื่อแก้ที่อยู่ เลขภาษี หรือเบอร์โทร" />
      <Msg msg={flash} />
      <div className="toolbar">
        <input type="search" className="search" placeholder="ค้นหาชื่อ เลขภาษี เบอร์โทร…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาลูกค้า" />
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>ลูกค้า</th><th className="hide-sm">ติดต่อ</th><th className="r hide-sm">ยอดซื้อรวม</th><th className="r">ล่าสุด</th></tr></thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="click" onClick={() => setEditing(c.id)}>
                      <td>
                        <button type="button" className="linklike" onClick={(e) => { e.stopPropagation(); setEditing(c.id); }}><b>{c.name}</b></button>
                        <small className="sub-note">{c.tax_id ? 'Tax ID ' + fmtTaxId(c.tax_id) + (c.branch ? ' · ' + c.branch : '') : 'ไม่มีเลขภาษี'}</small>
                      </td>
                      <td className="hide-sm">{c.phone}{c.email && <small className="sub-note">{c.email}</small>}</td>
                      <td className="r hide-sm">฿{baht(c.bought)}<small className="sub-note">{c.docs} เอกสาร</small></td>
                      <td className="r">{c.last_date ? slashDate(c.last_date) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : <div className="empty">{data?.customers?.length ? 'ไม่พบลูกค้าตามที่ค้นหา' : 'ยังไม่มีลูกค้า — ลูกค้าจะถูกเพิ่มเองเมื่อออกเอกสารครั้งแรก'}</div>}
      </Loading>
      {editing && (
        <EditCustomer id={editing} onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); setFlash({ kind: 'ok', text: '✓ บันทึกข้อมูลลูกค้าแล้ว' }); reload(); }} />
      )}
    </>
  );
}
