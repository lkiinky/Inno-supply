'use client';
import { useState } from 'react';
import { useAdmin, downloadFile, PasswordInput, ROLE_LABEL } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Msg, Field } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';

const EMPTY = { name: '', phone: '' };
const CONFIRM_TEXT = 'ล้างข้อมูลทดสอบ';

// บัญชีของฉัน: ดูข้อมูล + เปลี่ยนรหัสผ่านตัวเอง
function Account() {
  const { api, user } = useAdmin();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setMsg(null);
    if (pw !== pw2) return setMsg({ kind: 'err', text: 'รหัสผ่านใหม่สองช่องไม่ตรงกัน' });
    setBusy(true);
    try {
      await api('/api/auth', { method: 'POST', body: { action: 'password', current: cur, password: pw } });
      setMsg({ kind: 'ok', text: '✓ เปลี่ยนรหัสผ่านแล้ว ครั้งหน้าใช้รหัสใหม่ล็อกอิน' });
      setCur(''); setPw(''); setPw2('');
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card" id="account">
      <h2 className="card-title"><Icon name="user" /> บัญชีของฉัน</h2>
      <p className="muted" style={{ marginTop: 0 }}><b>{user.name}</b> · {user.email} · {ROLE_LABEL[user.role] || user.role}</p>
      <form className="form-grid" onSubmit={save}>
        <div className="fld wide"><span>รหัสผ่านปัจจุบัน</span><PasswordInput id="cur-pw" value={cur} onChange={setCur} /></div>
        <div className="fld"><span>รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)</span><PasswordInput id="new-pw" value={pw} onChange={setPw} autoComplete="new-password" /></div>
        <div className="fld"><span>ยืนยันรหัสผ่านใหม่</span><PasswordInput id="new-pw2" value={pw2} onChange={setPw2} autoComplete="new-password" /></div>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button className="btn" disabled={busy}><Icon name="key" /> {busy ? 'กำลังบันทึก…' : 'เปลี่ยนรหัสผ่าน'}</button>
        </div>
      </form>
    </section>
  );
}

function Backup() {
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true); setMsg(null);
    try {
      const name = await downloadFile('/api/admin/backup');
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
  const { api, isAdmin } = useAdmin();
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
      <Account />
      {isAdmin && <Backup />}
      {isAdmin && <ResetTestData />}
    </>
  );
}
