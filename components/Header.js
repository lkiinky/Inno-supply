'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const close = () => setOpen(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 8);
    h();
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);
  return (
    <header className={'navbar' + (scrolled ? ' scrolled' : '')}>
      <div className="wrap navinner">
        <Link className="brand" href="/" aria-label="INNO SUPPLY หน้าแรก" onClick={close}>
          <img className="brand-logo" src="/logo.png" alt="INNO SUPPLY" />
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
          <Link href="/#about" onClick={close}>เกี่ยวกับเรา</Link>
          <Link href="/#products" onClick={close}>สินค้าและบริการ</Link>
          <Link href="/#standard" onClick={close}>มาตรฐาน</Link>
          <Link href="/#contact" onClick={close}>ติดต่อเรา</Link>
          <Link className="btn small" href="/#contact" onClick={close}>ขอใบเสนอราคา ↗</Link>
        </nav>
      </div>
    </header>
  );
}
