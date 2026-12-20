import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PRODUCTS, getProduct } from '@/lib/products';
import { SITE, quoteHref } from '@/lib/site';
import SizeTable from '@/components/SizeTable';
import MobileBar from '@/components/MobileBar';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';

export const dynamicParams = false;

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }) {
  const p = getProduct((await params).slug);
  if (!p) return {};
  const title = p.seoTitle || p.name;
  return {
    title,
    description: p.lead,
    alternates: { canonical: '/' + p.slug },
    openGraph: { type: 'website', locale: 'th_TH', siteName: 'INNO SUPPLY', url: '/' + p.slug, title, description: p.lead, images: [{ url: p.image, alt: p.alt }] },
  };
}

export default async function ProductPage({ params }) {
  const p = getProduct((await params).slug);
  if (!p) notFound();
  const quote = quoteHref(p.quoteLabel);
  const others = PRODUCTS.filter((o) => o.slug !== p.slug);

  return (
    <>
      <JsonLd data={breadcrumbLd(p)} />
      <div className="wrap crumbs">
        <Link href="/">หน้าแรก</Link><span>›</span><Link href="/#products">สินค้า</Link><span>›</span>{p.name}
      </div>

      <section className="p-hero">
        <div className="wrap p-hero-grid">
          <div className="p-hero-img"><Image src={p.image} width={800} height={533} sizes="(max-width: 900px) 100vw, 580px" priority alt={p.alt} /></div>
          <div className="p-hero-text">
            <span className="eyebrow">OUR PRODUCTS</span>
            <h1>{p.name}</h1>
            <p className="lead">{p.lead}</p>
            <div className="p-actions" data-hide-mbar>
              <Link className="btn" href={quote}>ขอใบเสนอราคา</Link>
              <a className="btn outline" href={SITE.phoneHref}>☎ โทรสอบถาม</a>
            </div>
            <div className="p-facts">{p.facts.map((f) => <span key={f}>{f}</span>)}</div>
          </div>
        </div>
      </section>

      <section className="p-section">
        <div className="wrap">
          <span className="eyebrow">{p.sizes.eyebrow}</span>
          <h2>{p.sizes.title}</h2>
          <p className="sub">{p.sizes.sub}</p>
          {p.sizes.range && (
            <div className="size-range">
              {p.sizes.range.map(([label, value, big]) => (
                <div key={label}><small>{label}</small>{big ? <div className="big">{value}</div> : <b>{value}</b>}</div>
              ))}
            </div>
          )}
          {p.sample && (
            <div className="spec-card">
              {p.sample.title && <h3>{p.sample.title}</h3>}
              {p.sample.meta && <p className="meta">{p.sample.meta}</p>}
              <table className="spec-table">
                <thead><tr>{p.sample.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{p.sample.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
              </table>
              {p.sample.loads && (
                <div className="load-grid">
                  {p.sample.loads.map(([v, l]) => <div className="load" key={l}><b>{v}</b><span>{l}</span></div>)}
                </div>
              )}
              {p.sample.note && <p className="notice load-note">* {p.sample.note}</p>}
            </div>
          )}
          <SizeTable product={p.slug} />
        </div>
      </section>

      <section className="p-section">
        <div className="wrap">
          <span className="eyebrow">REQUEST A QUOTE</span>
          <h2>ข้อมูลที่ใช้ประเมินราคา</h2>
          <p className="sub">เตรียมข้อมูลเหล่านี้ไว้ จะช่วยให้ทีมงานประเมินราคาได้เร็วและแม่นยำขึ้น</p>
          <div className="ask-list">
            {p.ask.map(([b, s], i) => (
              <div className="ask" key={b}><i>{i + 1}</i><div><b>{b}</b><span>{s}</span></div></div>
            ))}
          </div>
          <div className="p-cta" style={{ marginTop: 22 }} data-hide-mbar>
            <div><h3>พร้อมขอใบเสนอราคา?</h3><p>กรอกข้อมูลในฟอร์ม หรือโทรคุยกับทีมงานได้ทันที</p></div>
            <div className="btns">
              <Link className="btn light" href={quote}>กรอกฟอร์มขอราคา</Link>
              <a className="btn ghost" href={SITE.phoneHref}>{SITE.phone}</a>
            </div>
          </div>
        </div>
      </section>

      <section className="p-section">
        <div className="wrap">
          <span className="eyebrow">MORE PRODUCTS</span>
          <h2>สินค้าอื่น ๆ</h2>
          <div className="other-grid" style={{ marginTop: 18 }}>
            {others.map((o) => (
              <Link className="other" key={o.slug} href={'/' + o.slug}>
                <Image width={400} height={260} sizes="(max-width: 1200px) 33vw, 380px" src={o.image} alt={o.alt} loading="lazy" /><b>{o.name}</b>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <MobileBar quoteHref={quote} />
    </>
  );
}
