// 🕺 คลิปเทรนด์ (แอดมิน): ให้ตัวละครละครเต้นตามมีม / ลิปซิงก์เสียงเทรนด์ · ทำบน pod (ComfyUI) · ต่อ/ประกอบบนเซิร์ฟเวอร์ (ffmpeg)
// คลิปต้นฉบับ: อัปไฟล์ หรือวางลิงก์ (TikTok/IG/FB/YouTube ผ่าน ScrapeCreators) → ตัดช่วง → เลือกตัวละคร 1–2 ตัว → เลือกแบบ
// - dance  เต้นตาม (Wan Animate 2: ภาพตัวละคร + คลิปต้นฉบับ) · 2 ตัว = เต้นท่าเดียวกันคู่กัน (ซ้าย-ขวา)
// - replace แทนคนในคลิป (Wan 2.2 Animate โหมด Mix) · ตัวเดียว
// - lipsync ลิปซิงก์เสียงในคลิป (InfiniteTalk = workflow คลิปพูด) · 2 ตัว = สลับกันร้องตามจุดตัด
// - music  เต้นจากเพลงในคลิป (Wan Dancer: ภาพ + เสียง) · 2 ตัว = ซ้าย-ขวา
// ผลลัพธ์: คลิป 9:16 แบบมีเสียง (ไว้ดู/ตั้งจังหวะ) + แบบไม่มีเสียง (ไว้โพสต์แล้วใส่เสียงเทรนด์ในแอป กันโดนเคลมลิขสิทธิ์) · ใส่แผนโพสต์เป็นคลิปเดี่ยวได้
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { execFile } from 'node:child_process';
import { registerHd } from './hd.mjs';
import { addWorkSource, ym, safeName, DRIVE_ROOT } from './works.mjs';
import { qwenGraph } from './comfy.mjs';

