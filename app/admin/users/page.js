'use client';
import { useState } from 'react';
import { useAdmin, PasswordInput, ROLE_LABEL } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Msg, Modal, Field } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';
import { num, when } from '@/lib/format';


const NEW = { email: '', name: '', phone: '', role: 'staff', password: '' };

// เพิ่ม / แก้ผู้ใช้ (u.id = แก้)
function UserForm({ u, me, onClose, onDone }) {
  const { api } = useAdmin();
  const editing = !!u.id;
  const self = editing && u.id === me.id;
  const [f, setF] = useState({ ...u, phone: u.phone || '', password: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (editing) {
        const body = { name: f.name, phone: f.phone, role: f.role, active: f.active };
        if (f.password) body.password = f.password;
        await api('/api/admin/users/' + u.id, { method: 'PATCH', body });
      } else {
        await api('/api/admin/users', { method: 'POST', body: f });
      }
      onDone(editing ? `✓ บันทึก ${f.name} แล้ว` : `✓ เพิ่ม ${f.name} แล้ว — แจ้งอีเมลและรหัสผ่านให้เจ้าตัว แล้วให้เปลี่ยนรหัสเองที่ “บัญชีของฉัน” (กดชื่อมุมขวาบน)`);
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'} onClose={onClose}>
      <form className="form-grid" onSubmit={save}>
        <Field label="ชื่อ *"><input required value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="อีเมล (ใช้ล็อกอิน) *" hint={editing ? 'เปลี่ยนอีเมลไม่ได้ — ถ้าจำเป็นให้เพิ่มผู้ใช้ใหม่แล้วปิดบัญชีเดิม' : ''}>
          <input type="email" required disabled={editing} value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="off" />
        </Field>
        <Field label="เบอร์ฝ่ายขาย" hint="ขึ้นบนหัวเอกสารที่คนนี้ออก (เจ้าตัวแก้เองได้ที่บัญชีของฉัน)"><input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="08x-xxx-xxxx" /></Field>
        <Field label="สิทธิ์" hint={self ? 'ลดสิทธิ์ตัวเองไม่ได้' : 'ผู้ดูแล: จัดการผู้ใช้/เอกสาร ดูประวัติ สำรองข้อมูล · (ล้างข้อมูล/ตั้งลายเซ็น = Super Admin เท่านั้น)'}>
          {f.role === 'super' ? (
            <select value="super" disabled><option value="super">Super Admin</option></select>
          ) : (
            <select value={f.role} disabled={self} onChange={(e) => set('role', e.target.value)}>
              {Object.entries(ROLE_LABEL).filter(([k]) => k !== 'super').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          )}
        </Field>
        {editing && (
          <Field label="สถานะ" hint={self ? 'ปิดบัญชีตัวเองไม่ได้' : 'ปิดบัญชี = ออกจากระบบทุกเครื่องทันที เอกสารที่เคยออกยังอยู่'}>
            <select value={f.active ? '1' : '0'} disabled={self} onChange={(e) => set('active', e.target.value === '1')}>
              <option value="1">ใช้งาน</option>
              <option value="0">ปิดบัญชี</option>
            </select>
          </Field>
        )}
        <div className="fld wide">
          <span>{editing ? 'ตั้งรหัสผ่านใหม่ (เว้นว่าง = ไม่เปลี่ยน)' : 'รหัสผ่านเริ่มต้น * (อย่างน้อย 8 ตัว)'}</span>
          <PasswordInput id="upw" value={f.password} onChange={(v) => set('password', v)} autoComplete="new-password" required={!editing} />
          {editing && f.password && <small>ตั้งรหัสใหม่แล้ว คนนี้จะต้องล็อกอินใหม่ทุกเครื่อง</small>}
        </div>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ยกเลิก</button>
          <button className="btn" disabled={busy}><Icon name={editing ? 'check' : 'plus'} /> {busy ? 'กำลังบันทึก…' : editing ? 'บันทึก' : 'เพิ่มผู้ใช้'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const { user: me, isAdmin } = useAdmin();
  const { data, error, loading, reload } = useApi(isAdmin ? '/api/admin/users' : null);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);

  if (!isAdmin) return <div className="msg err" role="alert">เฉพาะผู้ดูแลระบบ</div>;

  return (
    <>
      <PageHead title="ผู้ใช้" sub="แต่ละคนล็อกอินด้วยอีเมลของตัวเอง ระบบจะบันทึกว่าใครออกใบเสนอราคา/ใบกำกับ และทำอะไรในหลังบ้าน">
        <button className="btn" onClick={() => { setMsg(null); setForm(NEW); }}><Icon name="plus" /> เพิ่มผู้ใช้</button>
      </PageHead>
      <Msg msg={msg} />
      <Loading error={error} loading={loading}>
        <div className="card flush">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>ชื่อ</th><th>สิทธิ์</th><th className="hide-sm">เข้าใช้ล่าสุด</th><th className="r">เอกสารที่ออก</th><th /></tr></thead>
              <tbody>
                {(data || []).map((u) => (
                  <tr key={u.id} className={u.active ? '' : 'muted-row'}>
                    <td>
                      <b>{u.name}</b>{u.id === me.id && <span className="tag ok" style={{ marginLeft: 6 }}>คุณ</span>}
                      {!u.active && <span className="tag void">ปิดบัญชี</span>}
                      <small className="sub-note">{u.email}{u.phone ? ' · ' + u.phone : ''}</small>
                    </td>
                    <td>{ROLE_LABEL[u.role] || u.role}</td>
                    <td className="hide-sm">{when(u.last_login_at)}</td>
                    <td className="r"><a href={'/admin/logs?user=' + u.id}>{num(u.docs)} ใบ</a></td>
                    <td className="r"><button className="btn outline small" onClick={() => { setMsg(null); setForm(u); }}><Icon name="edit" /> แก้ไข</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Loading>
      {form && (
        <UserForm u={form} me={me} onClose={() => setForm(null)}
          onDone={(text) => { setForm(null); setMsg({ kind: 'ok', text }); reload(); }} />
      )}
    </>
  );
}
