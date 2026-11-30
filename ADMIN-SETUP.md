# หลังบ้าน: จัดการขนาดสินค้า

- หน้าหลังบ้าน: `https://<โดเมนเว็บ>/admin`
- ข้อมูลขนาดเก็บใน `data/sizes.json` เมื่อกด "บันทึก" ระบบจะ commit ไฟล์นี้ลง GitHub แล้ว Vercel deploy ใหม่เอง (~1 นาที)
- หน้าสินค้า (พาเลท / ลัง / แพ็คกิ้ง / ขาไม้) จะแสดงตาราง "ขนาดที่มีให้เลือก" อัตโนมัติเมื่อมีข้อมูล

## ตั้งค่าครั้งแรก (ทำครั้งเดียว)

1. สร้าง GitHub token: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token
   - Repository access: **Only select repositories** → `Inno-supply`
   - Permissions → Repository permissions → **Contents: Read and write**
2. Vercel → โปรเจกต์ → Settings → **Environment Variables** เพิ่ม:
   | ชื่อ | ค่า |
   |---|---|
   | `ADMIN_PASSWORD` | รหัสผ่านเข้าหน้า /admin (ตั้งให้ยาวและเดายาก) |
   | `GITHUB_TOKEN` | token จากข้อ 1 |
   | `GITHUB_REPO` | (ไม่บังคับ) ค่าเริ่มต้น `lkiinky/Inno-supply` |
   | `GITHUB_BRANCH` | (ไม่บังคับ) ค่าเริ่มต้น `main` |
3. กด Redeploy หนึ่งครั้งให้ค่าใหม่มีผล

## โครงสร้างโปรเจกต์ (Next.js)
- `app/(site)/page.js` หน้าแรก · `app/(site)/[slug]/page.js` หน้าสินค้า
- `lib/products.js` ข้อความ/สเปกของสินค้าทุกหน้า · `lib/site.js` เบอร์โทร อีเมล ที่อยู่ LINE
- `app/admin/page.js` หน้าหลังบ้าน · `app/api/sizes/route.js` API บันทึกผ่าน GitHub
- `components/SizeTable.js` ตารางขนาดบนหน้าสินค้า
- `data/sizes.json` ข้อมูลขนาด
- รันบนเครื่อง: `npm install` แล้ว `npm run dev`
