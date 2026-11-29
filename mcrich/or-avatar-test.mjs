// ทดสอบ "อวตารพูดได้ ปากตรงเสียง" ผ่าน OpenRouter (HeyGen Avatar 6 Turbo) แทน fal
// พากย์ไทยสั้นๆ ~5 วิ (Gemini) + ภาพอวตารล่าสุด → คลิปพูด · ราคา ~$0.05/วิ (1080p) ≈ $0.25–0.40
// ใช้: docker exec mcrich-app node or-avatar-test.mjs   (ใส่ชื่อรุ่นต่อท้ายได้ เช่น heygen/heygen-avatar-6)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import * as V from './video.mjs';

const DATA = process.env.DATA_DIR || '/data/mcrich';
const say = (...a) => console.log('>>', ...a);
if (!V.orReady()) { say('❌ ไม่มีคีย์ OpenRouter'); process.exit(1); }
const model = process.argv[2] || 'heygen/heygen-avatar-6-turbo';
const avDir = path.join(DATA, 'avatars');
const pics = fs.existsSync(avDir) ? fs.readdirSync(avDir).filter((f) => /\.jpe?g$/i.test(f) && !/-s\d\.jpg$/.test(f)).map((f) => path.join(avDir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : [];
if (!pics.length) { say('❌ ไม่พบภาพอวตาร'); process.exit(1); }
say('ภาพ:', path.basename(pics[0]), '· รุ่น:', model);
const img = `data:image/jpeg;base64,${fs.readFileSync(pics[0]).toString('base64')}`;

say('1) พากย์ไทยสั้นๆ (Gemini)…');
const v = await V.voiceOne('สวัสดีค่ะ วันนี้มีของดีราคาพิเศษมาแนะนำ กดลิงก์ในตะกร้าได้เลยนะคะ', V.NARR_VOICE);
const wavF = path.join(DATA, 'or-avatar-test.wav'), mp3F = path.join(DATA, 'or-avatar-test.mp3');
fs.writeFileSync(wavF, Buffer.from(v.audio_base64, 'base64'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavF, '-c:a', 'libmp3lame', '-b:a', '128k', mp3F]);
const aud = `data:audio/mpeg;base64,${fs.readFileSync(mp3F).toString('base64')}`;
const sec = (await V.probe(mp3F)).sec;
say(`   เสียงยาว ${sec?.toFixed?.(1)} วิ`);

say('2) ส่งให้ OpenRouter…');
const H = { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'content-type': 'application/json', 'x-title': 'Mc Rich' };
const URL0 = (process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
const r = await fetch(`${URL0}/videos`, { method: 'POST', headers: H, body: JSON.stringify({
  model, prompt: 'Speaks warmly and naturally to the camera, small nods, friendly smile. Keep the same face, hair and outfit.',
  resolution: '1080p', // ไม่ส่ง aspect_ratio: HeyGen ใช้สัดส่วนตามภาพอวตาร
  input_references: [{ type: 'image_url', image_url: { url: img } }, { type: 'audio_url', audio_url: { url: aud } }] }) });
const j = await r.json().catch(() => ({}));
if (!r.ok || !j.id) { say(`❌ ส่งไม่ผ่าน (ไม่เสียเงิน): ${r.status} ${JSON.stringify(j.error || j).slice(0, 400)}`); process.exit(1); }
say('   รับงานแล้ว', j.id, '→ รอผล…');
const t0 = Date.now();
let s = j;
while (!['completed', 'failed', 'cancelled', 'expired'].includes(s.status)) {
  if (Date.now() - t0 > 15 * 60e3) { say('❌ รอนานเกิน 15 นาที'); process.exit(1); }
  await new Promise((x) => setTimeout(x, 5000));
  s = await fetch(`${URL0}/videos/${j.id}`, { headers: H }).then((x) => x.json()).catch(() => s);
}
if (s.status !== 'completed') { say(`❌ ${s.status}: ${JSON.stringify(s.error || '').slice(0, 400)} (งานล้มไม่คิดเงิน)`); process.exit(1); }
const out = path.join(DATA, 'or-avatar-test.mp4');
const d = await fetch(`${URL0}/videos/${j.id}/content?index=0`, { headers: { authorization: H.authorization } });
if (!d.ok) { say('❌ ดาวน์โหลดไม่ได้', d.status); process.exit(1); }
fs.writeFileSync(out, Buffer.from(await d.arrayBuffer()));
const p = await V.probe(out);
const cost = Number(s.usage?.cost) || 0;
say(`✅ ผ่าน · ${p.sec?.toFixed?.(1)} วิ · เสียง=${p.hasAudio} · จ่าย $${cost.toFixed(3)} (${p.sec ? `$${(cost / p.sec).toFixed(3)}/วิ` : ''}) · รอ ${Math.round((Date.now() - t0) / 1000)} วิ`);
const n = `t-${crypto.randomBytes(8).toString('hex')}.mp4`;
fs.copyFileSync(out, path.join(import.meta.dirname, 'public', n));
say('ดูคลิป:', `${String(process.env.PUBLIC_URL || '').replace(/\/+$/, '')}/${n}`);
