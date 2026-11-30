'use client';
import { useEffect, useMemo, useState } from 'react';
import sizesData from '@/data/sizes.json';
import { SIZE_PRODUCTS } from '@/lib/sizes';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Modal, Field, Msg } from '@/components/admin/ui';
import { baht, num, thaiDate } from '@/lib/format';

const REASON = { receive: 'รับเข้า', sale: 'ขาย', void: 'ยกเลิกการขาย (คืนสต็อก)', adjust: 'ปรับยอด' };
const EMPTY = { sku: '', name: '', category: '', spec: '', unit: 'ชิ้น', price: '', qty: '', min_qty: '' };

const sizeLabel = (s) => [s.w, s.l, s.h].filter(Boolean).join(' × ') + (s.unit ? ' ' + s.unit : '');

// ฟอร์มเพิ่ม/แก้ไขสินค้า
function ItemForm({ initial, onDone, onClose }) {
  const { api } = useAdmin();
  const editing = !!initial?.id;
  const [f, setF] = useState(initial ? { ...EMPTY, ...initial, price: initial.price ?? '' } : EMPTY);
  const [source, setSource] = useState(editing ? 'free' : 'size');
  const [cat, setCat] = useState('pallet');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const catLabel = SIZE_PRODUCTS.find((p) => p.id === cat)?.label;
  const sizes = sizesData[cat] || [];

  function pickSize(i) {
    const s = sizes[i];
    if (!s) return;
    const spec = sizeLabel(s);
    setF({ ...f, name: [s.name || catLabel, spec].filter(Boolean).join(' '), category: catLabel, spec: [spec, s.type].filter(Boolean).join(' · ') });
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const body = { ...f, price: f.price || 0, min_qty: f.min_qty || 0, qty: f.qty || 0 };
      const it = editing
        ? await api('/api/admin/items/' + initial.id, { method: 'PATCH', body })
        : await api('/api/admin/items', { method: 'POST', body });
      onDone(it);
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าเข้าคลัง'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        {!editing && (
          <div className="seg wide" role="tablist">
            <button type="button" role="tab" aria-selected={source === 'size'} onClick={() => setSource('size')}>เลือกจากขนาดบนเว็บ</button>
            <button type="button" role="tab" aria-selected={source === 'free'} onClick={() => setSource('free')}>เพิ่มเอง</button>
          </div>
        )}
        {!editing && source === 'size' && (
          <>
            <Field label="ประเภท">
              <select value={cat} onChange={(e) => setCat(e.target.value)}>{SIZE_PRODUCTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
            </Field>
            <Field label="ขนาด" hint={sizes.length ? '' : 'ยังไม่มีขนาดของประเภทนี้ — เพิ่มที่เมนู “ขนาดบนเว็บ” หรือเลือก “เพิ่มเอง”'}>
              <select defaultValue="" onChange={(e) => pickSize(e.target.value)} disabled={!sizes.length}>
                <option value="" disabled>เลือกขนาด…</option>
                {sizes.map((s, i) => <option key={i} value={i}>{[s.name, sizeLabel(s), s.type].filter(Boolean).join(' · ')}</option>)}
              </select>
            </Field>
          </>
        )}
        <Field label="ชื่อสินค้า *" wide><input required value={f.name} onChange={set('name')} placeholder="เช่น พาเลทไม้ 4 ทาง 100 × 120 ซม." /></Field>
        <Field label="รหัสสินค้า (SKU)"><input value={f.sku || ''} onChange={set('sku')} placeholder="เช่น PL-4W-1012" /></Field>
        <Field label="หมวด"><input value={f.category || ''} onChange={set('category')} list="catList" placeholder="เช่น พาเลทไม้" /></Field>
        <Field label="สเปก / รายละเอียด" wide><input value={f.spec || ''} onChange={set('spec')} placeholder="เช่น ไม้ยางพารา อบ ISPM-15" /></Field>
        <Field label="ราคาขาย / หน่วย (ก่อน VAT)"><input inputMode="decimal" value={f.price} onChange={set('price')} placeholder="0.00" /></Field>
        <Field label="หน่วยนับ"><input value={f.unit} onChange={set('unit')} list="unitList" /></Field>
        {!editing && <Field label="จำนวนตั้งต้น"><input inputMode="numeric" value={f.qty} onChange={set('qty')} placeholder="0" /></Field>}
        <Field label="จุดสั่งเพิ่ม" hint="แจ้งเตือนเมื่อเหลือเท่านี้หรือน้อยกว่า"><input inputMode="numeric" value={f.min_qty} onChange={set('min_qty')} placeholder="0" /></Field>
        {editing && (
          <label className="chk wide"><input type="checkbox" checked={f.active !== false} onChange={set('active')} /> ยังขายอยู่ (เอาเครื่องหมายออกเพื่อซ่อนจากรายการ)</label>
        )}
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ยกเลิก</button>
          <button className="btn" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </div>
      </form>
      <datalist id="catList">{SIZE_PRODUCTS.map((p) => <option key={p.id} value={p.label} />)}</datalist>
      <datalist id="unitList">{['ชิ้น', 'ตัว', 'ใบ', 'ชุด', 'แผ่น', 'ท่อน'].map((u) => <option key={u} value={u} />)}</datalist>
    </Modal>
  );
}

