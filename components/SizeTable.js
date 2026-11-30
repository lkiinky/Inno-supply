import { getSizes } from '@/lib/sizes';

// ตารางขนาดจาก data/sizes.json (แก้ที่หน้า /admin)
export default function SizeTable({ product }) {
  const list = getSizes(product);
  if (!list.length) return null;
  const hasName = list.some((s) => s.name);
  const hasType = list.some((s) => s.type);
  const hasNote = list.some((s) => s.note);
  return (
    <div className="spec-card size-list">
      <h3>ขนาดที่มีให้เลือก</h3>
      <div className="size-table-wrap">
        <table className="spec-table">
          <thead>
            <tr>
              {hasName && <th>รุ่น / ชื่อ</th>}
              <th>ขนาด (ก × ย × ส)</th>
              {hasType && <th>รูปแบบ</th>}
              {hasNote && <th>หมายเหตุ</th>}
            </tr>
          </thead>
          <tbody>
            {list.map((s, i) => {
              const dims = [s.w, s.l, s.h].filter((v) => v !== '' && v != null).join(' × ');
              return (
                <tr key={i}>
                  {hasName && <td>{s.name}</td>}
                  <td>{dims}{dims && s.unit ? ' ' + s.unit : ''}</td>
                  {hasType && <td>{s.type}</td>}
                  {hasNote && <td>{s.note}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
