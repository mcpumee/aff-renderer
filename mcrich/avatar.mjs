// 🧑‍🎤 รีวิวอวตาร (เฉพาะแอดมิน) — คลิปรีวิวที่ถ่ายเอง → อวตาร + ฉากใหม่ บน ComfyUI (Runpod) → ต่อคลิป + เสียง + ซับ บนเซิร์ฟเวอร์นี้ → Drive
//
// 1) อัปคลิป (≤180 วิ, ≤200MB) + เลือกอวตาร → ตัดเฟรมแรก
// 2) Qwen Image 2.1 Edit: เฟรมแรก (image1) + อวตาร (image2) + พรอมต์ที่แอดมินแก้เอง → รูปอวตารในฉากใหม่ (เลือกเอง 1 รูป)
// 3) ตัดคลิปเป็นท่อน 16fps ท่อนละ 77 เฟรม (4n+1) → ส่ง workflow Wan 2.2 Animate ทีละท่อน (pod ปิด = รอคิว ส่งเองเมื่อ pod เปิด)
// 4) ครบทุกท่อน → ต่อคลิป + เสียง (จริง หรือ ElevenLabs Voice Changer) + ซับไทย (Gemini) + ป้าย "สร้างด้วย AI" + เพลง (ถ้าอัป)
// 5) ขึ้น Drive: McRich-Studio/review/<slug>/<slug>-final.mp4 + .srt
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { execFile } from 'node:child_process';
import * as V from './video.mjs';
import { qwenGraph } from './comfy.mjs';
import { srtOf } from './assemble.mjs';
import { addHdSource } from './hd.mjs';
import { toSlug } from './drama.mjs';
import { addWorkSource, safeName, DRIVE_ROOT } from './works.mjs';
import { hdFileFor } from './hd.mjs';

export const FPS = 16;                                   // Wan 2.2 Animate
export const CHUNK = Math.max(17, Math.min(161, Number(process.env.AVR_CHUNK_FRAMES) || 77));
export const MAX_SEC = 180;
export const LABEL = process.env.AVR_AI_LABEL || 'สร้างด้วย AI';
export const DEF_PROMPT = 'Replace the person in image1 with the character from image2: same face, hairstyle, skin tone, body shape and outfit as image2. '
  + 'Keep exactly the same pose, hand positions, the product being held, camera angle and framing as image1. '
  + 'Change the background to: a bright, clean, modern living room with soft daylight. '
  + 'Photorealistic, natural lighting that matches the new background, sharp focus, no text, no watermark.';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
const sh = (bin, args, timeout = 900000) => new Promise((ok, no) => execFile(bin, args, { timeout, maxBuffer: 16 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : ok(String(out)))));
const ff = (args, t) => sh('ffmpeg', ['-v', 'error', '-y', ...args], t);

