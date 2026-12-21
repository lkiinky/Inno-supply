'use client';
import './settings.css';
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
    <section className="card local-copy">
      <h2><span className="pref-icon"><Icon name="download" /></span>ดาวน์โหลดลงเครื่อง</h2>
      <p>เก็บข้อมูลธุรกิจเป็นไฟล์ JSON สำหรับใช้งานนอกระบบ ไฟล์นี้ไม่ได้เข้ารหัส ควรเก็บในที่ปลอดภัย</p>
      <button className="btn outline" onClick={download} disabled={busy}><Icon name="download" /> {busy ? 'กำลังเตรียมไฟล์…' : 'ดาวน์โหลดไฟล์สำรอง'}</button>
      <Msg msg={msg} />
    </section>
  );
}

// ตั้งค่าระบบ — ลายเซ็น = Super Admin เท่านั้น · สำรองข้อมูล = ผู้ดูแลทั่วไปทำได้
export default function SettingsPage() {
  const { isAdmin, isSuper } = useAdmin();
  const [cert,setCert]=useState(false);
  if (!isAdmin) return <div className="msg err" role="alert">เฉพาะผู้ดูแลระบบ</div>;
  return (
    <div className="prefs">
      <PageHead title="ตั้งค่า" sub={isSuper?'จัดการการสำรองข้อมูลและลายเซ็นเอกสาร':'จัดการการสำรองข้อมูลของบริษัท'} />
      {isSuper && <div className="pref-switch" role="group" aria-label="หมวดการตั้งค่า">
        <button aria-pressed={!cert} onClick={()=>setCert(false)}><Icon name="download"/> สำรองข้อมูล</button>
        <button aria-pressed={cert} onClick={()=>setCert(true)}><Icon name="cert"/> ลายเซ็นใบ Cer</button>
      </div>}
      <div hidden={cert}><div className="pref-grid"><DriveBackup/><Backup/></div></div>
      {isSuper && <div hidden={!cert} className="pref-sign"><CertSignerCard/></div>}
    </div>
  );
}
