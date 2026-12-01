import { PRODUCTS } from '@/lib/products';
import { SITE_URL } from '@/lib/site';

// /sitemap.xml — รายการหน้าเว็บทั้งหมดให้ Google (หน้าแรก + หน้าสินค้าแต่ละหมวด)
export default function sitemap() {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: 'monthly', priority: 1 },
    ...PRODUCTS.map((p) => ({
      url: `${SITE_URL}/${p.slug}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
      images: [SITE_URL + p.image],
    })),
  ];
}
