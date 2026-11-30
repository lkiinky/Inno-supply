'use client';
import { useEffect, useState } from 'react';
import { SIZE_PRODUCTS } from '@/lib/sizes';

const UNITS = ['มม.', 'ซม.', 'ม.', 'นิ้ว'];
const PW_KEY = 'innoAdminPw';
const ss = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} },
};

async function api(password, body) {
  const r = await fetch('/api/sizes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + password },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')'), { status: r.status });
  return j;
}

async function loadData() {
  let d;
  try {
    const r = await fetch('/api/sizes', { cache: 'no-store' });
    if (!r.ok) throw 0;
    d = await r.json();
  } catch {
    d = {};
  }
  return Object.fromEntries(SIZE_PRODUCTS.map((p) => [p.id, Array.isArray(d[p.id]) ? d[p.id] : []]));
}

export default function AdminPage() {
  const [password, setPassword] = useState('');
  const [authed, setAuthed] = useState(false);
  const [pwInput, setPwInput] = useState('');
  const [loginMsg, setLoginMsg] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [data, setData] = useState(null);
  const [current, setCurrent] = useState('pallet');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  function enter(pw) {
    setPassword(pw);
    setAuthed(true);
    loadData().then(setData).catch(() => setMsg({ kind: 'err', text: 'โหลดข้อมูลไม่สำเร็จ' }));
  }
  function logout() {
    ss.set(PW_KEY, null);
    setPassword(''); setAuthed(false); setData(null); setDirty(false);
  }

  useEffect(() => {
    const saved = ss.get(PW_KEY);
    if (saved) api(saved, { check: true }).then(() => enter(saved)).catch(() => ss.set(PW_KEY, null));
  }, []);

  useEffect(() => {
    const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  async function login(e) {
    e.preventDefault();
    setLoginMsg('');
    try {
      await api(pwInput, { check: true });
      ss.set(PW_KEY, pwInput);
      setPwInput('');
      enter(pwInput);
    } catch (err) {
      setLoginMsg(err.message);
    }
  }

  function update(fn) {
    setData((d) => {
      const next = { ...d, [current]: d[current].map((r) => ({ ...r })) };
      fn(next[current]);
      return next;
    });
    setDirty(true);
    setMsg(null);
  }

  async function save() {
    setSaving(true);
    try {
      const j = await api(password, { data });
      setData(Object.fromEntries(SIZE_PRODUCTS.map((p) => [p.id, j.data[p.id] || []])));
      setDirty(false);
      setMsg({ kind: 'ok', text: '✓ บันทึกแล้ว' + (j.commit ? ' (' + j.commit + ')' : '') + ' เว็บจะอัปเดตภายในประมาณ 1–2 นาที' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      if (err.status === 401) logout();
    } finally {
      setSaving(false);
    }
  }

  const product = SIZE_PRODUCTS.find((p) => p.id === current);
  const list = data?.[current] || [];

  return (
    <div className="adm-page">
      <header className="navbar">
        <div className="wrap navinner">
          <a className="brand" href="/"><img className="brand-logo" src="/logo.png" alt="INNO SUPPLY" /></a>
          <nav className="adm-nav">
            <a href="/" target="_blank">ดูหน้าเว็บ ↗</a>
            {authed && <button type="button" onClick={logout}>ออกจากระบบ</button>}
          </nav>
        </div>
      </header>

      <main className="wrap adm">
        {!authed ? (
          <section className="card login">
            <h1>เข้าสู่ระบบหลังบ้าน</h1>
            <p className="muted">จัดการขนาดสินค้าที่แสดงบนเว็บไซต์</p>
            <form onSubmit={login}>
              <label htmlFor="pw">รหัสผ่าน</label>
              <div className="pw-wrap">
                <input id="pw" type={showPw ? 'text' : 'password'} autoComplete="current-password" required value={pwInput} onChange={(e) => setPwInput(e.target.value)} />
                <button type="button" className="pw-eye" aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} aria-pressed={showPw} onClick={() => setShowPw(!showPw)}>
                  {showPw ? (
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10 10 0 0112 5c6 0 10 7 10 7a17 17 0 01-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 005.4-1.6" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                  )}
                </button>
              </div>
              {/[฀-๿]/.test(pwInput) && <div className="pw-warn">⚠ กำลังพิมพ์เป็นภาษาไทยอยู่ — ถ้ารหัสเป็นภาษาอังกฤษ กดปุ่ม ~ (เปลี่ยนภาษา) แล้วพิมพ์ใหม่</div>}
              <button className="btn submit" style={{ marginTop: 14 }} type="submit">เข้าสู่ระบบ</button>
            </form>
            {loginMsg && <div className="msg err">{loginMsg}</div>}
          </section>
        ) : (
          <section>
            <h1>จัดการขนาดสินค้า</h1>
            <p className="muted">เพิ่ม แก้ไข หรือลบขนาดของแต่ละสินค้า แล้วกด “บันทึก” เว็บจะอัปเดตภายในประมาณ 1–2 นาที</p>
            <div className="tabs" role="tablist">
              {SIZE_PRODUCTS.map((p) => (
                <button key={p.id} type="button" role="tab" className="tab" aria-selected={p.id === current} onClick={() => setCurrent(p.id)}>
                  {p.label}<span className="n">({data?.[p.id]?.length ?? 0})</span>
                </button>
              ))}
            </div>
            <div className="card">
              {!data ? (
                <div className="empty">กำลังโหลด…</div>
              ) : (
                <>
                  <table className="rows">
                    <thead>
                      <tr><th>รุ่น / ชื่อ</th><th className="num">กว้าง</th><th className="num">ยาว</th><th className="num">สูง</th><th className="unit">หน่วย</th><th>รูปแบบ</th><th>หมายเหตุ</th><th className="act" /></tr>
                    </thead>
                    <tbody>
                      {list.map((row, i) => {
                        const field = (key, label, cls, extra = {}) => (
                          <td data-l={label} className={cls}>
                            <input aria-label={label} value={row[key] || ''} onChange={(e) => update((l) => { l[i][key] = e.target.value; })} {...extra} />
                          </td>
                        );
                        return (
                          <tr key={i}>
                            {field('name', 'รุ่น / ชื่อ', 'wide')}
                            {field('w', 'กว้าง', 'num', { inputMode: 'decimal' })}
                            {field('l', 'ยาว', 'num', { inputMode: 'decimal' })}
                            {field('h', 'สูง', 'num', { inputMode: 'decimal' })}
                            <td data-l="หน่วย" className="unit">
                              <select aria-label="หน่วย" value={row.unit || product.unit} onChange={(e) => update((l) => { l[i].unit = e.target.value; })}>
                                {UNITS.map((u) => <option key={u}>{u}</option>)}
                              </select>
                            </td>
                            {field('type', 'รูปแบบ', 'wide', { placeholder: 'เช่น 4 ทาง', list: 'typeList' })}
                            {field('note', 'หมายเหตุ', 'wide')}
                            <td className="act">
                              <button type="button" className="ib" title="เลื่อนขึ้น" disabled={i === 0} onClick={() => update((l) => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; })}>↑</button>
                              <button type="button" className="ib" title="เลื่อนลง" disabled={i === list.length - 1} onClick={() => update((l) => { [l[i + 1], l[i]] = [l[i], l[i + 1]]; })}>↓</button>
                              <button type="button" className="ib del" title="ลบ" onClick={() => update((l) => { l.splice(i, 1); })}>✕</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!list.length && <div className="empty">ยังไม่มีขนาดสำหรับสินค้านี้ — กด “+ เพิ่มขนาด” เพื่อเริ่ม</div>}
                </>
              )}
              <div className="bar">
                <button className="btn outline" type="button" disabled={!data} onClick={() => update((l) => { l.push({ name: '', w: '', l: '', h: '', unit: product.unit, type: '', note: '' }); })}>+ เพิ่มขนาด</button>
                <span className="spacer" />
                {dirty && <span className="dirty">มีการแก้ไขที่ยังไม่บันทึก</span>}
                <button className="btn" type="button" disabled={saving || !data} onClick={save}>{saving ? 'กำลังบันทึก…' : 'บันทึก'}</button>
              </div>
              {msg && <div className={'msg ' + msg.kind}>{msg.text}</div>}
            </div>
            <datalist id="typeList">{['2 ทาง', '4 ทาง', 'ไม้ยางพารา', 'ไม้สน'].map((v) => <option key={v} value={v} />)}</datalist>
          </section>
        )}
      </main>
    </div>
  );
}
