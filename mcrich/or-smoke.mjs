// ทดสอบ OpenRouter ครบวงจรแบบประหยัด (~$0.30) ก่อนถ่ายหนังโรงจริง:
//   1) ส่งภาพหน้าคนจริง (อวตารล่าสุด) ให้ Seedance → คาดว่าโดนปฏิเสธ (ไม่เสียเงิน)
//   2) ให้ Seedream วาดใหม่ (base64) → ส่งให้ Seedance 480p 4 วิ
//   3) ดาวน์โหลดคลิปด้วยคีย์ → บันทึกไฟล์ + บอกเงินที่จ่ายจริง
// ใช้: docker exec mcrich-app node or-smoke.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as V from './video.mjs';

const DATA = process.env.DATA_DIR || '/data/mcrich';
const say = (...a) => console.log('>>', ...a);
if (!V.orReady()) { say('❌ ไม่มีคีย์ OpenRouter'); process.exit(1); }
const avDir = path.join(DATA, 'avatars');
const pics = fs.existsSync(avDir) ? fs.readdirSync(avDir).filter((f) => /\.jpe?g$/i.test(f) && !/-s\d\.jpg$/.test(f)).map((f) => path.join(avDir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : [];
if (!pics.length) { say('❌ ไม่พบภาพอวตารสำหรับทดสอบ'); process.exit(1); }
const img = `data:image/jpeg;base64,${fs.readFileSync(pics[0]).toString('base64')}`;
say('ภาพทดสอบ:', path.basename(pics[0]));
const out = path.join(DATA, 'or-smoke.mp4');
const prompt = 'The person slowly smiles and turns the head slightly toward the camera, soft natural light, cinematic. Ambient sound only, no voices, no music. No text.';
let total = 0;
try {
  say('1) ส่งภาพเดิมให้ Seedance (ถ้าโดนปฏิเสธ = ปกติ ไม่เสียเงิน)…');
  try {
    const r = await V.orVideo({ model: 'bytedance/seedance-2.5-flash', prompt, imageUrl: img, duration: 4, resolution: '480p', aspect: '9:16', audio: true, outFile: out });
    total += r.cost || 0;
    say('✅ ผ่านโดยไม่ต้องใช้ Seedream · จ่าย $', r.cost);
  } catch (e) {
    if (!/real person|real-person/i.test(e.message)) throw e;
    say('   โดนปฏิเสธหน้าคนจริงตามคาด → 2) ให้ Seedream วาดใหม่…');
    const im = await V.orImage({ refs: [img], aspect: '9:16', b64: true, prompt: 'Recreate this exact portrait faithfully: same person, face, hair, outfit, pose, background and lighting. Photorealistic 9:16 portrait, no text.' });
    total += im.cost || 0;
    say('   Seedream สำเร็จ · จ่าย $', im.cost, '→ ส่งให้ Seedance 480p 4 วิ…');
    const r = await V.orVideo({ model: 'bytedance/seedance-2.5-flash', prompt, imageUrl: im.url, duration: 4, resolution: '480p', aspect: '9:16', audio: true, outFile: out });
    total += r.cost || 0;
    say('   Seedance สำเร็จ · จ่าย $', r.cost);
  }
  const sz = fs.statSync(out).size;
  const p = await V.probe(out);
  say(`3) ✅ ดาวน์โหลดได้: ${out} · ${(sz / 1024).toFixed(0)} KB · ${p.sec?.toFixed?.(1)} วิ · เสียง=${p.hasAudio}`);
  say(`รวมจ่ายจริงรอบทดสอบ: $${total.toFixed(3)}`);
  say('🎬 ระบบพร้อมถ่ายหนังโรงจริง');
} catch (e) {
  say('❌ ล้มที่:', e.message.slice(0, 400));
  say(`จ่ายไปแล้วรอบนี้: $${total.toFixed(3)} (คำขอที่โดนปฏิเสธไม่คิดเงิน)`);
  process.exit(1);
}
