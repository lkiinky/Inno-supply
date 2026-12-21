'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApi, Loading, MonthPicker } from '@/components/admin/ui';
import TaxReportSheet from '@/components/admin/TaxReportSheet';
import DocPreview, { printDoc } from '@/components/admin/DocPreview';
import Icon from '@/components/admin/Icon';
import { thaiMonth, todayISO } from '@/lib/format';
import './tax-report.css';

// หน้าแยกสำหรับ "พิมพ์รายงานภาษีขาย" ตามแบบ ภ.พ.30 (พิมพ์แล้วได้เฉพาะฟอร์ม ไม่ติด KPI/ตารางสรุป)
export default function TaxReportPrintPage() {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('month');
    if (q && /^\d{4}-\d{2}$/.test(q)) setMonth(q);
  }, []);
  const { data, error, loading } = useApi('/api/admin/report?month=' + month);
  const rows = data?.invoices || [];

  return (
    <div className="doc-detail">
      <div className="no-print">
        <div className="adm-head">
          <div>
            <div className="back-nav"><Link className="text-link" href="/admin/report">← กลับหน้ารายงาน</Link></div>
            <h1>รายงานภาษีขาย</h1>
            <p className="muted">{thaiMonth(month)} · {rows.length} ใบกำกับภาษี</p>
          </div>
          <div className="adm-head-actions">
            <MonthPicker value={month} onChange={setMonth} />
            {rows.length > 0 && <button className="btn" onClick={() => printDoc('tax-report')}><Icon name="print" /> พิมพ์ / PDF</button>}
          </div>
        </div>
      </div>
      <Loading error={error} loading={loading}>
        {data && (rows.length
          ? <DocPreview id="tax-report"><TaxReportSheet month={month} rows={rows} /></DocPreview>
          : <div className="empty no-print">ไม่มีใบกำกับภาษีในเดือนนี้</div>)}
      </Loading>
    </div>
  );
}
