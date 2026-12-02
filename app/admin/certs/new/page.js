'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Field } from '@/components/admin/ui';
import CertForm from '@/components/admin/CertForm';

export default function NewCert() {
  const router = useRouter();
  const { api } = useAdmin();
  const customers = useApi('/api/admin/customers');
  const [f, setF] = useState(null);
  const [ctx, setCtx] = useState({ sale: null, customer: null });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  // ?sale=ID = เปิดจากใบกำกับ: เติมลูกค้า (ชื่ออังกฤษที่เคยใช้) + รายการพาเลทให้
  useEffect(() => {
    const sale = new URLSearchParams(window.location.search).get('sale');
    api('/api/admin/certs/prefill' + (sale ? '?sale=' + sale : ''))
      .then((p) => { setCtx({ sale: p.sale, customer: p.customer }); setF(p); })
      .catch((e) => setError(e.message));
  }, [api]);

  // เปลี่ยนลูกค้า (ไม่ได้มาจากใบกำกับ) = เติมชื่อ/ที่อยู่ภาษาอังกฤษที่เคยใช้
  async function pickCustomer(id) {
    const p = await api('/api/admin/certs/prefill' + (id ? '?customer=' + id : ''));
    setCtx((c) => ({ ...c, customer: p.customer }));
    setF((o) => ({ ...o, shipper_name: p.shipper_name, shipper_address: p.shipper_address }));
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const c = await api('/api/admin/certs', { method: 'POST', body: { ...f, sale_id: ctx.sale?.id || null, customer_id: ctx.customer?.id || null } });
      router.push('/admin/certs/' + c.id + '?new=1');
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
      setBusy(false);
    }
  }

  const list = customers.data?.customers || [];
  return (
    <>
      <PageHead title="ออกใบ Cer (ISPM 15)" sub={ctx.sale ? `คู่กับใบกำกับ ${ctx.sale.doc_no} · ${ctx.sale.cust_name}` : 'Certificate of Heat Treatment — ตรวจชื่อภาษาอังกฤษและรายการ แล้วกดออกใบ'}>
        <Link className="btn outline" href="/admin/certs">ยกเลิก</Link>
      </PageHead>
      <Loading error={error} loading={!f}>
        {f && (
          <CertForm f={f} setF={setF} onSubmit={submit} busy={busy} msg={msg}
            extra={!ctx.sale && (
              <Field label="ลูกค้า" wide hint="เลือกแล้วเติมชื่อ/ที่อยู่ภาษาอังกฤษที่เคยใช้ให้ (ถ้ามี)">
                <select value={ctx.customer?.id || ''} onChange={(e) => pickCustomer(e.target.value)}>
                  <option value="">— ไม่ระบุ (พิมพ์เอง) —</option>
                  {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.branch && c.branch !== 'สำนักงานใหญ่' ? ` (${c.branch})` : ''}</option>)}
                </select>
              </Field>
            )} />
        )}
      </Loading>
    </>
  );
}
