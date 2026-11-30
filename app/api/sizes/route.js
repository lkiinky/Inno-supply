// อ่าน/บันทึกข้อมูลขนาดสินค้า (data/sizes.json) ผ่าน GitHub API
// Environment Variables ใน Vercel:
//   ADMIN_PASSWORD  รหัสผ่านเข้าหน้า /admin
//   GITHUB_TOKEN    Fine-grained token (Contents: Read and write เฉพาะ repo นี้)
//   GITHUB_REPO     (ไม่บังคับ) ค่าเริ่มต้น lkiinky/Inno-supply
//   GITHUB_BRANCH   (ไม่บังคับ) ค่าเริ่มต้น main
import crypto from 'node:crypto';
import { SIZE_PRODUCTS, SIZE_FIELDS } from '@/lib/sizes';

export const dynamic = 'force-dynamic';

const FILE_PATH = 'data/sizes.json';
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function cfg() {
  return {
    token: process.env.GITHUB_TOKEN,
    repo: process.env.GITHUB_REPO || 'lkiinky/Inno-supply',
    branch: process.env.GITHUB_BRANCH || 'main',
    password: process.env.ADMIN_PASSWORD,
  };
}

function passwordOk(given, expected) {
  if (!given || !expected) return false;
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

function gh(c, init) {
  const url = `${process.env.GITHUB_API_URL || 'https://api.github.com'}/repos/${c.repo}/contents/${FILE_PATH}` +
    (init ? '' : `?ref=${encodeURIComponent(c.branch)}`);
  return fetch(url, {
    ...(init || {}),
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${c.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'inno-supply-admin',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

async function readFile(c) {
  const r = await gh(c);
  if (r.status === 404) return { data: {}, sha: undefined };
  if (!r.ok) throw new Error('อ่านข้อมูลจาก GitHub ไม่สำเร็จ (' + r.status + ')');
  const j = await r.json();
  return { data: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
}

function clean(input) {
  const out = {};
  for (const { id } of SIZE_PRODUCTS) {
    const list = Array.isArray(input?.[id]) ? input[id] : [];
    if (list.length > 200) throw new Error('รายการเยอะเกินไป');
    out[id] = list
      .map((row) => Object.fromEntries(SIZE_FIELDS.map((f) => [f, String(row?.[f] ?? '').trim().slice(0, 200)])))
      .filter((o) => o.w || o.l || o.h || o.name);
  }
  return out;
}

function notConfigured(c) {
  return !c.token || !c.password
    ? json({ error: 'ยังไม่ได้ตั้งค่า GITHUB_TOKEN / ADMIN_PASSWORD ใน Vercel' }, 500)
    : null;
}

export async function GET() {
  const c = cfg();
  const bad = notConfigured(c);
  if (bad) return bad;
  try {
    return json((await readFile(c)).data);
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
}

export async function POST(req) {
  const c = cfg();
  const bad = notConfigured(c);
  if (bad) return bad;
  const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!passwordOk(auth, c.password)) return json({ error: 'รหัสผ่านไม่ถูกต้อง' }, 401);

  try {
    const body = await req.json().catch(() => ({}));
    if (body.check) return json({ ok: true });

    const data = clean(body.data);
    const { sha } = await readFile(c);
    const content = Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8').toString('base64');
    const r = await gh(c, {
      method: 'PUT',
      body: JSON.stringify({ message: 'อัปเดตขนาดสินค้าจากหน้า admin', content, sha, branch: c.branch }),
    });
    if (!r.ok) {
      const t = (await r.text()).slice(0, 200);
      throw new Error('บันทึกลง GitHub ไม่สำเร็จ (' + r.status + ') ' + t);
    }
    const j = await r.json();
    return json({ ok: true, data, commit: j.commit?.sha?.slice(0, 7) });
  } catch (e) {
    return json({ error: String(e.message || e) }, 500);
  }
}
