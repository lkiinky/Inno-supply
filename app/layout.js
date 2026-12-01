import { IBM_Plex_Sans_Thai } from 'next/font/google';
import './globals.css';
import { SITE_URL } from '@/lib/site';

const plex = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-thai',
});

const DESCRIPTION =
  'โรงงานผลิตพาเลทไม้ 2 ทาง / 4 ทาง ลังไม้ ขาไม้พาเลท และแพ็คกิ้งไม้ รับผลิตตามแบบและขนาด อบ ISPM-15 สำหรับงานส่งออก จัดส่งทั่วประเทศ — บริษัท อินโนซัพพลาย จำกัด สมุทรสาคร';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'INNO SUPPLY | โรงงานพาเลทไม้ ลังไม้ บรรจุภัณฑ์ไม้ สมุทรสาคร', template: '%s | INNO SUPPLY' },
  description: DESCRIPTION,
  applicationName: 'INNO SUPPLY',
  alternates: { canonical: '/' },
  // หน้าตาเวลาแชร์ลิงก์ใน LINE / Facebook
  openGraph: {
    type: 'website',
    locale: 'th_TH',
    siteName: 'INNO SUPPLY',
    url: '/',
    title: 'INNO SUPPLY | โรงงานพาเลทไม้ ลังไม้ บรรจุภัณฑ์ไม้',
    description: DESCRIPTION,
    images: [{ url: '/img-factory.jpg', alt: 'พาเลทไม้ในโรงงานผลิต INNO SUPPLY' }],
  },
  twitter: { card: 'summary_large_image' },
  icons: { icon: '/favicon.png', apple: '/favicon.png' },
  formatDetection: { telephone: false },
};

export const viewport = { themeColor: '#173f2c' };

export default function RootLayout({ children }) {
  return (
    <html lang="th" className={plex.variable}>
      <body>{children}</body>
    </html>
  );
}
