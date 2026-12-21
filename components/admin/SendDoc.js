'use client';
// ส่งเอกสารให้ลูกค้า: ดาวน์โหลด PDF · แชร์ไป LINE (หน้าต่างแชร์ของเครื่อง) · ส่งอีเมลแนบ PDF
import { useEffect, useState } from 'react';
import { useAdmin } from './AdminShell';
import { Modal, Field, Msg } from './ui';
import Icon from './Icon';
import { docToPdf, downloadBlob, shareFile, fileToBase64 } from './pdf';
import { docTitle } from '@/lib/docs';
import { SITE } from '@/lib/site';

function defaultMessage(s, user) {
  const label = docTitle(s).label;
  const isQuote = s.doc_type === 'quote';
  return [
    `เรียน ${s.cust_contact || s.attention || 'ฝ่ายจัดซื้อ'}`,
    s.cust_name,
    '',
    `${SITE.legalTh} ขอส่ง${label} เลขที่ ${s.doc_no} ตามไฟล์ PDF ที่แนบมา`,
    isQuote ? 'หากต้องการสั่งซื้อ กรุณายืนยันกลับทางอีเมลนี้ หรือโทรหาฝ่ายขาย' : '',
    `สอบถามเพิ่มเติม ติดต่อ ${user.name} โทร ${user.phone || SITE.phone}`,
    '',
    'ขอบคุณ',
    user.name,
    SITE.legalTh,
    `โทร ${user.phone || SITE.phone} · ${SITE.email}`,
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}

export default function SendDoc({ s, copy, containerId, onClose }) {
  const { api, user, readOnly } = useAdmin();
  const label = docTitle(s).label;
  const fileBase = `${label} ${s.doc_no}`;
  const [file, setFile] = useState(null); // PDF ที่ทำแล้ว (ทำครั้งเดียว)
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [mail, setMail] = useState(null); // null = ยังไม่รู้ว่าตั้งค่าอีเมลแล้วไหม
  const [f, setF] = useState({ to: s.cust_email || '', cc: '', subject: `${label} ${s.doc_no} — ${SITE.legalTh}`, message: defaultMessage(s, user) });

  useEffect(() => {
    api('/api/admin/sales/' + s.id + '/email').then((j) => setMail(j.ready)).catch(() => setMail(false));
  }, [api, s.id]);

  async function pdf() {
    if (file) return file;
    const el = document.getElementById(containerId);
    const made = await docToPdf(el, `${fileBase}${copy === 'สำเนา' ? ' (สำเนา)' : ''}`);
    setFile(made);
    return made;
  }
  async function run(kind, fn) {
    setBusy(kind); setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ kind: 'err', text: e.message || 'ทำไม่สำเร็จ' });
    } finally {
      setBusy('');
    }
  }

  const download = () => run('dl', async () => { downloadBlob(await pdf()); setMsg({ kind: 'ok', text: '✓ ดาวน์โหลด PDF แล้ว' }); });
  const share = () => run('share', async () => {
    const file = await pdf();
    const ok = await shareFile(file, `${label} ${s.doc_no} จาก ${SITE.legalTh}`);
    if (!ok) {
      downloadBlob(file);
      setMsg({ kind: 'ok', text: 'เครื่องนี้แชร์ไฟล์ตรงไม่ได้ — ดาวน์โหลด PDF ให้แล้ว ลากไฟล์ไปวางในแชท LINE ได้เลย' });
    }
  });
  const send = (e) => {
    e.preventDefault();
    run('mail', async () => {
      const file = await pdf();
      await api('/api/admin/sales/' + s.id + '/email', {
        method: 'POST',
        body: { ...f, filename: file.name, pdf: await fileToBase64(file) },
      });
      setMsg({ kind: 'ok', text: `✓ ส่งอีเมลถึง ${f.to} แล้ว (ลูกค้ากดตอบกลับจะมาที่อีเมล ${user.email})` });
    });
  };

  return (
    <Modal title={'ส่ง' + label + ' ' + s.doc_no} onClose={onClose} wide>
      <div className="send-quick">
        <button type="button" className="btn outline" onClick={download} disabled={!!busy}><Icon name="download" /> {busy === 'dl' ? 'กำลังทำ PDF…' : 'ดาวน์โหลด PDF'}</button>
        <button type="button" className="btn line" onClick={share} disabled={!!busy}><Icon name="share" /> {busy === 'share' ? 'กำลังทำ PDF…' : 'แชร์ไป LINE / แอปอื่น'}</button>
      </div>
      <p className="muted small-note">PDF ใช้หน้าตาเดียวกับที่พิมพ์ ({copy}) · บนมือถือ กด “แชร์” แล้วเลือก LINE ส่งให้ลูกค้าได้เลย</p>

      {!readOnly && <form className="form-grid send-mail" onSubmit={send}>
        <h3 className="wide">ส่งทางอีเมล (แนบ PDF)</h3>
        {mail === false && (
          <div className="msg warn wide">ยังไม่ได้ตั้งค่าอีเมลสำหรับส่ง — ผู้ดูแลต้องใส่ SMTP_USER และ SMTP_PASS (App Password ของ Gmail) ใน Vercel ก่อน ดูขั้นตอนใน ADMIN-SETUP.md · ระหว่างนี้ใช้ดาวน์โหลด/แชร์ด้านบนได้</div>
        )}
        <Field label="ถึง *" hint={s.cust_email ? '' : 'ลูกค้ายังไม่มีอีเมลในระบบ — ใส่เองได้ หรือเพิ่มที่เมนูลูกค้า'}>
          <input type="email" multiple required value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} placeholder="customer@company.com" />
        </Field>
        <Field label="สำเนาถึง (CC)"><input type="email" multiple value={f.cc} onChange={(e) => setF({ ...f, cc: e.target.value })} placeholder="คั่นด้วย , ได้หลายคน" /></Field>
        <Field label="หัวเรื่อง" wide><input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
        <Field label="ข้อความ" wide><textarea rows={9} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ปิด</button>
          <button className="btn" disabled={!!busy || mail === false}><Icon name="send" /> {busy === 'mail' ? 'กำลังส่ง…' : 'ส่งอีเมล'}</button>
        </div>
      </form>}
    </Modal>
  );
}
