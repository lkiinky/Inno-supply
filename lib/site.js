// ที่อยู่เว็บหลัก (ใช้กับ SEO: sitemap, ลิงก์ canonical, แชร์ลง LINE/Facebook) — ถ้ามีโดเมนของตัวเองให้แก้ที่นี่ที่เดียว
export const SITE_URL = 'https://inno-supply.vercel.app';

export const SITE = {
  name: 'INNO SUPPLY',
  legal: 'INNO SUPPLY CO., LTD.',
  legalTh: 'บริษัท อินโนซัพพลาย จำกัด',
  branch: 'สำนักงานใหญ่',
  phone: '062-359-3594',
  phoneHref: 'tel:0623593594', // เบอร์ส่วนกลาง (เบอร์ฝ่ายขายแต่ละคนตั้งที่หลังบ้าน > พนักงานขาย)
  addressShort: '79/1 หมู่10 ต.หลักสาม อ.บ้านแพ้ว จ.สมุทรสาคร 74120',
  email: 'innosupply2010@gmail.com',
  address: ['79/1 หมู่ 10 ตำบลหลักสาม อำเภอบ้านแพ้ว', 'จังหวัดสมุทรสาคร 74120'],
  mapUrl:
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent('79/1 หมู่ 10 ตำบลหลักสาม อำเภอบ้านแพ้ว สมุทรสาคร 74120'),
  taxId: '0745553001033',
};

// ข้อมูลบนใบ Certificate of Heat Treatment (ISPM 15) — ตามแบบฟอร์มเดิมของบริษัท
export const CERT = {
  nameEn: 'INNO SUPPLY CO.,LTD',
  addressTh: '79/1 หมู่ 10 ตำบลหลักสาม อำเภอบ้านแพ้ว จังหวัดสมุทรสาคร 74120',
  addressEn: '79/1 Moo 10 Banphaeo Laksam, Samutsakhon 74120 Thailand',
  tel: '(034) 491-282',
  fax: '(034) 491-282',
  ispmNo: '0694',       // เลขทะเบียน ISPM 15 จากกรมวิชาการเกษตร
  mark: 'TH-0694',      // ตรา IPPC
  treatment: 'HT',
  signer: 'Nathathip Chongprasith',
  processDaysBefore: 2,   // วันอบ (IPPC Standard Process) ตั้งต้น = ก่อนวันที่ใบ Cer 2 วัน
};

export const quoteHref = (productLabel) =>
  '/?product=' + encodeURIComponent(productLabel) + '#contact';
