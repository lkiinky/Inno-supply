'use client';
import { useEffect, useState } from 'react';
import { SIZE_PRODUCTS } from '@/lib/sizes';
import { useAdmin } from '@/components/admin/AdminShell';
import { Msg, PageHead } from '@/components/admin/ui';

const UNITS = ['มม.', 'ซม.', 'ม.', 'นิ้ว'];

export default function SizesPage() {
  const { api } = useAdmin();
  const [data, setData] = useState(null);
  const [current, setCurrent] = useState('pallet');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    fetch('/api/sizes', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((d) => setData(Object.fromEntries(SIZE_PRODUCTS.map((p) => [p.id, Array.isArray(d[p.id]) ? d[p.id] : []]))));
  }, []);

  useEffect(() => {
    const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  function update(fn) {
    setData((d) => {
      const next = { ...d, [current]: d[current].map((r) => ({ ...r })) };
      fn(next[current]);
      return next;
    });
    setDirty(true);
    setMsg(null);
  }

  async function save() {
    setSaving(true);
    try {
      const j = await api('/api/sizes', { method: 'POST', body: { data } });
      setData(Object.fromEntries(SIZE_PRODUCTS.map((p) => [p.id, j.data[p.id] || []])));
      setDirty(false);
      setMsg({ kind: 'ok', text: '✓ บันทึกแล้ว' + (j.commit ? ' (' + j.commit + ')' : '') + ' เว็บจะอัปเดตภายในประมาณ 1–2 นาที' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  const product = SIZE_PRODUCTS.find((p) => p.id === current);
  const list = data?.[current] || [];

  return (
    <>
      <PageHead title="ขนาดสินค้าบนเว็บ" sub="ตาราง “ขนาดที่มีให้เลือก” ในหน้าสินค้า กดบันทึกแล้วเว็บจะอัปเดตภายใน 1–2 นาที" />
      <div className="tabs" role="tablist">
        {SIZE_PRODUCTS.map((p) => (
          <button key={p.id} type="button" role="tab" className="tab" aria-selected={p.id === current} onClick={() => setCurrent(p.id)}>
            {p.label}<span className="n">({data?.[p.id]?.length ?? 0})</span>
          </button>
        ))}
      </div>
      <div className="card">
        {!data ? (
          <div className="empty">กำลังโหลด…</div>
        ) : (
          <>
            <table className="rows">
              <thead>
                <tr><th>รุ่น / ชื่อ</th><th className="num">กว้าง</th><th className="num">ยาว</th><th className="num">สูง</th><th className="unit">หน่วย</th><th>รูปแบบ</th><th>หมายเหตุ</th><th className="act" /></tr>
              </thead>
              <tbody>
                {list.map((row, i) => {
                  const field = (key, label, cls, extra = {}) => (
                    <td data-l={label} className={cls}>
                      <input aria-label={label} value={row[key] || ''} onChange={(e) => update((l) => { l[i][key] = e.target.value; })} {...extra} />
                    </td>
                  );
                  return (
                    <tr key={i}>
                      {field('name', 'รุ่น / ชื่อ', 'wide')}
                      {field('w', 'กว้าง', 'num', { inputMode: 'decimal' })}
                      {field('l', 'ยาว', 'num', { inputMode: 'decimal' })}
                      {field('h', 'สูง', 'num', { inputMode: 'decimal' })}
                      <td data-l="หน่วย" className="unit">
                        <select aria-label="หน่วย" value={row.unit || product.unit} onChange={(e) => update((l) => { l[i].unit = e.target.value; })}>
                          {UNITS.map((u) => <option key={u}>{u}</option>)}
                        </select>
                      </td>
                      {field('type', 'รูปแบบ', 'wide', { placeholder: 'เช่น 4 ทาง', list: 'typeList' })}
                      {field('note', 'หมายเหตุ', 'wide')}
                      <td className="act">
                        <button type="button" className="ib" title="เลื่อนขึ้น" aria-label="เลื่อนขึ้น" disabled={i === 0} onClick={() => update((l) => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; })}>↑</button>
                        <button type="button" className="ib" title="เลื่อนลง" aria-label="เลื่อนลง" disabled={i === list.length - 1} onClick={() => update((l) => { [l[i + 1], l[i]] = [l[i], l[i + 1]]; })}>↓</button>
                        <button type="button" className="ib del" title="ลบ" aria-label="ลบ" onClick={() => update((l) => { l.splice(i, 1); })}>✕</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!list.length && <div className="empty">ยังไม่มีขนาดสำหรับสินค้านี้ — กด “+ เพิ่มขนาด” เพื่อเริ่ม</div>}
          </>
        )}
        <div className="bar">
          <button className="btn outline" type="button" disabled={!data} onClick={() => update((l) => { l.push({ name: '', w: '', l: '', h: '', unit: product.unit, type: '', note: '' }); })}>+ เพิ่มขนาด</button>
          <span className="spacer" />
          {dirty && <span className="dirty">มีการแก้ไขที่ยังไม่บันทึก</span>}
          <button className="btn" type="button" disabled={saving || !data} onClick={save}>{saving ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </div>
        <Msg msg={msg} />
      </div>
      <datalist id="typeList">{['2 ทาง', '4 ทาง', 'ไม้ยางพารา', 'ไม้สน'].map((v) => <option key={v} value={v} />)}</datalist>
    </>
  );
}
