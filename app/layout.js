import { IBM_Plex_Sans_Thai } from 'next/font/google';
import './globals.css';

const plex = IBM_Plex_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-thai',
});

export const metadata = {
  metadataBase: new URL('https://inno-supply.vercel.app'),
  title: { default: 'INNO SUPPLY | พาเลทไม้และบรรจุภัณฑ์ไม้', template: '%s | INNO SUPPLY' },
  description:
    'บริษัท อินโนซัพพลาย จำกัด ผลิตและจำหน่ายพาเลทไม้ ลังไม้ ขาไม้พาเลท และบรรจุภัณฑ์ไม้ รับผลิตตามแบบและขนาดที่ต้องการ',
  icons: { icon: '/favicon.png', apple: '/favicon.png' },
};

export const viewport = { themeColor: '#173f2c' };

export default function RootLayout({ children }) {
  return (
    <html lang="th" className={plex.variable}>
      <body>{children}</body>
    </html>
  );
}
