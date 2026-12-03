'use client';
// ตั้งค่า > ลายเซ็นใบ Cer: อัปโหลด PDF หรือรูป -> ตัดเหลือแค่ลายเซ็น พื้นหลังโปร่งใส (ทำในเครื่อง ไม่ส่งไฟล์ต้นฉบับขึ้นเซิร์ฟเวอร์)
import { useEffect, useState } from 'react';
import { useAdmin } from './AdminShell';
import { Field, Msg } from './ui';
import Icon from './Icon';

// วาดหน้าแรกของ PDF ลง canvas
async function pdfToCanvas(file) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 3 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    return canvas;
  } finally {
    task.destroy?.();
  }
}

async function imageToCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('เปิดรูปไม่ได้ — ใช้ไฟล์ PDF, JPG หรือ PNG'));
      i.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ตัดขอบให้เหลือเฉพาะเส้นหมึก + ทำพื้นขาวให้โปร่งใส -> PNG ขนาดพอดีพิมพ์
function extractSignature(src) {
  const { width: w, height: h } = src;
  const data = src.getContext('2d').getImageData(0, 0, w, h);
  const px = data.data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      if (lum < 190) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        // หมึก: ทึบตามความเข้ม (ขอบเส้นนุ่ม)
        px[i + 3] = Math.min(255, Math.round((235 - lum) * 2.2));
      } else {
        px[i + 3] = lum < 235 ? Math.round((235 - lum) * 2.2) : 0;
      }
    }
  }
  if (maxX < 0) throw new Error('ไม่เจอลายเซ็นในไฟล์ — ใช้ปากกาสีเข้มบนกระดาษขาว');
  src.getContext('2d').putImageData(data, 0, 0);
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04) + 4;
  const cx = Math.max(0, minX - pad), cy = Math.max(0, minY - pad);
  const cw = Math.min(w, maxX + pad) - cx, ch = Math.min(h, maxY + pad) - cy;
  // ย่อให้ไม่เกิน 600 x 240 px (คมพอสำหรับพิมพ์ ไฟล์เล็ก)
  const k = Math.min(1, 600 / cw, 240 / ch);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(cw * k));
  out.height = Math.max(1, Math.round(ch * k));
  out.getContext('2d').drawImage(src, cx, cy, cw, ch, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

export default function CertSignerCard() {
  const { api } = useAdmin();
  const [cur, setCur] = useState(null);
  const [name, setName] = useState('');
  const [sig, setSig] = useState(undefined); // undefined = ไม่เปลี่ยน, null = ลบ, string = ใหม่
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api('/api/admin/cert-signer').then((s) => { setCur(s); setName(s.name || ''); }).catch((e) => setMsg({ kind: 'err', text: e.message }));
  }, [api]);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('read'); setMsg(null);
    try {
      if (file.size > 15_000_000) throw new Error('ไฟล์ใหญ่เกินไป (เกิน 15 MB)');
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const canvas = isPdf ? await pdfToCanvas(file) : await imageToCanvas(file);
      setSig(extractSignature(canvas));
      setMsg({ kind: 'ok', text: 'ตัดลายเซ็นแล้ว — ตรวจตัวอย่างด้านล่าง แล้วกดบันทึก' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message || 'อ่านไฟล์ไม่สำเร็จ' });
    } finally {
      setBusy('');
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy('save'); setMsg(null);
    try {
      const s = await api('/api/admin/cert-signer', { method: 'PUT', body: { name, ...(sig !== undefined ? { signature: sig } : {}) } });
      setCur(s); setSig(undefined);
      setMsg({ kind: 'ok', text: '✓ บันทึกแล้ว — ใบ Cer ที่ออกหลังจากนี้ใช้ลายเซ็นนี้ (ใบเก่าไม่เปลี่ยน) · ลายเซ็นถูกซ่อนจากหน้านี้แล้ว' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy('');
    }
  }

  // แสดงรูปเฉพาะลายเซ็นที่เพิ่งเลือก (ก่อนบันทึก) — ลายเซ็นที่บันทึกแล้วไม่แสดง
  const has = sig !== undefined ? !!sig : !!cur?.hasSignature;
  const thai = /[฀-๿]/.test(name);
  return (
    <section className="card">
      <h2 className="card-title"><Icon name="cert" /> ลายเซ็นใบ Cer (ISPM 15)</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        ใช้ลายเซ็นเดียวของผู้ลงนามใบ Cer พิมพ์บนใบ Cer ทุกใบ · เซ็นบนกระดาษขาวด้วยปากกาสีเข้ม แล้วสแกน/ถ่ายรูปเป็น PDF หรือรูป
        — ระบบตัดเหลือแค่ลายเซ็นให้ (เก็บในฐานข้อมูลเท่านั้น)
      </p>
      <form className="form-grid" onSubmit={save}>
        <Field label="ชื่อผู้ลงนาม (ภาษาอังกฤษ)" hint={thai ? '⚠ ต้องเป็นภาษาอังกฤษ' : 'พิมพ์ใต้ลายเซ็น เช่น (Firstname Lastname)'}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Firstname Lastname" className={thai ? 'bad' : ''} />
        </Field>
        <div className="fld">
          <span>ไฟล์ลายเซ็น</span>
          <label className="btn outline sig-upload">
            <Icon name="download" style={{ transform: 'rotate(180deg)' }} /> {busy === 'read' ? 'กำลังอ่านไฟล์…' : 'เลือกไฟล์ PDF / รูป'}
            <input type="file" accept="application/pdf,.pdf,image/png,image/jpeg" onChange={pick} hidden disabled={!!busy} />
          </label>
        </div>
        <div className="sig-preview wide">
          {sig ? <img src={sig} alt="ตัวอย่างลายเซ็น" />
            : has ? <span className="muted">✓ มีลายเซ็นในระบบแล้ว (ซ่อนไว้) — เลือกไฟล์ใหม่ถ้าต้องการเปลี่ยน</span>
            : <span className="muted">{sig === null ? 'จะลบลายเซ็นเมื่อกดบันทึก' : 'ยังไม่มีลายเซ็น'} — ใบ Cer จะเว้นที่ให้เซ็นมือ</span>}
          <div className="sig-preview-name">({name || '…'})</div>
        </div>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          {has && <button type="button" className="btn outline danger-o" onClick={() => { setSig(null); setMsg(null); }} disabled={!!busy}>ลบลายเซ็น</button>}
          <button className="btn" disabled={!!busy || thai}><Icon name="check" /> {busy === 'save' ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </div>
      </form>
    </section>
  );
}
