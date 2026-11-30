'use client';
import Link from 'next/link';
import { useState } from 'react';

export default function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="navbar">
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
