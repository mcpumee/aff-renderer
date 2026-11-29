// ทดสอบอ่านลิงก์สินค้า/Affiliate จากเซิร์ฟเวอร์จริง (ไม่เสียเงิน ไม่เรียก AI)
// ใช้: docker exec mcrich-app node link-test.mjs "https://s.shopee.co.th/xxxx"
import { readPage, platformOf } from './linkread.mjs';
const url = process.argv[2];
if (!url) { console.log('ใส่ลิงก์ด้วย: node link-test.mjs "<ลิงก์>"'); process.exit(1); }
const t0 = Date.now();
const r = await readPage(url);
console.log('แพลตฟอร์ม :', platformOf(r.finalUrl || url));
console.log('เส้นทาง   :'); for (const c of r.chain) console.log('   ', c);
console.log('ลิงก์สุดท้าย:', r.finalUrl);
console.log('ชื่อ       :', r.title || '(ไม่พบ)');
console.log('ชื่อจากลิงก์:', r.slug || '(ไม่พบ)', r.ids ? `· รหัส ${JSON.stringify(r.ids)}` : '');
console.log('รูป        :', r.image ? 'มี' : '(ไม่พบ)', '· ราคา:', r.price || '-');
console.log('คำอธิบาย  :', (r.desc || '').slice(0, 120) || '(ไม่พบ)');
if (r.error) console.log('error     :', r.error);
console.log(`ใช้เวลา ${((Date.now() - t0) / 1000).toFixed(1)} วิ`);
