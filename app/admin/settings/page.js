'use client';
import { useState } from 'react';
import { useAdmin, downloadFile } from '@/components/admin/AdminShell';
import { PageHead, Msg, Field } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';
import CertSignerCard from '@/components/admin/CertSignerCard';

const CONFIRM_TEXT = 'ล้างข้อมูลทดสอบ';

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
      setMsg({ kind: 'ok', text: `✓ ล้างแล้ว: เอกสาร ${r.docs} ใบ (ลูกค้ายังอยู่ครบ)${r.zeroStock ? ' และตั้งยอดสต็อกเป็น 0' : ''} — เอกสารใบถัดไปจะเริ่มที่ 001` });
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
        ลบใบเสนอราคา ใบกำกับภาษี ใบเสร็จ ใบ Cer คำขอราคา ประวัติเข้า-ออกสต็อก และประวัติการใช้งานทั้งหมด แล้วเริ่มเลขที่เอกสารใหม่ที่ 001 —
        <b> ลูกค้า รายการสินค้า และผู้ใช้ยังอยู่</b> · ย้อนกลับไม่ได้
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

// ตั้งค่าระบบ — ลายเซ็น/ล้างข้อมูล = Super Admin เท่านั้น · สำรองข้อมูล = ผู้ดูแลทั่วไปทำได้
export default function SettingsPage() {
  const { isAdmin, isSuper } = useAdmin();
  if (!isAdmin) return <div className="msg err" role="alert">เฉพาะผู้ดูแลระบบ</div>;
  return (
    <>
      <PageHead title="ตั้งค่า" sub={isSuper ? 'ลายเซ็นใบ Cer · สำรองข้อมูล · ล้างข้อมูลทดสอบ' : 'สำรองข้อมูล'} />
      {isSuper && <CertSignerCard />}
      <Backup />
      {isSuper && <ResetTestData />}
      {!isSuper && <p className="muted" style={{ marginTop: 14 }}>ลายเซ็นใบ Cer และล้างข้อมูลทดสอบ จัดการได้เฉพาะ Super Admin เท่านั้น</p>}
    </>
  );
}
