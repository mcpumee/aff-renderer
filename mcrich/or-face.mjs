// วินิจฉัยด่าน "หน้าคนจริง" ของ Seedance บน OpenRouter (ประหยัด: คำขอที่โดนปฏิเสธไม่คิดเงิน)
//   หาอวตารที่โดนบล็อก → ลอง Seedream หลายแบบ → ส่งให้ Seedance 480p 4 วิ · หยุดทันทีที่ผ่าน
//   ค่าใช้จ่ายสูงสุดราว $1.5 (ปกติราว $0.3–0.5) · ใช้: docker exec mcrich-app node or-face.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as V from './video.mjs';

const DATA = process.env.DATA_DIR || '/data/mcrich';
const say = (...a) => console.log('>>', ...a);
const short = (e) => String(e.message || e).replace(/\s+/g, ' ').slice(0, 110);
const avDir = path.join(DATA, 'avatars');
const pics = fs.readdirSync(avDir).filter((f) => /\.jpe?g$/i.test(f) && !/-s\d\.jpg$/.test(f)).map((f) => path.join(avDir, f))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(0, 3); // ลองไม่เกิน 3 ภาพ (ภาพที่ผ่าน = จ่ายราว $0.27)
const prompt = 'The person slowly smiles and turns the head slightly, soft natural light, cinematic. Ambient sound only, no voices, no music. No text.';
const out = path.join(DATA, 'or-face.mp4');
const vid = (imageUrl) => V.orVideo({ model: 'bytedance/seedance-2.5-flash', prompt, imageUrl, duration: 4, resolution: '480p', aspect: '9:16', audio: false, outFile: out });
const dataUrl = (f) => `data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}`;
let paid = 0;

// 1) หาภาพที่โดนบล็อก (ไม่เสียเงินถ้าโดนบล็อก · ถ้าผ่านจะหยุดลองภาพนั้นทันทีไม่ได้ จึงลองแค่ส่งคำขอแล้วดูผล)
// โหมด chain: ทดสอบ "ตัวละครจาก Seedream (ข้อความล้วน) → ใช้เป็นภาพอ้างอิงให้ Seedream วาดฉากใหม่ → Seedance"
if (process.argv[2] === 'chain') {
  try {
    const base = await V.orImage({ model: 'bytedance-seed/seedream-5-0-lite', aspect: '9:16', b64: false, prompt: 'Photorealistic 9:16 portrait of a young Thai woman with long black hair in a white blouse, soft window light, plain background, no text.' });
    paid += base.cost || 0; say('1) Seedream สร้างตัวละคร (ข้อความล้วน) สำเร็จ');
    const scene = await V.orImage({ model: 'bytedance-seed/seedream-5-0-lite', aspect: '9:16', b64: true, refs: [base.url], prompt: 'The same woman from the reference, same face and hair, now standing in a busy Thai night market, cinematic film still, no text.' });
    paid += scene.cost || 0; say('2) Seedream วาดฉากใหม่โดยใช้ตัวละครเดิมเป็นภาพอ้างอิง สำเร็จ');
    const r = await vid(scene.url); paid += r.cost || 0;
    say('✅ CHAIN ผ่าน: ตัวละครจาก Seedream ใช้ต่อเป็นฉากใหม่ได้ · Seedance รับ');
  } catch (e) { say('❌ CHAIN ไม่ผ่าน:', short(e)); }
  say(`รวมจ่าย $${paid.toFixed(3)}`); process.exit(0);
}
let blocked = null;
// มีภาพที่หนังโรงเคยโดนบล็อกเก็บไว้ → ใช้เลย ไม่ต้องเสียเงินหา
const bd = path.join(DATA, 'or-blocked');
const saved = fs.existsSync(bd) ? fs.readdirSync(bd).map((f) => path.join(bd, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : [];
if (saved.length) { blocked = saved[0]; say('ใช้ภาพที่เคยโดนบล็อก:', path.basename(blocked)); }
for (const f of blocked ? [] : pics) {
  try { const r = await vid(dataUrl(f)); paid += r.cost || 0; say('ผ่าน (ไม่โดนบล็อก):', path.basename(f), '$', r.cost); }
  catch (e) { if (/real person/i.test(e.message)) { blocked = f; say('โดนบล็อก:', path.basename(f)); break; } say('error อื่น:', short(e)); }
}
if (!blocked) { say(`ไม่พบอวตารที่โดนบล็อก · จ่ายไป $${paid.toFixed(3)}`); process.exit(0); }

const ref = dataUrl(blocked);
const tests = [
  ['A Seedream 5 Lite + ภาพอ้างอิง (base64)', { model: 'bytedance-seed/seedream-5-0-lite', refs: [ref], b64: true }],
  ['B Seedream 5 Lite + ภาพอ้างอิง (ลิงก์ OpenRouter)', { model: 'bytedance-seed/seedream-5-0-lite', refs: [ref], b64: false }],
  ['C Seedream 5.5 + ภาพอ้างอิง (base64)', { model: 'bytedance-seed/seedream-5-5', refs: [ref], b64: true }],
  ['D Seedream 5 Lite ไม่ใช้ภาพอ้างอิง (บรรยายด้วยข้อความ)', { model: 'bytedance-seed/seedream-5-0-lite', refs: [], b64: true }],
];
for (const [name, o] of tests) {
  try {
    const im = await V.orImage({ ...o, aspect: '9:16', prompt: o.refs.length ? 'Recreate this exact portrait faithfully: same person, face, hair, outfit, pose, background and lighting. Photorealistic 9:16 portrait, no text.' : 'Photorealistic 9:16 portrait of a young Thai woman with long black hair, smiling, soft window light, cozy room, no text.' });
    paid += im.cost || 0;
    try { const r = await vid(im.url); paid += r.cost || 0; say(`✅ ${name} → Seedance ผ่าน`); say(`รวมจ่าย $${paid.toFixed(3)}`); process.exit(0); }
    catch (e) { say(`❌ ${name} → Seedance: ${short(e)}`); }
  } catch (e) { say(`❌ ${name} → Seedream: ${short(e)}`); }
}
say(`ไม่มีแบบไหนผ่าน · รวมจ่าย $${paid.toFixed(3)}`);
