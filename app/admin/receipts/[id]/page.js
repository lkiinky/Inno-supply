'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, Modal, Field, Msg } from '@/components/admin/ui';
import ReceiptSheet from '@/components/admin/ReceiptSheet';
import DocPreview, { printDoc } from '@/components/admin/DocPreview';
import DocNav from '@/components/admin/DocNav';
import Icon from '@/components/admin/Icon';
import { when, thaiMonth } from '@/lib/format';

function VoidForm({ r, onDone, onClose }) {
  const { api } = useAdmin();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/admin/receipts/' + r.id, { method: 'POST', body: { action: 'void', reason } });
      onDone();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }
  return (
    <Modal title={'ยกเลิก ' + r.doc_no} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <p className="wide muted" style={{ margin: 0 }}>เลขที่ใบเสร็จยังอยู่ในระบบ ยอดของใบกำกับจะกลับเป็นค้างชำระ</p>
        <Field label="เหตุผลที่ยกเลิก *" wide><input required autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ใส่ยอดผิด ออกใบใหม่แทน" /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ไม่ยกเลิก</button>
          <button className="btn danger" disabled={busy || !reason.trim()}>{busy ? 'กำลังยกเลิก…' : 'ยืนยันยกเลิก'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function ReceiptDetail() {
  const { id } = useParams();
  const { data: r, error, loading, reload } = useApi('/api/admin/receipts/' + id);
  const [copy, setCopy] = useState('ต้นฉบับ');
  const [voiding, setVoiding] = useState(false);
  const [isNew, setIsNew] = useState(false);
  useEffect(() => { setIsNew(new URLSearchParams(window.location.search).get('new') === '1'); }, [id]);

  return (
    <Loading error={error} loading={loading}>
      {r && (
        <div className="doc-detail">
          <div className="no-print">
            {isNew && <div className="msg ok">✓ ออกใบเสร็จ {r.doc_no} เรียบร้อย</div>}
            <div className="adm-head">
              <div>
                <div className="back-nav"><Link className="text-link" href="/admin/receipts">← ใบเสร็จทั้งหมด</Link><DocNav nav={r.nav} base="/admin/receipts/" /></div>
                <h1>{r.doc_no} {r.status === 'void' && <span className="tag void">ยกเลิกแล้ว</span>}</h1>
                {r.status === 'void' && <p className="muted">เหตุผล: {r.void_reason}</p>}
                {r.created_by_name && <p className="muted">ออกโดย {r.created_by_name} · {when(r.created_at)}</p>}
                {r.billing_no && <p>อ้างถึงใบวางบิล <Link className="docref" href={'/admin/receipts/billing?bill='+encodeURIComponent(r.billing_no)}>{r.billing_no}</Link></p>}
                <details className="muted">
                  <summary style={{cursor:'pointer'}}>รับชำระ {r.items.length} ใบกำกับ</summary>
                  {Object.values(r.items.reduce((groups,it)=>{
                    const key = JSON.stringify([it.doc_date.slice(0,7),it.quote_id,it.po_no]);
                    (groups[key] ||= []).push(it);
                    return groups;
                  },{})).map(group=>{
                    const first = group[0];
                    return <div key={first.id} style={{marginTop:8}}>
                      <b>{thaiMonth(first.doc_date.slice(0,7))}</b> · {first.po_no && 'PO '+first.po_no+' '}
                      {first.quote_id && <>ใบเสนอราคา <Link className="docref" href={'/admin/sales/'+first.quote_id}>{first.quote_doc_no}</Link></>}
                      <div>{group.map(it=><Link style={{display:'inline-block',marginRight:12}} key={it.id} className="docref" href={'/admin/sales/'+it.sale_id}>{it.doc_no}</Link>)}</div>
                    </div>;
                  })}
                </details>
              </div>
              <div className="adm-head-actions">
                <div className="seg" role="tablist" aria-label="ฉบับ">
                  {['ต้นฉบับ', 'สำเนา'].map((c) => <button key={c} type="button" aria-selected={copy === c} onClick={() => setCopy(c)}>{c}</button>)}
                </div>
                <button className="btn" onClick={() => printDoc('receipt-page')}><Icon name="print" /> พิมพ์ / PDF</button>
                <WriteOnly>{r.status === 'active' && <button className="btn outline danger-o" onClick={() => setVoiding(true)}>ยกเลิก</button>}</WriteOnly>
              </div>
            </div>
          </div>
          <DocPreview id="receipt-page"><ReceiptSheet r={r} copy={copy} /></DocPreview>
          {voiding && <VoidForm r={r} onClose={() => setVoiding(false)} onDone={() => { setVoiding(false); reload(); }} />}
        </div>
      )}
    </Loading>
  );
}