// รับเข้า / ปรับยอดนับจริง
function MoveForm({ item, mode, onDone, onClose }) {
  const { api } = useAdmin();
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      onDone(await api('/api/admin/items/' + item.id, { method: 'POST', body: { mode, qty: Number(qty), note } }));
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }
  const diff = mode === 'adjust' && qty !== '' ? Number(qty) - item.qty : null;
  return (
    <Modal title={(mode === 'adjust' ? 'ปรับยอดตามที่นับได้: ' : 'รับสินค้าเข้า: ') + item.name} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <p className="muted wide" style={{ margin: 0 }}>คงเหลือในระบบตอนนี้ <b>{num(item.qty)} {item.unit}</b></p>
        <Field label={mode === 'adjust' ? 'จำนวนที่นับได้จริง *' : 'จำนวนที่รับเข้า *'} hint={diff != null && !Number.isNaN(diff) ? `ยอดจะ${diff >= 0 ? 'เพิ่ม' : 'ลด'} ${num(Math.abs(diff))} ${item.unit}` : ''}>
          <input required autoFocus inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ''))} />
        </Field>
        <Field label="หมายเหตุ"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'adjust' ? 'เช่น นับสต็อกสิ้นเดือน' : 'เช่น ผลิตล็อตที่ 12'} /></Field>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ยกเลิก</button>
          <button className="btn" disabled={busy || !qty}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </div>
      </form>
    </Modal>
  );
}

