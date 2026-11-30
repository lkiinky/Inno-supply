'use client';
import { useEffect, useState } from 'react';
import { PRODUCTS } from '@/lib/products';
import { SITE } from '@/lib/site';

const OPTIONS = [...PRODUCTS.map((p) => p.quoteLabel), 'อื่น ๆ'];

// ฟอร์มขอใบเสนอราคา: ส่งเข้าระบบหลังบ้าน (เมนู "คำขอราคา") ไม่ต้องพึ่งแอปอีเมลของลูกค้า
export default function QuoteForm() {
  const [product, setProduct] = useState(OPTIONS[0]);
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');

  useEffect(() => {
    const qp = new URLSearchParams(window.location.search).get('product');
    if (qp && OPTIONS.includes(qp)) setProduct(qp);
  }, []);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    setState('sending');
    setError('');
    try {
      const r = await fetch('/api/quote-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, product }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'ส่งไม่สำเร็จ');
      setState('sent');
      form.reset();
    } catch (err) {
      setError(err.message);
      setState('error');
    }
  }

  if (state === 'sent') {
    return (
      <div className="contact-form form-done" data-hide-mbar role="status">
        <div className="done-mark" aria-hidden="true">✓</div>
        <h3>ได้รับคำขอแล้ว ขอบคุณครับ</h3>
        <p>ทีมขายจะติดต่อกลับโดยเร็วที่สุดในวันทำการ</p>
        <p className="form-note">ต้องการด่วน? โทร <a href={SITE.phoneHref}><b>{SITE.phone}</b></a></p>
        <button type="button" className="btn outline" onClick={() => setState('idle')}>ส่งคำขออื่นเพิ่ม</button>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={submit} data-hide-mbar>
      <h3 style={{ margin: '0 0 5px' }}>ส่งคำขอใบเสนอราคา</h3>
      <p className="form-lead">กรอกข้อมูลเบื้องต้น ทีมขายจะติดต่อกลับพร้อมใบเสนอราคา</p>
      <div className="field-grid">
        <div className="field"><label htmlFor="name">ชื่อผู้ติดต่อ *</label><input id="name" name="name" required maxLength={100} placeholder="ชื่อ-นามสกุล" autoComplete="name" /></div>
        <div className="field"><label htmlFor="company">บริษัท</label><input id="company" name="company" maxLength={150} placeholder="ชื่อบริษัท" autoComplete="organization" /></div>
        <div className="field"><label htmlFor="phone">เบอร์โทรศัพท์ *</label><input id="phone" name="phone" type="tel" required maxLength={30} placeholder="เบอร์ที่ติดต่อได้" autoComplete="tel" /></div>
        <div className="field"><label htmlFor="email">อีเมล</label><input id="email" name="email" type="email" maxLength={100} placeholder="name@company.com" autoComplete="email" /></div>
      </div>
      <div className="field">
        <label htmlFor="product">สินค้าที่สนใจ</label>
        <select id="product" value={product} onChange={(e) => setProduct(e.target.value)}>
          {OPTIONS.map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="detail">รายละเอียด / ขนาด / จำนวนที่ต้องการ</label>
        <textarea id="detail" name="detail" maxLength={2000} placeholder="เช่น พาเลท 4 ทาง 100×120 ซม. 200 ตัว ส่งที่ชลบุรี" />
      </div>
      {/* กับดักบอท: คนมองไม่เห็นช่องนี้ */}
      <div className="hp" aria-hidden="true"><label>เว็บไซต์<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <button className="btn submit" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'กำลังส่ง…' : 'ส่งคำขอใบเสนอราคา →'}</button>
      {state === 'error' && (
        <div className="form-err" role="alert">
          {error} — หรือโทร <a href={SITE.phoneHref}><b>{SITE.phone}</b></a> / อีเมล <a href={'mailto:' + SITE.email}>{SITE.email}</a>
        </div>
      )}
      <p className="form-note">ต้องการคุยเร็วกว่า? โทร <a href={SITE.phoneHref}><b>{SITE.phone}</b></a></p>
    </form>
  );
}
