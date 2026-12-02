// ข้อมูลโครงสร้าง (schema.org) ให้ Google เข้าใจว่าเป็นธุรกิจอะไร อยู่ที่ไหน ติดต่อยังไง
import { SITE, SITE_URL } from '@/lib/site';

export default function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      // escape "<" กันข้อความปิด </script> ก่อนเวลา
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

// บริษัท / โรงงาน (แสดงทุกหน้าเว็บ)
export const businessLd = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': SITE_URL + '/#business',
  name: SITE.legalTh,
  alternateName: [SITE.name, SITE.legal],
  url: SITE_URL,
  sameAs: [SITE.facebook],
  logo: SITE_URL + '/logo.png',
  image: [SITE_URL + '/img-factory.jpg', SITE_URL + '/img-pallet.jpg'],
  description: 'ผู้ผลิตและจำหน่ายพาเลทไม้ 2 ทาง / 4 ทาง ลังไม้ ขาไม้พาเลท และแพ็คกิ้งไม้ รับผลิตตามแบบและขนาด อบ ISPM-15 สำหรับงานส่งออก',
  telephone: '+66' + SITE.phone.replace(/\D/g, '').replace(/^0/, ''),
  email: SITE.email,
  taxID: SITE.taxId,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '79/1 หมู่ 10 ตำบลหลักสาม',
    addressLocality: 'อำเภอบ้านแพ้ว',
    addressRegion: 'สมุทรสาคร',
    postalCode: '74120',
    addressCountry: 'TH',
  },
  hasMap: SITE.mapUrl,
  areaServed: { '@type': 'Country', name: 'Thailand' },
};

// เส้นทางหน้า (breadcrumb) สำหรับหน้าสินค้า
export const breadcrumbLd = (p) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'หน้าแรก', item: SITE_URL },
    { '@type': 'ListItem', position: 2, name: 'สินค้า', item: SITE_URL + '/#products' },
    { '@type': 'ListItem', position: 3, name: p.name, item: `${SITE_URL}/${p.slug}` },
  ],
});
