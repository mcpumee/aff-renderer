// 🎉 ลูกเล่นคลิปสายฮา (ใช้ตอนต่อคลิปเล่าเรื่องที่เปิด fun): ซับทีละคำตัวใหญ่ · ป้ายเหลืองชี้ของ · ซูมกระแทกต้นช็อต · เสียงฟิ้ว/ป๊อป/เสียงเฉพาะช็อต
// เสียงประกอบสังเคราะห์ด้วย ffmpeg (ไม่ใช้ไฟล์ลิขสิทธิ์) เก็บแคชไว้ในโฟลเดอร์ _sfx
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import sharp from 'sharp';

export const SFX_KINDS = ['none', 'thud', 'boing', 'wind', 'coins', 'sad', 'pop', 'whoosh'];
const SRC = {
  whoosh: ['-f', 'lavfi', '-i', 'anoisesrc=d=0.45:c=pink:a=0.6', '-af', 'highpass=f=700,lowpass=f=6000,afade=t=in:d=0.18,afade=t=out:st=0.18:d=0.27'],
  pop: ['-f', 'lavfi', '-i', "aevalsrc='0.7*sin(2*PI*(500+2200*t)*t)*exp(-35*t)':s=48000:d=0.14"],
  thud: ['-f', 'lavfi', '-i', "aevalsrc='0.95*sin(2*PI*(95-70*t)*t)*exp(-11*t)':s=48000:d=0.4"],
  boing: ['-f', 'lavfi', '-i', "aevalsrc='0.55*sin(2*PI*(280+140*sin(2*PI*11*t))*t)*exp(-3.5*t)':s=48000:d=0.7"],
  coins: ['-f', 'lavfi', '-i', "aevalsrc='0.3*(sin(2*PI*2400*t)+sin(2*PI*3150*t))*exp(-16*mod(t\\,0.11))':s=48000:d=0.66"],
  wind: ['-f', 'lavfi', '-i', 'anoisesrc=d=1.6:c=brown:a=0.8', '-af', 'lowpass=f=900,afade=t=in:d=0.5,afade=t=out:st=0.9:d=0.7'],
  sad: ['-f', 'lavfi', '-i', "aevalsrc='0.35*sin(2*PI*(330*pow(0.84\\,floor(t/0.34)))*t)*exp(-1.6*mod(t\\,0.34))':s=48000:d=1.36"],
};
const VOL = { whoosh: 0.45, pop: 0.28, thud: 0.9, boing: 0.6, coins: 0.35, wind: 0.7, sad: 0.45 };
const run = (args) => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-y', ...args], { timeout: 60000 }, (e, _o, er) => (e ? no(new Error(String(er || e.message).slice(0, 200))) : ok())));

export async function sfxFile(dir, kind) {
  if (!SRC[kind]) return '';
  const f = path.join(dir, `${kind}.wav`); if (fs.existsSync(f)) return f;
  fs.mkdirSync(dir, { recursive: true }); const tmp = `${f}.${process.pid}.tmp.wav`;
  await run([...SRC[kind], '-ar', '48000', '-ac', '2', tmp]); fs.renameSync(tmp, f); return f;
}

