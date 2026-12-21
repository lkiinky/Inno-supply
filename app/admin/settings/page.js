'use client';
import { useState } from 'react';
import { useAdmin, downloadFile } from '@/components/admin/AdminShell';
import { PageHead, Msg } from '@/components/admin/ui';
import DriveBackup from '@/components/admin/DriveBackup';
import Icon from '@/components/admin/Icon';
import CertSignerCard from '@/components/admin/CertSignerCard';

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

// ตั้งค่าระบบ — ลายเซ็น = Super Admin เท่านั้น · สำรองข้อมูล = ผู้ดูแลทั่วไปทำได้
export default function SettingsPage() {
  const { isAdmin, isSuper } = useAdmin();
  if (!isAdmin) return <div className="msg err" role="alert">เฉพาะผู้ดูแลระบบ</div>;
  return (
    <>
      <PageHead title="ตั้งค่า" sub={isSuper ? 'ลายเซ็นใบ Cer · สำรองข้อมูล' : 'สำรองข้อมูล'} />
      {isSuper && <CertSignerCard />}
      <Backup />
      <DriveBackup />
      {!isSuper && <p className="muted" style={{ marginTop: 14 }}>ลายเซ็นใบ Cer จัดการได้เฉพาะ Super Admin เท่านั้น</p>}
    </>
  );
}
