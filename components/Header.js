'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV = [
  { id: 'products', label: 'สินค้าและบริการ' },
  { id: 'about', label: 'ขั้นตอนสั่งผลิต' },
  { id: 'standard', label: 'มาตรฐาน' },
  { id: 'contact', label: 'ติดต่อเรา' },
];

export default function Header() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [section, setSection] = useState(null);
  const close = () => setOpen(false);

  // เงาใต้เมนู + ไฮไลต์เมนูตามส่วนที่กำลังดูในหน้าแรก
  useEffect(() => {
    const h = () => {
      setScrolled(window.scrollY > 8);
      if (!isHome) return;
      const line = window.innerHeight * 0.35;
      let cur = null;
      for (const { id } of NAV) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) {
          if (!cur || el.getBoundingClientRect().top > document.getElementById(cur).getBoundingClientRect().top) cur = id;
        }
      }
      // ถึงท้ายหน้าแล้ว = ติดต่อเรา
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = 'contact';
      setSection(cur);
    };
    h();
    window.addEventListener('scroll', h, { passive: true });
    window.addEventListener('resize', h);
    return () => { window.removeEventListener('scroll', h); window.removeEventListener('resize', h); };
  }, [isHome]);

  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);

  // หน้าสินค้า (/pallet, /crate …) = เมนู "สินค้าและบริการ"
  const active = isHome ? section : 'products';

  return (
    <header className={'navbar' + (scrolled ? ' scrolled' : '')}>
      <div className="wrap navinner">
        <Link className="brand" href="/" aria-label="INNO SUPPLY หน้าแรก" onClick={close}>
          <Image className="brand-logo" src="/logo.png" width={104} height={64} alt="INNO SUPPLY" />
        </Link>
        <button
          className="nav-toggle"
          aria-label={open ? 'ปิดเมนู' : 'เปิดเมนู'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? '✕' : '☰'}
        </button>
        <nav className={'navlinks' + (open ? ' open' : '')}>
          {NAV.map((n) => (
            <Link
              key={n.id}
              href={'/#' + n.id}
              onClick={close}
              className={active === n.id ? 'active' : undefined}
              aria-current={active === n.id ? (isHome ? 'location' : 'page') : undefined}
            >
              {n.label}
            </Link>
          ))}
          <Link className="btn small" href="/#contact" onClick={close}>ขอใบเสนอราคา ↗</Link>
        </nav>
      </div>
    </header>
  );
}
