'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Icon from './Icon';

const NAV = [
  { href: '/admin', label: 'ภาพรวม', icon: 'dashboard' },
  { href: '/admin/leads', label: 'คำขอราคา', icon: 'inbox' },
  // ใบเสนอราคา / ใบกำกับ / ใบเสร็จ / ใบ Cer อยู่เป็นแท็บในเมนูเดียว
  { href: '/admin/sales', label: 'เอกสารขาย', icon: 'doc', also: ['/admin/receipts', '/admin/certs'] },
  { href: '/admin/customers', label: 'ลูกค้า', icon: 'users' },
  { href: '/admin/stock', label: 'สินค้า', icon: 'box' },
  { href: '/admin/report', label: 'รายงาน', icon: 'chart' },
  // กลุ่มขวา: เว็บ + ระบบ (แยกจากงานประจำวัน)
  { href: '/admin/sizes', label: 'ขนาดบนเว็บ', icon: 'ruler', sys: true },
  { href: '/admin/users', label: 'ผู้ใช้', icon: 'user', sys: true, admin: true },
  { href: '/admin/logs', label: 'ประวัติ', icon: 'history', sys: true, admin: true },
  { href: '/admin/settings', label: 'ตั้งค่า', icon: 'settings', sys: true, admin: true },
];
export const ROLE_LABEL = { super: 'Super Admin', admin: 'ผู้ดูแล', staff: 'พนักงาน', accountant: 'บัญชี' };

const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);

// รหัสประจำเครื่อง (สุ่มครั้งเดียว) — ใช้แยกการล็อกเมื่อใส่รหัสผิด ไม่ให้ล็อกทั้งออฟฟิศ
function deviceId() {
  try {
    let id = localStorage.getItem('innoDevice');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('innoDevice', id); }
    return id;
  } catch {
    return '';
  }
}

// เรียก API หลังบ้าน (browser ส่ง cookie session ไปเอง)
async function call(path, { method = 'GET', body, signal } = {}) {
  const r = await fetch(path, {
    method, signal,
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { 'X-Device': deviceId(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')'), { status: r.status });
  return j;
}

// ดาวน์โหลดไฟล์จาก API (CSV / ไฟล์สำรอง) — name = null ใช้ชื่อจากเซิร์ฟเวอร์ · คืนชื่อไฟล์
export async function downloadFile(path, name = null) {
  const r = await fetch(path, { cache: 'no-store', credentials: 'same-origin', headers: { 'X-Device': deviceId() } });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'ดาวน์โหลดไม่สำเร็จ');
  name ||= (r.headers.get('content-disposition') || '').match(/filename="(.+)"/)?.[1] || 'download';
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

function EyeIcon({ off }) {
  return off ? (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10 10 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 005.4-1.6" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
  );
}

// ช่องรหัสผ่าน + ปุ่มแสดง/ซ่อน + เตือนเมื่อพิมพ์เป็นภาษาไทย
export function PasswordInput({ id, value, onChange, autoComplete = 'current-password', required = true }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <div className="pw-wrap">
        <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} required={required} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="pw-eye" aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} aria-pressed={show} onClick={() => setShow(!show)}><EyeIcon off={show} /></button>
      </div>
      {/[฀-๿]/.test(value) && <div className="pw-warn">⚠ กำลังพิมพ์เป็นภาษาไทยอยู่ — ถ้ารหัสเป็นภาษาอังกฤษ กดปุ่ม ~ (เปลี่ยนภาษา) แล้วพิมพ์ใหม่</div>}
    </>
  );
}

function useSubmit(fn) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      await fn();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return { err, busy, submit };
}

