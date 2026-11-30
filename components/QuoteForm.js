'use client';
import { useEffect, useState } from 'react';
import { PRODUCTS } from '@/lib/products';
import { SITE } from '@/lib/site';

const OPTIONS = [...PRODUCTS.map((p) => p.quoteLabel), 'อื่น ๆ'];

export default function QuoteForm() {
  const [product, setProduct] = useState(OPTIONS[0]);

  useEffect(() => {
    const qp = new URLSearchParams(window.location.search).get('product');
    if (qp && OPTIONS.includes(qp)) setProduct(qp);
  }, []);

  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = encodeURIComponent('ขอใบเสนอราคา - ' + product);
    const body = encodeURIComponent(
      'ชื่อผู้ติดต่อ: ' + f.get('name') +
      '\nบริษัท: ' + (f.get('company') || '-') +
      '\nโทรศัพท์: ' + f.get('phone') +
      '\nอีเมล: ' + (f.get('email') || '-') +
      '\nสินค้าที่สนใจ: ' + product +
      '\nรายละเอียด: ' + (f.get('detail') || '-')
    );
    window.location.href = 'mailto:' + SITE.email + '?subject=' + subject + '&body=' + body;
    setSent(true);
  }
  const [sent, setSent] = useState(false);

  return (
    <form className="contact-form" onSubmit={submit} data-hide-mbar>
      <h3 style={{ margin: '0 0 5px' }}>ส่งคำขอใบเสนอราคา</h3>
      <p className="form-lead">กรอกข้อมูลเบื้องต้น ระบบจะเปิดอีเมลเพื่อส่งรายละเอียดถึงบริษัท</p>
      <div className="field-grid">
        <div className="field"><label htmlFor="name">ชื่อผู้ติดต่อ *</label><input id="name" name="name" required placeholder="ชื่อ-นามสกุล" /></div>
        <div className="field"><label htmlFor="company">บริษัท</label><input id="company" name="company" placeholder="ชื่อบริษัท" /></div>
        <div className="field"><label htmlFor="phone">เบอร์โทรศัพท์ *</label><input id="phone" name="phone" type="tel" required placeholder="เบอร์ที่ติดต่อได้" /></div>
        <div className="field"><label htmlFor="email">อีเมล</label><input id="email" name="email" type="email" placeholder="name@company.com" /></div>
      </div>
      <div className="field">
        <label htmlFor="product">สินค้าที่สนใจ</label>
        <select id="product" value={product} onChange={(e) => setProduct(e.target.value)}>
          {OPTIONS.map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="detail">รายละเอียด / ขนาด / จำนวนที่ต้องการ</label>
        <textarea id="detail" name="detail" placeholder="ระบุขนาด จำนวน หรือแนบรายละเอียดในอีเมลภายหลังได้" />
      </div>
      <button className="btn submit" type="submit">ส่งคำขอใบเสนอราคา →</button>
      {sent && (
        <div className="form-sent" role="status">
          ✓ เปิดแอปอีเมลแล้ว กด “ส่ง” ในแอปอีเมลเพื่อส่งถึงบริษัท<br />
          ถ้าแอปอีเมลไม่เปิด โทร <a href={SITE.phoneHref}><b>{SITE.phone}</b></a> หรือส่งอีเมลถึง <a href={'mailto:' + SITE.email}>{SITE.email}</a>
        </div>
      )}
      <p className="form-note">
        ปุ่มนี้จะเปิดแอปอีเมลพร้อมข้อความที่กรอกไว้ · ต้องการคุยเร็วกว่า? โทร <a href={SITE.phoneHref}><b>{SITE.phone}</b></a>
      </p>
    </form>
  );
}
