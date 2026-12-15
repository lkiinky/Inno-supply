'use client';
import { useEffect, useState } from 'react';
import { SITE } from '@/lib/site';

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
    <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
  </svg>
);
const QuoteIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
);

// ปุ่มติดต่อลอยมุมขวาล่าง (โทร + ขอใบเสนอราคา)
// - โผล่หลังเลื่อนลงจากด้านบน (ด้านบนมีปุ่มโทร/ขอราคาอยู่แล้ว)
// - ซ่อนเองเมื่อปุ่มติดต่อหรือฟอร์มอยู่บนจอ เพื่อไม่บังเนื้อหา
// - มือถือ: ปุ่มกลมแสดงแค่ไอคอน
export default function MobileBar({ quoteHref = '/#contact' }) {
  const [scrolled, setScrolled] = useState(false);
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const sync = () => setScrolled(window.scrollY > 260);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    return () => window.removeEventListener('scroll', sync);
  }, []);

  useEffect(() => {
    const targets = document.querySelectorAll('[data-hide-mbar]');
    if (!targets.length) return;
    const vis = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => vis.set(e.target, e.isIntersecting));
      setCovered([...vis.values()].some(Boolean));
    }, { threshold: 0 });
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  const away = !scrolled || covered;
  return (
    <nav className={'quick-contact' + (away ? ' away' : '')} aria-label="ติดต่อเราด่วน" aria-hidden={away}>
      <a className="qc-call" aria-label="โทรหาเรา" href={SITE.phoneHref} tabIndex={away ? -1 : undefined}><PhoneIcon /><span>โทรหาเรา</span></a>
      <a className="qc-quote" aria-label="ขอใบเสนอราคา" href={quoteHref} tabIndex={away ? -1 : undefined}><QuoteIcon /><span>ขอใบเสนอราคา</span></a>
    </nav>
  );
}