// ---------- ฟังก์ชันล้วน (ทดสอบได้) ----------
/** แบ่งเฟรมทั้งหมดเป็นท่อนติดกัน ท่อนละ ≤ size เฟรม · ทุกท่อนยาว 4n+1 (ข้อกำหนดของ Wan) · เศษท้าย <5 เฟรมตัดทิ้ง */
export function planChunks(total, size = CHUNK) {
  const out = []; let start = 0;
  while (total - start >= 5) {
    let n = Math.min(size, total - start); n = Math.floor((n - 1) / 4) * 4 + 1;
    out.push({ i: out.length + 1, start, frames: n }); start += n;
  }
  return out;
}
/** ตั้งจำนวนเฟรมในโหนด Animate (ช่อง length / num_frames) · คืนจำนวนช่องที่ตั้ง */
export function setFrames(api, frames) {
  let k = 0;
  for (const n of Object.values(api || {})) {
    if (!/Animate/i.test(n?.class_type || '')) continue;
    for (const key of ['length', 'num_frames', 'frame_count']) if (typeof n.inputs?.[key] === 'number') { n.inputs[key] = frames; k++; }
  }
  return k;
}
/** หาช่องวิดีโอ/ภาพอ้างอิงของ workflow (inputs จาก detectInputs) */
export function wfSlots(w) {
  const ins = w?.inputs || [];
  const video = ins.find((x) => x.kind === 'video');
  const imgs = ins.filter((x) => x.kind === 'image');
  const image = imgs.find((x) => /ref|อ้างอิง|character|ตัวละคร/i.test(x.title)) || imgs[0];
  return { video: video?.key || '', image: image?.key || '', ok: !!(video && image), images: imgs.length };
}
const WORDS = new Intl.Segmenter('th', { granularity: 'word' });
const CHARS = new Intl.Segmenter('th', { granularity: 'grapheme' });
/** ซับไทย: ตัดท่อนยาวเกินให้สั้นลง (libass ตัดบรรทัดภาษาไทยไม่ได้เพราะไม่มีเว้นวรรค) */
export function cuesOf(segs, maxChars = 22) {
  const out = [];
  for (const g of segs || []) {
    const t = String(g.text || '').trim(); if (!t || !(g.end > g.start)) continue;
    // ตัดตามคำไทย (Intl.Segmenter) ไม่ให้สระ/วรรณยุกต์หลุดจากตัวอักษร · นับความยาวเป็นกลุ่มอักษร
    const words = [...WORDS.segment(t)].map((x) => x.segment);
    const len = (s) => [...CHARS.segment(s)].length;
    const fixed = []; let cur = '';
    for (const w of words) { if (cur.trim() && len(cur + w) > maxChars) { fixed.push(cur.trim()); cur = w.trimStart(); } else cur += w; }
    if (cur.trim()) { if (fixed.length && len(cur.trim()) <= 4) fixed[fixed.length - 1] += cur.trim(); else fixed.push(cur.trim()); } // คำท้ายสั้นๆ ต่อท้ายบรรทัดก่อน
    const dur = g.end - g.start; const tot = fixed.reduce((a, p) => a + p.length, 0) || 1; let a = g.start;
    for (const p of fixed) { const b = a + (dur * p.length) / tot; out.push({ a, b, t: p }); a = b; }
  }
  return out;
}
// ฟอนต์ไทยสำหรับป้าย AI (คอนเทนเนอร์ติดตั้ง fonts-thai-tlwg) · หาครั้งเดียว
let FONT = null;
const fontFile = () => {
  if (FONT !== null) return FONT;
  const all = []; const walk = (d, k = 0) => { if (k > 4) return; let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f, k + 1); else if (/\.(otf|ttf)$/i.test(e.name)) all.push(f); } };
  walk('/usr/share/fonts');
  FONT = ['Garuda-Bold', 'Loma-Bold', 'NotoSansThai-Bold', 'Sarabun-Bold', 'Garuda', 'Loma'].map((n) => all.find((f) => path.basename(f).replace(/\.(otf|ttf)$/i, '') === n)).find(Boolean) || all.find((f) => /thai|tlwg/i.test(f)) || '';
  return FONT;
};
const escF = (s) => String(s).replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");

