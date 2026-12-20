'use client';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { SITE } from '@/lib/site';

export default function Footer() {
  const home = usePathname() === '/';
  return (
    <footer className={home ? 'footer home-footer' : 'footer'}>
      <div className="wrap">
        <div className="footer-top">
          <div>
            <div className="footer-logo"><Image src="/logo.png" width={104} height={64} alt="INNO SUPPLY" /></div>
            <div className="footer-brand">{SITE.legal}</div>
            <p>
              WOODEN PALLET SOLUTION FOR A BETTER TOMORROW
              <br />
              ผลิตและจำหน่ายพาเลทไม้ ลังไม้ และวัสดุบรรจุภัณฑ์ไม้
            </p>
            {!home && <p className="footer-contact">
              <a href={SITE.phoneHref}>☎ {SITE.phone}</a>
              <a href={'mailto:' + SITE.email}>✉ {SITE.email}</a>
              <a href={SITE.facebook} target="_blank" rel="noopener noreferrer">f Facebook</a>
            </p>}
          </div>
          <div className="footer-links">
            <Link href="/#products">สินค้าและบริการ</Link>
            <Link href="/#about">ขั้นตอนสั่งผลิต</Link>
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
