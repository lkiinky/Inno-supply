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
  const [filter, setFilter] = useState('open');
  const { data, error, loading, reload } = useApi('/api/admin/leads?status=' + filter);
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

  return (
    <>
      <PageHead title="คำขอใบเสนอราคา" sub="คำขอที่ลูกค้ากรอกจากหน้าเว็บ — โทรกลับ แล้วกด “ออกใบเสนอราคา” ข้อมูลลูกค้าจะเติมให้เอง" />
      <div className="toolbar">
        <div className="seg" role="tablist">
          {FILTERS.map(([k, label]) => <button key={k} type="button" aria-selected={filter === k} onClick={() => setFilter(k)}>{label}</button>)}
        </div>
      </div>
      <Msg msg={msg} />
      <Loading error={error} loading={loading}>
        {data?.length ? (
          <div className="leads">
            {data.map((l) => (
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
                  {l.status !== 'closed' && <Link className="btn small" href={'/admin/sales/new?lead=' + l.id}><Icon name="doc" /> ออกใบเสนอราคา</Link>}
                  {l.status !== 'closed'
                    ? <button className="btn outline small" onClick={() => setStatus(l, 'closed')}>ปิด</button>
                    : <button className="btn outline small" onClick={() => setStatus(l, 'contacted')}>เปิดอีกครั้ง</button>}</WriteOnly>
                </footer>
              </article>
            ))}
          </div>
        ) : <div className="empty">{filter === 'open' ? 'ไม่มีคำขอที่ค้างอยู่' : 'ไม่มีรายการ'}</div>}
      </Loading>
    </>
  );
}
