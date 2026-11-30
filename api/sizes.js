// Vercel Serverless Function: อ่าน/บันทึกข้อมูลขนาดสินค้า (data/sizes.json) ผ่าน GitHub API
// ต้องตั้ง Environment Variables ใน Vercel:
//   ADMIN_PASSWORD  รหัสผ่านเข้าหน้า /admin
//   GITHUB_TOKEN    Fine-grained token ที่มีสิทธิ์ Contents: Read and write เฉพาะ repo นี้
//   GITHUB_REPO     (ไม่บังคับ) ค่าเริ่มต้น lkiinky/Inno-supply
//   GITHUB_BRANCH   (ไม่บังคับ) ค่าเริ่มต้น main
const crypto = require('crypto');

const PRODUCTS = ['pallet', 'crate', 'packing', 'parts'];
const FIELDS = ['name', 'w', 'l', 'h', 'unit', 'type', 'note'];
const FILE_PATH = 'data/sizes.json';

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

function gh(c, path, init) {
  return fetch('https://api.github.com/repos/' + c.repo + '/contents/' + path + (init ? '' : '?ref=' + encodeURIComponent(c.branch)), {
    ...(init || {}),
    headers: {
      Authorization: 'Bearer ' + c.token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'inno-supply-admin',
      ...(init && init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

async function readFile(c) {
  const r = await gh(c, FILE_PATH);
  if (r.status === 404) return { data: {}, sha: undefined };
  if (!r.ok) throw new Error('GitHub read failed: ' + r.status);
  const j = await r.json();
  return { data: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
}

function clean(input) {
  const out = {};
  for (const p of PRODUCTS) {
    const list = Array.isArray(input && input[p]) ? input[p] : [];
    if (list.length > 200) throw new Error('รายการเยอะเกินไป');
    out[p] = list.map((row) => {
      const o = {};
      for (const f of FIELDS) o[f] = String((row && row[f]) == null ? '' : row[f]).trim().slice(0, 200);
      return o;
    }).filter((o) => o.w || o.l || o.h || o.name);
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const c = cfg();
  if (!c.token || !c.password) {
    return res.status(500).json({ error: 'ยังไม่ได้ตั้งค่า GITHUB_TOKEN / ADMIN_PASSWORD ใน Vercel' });
  }

  try {
    if (req.method === 'GET') {
      const { data } = await readFile(c);
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!passwordOk(auth, c.password)) return res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });

      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      if (body.check) return res.status(200).json({ ok: true });

      const data = clean(body.data);
      const { sha } = await readFile(c);
      const content = Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8').toString('base64');
      const r = await gh(c, FILE_PATH, {
        method: 'PUT',
        body: JSON.stringify({ message: 'อัปเดตขนาดสินค้าจากหน้า admin', content, sha, branch: c.branch }),
      });
      if (!r.ok) throw new Error('GitHub write failed: ' + r.status + ' ' + (await r.text()).slice(0, 200));
      return res.status(200).json({ ok: true, data });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