export function registerAvatarReview(app, { q, auth, wrap, log, DATA_DIR, comfy, drama }) {
  const ROOT = path.join(DATA_DIR, 'avr'); const TMP = path.join(ROOT, '_tmp'); fs.mkdirSync(TMP, { recursive: true });
  const CFG = path.join(ROOT, 'config.json'); const cfg = () => readJ(CFG, {}) || {};
  const AV_DIR = path.join(DATA_DIR, 'avatars');
  const dirOf = (id) => path.join(ROOT, id);
  const metaF = (id) => path.join(dirOf(id), 'meta.json');
  const get = (id) => (/^[a-f0-9]{10}$/.test(id || '') ? readJ(metaF(id)) : null);
  // 🗂️ ผลงาน: คลิปรีวิวอวตารที่ต่อเสร็จ → Drive ผลงาน/รีวิว/
  addWorkSource(async (uid) => list().filter((m) => Number(m.uid) === Number(uid) && m.final).map((m) => {
    const f = path.join(dirOf(m.id), 'final.mp4'); const nm = safeName(m.slug || m.id, 60); const hd = hdFileFor(f);
    const files = [{ k: 'main', label: 'คลิป', path: f, name: `${nm}.mp4` }, ...(hd ? [{ k: 'hd', label: 'HD 1080p', path: hd, name: `${nm}_1080p.mp4`, hd: true }] : []), ...(m.final.srt ? [{ k: 'srt', label: 'ซับ .srt', path: path.join(dirOf(m.id), 'final.srt'), name: `${nm}.srt` }] : [])];
    return { key: `review:${m.id}`, type: 'review', title: `รีวิว · ${m.slug || m.id}`, at: m.final.at || m.at, dur: m.final.sec, dir: `${DRIVE_ROOT}/รีวิว`, files, page: '#prompts?tab=avatar' };
  }));
  // ⬆️ HD คลิปรีวิวอวตารที่เสร็จ
  addHdSource('avr', async (_uid, id) => { const m = get(id); return m ? { file: path.join(dirOf(m.id), 'final.mp4'), label: `รีวิวอวตาร · ${m.slug || m.id}` } : null; });
  const save = (m) => writeJ(metaF(m.id), m);
  const admin = (fn) => wrap(async (req, res) => { if (!(await comfy.isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const up = multer({ dest: TMP, limits: { fileSize: 200 * 1024 * 1024, files: 3 } });
  const vids = { has: (id) => V.EL_VOICES.some((v) => v.id === id) }; // เสียงไทยในบัญชี (อัปเดตเอง)
  const list = () => fs.readdirSync(ROOT).filter((d) => /^[a-f0-9]{10}$/.test(d)).map(get).filter(Boolean).sort((a, b) => b.at - a.at);

  // สถานะรวม (คำนวณจากงานบน ComfyUI ทุกครั้ง)
  function view(m) {
    const refs = (m.refJobs || []).map((id) => comfy.jobGet(id)).filter(Boolean).map((j) => ({ id: j.id, status: j.status, error: j.error || '', why: j.status === 'waiting' ? j.why || '' : '', imgs: (j.outputs || []).filter((o) => o.kind === 'image').map((o) => ({ f: o.f, url: `api/comfy/out/${j.id}/${o.f}` })) }));
    const chunks = (m.chunks || []).map((c) => { const j = c.job ? comfy.jobGet(c.job) : null; return { i: c.i, frames: c.frames, job: c.job || '', status: j?.status || (c.job ? 'lost' : 'new'), error: j?.error || '', queue: j?.queue ?? null }; });
    const n = chunks.length, done = chunks.filter((c) => c.status === 'done').length, bad = chunks.filter((c) => c.status === 'error' || c.status === 'lost').length;
    return { id: m.id, title: m.title, slug: m.slug, at: m.at, sec: m.sec, avatar: m.avatar, voice: m.voice || '', subs: m.subs !== false, music: !!m.music, prompt: m.prompt || DEF_PROMPT,
      first: `api/avr/${m.id}/f/first.png`, avatarImg: `api/avr/${m.id}/f/avatar.png`, refs, ref: m.ref || null, refUrl: m.ref ? `api/avr/${m.id}/f/ref.png?v=${m.ref.at}` : '',
      chunks, progress: { n, done, bad }, ...(m.step === 'finish' && !busy.has(m.id) ? { step: 'error', error: 'การต่อคลิปค้าง (เซิร์ฟเวอร์รีสตาร์ท?) · กด 🎞️ ต่อคลิป อีกครั้ง' } : { step: m.step, error: m.error || '' }), final: m.final ? { url: `api/avr/${m.id}/f/final.mp4?v=${m.final.ver}`, srt: m.final.srt ? `api/avr/${m.id}/f/final.srt?v=${m.final.ver}` : '', sec: m.final.sec, at: m.final.at } : null };
  }

  // ---------- 1) สร้างงาน ----------
  app.get('/api/avr', auth, admin(async (_req, res) => {
    await V.refreshElVoices();
    const wfs = comfy.wfList().map((w) => ({ id: w.id, name: w.name, ...wfSlots(w) }));
    res.json({ items: list().map(view), wfs, wf: cfg().wf || '', voices: V.premiumReady() ? V.EL_VOICES.map((v) => ({ id: v.id, label: v.label })) : [], chunk: CHUNK, fps: FPS, maxSec: MAX_SEC, defPrompt: DEF_PROMPT });
  }));
  app.put('/api/avr/config', auth, admin(async (req, res) => {
    const w = comfy.wfGet(req.body?.wf); if (!w) return res.status(404).json({ error: 'ไม่พบ workflow' });
    const s = wfSlots(w); if (!s.ok) return res.status(400).json({ error: 'workflow นี้ไม่มีช่องวิดีโอ (Load Video) หรือช่องภาพ (Load Image)' });
    writeJ(CFG, { ...cfg(), wf: w.id }); res.json({ ok: true, slots: s });
  }));
  app.post('/api/avr', auth, up.fields([{ name: 'video', maxCount: 1 }, { name: 'music', maxCount: 1 }]), admin(async (req, res) => {
    const vf = req.files?.video?.[0]; const mf = req.files?.music?.[0];
    const id = crypto.randomBytes(5).toString('hex'); const D = dirOf(id);
    try {
      if (!vf) return res.status(400).json({ error: 'ยังไม่ได้เลือกคลิป' });
      let b = {}; try { b = JSON.parse(req.body?.data || '{}'); } catch {}
      const p = await V.probe(vf.path);
      if (!p.hasVideo) return res.status(400).json({ error: 'ไฟล์นี้ไม่มีภาพวิดีโอ' });
      if (p.sec > MAX_SEC + 1) return res.status(400).json({ error: `คลิปยาว ${Math.round(p.sec)} วิ · ได้ไม่เกิน ${MAX_SEC} วิ` });
      // อวตาร: จากหน้า อวตาร (av) หรือคลังตัวละคร (pose)
      const a = b.avatar || {}; let avFile = null; let avatar = null;
      if (a.t === 'av') {
        const r = (await q('SELECT id, name, file FROM avatars WHERE id=$1 AND user_id=$2', [Number(a.id) || 0, req.uid])).rows[0];
        const f = r && path.join(AV_DIR, path.basename(r.file)); if (f && fs.existsSync(f)) { avFile = f; avatar = { t: 'av', id: Number(r.id), name: r.name || `อวตาร ${r.id}` }; }
      } else if (a.t === 'pose') {
        const x = drama?.poseExact?.(req.uid, String(a.slug || ''), String(a.id || '')); if (x) { avFile = x.file; avatar = { t: 'pose', slug: String(a.slug), id: String(a.id), name: clean(a.name, 40) || String(a.slug) }; }
      }
      if (!avFile) return res.status(400).json({ error: 'ยังไม่ได้เลือกอวตาร' });
      fs.mkdirSync(D, { recursive: true });
      const src = path.join(D, `src${path.extname(vf.originalname || '').toLowerCase() || '.mp4'}`); V.moveFile(vf.path, src);
      await ff(['-i', avFile, '-frames:v', '1', path.join(D, 'avatar.png')], 60000);
      await ff(['-i', src, '-vf', 'scale=w=\'if(gte(ih,iw),-2,1280)\':h=\'if(gte(ih,iw),1280,-2)\'', '-frames:v', '1', path.join(D, 'first.png')], 60000);
      if (mf) V.moveFile(mf.path, path.join(D, 'music.mp3'));
      const title = clean(b.title, 60) || `รีวิว ${new Date().toLocaleDateString('th-TH')}`;
      const m = { id, uid: req.uid, title, slug: toSlug(b.slug || '') || `rv${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${id.slice(0, 4)}`, at: Date.now(), sec: Math.round(p.sec * 10) / 10, src: path.basename(src), avatar,
        voice: vids.has(b.voice) ? b.voice : '', subs: b.subs !== false, music: !!mf, prompt: DEF_PROMPT, refJobs: [], ref: null, chunks: [], step: 'ref' };
      save(m); log('avr new', id, m.sec, avatar.name);
      res.json({ item: view(m) });
    } catch (e) { fs.rmSync(D, { recursive: true, force: true }); res.status(500).json({ error: e.message }); }
    finally { for (const f of [vf, mf]) if (f) fs.rm(f.path, { force: true }, () => {}); }
  }));
  app.get('/api/avr/:id/f/:name', auth, admin(async (req, res) => {
    const m = get(req.params.id); const n = String(req.params.name);
    if (!m || !['first.png', 'avatar.png', 'ref.png', 'final.mp4', 'final.srt'].includes(n)) return res.status(404).end();
    const f = path.join(dirOf(m.id), n); if (!fs.existsSync(f)) return res.status(404).end();
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="${m.slug}-${n.replace('final', 'final')}"`);
    res.sendFile(f);
  }));
  app.patch('/api/avr/:id', auth, admin(async (req, res) => {
    const m = get(req.params.id); if (!m) return res.status(404).json({ error: 'ไม่พบงาน' }); const b = req.body || {};
    if (b.title !== undefined) m.title = clean(b.title, 60) || m.title;
    if (b.voice !== undefined) m.voice = vids.has(b.voice) ? b.voice : '';
    if (b.subs !== undefined) m.subs = !!b.subs;
    save(m); res.json({ item: view(m) });
  }));
  app.delete('/api/avr/:id', auth, admin(async (req, res) => {
    const m = get(req.params.id); if (m) fs.rmSync(dirOf(m.id), { recursive: true, force: true }); res.json({ ok: true });
  }));

  // ---------- 2) รูปอวตารในฉากใหม่ (Qwen Edit) · ส่งพรอมต์ตามที่แก้ทุกตัวอักษร ----------
  app.post('/api/avr/:id/refgen', auth, admin(async (req, res) => {
    const m = get(req.params.id); if (!m) return res.status(404).json({ error: 'ไม่พบงาน' });
    const prompt = String(req.body?.prompt ?? '').slice(0, 8000); if (!prompt.trim()) return res.status(400).json({ error: 'ยังไม่มีพรอมต์' });
    const count = Math.max(1, Math.min(4, Math.round(Number(req.body?.count) || 2)));
    const sub = `mcrich/avr/${m.id}`;
    const api = qwenGraph({ prompt, refs: [`${sub}/first.png`, `${sub}/avatar.png`], ratio: '9:16', batch: count, seed: Math.floor(Math.random() * 2 ** 48), prefix: `${sub}/ref` });
    const job = await comfy.submitOrWait({ w: { id: 'imagine', name: '🧑‍🎤 รูปอวตาร+ฉาก (Qwen Edit)', api, inputs: [] }, uploads: [{ path: path.join(dirOf(m.id), 'first.png'), as: 'first.png', sub }, { path: path.join(dirOf(m.id), 'avatar.png'), as: 'avatar.png', sub }], ref: { kind: 'avr-ref', avr: m.id }, label: `รีวิวอวตาร: ${m.title}`, uid: req.uid });
    m.prompt = prompt; m.refJobs = [job.id, ...(m.refJobs || [])].slice(0, 12); save(m);
    res.json({ item: view(m), waiting: job.status === 'waiting' });
  }));
  app.post('/api/avr/:id/ref', auth, admin(async (req, res) => {
    const m = get(req.params.id); if (!m) return res.status(404).json({ error: 'ไม่พบงาน' });
    const j = (m.refJobs || []).includes(req.body?.job) ? comfy.jobGet(req.body.job) : null;
    const o = j && (j.outputs || []).find((x) => x.f === req.body?.f && x.kind === 'image'); const f = o && comfy.outFile(j, o.f);
    if (!f || !fs.existsSync(f)) return res.status(400).json({ error: 'ไม่พบรูปนี้' });
    await ff(['-i', f, '-frames:v', '1', path.join(dirOf(m.id), 'ref.png')], 60000);
    m.ref = { job: j.id, f: o.f, at: Date.now() }; if (m.step === 'ref') m.step = 'ready'; save(m);
    res.json({ item: view(m) });
  }));

  // ---------- 3) ตัดท่อน + ส่ง Wan Animate ----------
  async function prep(m) {
    const D = dirOf(m.id); const norm = path.join(D, 'norm.mp4');
    if (!fs.existsSync(norm)) await ff(['-i', path.join(D, m.src), '-an', '-vf', `fps=${FPS},scale=w='if(gte(ih,iw),-2,1280)':h='if(gte(ih,iw),1280,-2)',setsar=1`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', norm]);
    const total = Number(String(await sh('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', norm], 60000)).trim()) || 0;
    const plan = planChunks(total);
    if (!plan.length) throw new Error('คลิปสั้นเกินไป');
    fs.mkdirSync(path.join(D, 'chunks'), { recursive: true });
    for (const c of plan) {
      const f = path.join(D, 'chunks', `c${String(c.i).padStart(3, '0')}.mp4`);
      if (!fs.existsSync(f)) await ff(['-i', norm, '-vf', `select='between(n\\,${c.start}\\,${c.start + c.frames - 1})',setpts=N/${FPS}/TB`, '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', f]);
    }
    return plan;
  }
  async function sendChunk(m, w, c, uid) {
    const s = wfSlots(w); const sub = `mcrich/avr/${m.id}`; const name = `c${String(c.i).padStart(3, '0')}`;
    const api = JSON.parse(JSON.stringify(w.api)); setFrames(api, c.frames);
    const job = await comfy.submitOrWait({ w: { ...w, api }, files: { [s.video]: { path: path.join(dirOf(m.id), 'chunks', `${name}.mp4`), as: `${name}.mp4`, sub }, [s.image]: { path: path.join(dirOf(m.id), 'ref.png'), as: 'ref.png', sub } },
      prefix: `${sub}/${name}`, ref: { kind: 'avr-chunk', avr: m.id, i: c.i }, label: `รีวิวอวตาร: ${m.title} ท่อน ${c.i}`, uid });
    c.job = job.id; return job;
  }
  app.post('/api/avr/:id/start', auth, admin(async (req, res) => {
    const m = get(req.params.id); if (!m) return res.status(404).json({ error: 'ไม่พบงาน' });
    if (!m.ref) return res.status(400).json({ error: 'ยังไม่ได้เลือกรูปอวตารในฉาก' });
    const w = comfy.wfGet(req.body?.wf || cfg().wf); if (!w) return res.status(400).json({ error: 'ยังไม่ได้เลือก workflow Wan Animate (อัปที่แท็บ ComfyUI ก่อน)' });
    if (!wfSlots(w).ok) return res.status(400).json({ error: 'workflow นี้ไม่มีช่องวิดีโอ (Load Video) หรือช่องภาพ (Load Image)' });
    writeJ(CFG, { ...cfg(), wf: w.id });
    // ส่งใหม่เฉพาะท่อนที่ยังไม่สำเร็จ (กดซ้ำได้ ไม่ทำท่อนที่เสร็จแล้วซ้ำ) · เปลี่ยนรูป ref แล้วอยากทำใหม่ทั้งหมด → all=1
    const plan = m.chunks?.length ? m.chunks : await prep(m);
    let sent = 0, waiting = 0;
    for (const c of plan) {
      const j = c.job ? comfy.jobGet(c.job) : null;
      if (!req.body?.all && j && ['done', 'queued', 'running', 'waiting'].includes(j.status)) continue;
      const nj = await sendChunk(m, w, c, req.uid); sent++; if (nj.status === 'waiting') waiting++;
    }
    m.chunks = plan; m.wf = w.id; m.step = 'animate'; m.error = ''; delete m.final; save(m);
    log('avr start', m.id, `${sent}/${plan.length} ท่อน`);
    res.json({ item: view(m), sent, waiting });
  }));

  // ---------- 4) ต่อคลิป ----------
  const busy = new Set();
  async function finish(m) {
    if (busy.has(m.id)) return; busy.add(m.id);
    const D = dirOf(m.id); const W = path.join(D, 'work'); fs.mkdirSync(W, { recursive: true });
    try {
      m.step = 'finish'; m.error = ''; save(m);
      const vids = [];
      for (const c of m.chunks) {
        const j = comfy.jobGet(c.job); const o = j?.status === 'done' && (j.outputs || []).find((x) => x.kind === 'video');
        const f = o && comfy.outFile(j, o.f); if (!f || !fs.existsSync(f)) throw new Error(`ไม่มีผลของท่อน ${c.i}`); vids.push(f);
      }
      // 1. ต่อภาพ (ขนาดเท่าท่อนแรก, 16fps)
      const wh = String(await sh('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', vids[0]], 30000)).trim().split(',').map(Number);
      const [w, h] = [wh[0] - (wh[0] % 2), wh[1] - (wh[1] % 2)];
      const joined = path.join(W, 'joined.mp4');
      const fc = vids.map((_, i) => `[${i}:v]scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,fps=${FPS},setsar=1,format=yuv420p[v${i}]`).join(';') + `;${vids.map((_, i) => `[v${i}]`).join('')}concat=n=${vids.length}:v=1:a=0[v]`;
      await ff([...vids.flatMap((f) => ['-i', f]), '-filter_complex', fc, '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', joined]);
      // 2. เสียง: ต้นฉบับ → (ElevenLabs Voice Changer)
      const src = path.join(D, m.src); const wav = path.join(W, 'audio.wav');
      await ff(['-i', src, '-vn', '-ac', '1', '-ar', '44100', wav], 120000);
      let voice = wav;
      if (m.voice) {
        const fd = new FormData(); fd.append('audio', new Blob([fs.readFileSync(wav)], { type: 'audio/wav' }), 'audio.wav'); fd.append('model_id', process.env.ELEVENLABS_STS_MODEL || 'eleven_multilingual_sts_v2');
        const r = await fetch(`${(process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '')}/v1/speech-to-speech/${encodeURIComponent(m.voice)}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY || '' }, body: fd, signal: AbortSignal.timeout(300000) });
        if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`เปลี่ยนเสียง ElevenLabs ไม่สำเร็จ (${r.status}) ${clean(t, 160)}`); }
        voice = path.join(W, 'voice.mp3'); fs.writeFileSync(voice, Buffer.from(await r.arrayBuffer()));
      }
      // 3. ซับไทยจากเสียงจริง (ฟังชัดกว่า · เวลาเดียวกัน)
      const srt = path.join(D, 'final.srt'); fs.rmSync(srt, { force: true });
      let vf = '[0:v]null';
      if (m.subs) {
        const segs = await V.transcribe(await V.extractAudio(src), '', m.sec);
        const cues = cuesOf(segs); if (cues.length) {
          fs.writeFileSync(srt, srtOf(cues));
          const fs_ = Math.round(h / 1280 * 15);
          vf += `,subtitles='${escF(srt)}':force_style='FontName=Garuda,Bold=1,FontSize=${fs_},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=${Math.round(h / 1280 * 55)}'`;
        }
      }
      const font = fontFile();
      vf += `,drawtext=${font ? `fontfile='${escF(font)}'` : "font='Garuda'"}:text='${escF(LABEL)}':fontsize=${Math.round(h / 1280 * 30)}:fontcolor=white@0.9:box=1:boxcolor=black@0.35:boxborderw=8:x=w-tw-${Math.round(w * 0.03)}:y=${Math.round(h * 0.02)}[v]`;
      // 4. ประกอบ (+ เพลงเบาๆ ถ้าอัปมา)
      const music = m.music && fs.existsSync(path.join(D, 'music.mp3')) ? path.join(D, 'music.mp3') : '';
      const out = path.join(W, 'final.mp4');
      const args = ['-i', joined, '-i', voice, ...(music ? ['-stream_loop', '-1', '-i', music] : []), '-filter_complex',
        music ? `${vf};[2:a]volume=0.12[m];[1:a][m]amix=inputs=2:duration=first:normalize=0[a]` : `${vf};[1:a]anull[a]`,
        '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out];
      await ff(args);
      V.moveFile(out, path.join(D, 'final.mp4'));
      const pr = await V.probe(path.join(D, 'final.mp4'));
      m.final = { ver: crypto.randomBytes(4).toString('hex'), sec: Math.round(pr.sec * 10) / 10, at: Date.now(), srt: fs.existsSync(srt) };
      m.step = 'done'; save(m); log('avr done', m.id, m.final.sec);
      drama?.touch?.(m.uid, 3000); // ขึ้น Drive
    } catch (e) { m.step = 'error'; m.error = clean(e.message, 300); save(m); log('avr finish fail', m.id, m.error); }
    finally { busy.delete(m.id); fs.rmSync(W, { recursive: true, force: true }); }
  }
  app.post('/api/avr/:id/finish', auth, admin(async (req, res) => {
    const m = get(req.params.id); if (!m) return res.status(404).json({ error: 'ไม่พบงาน' });
    const v = view(m); if (!v.progress.n || v.progress.done < v.progress.n) return res.status(400).json({ error: `ยังทำไม่ครบ (${v.progress.done}/${v.progress.n} ท่อน)` });
    finish(m); res.json({ item: view({ ...m, step: 'finish' }) });
  }));
  // ท่อนเสร็จครบ → ต่อเอง · ท่อนล้ม → ขึ้นสถานะให้กดส่งใหม่
  comfy.onDone(async (j) => {
    if (j.ref?.kind !== 'avr-chunk') return;
    const m = get(j.ref.avr); if (!m || m.step !== 'animate') return;
    if (j.status === 'error') { m.error = `ท่อน ${j.ref.i}: ${j.error || 'ไม่สำเร็จ'}`; save(m); return; }
    const v = view(m); if (v.progress.n && v.progress.done === v.progress.n) finish(m);
  });

  // ---------- 5) Drive: McRich-Studio/review/<slug>/ ----------
  drama?.addSource?.((uid, want) => {
    for (const m of list()) {
      if (Number(m.uid) !== Number(uid) || !m.final) continue;
      const dir = `review/${m.slug}`; const D = dirOf(m.id);
      want.set(`avr:${m.id}`, { dir, name: `${m.slug}-final.mp4`, ver: m.final.ver, load: () => (fs.existsSync(path.join(D, 'final.mp4')) ? fs.readFileSync(path.join(D, 'final.mp4')) : null) });
      if (m.final.srt) want.set(`avrs:${m.id}`, { dir, name: `${m.slug}-final.srt`, ver: m.final.ver, load: () => (fs.existsSync(path.join(D, 'final.srt')) ? fs.readFileSync(path.join(D, 'final.srt')) : null) });
    }
  });
  return { list };
}
