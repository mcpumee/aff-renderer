// 🎬 ทีเซอร์ EP (แอดมิน): AI เลือก 5–7 จังหวะเด็ดจากคลิป EP ที่ต่อแล้ว (ซับ = บทพูดจริง) → การ์ดเปิด (hook) → ตัดช่วงละ 1–3 วิ → การ์ดปิด (ค้างให้ลุ้น + ติดตาม)
// ใช้กับทุกเรื่อง · แก้แผนได้ก่อนทำ · ไม่ใช้ pod (ffmpeg บนเซิร์ฟเวอร์) · ได้แคปชัน + 5 แฮชแท็ก
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { geminiJson } from './video.mjs';

const W = 720, H = 1280, FPS = 25, HOOK = 1.8, END = 2.4, XF = 0.12;
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
const sh = (bin, args, timeout = 600000) => new Promise((ok, no) => execFile(bin, args, { timeout, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : ok(String(out)))));
const ff = (args, t) => sh('ffmpeg', ['-v', 'error', '-y', ...args], t);
const secsOf = async (f) => Number((await sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], 30000)).trim()) || 0;
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS)];
const AENC = ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'];
const FIT = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`;
const escF = (s) => String(s).replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
const assT = (s) => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h}:${String(m).padStart(2, '0')}:${x.toFixed(2).padStart(5, '0')}`; };
const assTxt = (s) => String(s).replace(/[{}\\]/g, '').replace(/\n/g, '\\N');
const r2 = (n) => Math.round(n * 100) / 100;