function Login({ onOk }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const { err, busy, submit } = useSubmit(async () => {
    const j = await call('/api/auth', { method: 'POST', body: { action: 'login', email, password: pw } });
    onOk(j.user);
  });
  return (
    <main className="wrap adm">
      <div className="access-panel">
        <div className="access-photo" aria-hidden="true"><strong>INNO SUPPLY</strong></div>
        <section className="card login">
        <h1>เข้าสู่ระบบหลังบ้าน</h1>
        <p className="muted">จัดการงานขาย เอกสาร และสต็อกสินค้า</p>
        <form onSubmit={submit}>
          <label htmlFor="email">อีเมล</label>
          <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="pw" style={{ marginTop: 10 }}>รหัสผ่าน</label>
          <PasswordInput id="pw" value={pw} onChange={setPw} />
          <button className="btn submit" style={{ marginTop: 14 }} type="submit" disabled={busy}>{busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</button>
        </form>
        {err && <div className="msg err" role="alert">{err}</div>}
        <p className="muted login-note">ลืมรหัสผ่าน? ให้ผู้ดูแลระบบตั้งรหัสใหม่ให้ที่เมนู “ผู้ใช้”</p>
      </section>
      </div>
    </main>
  );
}

// ครั้งแรกที่ยังไม่มีผู้ใช้: ใช้รหัสเดิม (ADMIN_PASSWORD ใน Vercel) สร้างบัญชีผู้ดูแลคนแรก
function Setup({ onOk }) {
  const [f, setF] = useState({ setup_password: '', name: '', email: '', password: '' });
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }));
  const { err, busy, submit } = useSubmit(async () => {
    const j = await call('/api/auth', { method: 'POST', body: { action: 'setup', ...f } });
    onOk(j.user);
  });
  return (
    <main className="wrap adm">
      <section className="card login">
        <h1>ตั้งค่าผู้ดูแลคนแรก</h1>
        <p className="muted">หลังบ้านเปลี่ยนเป็นล็อกอินด้วยอีเมลแยกรายคนแล้ว ใส่รหัสผ่านเดิมของหลังบ้านครั้งเดียว แล้วสร้างบัญชีของคุณ จากนั้นเพิ่มพนักงานคนอื่นที่เมนู “ผู้ใช้”</p>
        <form onSubmit={submit}>
          <label htmlFor="sp">รหัสผ่านเดิมของหลังบ้าน</label>
          <PasswordInput id="sp" value={f.setup_password} onChange={set('setup_password')} />
          <label htmlFor="nm" style={{ marginTop: 10 }}>ชื่อของคุณ</label>
          <input id="nm" required autoComplete="name" value={f.name} onChange={(e) => set('name')(e.target.value)} />
          <label htmlFor="em" style={{ marginTop: 10 }}>อีเมล (ใช้ล็อกอิน)</label>
          <input id="em" type="email" required autoComplete="username" value={f.email} onChange={(e) => set('email')(e.target.value)} />
          <label htmlFor="np" style={{ marginTop: 10 }}>รหัสผ่านใหม่ของคุณ (อย่างน้อย 8 ตัว)</label>
          <PasswordInput id="np" value={f.password} onChange={set('password')} autoComplete="new-password" />
          <button className="btn submit" style={{ marginTop: 14 }} type="submit" disabled={busy}>{busy ? 'กำลังสร้างบัญชี…' : 'สร้างบัญชีผู้ดูแล'}</button>
        </form>
        {err && <div className="msg err" role="alert">{err}</div>}
      </section>
    </main>
  );
}

