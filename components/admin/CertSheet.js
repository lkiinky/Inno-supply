// Certificate of Heat Treatment (ISPM 15) — A4 ตามแบบฟอร์มเดิมของบริษัท
import { CERT, SITE } from '@/lib/site';

// วันที่แบบสากล 27/11/2026
export const enDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

// ตรา IPPC (รวงข้าว + IPPC | TH-0694 HT)
function IppcStamp() {
  return (
    <div className="cert-stamp" aria-label={`IPPC ${CERT.mark} ${CERT.treatment}`}>
      <div className="cert-stamp-l">
        <svg viewBox="0 0 40 90" width="34" height="78" aria-hidden="true">
          <path d="M20 88V6" />
          {[14, 26, 38, 50, 62].map((y) => (
            <g key={y}>
              <path d={`M20 ${y + 10} L8 ${y}`} />
              <path d={`M20 ${y + 10} L32 ${y}`} />
            </g>
          ))}
        </svg>
        <span className="cert-ippc">I<br />P<br />P<br />C</span>
      </div>
      <div className="cert-stamp-r">
        <b>{CERT.mark}</b>
        <b>{CERT.treatment}</b>
      </div>
    </div>
  );
}

export default function CertSheet({ c }) {
  const addr = String(c.shipper_address || '').split('\n').filter(Boolean);
  const lines = String(c.description || '').split('\n').filter(Boolean);
  return (
    <article className={'doc cert' + (c.status === 'void' ? ' is-void' : '')}>
      <header className="cert-head">
        <img src="/logo.png" alt="INNO SUPPLY" />
        <div>
          <b className="cert-th">{SITE.legalTh}</b>
          <b className="cert-en">{CERT.nameEn}</b>
          <div>{CERT.addressTh}</div>
          <div>{CERT.addressEn}</div>
          <div>Tel: {CERT.tel} &nbsp; Fax: {CERT.fax}</div>
        </div>
      </header>

      <h1 className="cert-title">Certificate of &nbsp;Heat Treatment</h1>
      <div className="cert-no">
        <b>{c.cert_no}</b>
        <b>Dated: {enDate(c.cert_date)}</b>
      </div>

      <p className="cert-body cert-indent">
        This is to certify that the wooden pallets described below have treated by Heat Treatment to a minimum
        internal wood core temperature of 56 C for 30 minutes in a Controlled environment industrial drying chamber.
        The process in met the standard Set by <b>ISPM 15</b> (International Standards for Phytosanitary Measures No.
        5:Guidelines for Regulating Wood Packaging Material in International Trade)
      </p>
      <p className="cert-body cert-indent">
        <b>Inno supply Co.,Ltd</b>. is and official ISPM 15 certified No. {CERT.ispmNo} authorized by The Department of
        Agriculture, Ministry of Agriculture, Thailand
      </p>

      <dl className="cert-fields">
        <dt>Name and address of Shipper</dt>
        <dd>: {c.shipper_name}{addr.map((l, i) => <div key={i}>{l}</div>)}</dd>
        <dt>Number and Description of</dt>
        <dd className="cert-desc">{lines.map((l, i) => <div key={i}>{i === 0 ? ': ' : '  '}{l}</div>)}</dd>
        <dt>IPPC Standard Process</dt>
        <dd>: {enDate(c.process_date)}</dd>
      </dl>

      <div className="cert-foot">
        <div className="cert-sign">
          {c.signature ? <img className="cert-sig" src={c.signature} alt="" /> : <div className="cert-sig-space" />}
          <div className="cert-sign-line">.......................................</div>
          <b>({c.signer_name || ' '.repeat(30)})</b>
          <b>Inno Supply Co.,Ltd.</b>
        </div>
        <IppcStamp />
      </div>
    </article>
  );
}
