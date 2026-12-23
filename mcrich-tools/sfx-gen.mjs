// สร้างเสียงประกอบ (SFX) ด้วย ElevenLabs Sound Effects · รันในคอนเทนเนอร์ mcrich-app (ใช้คีย์จาก env ไม่ต้องพิมพ์คีย์)
// ใช้: node /tmp/sfx-gen.mjs <spec.json> <โฟลเดอร์ผล>
// spec.json = [{ "f": "splash", "text": "huge water splash ...", "secs": 2.5, "loop": false }, ...]
// ไฟล์ที่มีแล้วข้าม (ไม่สร้างซ้ำ ไม่เสียเครดิตซ้ำ)
import fs from 'node:fs';
import path from 'node:path';

const [spec, out] = process.argv.slice(2);
if (!spec || !out) { console.error('ใช้: node sfx-gen.mjs <spec.json> <โฟลเดอร์ผล>'); process.exit(1); }
const KEY = process.env.ELEVENLABS_API_KEY || '';
if (!KEY) { console.error('❌ ไม่พบ ELEVENLABS_API_KEY ใน env'); process.exit(1); }
const URL0 = (process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');
const MODEL = process.env.ELEVENLABS_SFX_MODEL || 'eleven_text_to_sound_v2';
fs.mkdirSync(out, { recursive: true });
const list = JSON.parse(fs.readFileSync(spec, 'utf8'));
let ok = 0, skip = 0, fail = 0;
for (const x of list) {
  const name = String(x.f || '').replace(/[^\w-]/g, '');
  if (!name || !x.text) { console.log('  ⚠️ ข้ามรายการไม่ครบ', JSON.stringify(x).slice(0, 80)); continue; }
  const file = path.join(out, `${name}.mp3`);
  if (fs.existsSync(file) && fs.statSync(file).size > 500) { skip++; console.log(`  มีแล้ว ${name}.mp3`); continue; }
  const secs = Math.max(0.5, Math.min(22, Number(x.secs) || 2));
  try {
    const r = await fetch(`${URL0}/v1/sound-generation?output_format=mp3_44100_128`, {
      method: 'POST', signal: AbortSignal.timeout(120000),
      headers: { 'xi-api-key': KEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text: `${x.text}${x.loop ? '' : '. No music, no voices.'}`, duration_seconds: secs, prompt_influence: x.influence ?? 0.6, loop: !!x.loop, model_id: MODEL }),
    });
    if (!r.ok) { const t = await r.text(); fail++; console.log(`  ❌ ${name}: ${r.status} ${t.slice(0, 120)}`); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 500) { fail++; console.log(`  ❌ ${name}: ได้ไฟล์ว่าง`); continue; }
    fs.writeFileSync(file, buf); ok++; console.log(`  ✅ ${name}.mp3 ${secs}s`);
  } catch (e) { fail++; console.log(`  ❌ ${name}: ${String(e.message).slice(0, 120)}`); }
}
console.log(`เสร็จ: ใหม่ ${ok} · มีแล้ว ${skip} · พัง ${fail} → ${out}`);