function History({ item, onClose }) {
  const { data, error, loading } = useApi('/api/admin/items/' + item.id);
  return (
    <Modal title={'ประวัติเข้า-ออก: ' + item.name} onClose={onClose} wide>
      <Loading error={error} loading={loading}>
        {data && (data.moves.length ? (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>วันที่</th><th>รายการ</th><th className="r">จำนวน</th><th>อ้างอิง</th></tr></thead>
              <tbody>
                {data.moves.map((m) => (
                  <tr key={m.id}>
                    <td>{thaiDate(new Date(new Date(m.created_at).getTime() + 7 * 3600e3).toISOString())}</td>
                    <td>{REASON[m.reason] || m.reason}{m.note ? <small className="sub-note">{m.note}</small> : null}</td>
                    <td className={'r ' + (m.change > 0 ? 'pos' : 'neg')}>{m.change > 0 ? '+' : ''}{num(m.change)}</td>
                    <td>{m.doc_no ? <a href={'/admin/sales/' + m.sale_id}>{m.doc_no}</a> : ''}{m.cust_name ? <small className="sub-note">{m.cust_name}</small> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="empty">ยังไม่มีประวัติ</div>)}
      </Loading>
    </Modal>
  );
}

export default function StockPage() {
  const { data, error, loading, reload } = useApi('/api/admin/items?all=1');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('active');
  const [modal, setModal] = useState(null); // {type, item}
  const [flash, setFlash] = useState(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('filter') === 'low') setFilter('low');
  }, []);
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('item'));
    if (id && data) { const it = data.find((x) => x.id === id); if (it) setModal({ type: 'history', item: it }); }
  }, [data]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((it) => {
      if (filter === 'active' && !it.active) return false;
      if (filter === 'low' && !(it.active && it.qty <= it.min_qty)) return false;
      if (filter === 'inactive' && it.active) return false;
      return !s || [it.name, it.sku, it.category, it.spec].some((v) => (v || '').toLowerCase().includes(s));
    });
  }, [data, q, filter]);

  const done = (text) => () => { setModal(null); setFlash({ kind: 'ok', text }); reload(); };
  const lowCount = (data || []).filter((it) => it.active && it.qty <= it.min_qty).length;

  return (
    <>
      <PageHead title="สต็อกสินค้า" sub="รับเข้า ปรับยอด และดูประวัติ — การขายจะตัดสต็อกให้อัตโนมัติ">
        <button className="btn" onClick={() => setModal({ type: 'new' })}>+ เพิ่มสินค้า</button>
      </PageHead>
      <Msg msg={flash} />
      <div className="toolbar">
        <input type="search" className="search" placeholder="ค้นหาชื่อ รหัส หมวด…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาสินค้า" />
        <div className="seg" role="tablist">
          <button type="button" aria-selected={filter === 'active'} onClick={() => setFilter('active')}>ทั้งหมด</button>
          <button type="button" aria-selected={filter === 'low'} onClick={() => setFilter('low')}>ใกล้หมด{lowCount ? ` (${lowCount})` : ''}</button>
          <button type="button" aria-selected={filter === 'inactive'} onClick={() => setFilter('inactive')}>ซ่อนไว้</button>
        </div>
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl stock-tbl">
                <thead><tr><th>สินค้า</th><th className="hide-sm">หมวด</th><th className="r hide-sm">ราคา/หน่วย</th><th className="r">คงเหลือ</th><th className="r">จัดการ</th></tr></thead>
                <tbody>
                  {rows.map((it) => {
                    const state = it.qty <= 0 ? 'bad' : it.qty <= it.min_qty ? 'low' : 'ok';
                    return (
                      <tr key={it.id} className={it.active ? '' : 'muted-row'}>
                        <td><b>{it.name}</b>{(it.sku || it.spec) && <small className="sub-note">{[it.sku, it.spec].filter(Boolean).join(' · ')}</small>}</td>
                        <td className="hide-sm">{it.category}</td>
                        <td className="r hide-sm">฿{baht(it.price)}</td>
                        <td className="r"><span className={'qty ' + state}>{num(it.qty)}</span> <small>{it.unit}</small></td>
                        <td className="r actions">
                          <button className="btn small" onClick={() => setModal({ type: 'receive', item: it })}>+ รับเข้า</button>
                          <details className="more">
                            <summary aria-label="เพิ่มเติม">⋯</summary>
                            <div>
                              <button onClick={() => setModal({ type: 'adjust', item: it })}>ปรับยอดตามที่นับได้</button>
                              <button onClick={() => setModal({ type: 'history', item: it })}>ประวัติเข้า-ออก</button>
                              <button onClick={() => setModal({ type: 'edit', item: it })}>แก้ไขข้อมูล</button>
                            </div>
                          </details>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="empty">{data?.length ? 'ไม่พบสินค้าตามที่ค้นหา' : 'ยังไม่มีสินค้าในคลัง — กด “+ เพิ่มสินค้า” เพื่อเริ่ม'}</div>
        )}
      </Loading>

      {modal?.type === 'new' && <ItemForm onClose={() => setModal(null)} onDone={(it) => done('✓ เพิ่ม “' + it.name + '” แล้ว')()} />}
      {modal?.type === 'edit' && <ItemForm initial={modal.item} onClose={() => setModal(null)} onDone={done('✓ บันทึกการแก้ไขแล้ว')} />}
      {(modal?.type === 'receive' || modal?.type === 'adjust') && (
        <MoveForm item={modal.item} mode={modal.type} onClose={() => setModal(null)} onDone={(it) => done(`✓ ${modal.type === 'adjust' ? 'ปรับยอด' : 'รับเข้า'}แล้ว — ${it.name} คงเหลือ ${num(it.qty)} ${it.unit}`)()} />
      )}
      {modal?.type === 'history' && <History item={modal.item} onClose={() => setModal(null)} />}
    </>
  );
}
