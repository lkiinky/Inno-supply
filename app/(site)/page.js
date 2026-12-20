import Image from 'next/image';
import './home.css';
import Link from 'next/link';
import { PRODUCTS } from '@/lib/products';
import { SITE } from '@/lib/site';
import QuoteForm from '@/components/QuoteForm';
import MobileBar from '@/components/MobileBar';

const SAMPLE = PRODUCTS[0].sample;

export default function Home() {
  return (
    <div className="inno-home">
      <section className="showroom" id="home">
        <div className="showroom-image">
          <Image src="/img-factory.jpg" width={1200} height={670} sizes="(max-width: 760px) 100vw, 64vw" priority alt="พาเลทไม้หลายขนาดภายในโรงงาน" />
        </div>
        <div className="wrap">
          <div className="showroom-copy">
            <span className="eyebrow">INNO SUPPLY · สมุทรสาคร</span>
            <h1>พาเลทไม้และลังไม้<br /><span>ผลิตตามแบบของคุณ</span></h1>
            <p>ผลิตพาเลทไม้ 2 ทางและ 4 ทาง พร้อมบรรจุภัณฑ์ไม้สำหรับงานอุตสาหกรรมตามขนาดสินค้าและวิธีขนย้าย</p>
            <div className="showroom-actions" data-hide-mbar>
              <a className="btn" href="#contact">ขอใบเสนอราคา <span aria-hidden="true">↗</span></a>
              <a className="btn outline" href="#products">ดูสินค้า <span aria-hidden="true">↓</span></a>
            </div>
          </div>
        </div>
      </section>
      <div className="home-facts">
        <div className="wrap">
          <div><b>ผลิตตามขนาด</b><span>ส่งแบบหรือแจ้งขนาดที่ต้องการ</span></div>
          <div><b>จัดส่งทั่วประเทศ</b><span>บริการจัดส่งขั้นต่ำ 200 ตัว</span></div>
          <div><b>งานส่งออก ISPM-15</b><span>เลือกบริการอบความร้อนและประทับตรา IPPC</span></div>
        </div>
      </div>
      <section className="section products" id="products">
        <div className="wrap">
          <div className="section-head">
            <span className="eyebrow">OUR PRODUCTS</span>
            <h2>เลือกสินค้าและบริการ</h2>
          </div>
          <div className="product-grid">
            {PRODUCTS.map((p) => (
              <Link className="product-card" key={p.slug} href={'/' + p.slug}>
                <div className="product-art"><Image src={p.image} alt={p.alt} width={400} height={290} sizes="(max-width: 370px) 100vw, (max-width: 960px) 48vw, 278px" /></div>
                <div className="product-body">
                  <h3>{p.short || p.name}</h3>
                  <p>{p.card}</p>
                  <span className="text-link">ดูรายละเอียด <span aria-hidden="true">↗</span></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="about">
        <div className="wrap about-grid">
          <div className="about-visual">
            <Image width={1179} height={778} sizes="(max-width: 700px) 100vw, 560px" quality={85} className="about-drawing" src="/pallet-drawing.jpg" alt="แบบ Drawing Sheet พาเลทไม้ 4 ทาง ขนาด 1000 x 1200 x 120 มม." loading="lazy" />
            <a className="text-link" href="/pallet-drawing.jpg" target="_blank" rel="noopener">เปิดแบบขนาดเต็ม ↗</a>
          </div>
          <div className="about-copy">
            <span className="eyebrow">HOW WE WORK</span>
            <h2>สั่งผลิตใน 4 ขั้นตอน</h2>
            <p>บริษัท อินโนซัพพลาย จำกัด ผลิตพาเลทไม้ ลังไม้ และบรรจุภัณฑ์ไม้ โดยออกแบบให้เหมาะกับลักษณะสินค้าและการขนส่งของลูกค้าแต่ละราย</p>
            <div className="checklist">
              {['แจ้งขนาด จำนวน และลักษณะสินค้า', 'ทีมงานประเมินแบบและส่งใบเสนอราคา', 'ยืนยันสเปกก่อนผลิต', 'ผลิตและจัดส่งทั่วประเทศไทย'].map((t, i) => (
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
            <div className="feature"><div className="feature-icon" aria-hidden="true">01</div><h3>ผลิตตามสเปกการใช้งาน</h3><p>กำหนดขนาดและรูปแบบพาเลทให้สอดคล้องกับสินค้าและวิธีการขนย้าย</p></div>
            <div className="feature"><div className="feature-icon" aria-hidden="true">02</div><h3>อบความร้อน ISPM-15</h3><p>สำหรับงานส่งออกที่ต้องใช้ Heat Treatment ตาม ISPM-15 ไม่ได้รวมในทุกงาน โปรดระบุเมื่อสั่งผลิต</p></div>
            <div className="feature"><div className="feature-icon" aria-hidden="true">03</div><h3>ประทับตรา IPPC</h3><p>ประทับตรา IPPC บนพาเลทที่ผ่านการอบตาม ISPM-15 สำหรับงานส่งออก</p></div>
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

      <section className="section" id="contact" data-hide-mbar>
        <div className="wrap contact-grid">
          <div className="contact-heading">
            <span className="eyebrow">CONTACT INNO SUPPLY</span>
            <div className="section-head" style={{ marginBottom: 15 }}>
              <h2>ขอใบเสนอราคา</h2>
              <p>กรอกแบบฟอร์มเพื่อให้ทีมขายประเมินราคา หรือส่งรูปและแบบงานทางอีเมล</p>
            </div>
          </div>
          <div className="contact-details">
            <div className="contact-info">
              <div className="contact-item"><div className="ci">☎</div><div><strong>โทรศัพท์</strong><span><a href={SITE.phoneHref}>{SITE.phone}</a></span></div></div>
              <div className="contact-item"><div className="ci">✉</div><div><strong>อีเมล</strong><span><a href={'mailto:' + SITE.email}>{SITE.email}</a></span></div></div>
              <div className="contact-item"><div className="ci">f</div><div><strong>Facebook</strong><span><a href={SITE.facebook} target="_blank" rel="noopener noreferrer">เพจบริษัท อินโนซัพพลาย</a></span></div></div>
              <div className="contact-item">
                <div className="ci">⌖</div>
                <div>
                  <strong>สำนักงานใหญ่</strong>
                  <span>{SITE.address[0]}<br />{SITE.address[1]}</span><br />
                  <a className="text-link" target="_blank" rel="noopener" href={SITE.mapUrl}>เปิดใน Google Maps ↗</a>
                </div>
              </div>
            </div>
            <p className="map-caption">บริเวณสำนักงาน · ตำบลหลักสาม อำเภอบ้านแพ้ว</p>
            <iframe
              className="office-map"
              title="แผนที่บริเวณตำบลหลักสาม อำเภอบ้านแพ้ว สมุทรสาคร"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={'https://www.google.com/maps?output=embed&hl=th&q=' + encodeURIComponent('ตำบลหลักสาม อำเภอบ้านแพ้ว สมุทรสาคร') + '&z=12'}
            />
          </div>
          <QuoteForm />
        </div>
      </section>
      <MobileBar quoteHref="#contact" />
    </div>
  );
}
