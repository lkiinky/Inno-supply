'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import CertForm from '@/components/admin/CertForm';
import { baht, thaiMonth, todayISO } from '@/lib/format';
import { slashDate } from '@/lib/docs';

// ยังไม่ได้เลือกใบกำกับ: ใบ Cer ส่งมอบคู่กับใบกำกับเสมอ จึงต้องเลือกก่อน
function PickInvoice({ onPick }) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const { data, error, loading } = useApi('/api/admin/sales?type=invoice&month=' + month);
  const rows = (data || []).filter((r) => r.status === 'active');
  return (
    <>
      <div className="toolbar">
        <label className="month-pick">เดือน <input type="month" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <ul className="list pick-list">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => onPick(r.id)}>
                    <span><b>{r.doc_no}</b> · {slashDate(r.doc_date)}<small className="sub-note">{r.cust_name}</small></span>
                    <span className="r">฿{baht(r.total)}<small className="sub-note">เลือก →</small></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : <div className="empty">ไม่มีใบกำกับใน{thaiMonth(month)} — <Link className="text-link" href="/admin/sales/new?type=invoice">ออกใบกำกับก่อน</Link></div>}
      </Loading>
    </>
  );
}

export default function NewCert() {
  const router = useRouter();
  const { api } = useAdmin();
  const [saleId, setSaleId] = useState(undefined); // undefined = ยังไม่อ่าน URL
  const [f, setF] = useState(null);
  const [sale, setSale] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setSaleId(Number(new URLSearchParams(window.location.search).get('sale')) || null); }, []);
  // ?sale=ID: เติมลูกค้า (ชื่ออังกฤษที่เคยใช้) + รายการพาเลทจากใบกำกับให้
  useEffect(() => {
    if (!saleId) return;
    setF(null); setError('');
    api('/api/admin/certs/prefill?sale=' + saleId)
      .then((p) => { setSale(p.sale); setF(p); })
      .catch((e) => setError(e.message));
  }, [api, saleId]);

  function pick(id) {
    window.history.replaceState(null, '', '/admin/certs/new?sale=' + id);
    setSaleId(id);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const c = await api('/api/admin/certs', { method: 'POST', body: { ...f, sale_id: saleId } });
      // แยกหลายใบ (1 ชนิด = 1 ใบ): กลับไปหน้าใบกำกับที่โชว์ใบ Cer ทุกใบ · ใบเดียว: เปิดใบนั้นเลย
      if (c.count > 1) router.push('/admin/sales/' + saleId + '?certs=' + c.count);
      else router.push('/admin/certs/' + c.id + '?new=1');
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  if (saleId === undefined) return null;
  if (!saleId) {
    return (
      <>
        <PageHead title="ออกใบ Cer (ISPM 15)" sub="ใบ Cer ส่งมอบคู่กับใบกำกับ — เลือกใบกำกับที่จะส่งให้ลูกค้า">
          <Link className="btn outline" href="/admin/certs">ยกเลิก</Link>
        </PageHead>
        <PickInvoice onPick={pick} />
      </>
    );
  }
  return (
    <>
      <PageHead title="ออกใบ Cer (ISPM 15)" sub={sale ? `คู่กับใบกำกับ ${sale.doc_no} · ${sale.cust_name}` : ''}>
        <Link className="btn outline" href={'/admin/sales/' + saleId}>ไว้ทีหลัง</Link>
      </PageHead>
      {sale?.status === 'void' && <div className="msg err">ใบกำกับนี้ถูกยกเลิกแล้ว ออกใบ Cer ไม่ได้</div>}
      <Loading error={error} loading={!f}>
        {f && <CertForm f={f} setF={setF} onSubmit={submit} busy={busy} msg={msg} />}
      </Loading>
    </>
  );
}