const W0 = 720, H0 = 1280, FPS = 25;
// 🎯 แทนคนในคลิป: ภาพแบบของตัวละครท่าเดียวกับคนในเฟรมแรกของต้นฉบับ (นั่ง/ครึ่งตัว/ถูกบัง) · image1 = ตัวละคร · image2 = เฟรมแรก
export const matchPrompt = (who = '') => `The person from image1 (exact same face, hairstyle, skin tone, body shape and outfit as image1) takes the exact place of ${who ? `the ${who}` : 'the main person'} in image2: same position in the frame, same pose and body posture (sitting if they sit, leaning if they lean), same size, same camera angle and framing as image2. Keep everything else in image2 unchanged: background, furniture, vehicle, objects, other people and lighting. Only one copy of the person from image1, the original person is fully replaced. Photorealistic, natural skin, no text, no watermark.`;
export const MODES = { dance: 'เต้นตาม', replace: 'แทนคนในคลิป', lipsync: 'ลิปซิงก์', music: 'เต้นจากเพลง' };
const ROLE = { dance: 'tdance', replace: 'treplace', music: 'tmusic', lipsync: 'lipsync' };
const SC_API = () => (process.env.SC_API_URL || 'https://api.scrapecreators.com').replace(/\/+$/, '');
const SC_KEY = () => process.env.SCRAPECREATORS_API_KEY || '';
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
const sh = (bin, args, timeout = 600000) => new Promise((ok, no) => execFile(bin, args, { timeout, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : ok(String(out)))));
const ff = (args, t) => sh('ffmpeg', ['-v', 'error', '-y', ...args], t);
async function probe(f) {
  const j = JSON.parse(await sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', f], 30000));
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  return { dur: Number(j.format?.duration) || 0, audio: (j.streams || []).some((s) => s.codec_type === 'audio'), video: !!v, w: v?.width || 0, h: v?.height || 0 };
}
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart'];
const AENC = ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'];
const FIT = (w, h) => `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=${FPS},format=yuv420p`;

// ลิงก์คลิป → URL ไฟล์วิดีโอ (ScrapeCreators) · TikTok: ไม่มีลายน้ำก่อน
const kindOf = (u) => { const h = (() => { try { return new URL(u).hostname; } catch { return ''; } })(); return /tiktok/.test(h) ? 'tiktok' : /instagram/.test(h) ? 'instagram' : /facebook|fb\.watch/.test(h) ? 'facebook' : /youtu/.test(h) ? 'youtube' : ''; };
const SC_EP = { tiktok: '/v2/tiktok/video', instagram: '/v1/instagram/post', facebook: '/v1/facebook/post', youtube: '/v1/youtube/video' };
const PREF = ['download_no_watermark_addr', 'video_url', 'playable_url_quality_hd', 'browser_native_hd_url', 'hd_url', 'playable_url', 'browser_native_sd_url', 'sd_url', 'download_url', 'play_addr', 'url'];
export function findVideoUrl(o) {
  const hits = [];
  const walk = (x, key, depth) => {
    if (!x || depth > 12) return;
    if (typeof x === 'string') { if (/^https:\/\//.test(x) && (/\.mp4(\?|$)/i.test(x) || /video|play|download|mime_type=video/i.test(`${key} ${x}`)) && !/\.(jpe?g|png|webp|heic)(\?|$)/i.test(x)) hits.push({ key, x }); return; }
    if (Array.isArray(x)) { for (const y of x) walk(y, key, depth + 1); return; }
    if (typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, /^url(_list)?$/.test(k) ? key : k, depth + 1);
  };
  walk(o, '', 0);
  hits.sort((a, b) => (PREF.indexOf(a.key) < 0 ? 99 : PREF.indexOf(a.key)) - (PREF.indexOf(b.key) < 0 ? 99 : PREF.indexOf(b.key)));
  return hits[0]?.x || '';
}

// ความยาวสูงสุดที่ workflow ทำได้ (เฟรมใน workflow ÷ fps) · ไม่มีช่อง length = 10 วิ
export const fpsOf = (api) => { for (const n of Object.values(api || {})) { const f = n?.inputs?.fps ?? n?.inputs?.frame_rate; if (/CreateVideo|VHS_VideoCombine/i.test(n?.class_type || '') && typeof f === 'number' && f > 0) return f; } return 16; };
export const LEN_RE = /Animate|Dancer|ImageToVideo|SCAIL|ImageFromBatch/i; // ImageFromBatch = จำนวนเฟรมที่ตัดจากคลิปต้นแบบ (SCAIL-2 แทนคนในคลิป)
export const capOf = (mode, w) => {
  if (mode === 'lipsync') return 15;
  let fr = 0; for (const n of Object.values(w?.api || {})) if (LEN_RE.test(n?.class_type || '') && typeof n.inputs?.length === 'number') fr = Math.max(fr, n.inputs.length);
  return fr ? Math.max(2, Math.floor(((fr - 1) / fpsOf(w.api)) * 10) / 10) : mode === 'music' ? 15 : 10;
};
// ตั้งความยาวใน workflow ให้เท่าช่วงคลิป (4n+1 เฟรม) + จำกัดเฟรมที่โหลดจากวิดีโอ (VHS_LoadVideo)
export const fitLen = (api, secs) => {
  const fps = fpsOf(api); const fr = Math.ceil(Math.ceil(secs * fps) / 4) * 4 + 1;
  for (const n of Object.values(api)) {
    if (LEN_RE.test(n?.class_type || '') && typeof n.inputs?.length === 'number') n.inputs.length = Math.min(n.inputs.length, fr);
    if (/VHS_LoadVideo/i.test(n?.class_type || '')) { if (typeof n.inputs.force_rate === 'number') n.inputs.force_rate = fps; if (typeof n.inputs.frame_load_cap === 'number') n.inputs.frame_load_cap = fr; }
  }
  return api;
};

// 🔗 SCAIL-2 ต่อช่วงยาว: ทำทีละช่วง 81 เฟรม (ก้าว 76) · ช่วงถัดไปยึด 5 เฟรมท้ายของช่วงก่อน (วิธีที่โมเดลฝึกมา) → ต่อกันเนียน ไม่เห็นรอยตัด
export const CHAIN_MAX = 60; // วินาทีสูงสุดของคลิปแบบต่อช่วง
export const scailInfo = (api) => {
  const sc = Object.entries(api || {}).find(([, n]) => /WanSCAILToVideo/i.test(n?.class_type || '') && typeof n.inputs?.previous_frame_count === 'number');
  const fb = Object.entries(api || {}).find(([, n]) => /ImageFromBatch/i.test(n?.class_type || '') && typeof n.inputs?.length === 'number');
  if (!sc || !fb) return null;
  const F = fb[1].inputs.length, P = sc[1].inputs.previous_frame_count; if (!(F > P + 8)) return null;
  return { sc: sc[0], fb: fb[0], F, P, S: F - P };
};
// 🔗 Wan Animate 2 (เต้นตาม) ต่อช่วงยาว: ช่วงละ length เฟรม · ช่วงถัดไปรับเฟรมท้ายของช่วงก่อน (continue_motion 1 เฟรม) และเลื่อนท่าต้นแบบต่อ
// ตามที่โหนดคำนวณ: ช่วง k ≥ 2 ส่ง video_frame_offset = (L−1)(k−1)+1 → โหนดลบ 1 เฟรมที่ซ้อน → เริ่มที่เฟรม (L−1)(k−1) · เฟรมแรกของช่วงซ้ำกับท้ายช่วงก่อน (ตัดทิ้งตอนต่อ)
export const animInfo = (api) => {
  const an = Object.entries(api || {}).find(([, n]) => /^WanAnimate2ToVideo$/.test(n?.class_type || '') && typeof n.inputs?.length === 'number' && typeof n.inputs?.video_frame_offset === 'number');
  if (!an) return null; const F = an[1].inputs.length; if (!(F > 9)) return null;
  return { kind: 'anim', an: an[0], F, P: 1, S: F - 1 };
};
export const chainInfoOf = (api) => scailInfo(api) || animInfo(api);
// 👥 คลิปมีหลายคน: แทนเฉพาะคนที่เลือก คนอื่นอยู่เหมือนเดิม (เดิม object_indices ว่าง = ทุกคนในคลิปถูกแทน แต่ภาพอ้างอิงมีคนเดียว → คนอื่นหาย ตัวตนสลับ)
// target '' = คนที่โผล่ก่อนในช่วงนั้น (ตัวใหญ่สุดถ้าโผล่พร้อมกัน) · 'L1'..'L4' = คนที่ 1–4 นับจากซ้าย
// ⚠️ ทดสอบ 21 ธ.ค.: โหนดเรียง "โผล่ก่อน" มาก่อนขนาด → คลิปมีตัดกล้อง/โคลสอัป เป้าเปลี่ยนคนได้ทุกช่วง (ช่วง 2 ไปแทนอีกคน)
// whoEn = คำบรรยายคนที่จะแทน (อังกฤษ) → ตัวตามคน SAM3 ของคลิปต้นแบบหาเฉพาะคนนั้น 1 คน → เป้าเดิมทุกช่วง
export const scailTarget = (api, target = '', whoEn = '') => {
  const m = /^L([1-4])$/.exec(String(target || '')); const who = String(whoEn || '').trim();
  for (const n of Object.values(api || {})) {
    if (!/^SCAIL2ColoredMask$/.test(n?.class_type || '')) continue;
    if (who) {
      n.inputs.object_indices = '0'; n.inputs.sort_by = 'area';
      const tr = api[n.inputs.driving_track_data?.[0]]; if (tr && typeof tr.inputs?.max_objects === 'number') tr.inputs.max_objects = 1;
      const ce = tr && api[tr.inputs?.conditioning?.[0]]; if (ce && typeof ce.inputs?.text === 'string') ce.inputs.text = who;
    } else { n.inputs.object_indices = m ? String(Number(m[1]) - 1) : '0'; n.inputs.sort_by = m ? 'left_to_right' : 'area'; }
  }
  return api;
};
// 🖼️ คลิปต้นแบบแนวนอน → ทำแนวนอน (เดิมครอปกลางเป็น 9:16 คนขอบภาพหาย ไม่เหมือนต้นฉบับ) · สลับกว้าง/สูงของตัวย่อภาพท่า
const srcOf = (api, ref) => (Array.isArray(ref) ? api[ref[0]] : null);
const intOf = (api, ref) => { let n = srcOf(api, ref); for (let i = 0; n && i < 4; i++) { if (typeof n.inputs?.value === 'number') return n; n = srcOf(api, n.inputs?.['values.a'] ?? n.inputs?.a); } return null; };
export const scailOrient = (api, landscape) => {
  const sc = Object.values(api || {}).find((n) => /WanSCAILToVideo/i.test(n?.class_type || '')); const rz = sc && srcOf(api, sc.inputs?.pose_video);
  if (!rz) return false;
  const wk = Object.keys(rz.inputs).find((k) => /width$/.test(k)), hk = Object.keys(rz.inputs).find((k) => /height$/.test(k)); if (!wk || !hk) return false;
  const w = Array.isArray(rz.inputs[wk]) ? intOf(api, rz.inputs[wk]) : null, h = Array.isArray(rz.inputs[hk]) ? intOf(api, rz.inputs[hk]) : null;
  const wv = w ? w.inputs.value : rz.inputs[wk], hv = h ? h.inputs.value : rz.inputs[hk]; if (typeof wv !== 'number' || typeof hv !== 'number') return false;
  if ((wv > hv) === !!landscape) return true;
  if (w) w.inputs.value = hv; else rz.inputs[wk] = hv; if (h) h.inputs.value = wv; else rz.inputs[hk] = wv;
  return true;
};
// 🖼️ แนวนอน: ภาพอ้างอิงตัวละคร (แนวตั้ง) ต้องเติมขอบดำให้เป็น 16:9 ก่อน · ไม่งั้นโหนดครอปกลางเหลือแถบกลางตัว หน้า/ชุดหาย (ทดสอบ 21 ธ.ค.: ได้ Goku ชุดส้มแทนโย)
// โหมดแทนคนวางตัวละครบนพื้นดำอยู่แล้ว → ขอบดำไม่กระทบ
export const padLandArgs = (src, out) => ['-v', 'error', '-y', '-i', src, '-vf', "pad=w='max(iw,ceil(ih*16/9/2)*2)':h='max(ih,ceil(iw*9/16/2)*2)':x='(ow-iw)/2':y='(oh-ih)/2':color=black", '-frames:v', '1', out];
export const chunkCount = (frames, info) => (frames <= info.F ? 1 : 1 + Math.ceil((frames - info.F) / info.S));
// workflow ของช่วงที่ k (นับจาก 1): ตัดเฟรมต้นแบบเริ่มที่ S×(k−1) · ช่วง 2 ขึ้นไปรับวิดีโอช่วงก่อนเป็น previous_frames
export const chunkApi = (api, info, k) => {
  const a = JSON.parse(JSON.stringify(api)); const off = info.S * (k - 1);
  if (info.kind === 'anim') {
    a[info.an].inputs.video_frame_offset = k > 1 ? off + info.P : 0;
    if (k > 1) { a.mcprev = { class_type: 'LoadVideo', _meta: { title: 'ช่วงก่อนหน้า' }, inputs: { file: 'prev.mp4' } }; a.mcprevc = { class_type: 'GetVideoComponents', inputs: { video: ['mcprev', 0] } }; a[info.an].inputs.continue_motion = ['mcprevc', 0]; }
    return a;
  }
  // ⚠️ บั๊กเดิม (แก้ 21 ธ.ค.): เคยตั้ง video_frame_offset = off ด้วย แต่ ImageFromBatch ตัดหน้าต่างท่าเริ่มที่ off ให้แล้ว
  // โหนด WanSCAILToVideo ตัด pose_video[video_frame_offset − 5:] ซ้ำอีกรอบ → ช่วง 2 เหลือท่า ~10 เฟรม · ช่วง 3+ ไม่มีท่าเลย → ตัวละครค้างท่าเดียวทั้งคลิป
  // ที่ถูก: หน้าต่างท่าตัดไว้แล้ว → offset = 0 (โหนดลบ 5 เฟรมของช่วงก่อนแล้วได้ 0 = ใช้ท่าครบ 81 เฟรมของหน้าต่าง)
  a[info.fb].inputs.batch_index = off; a[info.sc].inputs.video_frame_offset = 0;
  if (k > 1) { a.mcprev = { class_type: 'LoadVideo', _meta: { title: 'ช่วงก่อนหน้า' }, inputs: { file: 'prev.mp4' } }; a.mcprevc = { class_type: 'GetVideoComponents', inputs: { video: ['mcprev', 0] } }; a[info.sc].inputs.previous_frames = ['mcprevc', 0]; }
  return a;
};

export function registerTrend(app, { q, auth, wrap, log, DATA_DIR, drama, comfy, notify = null, link = '' }) {
  const ROOT = path.join(DATA_DIR, 'trend'); const SRC = path.join(ROOT, 'src'); const ITEMS = path.join(ROOT, 'items'); const TMP = path.join(ROOT, 'tmp');
  for (const d of [SRC, ITEMS, TMP]) fs.mkdirSync(d, { recursive: true });
  const up = multer({ dest: TMP, limits: { fileSize: 150 * 1024 * 1024, files: 1 } });
  const admin = (fn) => wrap(async (req, res) => { if (!(await comfy.isAdmin(req.uid))) return res.status(403).json({ error: 'คลิปเทรนด์เปิดให้เฉพาะแอดมิน' }); return fn(req, res); });
  const itemF = (id) => (/^[\w-]{6,30}$/.test(id || '') ? path.join(ITEMS, `${id}.json`) : null);
  const getItem = (uid, id) => { const f = itemF(id); const it = f && readJ(f); return it && it.uid === Number(uid) ? it : null; };
  const saveItem = (it) => writeJ(itemF(it.id), it);
  const dirOf = (it) => path.join(ROOT, it.id);
  registerHd(app, { base: 'trend', auth, admin, comfy, itemF, getItem, saveItem, dirOf, log, notify }); // ⬆️ ขยาย 1080p
  // 🗂️ ผลงาน: คลิปเทรนด์ที่เสร็จ (ไม่มีเสียง = ไฟล์โพสต์ · มีเสียงต้นฉบับ = ไว้ดู) → Drive ผลงาน/เทรนด์/<ปี-เดือน>/
  addWorkSource(async (uid) => fs.readdirSync(ITEMS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(ITEMS, f))).filter((it) => it && it.uid === Number(uid) && it.status === 'done').map((it) => {
    const d = dirOf(it); const base = safeName(it.title, 70); const files = [];
    const hdOk = it.hd?.status === 'done';
    for (const [n, k, label, sfx] of [['silent', 'main', 'ไม่มีเสียง (ไฟล์โพสต์)', ''], ['audio', 'audio', 'มีเสียงต้นฉบับ', '_เสียงต้นฉบับ']]) {
      if (fs.existsSync(path.join(d, `${n}.mp4`))) files.push({ k, label, path: path.join(d, `${n}.mp4`), name: `${base}${sfx}.mp4` });
      if (hdOk && fs.existsSync(path.join(d, `${n}_hd.mp4`))) files.push({ k: `${k}hd`, label: `${label} · HD`, path: path.join(d, `${n}_hd.mp4`), name: `${base}${sfx}_1080p.mp4`, hd: true });
    }
    return { key: `trend:${it.id}`, type: 'trend', title: it.title, at: it.done || it.at, dur: it.dur, dir: `${DRIVE_ROOT}/เทรนด์/${ym(it.done || it.at)}`, files, caption: [it.caption, (it.tags || []).join(' ')].filter(Boolean).join('\n'), page: '#prompts?tab=trend' };
  }));
  const srcF = (id) => (/^[\w-]{6,30}$/.test(id || '') ? path.join(SRC, `${id}.mp4`) : null);

  // คลิปต้นฉบับ → mp4 มาตรฐาน (h264 · ยาวไม่เกิน 3 นาที) + ภาพปก
  async function keepSource(uid, file, from) {
    const p = await probe(file).catch(() => null);
    if (!p?.video) throw Object.assign(new Error('ไฟล์นี้ไม่ใช่วิดีโอ'), { status: 400 });
    if (p.dur > 180) throw Object.assign(new Error('คลิปยาวเกิน 3 นาที ตัดให้สั้นลงก่อน'), { status: 400 });
    const id = crypto.randomBytes(6).toString('hex'); const out = srcF(id);
    await ff(['-i', file, '-vf', "scale='min(1080,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', ...(p.audio ? AENC : ['-an']), '-movflags', '+faststart', out]);
    await ff(['-ss', String(Math.min(1, p.dur / 2)), '-i', out, '-frames:v', '1', '-vf', 'scale=360:-2', path.join(SRC, `${id}.jpg`)]).catch(() => {});
    writeJ(path.join(SRC, `${id}.json`), { id, uid: Number(uid), from, at: Date.now(), dur: p.dur, audio: p.audio, w: p.w, h: p.h });
    return { id, dur: Math.round(p.dur * 10) / 10, audio: p.audio, w: p.w, h: p.h, thumb: `api/trend/src/${id}.jpg` };
  }
  app.post('/api/trend/source', auth, up.single('file'), admin(async (req, res) => {
    try {
      if (req.file) { try { return res.json(await keepSource(req.uid, req.file.path, { kind: 'upload', name: clean(req.file.originalname, 80) })); } finally { fs.rm(req.file.path, { force: true }, () => {}); } }
      const url = clean(req.body?.url, 500); const k = kindOf(url);
      if (!/^https:\/\//.test(url) || !k) return res.status(400).json({ error: 'วางลิงก์ TikTok / Instagram / Facebook / YouTube หรืออัปไฟล์คลิป' });
      if (!SC_KEY()) return res.status(503).json({ error: 'ยังไม่ได้ตั้งคีย์ ScrapeCreators · อัปไฟล์คลิปแทนได้' });
      const r = await fetch(`${SC_API()}${SC_EP[k]}?${new URLSearchParams({ url, ...(k === 'tiktok' ? { trim: 'true' } : {}) })}`, { headers: { 'x-api-key': SC_KEY() }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) return res.status(502).json({ error: `ดึงข้อมูลคลิปไม่สำเร็จ (${r.status}) · ลองอัปไฟล์แทน` });
      const j = await r.json(); const v = k === 'tiktok' ? (j?.aweme_detail?.video?.download_no_watermark_addr?.url_list?.[0] || (j?.aweme_detail?.video?.has_watermark === false ? j?.aweme_detail?.video?.play_addr?.url_list?.[0] : '') || findVideoUrl(j)) : findVideoUrl(j);
      if (!v) return res.status(422).json({ error: 'ไม่พบไฟล์วิดีโอจากลิงก์นี้ (คลิปส่วนตัว/ถูกลบ?) · ลองอัปไฟล์แทน' });
      const vr = await fetch(v, { headers: { 'user-agent': 'Mozilla/5.0', referer: k === 'tiktok' ? 'https://www.tiktok.com/' : '' }, signal: AbortSignal.timeout(180000) });
      if (!vr.ok) return res.status(502).json({ error: `ดาวน์โหลดคลิปไม่สำเร็จ (${vr.status}) · ลองอัปไฟล์แทน` });
      const len = Number(vr.headers.get('content-length') || 0); if (len > 150 * 1024 * 1024) return res.status(413).json({ error: 'คลิปใหญ่เกิน 150MB' });
      const tmp = path.join(TMP, `dl_${crypto.randomBytes(5).toString('hex')}.mp4`); fs.writeFileSync(tmp, Buffer.from(await vr.arrayBuffer()));
      try { res.json(await keepSource(req.uid, tmp, { kind: 'link', url, platform: k })); } finally { fs.rm(tmp, { force: true }, () => {}); }
    } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  }));
  app.get('/api/trend/src/:f', auth, admin(async (req, res) => {
    const m = /^([\w-]{6,30})\.(jpg|mp4)$/.exec(req.params.f || ''); const meta = m && readJ(path.join(SRC, `${m[1]}.json`));
    if (!meta || Number(meta.uid) !== Number(req.uid)) return res.status(404).json({ error: 'ไม่พบไฟล์' });
    res.sendFile(path.join(SRC, req.params.f));
  }));

  // ภาพตัวละคร: เต้น/เพลง ใช้ภาพเต็มตัว (frame=full) ก่อน · ลิปซิงก์ใช้ภาพครึ่งตัว/หน้าตรง
  // frame: 'full'|'half'|'close' = ให้ภาพตัวละครกรอบเดียวกับคนในคลิปต้นฉบับ (คลิปถ่ายใกล้ครึ่งตัว + ภาพเต็มตัว → ตัวละครเล็ก ลอย ไม่แทนที่จริง)
  // poseId = 👗 ชุดที่เลือกเอง (ภาพเต็มตัวในคลังตัวละคร) · ไม่เลือก = เลือกให้อัตโนมัติตามแบบคลิป
  const charImg = (uid, slug, mode, frame = '', poseId = '') => {
    const m = (drama?.charList?.(uid) || []).find((x) => x.slug === slug); if (!m) return null;
    const P = (m.poses || []).filter((p) => p.frame !== 'sheet');
    const own = poseId && P.find((p) => p.id === poseId && (mode !== 'replace' || p.frame === 'full'));
    if (own) { const f = drama.poseFor(uid, slug, own.id, { anim: true }); if (f) return { ...f, full: own.frame === 'full', frame: own.frame, missFrame: false, name0: m.name || slug }; }
    const full = P.find((p) => p.frame === 'full' && p.view === 'front') || P.find((p) => p.frame === 'full');
    const want = ['full', 'half', 'close'].includes(frame) ? (P.find((p) => p.frame === frame && p.view === 'front') || P.find((p) => p.frame === frame)) : null;
    const pick = want || (mode === 'lipsync' ? (P.find((p) => p.id === m.main) || P.find((p) => p.view === 'front') || P[0]) : (full || P.find((p) => p.id === m.main) || P[0]));
    const f = pick && drama.poseFor(uid, slug, pick.id, { anim: true }); return f ? { ...f, full: pick.frame === 'full', frame: pick.frame, missFrame: !!frame && !want, name0: m.name || slug } : null;
  };
  app.get('/api/trend/setup', auth, admin(async (req, res) => {
    const roles = Object.fromEntries(Object.entries(ROLE).map(([m, r]) => { const w = comfy.role(r); return [m, w ? { name: w.name, cap: ['replace', 'dance'].includes(m) && chainInfoOf(w.api) ? CHAIN_MAX : capOf(m, w), chain: ['replace', 'dance'].includes(m) && !!chainInfoOf(w.api) } : null]; }));
    const chars = (drama?.charList?.(req.uid) || []).map((m) => { const P = m.poses || []; const im = P.find((p) => p.frame === 'full') || P.find((p) => p.id === m.main) || P[0]; return { slug: m.slug, name: m.name || m.slug, full: P.some((p) => p.frame === 'full'), img: im ? `api/drama/chars/${m.slug}/${im.id}` : '', base: im?.id || '',
      outfits: P.filter((p) => p.frame === 'full').map((p) => ({ id: p.id, label: [p.act, p.mood].filter(Boolean).join(' · '), img: `api/drama/chars/${m.slug}/${p.id}` })) }; }).filter((c) => c.img);
    res.json({ modes: MODES, roles, chars, sc: !!SC_KEY() });
  }));

  // สั่งทำคลิปเทรนด์
  app.post('/api/trend', auth, admin(async (req, res) => {
    const b = req.body || {}; const mode = MODES[b.mode] ? b.mode : '';
    if (!mode) return res.status(400).json({ error: 'เลือกแบบคลิป' });
    const sm = readJ(path.join(SRC, `${clean(b.srcId, 30)}.json`)); if (!sm || Number(sm.uid) !== Number(req.uid)) return res.status(404).json({ error: 'ไม่พบคลิปต้นฉบับ (อัปใหม่)' });
    const w = comfy.role(ROLE[mode]); if (!w) return res.status(400).json({ error: `ยังไม่ได้ตั้ง workflow "${MODES[mode]}" ในหน้า ComfyUI` });
    const want = (k) => w.inputs.find((x) => x.kind === k);
    const vIn = want('video') || want('file'), iIn = want('image'), aIn = want('audio');
    if (!iIn) return res.status(400).json({ error: 'workflow นี้ไม่มีช่อง Load Image' });
    if (['dance', 'replace'].includes(mode) && !vIn) return res.status(400).json({ error: 'workflow นี้ไม่มีช่อง Load Video' });
    if (['lipsync', 'music'].includes(mode) && !aIn) return res.status(400).json({ error: 'workflow นี้ไม่มีช่อง Load Audio' });
    if (['lipsync', 'music'].includes(mode) && !sm.audio) return res.status(400).json({ error: 'คลิปต้นฉบับไม่มีเสียง' });
    const slugs = [...new Set((Array.isArray(b.chars) ? b.chars : []).map((x) => clean(x, 20)).filter(Boolean))].slice(0, 2);
    if (!slugs.length) return res.status(400).json({ error: 'เลือกตัวละครอย่างน้อย 1 ตัว' });
    if (mode === 'replace' && slugs.length > 1) return res.status(400).json({ error: 'แบบ "แทนคนในคลิป" ทำได้ทีละ 1 ตัว · คู่ใช้แบบ "เต้นตาม"' });
    // แทนคน (SCAIL) ต้องใช้ภาพเต็มตัวเสมอ (ทดสอบ 21 ธ.ค.: ภาพครึ่งตัว = หน้าลอยบนพื้นดำ ฉากหาย) · เลือกกรอบได้เฉพาะเต้นตาม
    const frame = mode === 'dance' && ['full', 'half', 'close'].includes(b.frame) ? b.frame : '';
    const poses = b.poses && typeof b.poses === 'object' ? b.poses : {};
    const imgs = slugs.map((s) => charImg(req.uid, s, mode, frame, clean(poses[s], 40))); if (imgs.some((x) => !x)) return res.status(400).json({ error: 'ตัวละครที่เลือกยังไม่มีภาพในคลัง' });
    // ต่อช่วงได้: แทนคน (SCAIL-2) และเต้นตาม (Wan Animate 2) แบบตัวเดียว · เต้นคู่ยังทำได้ช่วงเดียว
    const chainAll = ['replace', 'dance'].includes(mode) ? chainInfoOf(w.api) : null;
    const chainInfo = chainAll && slugs.length === 1 ? chainAll : null;
    const cap = chainInfo ? CHAIN_MAX : chainAll ? Math.floor(((chainAll.F - 1) / fpsOf(w.api)) * 10) / 10 : capOf(mode, w);
    const start = Math.max(0, Math.min(sm.dur - 0.5, Number(b.start) || 0)); let end = Math.min(sm.dur, Number(b.end) || sm.dur);
    if (!(end > start + 0.5)) return res.status(400).json({ error: 'ช่วงคลิปสั้นเกินไป' });
    // ลิปซิงก์คู่: แต่ละช่วงไม่เกิน cap · อื่นๆ: ทั้งช่วงไม่เกิน cap
    const duoSing = mode === 'lipsync' && slugs.length === 2;
    if (!duoSing && end - start > cap + 0.05) end = start + cap;
    if (duoSing && end - start > 60) end = start + 60;
    const dur = Math.round((end - start) * 100) / 100;
    // จุดสลับคนร้อง (วินาทีนับจากต้นช่วง) · ไม่ระบุ = สลับทุก N วิ (ค่าเริ่ม 4)
    let cuts = [];
    if (duoSing) {
      cuts = (Array.isArray(b.cuts) ? b.cuts : String(b.cuts || '').split(/[,\s]+/)).map(Number).filter((x) => x > 0.3 && x < dur - 0.3).sort((x, y) => x - y);
      if (!cuts.length) { const every = Math.max(1.5, Math.min(cap, Number(b.every) || 4)); for (let t = every; t < dur - 0.5; t += every) cuts.push(Math.round(t * 100) / 100); }
      const pts = [0, ...cuts, dur]; if (pts.some((t, i) => i && t - pts[i - 1] > cap + 0.05)) return res.status(400).json({ error: `ช่วงร้องของแต่ละคนยาวได้ไม่เกิน ${cap} วิ · เพิ่มจุดสลับ` });
    }
    const whoTh = mode === 'replace' ? clean(b.who?.th, 120) : ''; const whoEn = mode === 'replace' ? clean(b.who?.en, 120).replace(/[^\w ,.'-]/g, '') : '';
    const id = crypto.randomBytes(6).toString('hex'); const it = { id, uid: Number(req.uid), at: Date.now(), mode, target: mode === 'replace' && /^L[1-4]$/.test(String(b.target || '')) ? String(b.target) : '', who: whoEn ? { th: whoTh, en: whoEn } : null, srcId: sm.id, start, end, dur, chars: slugs.map((s, i) => ({ slug: s, name: imgs[i].name0 })),
      title: clean(b.title, 80) || `${imgs.map((x) => x.name0).join(' & ')} ${MODES[mode]}`, prompt: clean(b.prompt, 600), cuts, status: 'running', parts: [], src: sm.from };
    fs.mkdirSync(dirOf(it), { recursive: true });
    const cut = path.join(dirOf(it), 'cut.mp4'); const wav = path.join(dirOf(it), 'cut.wav');
    // เต้นตาม/แทนคน: workflow นับเป็นเฟรม → แปลงคลิปเป็น fps ของ workflow (ค่าเริ่ม 16) ให้ความยาวตรงกับที่ตัด
    await ff(['-ss', String(start), '-i', srcF(sm.id), '-t', String(dur), ...(['dance', 'replace'].includes(mode) ? ['-r', String(fpsOf(w.api))] : []), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', ...(sm.audio ? AENC : ['-an']), cut]);
    if (sm.audio) await ff(['-i', cut, '-vn', '-ac', '1', '-ar', '44100', wav]);
    // แทนคน: คลิปต้นแบบแนวนอน → ทำ/ประกอบเป็นแนวนอนเหมือนต้นฉบับ (เดิมครอป 9:16 ตรงกลาง)
    if (mode === 'replace') { const pc = await probe(cut).catch(() => null); it.land = !!(pc?.w && pc.w > pc.h * 1.1); }
    const txtIn = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
    const values = txtIn && it.prompt ? { [txtIn.key]: it.prompt } : {};
    // 🎯 (ทดลอง · เลือกเอง) ทำภาพแบบท่าตรงเฟรมแรกก่อน → เสร็จแล้วส่งแทนคนต่อเอง (launchMatched) · ปิดไว้ = ทางเดิมทุกอย่าง
    if (mode === 'replace' && b.match === true) {
      try {
        const first = path.join(dirOf(it), 'first.jpg'); await ff(['-ss', String(Math.min(0.5, dur / 2)), '-i', cut, '-frames:v', '1', '-q:v', '2', first]);
        const ci = imgs[0]; const cAs = `trend_${id}_char${path.extname(ci.file) || '.png'}`; const fAs = `trend_${id}_first.jpg`;
        const api = qwenGraph({ prompt: matchPrompt(it.who?.en), refs: [`mcrich/trend/${cAs}`, `mcrich/trend/${fAs}`], ratio: it.land ? '16:9' : '9:16', batch: 1, seed: Math.floor(Math.random() * 2 ** 48), prefix: `mcrich/trend/${id}_match` });
        const j = await comfy.submitOrWait({ w: { id: 'imagine', name: '🎯 ภาพแบบท่าตรงต้นฉบับ (Qwen)', api, inputs: [] }, uploads: [{ path: ci.file, as: cAs, sub: 'mcrich/trend' }, { path: first, as: fAs, sub: 'mcrich/trend' }],
          ref: { kind: 'trend', trendId: id, step: 'match' }, label: `🎯 ${it.title} · จัดท่าภาพแบบ`, uid: req.uid });
        it.match = { job: j.id, img: imgs[0], wf: w.id };
      } catch (e) { it.status = 'error'; it.err = `ทำภาพแบบไม่สำเร็จ: ${clean(e.message, 200)}`; }
      saveItem(it);
      return res.json({ item: view(it), cap, warn: ['🎯 กำลังทำภาพแบบท่าตรงคลิปต้นฉบับก่อน (~1–2 นาทีบน pod) แล้วจะส่งแทนคนต่อเอง'] });
    }
    const send = async (img, seg, extra = {}) => {
      const i = it.parts.length; const rf = mode === 'replace' && it.land ? await landRef(it, img) : img; const files = { [iIn.key]: { path: rf.file, name: rf.name, as: rf.name, sub: rf.sub } };
      const secs = seg[1] - seg[0];
      if (vIn && ['dance', 'replace'].includes(mode)) files[vIn.key] = { path: cut, name: 'drive.mp4', as: `trend_${id}.mp4`, sub: 'mcrich/trend' };
      if (aIn && ['lipsync', 'music'].includes(mode)) {
        let a = wav; if (seg[0] > 0 || seg[1] < dur) { a = path.join(dirOf(it), `seg${i}.wav`); await ff(['-ss', String(seg[0]), '-i', wav, '-t', String(secs), a]); }
        files[aIn.key] = { path: a, name: 'song.wav', as: `trend_${id}_${i}.wav`, sub: 'mcrich/trend' };
      }
      const ww = { ...w, api: fitLen(JSON.parse(JSON.stringify(w.api)), secs) };
      if (mode === 'replace') { scailTarget(ww.api, it.target, it.who?.en); if (it.land) scailOrient(ww.api, true); }
      const j = await comfy.submitOrWait({ w: ww, values, files, talkSecs: mode === 'lipsync' ? secs : 0, ref: { kind: 'trend', trendId: id, part: i }, label: `🕺 ${it.title}${it.parts.length || extra.many ? ` · ${img.name0}` : ''}`, uid: req.uid, prefix: `mcrich/trend/${id}_${i}` });
      it.parts.push({ job: j.id, char: img.name0, seg, status: j.status === 'waiting' ? 'waiting' : 'queued', ...extra });
    };
    // 🔗 แทนคนแบบยาวเกิน 1 ช่วง: เติมเฟรมท้ายให้ครบช่วงสุดท้าย แล้วส่งทีละช่วง (ช่วงถัดไปส่งเองเมื่อช่วงก่อนเสร็จ)
    const frames = Math.round(dur * fpsOf(w.api));
    if (chainInfo && chunkCount(frames, chainInfo) > 1) {
      const N = chunkCount(frames, chainInfo); const need = chainInfo.F + chainInfo.S * (N - 1); const fps = fpsOf(w.api);
      const pad = path.join(dirOf(it), 'cutpad.mp4');
      await ff(['-i', cut, '-vf', `tpad=stop_mode=clone:stop_duration=${Math.ceil((need - frames) / fps + 1)},trim=end_frame=${need},setpts=PTS-STARTPTS`, '-an', '-r', String(fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', pad]);
      const seedIn = w.inputs.find((x) => x.kind === 'seed');
      it.chain = { wf: w.id, N, P: chainInfo.P, img: imgs[0], values: { ...values, ...(seedIn ? { [seedIn.key]: Math.floor(Math.random() * 2 ** 48) } : {}) } };
      try { await sendChunk(it, 1, null); } catch (e) { it.status = 'error'; it.err = clean(e.message, 300); }
      saveItem(it);
      return res.json({ item: view(it), cap, warn: [`คลิปยาว ${dur} วิ · ทำต่อกัน ${N} ช่วง (ช่วงละ ~5 วิ) ใช้เวลานานขึ้นตามจำนวนช่วง`, ...(imgs[0].missFrame ? [`${imgs[0].name0} ยังไม่มีภาพกรอบที่เลือก · ใช้ภาพ${imgs[0].frame === 'full' ? 'เต็มตัว' : 'ที่มี'}แทน (สร้างภาพกรอบนั้นในคลังก่อนจะเนียนกว่า)`] : !frame && !imgs[0].full ? [`${imgs[0].name0} ยังไม่มีภาพเต็มตัว`] : [])] });
    }
    try {
      if (duoSing) { const pts = [0, ...cuts, dur]; for (let k = 0; k < pts.length - 1; k++) await send(imgs[k % 2], [pts[k], pts[k + 1]], { many: true }); }
      else for (const [k, img] of imgs.entries()) await send(img, [0, dur], { side: imgs.length > 1 ? (k ? 'right' : 'left') : '', many: imgs.length > 1 });
    } catch (e) { it.status = 'error'; it.err = clean(e.message, 300); }
    saveItem(it);
    res.json({ item: view(it), cap, warn: [...(!duoSing && (Number(b.end) || sm.dur) - start > cap + 0.05 ? [`workflow นี้ทำได้ยาวสุด ${cap} วิ · ตัดเหลือ ${dur} วิ`] : []), ...imgs.filter((x) => x.missFrame).map((x) => `${x.name0} ยังไม่มีภาพกรอบที่เลือก · ใช้ภาพที่มีแทน`), ...imgs.filter((x) => !frame && ['dance', 'music', 'replace'].includes(mode) && !x.full).map((x) => `${x.name0} ยังไม่มีภาพเต็มตัว (ใช้ภาพที่มีแทน ท่าเต้นอาจไม่ครบ)`)] });
  }));

  const landRef = async (it, img) => {
    const name = `${path.basename(img.name, path.extname(img.name))}_land.png`; const out = path.join(dirOf(it), name);
    if (!fs.existsSync(out)) await ff(padLandArgs(img.file, out).slice(3));
    return { ...img, file: out, name };
  };
  // ส่งช่วงที่ k ของคลิปแทนคนแบบยาว (prev = ไฟล์วิดีโอช่วงก่อนหน้า)
  async function sendChunk(it, k, prev) {
    const w0 = comfy.wfGet(it.chain.wf); if (!w0) throw new Error('ไม่พบ workflow แทนคนในคลิป');
    const info = chainInfoOf(w0.api); if (!info) throw new Error('workflow นี้ไม่รองรับการต่อช่วง');
    const want = (kk) => w0.inputs.find((x) => x.kind === kk); const vIn = want('video') || want('file'), iIn = want('image');
    const api0 = chunkApi(w0.api, info, k); if (it.mode === 'replace') { scailTarget(api0, it.target, it.who?.en); if (it.land) scailOrient(api0, true); }
    const w = { ...w0, api: api0, inputs: [...w0.inputs, ...(k > 1 ? [{ key: 'mcprev.file', node: 'mcprev', input: 'file', kind: 'video' }] : [])] };
    const img = it.chain.img; const ref = it.land ? await landRef(it, img) : img;
    const files = { [iIn.key]: { path: ref.file, name: ref.name, as: ref.name, sub: ref.sub }, [vIn.key]: { path: path.join(dirOf(it), 'cutpad.mp4'), name: 'drive.mp4', as: `trend_${it.id}.mp4`, sub: 'mcrich/trend' } };
    if (k > 1) files['mcprev.file'] = { path: prev, name: 'prev.mp4', as: `trend_${it.id}_prev${k - 1}.mp4`, sub: 'mcrich/trend' };
    const j = await comfy.submitOrWait({ w, values: it.chain.values, files, ref: { kind: 'trend', trendId: it.id, part: k - 1 }, label: `🕺 ${it.title} · ช่วง ${k}/${it.chain.N}`, uid: it.uid, prefix: `mcrich/trend/${it.id}_${k - 1}` });
    it.parts[k - 1] = { job: j.id, char: img.name0, seg: [0, it.dur], chunk: k, status: j.status === 'waiting' ? 'waiting' : 'queued' };
  }
  // 🎯 ภาพแบบท่าตรงต้นฉบับเสร็จ → ส่งแทนคนตามทางเดิม (ช่วงเดียว หรือต่อหลายช่วง) ด้วยภาพแบบใหม่
  async function launchMatched(it, img) {
    const w = comfy.wfGet(it.match?.wf) || comfy.role(ROLE.replace); if (!w) throw new Error('ไม่พบ workflow แทนคนในคลิป');
    const want = (k) => w.inputs.find((x) => x.kind === k); const vIn = want('video') || want('file'), iIn = want('image');
    const txtIn = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`)); const values = txtIn && it.prompt ? { [txtIn.key]: it.prompt } : {};
    const cut = path.join(dirOf(it), 'cut.mp4'); const fps = fpsOf(w.api); const frames = Math.round(it.dur * fps);
    const chainInfo = chainInfoOf(w.api);
    if (chainInfo && chunkCount(frames, chainInfo) > 1) {
      const N = chunkCount(frames, chainInfo); const need = chainInfo.F + chainInfo.S * (N - 1); const pad = path.join(dirOf(it), 'cutpad.mp4');
      await ff(['-i', cut, '-vf', `tpad=stop_mode=clone:stop_duration=${Math.ceil((need - frames) / fps + 1)},trim=end_frame=${need},setpts=PTS-STARTPTS`, '-an', '-r', String(fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', pad]);
      const seedIn = w.inputs.find((x) => x.kind === 'seed');
      it.chain = { wf: w.id, N, P: chainInfo.P, img, values: { ...values, ...(seedIn ? { [seedIn.key]: Math.floor(Math.random() * 2 ** 48) } : {}) } };
      await sendChunk(it, 1, null); return;
    }
    const rf = it.land ? await landRef(it, img) : img;
    const ww = { ...w, api: fitLen(JSON.parse(JSON.stringify(w.api)), it.dur) }; scailTarget(ww.api, it.target, it.who?.en); if (it.land) scailOrient(ww.api, true);
    const files = { [iIn.key]: { path: rf.file, name: rf.name, as: rf.name, sub: rf.sub }, [vIn.key]: { path: cut, name: 'drive.mp4', as: `trend_${it.id}.mp4`, sub: 'mcrich/trend' } };
    const j = await comfy.submitOrWait({ w: ww, values, files, ref: { kind: 'trend', trendId: it.id, part: 0 }, label: `🕺 ${it.title}`, uid: it.uid, prefix: `mcrich/trend/${it.id}_0` });
    it.parts = [{ job: j.id, char: img.name0, seg: [0, it.dur], status: j.status === 'waiting' ? 'waiting' : 'queued' }];
  }
  // งานบน pod เสร็จ/ล้ม → อัปเดตชิ้นส่วน · ครบทุกชิ้น → ประกอบคลิป
  comfy.onDone(async (j) => {
    if (j.ref?.kind !== 'trend') return;
    const f = itemF(j.ref.trendId); const it = f && readJ(f); if (!it) return;
    if (j.ref.step === 'match') { // ภาพแบบเสร็จ/ล้ม → ส่งแทนคนต่อ (ล้ม = ใช้ภาพเดิมของตัวละคร)
      if (!it.match || it.match.job !== j.id || it.parts.length) return;
      const o = (j.outputs || []).find((x) => x.kind === 'image');
      const img = j.status === 'done' && o ? { ...it.match.img, file: comfy.outFile(j, o.f), name: `${it.chars[0]?.slug || 'char'}_match_${it.id}${path.extname(o.f) || '.png'}`, sub: 'mcrich/trend' } : it.match.img;
      if (img === it.match.img) it.match.fallback = true; else it.match.file = img.file;
      try { await launchMatched(it, img); } catch (e) { it.status = 'error'; it.err = `ส่งแทนคนไม่สำเร็จ: ${clean(e.message, 200)}`; }
      saveItem(it); return;
    }
    const p = it.parts[j.ref.part]; if (!p || (p.job && p.job !== j.id)) return; // งานเก่าที่ถูกส่งใหม่แทนแล้ว ไม่ต้องสนใจ
    p.status = j.status; if (j.status === 'error') p.err = clean(j.error, 200);
    // เลือกคลิปผลงานของงานนี้ (ชื่อขึ้นต้นด้วย prefix ที่ตั้งไว้ <id>_<ช่วง>) · ไม่ใช่คลิปต้นแบบ/ช่วงก่อนหน้าที่ LoadVideo รายงานมา
    const vids = (j.outputs || []).filter((x) => x.kind === 'video' && x.type !== 'input');
    const o = vids.find((x) => String(x.src || '').startsWith(`${it.id}_`)) || vids.find((x) => !/^trend_/.test(String(x.src || ''))) || vids[0]; if (o) p.file = comfy.outFile(j, o.f);
    if (j.status === 'error') { it.status = 'error'; it.err = `${p.char}: ${p.err || 'งานบน pod ไม่สำเร็จ'}`; saveItem(it); notify?.(it.uid, `❌ คลิปเทรนด์ไม่สำเร็จ: ${it.title}\n${it.err}${link ? `\n${link}` : ''}`).catch(() => {}); return; }
    if (j.status === 'done' && !o) { it.status = 'error'; it.err = 'pod ไม่ได้ส่งวิดีโอกลับมา'; saveItem(it); return; }
    saveItem(it);
    if (it.chain && j.status === 'done' && j.ref.part + 1 < it.chain.N) {
      try { await sendChunk(it, j.ref.part + 2, p.file); } catch (e) { it.status = 'error'; it.err = `ส่งช่วง ${j.ref.part + 2} ไม่สำเร็จ: ${clean(e.message, 200)}`; }
      saveItem(it); return;
    }
    if (it.chain && it.parts.length < it.chain.N) return;
    if (it.parts.every((x) => x.status === 'done' && x.file)) finish(it.id).catch((e) => log('trend finish', it.id, e.message));
  });
  async function finish(id) {
    const it = readJ(itemF(id)); if (!it || it.status === 'done') return;
    it.status = 'making'; saveItem(it);
    const d = dirOf(it); const cut = path.join(d, 'cut.mp4'); const hasA = fs.existsSync(path.join(d, 'cut.wav'));
    const [W, H] = it.land ? [1280, 720] : [W0, H0]; // แทนคนจากคลิปแนวนอน = ผลแนวนอน
    const fill = (dur) => `tpad=stop_mode=clone:stop_duration=${Math.ceil(dur + 1)},trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS`;
    const vid = path.join(d, 'video.mp4');
    try {
      if (it.chain) {
        // ต่อช่วง: ช่วงแรกเต็ม · ช่วงถัดไปตัด P เฟรมแรก (ซ้ำกับท้ายช่วงก่อน) · ตัดท้ายให้ยาวเท่าคลิปต้นฉบับ
        const n = it.parts.length; const ins = it.parts.flatMap((p) => ['-i', p.file]);
        const fc = it.parts.map((p, i) => `[${i}:v]${i ? `trim=start_frame=${it.chain.P},` : ''}setpts=PTS-STARTPTS,${FIT(W, H)}[c${i}]`).join(';') + `;${it.parts.map((_, i) => `[c${i}]`).join('')}concat=n=${n}:v=1:a=0,${fill(it.dur)}[v]`;
        await ff([...ins, '-filter_complex', fc, '-map', '[v]', '-an', ...ENC, vid], 900000);
      } else if (it.mode === 'lipsync' && it.parts.length > 1) {
        // ลิปซิงก์คู่: ต่อช่วงตามลำดับ (แต่ละช่วงยาวเท่าเสียงช่วงนั้นพอดี)
        const segs = [];
        for (const [i, p] of it.parts.entries()) { const s = path.join(d, `p${i}.mp4`); await ff(['-i', p.file, '-vf', `${FIT(W, H)},${fill(p.seg[1] - p.seg[0])}`, '-an', ...ENC, s]); segs.push(s); }
        const list = path.join(d, 'list.txt'); fs.writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n'));
        await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', vid]);
      } else if (it.parts.length > 1) {
        // คู่: ซ้าย-ขวา ท่าเดียวกัน
        await ff(['-i', it.parts[0].file, '-i', it.parts[1].file, '-filter_complex', `[0:v]${FIT(W / 2, H)},${fill(it.dur)}[a];[1:v]${FIT(W / 2, H)},${fill(it.dur)}[b];[a][b]hstack=inputs=2[v]`, '-map', '[v]', '-an', ...ENC, vid]);
      } else await ff(['-i', it.parts[0].file, '-vf', `${FIT(W, H)},${fill(it.dur)}`, '-an', ...ENC, vid]);
      // แบบไม่มีเสียง (ไว้โพสต์) + แบบมีเสียงต้นฉบับ (ไว้ดู/ตั้งจังหวะเสียงในแอป)
      fs.copyFileSync(vid, path.join(d, 'silent.mp4'));
      if (hasA) await ff(['-i', vid, '-i', cut, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AENC, '-shortest', '-movflags', '+faststart', path.join(d, 'audio.mp4')]);
      await ff(['-ss', String(Math.min(1, it.dur / 2)), '-i', vid, '-frames:v', '1', '-vf', 'scale=360:-2', path.join(d, 'thumb.jpg')]).catch(() => {});
      it.status = 'done'; it.done = Date.now(); it.out = { silent: true, audio: hasA };
      it.caption = `${it.chars.map((c) => c.name).join(' กับ ')} ${MODES[it.mode]}เทรนด์นี้ ใครเต้นได้บ้าง? 🕺✨`;
      it.tags = ['#เต้นตามเทรนด์', '#ละครAI', ...it.chars.map((c) => `#${String(c.name).replace(/\s+/g, '')}`), '#fyp', '#tiktokthailand'].slice(0, 6);
      saveItem(it);
      notify?.(it.uid, `🕺 คลิปเทรนด์เสร็จแล้ว: ${it.title} (${Math.round(it.dur)} วิ)\nโพสต์ไฟล์แบบไม่มีเสียง แล้วใส่เสียงเทรนด์ในแอป${link ? `\n${link}` : ''}`).catch(() => {});
    } catch (e) { it.status = 'error'; it.err = `ประกอบคลิปไม่สำเร็จ: ${clean(e.message, 200)}`; saveItem(it); log('trend finish fail', id, e.message); }
  }

  const view = (it) => ({ id: it.id, at: it.at, mode: it.mode, modeLabel: MODES[it.mode], title: it.title, chars: it.chars, dur: it.dur, status: it.status, err: it.err || '', cuts: it.cuts, prompt: it.prompt,
    parts: it.parts.map((p) => ({ char: p.char, seg: p.seg, status: p.status, side: p.side || '', chunk: p.chunk || 0 })), chunks: it.chain?.N || 0, out: it.out || null, hd: it.hd || null, caption: it.caption || '', tags: it.tags || [], planned: it.planned || null, who: it.who || null, land: !!it.land, target: it.target || '',
    thumb: it.status === 'done' ? `api/trend/${it.id}/file/thumb.jpg` : `api/trend/src/${it.srcId}.jpg`, src: it.src || null, srcId: it.srcId || '', match: it.match ? { fallback: !!it.match.fallback, ready: !!it.match.file } : null });
  app.get('/api/trend', auth, admin(async (req, res) => {
    const items = fs.readdirSync(ITEMS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(ITEMS, f))).filter((it) => it && it.uid === Number(req.uid)).sort((a, b) => b.at - a.at).slice(0, 60);
    res.json({ items: items.map(view) });
  }));
  app.get('/api/trend/:id/file/:name', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); const nm = String(req.params.name);
    if (it && nm === 'match.img' && it.match?.file && fs.existsSync(it.match.file)) return res.sendFile(it.match.file); // 🎯 ภาพแบบท่าตรงต้นฉบับ
    if (!it || !/^(silent|audio)(_hd)?\.mp4$|^(thumb|first)\.jpg$/.test(nm)) return res.status(404).json({ error: 'ไม่พบไฟล์' });
    const f = path.join(dirOf(it), nm); if (!fs.existsSync(f)) return res.status(404).json({ error: 'ยังไม่มีไฟล์' });
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="trend-${it.id}-${nm === 'silent.mp4' ? 'no-music' : nm}"`);
    res.sendFile(f);
  }));
  app.delete('/api/trend/:id', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    fs.rmSync(dirOf(it), { recursive: true, force: true }); fs.rmSync(itemF(it.id), { force: true }); res.json({ ok: true });
  }));
  // ▶️ ทำต่อ: คลิปแทนคนแบบต่อช่วงที่ค้าง/ล้ม (เช่น ปิด pod กลางทาง) → ส่งต่อจากช่วงแรกที่ยังไม่เสร็จ โดยยึดท้ายช่วงก่อนหน้าเหมือนเดิม (ช่วงที่เสร็จแล้วไม่ทำซ้ำ)
  app.post('/api/trend/:id/resume', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (!it.chain) return res.status(400).json({ error: 'คลิปนี้ไม่ใช่แบบต่อช่วง · สั่งทำใหม่แทน' });
    if (it.status === 'done') return res.status(400).json({ error: 'คลิปนี้เสร็จแล้ว' });
    const ok = (p) => p?.status === 'done' && p.file && fs.existsSync(p.file);
    let k = 1; while (k <= it.chain.N && ok(it.parts[k - 1])) k++;
    if (k > it.chain.N) { finish(it.id).catch((e) => log('trend finish', it.id, e.message)); return res.json({ item: view(it), msg: 'ทุกช่วงเสร็จแล้ว · กำลังประกอบคลิป' }); }
    const cur = it.parts[k - 1]; const live = cur?.job && comfy.jobGet(cur.job);
    if (live && ['waiting', 'queued', 'running'].includes(live.status) && !req.body?.force) return res.status(409).json({ error: `ช่วง ${k} ยังอยู่ในคิว pod (${live.status}) · ถ้าแน่ใจว่าค้าง กดอีกครั้ง`, stuck: true });
    try {
      it.parts = it.parts.slice(0, k); it.status = 'running'; it.err = '';
      await sendChunk(it, k, k > 1 ? it.parts[k - 2].file : null); saveItem(it);
      res.json({ item: view(it), msg: `ส่งต่อจากช่วง ${k}/${it.chain.N} แล้ว` });
    } catch (e) { it.status = 'error'; it.err = `ส่งช่วง ${k} ไม่สำเร็จ: ${clean(e.message, 200)}`; saveItem(it); res.status(502).json({ error: it.err }); }
  }));
  // ใส่แผนโพสต์ (คลิปเดี่ยว · ซีรีส์ "<ชื่อ> · เทรนด์")
  app.post('/api/trend/:id/plan', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (it.status !== 'done') return res.status(400).json({ error: 'คลิปยังไม่เสร็จ' });
    const b = req.body || {}; const PL = ['tiktok', 'fb', 'ig', 'yts', 'shopee', 'thaimart', 'fbgroup', 'lemon8'];
    const plats = (Array.isArray(b.platforms) ? b.platforms : []).filter((p) => PL.includes(p)); if (!plats.length) return res.status(400).json({ error: 'เลือกแพลตฟอร์ม' });
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : null; const time = /^\d{1,2}:\d{2}$/.test(b.time || '') ? b.time.padStart(5, '0') : '19:00';
    const when = date ? new Date(`${date}T${time}:00+07:00`) : null;
    const series = clean(b.series, 80) || 'คลิปเทรนด์'; const ep = clean(it.title, 40) || `เทรนด์ ${it.id.slice(0, 4)}`;
    let n = 0; for (const p of plats) n += (await q(`INSERT INTO post_plan(user_id,series,ep,platform,plan_at,note) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id,series,ep,platform,channel) DO NOTHING`, [req.uid, series, ep, p, when, `คลิปเทรนด์ · ใส่เสียงเทรนด์ในแอป`])).rowCount;
    it.planned = { series, ep, at: Date.now(), n }; saveItem(it);
    res.json({ ok: true, n });
  }));
  // ลบไฟล์เก่า 30 วัน
  setInterval(() => { const cut = Date.now() - 30 * 864e5; try { for (const f of fs.readdirSync(SRC)) { const p = path.join(SRC, f); if (fs.statSync(p).mtimeMs < cut) fs.rmSync(p, { force: true }); } for (const f of fs.readdirSync(ITEMS)) { const it = readJ(path.join(ITEMS, f)); if (it && it.at < cut) { fs.rmSync(path.join(ROOT, it.id), { recursive: true, force: true }); fs.rmSync(path.join(ITEMS, f), { force: true }); } } } catch {} }, 6 * 3600e3).unref();
  return { finish };
}
