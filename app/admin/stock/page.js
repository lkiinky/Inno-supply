'use client';
import { useEffect, useMemo, useState } from 'react';
import sizesData from '@/data/sizes.json';
import { SIZE_PRODUCTS } from '@/lib/sizes';
import { useAdmin } from '@/components/admin/AdminShell';
import { useApi, Loading, PageHead, Modal, Field, Msg } from '@/components/admin/ui';
import { baht, num, thaiDate } from '@/lib/format';
import { slashDate } from '@/lib/docs';
import Icon from '@/components/admin/Icon';

const isoTh = (ts) => (ts ? new Date(new Date(ts).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : '');

// ปรับราคาตามตลาดทีละหลายรายการ: ดูตัวอย่างก่อนยืนยัน
function Reprice({ categories, onDone, onClose }) {
  const { api } = useAdmin();
  const [pct, setPct] = useState('');
  const [dir, setDir] = useState(1);
  const [cat, setCat] = useState('');
  const [round, setRound] = useState(1);
  const [preview, setPreview] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const body = (dry) => ({ pct: dir * Number(pct), category: cat || null, round, dry });

  async function run(dry) {
    setBusy(true); setMsg(null);
    try {
      const r = await api('/api/admin/items', { method: 'PATCH', body: body(dry) });
      if (dry) setPreview(r.changes); else onDone(r.updated);
    } catch (e) {
      setMsg({ kind: 'err', text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="ปรับราคาตามตลาด" onClose={onClose} wide>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(true); }}>
        <Field label="ปรับ">
          <div className="seg"><button type="button" aria-selected={dir === 1} onClick={() => { setDir(1); setPreview(null); }}>ขึ้นราคา</button><button type="button" aria-selected={dir === -1} onClick={() => { setDir(-1); setPreview(null); }}>ลดราคา</button></div>
        </Field>
        <Field label="กี่ %"><input required inputMode="decimal" value={pct} onChange={(e) => { setPct(e.target.value.replace(/[^0-9.]/g, '')); setPreview(null); }} placeholder="เช่น 5" /></Field>
        <Field label="สินค้า">
          <select value={cat} onChange={(e) => { setCat(e.target.value); setPreview(null); }}>
            <option value="">ทุกหมวด</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="ปัดราคา">
          <select value={round} onChange={(e) => { setRound(Number(e.target.value)); setPreview(null); }}>
            <option value={1}>เป็นบาทเต็ม</option><option value={5}>ลงท้าย 0 / 5</option><option value={10}>ลงท้าย 0</option>
          </select>
        </Field>
        {preview && (
          <div className="wide tbl-wrap reprice">
            <table className="tbl">
              <thead><tr><th>สินค้า</th><th className="r">เดิม</th><th className="r">ใหม่</th></tr></thead>
              <tbody>{preview.map((c) => <tr key={c.id}><td>{c.name}</td><td className="r">{baht(c.old)}</td><td className="r"><b>{baht(c.price)}</b></td></tr>)}</tbody>
            </table>
            {!preview.length && <div className="empty">ไม่มีสินค้าที่มีราคาในหมวดนี้</div>}
          </div>
        )}
        <p className="muted wide" style={{ margin: 0, fontSize: '.85rem' }}>มีผลกับเอกสารที่ออกหลังจากนี้ ใบเสนอราคา/ใบกำกับที่ออกไปแล้วไม่เปลี่ยน</p>
        <Msg msg={msg} />
        <div className="modal-actions wide">
          <button type="button" className="btn outline" onClick={onClose}>ยกเลิก</button>
          {!preview
            ? <button className="btn" disabled={busy || !Number(pct)}>{busy ? 'กำลังคำนวณ…' : 'ดูตัวอย่าง'}</button>
            : <button type="button" className="btn" disabled={busy || !preview.length} onClick={() => run(false)}><Icon name="check" /> {busy ? 'กำลังบันทึก…' : `ยืนยันปรับ ${preview.length} รายการ`}</button>}
        </div>
      </form>
    </Modal>
  );
}

const REASON = { receive: 'รับเข้า', sale: 'ขาย', void: 'ยกเลิกการขาย (คืนสต็อก)', adjust: 'ปรับยอด' };
const EMPTY = { sku: '', name: '', name_en: '', category: '', spec: '', unit: 'ชิ้น', price: '', qty: '', min_qty: '' };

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
    if (!String(f.category || '').trim()) return setMsg({ kind: 'err', text: 'กรุณาเลือก/ใส่หมวดสินค้า' });
    if (!(Number(f.price) > 0)) return setMsg({ kind: 'err', text: 'กรุณาใส่ราคาขาย/หน่วย (มากกว่า 0)' });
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
    <Modal title={editing ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'} onClose={onClose}>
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
        <Field label="ชื่ออังกฤษบนใบ Cer" wide hint="ใช้บนใบรับรอง ISPM-15 (ส่งออก) · เว้นว่างได้ ระบบแปลงชนิดให้อัตโนมัติ เช่น WOODEN PALLET"><input value={f.name_en || ''} onChange={set('name_en')} placeholder="เช่น WOODEN PALLET / WOODEN CRATE" /></Field>
        <Field label="หมวด *"><input required value={f.category || ''} onChange={set('category')} list="catList" placeholder="เช่น พาเลทไม้" /></Field>
        <Field label="สเปก / รายละเอียด" wide><input value={f.spec || ''} onChange={set('spec')} placeholder="เช่น ไม้ยางพารา อบ ISPM-15" /></Field>
        <Field label="ราคาขาย / หน่วย (ก่อน VAT) *" hint="ราคาตั้งต้น แก้ได้ทุกครั้งตอนออกใบเสนอราคา"><input required inputMode="decimal" value={f.price} onChange={set('price')} placeholder="0.00" /></Field>
        <Field label="หน่วยนับ"><input value={f.unit} onChange={set('unit')} list="unitList" /></Field>
        <label className="chk wide track-toggle">
          <input type="checkbox" checked={!!f.track_stock} onChange={set('track_stock')} />
          <span><b>นับสต็อก</b> — เปิดเฉพาะสินค้าที่มีของพร้อมขาย<br /><small>ปิดไว้ = ผลิตตามสั่ง: ออกใบกำกับได้เลย ไม่ตัดยอด</small></span>
        </label>
        {f.track_stock && !editing && <Field label="จำนวนตั้งต้น"><input inputMode="numeric" value={f.qty} onChange={set('qty')} placeholder="0" /></Field>}
        {f.track_stock && <Field label="จุดสั่งเพิ่ม" hint="แจ้งเตือนเมื่อเหลือเท่านี้หรือน้อยกว่า"><input inputMode="numeric" value={f.min_qty} onChange={set('min_qty')} placeholder="0" /></Field>}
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
  // เมนู ⋯ เปิดได้ทีละอัน: คลิกที่อื่น / เปิดอีกอัน / เลือกคำสั่งในเมนู = ปิดเอง (กด Esc ก็ปิด)
  useEffect(() => {
    const closeMenus = (keep) => document.querySelectorAll('details.more[open]').forEach((d) => { if (d !== keep) d.removeAttribute('open'); });
    const onClick = (e) => {
      const menu = e.target.closest?.('details.more');
      closeMenus(menu && !e.target.closest('.more div') ? menu : null);
    };
    const onKey = (e) => e.key === 'Escape' && closeMenus(null);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  }, []);
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('item'));
    if (id && data) { const it = data.find((x) => x.id === id); if (it) setModal({ type: 'history', item: it }); }
  }, [data]);

  const isLow = (it) => it.active && it.track_stock && it.qty <= it.min_qty;
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data || []).filter((it) => {
      if (filter === 'active' && !it.active) return false;
      if (filter === 'tracked' && !(it.active && it.track_stock)) return false;
      if (filter === 'low' && !isLow(it)) return false;
      if (filter === 'inactive' && it.active) return false;
      return !s || [it.name, it.sku, it.category, it.spec].some((v) => (v || '').toLowerCase().includes(s));
    });
  }, [data, q, filter]);

  const done = (text) => () => { setModal(null); setFlash({ kind: 'ok', text }); reload(); };
  const lowCount = (data || []).filter(isLow).length;
  const anyTracked = (data || []).some((it) => it.active && it.track_stock);
  const categories = [...new Set((data || []).filter((it) => it.active && it.category).map((it) => it.category))];

  return (
    <>
      <PageHead title="สินค้าและราคา" sub="ราคาตั้งต้นของสินค้า (แก้ได้ทุกครั้งตอนออกใบเสนอราคา) · ปกติผลิตตามสั่ง — นับสต็อกเฉพาะรายการที่เปิดไว้">
        <button className="btn outline" onClick={() => setModal({ type: 'reprice' })}><Icon name="chart" /> ปรับราคาตามตลาด</button>
        <button className="btn" onClick={() => setModal({ type: 'new' })}><Icon name="plus" /> เพิ่มสินค้า</button>
      </PageHead>
      <Msg msg={flash} />
      <div className="toolbar">
        <input type="search" className="search" placeholder="ค้นหาชื่อ รหัส หมวด…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาสินค้า" />
        <div className="seg" role="tablist">
          <button type="button" aria-selected={filter === 'active'} onClick={() => setFilter('active')}>ทั้งหมด</button>
          {anyTracked && <button type="button" aria-selected={filter === 'tracked'} onClick={() => setFilter('tracked')}>นับสต็อก</button>}
          {anyTracked && <button type="button" aria-selected={filter === 'low'} onClick={() => setFilter('low')}>ใกล้หมด{lowCount ? ` (${lowCount})` : ''}</button>}
          <button type="button" aria-selected={filter === 'inactive'} onClick={() => setFilter('inactive')}>ซ่อนไว้</button>
        </div>
      </div>
      <Loading error={error} loading={loading}>
        {rows.length ? (
          <div className="card flush">
            <div className="tbl-wrap">
              <table className="tbl stock-tbl">
                <thead><tr><th>สินค้า</th><th className="hide-sm">หมวด</th><th className="r">ราคา/หน่วย</th><th className="r hide-sm">สต็อก</th><th className="r">จัดการ</th></tr></thead>
                <tbody>
                  {rows.map((it) => {
                    const state = it.qty <= 0 ? 'bad' : it.qty <= it.min_qty ? 'low' : 'ok';
                    return (
                      <tr key={it.id} className={it.active ? '' : 'muted-row'}>
                        <td><b>{it.name}</b><small className="sub-note">{it.sku ? <span className="sku">{it.sku}</span> : <button type="button" className="code-add" onClick={() => setModal({ type: 'edit', item: it })}>+ ใส่รหัส</button>}{it.spec && <> · {it.spec}</>}</small></td>
                        <td className="hide-sm">{it.category}</td>
                        <td className="r">฿{baht(it.price)}<small className="sub-note">ปรับ {slashDate(isoTh(it.price_updated_at))}</small></td>
                        <td className="r hide-sm">
                          {it.track_stock
                            ? <><span className={'qty ' + state}>{num(it.qty)}</span> <small>{it.unit}</small></>
                            : <span className="pill off">สั่งผลิต</span>}
                        </td>
                        <td className="r actions">
                          {it.track_stock
                            ? <button className="btn small" onClick={() => setModal({ type: 'receive', item: it })}>+ รับเข้า</button>
                            : <button className="btn outline small" onClick={() => setModal({ type: 'edit', item: it })}>แก้ราคา</button>}
                          <details className="more">
                            <summary aria-label="เพิ่มเติม">⋯</summary>
                            <div>
                              <button onClick={() => setModal({ type: 'edit', item: it })}>แก้ไขข้อมูล / ราคา</button>
                              {it.track_stock && <button onClick={() => setModal({ type: 'adjust', item: it })}>ปรับยอดตามที่นับได้</button>}
                              {it.track_stock && <button onClick={() => setModal({ type: 'history', item: it })}>ประวัติเข้า-ออก</button>}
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
          <div className="empty">{data?.length ? 'ไม่พบสินค้าตามที่ค้นหา' : 'ยังไม่มีสินค้า — กด “เพิ่มสินค้า” เพื่อเริ่ม'}</div>
        )}
      </Loading>
      {modal?.type === 'reprice' && <Reprice categories={categories} onClose={() => setModal(null)} onDone={(n) => done(`✓ ปรับราคา ${n} รายการแล้ว`)()} />}

      {modal?.type === 'new' && <ItemForm onClose={() => setModal(null)} onDone={(it) => done('✓ เพิ่ม “' + it.name + '” แล้ว')()} />}
      {modal?.type === 'edit' && <ItemForm initial={modal.item} onClose={() => setModal(null)} onDone={done('✓ บันทึกการแก้ไขแล้ว')} />}
      {(modal?.type === 'receive' || modal?.type === 'adjust') && (
        <MoveForm item={modal.item} mode={modal.type} onClose={() => setModal(null)} onDone={(it) => done(`✓ ${modal.type === 'adjust' ? 'ปรับยอด' : 'รับเข้า'}แล้ว — ${it.name} คงเหลือ ${num(it.qty)} ${it.unit}`)()} />
      )}
      {modal?.type === 'history' && <History item={modal.item} onClose={() => setModal(null)} />}
    </>
  );
}
