'use client';
import { useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Msg, Field } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';

const EMPTY = { name: '', phone: '' };
const CONFIRM_TEXT = 'ล้างข้อมูลทดสอบ';

function Backup() {
  const { password } = useAdmin();
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/admin/backup', { headers: { Authorization: 'Bearer ' + password, 'X-Device': localStorage.getItem('innoDevice') || '' } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'ดาวน์โหลดไม่สำเร็จ');
      const name = (r.headers.get('content-disposition') || '').match(/filename="(.+)"/)?.[1] || 'inno-supply-backup.json';
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg({ kind: 'ok', text: '✓ ดาวน์โหลด ' + name + ' แล้ว — เก็บไว้ใน Google Drive หรือคอมพิวเตอร์' });
    } catch (e) {
      setMsg({ kind: 'err', text: e.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card">
      <h2 className="card-title">สำรองข้อมูล</h2>
      <p className="muted" style={{ marginTop: 0 }}>ดาวน์โหลดข้อมูลทั้งหมด (สินค้า ลูกค้า เอกสาร คำขอราคา) เป็นไฟล์เดียว แนะนำให้ทำทุกสิ้นเดือน — ไฟล์มีข้อมูลลูกค้า เก็บในที่ปลอดภัย</p>
      <button className="btn outline" onClick={download} disabled={busy}><Icon name="download" /> {busy ? 'กำลังเตรียมไฟล์…' : 'ดาวน์โหลดไฟล์สำรอง'}</button>
      <Msg msg={msg} />
    </section>
  );
}

function ResetTestData() {
  const { api } = useAdmin();
  const [text, setText] = useState('');
  const [zero, setZero] = useState(true);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function run(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await api('/api/admin/reset', { method: 'POST', body: { confirm: text, zeroStock: zero } });
      setMsg({ kind: 'ok', text: `✓ ล้างแล้ว: เอกสาร ${r.docs} ใบ ลูกค้า ${r.customers} ราย${r.zeroStock ? ' และตั้งยอดสต็อกเป็น 0' : ''} — เอกสารใบถัดไปจะเริ่มที่ 001` });
      setText('');
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card danger-zone">
      <h2 className="card-title">ล้างข้อมูลทดสอบ (ก่อนเริ่มใช้จริง)</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        ลบใบเสนอราคา ใบกำกับภาษี ลูกค้า และประวัติเข้า-ออกสต็อกทั้งหมด แล้วเริ่มเลขที่เอกสารใหม่ที่ 001 —
        <b> รายการสินค้าและพนักงานขายยังอยู่</b> · ย้อนกลับไม่ได้
      </p>
      <form className="form-grid" onSubmit={run}>
        <label className="chk wide"><input type="checkbox" checked={zero} onChange={(e) => setZero(e.target.checked)} /> ตั้งยอดคงเหลือทุกสินค้าเป็น 0 (แล้วค่อยกด “รับเข้า” ยอดจริง)</label>
        <Field label={`พิมพ์ “${CONFIRM_TEXT}” เพื่อยืนยัน`} wide><input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button className="btn danger" disabled={busy || text !== CONFIRM_TEXT}><Icon name="trash" /> {busy ? 'กำลังล้าง…' : 'ล้างข้อมูลทดสอบ'}</button>
        </div>
      </form>
    </section>
  );
}

export default function SettingsPage() {
  const { api } = useAdmin();
  const { data, error, loading, reload } = useApi('/api/admin/salespeople');
  const [f, setF] = useState(EMPTY);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function save(body, okText) {
    setBusy(true); setMsg(null);
    try {
      await api('/api/admin/salespeople', { method: 'POST', body });
      setMsg({ kind: 'ok', text: okText });
      setF(EMPTY);
      reload();
    } catch (e) {
      setMsg({ kind: 'err', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title="ตั้งค่า" sub="พนักงานขาย: ตอนออกเอกสารเลือกพนักงานขาย แล้วเบอร์ของคนนั้นจะขึ้นบนหัวเอกสารเป็น “ฝ่ายขาย” (ไม่แสดงชื่อ)" />
      <div className="adm-grid2">
        <section className="card">
          <h2 className="card-title">{f.id ? 'แก้ไข' : 'เพิ่มพนักงานขาย'}</h2>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); save(f, f.id ? '✓ บันทึกการแก้ไขแล้ว' : '✓ เพิ่ม ' + f.name + ' แล้ว'); }}>
            <Field label="ชื่อ *"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="ชื่อเล่นหรือชื่อจริง" /></Field>
            <Field label="เบอร์โทร"><input type="tel" value={f.phone || ''} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="08x-xxx-xxxx" /></Field>
            <Msg msg={msg} />
            <div className="modal-actions wide">
              {f.id && <button type="button" className="btn outline" onClick={() => setF(EMPTY)}>ยกเลิก</button>}
              <button className="btn" disabled={busy}><Icon name={f.id ? 'check' : 'plus'} /> {f.id ? 'บันทึก' : 'เพิ่ม'}</button>
            </div>
          </form>
        </section>
        <section className="card">
          <h2 className="card-title">รายชื่อ</h2>
          <Loading error={error} loading={loading}>
            {data?.length ? (
              <ul className="list">
                {data.map((p) => (
                  <li key={p.id} className={p.active ? '' : 'muted-row'}>
                    <div className="list-row">
                      <div><b>{p.name}</b>{!p.active && <span className="tag void">ไม่ใช้แล้ว</span>}<br /><small>{p.phone || 'ยังไม่ใส่เบอร์'}</small></div>
                      <div className="row-actions">
                        <button className="btn outline small" onClick={() => setF(p)}>แก้ไข</button>
                        <button className="btn outline small" onClick={() => save({ ...p, active: !p.active }, p.active ? '✓ ซ่อน ' + p.name + ' แล้ว' : '✓ เปิดใช้ ' + p.name + ' แล้ว')}>{p.active ? 'ซ่อน' : 'เปิดใช้'}</button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <div className="empty">ยังไม่มีพนักงานขาย — เพิ่มทางซ้าย</div>}
          </Loading>
        </section>
      </div>
      <Backup />
      <ResetTestData />
    </>
  );
}
