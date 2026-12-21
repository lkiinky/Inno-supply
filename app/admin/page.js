'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import Icon from '@/components/admin/Icon';
import Link from 'next/link';
import { useApi, Loading, PageHead } from '@/components/admin/ui';
import { baht, num, thaiDate, thaiMonth } from '@/lib/format';

function SalesTrend({ trend, due }) {
  const peak = Math.max(1, ...trend.map((r) => Number(r.total)));
  return (
    <section className="card sales-trend">
      <div>
        <h2>ยอดขาย 6 เดือน</h2>
        {trend.map(({ ym, total }) => (
          <Link className="trend-row" key={ym} href={'/admin/sales?type=invoice&month=' + ym}>
            <span>{thaiMonth(ym)}</span>
            <span className="trend-track"><span style={{ width: (Number(total) / peak * 100) + '%' }} /></span>
            <b>฿{baht(total)}</b>
          </Link>
        ))}
      </div>
      <Link className="trend-due" href="/admin/receipts">
        <span>ยอดค้างรับทุกเดือน</span><strong>฿{baht(due.total)}</strong>
        <span>{num(due.count)} ใบ · ดูการรับเงิน →</span>
      </Link>
    </section>
  );
}

export default function Dashboard() {
  const { data, error, loading } = useApi('/api/admin/dashboard');
  return (
    <div className="overview">
      <PageHead title="ภาพรวม" sub="ติดตามยอดขาย คำขอราคา และสต็อกสินค้า">
        <WriteOnly><Link className="btn outline" href="/admin/sales/new?type=quote">+ ใบเสนอราคา</Link><Link className="btn" href="/admin/sales/new?type=invoice">+ ใบกำกับภาษี</Link></WriteOnly>
      </PageHead>
      <Loading error={error} loading={loading}>
        {data && (
          <>
            <div className="kpis">
              <div className="kpi"><small><Icon name="chart" />ยอดขาย {thaiMonth(data.month.ym)}</small><b>฿{baht(data.month.total)}</b><span>{num(data.month.count)} ใบกำกับภาษี</span></div>
              <Link className={'kpi' + (data.leads.new ? ' warn' : '')} href="/admin/leads"><small><Icon name="inbox" />คำขอราคาจากเว็บ</small><b>{num(data.leads.new)} ใหม่</b><span>รอดำเนินการ {num(data.leads.open)} รายการ →</span></Link>
              {data.stock.items > 0
                ? <Link className={'kpi' + (data.stock.low ? ' warn' : '')} href="/admin/stock?filter=low"><small><Icon name="box" />สต็อกใกล้หมด</small><b>{num(data.stock.low)}</b><span>จาก {num(data.stock.items)} รายการที่นับสต็อก →</span></Link>
                : <Link className="kpi" href="/admin/stock"><small><Icon name="box" />สินค้า</small><b>ผลิตตามสั่ง</b><span>ดูรายการและราคา →</span></Link>}
            </div>
            <SalesTrend trend={data.trend} due={data.due} />
            <div className="adm-grid2">
              <section className="card">
                <div className="card-head"><h2><Icon name="doc" />เอกสารล่าสุด</h2><Link className="text-link" href="/admin/sales">ดูทั้งหมด →</Link></div>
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
              {data.stock.items > 0 ? (
                <section className="card">
                  <div className="card-head"><h2><Icon name="box" />สต็อกใกล้หมด</h2><Link className="text-link" href="/admin/stock">ดูสินค้า →</Link></div>
                  {data.low.length ? (
                    <ul className="list">
                      {data.low.map((it) => (
                        <li key={it.id}><Link href={'/admin/stock?item=' + it.id}><div><b>{it.name}</b><br /><small>จุดสั่งเพิ่ม {num(it.min_qty)} {it.unit}</small></div><span className={'amt' + (it.qty <= 0 ? ' bad' : ' low')}>{num(it.qty)} {it.unit}</span></Link></li>
                      ))}
                    </ul>
                  ) : <div className="empty">สต็อกปกติทุกรายการ</div>}
                </section>
              ) : (
                <section className="card">
                  <div className="card-head"><h2><Icon name="dashboard" />เริ่มงานขาย</h2></div>
                  <ul className="list">
                    <li><Link href="/admin/leads"><div><b>คำขอราคาจากเว็บ</b><br /><small>โทรกลับแล้วออกใบเสนอราคาได้ทันที</small></div><span className="amt">{num(data.leads.open)} →</span></Link></li>
                    <li><Link href="/admin/stock"><div><b>ปรับราคาตามตลาด</b><br /><small>ราคาไม้ขึ้นลง ปรับทั้งหมวดได้ในครั้งเดียว</small></div><span className="amt">→</span></Link></li>
                    <WriteOnly><li><Link href="/admin/sales/new?type=quote"><div><b>ออกใบเสนอราคา</b><br /><small>แก้ราคาได้จนกว่าจะออกใบกำกับ</small></div><span className="amt">→</span></Link></li></WriteOnly>
                  </ul>
                </section>
              )}
            </div>
          </>
        )}
      </Loading>
    </div>
  );
}
