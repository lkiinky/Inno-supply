'use client';
import { useState } from 'react';
import { useAdmin, PasswordInput, ROLE_LABEL } from '@/components/admin/AdminShell';
import { PageHead, Msg, Field } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';

// ข้อมูลของฉัน: ชื่อ + เบอร์ (ขึ้นบนเอกสารที่ฉันออกเป็น "ฝ่ายขาย")
function Profile() {
  const { api, user, setUser, logout } = useAdmin();
  const [f, setF] = useState({ name: user.name, phone: user.phone || '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const changed = f.name !== user.name || f.phone !== (user.phone || '');
  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const j = await api('/api/auth', { method: 'POST', body: { action: 'profile', ...f } });
      setUser(j.user);
      setMsg({ kind: 'ok', text: '✓ บันทึกแล้ว — เอกสารที่ออกหลังจากนี้ใช้ข้อมูลใหม่' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card">
      <h2 className="card-title"><Icon name="user" /> ข้อมูลของฉัน</h2>
      <form className="form-grid" onSubmit={save}>
        <Field label="ชื่อ *" wide hint="ขึ้นบนเอกสารเป็นพนักงานขาย"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="เบอร์ฝ่ายขาย" wide hint="ขึ้นบนหัวเอกสารที่คุณออกเป็น “ฝ่ายขาย”"><input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="08x-xxx-xxxx" /></Field>
        <dl className="acct wide">
          <dt>อีเมล</dt><dd>{user.email}</dd>
          <dt>สิทธิ์</dt><dd>{ROLE_LABEL[user.role] || user.role}</dd>
        </dl>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={logout}>ออกจากระบบ</button>
          <button className="btn" disabled={busy || !changed}><Icon name="check" /> {busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </div>
      </form>
    </section>
  );
}

// บัญชีของฉัน (ของแต่ละคน): ข้อมูลตัวเอง + เปลี่ยนรหัสผ่าน — เปิดจากชื่อมุมขวาบน
export default function AccountPage() {
  const { api } = useAdmin();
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
    <>
      <PageHead title="บัญชีของฉัน" sub="ข้อมูลบัญชีที่ใช้ล็อกอินหลังบ้าน" />
      <div className="adm-grid2">
        <Profile />

        <section className="card">
          <h2 className="card-title"><Icon name="key" /> เปลี่ยนรหัสผ่าน</h2>
          <form className="form-grid" onSubmit={save}>
            <div className="fld wide"><span>รหัสผ่านปัจจุบัน</span><PasswordInput id="cur-pw" value={cur} onChange={setCur} /></div>
            <div className="fld wide"><span>รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)</span><PasswordInput id="new-pw" value={pw} onChange={setPw} autoComplete="new-password" /></div>
            <div className="fld wide"><span>ยืนยันรหัสผ่านใหม่</span><PasswordInput id="new-pw2" value={pw2} onChange={setPw2} autoComplete="new-password" /></div>
            <Msg msg={msg} />
            <div className="modal-actions wide">
              <button className="btn" disabled={busy}><Icon name="key" /> {busy ? 'กำลังบันทึก…' : 'เปลี่ยนรหัสผ่าน'}</button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
