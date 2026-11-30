'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, Modal, Field, Msg } from '@/components/admin/ui';
import { baht, bahtText, num, thaiDate } from '@/lib/format';
import { SITE } from '@/lib/site';

function VoidForm({ sale, onDone, onClose }) {
  const { api } = useAdmin();
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/admin/sales/' + sale.id, { method: 'POST', body: { action: 'void', reason } });
      onDone();
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }
  return (
    <Modal title={'ยกเลิกใบกำกับ ' + sale.doc_no} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <p className="wide muted" style={{ margin: 0 }}>เลขที่เอกสารจะยังอยู่ในระบบ (ห้ามลบตามหลักบัญชี) แต่จะไม่นับในยอดขาย และสินค้าจะถูกคืนเข้าสต็อก</p>
        <Field label="เหตุผลที่ยกเลิก *" wide><input required autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ลูกค้าขอเปลี่ยนชื่อผู้ซื้อ ออกใบใหม่แทน" /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ไม่ยกเลิก</button>
          <button className="btn danger" disabled={busy || !reason.trim()}>{busy ? 'กำลังยกเลิก…' : 'ยืนยันยกเลิกใบกำกับ'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function SaleDetail() {
  const { id } = useParams();
  const { data: s, error, loading, reload } = useApi('/api/admin/sales/' + id);
  const [copy, setCopy] = useState('ต้นฉบับ');
  const [voiding, setVoiding] = useState(false);
  const [isNew, setIsNew] = useState(false);
  useEffect(() => { setIsNew(new URLSearchParams(window.location.search).get('new') === '1'); }, []);

  const isTax = s && Number(s.vat_rate) > 0;
  const title = isTax ? 'ใบกำกับภาษี' : 'ใบส่งของ / ใบแจ้งหนี้';
  const blank = s ? Math.max(0, 8 - s.lines.length) : 0;

  return (
    <Loading error={error} loading={loading}>
      {s && (
        <>
          <div className="no-print">
            {isNew && <div className="msg ok">✓ ออกใบกำกับ {s.doc_no} และตัดสต็อกเรียบร้อยแล้ว</div>}
            <div className="adm-head">
              <div>
                <Link className="text-link" href="/admin/sales">← รายการขาย</Link>
                <h1>{s.doc_no} {s.status === 'void' && <span className="tag void">ยกเลิกแล้ว</span>}</h1>
                {s.status === 'void' && <p className="muted">เหตุผล: {s.void_reason}</p>}
              </div>
              <div className="adm-head-actions">
                <div className="seg" role="tablist" aria-label="ฉบับ">
                  {['ต้นฉบับ', 'สำเนา'].map((c) => <button key={c} type="button" aria-selected={copy === c} onClick={() => setCopy(c)}>{c}</button>)}
                </div>
                <button className="btn" onClick={() => window.print()}>🖨 พิมพ์ / บันทึก PDF</button>
                {s.status === 'active' && <button className="btn outline danger-o" onClick={() => setVoiding(true)}>ยกเลิกใบนี้</button>}
              </div>
            </div>
          </div>

          <article className={'invoice' + (s.status === 'void' ? ' is-void' : '')}>
            <header className="inv-head">
              <div className="inv-seller">
                <img src="/logo.png" alt="" />
                <div>
                  <b>{SITE.legalTh}</b>
                  <div>{SITE.legal}</div>
                  <div>{SITE.address.join(' ')}</div>
                  <div>โทร {SITE.phone} · {SITE.email}</div>
                  <div>เลขประจำตัวผู้เสียภาษี {SITE.taxId} ({SITE.branch})</div>
                </div>
              </div>
              <div className="inv-title">
                <span className="inv-copy">{copy}</span>
                <h2>{title}</h2>
                {isTax && <div className="inv-en">TAX INVOICE</div>}
              </div>
            </header>

            <section className="inv-meta">
              <div className="inv-buyer">
                <small>ผู้ซื้อ / Customer</small>
                <b>{s.cust_name}</b>
                {s.cust_address && <div>{s.cust_address}</div>}
                {s.cust_tax_id && <div>เลขประจำตัวผู้เสียภาษี {s.cust_tax_id}{s.cust_branch ? ` (${s.cust_branch})` : ''}</div>}
              </div>
              <dl className="inv-doc">
                <dt>เลขที่</dt><dd>{s.doc_no}</dd>
                <dt>วันที่</dt><dd>{thaiDate(s.doc_date)}</dd>
                {s.salesperson && <><dt>พนักงานขาย</dt><dd>{s.salesperson}</dd></>}
              </dl>
            </section>

            <table className="inv-tbl">
              <thead><tr><th className="c">ลำดับ</th><th>รายการ</th><th className="r">จำนวน</th><th className="r">ราคา/หน่วย</th><th className="r">จำนวนเงิน</th></tr></thead>
              <tbody>
                {s.lines.map((l, i) => (
                  <tr key={l.id}><td className="c">{i + 1}</td><td>{l.name}</td><td className="r">{num(l.qty)} {l.unit}</td><td className="r">{baht(l.unit_price)}</td><td className="r">{baht(l.amount)}</td></tr>
                ))}
                {Array.from({ length: blank }).map((_, i) => <tr key={'b' + i} className="blank"><td colSpan={5}>&nbsp;</td></tr>)}
              </tbody>
            </table>

            <section className="inv-foot">
              <div className="inv-words">
                <small>จำนวนเงิน (ตัวอักษร)</small>
                <b>{bahtText(s.total)}</b>
                {s.note && <p><small>หมายเหตุ</small><br />{s.note}</p>}
              </div>
              <dl className="inv-sum">
                <dt>รวมเป็นเงิน</dt><dd>{baht(s.subtotal)}</dd>
                <dt>ภาษีมูลค่าเพิ่ม {Number(s.vat_rate)}%</dt><dd>{baht(s.vat)}</dd>
                <dt className="grand">จำนวนเงินรวมทั้งสิ้น</dt><dd className="grand">{baht(s.total)}</dd>
              </dl>
            </section>

            <section className="inv-sign">
              <div><span />ผู้รับสินค้า<small>วันที่ ........./........./.........</small></div>
              <div><span />ผู้รับเงิน<small>วันที่ ........./........./.........</small></div>
              <div><span />ผู้มีอำนาจลงนาม<small>{SITE.legalTh}</small></div>
            </section>
          </article>

          {voiding && <VoidForm sale={s} onClose={() => setVoiding(false)} onDone={() => { setVoiding(false); reload(); }} />}
        </>
      )}
    </Loading>
  );
}