// ซับ .srt → [{a,b,t}]
export const parseSrt = (txt) => String(txt || '').split(/\n\n+/).map((blk) => { const m = blk.match(/(\d+):(\d+):(\d+),(\d+) --> (\d+):(\d+):(\d+),(\d+)\n([\s\S]+)/); if (!m) return null; const s = (a) => Number(a[0]) * 3600 + Number(a[1]) * 60 + Number(a[2]) + Number(a[3]) / 1000; return { a: s(m.slice(1, 5)), b: s(m.slice(5, 9)), t: m[9].trim().replace(/\n/g, ' ') }; }).filter(Boolean);
// แผนที่ผู้ใช้แก้ → ปลอดภัย (ช่วงละ 0.6–4 วิ · ไม่เกิน 10 ช่วง · อยู่ในความยาวคลิป)
export const cleanPlan = (p, dur) => ({
  hook: clean(p?.hook, 60), end: clean(p?.end, 70), cta: clean(p?.cta, 60) || 'ติดตามตอนเต็มได้ที่เพจ',
  caption: clean(p?.caption, 400), tags: (Array.isArray(p?.tags) ? p.tags : []).map((t) => `#${clean(t, 40).replace(/^#+/, '').replace(/\s+/g, '')}`).filter((t) => t.length > 1).slice(0, 5),
  clips: (Array.isArray(p?.clips) ? p.clips : []).slice(0, 10).map((c) => { const a = Math.max(0, Math.min(dur - 0.6, Number(c?.a) || 0)); const b = Math.max(a + 0.6, Math.min(dur, a + 4, Number(c?.b) || a + 2)); return { a: r2(a), b: r2(b), t: clean(c?.t, 120) }; }),
});
export const teaserDur = (P) => HOOK + P.clips.reduce((s, c) => s + (c.b - c.a), 0) + END;
function assOf(P, times, total) {
  const ev = (st, a, b, t) => `Dialogue: 0,${assT(a)},${assT(b)},${st},,0,0,0,,${assTxt(t)}`;
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Hook,Garuda,64,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,4,0,5,60,60,0,1
Style: Sub,Garuda,46,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3.2,0,2,40,40,170,1
Style: End,Garuda,56,&H0000E5FF,&H0000E5FF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,4,0,5,60,60,0,1
Style: Cta,Garuda,38,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,3,12,0,2,40,40,260,1
Style: Ai,Garuda,22,&H40FFFFFF,&H40FFFFFF,&H80000000,&H80000000,0,0,0,0,100,100,0,0,1,1.5,0,9,24,24,24,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${[P.hook && ev('Hook', 0.1, HOOK, P.hook), ...P.clips.map((c, i) => c.t && ev('Sub', times[i] + 0.05, times[i] + (c.b - c.a) - 0.05, c.t)), P.end && ev('End', total - END + 0.1, total, P.end), ev('Cta', total - END + 0.6, total, P.cta), ev('Ai', 0, total, 'สร้างด้วย AI')].filter(Boolean).join('\n')}
`;
}

export function registerTeaser(app, { q, auth, wrap, log, DATA_DIR }) {
  const ROOT = path.join(DATA_DIR, 'teaser'); fs.mkdirSync(ROOT, { recursive: true });
  const ASM = path.join(DATA_DIR, 'assemble');
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const getIt = async (uid, id) => (await q("SELECT id, title, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(id), uid])).rows[0];
  const key = (itemId, epId) => `${Number(itemId)}-${String(epId).replace(/[^\w-]/g, '')}`;
  const metaF = (k) => path.join(ROOT, `${k}.json`);
  // คลิปต้นทาง: EP เต็ม (ถ้ามี) ไม่งั้นใช้ "เฉพาะฉากที่ผ่าน"
  const srcOf = (itemId, epId) => { for (const n of [`ep-${epId}`, `ep-${epId}-ok`]) { const f = path.join(ASM, String(Number(itemId)), `${n}.mp4`); if (fs.existsSync(f)) return { mp4: f, srt: f.replace(/\.mp4$/, '.srt'), name: n }; } return null; };
  const JOB = new Map();
  const view = async (it, epId) => { const k = key(it.id, epId); const m = readJ(metaF(k), {}); const s = srcOf(it.id, epId); return { plan: m.plan || null, out: m.out || null, src: s ? { name: s.name, dur: r2(await secsOf(s.mp4).catch(() => 0)) } : null, job: JOB.get(k) || null }; };
  const load = async (req, res) => { const it = await getIt(req.uid, req.params.itemId); if (!it) { res.status(404).json({ error: 'ไม่พบบท' }); return null; } const E = (it.data?.eps || []).find((e) => e.id === req.params.epId); if (!E) { res.status(404).json({ error: 'ไม่พบ EP' }); return null; } return { it, E }; };

  app.get('/api/teaser/:itemId/:epId', auth, admin(async (req, res) => { const x = await load(req, res); if (x) res.json(await view(x.it, x.E.id)); }));
  // ✨ AI วางแผน: เลือกบรรทัดเด็ดจากซับ EP + hook + ค้างให้ลุ้น + แคปชัน
  app.post('/api/teaser/:itemId/:epId/plan', auth, admin(async (req, res) => {
    const x = await load(req, res); if (!x) return;
    const s = srcOf(x.it.id, x.E.id); if (!s) return res.status(400).json({ error: 'ยังไม่มีคลิป EP ที่ต่อแล้ว · กด "ต่อคลิปทั้ง EP" หรือ "ต่อเฉพาะฉากที่ผ่าน" ก่อน' });
    const dur = await secsOf(s.mp4); const cues = parseSrt(fs.existsSync(s.srt) ? fs.readFileSync(s.srt, 'utf8') : '');
    if (cues.length < 3) return res.status(400).json({ error: 'คลิป EP ยังมีบทพูดน้อยเกินไปสำหรับทีเซอร์ (ต้องมีซับอย่างน้อย 3 บรรทัด)' });
    const D = x.it.data || {}; const plot = (D.plots || []).map((p) => clean(p.text, 600)).join(' / ');
    try {
      const o = await geminiJson(`You are a Thai drama trailer editor. Make a 20–30 second vertical TikTok TEASER for this episode that makes viewers excited to watch the full episode.
Series: ${clean(x.it.title, 80)} · Episode: ${clean(x.E.title, 60) || 'EP'}
Plot: ${plot || '-'}
User request (Thai, may be empty): ${clean(req.body?.ask, 300) || '-'}
Subtitle lines of the episode (index | start-end seconds | Thai line):
${cues.slice(0, 220).map((c, i) => `${i} | ${c.a.toFixed(1)}-${c.b.toFixed(1)} | ${c.t}`).join('\n')}
Rules: pick 5–7 lines (by index) with the strongest emotion, conflict, mystery or funny moments; you may reorder them for drama but never reveal the ending; prefer short lines. hook = a short punchy Thai opening text card (max 28 characters, no spoilers). end = a Thai cliffhanger question or teaser line (max 34 characters). caption = Thai post caption (1–2 sentences, makes people want to watch, no spoilers). tags = 5 Thai/English hashtags without #. Return ONLY JSON {"hook":"","picks":[0],"end":"","caption":"","tags":[""]}`, { temperature: 0.8 });
      const picks = (Array.isArray(o.picks) ? o.picks : []).map(Number).filter((i) => cues[i]).slice(0, 8);
      if (picks.length < 3) throw Object.assign(new Error('AI เลือกฉากไม่ครบ ลองใหม่'), { status: 502 });
      const plan = cleanPlan({ hook: o.hook, end: o.end, caption: o.caption, tags: o.tags, clips: picks.map((i) => { const c = cues[i]; const a = Math.max(0, c.a - 0.15); return { a, b: Math.min(dur, Math.max(c.b + 0.15, a + 1), a + 3.2), t: c.t }; }) }, dur);
      const k = key(x.it.id, x.E.id); writeJ(metaF(k), { ...readJ(metaF(k), {}), plan, at: Date.now() });
      res.json(await view(x.it, x.E.id));
    } catch (e) { log('teaser plan', String(e.message).slice(0, 160)); res.status(e.status || 502).json({ error: e.status ? e.message : 'AI วางแผนทีเซอร์ไม่สำเร็จ ลองใหม่' }); }
  }));
  app.put('/api/teaser/:itemId/:epId/plan', auth, admin(async (req, res) => {
    const x = await load(req, res); if (!x) return; const s = srcOf(x.it.id, x.E.id); if (!s) return res.status(400).json({ error: 'ยังไม่มีคลิป EP' });
    const k = key(x.it.id, x.E.id); writeJ(metaF(k), { ...readJ(metaF(k), {}), plan: cleanPlan(req.body?.plan || {}, await secsOf(s.mp4)), at: Date.now() });
    res.json(await view(x.it, x.E.id));
  }));
  async function render(k, s, P) {
    const st = { status: 'working', at: Date.now() }; JOB.set(k, st);
    const tmp = path.join(ROOT, `_${k}-${crypto.randomBytes(3).toString('hex')}`); fs.mkdirSync(tmp, { recursive: true });
    try {
      const segs = []; const times = []; let t = HOOK;
      // การ์ดเปิด: เฟรมแรกของช่วงแรก เบลอ+มืด
      const card = async (at, dur, out) => ff(['-ss', String(at), '-i', s.mp4, '-frames:v', '1', '-vf', `${FIT},boxblur=18:2,eq=brightness=-0.28`, path.join(tmp, 'f.png')]).then(() => ff(['-loop', '1', '-framerate', String(FPS), '-i', path.join(tmp, 'f.png'), '-f', 'lavfi', '-t', String(dur), '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(dur), '-vf', `format=yuv420p,fade=t=in:st=0:d=0.25`, ...ENC, ...AENC, '-shortest', out]));
      const hook = path.join(tmp, 's00.mp4'); await card(P.clips[0].a, HOOK, hook); segs.push(hook);
      for (const [i, c] of P.clips.entries()) {
        const d = r2(c.b - c.a); const out = path.join(tmp, `s${String(i + 1).padStart(2, '0')}.mp4`);
        await ff(['-ss', String(c.a), '-i', s.mp4, '-t', String(d), '-filter_complex', `[0:v]${FIT},fade=t=in:st=0:d=${XF},fade=t=out:st=${Math.max(0, d - XF).toFixed(2)}:d=${XF}[v];[0:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=in:st=0:d=${XF},afade=t=out:st=${Math.max(0, d - XF).toFixed(2)}:d=${XF},apad=whole_dur=${d}[a]`, '-map', '[v]', '-map', '[a]', '-t', String(d), ...ENC, ...AENC, out]);
        segs.push(out); times.push(t); t += d;
      }
      const last = P.clips[P.clips.length - 1]; const endc = path.join(tmp, 's99.mp4'); await card(Math.max(0, last.b - 0.2), END, endc); segs.push(endc);
      const total = r2(t + END);
      const list = path.join(tmp, 'list.txt'); fs.writeFileSync(list, segs.map((f) => `file '${f}'`).join('\n'));
      const body = path.join(tmp, 'body.mp4'); await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', body]);
      const ass = path.join(tmp, 't.ass'); fs.writeFileSync(ass, assOf(P, times, total));
      const name = `teaser-${k}-${crypto.randomBytes(3).toString('hex')}.mp4`; const out = path.join(ROOT, name);
      await ff(['-i', body, '-vf', `ass='${escF(ass)}',fade=t=out:st=${(total - 0.4).toFixed(2)}:d=0.4`, '-af', `loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st=${(total - 0.5).toFixed(2)}:d=0.5`, ...ENC, ...AENC, '-movflags', '+faststart', out]);
      const m = readJ(metaF(k), {}); if (m.out?.f && m.out.f !== name) fs.rm(path.join(ROOT, m.out.f), { force: true }, () => {});
      writeJ(metaF(k), { ...m, out: { f: name, sec: total, at: Date.now() } });
      Object.assign(st, { status: 'done' });
    } catch (e) { Object.assign(st, { status: 'error', error: clean(e.message, 300) }); log('teaser render', k, String(e.message).slice(0, 200)); }
    finally { fs.rm(tmp, { recursive: true, force: true }, () => {}); }
  }
  app.post('/api/teaser/:itemId/:epId/render', auth, admin(async (req, res) => {
    const x = await load(req, res); if (!x) return; const k = key(x.it.id, x.E.id);
    const s = srcOf(x.it.id, x.E.id); const m = readJ(metaF(k), {}); if (!s || !m.plan?.clips?.length) return res.status(400).json({ error: 'ยังไม่มีแผนทีเซอร์ · กด ✨ ให้ AI เลือกฉากก่อน' });
    if (JOB.get(k)?.status === 'working') return res.json(await view(x.it, x.E.id));
    render(k, s, m.plan); res.json(await view(x.it, x.E.id));
  }));
  app.get('/api/teaser/:itemId/:epId/file/:f', auth, admin(async (req, res) => {
    const x = await load(req, res); if (!x) return; const k = key(x.it.id, x.E.id);
    if (!new RegExp(`^teaser-${k}-[0-9a-f]{6}\\.mp4$`).test(req.params.f)) return res.status(404).end();
    const f = path.join(ROOT, req.params.f); if (!fs.existsSync(f)) return res.status(404).end();
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="teaser-${k}.mp4"`);
    res.sendFile(f);
  }));
}