export function WriteOnly({ children }) {
  return useAdmin().readOnly ? null : children;
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [setup, setSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  useEffect(() => {
    call('/api/auth')
      .then((j) => { setUser(j.user); setSetup(!!j.setup); })
      .catch((e) => setLoadErr(e.message))
      .finally(() => setChecking(false));
  }, []);

  const logout = useCallback(async () => {
    await call('/api/auth', { method: 'POST', body: { action: 'logout' } }).catch(() => {});
    setUser(null);
  }, []);
  const api = useCallback(async (path, opts) => {
    try {
      return await call(path, opts);
    } catch (e) {
      if (e.status === 401) setUser(null); // session หมดอายุ / ถูกปิดบัญชี -> กลับหน้าล็อกอิน
      throw e;
    }
  }, []);

  // จำนวนคำขอใบเสนอราคาใหม่ (ป้ายแดงบนเมนู)
  const [newLeads, setNewLeads] = useState(0);
  useEffect(() => {
    if (!user) return;
    const load = () => call('/api/admin/leads?count=1').then((j) => setNewLeads(j.new)).catch(() => {});
    load();
    window.addEventListener('leads-changed', load);
    return () => window.removeEventListener('leads-changed', load);
  }, [user, pathname]);

  // เอกสาร A4 บนจอแคบ (มือถือ): ย่อให้พอดีความกว้างจอ ไม่ต้องเลื่อนซ้ายขวา (พิมพ์/PDF ยังเป็นขนาดจริง)
  useEffect(() => {
    if (!user) return;
    // ใช้ transform: scale (ไม่ใช้ CSS zoom — Safari บน iPhone ย่อตัวหนังสือบางส่วนไม่ตาม ทำให้ตัวหนังสือล้น)
    const fit = () => document.querySelectorAll('.doc-wrap').forEach((w) => {
      const doc = w.querySelector('.doc');
      if (!doc || !w.parentElement) return;
      w.style.cssText = '';
      const full = doc.offsetWidth + 2;
      const z = Math.floor((w.parentElement.clientWidth / full) * 1000) / 1000;
      if (z >= 1) return;
      // วางเอกสารเต็มขนาด A4 แล้วย่อทั้งก้อน · ดึงพื้นที่ว่างด้านล่างที่เหลือจากการย่อกลับมา
      w.style.cssText = `width:${full}px;padding:0;margin:0;overflow:visible;transform-origin:0 0;transform:scale(${z})`;
      w.style.marginBottom = `-${Math.round(w.offsetHeight * (1 - z))}px`;
    });
    let t;
    const later = () => { clearTimeout(t); t = setTimeout(fit, 60); };
    const mo = new MutationObserver(later);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', later);
    fit();
    return () => { mo.disconnect(); window.removeEventListener('resize', later); clearTimeout(t); };
  }, [user]);

  const readOnly = user?.role === 'accountant';
  const blocked = readOnly && /^\/admin\/(sales|receipts|certs)\/new\/?$/.test(pathname);
  const isSuper = user?.role === 'super';
  const isAdmin = user?.role === 'admin' || isSuper; // super ทำได้ทุกอย่างที่ admin ทำได้
  const nav = NAV.filter((n) => !n.admin || isAdmin);
  const isActive = (href) => {
    if (href === '/admin') return pathname === '/admin';
    const n = NAV.find((x) => x.href === href);
    return [href, ...(n?.also || [])].some((h) => pathname.startsWith(h));
  };

  return (
    <div className="adm-page">
      <header className="navbar adm-top no-print">
        <div className="wrap navinner">
          <Link className="brand" href="/admin"><Image className="brand-logo" src="/logo.png" width={104} height={64} alt="INNO SUPPLY" /><span className="adm-badge">หลังบ้าน</span></Link>
          <nav className="adm-nav">
            <a href="/" target="_blank">ดูเว็บ ↗</a>
            {user && (
              <Link href="/admin/account" className={'adm-me' + (pathname === '/admin/account' ? ' on' : '')} title={user.email + ' · บัญชีของฉัน'} aria-current={pathname === '/admin/account' ? 'page' : undefined}>
                <Icon name="user" /> {user.name}{ROLE_LABEL[user.role] && <small> ({ROLE_LABEL[user.role]})</small>}
              </Link>
            )}
            {user && <button type="button" onClick={logout}>ออกจากระบบ</button>}
          </nav>
        </div>
        {user && (
          <div className="adm-tabs-wrap">
            <nav className="wrap adm-tabs" aria-label="เมนูหลังบ้าน">
              {nav.map((n, i) => (
                <Link key={n.href} href={n.href}
                  className={[isActive(n.href) && 'on', n.sys && 'sys', n.sys && !nav[i - 1]?.sys && 'sys-first'].filter(Boolean).join(' ')}
                  aria-current={isActive(n.href) ? 'page' : undefined}>
                  <Icon name={n.icon} />{n.label}
                  {n.href === '/admin/leads' && newLeads > 0 && <span className="nav-count" aria-label={newLeads + ' คำขอใหม่'}>{newLeads}</span>}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>
      {checking ? (
        <main className="wrap adm"><div className="empty">กำลังโหลด…</div></main>
      ) : loadErr ? (
        <main className="wrap adm"><div className="msg err" role="alert">{loadErr}</div></main>
      ) : !user ? (
        setup ? <Setup onOk={(u) => { setSetup(false); setUser(u); }} /> : <Login onOk={setUser} />
      ) : (
        <AdminCtx.Provider value={{ api, user, readOnly, setUser, isAdmin, isSuper, logout }}>
          <main className="wrap adm">{blocked
            ? <div className="msg">บัญชีดูข้อมูลได้อย่างเดียว · <Link href={pathname.replace(/\/new\/?$/, '')}>กลับไปดูรายการ</Link></div>
            : children}</main>
        </AdminCtx.Provider>
      )}
    </div>
  );
}