// แบ่งบทเป็นคำ/วลีสั้นๆ (ใช้ words จาก AI ถ้ายังตรงกับบท ไม่งั้นแบ่งเองตามช่องว่าง)
export function chunksOf(s) {
  const vo = String(s?.vo || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(); if (!vo) return [];
  if (Array.isArray(s.words) && s.words.length && s.wordsFor === s.vo) return s.words.map((w) => String(w).trim()).filter(Boolean).slice(0, 6);
  const parts = vo.split(' ').filter(Boolean); const out = [];
  for (const p of parts) { const last = out[out.length - 1]; if (last && (last + p).length <= 12 && out.length >= 1 && p.length < 6) out[out.length - 1] = `${last} ${p}`; else out.push(p); }
  while (out.length > 5) { let k = 0; for (let i = 1; i < out.length - 1; i++) if (out[i].length + out[i + 1].length < out[k].length + out[k + 1].length) k = i; out.splice(k, 2, `${out[k]} ${out[k + 1]}`); }
  return out.map((x) => (x.length > 26 ? `${x.slice(0, 25)}…` : x));
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = "font-family=\"Loma, Garuda, 'Noto Sans Thai', sans-serif\" font-weight=\"bold\"";
export async function capPng(file, text, { W, H, hl = false }) {
  const n = [...text].length; const fs0 = Math.round(W * (n <= 7 ? 0.13 : n <= 11 ? 0.105 : n <= 16 ? 0.085 : 0.066));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><text x="${W / 2}" y="${Math.round(H * 0.76)}" text-anchor="middle" ${FONT} font-size="${fs0}" fill="${hl ? '#ffd400' : '#ffffff'}" stroke="#141414" stroke-width="${Math.round(fs0 * 0.14)}" stroke-linejoin="round" paint-order="stroke">${xml(text)}</text></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file); return file;
}
export async function labelPng(file, text, { W, H }) {
  const fz = Math.round(W * 0.058); const w = Math.min(W - 40, Math.round([...text].length * fz * 0.62 + fz * 1.6)); const h = Math.round(fz * 1.9); const x = Math.round((W - w) / 2); const y = Math.round(H * 0.11);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.round(h / 3)}" fill="#ffd400" stroke="#141414" stroke-width="5"/><text x="${W / 2}" y="${y + Math.round(h * 0.68)}" text-anchor="middle" ${FONT} font-size="${fz}" fill="#141414">${xml(text)}</text></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file); return file;
}

// สร้างอินพุต+ฟิลเตอร์เพิ่มของช็อตหนึ่ง: base = จำนวนอินพุตที่มีอยู่แล้ว (0 วิดีโอ/ภาพ, 1 เสียง)
export async function funSeg({ s, i, dur, vs, W, H, tmp, sfxDir }) {
  const inputs = []; let v = ''; const amix = []; let n = 2; let last = 'v0';
  const lab = String(s.label || '').trim().slice(0, 30);
  if (lab) { const f = await labelPng(path.join(tmp, `lab${i}.png`), lab, { W, H }); inputs.push('-i', f); v += `;[${n}:v]format=rgba[l${n}];[${last}][l${n}]overlay=0:0:enable='gte(t,0.2)'[o${n}]`; last = `o${n}`; n++; }
  const ws = chunksOf(s); const keys = new Set((Array.isArray(s.key) ? s.key : []).map((k) => String(k).trim()));
  const span = Math.max(0.3, (vs > 0 ? vs : dur - 0.2) - 0.1) / Math.max(1, ws.length); const starts = [];
  for (const [j, w] of ws.entries()) {
    const a = 0.08 + j * span; const b = j === ws.length - 1 ? dur : a + span; starts.push(a);
    const f = await capPng(path.join(tmp, `c${i}_${j}.png`), w, { W, H, hl: keys.has(w) || [...keys].some((k) => k && w.includes(k)) });
    inputs.push('-i', f); v += `;[${n}:v]format=rgba[c${n}];[${last}][c${n}]overlay=0:0:enable='between(t,${a.toFixed(2)},${b.toFixed(2)})'[o${n}]`; last = `o${n}`; n++;
  }
  const add = async (kind, at) => { const f = await sfxFile(sfxDir, kind); if (!f) return; inputs.push('-i', f); const ms = Math.max(0, Math.round(at * 1000)); amix.push(`[${n}:a]adelay=${ms}|${ms},volume=${VOL[kind]}[x${n}]`); n++; };
  await add('whoosh', 0);
  for (const a of starts) await add('pop', a);
  if (SFX_KINDS.includes(s.sfx) && s.sfx !== 'none' && s.sfx !== 'pop' && s.sfx !== 'whoosh') await add(s.sfx, Math.min(0.35, dur / 3));
  return { inputs, vtail: v, vout: last, amix };
}
// ภาพนิ่ง: ซูมกระแทกเข้า 8 เฟรมแรกแล้วค่อยๆ ดันเข้า
export const punchKB = (W, H, fps, fr) => `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='if(lt(on,8),1.14-0.0175*on,1+0.0007*(on-8))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${fps},trim=end_frame=${fr},setsar=1,format=yuv420p`;
