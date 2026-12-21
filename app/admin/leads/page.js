'use client';
import { WriteOnly } from '@/components/admin/AdminShell';
import Link from 'next/link';
import { useState } from 'react';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Msg } from '@/components/admin/ui';
import Icon from '@/components/admin/Icon';
import { thaiDate } from '@/lib/format';

const STATUS = {
  new: { label: 'ใหม่', cls: 'new' },
  contacted: { label: 'ติดต่อแล้ว', cls: 'mid' },
  quoted: { label: 'ส่งใบเสนอราคาแล้ว', cls: 'ok' },
  closed: { label: 'ปิดแล้ว', cls: 'off' },
};
const FILTERS = [['open', 'ที่ต้องดำเนินการ'], ['quoted', 'ส่งใบเสนอราคาแล้ว'], ['closed', 'ปิดแล้ว'], ['all', 'ทั้งหมด']];

const timeTh = (iso) => {
  const d = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString();
  return thaiDate(d) + ' ' + d.slice(11, 16) + ' น.';
};

export default function LeadsPage() {
  const { api } = useAdmin();
  const [board, setBoard] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('open');
  const { data, error, loading, reload } = useApi('/api/admin/leads?status=' + (board ? 'all' : filter));
  const [msg, setMsg] = useState(null);

  async function setStatus(l, status) {
    setMsg(null);
    try {
      await api('/api/admin/leads/' + l.id, { method: 'PATCH', body: { status } });
      reload();
      window.dispatchEvent(new Event('leads-changed'));
    } catch (e) {
      setMsg({ kind: 'err', text: e.message });
    }
  }


  const q = search.trim().toLowerCase();
  const rows = (data || []).filter((l) => !q || [l.name, l.company, l.phone, l.email, l.product, l.doc_no]
    .some((v) => v?.toLowerCase().includes(q)));

  const renderCard = (l) => (
    <article key={l.id} className={'card lead ' + l.status}>
      <header>
        <div>
          <span className={'pill ' + STATUS[l.status].cls}>{STATUS[l.status].label}</span>
          <b className="lead-name">{l.name}</b>{l.company && <span className="muted"> · {l.company}</span>}
        </div>
        <small className="muted">{timeTh(l.created_at)}</small>
      </header>
      <div className="lead-contact">
        <a href={'tel:' + l.phone.replace(/[^\d+]/g, '')}>{l.phone}</a>
        {l.email && <a href={'mailto:' + l.email}>{l.email}</a>}
        {l.product && <span>สนใจ: <b>{l.product}</b></span>}
      </div>
      {l.detail && <p className="lead-detail">{l.detail}</p>}
      <footer>
        {l.doc_no && <Link className="text-link" href={'/admin/sales/' + l.sale_id}>ใบเสนอราคา {l.doc_no} →</Link>}
        <span className="spacer" />
        <WriteOnly>{l.status === 'new' && <button className="btn outline small" onClick={() => setStatus(l, 'contacted')}><Icon name="check" /> โทรแล้ว</button>}
        {l.status !== 'closed' && <Link className="btn small" href={'/admin/sales/new?lead=' + l.id}><Icon name="doc" /> {l.doc_no ? 'ออกใบใหม่' : 'ออกใบเสนอราคา'}</Link>}
        {l.status !== 'closed'
          ? <button className="btn outline small" onClick={() => setStatus(l, 'closed')}>ปิด</button>
          : <button className="btn outline small" onClick={() => setStatus(l, l.doc_no ? 'quoted' : 'contacted')}>เปิดอีกครั้ง</button>}</WriteOnly>
      </footer>
    </article>
  );

  return (
    <>
      <PageHead title="คำขอใบเสนอราคา" sub="ติดตามคำขอจากหน้าเว็บ ตั้งแต่รับเรื่องจนปิดงาน" />
      <div className="toolbar">
        <div className="seg" role="group" aria-label="มุมมองคำขอ">
          <button aria-pressed={board} onClick={() => setBoard(true)}>บอร์ด</button>
          <button aria-pressed={!board} onClick={() => setBoard(false)}>รายการ</button>
        </div>
        {!board && <select aria-label="กรองคำขอ" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {FILTERS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>}
        <input type="search" className="search" aria-label="ค้นหาคำขอ" placeholder="ชื่อลูกค้า เบอร์โทร สินค้า เลขใบเสนอราคา…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Msg msg={msg} />
      <Loading error={error} loading={loading}>
        {data?.length === 300 && <p className="muted">แสดงและค้นหาจาก 300 รายการล่าสุดในมุมมองนี้</p>}
        {board ? (
          <div className="lead-board">
            {Object.entries(STATUS).map(([key, stage]) => {
              const cards = rows.filter((l) => l.status === key);
              return (
                <section key={key} className="lead-lane">
                  <h2>{stage.label} <span className={'pill ' + stage.cls}>{cards.length}</span></h2>
                  {cards.length ? cards.map(renderCard) : <div className="empty">ไม่มีรายการ</div>}
                </section>
              );
            })}
          </div>
        ) : rows.length ? <div className="leads">{rows.map(renderCard)}</div> : <div className="empty">ไม่มีรายการ</div>}
      </Loading>
    </>
  );
}
