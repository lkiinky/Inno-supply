import Link from 'next/link';
import { PRODUCTS } from '@/lib/products';
import { SITE } from '@/lib/site';
import QuoteForm from '@/components/QuoteForm';
import MobileBar from '@/components/MobileBar';

const SAMPLE = PRODUCTS[0].sample;

export default function Home() {
  return (
    <>
      <section className="hero" id="home">
        <div className="wrap hero-grid">
          <div className="hero-text">
            <span className="eyebrow hero-eyebrow">INNO SUPPLY · WOODEN PALLET SOLUTION</span>
            <h1>
              <span className="nw">พาเลทไม้และ</span><span className="nw">บรรจุภัณฑ์ไม้</span>
              <br />
              <span className="nw">สำหรับงานอุตสาหกรรม</span>
            </h1>
            <p className="hero-copy">
              ผลิตและจำหน่ายพาเลทไม้ 2 ทาง / 4 ทาง ลังไม้ ขาไม้พาเลท และแพ็คกิ้งไม้ รับผลิตตามแบบและขนาดที่ต้องการ
            </p>
            <div className="hero-actions" data-hide-mbar>
              <a className="btn light" href="#products">ชมสินค้า</a>
              <a className="btn ghost" href="#contact">ขอใบเสนอราคา</a>
            </div>
            <div className="hero-chips">
              <span>✓ รับผลิตตามแบบ</span><span>✓ จัดส่งทั่วประเทศไทย</span>
              <span>✓ อบ ISPM-15 / ตรา IPPC สำหรับงานส่งออก</span>
            </div>
          </div>
          <div className="hero-photo"><img src="/img-factory.jpg" alt="พาเลทไม้ในโรงงานผลิต" /></div>
        </div>
      </section>

      <section className="section products" id="products">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">OUR PRODUCTS</span>
            <h2>สินค้าและบริการของเรา</h2>
            <p>เลือกผลิตภัณฑ์ที่เหมาะกับการจัดเก็บ เคลื่อนย้าย และปกป้องสินค้า หรือส่งแบบให้ทีมงานประเมินงานผลิต</p>
          </div>
          <div className="product-grid">
            {PRODUCTS.map((p) => (
              <Link className="product-card" key={p.slug} href={'/' + p.slug}>
                <div className="product-art"><img src={p.image} alt={p.alt} loading="lazy" /></div>
                <div className="product-body">
                  <h3>{p.short || p.name}</h3>
                  <p>{p.card}</p>
                  <span className="text-link">ดูรายละเอียด →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="proof">
        <div className="wrap proof-grid">
          <div className="proof-item"><strong>ผลิตตามแบบ</strong><span>ปรับขนาดให้เหมาะกับสินค้า</span></div>
          <div className="proof-item"><strong>ส่งทั่วประเทศไทย</strong><span>บริการส่งขั้นต่ำ 200 ตัวขึ้นไป</span></div>
          <div className="proof-item"><strong>ISPM-15</strong><span>อบความร้อนสำหรับงานส่งออก เมื่อระบุในคำสั่งผลิต</span></div>
          <div className="proof-item"><strong>สมุทรสาคร</strong><span>สำนักงานใหญ่ อ.บ้านแพ้ว</span></div>
        </div>
      </section>

      <section className="section" id="about">
        <div className="wrap about-grid">
          <div className="about-visual">
            <img className="about-drawing" src="/pallet-drawing.jpg" alt="แบบ Drawing Sheet พาเลทไม้ 4 ทาง ขนาด 1000 x 1200 x 120 มม." loading="lazy" />
            <div className="about-note"><b>INNO SUPPLY</b><br />Wooden Pallet Solution</div>
          </div>
          <div className="about-copy">
            <span className="eyebrow">HOW WE WORK</span>
            <h2>สั่งผลิตง่าย<br /><span className="nw">ใน 4 ขั้นตอน</span></h2>
            <p>บริษัท อินโนซัพพลาย จำกัด ผลิตพาเลทไม้ ลังไม้ และบรรจุภัณฑ์ไม้ โดยออกแบบให้เหมาะกับลักษณะสินค้าและการขนส่งของลูกค้าแต่ละราย</p>
            <div className="checklist">
              {['ส่งขนาด รูปถ่าย หรือ Drawing', 'ทีมงานประเมินแบบและส่งใบเสนอราคา', 'ยืนยันสเปกก่อนผลิต', 'ผลิตและจัดส่งทั่วประเทศไทย'].map((t, i) => (
                <div className="check" key={t}><i>{i + 1}</i><span>{t}</span></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="standard">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">STANDARDS</span>
            <h2>บริการและมาตรฐาน</h2>
            <p>บริการด้านล่างเลือกได้ตามงาน แจ้งความต้องการตอนขอใบเสนอราคา</p>
          </div>
          <div className="feature-grid">
            <div className="feature"><div className="feature-icon">⚙</div><h3>ผลิตตามสเปกการใช้งาน</h3><p>กำหนดขนาดและรูปแบบพาเลทให้สอดคล้องกับสินค้าและวิธีการขนย้าย</p></div>
            <div className="feature"><div className="feature-icon">♨</div><h3>อบความร้อน ISPM-15</h3><p>สำหรับงานส่งออกที่ต้องใช้ Heat Treatment ตาม ISPM-15 ไม่ได้รวมในทุกงาน โปรดระบุเมื่อสั่งผลิต</p></div>
            <div className="feature"><div className="feature-icon">✳</div><h3>ประทับตรา IPPC</h3><p>ประทับตรา IPPC บนพาเลทที่ผ่านการอบตาม ISPM-15 สำหรับงานส่งออก</p></div>
          </div>
          <div className="spec-wrap" style={{ marginTop: 28 }}>
            <div className="spec-panel">
              <h3>ตัวอย่างสเปกพาเลทไม้ 4 ทาง</h3>
              <table className="spec-table">
                <thead><tr><th>รายการ</th><th>ขนาด (มม.)</th><th>จำนวน</th></tr></thead>
                <tbody>{SAMPLE.rows.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]} ชิ้น</td></tr>)}</tbody>
              </table>
              <p className="notice">ขนาดรวม 1000 × 1200 × 120 มม. · น้ำหนักประมาณ 27–30 กก. · เป็นตัวอย่างหนึ่งรุ่น ไม่ใช่สเปกมาตรฐานของทุกขนาด</p>
            </div>
            <aside className="spec-side">
              <span className="eyebrow" style={{ color: '#c4d9b7' }}>PRODUCT DETAILS</span>
              <h3>ออกแบบให้เหมาะกับ<span className="nw">การใช้งานจริง</span></h3>
              <p>ค่ารับน้ำหนักของรุ่นตัวอย่างนี้ (วางน้ำหนักกระจายเต็มพื้นที่) โปรดแจ้งลักษณะการใช้งานเพื่อยืนยันสเปกก่อนสั่งผลิต</p>
              <div className="spec-badges">{SAMPLE.loads.map(([v, l]) => <span key={l}>{l.replace(' (kg)', '')} {v} kg</span>)}</div>
            </aside>
          </div>
        </div>
      </section>

      <section className="cta">
        <div className="wrap cta-inner">
          <div>
            <h2><span className="nw">มีแบบพาเลท</span><span className="nw">ที่ต้องการอยู่แล้ว?</span></h2>
            <p>ส่งขนาด รูปภาพ หรือ Drawing ให้ทีมงานช่วยประเมินงานผลิตได้</p>
          </div>
          <a className="btn light" href="#contact">ขอใบเสนอราคา ↗</a>
        </div>
      </section>

      <section className="section" id="contact" data-hide-mbar>
        <div className="wrap contact-grid">
          <div>
            <span className="eyebrow">CONTACT INNO SUPPLY</span>
            <div className="section-head" style={{ marginBottom: 15 }}>
              <h2>พูดคุยกับทีมงาน</h2>
              <p>ติดต่อสอบถามสินค้า ขอรายละเอียดเพิ่มเติม หรือส่งข้อมูลเพื่อประเมินราคา</p>
            </div>
            <div className="contact-info">
              <div className="contact-item"><div className="ci">☎</div><div><strong>โทรศัพท์</strong><span><a href={SITE.phoneHref}>{SITE.phone}</a>, <a href={SITE.phone2Href}>{SITE.phone2}</a></span></div></div>
              <div className="contact-item"><div className="ci">✉</div><div><strong>อีเมล</strong><span><a href={'mailto:' + SITE.email}>{SITE.email}</a></span></div></div>
              <div className="contact-item"><div className="ci">f</div><div><strong>Facebook</strong><span><a href={SITE.facebook} target="_blank" rel="noopener noreferrer">เพจบริษัท อินโนซัพพลาย</a></span></div></div>
              <div className="contact-item">
                <div className="ci">⌖</div>
                <div>
                  <strong>สำนักงานใหญ่</strong>
                  <span>{SITE.address[0]}<br />{SITE.address[1]}</span><br />
                  <a className="text-link" target="_blank" rel="noopener" href={SITE.mapUrl}>ดูแผนที่ →</a>
                </div>
              </div>
            </div>
          </div>
          <QuoteForm />
        </div>
      </section>
      <MobileBar quoteHref="#contact" />
    </>
  );
}
