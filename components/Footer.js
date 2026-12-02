import Link from 'next/link';
import { SITE } from '@/lib/site';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-top">
          <div>
            <div className="footer-logo"><img src="/logo.png" alt="INNO SUPPLY" /></div>
            <div className="footer-brand">{SITE.legal}</div>
            <p>
              WOODEN PALLET SOLUTION FOR A BETTER TOMORROW
              <br />
              ผลิตและจำหน่ายพาเลทไม้ ลังไม้ และวัสดุบรรจุภัณฑ์ไม้
            </p>
            <p className="footer-contact">
              <a href={SITE.phoneHref}>☎ {SITE.phone}</a>
              <a href={SITE.phone2Href}>☎ {SITE.phone2}</a>
              <a href={'mailto:' + SITE.email}>✉ {SITE.email}</a>
              <a href={SITE.facebook} target="_blank" rel="noopener noreferrer">f Facebook</a>
            </p>
          </div>
          <div className="footer-links">
            <Link href="/#about">เกี่ยวกับเรา</Link>
            <Link href="/#products">สินค้าและบริการ</Link>
            <Link href="/#standard">มาตรฐาน</Link>
            <Link href="/#contact">ติดต่อเรา</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {SITE.legal} All rights reserved.</span>
          <span>เลขทะเบียนนิติบุคคล {SITE.taxId}</span>
        </div>
      </div>
    </footer>
  );
}
