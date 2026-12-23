// ตัดต่อฉากแอ็คชั่น: ตัดช็อตสั้นๆ ต่อกันแบบตัดเร็ว + วางเสียงประกอบตามเวลา + เสียงบรรยากาศ + เพลง
// ใช้: node /tmp/action-cut.mjs <cut.json>   (รันในคอนเทนเนอร์ mcrich-app · ต้องมี ffmpeg)
// cut.json = {
//   "out": "/data/.../action-test.mp4", "w": 720, "h": 1280, "fps": 24,
//   "shots": [ { "src": "/path/clip.mp4", "in": 0.4, "dur": 2.0, "speed": 1, "sfx": [ { "f": "/path/splash.mp3", "at": 0.3, "vol": 1 } ] } ],
//   "amb": { "f": "/path/river.mp3", "vol": 0.35 },   (ไม่บังคับ · วนซ้ำทั้งคลิป)
//   "music": { "f": "/path/drums.mp3", "vol": 0.5 },  (ไม่บังคับ)
//   "flash": true                                       (แฟลชขาว 2 เฟรมตอนตัดช็อตที่มี "hit": true)
// }
// "at" ของเสียง = วินาทีนับจากต้นช็อตนั้น · "speed" < 1 = สโลว์ (0.5 = ช้าลงครึ่งหนึ่ง)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const W = cfg.w || 720, H = cfg.h || 1280, FPS = cfg.fps || 24;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'acut-'));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const VE = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS)];

// 1) ช็อต → ไฟล์วิดีโอล้วนขนาดเท่ากัน
let t = 0; const parts = []; const sfx = [];
cfg.shots.forEach((s, i) => {
  if (!fs.existsSync(s.src)) throw new Error(`ไม่พบไฟล์ช็อต ${i + 1}: ${s.src}`);
  const sp = Number(s.speed) || 1; const dur = Number(s.dur) || 2; const inn = Number(s.in) || 0;
  const vf = [`trim=start=${inn}:duration=${(dur * sp).toFixed(3)}`, 'setpts=PTS-STARTPTS', sp !== 1 ? `setpts=${(1 / sp).toFixed(4)}*PTS` : '',
    `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos`, `crop=${W}:${H}`, 'setsar=1', `fps=${FPS}`,
    sp !== 1 ? `minterpolate=fps=${FPS}:mi_mode=blend` : '',
    cfg.flash && s.hit ? `fade=t=in:st=0:d=0.08:color=white` : '',
    s.zoom ? `zoompan=z='min(1+${Number(s.zoom) || 0.04}*on/${Math.round(dur * FPS)}\\,1.2)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=${W}x${H}:fps=${FPS}` : '',
    `tpad=stop_mode=clone:stop_duration=${dur}`, `trim=duration=${dur}`].filter(Boolean).join(',');
  const img = /\.(png|jpe?g|webp)$/i.test(s.src);
  const f = path.join(tmp, `p${String(i).padStart(2, '0')}.mp4`);
  ff([...(img ? ['-loop', '1', '-t', String(dur)] : []), '-i', s.src, '-an', '-vf', vf, ...VE, f]);
  parts.push(f);
  for (const x of s.sfx || []) sfx.push({ f: x.f, at: t + (Number(x.at) || 0), vol: x.vol ?? 1 });
  t += dur;
});
fs.writeFileSync(path.join(tmp, 'list.txt'), parts.map((p) => `file '${p}'`).join('\n'));
const video = path.join(tmp, 'video.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', video]);
const total = t;

// 2) เสียง: SFX ตามเวลา + บรรยากาศวน + เพลง
const ins = []; const fx = []; let n = 0;
const add = (f, filt) => { if (!f || !fs.existsSync(f)) { console.log('  ⚠️ ไม่พบเสียง', f); return; } ins.push('-i', f); fx.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,${filt}[a${n}]`); n++; };
if (cfg.amb?.f) { ins.push('-stream_loop', '-1'); add(cfg.amb.f, `atrim=0:${total},volume=${cfg.amb.vol ?? 0.35}`); }
if (cfg.music?.f) add(cfg.music.f, `atrim=0:${total},volume=${cfg.music.vol ?? 0.5},afade=t=out:st=${Math.max(0, total - 1.2)}:d=1.2`);
for (const s of sfx) { const ms = Math.round(s.at * 1000); add(s.f, `volume=${s.vol},adelay=${ms}|${ms}`); }
const audio = path.join(tmp, 'audio.m4a');
if (n) {
  ff([...ins, '-filter_complex', `${fx.join(';')};${Array.from({ length: n }, (_, i) => `[a${i}]`).join('')}amix=inputs=${n}:normalize=0:duration=longest,atrim=0:${total},alimiter=limit=0.95[out]`,
    '-map', '[out]', '-c:a', 'aac', '-b:a', '192k', audio]);
} else ff(['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', String(total), '-c:a', 'aac', audio]);

// 3) รวม
fs.mkdirSync(path.dirname(cfg.out), { recursive: true });
ff(['-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', cfg.out]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`✅ ${cfg.out} · ${total.toFixed(2)} วิ · ${cfg.shots.length} ช็อต · เสียงประกอบ ${sfx.length}`);
