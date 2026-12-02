'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, PageHead } from '@/components/admin/ui';
import { when } from '@/lib/format';

// ชื่อการกระทำ (action ใน audit_log)
const ACTIONS = {
  login: 'เข้าสู่ระบบ', logout: 'ออกจากระบบ', setup: 'ตั้งค่าผู้ดูแลคนแรก', password: 'เปลี่ยนรหัสผ่าน', profile: 'แก้ข้อมูลตัวเอง',
  user_create: 'เพิ่มผู้ใช้', user_update: 'แก้ผู้ใช้',
  doc_create: 'ออกเอกสาร', doc_edit: 'แก้ใบเสนอราคา', doc_void: 'ยกเลิกเอกสาร', doc_email: 'ส่งอีเมลเอกสาร',
  receipt_create: 'ออกใบเสร็จ', receipt_void: 'ยกเลิกใบเสร็จ',
  cert_create: 'ออกใบ Cer', cert_edit: 'แก้ใบ Cer', cert_void: 'ยกเลิกใบ Cer', cert_signer: 'ตั้งลายเซ็นใบ Cer',
  item_create: 'เพิ่มสินค้า', item_update: 'แก้สินค้า', item_price_bulk: 'ปรับราคาทั้งหมวด',
  stock_receive: 'รับเข้าสต็อก', stock_adjust: 'ปรับยอดสต็อก',
  customer_create: 'เพิ่มลูกค้า', customer_update: 'แก้ลูกค้า',
  salesperson_create: 'เพิ่มพนักงานขาย', salesperson_update: 'แก้พนักงานขาย',
  lead_update: 'คำขอราคา', sizes_save: 'ขนาดบนเว็บ', backup: 'สำรองข้อมูล', reset: 'ล้างข้อมูลทดสอบ',
};
// ตัวกรอง (ส่งไป API เป็น prefix ของ action)
const GROUPS = [
  ['', 'ทุกอย่าง'], ['doc', 'เอกสารขาย'], ['receipt', 'ใบเสร็จ'], ['cert', 'ใบ Cer'], ['item', 'สินค้า/ราคา'], ['stock', 'สต็อก'], ['customer', 'ลูกค้า'],
  ['log', 'เข้า/ออกระบบ'], ['user', 'ผู้ใช้'], ['lead', 'คำขอราคา'],
];
const LINK = { sale: '/admin/sales/', item: '/admin/stock?item=', receipt: '/admin/receipts/', cert: '/admin/certs/' };

export default function LogsPage() {
  const { api, isAdmin } = useAdmin();
  const users = useApi(isAdmin ? '/api/admin/users' : null);
  const [userId, setUserId] = useState('');
  const [group, setGroup] = useState('');
  const [rows, setRows] = useState([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get('user');
    if (u) setUserId(u);
  }, []);

  const qs = (before) => '/api/admin/logs?' + new URLSearchParams(Object.entries({ user: userId, action: group, before: before || '' }).filter(([, v]) => v));
  async function load(before) {
    setLoading(true); setError('');
    try {
      const r = await api(qs(before));
      setRows((old) => (before ? [...old, ...r] : r));
      setMore(r.length === 100);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { if (isAdmin) load(); }, [userId, group, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  function pickUser(v) {
    setUserId(v);
    window.history.replaceState(null, '', '/admin/logs' + (v ? '?user=' + v : ''));
  }

  if (!isAdmin) return <div className="msg err" role="alert">เฉพาะผู้ดูแลระบบ</div>;

  return (
    <>
      <PageHead title="ประวัติการใช้งาน" sub="ใครออกเอกสาร แก้ราคา ปรับสต็อก หรือเข้าระบบเมื่อไร (ล่าสุดอยู่บน)" />
      <div className="toolbar">
        <select value={userId} onChange={(e) => pickUser(e.target.value)} aria-label="ผู้ใช้">
          <option value="">ทุกคน</option>
          {(users.data || []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="ประเภท">
          {GROUPS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {error && <div className="msg err" role="alert">{error}</div>}
      {rows.length ? (
        <div className="card flush">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>ทำอะไร</th><th>รายละเอียด</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{when(r.created_at)}</td>
                    <td>{r.user_name || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{ACTIONS[r.action] || r.action}</td>
                    <td>{r.entity_id && LINK[r.entity] && !r.action.endsWith('_void') ? <Link href={LINK[r.entity] + r.entity_id}>{r.summary || '#' + r.entity_id}</Link> : r.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : !loading && !error && <div className="empty">ยังไม่มีประวัติตามที่เลือก</div>}
      {loading && <div className="empty">กำลังโหลด…</div>}
      {more && !loading && (
        <div style={{ textAlign: 'center', marginTop: 14 }}>
          <button className="btn outline" onClick={() => load(rows[rows.length - 1].id)}>โหลดเพิ่ม</button>
        </div>
      )}
    </>
  );
}
