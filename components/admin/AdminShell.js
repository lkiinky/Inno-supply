'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Icon from './Icon';

const PW_KEY = 'innoAdminPw';
const ss = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} },
};

const NAV = [
  { href: '/admin', label: 'ภาพรวม', icon: 'dashboard' },
  { href: '/admin/leads', label: 'คำขอราคา', icon: 'inbox' },
  { href: '/admin/sales', label: 'เอกสารขาย', icon: 'doc' },
  { href: '/admin/customers', label: 'ลูกค้า', icon: 'users' },
  { href: '/admin/stock', label: 'สินค้า', icon: 'box' },
  { href: '/admin/report', label: 'รายงาน', icon: 'chart' },
  { href: '/admin/sizes', label: 'ขนาดบนเว็บ', icon: 'ruler' },
  { href: '/admin/settings', label: 'ตั้งค่า', icon: 'settings' },
];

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

async function call(password, path, { method = 'GET', body } = {}) {
  const r = await fetch(path, {
    method,
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + password, 'X-Device': deviceId(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')'), { status: r.status });
  return j;
}

function EyeIcon({ off }) {
  return off ? (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10 10 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 005.4-1.6" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
  );
}

function Login({ onOk }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      await call(pw, '/api/sizes', { method: 'POST', body: { check: true } });
      onOk(pw);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="wrap adm">
      <section className="card login">
        <h1>เข้าสู่ระบบหลังบ้าน</h1>
        <p className="muted">ขาย ออกใบกำกับภาษี จัดการสต็อก และขนาดสินค้าบนเว็บ</p>
        <form onSubmit={submit}>
          <label htmlFor="pw">รหัสผ่าน</label>
          <div className="pw-wrap">
            <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" className="pw-eye" aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} aria-pressed={show} onClick={() => setShow(!show)}><EyeIcon off={show} /></button>
          </div>
          {/[฀-๿]/.test(pw) && <div className="pw-warn">⚠ กำลังพิมพ์เป็นภาษาไทยอยู่ — ถ้ารหัสเป็นภาษาอังกฤษ กดปุ่ม ~ (เปลี่ยนภาษา) แล้วพิมพ์ใหม่</div>}
          <button className="btn submit" style={{ marginTop: 14 }} type="submit" disabled={busy}>{busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}</button>
        </form>
        {err && <div className="msg err">{err}</div>}
      </section>
    </main>
  );
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const [password, setPassword] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // มีรหัสที่เคยล็อกอินในแท็บนี้ = เข้าเลย ไม่ต้องยิงตรวจซ้ำ (ถ้ารหัสถูกเปลี่ยน API จะตอบ 401 แล้วเด้งไปหน้าล็อกอินเอง)
    const saved = ss.get(PW_KEY);
    if (saved) setPassword(saved);
    setChecking(false);
  }, []);

  const logout = useCallback(() => { ss.set(PW_KEY, null); setPassword(null); }, []);
  const api = useCallback(async (path, opts) => {
    try {
      return await call(password, path, opts);
    } catch (e) {
      if (e.status === 401) logout();
      throw e;
    }
  }, [password, logout]);

  // จำนวนคำขอใบเสนอราคาใหม่ (ป้ายแดงบนเมนู)
  const [newLeads, setNewLeads] = useState(0);
  useEffect(() => {
    if (!password) return;
    const load = () => call(password, '/api/admin/leads?count=1').then((j) => setNewLeads(j.new)).catch(() => {});
    load();
    window.addEventListener('leads-changed', load);
    return () => window.removeEventListener('leads-changed', load);
  }, [password, pathname]);

  const isActive = (href) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));

  return (
    <div className="adm-page">
      <header className="navbar adm-top no-print">
        <div className="wrap navinner">
          <Link className="brand" href="/admin"><img className="brand-logo" src="/logo.png" alt="INNO SUPPLY" /><span className="adm-badge">หลังบ้าน</span></Link>
          <nav className="adm-nav">
            <a href="/" target="_blank">ดูเว็บ ↗</a>
            {password && <button type="button" onClick={logout}>ออกจากระบบ</button>}
          </nav>
        </div>
        {password && (
          <div className="adm-tabs-wrap">
            <nav className="wrap adm-tabs" aria-label="เมนูหลังบ้าน">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className={isActive(n.href) ? 'on' : ''} aria-current={isActive(n.href) ? 'page' : undefined}>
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
      ) : !password ? (
        <Login onOk={(pw) => { ss.set(PW_KEY, pw); setPassword(pw); }} />
      ) : (
        <AdminCtx.Provider value={{ api, password, logout }}>
          <main className="wrap adm">{children}</main>
        </AdminCtx.Provider>
      )}
    </div>
  );
}
