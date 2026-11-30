'use client';
import { useEffect, useState } from 'react';
import { SITE } from '@/lib/site';

// แถบติดต่อด่วนบนมือถือ: ซ่อนเองเมื่อปุ่มติดต่อหรือฟอร์มอยู่บนจอแล้ว เพื่อไม่บังเนื้อหา
export default function MobileBar({ quoteHref = '/#contact' }) {
  const [hide, setHide] = useState(false);
  useEffect(() => {
    const targets = document.querySelectorAll('[data-hide-mbar]');
    if (!targets.length) return;
    const vis = new Map();
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => vis.set(e.target, e.isIntersecting));
        setHide([...vis.values()].some(Boolean));
      },
      { threshold: 0.15 }
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);
  return (
    <nav className={'mbar' + (hide ? ' hide' : '')} aria-label="ติดต่อด่วน">
      <a href={SITE.phoneHref}>☎ โทรหาเรา</a>
      <a className="primary" href={quoteHref}>ขอใบเสนอราคา</a>
    </nav>
  );
}
