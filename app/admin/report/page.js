'use client';
import { useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import Icon from '@/components/admin/Icon';
import { useApi, Loading, PageHead, Msg } from '@/components/admin/ui';
import { baht, num, thaiMonth, todayISO } from '@/lib/format';

function Table({ title, head, rows, empty }) {
  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      {rows.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>{head.map((h, i) => <th key={h} className={i ? 'r' : ''}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j ? 'r' : ''}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <div className="empty">{empty}</div>}
    </section>
  );
}

export default function ReportPage() {
  const { password } = useAdmin();
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const { data, error, loading } = useApi('/api/admin/report?month=' + month);
  const [msg, setMsg] = useState(null);

  async function downloadCsv() {
    setMsg(null);
    try {
      const r = await fetch('/api/admin/report?format=csv&month=' + month, { headers: { Authorization: 'Bearer ' + password, 'X-Device': localStorage.getItem('innoDevice') || '' } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'ดาวน์โหลดไม่สำเร็จ');
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: `รายงานภาษีขาย-${month}.csv` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setMsg({ kind: 'err', text: e.message });
    }
  }

  const t = data?.totals;
  return (
    <>
      <PageHead title="รายงานยอดขาย" sub="สรุปรายเดือนสำหรับทำภาษีขาย (ภ.พ.30) และส่งให้ฝ่ายบัญชี">
        <button className="btn" onClick={downloadCsv}><Icon name="download" /> รายงานภาษีขาย (Excel)</button>
      </PageHead>
      <div className="toolbar">
        <label className="month-pick">เดือน <input type="month" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
      </div>
      <Msg msg={msg} />
      <Loading error={error} loading={loading}>
        {data && (
          <>
            <div className="kpis">
              <div className="kpi"><small>มูลค่าสินค้า (ก่อน VAT)</small><b>฿{baht(t.subtotal)}</b><span>{thaiMonth(month)}</span></div>
              <div className="kpi"><small>ภาษีขาย (VAT)</small><b>฿{baht(t.vat)}</b><span>ยอดที่ต้องยื่น ภ.พ.30</span></div>
              <div className="kpi"><small>ยอดรวมทั้งสิ้น</small><b>฿{baht(t.total)}</b><span>{num(t.count)} ใบ{t.voided ? ` · ยกเลิก ${num(t.voided)} ใบ` : ''}</span></div>
            </div>
            <div className="adm-grid2">
              <Table title="แยกตามลูกค้า" head={['ลูกค้า', 'จำนวนใบ', 'ยอดรวม']} empty="ยังไม่มีข้อมูล"
                rows={data.byCustomer.map((r) => [<>{r.name}{r.tax_id && <small className="sub-note">{r.tax_id}</small>}</>, num(r.count), '฿' + baht(r.total)])} />
              <Table title="แยกตามพนักงานขาย" head={['พนักงานขาย', 'จำนวนใบ', 'ยอดรวม']} empty="ยังไม่มีข้อมูล"
                rows={data.bySeller.map((r) => [r.name, num(r.count), '฿' + baht(r.total)])} />
            </div>
            <Table title="สินค้าที่ขายได้" head={['สินค้า', 'จำนวน', 'มูลค่า (ก่อน VAT)']} empty="ยังไม่มีข้อมูล"
              rows={data.byItem.map((r) => [r.name, `${num(r.qty)} ${r.unit || ''}`, '฿' + baht(r.amount)])} />
          </>
        )}
      </Loading>
    </>
  );
}
