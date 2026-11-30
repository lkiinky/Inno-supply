'use client';
import Link from 'next/link';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import { baht, num, thaiDate, thaiMonth } from '@/lib/format';

export default function Dashboard() {
  const { data, error, loading } = useApi('/api/admin/dashboard');
  return (
    <>
      <PageHead title="ภาพรวม" sub="สรุปยอดขายเดือนนี้และสต็อกที่ต้องดูแล">
        <Link className="btn outline" href="/admin/sales/new?type=quote">+ ใบเสนอราคา</Link><Link className="btn" href="/admin/sales/new?type=invoice">+ ใบกำกับภาษี</Link>
      </PageHead>
      <Loading error={error} loading={loading}>
        {data && (
          <>
            <div className="kpis">
              <div className="kpi"><small>ยอดขาย {thaiMonth(data.month.ym)}</small><b>฿{baht(data.month.total)}</b><span>{num(data.month.count)} ใบกำกับภาษี</span></div>
              <div className="kpi"><small>สินค้าในคลัง</small><b>{num(data.stock.units)}</b><span>{num(data.stock.items)} รายการ</span></div>
              <Link className={'kpi' + (data.stock.low ? ' warn' : '')} href="/admin/stock?filter=low"><small>ใกล้หมด / ต้องสั่งเพิ่ม</small><b>{num(data.stock.low)}</b><span>รายการ →</span></Link>
            </div>
            <div className="adm-grid2">
              <section className="card">
                <div className="card-head"><h2>เอกสารล่าสุด</h2><Link className="text-link" href="/admin/sales">ดูทั้งหมด →</Link></div>
                {data.recent.length ? (
                  <ul className="list">
                    {data.recent.map((s) => (
                      <li key={s.id}>
                        <Link href={'/admin/sales/' + s.id}>
                          <div><b>{s.doc_no}</b> {s.status === 'void' && <span className="tag void">ยกเลิก</span>}<br /><small>{s.cust_name} · {thaiDate(s.doc_date)}{s.salesperson ? ' · ' + s.salesperson : ''}</small></div>
                          <span className="amt">฿{baht(s.total)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : <div className="empty">ยังไม่มีเอกสาร — เริ่มจาก “+ ใบเสนอราคา” หรือ “+ ใบกำกับภาษี”</div>}
              </section>
              <section className="card">
                <div className="card-head"><h2>สินค้าใกล้หมด</h2><Link className="text-link" href="/admin/stock">จัดการสต็อก →</Link></div>
                {data.low.length ? (
                  <ul className="list">
                    {data.low.map((it) => (
                      <li key={it.id}><Link href={'/admin/stock?item=' + it.id}><div><b>{it.name}</b><br /><small>จุดสั่งเพิ่ม {num(it.min_qty)} {it.unit}</small></div><span className={'amt' + (it.qty <= 0 ? ' bad' : ' low')}>{num(it.qty)} {it.unit}</span></Link></li>
                    ))}
                  </ul>
                ) : <div className="empty">สต็อกปกติทุกรายการ 👍</div>}
              </section>
            </div>
          </>
        )}
      </Loading>
    </>
  );
}
