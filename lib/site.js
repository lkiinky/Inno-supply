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
  // ใส่ลิงก์ LINE OA จริง (เช่น 'https://line.me/R/ti/p/@xxxx') แล้วส่วน LINE จะแสดงเอง
  line: null,
  lineId: null, // เช่น '@innosupply' — แสดงบนใบเสนอราคา/ใบกำกับ
};

export const quoteHref = (productLabel) =>
  '/?product=' + encodeURIComponent(productLabel) + '#contact';
