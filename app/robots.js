import { SITE_URL } from '@/lib/site';

// /robots.txt — ให้ Google เก็บหน้าเว็บ แต่ไม่เข้าหลังบ้านและ API
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
