'use client';
// ฟอร์มใบ Cer (ใช้ทั้งออกใหม่และแก้ไข) + ตัวอย่างหน้าตาจริงด้านล่าง
import { Field, Msg } from './ui';
import Icon from './Icon';
import CertSheet from './CertSheet';
import DocPreview from './DocPreview';

export default function CertForm({ f, setF, onSubmit, busy, msg, editing, extra }) {
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const thaiName = /[฀-๿]/.test(f.shipper_name || '');
  return (
    <>
      <form className="card cert-form" onSubmit={onSubmit}>
        <div className="form-grid">
          {extra}
          <Field label="เลขที่" hint={editing ? 'เลขที่เดิม แก้ไม่ได้' : 'ระบบรันต่อให้ · ใบแรกในระบบแก้ให้ตรงเลขล่าสุดของกระดาษได้'}>
            <input value={f.cert_no || ''} onChange={set('cert_no')} disabled={editing} placeholder="2026/10031" />
          </Field>
          <Field label="วันที่ใบ Cer (Dated)" hint="ลงย้อนหลังหรือล่วงหน้าได้"><input type="date" required value={f.cert_date || ''} onChange={set('cert_date')} /></Field>
          <Field label="ชื่อ Shipper (ภาษาอังกฤษ) *" wide hint={thaiName ? '⚠ ต้องเป็นภาษาอังกฤษ' : 'ระบบจำไว้ ครั้งหน้าเติมให้เอง'}>
            <input required value={f.shipper_name || ''} onChange={set('shipper_name')} placeholder="เช่น ABC COMPANY CO.,LTD." className={thaiName ? 'bad' : ''} />
          </Field>
          <Field label="ที่อยู่ Shipper (ภาษาอังกฤษ)" wide hint="บรรทัดละ 1 แถวเหมือนบนกระดาษ">
            <textarea rows={2} value={f.shipper_address || ''} onChange={set('shipper_address')} placeholder={'เช่น 99 Moo 1, Tambon Sample,\nAmphoe Muang, Province 10000'} />
          </Field>
          <Field label="Number and Description *" wide hint={editing ? 'บรรทัดละรายการ เช่น PALLET SIZE 80x120 cm. = 200 Pcs.' : '1 ชนิด = 1 ใบ Cer · แต่ละบรรทัดจะแยกออกเป็นคนละใบ (เลขรันต่อกัน) เอาบรรทัดออกได้ถ้าไม่ต้องการ'}>
            <textarea rows={2} required value={f.description || ''} onChange={set('description')} />
          </Field>
          <Field label="IPPC Standard Process (วันอบ)" hint="ตั้งต้นก่อนวันที่ใบ Cer 2 วัน"><input type="date" value={f.process_date || ''} onChange={set('process_date')} /></Field>
          <Msg msg={msg} />
          <div className="modal-actions wide">
            <button className="btn" disabled={busy}><Icon name="check" /> {busy ? 'กำลังบันทึก…' : editing ? 'บันทึกการแก้ไข' : 'ออกใบ Cer'}</button>
          </div>
        </div>
      </form>
      <p className="muted" style={{ margin: '18px 0 8px' }}>ตัวอย่างหน้าตาจริง</p>
      <DocPreview id="cert-preview"><CertSheet c={{ ...f, cert_no: f.cert_no || '(เลขอัตโนมัติ)', status: 'active' }} /></DocPreview>
    </>
  );
}
