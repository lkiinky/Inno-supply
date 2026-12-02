// ที่อยู่เว็บหลัก (ใช้กับ SEO: sitemap, ลิงก์ canonical, แชร์ลง LINE/Facebook) — ถ้ามีโดเมนของตัวเองให้แก้ที่นี่ที่เดียว
export const SITE_URL = 'https://www.innosupply.co';

export const SITE = {
  name: 'INNO SUPPLY',
  legal: 'INNO SUPPLY CO., LTD.',
  legalTh: 'บริษัท อินโนซัพพลาย จำกัด',
  branch: 'สำนักงานใหญ่',
  phone: '062-359-3594',
  phoneHref: 'tel:0623593594', // เบอร์หลัก (ปุ่มโทร) — เบอร์ฝ่ายขายแต่ละคนตั้งที่หลังบ้าน > พนักงานขาย
  phone2: '062-369-3597', // เบอร์รอง (แสดงบนหน้าเว็บ)
  phone2Href: 'tel:0623693597',
  facebook: 'https://www.facebook.com/p/%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%A9%E0%B8%B1%E0%B8%97-%E0%B8%AD%E0%B8%B4%E0%B8%99%E0%B9%82%E0%B8%99%E0%B8%8B%E0%B8%B1%E0%B8%9E%E0%B8%9E%E0%B8%A5%E0%B8%B2%E0%B8%A2-%E0%B8%88%E0%B8%B3%E0%B8%81%E0%B8%B1%E0%B8%94-Innosupply-COLTD-100047582037314/',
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
  processDaysBefore: 2,   // วันอบ (IPPC Standard Process) ตั้งต้น = ก่อนวันที่ใบ Cer 2 วัน
};

export const quoteHref = (productLabel) =>
  '/?product=' + encodeURIComponent(productLabel) + '#contact';
