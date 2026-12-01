import Header from '@/components/Header';
import Footer from '@/components/Footer';
import JsonLd, { businessLd } from '@/components/JsonLd';

export default function SiteLayout({ children }) {
  return (
    <>
      <JsonLd data={businessLd} />
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}
