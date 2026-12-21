'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, Modal, Field, Msg } from '@/components/admin/ui';
import CertSheet from '@/components/admin/CertSheet';
import CertForm from '@/components/admin/CertForm';
import DocPreview, { printDoc } from '@/components/admin/DocPreview';
import DocNav from '@/components/admin/DocNav';
import Icon from '@/components/admin/Icon';
import { docToPdf, downloadBlob, shareFile } from '@/components/admin/pdf';
import { when } from '@/lib/format';

const day = (v) => (v ? String(v).slice(0, 10) : '');

function VoidForm({ c, onDone, onClose }) {
  const { api } = useAdmin();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/admin/certs/' + c.id, { method: 'POST', body: { action: 'void', reason } });
      onDone();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }
  return (
    <Modal title={'ยกเลิกใบ Cer ' + c.cert_no} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="เหตุผลที่ยกเลิก *" wide><input required autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ออกผิดลูกค้า" /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ไม่ยกเลิก</button>
          <button className="btn danger" disabled={busy || !reason.trim()}>{busy ? 'กำลังยกเลิก…' : 'ยืนยันยกเลิก'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function CertDetail() {
  const { id } = useParams();
  const { api } = useAdmin();
  const { data: c, error, loading, reload } = useApi('/api/admin/certs/' + id);
  const [edit, setEdit] = useState(null);
  const [voiding, setVoiding] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');
  useEffect(() => { setIsNew(new URLSearchParams(window.location.search).get('new') === '1'); }, [id]);

  const fileName = () => `Certificate ${c.cert_no} ${c.shipper_name}`;
  async function run(kind, fn) {
    setBusy(kind); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ kind: 'err', text: e.message }); } finally { setBusy(''); }
  }
  const download = () => run('dl', async () => downloadBlob(await docToPdf(document.getElementById('cert-page'), fileName())));
  const share = () => run('share', async () => {
    const file = await docToPdf(document.getElementById('cert-page'), fileName());
    if (!(await shareFile(file, `Certificate of Heat Treatment ${c.cert_no}`))) {
      downloadBlob(file);
      setMsg({ kind: 'ok', text: 'เครื่องนี้แชร์ไฟล์ตรงไม่ได้ — ดาวน์โหลด PDF ให้แล้ว ลากไปวางในแชท LINE ได้เลย' });
    }
  });
  // เปิดแก้ไข: ใบที่ยังไม่มีลายเซ็น ดึงลายเซ็นปัจจุบันมาแสดงในตัวอย่าง (บันทึกแล้วจะใส่ให้จริง)
  async function startEdit() {
    setMsg(null);
    const f = { cert_no: c.cert_no, cert_date: day(c.cert_date), process_date: day(c.process_date), shipper_name: c.shipper_name, shipper_address: c.shipper_address || '', description: c.description, signer_name: c.signer_name, signature: c.signature };
    if (!c.signature || !c.signer_name) {
      try {
        const p = await api('/api/admin/certs/prefill');
        f.signer_name = c.signer_name || p.signer_name;
        f.signature = c.signature || p.signature;
      } catch { /* แสดงแบบเดิม */ }
    }
    setEdit(f);
  }
  async function save(e) {
    e.preventDefault();
    setBusy('save'); setMsg(null);
    try {
      await api('/api/admin/certs/' + c.id, { method: 'PATCH', body: edit });
      setEdit(null);
      setMsg({ kind: 'ok', text: '✓ บันทึกการแก้ไขแล้ว' });
      reload();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy('');
    }
  }

  return (
    <Loading error={error} loading={loading}>
      {c && (
        <div className="doc-detail">
          <div className="no-print">
            {isNew && <div className="msg ok">✓ ออกใบ Cer {c.cert_no} เรียบร้อย</div>}
            {!edit && <Msg msg={msg} />}
            <WriteOnly>{!edit && c.status === 'active' && !c.signature && <div className="msg">ใบนี้ออกก่อนตั้งลายเซ็น — กด <b>แก้ไข</b> แล้ว <b>บันทึก</b> ระบบจะใส่ลายเซ็นและชื่อผู้ลงนามให้ (เลขที่เดิม ไม่ต้องออกใบใหม่)</div>}</WriteOnly>
            <div className="adm-head">
              <div>
                <div className="back-nav"><Link className="text-link" href="/admin/certs">← ใบ Cer ทั้งหมด</Link><DocNav nav={c.nav} base="/admin/certs/" /></div>
                <h1>{c.cert_no} {c.status === 'void' && <span className="tag void">ยกเลิกแล้ว</span>}</h1>
                {c.status === 'void' && <p className="muted">เหตุผล: {c.void_reason}</p>}
                <p className="muted">
                  {c.sale_id ? <>คู่กับใบกำกับ <Link className="docref" href={'/admin/sales/' + c.sale_id}>{c.sale_doc_no}</Link> · </> : ''}
                  {c.po_no ? <>PO {c.po_no} · </> : ''}
                  {c.quote_id ? <>ใบเสนอราคา <Link className="docref" href={'/admin/sales/' + c.quote_id}>{c.quote_doc_no}</Link> · </> : ''}
                  {c.created_by_name ? `ออกโดย ${c.created_by_name} · ${when(c.created_at)}` : ''}
                </p>
              </div>
              {!edit && (
                <div className="adm-head-actions">
                  <button className="btn" onClick={() => printDoc('cert-page')}><Icon name="print" /> พิมพ์</button>
                  <button className="btn outline" onClick={download} disabled={!!busy}><Icon name="download" /> {busy === 'dl' ? 'กำลังทำ PDF…' : 'PDF'}</button>
                  <button className="btn line" onClick={share} disabled={!!busy}><Icon name="share" /> {busy === 'share' ? 'กำลังทำ PDF…' : 'แชร์ LINE'}</button>
                  <WriteOnly>{c.status === 'active' && (
                    <button className="btn outline" onClick={startEdit}>
                      <Icon name="edit" /> แก้ไข
                    </button>
                  )}</WriteOnly>
                  <WriteOnly>{c.status === 'active' && <button className="btn outline danger-o" onClick={() => setVoiding(true)}>ยกเลิก</button>}</WriteOnly>
                </div>
              )}
            </div>
          </div>
          {edit ? (
            <div className="no-print">
              <CertForm f={edit} setF={setEdit} onSubmit={save} busy={busy === 'save'} msg={msg} editing
                extra={<div className="wide"><button type="button" className="btn outline small" onClick={() => { setEdit(null); setMsg(null); }}>← ไม่แก้แล้ว</button></div>} />
            </div>
          ) : (
            <DocPreview id="cert-page"><CertSheet c={c} /></DocPreview>
          )}
          {voiding && <VoidForm c={c} onClose={() => setVoiding(false)} onDone={() => { setVoiding(false); reload(); }} />}
        </div>
      )}
    </Loading>
  );
}
