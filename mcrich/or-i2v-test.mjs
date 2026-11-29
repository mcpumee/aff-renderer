// ทดสอบว่าโมเดลวิดีโอบน OpenRouter ตัวไหน "รับภาพหน้าคนจริง" (อวตารล่าสุด) ได้ — แทน Kling ของ fal
// แต่ละโมเดลทำคลิปสั้นที่สุด ความละเอียดต่ำสุด ไม่มีเสียง · คำขอที่โดนปฏิเสธไม่คิดเงิน
// ประมาณเงินรวม (ถ้าผ่านทุกตัว): Kling 3.0 std 5 วิ ~$0.42 · Wan 3.0 480p 5 วิ ~$0.25 · Hailuo 3 Max 480p 6 วิ ~$0.30 ≈ $1
// ใช้: docker exec mcrich-app node or-i2v-test.mjs            (ทดสอบทั้ง 3 ตัว)
//      docker exec mcrich-app node or-i2v-test.mjs alibaba/wan-3.0   (ทดสอบตัวเดียว)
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
say('ภาพทดสอบ (หน้าคนจริง):', path.basename(pics[0]));

const ALL = [
  { model: 'kwaivgi/kling-v3.0-std', duration: 5, resolution: '720p' },
  { model: 'alibaba/wan-3.0', duration: 5, resolution: '480p' },
  { model: 'minimax/hailuo-3-max', duration: 6, resolution: '480p' },
];
const pick = process.argv.slice(2);
const list = pick.length ? pick.map((m) => ALL.find((x) => x.model === m) || { model: m, duration: 5, resolution: '480p' }) : ALL;
const prompt = 'The person slowly smiles, blinks naturally and turns the head slightly toward the camera. Subtle natural motion, soft light, cinematic, photorealistic. No text.';

let total = 0;
const rows = [];
for (const c of list) {
  const out = path.join(DATA, `or-i2v-${c.model.replace(/\W+/g, '_')}.mp4`);
  say(`— ${c.model} · ${c.duration} วิ ${c.resolution} …`);
  const t0 = Date.now();
  try {
    const r = await V.orVideo({ ...c, prompt, imageUrl: img, aspect: '9:16', audio: false, outFile: out, timeoutMs: 12 * 60e3 });
    total += r.cost || 0;
    const p = await V.probe(out);
    const per = r.cost && p.sec ? r.cost / p.sec : null;
    rows.push(`✅ ${c.model}: ผ่าน · $${r.cost ?? '?'} (${per ? `$${per.toFixed(3)}/วิ` : '-'}) · ${p.sec?.toFixed?.(1)} วิ · ${Math.round((Date.now() - t0) / 1000)} วิรอ · ${out}`);
  } catch (e) {
    const m = e.message.slice(0, 200);
    rows.push(`${/real person|real-person|likeness|face/i.test(m) ? '🚫 ไม่รับหน้าคนจริง' : '❌ ล้ม'} ${c.model}: ${m}`);
  }
  say(rows.at(-1));
}
say('===== สรุป =====');
rows.forEach((x) => say(x));
say(`รวมจ่ายจริง: $${total.toFixed(3)} (ตัวที่โดนปฏิเสธไม่คิดเงิน)`);
say('ดูคลิปที่ผ่าน: เปิดหน้า แอดมิน หรือส่งไฟล์ด้านบนมาให้ดู');
