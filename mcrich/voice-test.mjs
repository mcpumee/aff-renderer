// ตรวจเสียงพากย์ทุกเสียง (Gemini TTS + เสียงวัย) — พากย์ประโยคสั้น วัดความดัง/ความยาว แล้วรวมเป็นไฟล์เดียวให้ฟัง
// ค่าใช้จ่าย: ค่า TTS ของ Gemini ไม่กี่บาท · ใช้: docker exec mcrich-app node voice-test.mjs [รหัสเสียง ...]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import * as V from './video.mjs';

const DATA = process.env.DATA_DIR || '/data/mcrich';
const say = (...a) => console.log('>>', ...a);
const pick = process.argv.slice(2);
const list = V.VOICES.filter((v) => !pick.length || pick.includes(v.id));
const dir = fs.mkdtempSync(path.join(DATA, 'vt-'));
const rows = [], files = [];
for (const v of list) {
  const line = `สวัสดีครับ นี่คือเสียง ${v.label} ทดสอบหนึ่งสองสาม`;
  try {
    const t0 = Date.now();
    const o = await V.voiceGemini([line], v.id, 'เป็นกันเอง');
    const f = path.join(dir, `${v.id}.wav`); fs.writeFileSync(f, Buffer.from(o.audio_base64, 'base64'));
    const sec = (await V.probe(f)).sec || 0; const vol = await V.volumeOf(f);
    const ok = vol.max > -25 && vol.mean > -45 && sec > 1;
    rows.push(`${ok ? '✅' : '❌'} ${v.id.padEnd(10)} ${v.label.padEnd(16)} ${sec.toFixed(1)} วิ · ดังเฉลี่ย ${vol.mean} dB สูงสุด ${vol.max} dB · ${Math.round((Date.now() - t0) / 1000)} วิรอ`);
    files.push(f);
  } catch (e) { rows.push(`❌ ${v.id.padEnd(10)} ${v.label.padEnd(16)} ล้ม: ${e.message.slice(0, 120)}`); }
  say(rows.at(-1));
}
say('===== สรุป =====');
rows.forEach((r) => say(r));
if (files.length) {
  // ต่อทุกเสียง (เว้น 0.6 วิ) เป็น mp3 ไฟล์เดียว ให้เปิดฟังจากมือถือ
  const list2 = path.join(dir, 'l.txt'); const gap = path.join(dir, 'gap.wav');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.6', gap]);
  const norm = files.map((f, i) => { const o = path.join(dir, `n${i}.wav`); execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', f, '-ar', '24000', '-ac', '1', o]); return o; });
  fs.writeFileSync(list2, norm.flatMap((f) => [`file '${f}'`, `file '${gap}'`]).join('\n'));
  const n = `t-${crypto.randomBytes(8).toString('hex')}.mp3`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list2, '-c:a', 'libmp3lame', '-b:a', '128k', path.join(import.meta.dirname, 'public', n)]);
  say('ฟังทุกเสียง (เรียงตามรายการด้านบน):', `${String(process.env.PUBLIC_URL || '').replace(/\/+$/, '')}/${n}`);
}
fs.rmSync(dir, { recursive: true, force: true });
