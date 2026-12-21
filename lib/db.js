// ฐานข้อมูล Postgres (Neon บน Vercel) สำหรับ stock / การขาย / ใบกำกับภาษี
// ใช้ DATABASE_URL (Vercel ตั้งให้อัตโนมัติเมื่อเชื่อม Neon)
// ทดสอบบนเครื่อง: ตั้ง PGLITE_DIR=./.pglite แทน (ไม่ต้องมี Postgres จริง)
import pg from 'pg';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS items (
  id SERIAL PRIMARY KEY,
  sku TEXT,
  name TEXT NOT NULL,
  category TEXT,
  spec TEXT,
  unit TEXT NOT NULL DEFAULT 'ชิ้น',
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  qty INTEGER NOT NULL DEFAULT 0,
  min_qty INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  tax_id TEXT,
  branch TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sales (
  id SERIAL PRIMARY KEY,
  doc_no TEXT UNIQUE NOT NULL,
  doc_date DATE NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  cust_name TEXT NOT NULL,
  cust_tax_id TEXT,
  cust_branch TEXT,
  cust_address TEXT,
  salesperson TEXT,
  vat_rate NUMERIC(5,2) NOT NULL DEFAULT 7,
  subtotal NUMERIC(12,2) NOT NULL,
  vat NUMERIC(12,2) NOT NULL,
  total NUMERIC(12,2) NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sale_items (
  id SERIAL PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  item_id INTEGER REFERENCES items(id),
  name TEXT NOT NULL,
  qty INTEGER NOT NULL,
  unit TEXT,
  unit_price NUMERIC(12,2) NOT NULL,
  amount NUMERIC(12,2) NOT NULL
);
CREATE TABLE IF NOT EXISTS stock_moves (
  id SERIAL PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES items(id),
  change INTEGER NOT NULL,
  reason TEXT NOT NULL,
  sale_id INTEGER REFERENCES sales(id),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- เลขที่เอกสารแยกตามประเภท+ปี+เดือน เช่น key 'IV6911'
CREATE TABLE IF NOT EXISTS doc_seq (
  key TEXT PRIMARY KEY,
  last INTEGER NOT NULL
);
DROP TABLE IF EXISTS doc_counters;
-- เอกสารแบบฟอร์มบริษัท: ใบเสนอราคา / ใบกำกับภาษี
ALTER TABLE sales ADD COLUMN IF NOT EXISTS doc_type TEXT NOT NULL DEFAULT 'invoice';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS attention TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS price_valid TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS payment_term TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS delivery TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS discount NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS ref_id INTEGER REFERENCES sales(id);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS reference TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS sales_phone TEXT;
-- ปกติผลิตตามสั่ง (make to order): นับ/ตัดสต็อกเฉพาะสินค้าที่เปิด track_stock
ALTER TABLE items ADD COLUMN IF NOT EXISTS track_stock BOOLEAN NOT NULL DEFAULT FALSE;
-- ใบเสนอราคาแบบ "ราคาต่อหน่วย" (เสนอทีละตัว ไม่แสดงยอดรวม)
ALTER TABLE sales ADD COLUMN IF NOT EXISTS unit_only BOOLEAN NOT NULL DEFAULT FALSE;
-- ลูกค้าแต่ละรายมีเครดิต/ผู้ติดต่อประจำ เติมให้อัตโนมัติตอนออกเอกสาร
ALTER TABLE customers ADD COLUMN IF NOT EXISTS payment_term TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS contact TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS salesperson TEXT;
-- ราคาไม้ขึ้นลงตามตลาด: เก็บวันที่ปรับราคาล่าสุด
ALTER TABLE items ADD COLUMN IF NOT EXISTS price_updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- ชื่อ/คำอังกฤษของชนิดสินค้า สำหรับใบ Cer (เอกสารส่งออก ISPM-15) · ว่าง = ระบบแปลงอัตโนมัติ
ALTER TABLE items ADD COLUMN IF NOT EXISTS name_en TEXT;
-- เติมคำอังกฤษให้ชนิดมาตรฐานที่มั่นใจ (เฉพาะช่องที่ยังว่าง จึงไม่ทับที่ผู้ใช้แก้) · คำเฉพาะ (ไม้ขา/บล็อก) เว้นให้กรอกเอง
UPDATE items SET name_en='WOODEN PALLET'  WHERE name_en IS NULL AND (name ILIKE '%พาเลท%' OR name ILIKE '%pallet%');
UPDATE items SET name_en='WOODEN CRATE'   WHERE name_en IS NULL AND (name ILIKE '%ลัง%'    OR name ILIKE '%crate%');
UPDATE items SET name_en='WOODEN PACKING' WHERE name_en IS NULL AND (name ILIKE '%แพ็ค%'  OR name ILIKE '%แพค%' OR name ILIKE '%packing%');
CREATE TABLE IF NOT EXISTS salespeople (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS discount_pct NUMERIC(5,2) NOT NULL DEFAULT 0;
-- คำขอใบเสนอราคาจากฟอร์มบนเว็บ
CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  product TEXT,
  detail TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  note TEXT,
  sale_id INTEGER REFERENCES sales(id),
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leads_status_idx ON leads(status, created_at);
-- ผู้ใช้หลังบ้าน (ล็อกอินด้วยอีเมล) + session + บันทึกการใช้งาน
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  user_name TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id INTEGER,
  summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log(created_at DESC);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS created_by INTEGER;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS created_by_name TEXT;
-- กันเดารหัสผ่าน: ผิดครบ 5 ครั้ง ล็อก 15 นาที (ต่อเครื่อง)
CREATE TABLE IF NOT EXISTS auth_fail (
  ip TEXT PRIMARY KEY,
  fails INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- ใบเสร็จรับเงิน: รับชำระตามใบกำกับ/ใบส่งของ (ใบเดียวหรือหลายใบ ชำระบางส่วนได้)
CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  doc_no TEXT UNIQUE NOT NULL,
  doc_date DATE NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  cust_name TEXT NOT NULL,
  cust_tax_id TEXT,
  cust_branch TEXT,
  cust_address TEXT,
  method TEXT NOT NULL DEFAULT 'transfer',
  bank TEXT,
  cheque_no TEXT,
  cheque_date DATE,
  amount NUMERIC(12,2) NOT NULL,
  wht_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  wht NUMERIC(12,2) NOT NULL DEFAULT 0,
  received NUMERIC(12,2) NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  void_reason TEXT,
  created_by INTEGER,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS receipt_items (
  id SERIAL PRIMARY KEY,
  receipt_id INTEGER NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  amount NUMERIC(12,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS receipt_items_sale_idx ON receipt_items(sale_id);
CREATE INDEX IF NOT EXISTS receipts_date_idx ON receipts(doc_date);
-- ใบรับรองการอบ ISPM 15 (Certificate of Heat Treatment) ออกคู่กับใบกำกับ — เลขที่ 2026/10031
CREATE TABLE IF NOT EXISTS certificates (
  id SERIAL PRIMARY KEY,
  cert_no TEXT UNIQUE NOT NULL,
  cert_date DATE NOT NULL,
  process_date DATE,
  sale_id INTEGER REFERENCES sales(id),
  customer_id INTEGER REFERENCES customers(id),
  shipper_name TEXT NOT NULL,
  shipper_address TEXT,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  void_reason TEXT,
  created_by INTEGER,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS certificates_date_idx ON certificates(cert_date);
CREATE INDEX IF NOT EXISTS certificates_sale_idx ON certificates(sale_id);
-- ค่าตั้งของบริษัท (เช่น ลายเซ็น/ชื่อผู้ลงนามใบ Cer) — เก็บในฐานข้อมูล ไม่อยู่ในโค้ดบน GitHub
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- ลายเซ็น/ชื่อผู้ลงนาม ณ ตอนออกใบ Cer (เปลี่ยนลายเซ็นทีหลัง ใบเก่าไม่เปลี่ยน)
ALTER TABLE certificates ADD COLUMN IF NOT EXISTS signer_name TEXT;
ALTER TABLE certificates ADD COLUMN IF NOT EXISTS signature TEXT;
-- ชื่อ/ที่อยู่ลูกค้าภาษาอังกฤษ (ใช้กับใบ Cer) — พิมพ์ครั้งแรกแล้วระบบจำไว้
ALTER TABLE customers ADD COLUMN IF NOT EXISTS name_en TEXT;
-- รหัสลูกค้า (พิมพ์บนใบส่งสินค้า/ใบกำกับภาษี เช่น T004)
ALTER TABLE customers ADD COLUMN IF NOT EXISTS code TEXT;
CREATE TABLE IF NOT EXISTS billings (
 id SERIAL PRIMARY KEY, doc_no TEXT UNIQUE NOT NULL, doc_date DATE NOT NULL,
 snapshot JSONB NOT NULL, created_by_name TEXT
);
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS billing_no TEXT REFERENCES billings(doc_no);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS address_en TEXT;
-- ยอดที่ลูกค้าสั่งตาม PO (ต่อรายการในใบเสนอราคา) ไว้ไล่นับยอดคงเหลือข้ามงวดส่ง · NULL = ไม่ได้ตั้ง
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS order_qty NUMERIC(12,2);
-- เลขที่ใบสั่งซื้อ (PO) ของลูกค้า ผูกกับใบเสนอราคา — โชว์บนใบส่งสินค้าแต่ละงวด
ALTER TABLE sales ADD COLUMN IF NOT EXISTS po_no TEXT;
-- จำนวนในเอกสารมีทศนิยมได้ (เปลี่ยนจาก INTEGER ครั้งเดียว)
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns WHERE table_name='sale_items' AND column_name='qty') = 'integer' THEN
    ALTER TABLE sale_items ALTER COLUMN qty TYPE NUMERIC(12,2);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS sale_items_sale_idx ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS sales_ref_idx ON sales(ref_id, id DESC) WHERE ref_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS sales_date_idx ON sales(doc_date);
CREATE INDEX IF NOT EXISTS moves_item_idx ON stock_moves(item_id);
`;

let enginePromise;

async function createEngine() {
  if (process.env.PGLITE_DIR) {
    const { PGlite } = await import(/* webpackIgnore: true */ '@electric-sql/pglite');
    const db = new PGlite(process.env.PGLITE_DIR, { parsers: { 1082: (v) => v } });
    await db.exec(SCHEMA);
    return {
      query: async (text, params) => (await db.query(text, params)).rows,
      tx: (fn) => db.transaction((t) => fn(async (text, params) => (await t.query(text, params)).rows)),
    };
  }
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('ยังไม่ได้เชื่อมฐานข้อมูล (DATABASE_URL) ใน Vercel');
  const pool = new pg.Pool({ connectionString: url, max: 3, ssl: url.includes('localhost') ? false : { rejectUnauthorized: false } });
  pg.types.setTypeParser(1082, (v) => v); // DATE เป็นข้อความ YYYY-MM-DD
  await pool.query(SCHEMA);
  return {
    query: async (text, params) => (await pool.query(text, params)).rows,
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const res = await fn(async (text, params) => (await client.query(text, params)).rows);
        await client.query('COMMIT');
        return res;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

function engine() {
  if (!enginePromise) enginePromise = createEngine().catch((e) => { enginePromise = null; throw e; });
  return enginePromise;
}

export async function query(text, params) {
  return (await engine()).query(text, params);
}

export async function tx(fn) {
  return (await engine()).tx(fn);
}
