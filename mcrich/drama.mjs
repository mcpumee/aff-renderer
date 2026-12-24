// ละคร → ชื่อไฟล์ร่วม (Mc Rich · ComfyUI บน Runpod · Google Drive ใช้ชุดเดียวกัน) + คลังตัวละครกลาง + ซิงก์ Drive อัตโนมัติ
//
// โครงไฟล์ (เหมือนกันทั้งใน Drive "McRich-Studio/" และ ComfyUI "input/"):
//   char/<slug>/<slug>_<มุม>_<กรอบ>_<ท่า>[-อารมณ์]_<nn>.png        ← คลังตัวละครกลาง ใช้ร่วมทุกเรื่อง
//   series/<code>/s01/e03/ep.json + script.txt                       ← ข้อมูล EP ให้ทุกฝั่งอ่าน
//   series/<code>/s01/e03/sc02/sub01/<code>-s01e03-sc02-sub01-l03-<slug>.mp3 / -clip.mp4
// 1 บท = 1 Season (รหัสเรื่องเดียวกันข้าม Season) · ใช้เฉพาะแอดมิน
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { speedFile, lineSpeed } from './scriptvoice.mjs';
const SEED_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seed'); // ชุดสินค้า Affiliate พร้อมนำเข้า (seed/*.json)
const ASM = { m: null }; // ตัวต่อคลิป (assemble.mjs) ผูกทีหลัง
const EXTRA = []; // แหล่งไฟล์เพิ่มเติมที่ต้องขึ้น Drive (เช่น review/ ของ 🧑‍🎤 รีวิวอวตาร): fn(uid, want)

// ---------- ชื่อไฟล์ (ฟังก์ชันล้วน ทดสอบได้) ----------
export const p2 = (n) => String(n).padStart(2, '0');
export const toSlug = (s, n = 20) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, n).replace(/-+$/, '');
export const storyCode = (D) => toSlug(D?.code, 16).replace(/-/g, '').slice(0, 10); // รหัสเรื่อง a-z0-9 ไม่มีขีด (แยกส่วนในชื่อไฟล์ได้ชัด)
export const seasonNo = (D) => Math.max(1, Math.min(99, Math.round(Number(D?.season) || 1)));
export const NAR = 'nar';
export function castSlug(D, cid) {
  if (cid === '_nar') return NAR;
  const cast = D?.cast || []; const i = cast.findIndex((c) => c.id === cid);
  if (i < 0) return 'x';
  return toSlug(cast[i].slug) || `c${i + 1}`;
}
export const epDir = (D, ei) => `series/${storyCode(D)}/s${p2(seasonNo(D))}/e${p2(ei + 1)}`;
export const subDir = (D, ei, si, bi) => `${epDir(D, ei)}/sc${p2(si + 1)}/sub${p2(bi + 1)}`;
export const lineCode = (D, ei, si, bi, li, slug) => `${storyCode(D)}-s${p2(seasonNo(D))}e${p2(ei + 1)}-sc${p2(si + 1)}-sub${p2(bi + 1)}-l${p2(li + 1)}-${slug}`;
export function locate(D, lineId) {
  for (const [ei, E] of (D?.eps || []).entries()) for (const [si, S] of (E.scenes || []).entries()) for (const [bi, B] of (S.subs || []).entries()) for (const [li, L] of (B.lines || []).entries()) if (L.id === lineId) return { ei, si, bi, li, E, S, B, L };
  return null;
}
export function* lines(D) {
  for (const [ei, E] of (D?.eps || []).entries()) for (const [si, S] of (E.scenes || []).entries()) for (const [bi, B] of (S.subs || []).entries()) for (const [li, L] of (B.lines || []).entries()) yield { ei, si, bi, li, E, S, B, L };
}
// ป้ายท่าตัวละคร
export const VIEWS = ['front', '3q', 'side-l', 'side-r', 'back'];
export const FRAMES = ['full', 'half', 'close', 'sheet']; // sheet = แผ่นอ้างอิงหลายมุม ใช้เป็นภาพอ้างอิงตอนวาดภาพช็อตเท่านั้น
export const ACT_RE = /^[a-z][a-z0-9]{0,15}$/;
export function poseLabel(p) {
  const view = VIEWS.includes(p?.view) ? p.view : 'front';
  const frame = FRAMES.includes(p?.frame) ? p.frame : 'half';
  const act = ACT_RE.test(p?.act || '') ? p.act : 'stand';
  const mood = toSlug(p?.mood, 12);
  return `${view}_${frame}_${act}${mood ? `-${mood}` : ''}`;
}
// ชื่อไฟล์ทุกท่าของตัวละคร: ลำดับ nn นับแยกตามป้ายเดียวกัน
export function poseNames(slug, poses) {
  const seen = {}; const out = {};
  for (const p of poses || []) { const l = poseLabel(p); seen[l] = (seen[l] || 0) + 1; out[p.id] = `${slug}_${l}_${p2(seen[l])}${p.ext || '.png'}`; }
  return out;
}
// คลังฉาก: loc/<slug>/<slug>_<nn>.png เรียงตามลำดับที่เพิ่ม
// ภาพมุมฉาก: ใส่ชื่อมุมในชื่อไฟล์ (pop-bar_wide_03.png) ให้หาเจอใน Drive/pod · ภาพไม่มีมุม = ชื่อเดิม
// 🗂️ หมวดคลังฉาก: ตั้งเองได้ (m.group) · ว่าง = ระบบจัดให้ตามชื่ออังกฤษ (ฉากนิยมชุดแรก + ฉากเฉพาะเรื่อง)
export const LOC_CATS = ['💼 ที่ทำงาน', '🏠 บ้าน-ที่พัก', '🛍️ ร้านค้า-ตลาด', '🍜 ร้านกิน-ที่เที่ยว', '🏙️ ถนน-เมือง', '🌳 ธรรมชาติ-ชนบท', '🎬 สตูดิโอ', '📖 ฉากเฉพาะเรื่อง'];
const LOC_AUTO = {
  '💼 ที่ทำงาน': ['office', 'garage', 'hospital-room', 'old-classroom', 'school-yard', 'live-room', 'salon'],
  '🏠 บ้าน-ที่พัก': ['bathroom', 'condo-room', 'dorm', 'home-kitchen', 'lux-bedroom', 'lux-living', 'mansion-front', 'modern-kitchen', 'rural-home', 'shabby-room', 'thai-wood-house'],
  '🛍️ ร้านค้า-ตลาด': ['fresh-market', 'grocery', 'mini-mart', 'night-market'],
  '🍜 ร้านกิน-ที่เที่ยว': ['bar', 'beer-garden', 'cafe', 'noodle-shop', 'street-food', 'rooftop', 'gym'],
  '🏙️ ถนน-เมือง': ['bus-stop', 'car-interior', 'rainy-street', 'soi-alley', 'park', 'temple'],
  '🌳 ธรรมชาติ-ชนบท': ['beach', 'camping', 'rice-field', 'rubber-farm'],
  '🎬 สตูดิโอ': ['white-studio'],
};
const LOC_AUTO_MAP = Object.fromEntries(Object.entries(LOC_AUTO).flatMap(([g, xs]) => xs.map((x) => [`pop-${x}`, g])));
export const locGroup = (m) => String(m?.group || '').trim() || LOC_AUTO_MAP[m?.slug] || (/^pop-/.test(m?.slug || '') ? '🎬 สตูดิโอ' : /^(uncle|etech)-/.test(m?.slug || '') ? '📖 ฉากเฉพาะเรื่อง' : '');
export const locNames = (slug, imgs) => Object.fromEntries((imgs || []).map((im, i) => [im.id, `${slug}_${/^[a-z]{2,12}$/.test(im.angle || '') ? `${im.angle}_` : ''}${p2(i + 1)}${im.ext || '.png'}`]));
// ท่าที่ใช้ทำคลิปพูด: ท่าที่เลือกในบรรทัด > หน้าตรง > ท่าแรก
export const pickPose = (poses, id) => (poses || []).find((p) => p.id === id) || (poses || []).find((p) => p.view === 'front') || (poses || [])[0] || null;
// ภาพที่ใช้ขยับเป็นคลิปตรงๆ (พูด/เต้น/แทนคน/ภาพนิ่งใน EP) ห้ามเป็นแผ่นอ้างอิง — ไม่งั้นทั้งแผ่นจะขยับตามเสียง
export const isSheet = (p) => p?.frame === 'sheet';
export const animPoses = (poses) => (poses || []).filter((p) => !isSheet(p));
export const pickAnim = (poses, id) => pickPose(animPoses(poses), id);

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const IMG_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
// หน้าที่ของภาพสินค้า (ชุดภาพอ้างอิง): ภาพมือถือ = บอกขนาดจริง
export const PROP_ROLES = ['front', 'side', 'back', 'top', 'logo', 'hand', 'angle', 'other'];
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.gif': 'image/gif', '.json': 'application/json', '.txt': 'text/plain; charset=UTF-8', '.wav': 'audio/wav' };
const ROOT_NAME = process.env.DRAMA_DRIVE_ROOT || 'McRich-Studio';
const TRASH = '_ลบแล้ว';

export function registerDrama(app, { q, auth, wrap, log, DATA_DIR, drive }) {
  const DIR = path.join(DATA_DIR, 'drama');
  const CHARS = path.join(DIR, 'chars'), STATE = path.join(DIR, 'drive'), TMP = path.join(DIR, 'tmp');
  for (const d of [CHARS, STATE, TMP]) fs.mkdirSync(d, { recursive: true });
  const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const writeJ = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เมนูละคร/คลังตัวละคร เปิดให้เฉพาะแอดมิน' }); return fn(req, res); });
  const up = multer({ dest: TMP, limits: { fileSize: 30 * 1024 * 1024, files: 1 } });
  const upBig = multer({ dest: TMP, limits: { fileSize: 120 * 1024 * 1024, files: 1 } }); // ไฟล์ 3D / คลิปหมุน

  // ---------- คลังตัวละครกลาง (ต่อผู้ใช้) ----------
  const uDir = (uid) => path.join(CHARS, String(Number(uid)));
  const cDir = (uid, slug) => path.join(uDir(uid), slug);
  const meta = (uid, slug) => readJ(path.join(cDir(uid, slug), 'meta.json'), null) || { slug, name: '', poses: [] };
  const saveMeta = (uid, m) => writeJ(path.join(cDir(uid, m.slug), 'meta.json'), m);
  // โปรไฟล์ตัวละคร (ใช้ร่วมทุกเรื่อง): ชุดประจำตัวแบบล็อก (ไทย + อังกฤษสำหรับพรอมต์) · ของติดตัว (slug ในคลังสินค้า) · นิสัย · วิธีพูด · เป้าหมาย
  const PF_TXT = { outfit: 200, outfitEn: 300, traits: 300, speech: 200, goal: 200, species: 60, breed: 60, age: 30, group: 40 }; // group = หมวดในคลังตัวละคร (ว่าง = ระบบจัดเอง)
  const profileOf = (m) => { const p = m.profile || {}; const o = {}; for (const k of Object.keys(PF_TXT)) o[k] = String(p[k] || ''); o.props = Array.isArray(p.props) ? p.props : []; o.voiceId = /^[\w-]{6,60}$/.test(p.voiceId || '') ? p.voiceId : ''; o.voiceName = String(p.voiceName || '').slice(0, 80); o.wardrobe = (Array.isArray(p.wardrobe) ? p.wardrobe : []).filter((w) => w && w.id && w.en).slice(0, 40); o.kind = p.kind === 'animal' ? 'animal' : 'person'; return o; };
  const charList = (uid) => (fs.existsSync(uDir(uid)) ? fs.readdirSync(uDir(uid)) : []).filter((s) => toSlug(s) === s).map((s) => meta(uid, s)).filter((m) => m.poses.length || m.name || m.profile);
  const charView = (m) => { const names = poseNames(m.slug, m.poses); return { slug: m.slug, name: m.name || '', profile: profileOf(m), main: m.poses.some((p) => p.id === m.main) ? m.main : '', poses: m.poses.map((p) => ({ ...p, file: names[p.id], url: `api/drama/chars/${m.slug}/${p.id}?v=${p.at}` })) }; };
  const poseFile = (uid, slug, p) => path.join(cDir(uid, slug), `${p.id}${p.ext || '.png'}`);
  // ใช้กับ ComfyUI: ภาพท่าของตัวละคร → { file, name, sub } หรือ null
  function poseFor(uid, slug, poseId, opt = {}) {
    if (!slug || toSlug(slug) !== slug) return null;
    const m = meta(uid, slug); const p = (opt.anim ? pickAnim : pickPose)(m.poses, poseId); if (!p) return null;
    const f = poseFile(uid, slug, p); if (!fs.existsSync(f)) return null;
    return { file: f, name: poseNames(slug, m.poses)[p.id], sub: `char/${slug}`, id: p.id };
  }
  const labels = (b) => ({ view: VIEWS.includes(b.view) ? b.view : 'front', frame: FRAMES.includes(b.frame) ? b.frame : 'half', act: ACT_RE.test(String(b.act || '').toLowerCase()) ? String(b.act).toLowerCase() : 'stand', mood: toSlug(b.mood, 12) });
  // นำเข้าท่าจากไฟล์ (เช่น ดึงจาก input/char บน pod) · กันซ้ำด้วย src
  function importPose(uid, slug, { buf, ext = '.png', src = '', name = '', ...lb }) {
    slug = toSlug(slug); if (!slug || !buf?.length) return 'bad';
    const m = meta(uid, slug);
    if (src && m.poses.some((x) => x.src === src)) return 'dup';
    // ภาพเดียวกันเป๊ะ (ขนาด+เนื้อไฟล์ตรง) มีในคลังแล้ว → ข้าม · กันนำเข้าซ้ำจากไฟล์ที่ Mc Rich ซิงก์ไป pod เอง (ชื่อไฟล์ต่างกัน)
    if (m.poses.some((x) => { const f = poseFile(uid, slug, x); try { return fs.statSync(f).size === buf.length && fs.readFileSync(f).equals(buf); } catch { return false; } })) return 'dup';
    if (m.poses.length >= 60) return 'full';
    if (name && !m.name) m.name = String(name).slice(0, 40);
    if (!MIME[ext] || !/^image\//.test(MIME[ext])) ext = '.png';
    const p = { id: crypto.randomBytes(4).toString('hex'), ...labels(lb), ext, ...(src ? { src } : {}), at: Date.now() };
    fs.mkdirSync(cDir(uid, slug), { recursive: true }); fs.writeFileSync(poseFile(uid, slug, p), buf);
    m.poses.push(p); saveMeta(uid, m); touch(uid); return 'ok';
  }

  app.get('/api/drama/chars', auth, admin(async (req, res) => { res.json({ items: charList(req.uid).map(charView), views: VIEWS, frames: FRAMES }); }));
  app.get('/api/drama/chars/:slug/:pose', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const p = m.poses.find((x) => x.id === req.params.pose);
    const f = p && poseFile(req.uid, slug, p);
    if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ไม่พบภาพ' });
    res.setHeader('content-type', MIME[p.ext] || 'image/png'); res.setHeader('cache-control', 'private, max-age=86400'); fs.createReadStream(f).pipe(res);
  }));
  // เพิ่มท่า: อัปไฟล์ (img) · จากอวตาร (avatarId) · จากผลงาน ComfyUI (job + f) · ภาพตัวละครเดิมของบท (itemId + castId)
  app.post('/api/drama/chars/:slug/poses', auth, up.single('img'), admin(async (req, res) => {
    const tmp = req.file?.path;
    try {
      const slug = toSlug(req.params.slug);
      if (!slug || slug !== String(req.params.slug)) return res.status(400).json({ error: 'ชื่ออังกฤษของตัวละครใช้ได้แค่ a-z 0-9 และ - เช่น somchai' });
      const b = req.body || {};
      let src = null, ext = '.png';
      if (req.file) {
        if (!IMG_EXT[req.file.mimetype]) return res.status(400).json({ error: 'ใช้ไฟล์ภาพ PNG / JPG / WEBP' });
        src = req.file.path; ext = IMG_EXT[req.file.mimetype];
      } else if (b.avatarId) {
        const a = (await q('SELECT file FROM avatars WHERE id=$1 AND user_id=$2', [Number(b.avatarId) || 0, req.uid])).rows[0];
        const f = a && path.join(DATA_DIR, 'avatars', path.basename(a.file));
        if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ไม่พบภาพอวตาร' });
        src = f; ext = (path.extname(f) || '.jpg').toLowerCase();
      } else if (b.job) {
        const j = /^[\w-]{4,40}$/.test(b.job) ? readJ(path.join(DATA_DIR, 'comfy', 'jobs', `${b.job}.json`)) : null;
        const o = j && (j.outputs || []).find((x) => x.f === b.f && x.kind === 'image');
        const f = o && path.join(DATA_DIR, 'comfy', 'out', j.id, o.f);
        if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ไม่พบภาพในงาน ComfyUI (หมดอายุ?)' });
        src = f; ext = (path.extname(f) || '.png').toLowerCase();
      } else if (b.itemId && b.castId) {
        const it = (await q("SELECT id FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [b.itemId, req.uid])).rows[0];
        const f = it && path.join(DATA_DIR, 'comfy', 'cast', `${Number(it.id)}-${String(b.castId).replace(/[^\w-]/g, '')}.img`);
        if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'บทนี้ยังไม่มีภาพตัวละครเดิม' });
        src = f; ext = fs.existsSync(`${f}.ext`) ? fs.readFileSync(`${f}.ext`, 'utf8').trim() : '.png';
      } else return res.status(400).json({ error: 'เลือกภาพก่อน' });
      if (!MIME[ext] || !/^image\//.test(MIME[ext])) ext = '.png';
      const m = meta(req.uid, slug); if (b.name) m.name = clean(b.name, 40);
      if (m.poses.length >= 60) return res.status(400).json({ error: 'ตัวละครนี้มีครบ 60 ท่าแล้ว ลบท่าที่ไม่ใช้ก่อน' });
      const p = { id: crypto.randomBytes(4).toString('hex'), ...labels(b), ext, at: Date.now() };
      fs.mkdirSync(cDir(req.uid, slug), { recursive: true });
      fs.copyFileSync(src, poseFile(req.uid, slug, p));
      m.poses.push(p); saveMeta(req.uid, m); touch(req.uid);
      res.json({ char: charView(m), pose: p.id });
    } finally { if (tmp) fs.rm(tmp, { force: true }, () => {}); }
  }));
  app.patch('/api/drama/chars/:slug/poses/:pose', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const p = m.poses.find((x) => x.id === req.params.pose);
    if (!p) return res.status(404).json({ error: 'ไม่พบท่านี้' });
    Object.assign(p, labels({ ...p, ...req.body })); saveMeta(req.uid, m); touch(req.uid);
    res.json({ char: charView(m) });
  }));
  // ⭐ ภาพต้นแบบของตัวละคร (ใช้เป็น image1 ตอนสร้างภาพช็อต) · ส่ง pose ว่าง = ยกเลิก
  app.put('/api/drama/chars/:slug/main', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const id = String(req.body?.pose || '');
    if (id && !m.poses.some((p) => p.id === id)) return res.status(404).json({ error: 'ไม่พบท่านี้' });
    if (id) m.main = id; else delete m.main; saveMeta(req.uid, m);
    res.json({ char: charView(m) });
  }));
  app.put('/api/drama/chars/:slug/profile', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); if (!slug) return res.status(400).json({ error: 'ชื่ออังกฤษของตัวละครไม่ถูกต้อง' });
    const m = meta(req.uid, slug); const b = req.body || {}; const p = profileOf(m);
    for (const [k, n] of Object.entries(PF_TXT)) if (b[k] !== undefined) p[k] = String(b[k] ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
    if (Array.isArray(b.props)) p.props = [...new Set(b.props.map((x) => toSlug(x, 40)).filter(Boolean))].slice(0, 6);
    // เสียงประจำตัวละคร (ElevenLabs) · ใช้กับทุกบท/ทุกเรื่องที่ผูกตัวละครนี้
    if (b.voiceId !== undefined) { p.voiceId = /^[\w-]{6,60}$/.test(String(b.voiceId || '')) ? String(b.voiceId) : ''; p.voiceName = p.voiceId ? String(b.voiceName || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 80) : ''; }
    if (b.kind !== undefined) p.kind = b.kind === 'animal' ? 'animal' : 'person'; // 🐾 สัตว์: ไม่พูด ไม่มีเสียง ใช้ภาพอ้างอิงวาดภาพช็อต
    if (b.name !== undefined && String(b.name).trim()) m.name = String(b.name).trim().slice(0, 40);
    m.profile = p; saveMeta(req.uid, m); touch(req.uid);
    res.json({ char: charView(m) });
  }));
  // 👗 ตู้เสื้อผ้าของตัวละคร: ชุดที่ใช้ซ้ำได้ทุกฉาก/ทุกเรื่อง { id, en, th } · en ส่งตรงไปพรอมต์ (ไม่กรองคำ)
  app.post('/api/drama/chars/:slug/wardrobe', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); if (!slug) return res.status(400).json({ error: 'ชื่ออังกฤษของตัวละครไม่ถูกต้อง' });
    const m = meta(req.uid, slug); const p = profileOf(m); const b = req.body || {};
    const en = String(b.en ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 400); if (!en) return res.status(400).json({ error: 'ยังไม่มีพรอมต์ชุด' });
    const th = String(b.th ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 60);
    let w = p.wardrobe.find((x) => x.en.toLowerCase() === en.toLowerCase());
    if (w) { if (th) w.th = th; } else { if (p.wardrobe.length >= 40) return res.status(400).json({ error: 'ตู้เสื้อผ้าเต็ม (40 ชุด) · ลบชุดที่ไม่ใช้ก่อน' }); w = { id: crypto.randomBytes(4).toString('hex'), en, th, at: Date.now() }; p.wardrobe.push(w); }
    m.profile = p; saveMeta(req.uid, m); touch(req.uid);
    res.json({ char: charView(m), item: w });
  }));
  app.delete('/api/drama/chars/:slug/wardrobe/:id', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const p = profileOf(m);
    p.wardrobe = p.wardrobe.filter((x) => x.id !== req.params.id); m.profile = p; saveMeta(req.uid, m); touch(req.uid);
    res.json({ char: charView(m) });
  }));
  app.delete('/api/drama/chars/:slug/poses/:pose', auth, admin(async (req, res) => {
    const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const p = m.poses.find((x) => x.id === req.params.pose);
    if (p) { fs.rmSync(poseFile(req.uid, slug, p), { force: true }); m.poses = m.poses.filter((x) => x !== p); saveMeta(req.uid, m); touch(req.uid); }
    res.json({ char: charView(m) });
  }));

  // ---------- คลังภาพแบบชื่อเดียว (ฉาก loc/ · สินค้า prop/) · <drive>/<slug>/<slug>_<nn>.png ----------
  // ใช้ร่วม: เพิ่มจากไฟล์/ผลงาน ComfyUI · ลบ · ⭐ ภาพต้นแบบ · ใช้เป็นภาพอ้างอิงใน 🎨
  function imgLib({ dir, route, drive, what, max = 60 }) {
    const root = path.join(DIR, dir); fs.mkdirSync(root, { recursive: true });
    const uDir = (uid) => path.join(root, String(Number(uid)));
    const sDir = (uid, slug) => path.join(uDir(uid), slug);
    const meta = (uid, slug) => readJ(path.join(sDir(uid, slug), 'meta.json'), null) || { slug, name: '', imgs: [] };
    const save = (uid, m) => writeJ(path.join(sDir(uid, m.slug), 'meta.json'), m);
    const list = (uid) => (fs.existsSync(uDir(uid)) ? fs.readdirSync(uDir(uid)) : []).filter((s) => toSlug(s) === s).map((s) => meta(uid, s)).filter((m) => m.imgs.length || m.name || Object.keys(m.assets || {}).length);
    const view = (m) => { const names = locNames(m.slug, m.imgs); return { slug: m.slug, name: m.name || '', group: dir === 'locs' ? locGroup(m) : m.group || '', main: m.imgs.some((x) => x.id === m.main) ? m.main : '', imgs: m.imgs.map((im) => ({ ...im, file: names[im.id], url: `api/drama/${route}/${m.slug}/${im.id}?v=${im.at}` })),
      assets: Object.fromEntries(Object.entries(m.assets || {}).map(([k, a]) => [k, { ext: a.ext, at: a.at, size: a.size || 0, url: `api/drama/${route}/${m.slug}/asset/${k}?v=${a.at}` }])) }; };
    const file = (uid, slug, im) => path.join(sDir(uid, slug), `${im.id}${im.ext || '.png'}`);
    function forRef(uid, slug, id) {
      if (!slug || toSlug(slug) !== slug) return null;
      const m = meta(uid, slug); const im = m.imgs.find((x) => x.id === id) || m.imgs.find((x) => x.id === m.main) || m.imgs[0]; if (!im) return null;
      const f = file(uid, slug, im); if (!fs.existsSync(f)) return null;
      return { file: f, name: locNames(slug, m.imgs)[im.id], sub: `${drive}/${slug}`, id: im.id };
    }
    app.get(`/api/drama/${route}`, auth, admin(async (req, res) => { res.json({ items: list(req.uid).map(view) }); }));
    app.get(`/api/drama/${route}/:slug/:img`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const im = m.imgs.find((x) => x.id === req.params.img);
      const f = im && file(req.uid, slug, im);
      if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ไม่พบภาพ' });
      res.setHeader('content-type', MIME[im.ext] || 'image/png'); res.setHeader('cache-control', 'private, max-age=86400'); fs.createReadStream(f).pipe(res);
    }));
    // เพิ่มภาพ: อัปไฟล์ (img) · จากผลงาน ComfyUI (job + f) · main=1 ตั้งเป็นภาพต้นแบบ
    app.post(`/api/drama/${route}/:slug/imgs`, auth, up.single('img'), admin(async (req, res) => {
      const tmp = req.file?.path;
      try {
        const slug = toSlug(req.params.slug);
        if (!slug || slug !== String(req.params.slug)) return res.status(400).json({ error: `ชื่ออังกฤษของ${what}ใช้ได้แค่ a-z 0-9 และ - เช่น ${drive === 'prop' ? 'pakaoma' : 'boy-room'}` });
        const b = req.body || {}; let src = null, ext = '.png';
        if (req.file) { if (!IMG_EXT[req.file.mimetype]) return res.status(400).json({ error: 'ใช้ไฟล์ภาพ PNG / JPG / WEBP' }); src = req.file.path; ext = IMG_EXT[req.file.mimetype]; }
        else if (b.job) {
          const j = /^[\w-]{4,40}$/.test(b.job) ? readJ(path.join(DATA_DIR, 'comfy', 'jobs', `${b.job}.json`)) : null;
          const o = j && (j.outputs || []).find((x) => x.f === b.f && x.kind === 'image');
          const f = o && path.join(DATA_DIR, 'comfy', 'out', j.id, o.f);
          if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ไม่พบภาพในงาน ComfyUI (หมดอายุ?)' });
          src = f; ext = (path.extname(f) || '.png').toLowerCase();
        } else return res.status(400).json({ error: 'เลือกภาพก่อน' });
        if (!MIME[ext] || !/^image\//.test(MIME[ext])) ext = '.png';
        const m = meta(req.uid, slug); if (b.name) m.name = clean(b.name, 40);
        if (m.imgs.length >= max) return res.status(400).json({ error: `${what}นี้มีครบ ${max} ภาพแล้ว ลบภาพที่ไม่ใช้ก่อน` });
        const role = PROP_ROLES.includes(String(b.role || '')) ? String(b.role) : '';
        const angle = route === 'locs' ? clean(b.angle, 30) : ''; // 📐 ภาพมุมฉาก (เช่น reverse) ที่เพิ่มจากงาน ComfyUI
        const im = { id: crypto.randomBytes(4).toString('hex'), ext, at: Date.now(), ...(req.file ? { orig: true } : {}), ...(role ? { role } : {}), ...(angle ? { angle } : {}) };
        fs.mkdirSync(sDir(req.uid, slug), { recursive: true }); fs.copyFileSync(src, file(req.uid, slug, im));
        m.imgs.push(im); if (String(b.main) === '1' || (!m.main && req.file && drive === 'prop')) m.main = im.id;
        save(req.uid, m); touch(req.uid);
        res.json({ [route === 'locs' ? 'loc' : 'item']: view(m), img: im.id });
      } finally { if (tmp) fs.rm(tmp, { force: true }, () => {}); }
    }));
    app.delete(`/api/drama/${route}/:slug/imgs/:img`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const im = m.imgs.find((x) => x.id === req.params.img);
      if (im) { fs.rmSync(file(req.uid, slug, im), { force: true }); m.imgs = m.imgs.filter((x) => x !== im); if (m.main === im.id) delete m.main; save(req.uid, m); touch(req.uid); }
      res.json({ [route === 'locs' ? 'loc' : 'item']: view(m) });
    }));
    // ตั้งหน้าที่ของภาพ (หน้า/ข้าง/หลัง/บน/โลโก้/มือถือ…)
    app.put(`/api/drama/${route}/:slug/imgs/:img`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const im = m.imgs.find((x) => x.id === req.params.img);
      if (!im) return res.status(404).json({ error: 'ไม่พบภาพนี้' });
      const role = String(req.body?.role || ''); if (role && !PROP_ROLES.includes(role)) return res.status(400).json({ error: 'หน้าที่ภาพไม่ถูกต้อง' });
      if (role) im.role = role; else delete im.role; save(req.uid, m);
      res.json({ [route === 'locs' ? 'loc' : 'item']: view(m) });
    }));
    // 🗂️ ย้ายหมวด (คลังฉาก) · ว่าง = กลับไปให้ระบบจัดเอง
    if (route === 'locs') app.put(`/api/drama/${route}/:slug/group`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); if (!slug || !fs.existsSync(sDir(req.uid, slug))) return res.status(404).json({ error: 'ไม่พบฉากนี้' });
      const m = meta(req.uid, slug); const g = clean(req.body?.group, 30);
      if (g) m.group = g; else delete m.group; save(req.uid, m);
      res.json({ loc: view(m) });
    }));
    app.put(`/api/drama/${route}/:slug/main`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const id = String(req.body?.img || '');
      if (id && !m.imgs.some((x) => x.id === id)) return res.status(404).json({ error: 'ไม่พบภาพนี้' });
      if (id) m.main = id; else delete m.main; save(req.uid, m);
      res.json({ [route === 'locs' ? 'loc' : 'item']: view(m) });
    }));
    // Drive: ทุกภาพ + ไฟล์ข้อความเพิ่ม (เช่น ลิงก์สินค้า) จาก extra(uid) → [{ slug, name, text }]
    const want = async (uid, w, extra) => {
      for (const m of list(uid)) { const names = locNames(m.slug, m.imgs); for (const im of m.imgs) w.set(`${drive}:${m.slug}:${im.id}`, { dir: `${drive}/${m.slug}`, name: names[im.id], ver: String(im.at), load: () => { const f = file(uid, m.slug, im); return fs.existsSync(f) ? fs.readFileSync(f) : null; } });
        for (const [k, a] of Object.entries(m.assets || {})) w.set(`${drive}:${m.slug}:asset:${k}`, { dir: `${drive}/${m.slug}`, name: `${m.slug}${k === 'glb' ? '' : `_${k}`}${a.ext}`, ver: String(a.at), load: () => { const f = aFile(uid, m.slug, k, a.ext); return fs.existsSync(f) ? fs.readFileSync(f) : null; } }); }
      for (const x of (await extra?.(uid)) || []) { const buf = Buffer.from(x.text, 'utf8'); w.set(`${drive}:${x.slug}:${x.name}`, { dir: `${drive}/${x.slug}`, name: x.name, ver: crypto.createHash('md5').update(buf).digest('hex').slice(0, 12), load: () => buf }); }
    };
    // เก็บภาพจากผลงาน ComfyUI เข้าคลังเอง (งานที่ส่งพร้อม "เก็บเข้าคลังฉาก") · กันซ้ำตาม job+f
    function keepJob(uid, slug, j, f, name = '', group = '', angle = '') {
      slug = toSlug(slug); if (!slug) return null;
      const o = (j.outputs || []).find((x) => x.f === f && x.kind === 'image'); const src = o && path.join(DATA_DIR, 'comfy', 'out', j.id, o.f);
      if (!src || !fs.existsSync(src)) return null;
      const m = meta(uid, slug); if (name && !m.name) m.name = clean(name, 40); if (group && !m.group) m.group = clean(group, 30);
      if (m.imgs.some((x) => x.src === `${j.id}/${f}`)) return null; if (m.imgs.length >= max) return null;
      const ext = MIME[(path.extname(src) || '.png').toLowerCase()] ? (path.extname(src) || '.png').toLowerCase() : '.png';
      const im = { id: crypto.randomBytes(4).toString('hex'), ext, at: Date.now(), src: `${j.id}/${f}`, ...(angle ? { angle: clean(angle, 30) } : {}) };
      fs.mkdirSync(sDir(uid, slug), { recursive: true }); fs.copyFileSync(src, file(uid, slug, im));
      m.imgs.push(im); save(uid, m); return im.id;
    }
    // เก็บภาพจากไฟล์ในหน่วยความจำ (เช่น ภาพสินค้าที่โหลดจากลิงก์ร้าน) · กันซ้ำตาม src · main=true หรือยังไม่มีต้นแบบ → ตั้ง ⭐
    function addBuf(uid, slug, buf, ext, { main = false, name = '', src = '' } = {}) {
      slug = toSlug(slug); if (!slug || !buf?.length) return null;
      const m = meta(uid, slug); if (name && !m.name) m.name = clean(name, 40);
      if (src && m.imgs.some((x) => x.src === src)) return null; if (m.imgs.length >= max) return null;
      if (!MIME[ext] || !/^image\//.test(MIME[ext])) ext = '.jpg';
      const im = { id: crypto.randomBytes(4).toString('hex'), ext, at: Date.now(), ...(src ? { src } : {}) };
      fs.mkdirSync(sDir(uid, slug), { recursive: true }); fs.writeFileSync(file(uid, slug, im), buf);
      m.imgs.push(im); if (main || !m.main) m.main = im.id; save(uid, m); return im.id;
    }
    const srcs = (uid, slug) => meta(uid, toSlug(slug)).imgs.map((x) => x.src).filter(Boolean);
    // ภาพตามหน้าที่ (เช่น hand) · null ถ้าไม่มี
    function forRole(uid, slug, role) {
      if (!slug || toSlug(slug) !== slug) return null; const m = meta(uid, slug); const im = m.imgs.find((x) => x.role === role); if (!im) return null;
      const f = file(uid, slug, im); return fs.existsSync(f) ? { file: f, name: locNames(slug, m.imgs)[im.id], sub: `${drive}/${slug}`, id: im.id } : null;
    }
    // ไฟล์ประกอบ (สินค้า): โมเดล 3D (.glb) · คลิปหมุนรอบ (.mp4/.webm)
    const ASSET = { glb: { exts: ['.glb'], mime: 'model/gltf-binary' }, spin: { exts: ['.mp4', '.webm'], mime: '' } };
    const aFile = (uid, slug, kind, ext) => path.join(sDir(uid, slug), `${kind}${ext}`);
    const assetOf = (uid, slug, kind) => { const a = meta(uid, slug).assets?.[kind]; const f = a && aFile(uid, slug, kind, a.ext); return f && fs.existsSync(f) ? { ...a, file: f } : null; };
    app.post(`/api/drama/${route}/:slug/asset`, auth, upBig.single('file'), admin(async (req, res) => {
      const tmp = req.file?.path;
      try {
        const slug = toSlug(req.params.slug); const kind = String(req.body?.kind || ''); const A = ASSET[kind];
        if (!slug || !A) return res.status(400).json({ error: 'ข้อมูลไม่ถูกต้อง' }); if (!req.file) return res.status(400).json({ error: 'เลือกไฟล์ก่อน' });
        const ext = (path.extname(req.file.originalname || '') || (kind === 'spin' ? (/webm/.test(req.file.mimetype) ? '.webm' : '.mp4') : '.glb')).toLowerCase();
        if (!A.exts.includes(ext)) return res.status(400).json({ error: kind === 'glb' ? 'ใช้ไฟล์ .glb' : 'ใช้ไฟล์ .mp4 หรือ .webm' });
        if (kind === 'glb' && fs.readFileSync(req.file.path).subarray(0, 4).toString('latin1') !== 'glTF') return res.status(400).json({ error: 'ไฟล์นี้ไม่ใช่ GLB' });
        const m = meta(req.uid, slug); fs.mkdirSync(sDir(req.uid, slug), { recursive: true });
        for (const e of A.exts) fs.rmSync(aFile(req.uid, slug, kind, e), { force: true });
        fs.copyFileSync(req.file.path, aFile(req.uid, slug, kind, ext));
        m.assets = { ...(m.assets || {}), [kind]: { ext, at: Date.now(), size: req.file.size } }; save(req.uid, m); touch(req.uid);
        res.json({ item: view(m) });
      } finally { if (tmp) fs.rm(tmp, { force: true }, () => {}); }
    }));
    app.get(`/api/drama/${route}/:slug/asset/:kind`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); const a = ASSET[req.params.kind] && assetOf(req.uid, slug, req.params.kind);
      if (!a) return res.status(404).json({ error: 'ยังไม่มีไฟล์' });
      res.setHeader('content-type', ASSET[req.params.kind].mime || MIME[a.ext] || 'application/octet-stream'); res.setHeader('cache-control', 'private, max-age=3600');
      fs.createReadStream(a.file).pipe(res);
    }));
    app.delete(`/api/drama/${route}/:slug/asset/:kind`, auth, admin(async (req, res) => {
      const slug = toSlug(req.params.slug); const m = meta(req.uid, slug); const a = m.assets?.[req.params.kind];
      if (a) { fs.rmSync(aFile(req.uid, slug, req.params.kind, a.ext), { force: true }); delete m.assets[req.params.kind]; save(req.uid, m); touch(req.uid); }
      res.json({ item: view(m) });
    }));
    return { list, view, forRef, forRole, assetOf, want, keepJob, addBuf, srcs };
  }
  const LOC = imgLib({ dir: 'locs', route: 'locs', drive: 'loc', what: 'ฉาก' });
  const PROP = imgLib({ dir: 'props', route: 'props', drive: 'prop', what: 'สินค้า' });
  const locFor = LOC.forRef; const locList = LOC.list; const propFor = PROP.forRef; const propRole = PROP.forRole; const propAsset = PROP.assetOf;
  const locKeep = (uid, slug, j, f, name, group = '', angle = '') => { const id = LOC.keepJob(uid, slug, j, f, name, group, angle); if (id) touch(uid); return id; };
  // ผลงาน ComfyUI → ท่าในคลังตัวละครอัตโนมัติ (สร้างตัวละคร/สัตว์ทีละชุดแล้วรอคิว pod)
  const charKeep = (uid, slug, j, f, lb = {}) => {
    const o = (j.outputs || []).find((x) => x.f === f && x.kind === 'image'); const src = o && path.join(DATA_DIR, 'comfy', 'out', j.id, o.f);
    if (!src || !fs.existsSync(src)) return false;
    return importPose(uid, slug, { buf: fs.readFileSync(src), ext: (path.extname(src) || '.png').toLowerCase(), src: `${j.id}/${f}`, ...lb }) === 'ok';
  };
  // ข้อมูลสินค้า (ชื่อ ลิงก์ จุดขาย วิธีใช้ โฟลเดอร์) อยู่ในคลังพรอมต์หมวด prop · ภาพอยู่ในคลังภาพ prop/<slug>
  const LINKS = ['shopee', 'tiktok', 'lazada', 'facebook', 'google'];
  async function propItems(uid) {
    const rows = (await q("SELECT i.id, i.title, i.data, i.folder_id, f.name folder FROM prompt_items i LEFT JOIN prompt_folders f ON f.id=i.folder_id WHERE i.user_id=$1 AND i.kind='prop' ORDER BY i.id", [uid])).rows;
    return rows.map((r) => { const d = typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data || {}; return { itemId: r.id, title: r.title, folder: r.folder || '', folderId: r.folder_id, slug: toSlug(d.slug || ''), links: Object.fromEntries(LINKS.map((k) => [k, clean(d.links?.[k], 500)])), pitch: clean(d.pitch, 400), uses: (Array.isArray(d.uses) ? d.uses : []).map((u) => clean(u, 20)).filter(Boolean),
      // ขนาดจริง (ซม.) ใช้บอก AI ให้สินค้าขนาดถูก · ที่มาภาพ: ถ่ายเอง / จากร้านออนไลน์
      size: Object.fromEntries(['w', 'h', 'd'].map((k) => [k, Math.max(0, Math.min(500, Number(d.size?.[k]) || 0))])), src: d.src === 'online' ? 'online' : 'own', aff: affOf(d.aff) }; }).filter((x) => x.slug);
  }
  // ข้อมูล Affiliate ของสินค้า (ราคา · % ค่าคอม · ลิงก์หน้าสินค้า) · null = ไม่ใช่สินค้า Affiliate
  function affOf(a) {
    if (!a || typeof a !== 'object') return null;
    const price = Math.max(0, Math.min(1e7, Number(a.price) || 0)); const rate = Math.max(0, Math.min(100, Number(a.rate) || 0));
    return { price, rate, comm: Math.round(price * rate) / 100, url: /^https:\/\/\S+$/.test(a.url || '') ? clean(a.url, 300) : '', itemId: clean(a.itemId, 30), shopId: clean(a.shopId, 30),
      sold: Math.max(0, Number(a.sold) || 0), star: Math.max(0, Math.min(5, Number(a.star) || 0)), pack: clean(a.pack, 40), at: Number(a.at) || 0 };
  }
  // รายการสินค้าพร้อมภาพ (หน้า 📦 · หน้าบท · 🎨)
  app.get('/api/drama/products', auth, admin(async (req, res) => {
    const lib = Object.fromEntries(PROP.list(req.uid).map((m) => [m.slug, PROP.view(m)]));
    res.json({ items: (await propItems(req.uid)).map((p) => ({ ...p, imgs: lib[p.slug]?.imgs || [], main: lib[p.slug]?.main || '', assets: lib[p.slug]?.assets || {} })) });
  }));
  const propLinksText = (p) => [`${p.title}`, p.pitch, p.aff?.price ? `ราคา ฿${p.aff.price}${p.aff.rate ? ` · ค่าคอม ${p.aff.rate}% (≈฿${p.aff.comm}/ชิ้น)` : ''}` : '', '', ...LINKS.filter((k) => p.links[k]).map((k) => `${k[0].toUpperCase()}${k.slice(1)}: ${p.links[k]}`), p.aff?.url ? `หน้าสินค้า: ${p.aff.url}` : ''].filter((x, i) => x || i === 3).join('\n').trim() + '\n';

  // ---------- 📥 นำเข้าสินค้า Affiliate: ชุดพร้อมใช้ (seed/*.json) หรือรายการที่วางมาเอง ----------
  // แต่ละสินค้า: สร้าง/อัปเดตรายการในคลัง 📦 (โฟลเดอร์ = หมวด) + โหลดภาพจากร้านเข้าคลังภาพ prop/<slug> (ภาพแรก = ⭐) → ขึ้น Drive เอง
  // ซ้ำได้: สินค้าเดิม (slug หรือรหัสสินค้าเดียวกัน) แค่อัปเดตราคา/ค่าคอม/ลิงก์ · ภาพที่มีแล้วไม่โหลดซ้ำ · ชื่อ/จุดขายที่แก้เองไม่ถูกทับ
  const IMG_HOST = /^https:\/\/([a-z0-9-]+\.)*(susercontent\.com|shopee\.co\.th|shopee\.com|shopeemobile\.com)\//i;
  const packs = () => { try { return fs.readdirSync(SEED_DIR).filter((f) => /^[a-z0-9-]+\.json$/.test(f)).map((f) => readJ(path.join(SEED_DIR, f))).filter((p) => p?.id && Array.isArray(p.items)); } catch { return []; } };
  const impItem = (x, pack = '') => {
    const itemId = clean(x?.itemId, 30).replace(/\D/g, '');
    const slug = toSlug(x?.slug || (itemId ? `sp-${itemId}` : x?.title)); const title = clean(x?.title, 120); const link = clean(x?.link, 500);
    if (!slug || !title || !/^https:\/\/\S+$/.test(link)) return null;
    return { slug, title, link, pitch: clean(x.pitch, 400), uses: (Array.isArray(x.uses) ? x.uses : []).map((u) => clean(u, 20)).filter((u) => ['hold', 'wear', 'drape', 'use', 'place'].includes(u)),
      imgs: (Array.isArray(x.imgs) ? x.imgs : []).map((u) => clean(u, 400)).filter((u) => IMG_HOST.test(u)).slice(0, 5),
      aff: { price: x.price, rate: x.rate, url: x.url, itemId, shopId: clean(x.shopId, 30).replace(/\D/g, ''), sold: x.sold, star: x.star, pack } };
  };
  async function fetchImg(url) {
    const r = await fetch(url, { headers: { accept: 'image/jpeg,image/png,image/webp,image/*;q=0.8', 'user-agent': 'Mozilla/5.0 (McRich product import)' }, signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    if (!IMG_HOST.test(r.url || url)) throw new Error('ลิงก์ภาพพาไปเว็บอื่น');
    const type = String(r.headers.get('content-type') || '').split(';')[0].trim(); const ext = IMG_EXT[type] || (type === 'image/jpg' ? '.jpg' : '');
    if (!ext) throw new Error(`ไม่ใช่ไฟล์ภาพ (${type || 'ไม่ทราบชนิด'})`);
    const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 500 || buf.length > 15e6) throw new Error('ขนาดภาพผิดปกติ');
    return { buf, ext };
  }
  const IMP = new Map(); // uid → { running, pack, folder, total, done, made, updated, imgs, fails[], at }
  async function runImport(uid, folderName, list, pack) {
    const st = { running: true, pack, folder: folderName, total: list.length, done: 0, made: 0, updated: 0, imgs: 0, fails: [], at: Date.now() }; IMP.set(uid, st);
    try {
      let fid = (await q('SELECT id FROM prompt_folders WHERE user_id=$1 AND name=$2 LIMIT 1', [uid, folderName])).rows[0]?.id;
      if (!fid) fid = (await q('INSERT INTO prompt_folders(user_id, name) VALUES($1,$2) RETURNING id', [uid, folderName])).rows[0].id;
      const rows = (await q("SELECT id, data FROM prompt_items WHERE user_id=$1 AND kind='prop'", [uid])).rows.map((r) => ({ id: r.id, d: typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data || {} }));
      for (const x of list) {
        try {
          const ex = rows.find((r) => toSlug(r.d.slug || '') === x.slug) || (x.aff.itemId ? rows.find((r) => String(r.d.aff?.itemId || '') === x.aff.itemId) : null);
          const slug = ex ? toSlug(ex.d.slug) : x.slug;
          const aff = { ...affOf({ ...(ex?.d.aff || {}), ...Object.fromEntries(Object.entries(x.aff).filter(([, v]) => v !== '' && v != null)) }), at: Date.now() };
          if (ex) {
            const d = { ...ex.d, slug, links: { ...(ex.d.links || {}), shopee: x.link }, aff, src: ex.d.src || 'online', pitch: ex.d.pitch || x.pitch, uses: ex.d.uses?.length ? ex.d.uses : (x.uses.length ? x.uses : ['hold']) };
            await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [ex.id, uid, d]); ex.d = d; st.updated++;
          } else {
            const n = (await q('SELECT count(*)::int n FROM prompt_items WHERE user_id=$1', [uid])).rows[0].n;
            if (n >= 2000) throw new Error('คลังเต็ม 2000 รายการ');
            const d = { slug, links: { shopee: x.link }, pitch: x.pitch, uses: x.uses.length ? x.uses : ['hold'], src: 'online', size: { w: 0, h: 0, d: 0 }, aff };
            const id = (await q('INSERT INTO prompt_items(user_id, folder_id, kind, title, data) VALUES($1,$2,$3,$4,$5) RETURNING id', [uid, fid, 'prop', x.title, d])).rows[0].id;
            rows.push({ id, d }); st.made++;
          }
          const have = new Set(PROP.srcs(uid, slug));
          for (const [i, u] of x.imgs.entries()) {
            if (have.has(u)) continue;
            try { const { buf, ext } = await fetchImg(u); if (PROP.addBuf(uid, slug, buf, ext, { main: i === 0, name: x.title, src: u })) st.imgs++; }
            catch (e) { st.fails.push(`${x.title.slice(0, 30)} ภาพ ${i + 1}: ${String(e.message).slice(0, 60)}`); }
          }
        } catch (e) { st.fails.push(`${x.title.slice(0, 30)}: ${String(e.message).slice(0, 80)}`); }
        st.done++;
      }
      await q('UPDATE prompt_folders SET updated_at=now() WHERE id=$1', [fid]);
    } catch (e) { st.fails.push(String(e.message).slice(0, 120)); log('prop import fail', uid, String(e.message).slice(0, 160)); }
    st.running = false; st.at = Date.now(); touch(uid, 3000);
  }
  // ชุดพร้อมนำเข้า + นำเข้าไปแล้วกี่ตัว
  app.get('/api/drama/products/packs', auth, admin(async (req, res) => {
    const have = new Set((await propItems(req.uid)).flatMap((p) => [p.slug, p.aff?.itemId].filter(Boolean)));
    res.json({ packs: packs().map((p) => { const it = p.items.map((x) => impItem(x, p.id)).filter(Boolean); return { id: p.id, name: clean(p.name, 80), folder: clean(p.folder, 60), note: clean(p.note, 300), at: clean(p.at, 20), count: it.length, have: it.filter((x) => have.has(x.slug) || (x.aff.itemId && have.has(x.aff.itemId))).length, items: it.map((x) => ({ title: x.title, price: Number(x.aff.price) || 0, rate: Number(x.aff.rate) || 0, img: x.imgs[0] || '' })) }; }), job: IMP.get(req.uid) || null });
  }));
  // เริ่มนำเข้า: { pack } หรือ { folder, items: [...] } · ทำเบื้องหลัง ดูความคืบหน้าที่ GET /api/drama/products/import
  app.post('/api/drama/products/import', auth, admin(async (req, res) => {
    if (IMP.get(req.uid)?.running) return res.status(409).json({ error: 'กำลังนำเข้าชุดก่อนหน้าอยู่ รอสักครู่' });
    const b = req.body || {}; let folder = '', list = [], pack = '';
    if (b.pack) { const p = packs().find((x) => x.id === String(b.pack)); if (!p) return res.status(404).json({ error: 'ไม่พบชุดสินค้านี้' }); pack = p.id; folder = clean(p.folder || p.name, 60); list = p.items.map((x) => impItem(x, p.id)); }
    else { folder = clean(b.folder, 60); list = (Array.isArray(b.items) ? b.items : []).slice(0, 100).map((x) => impItem(x)); }
    list = list.filter(Boolean);
    if (!folder) return res.status(400).json({ error: 'ตั้งชื่อหมวดก่อน' });
    if (!list.length) return res.status(400).json({ error: 'ไม่มีสินค้าที่นำเข้าได้ (ต้องมีชื่อสินค้า + ลิงก์ Affiliate https://)' });
    runImport(req.uid, folder, list, pack).catch((e) => log("prop import crash", String(e.message).slice(0, 160))); // ไม่รอ
    res.json({ started: true, total: list.length, folder });
  }));
  app.get('/api/drama/products/import', auth, admin(async (req, res) => { res.json({ job: IMP.get(req.uid) || null }); }));

  // ภาพท่าตามรหัสตรงตัว (ไม่เลือกท่าอื่นแทน) ใช้กับภาพอ้างอิง
  function poseExact(uid, slug, id) {
    if (!slug || toSlug(slug) !== slug) return null;
    const m = meta(uid, slug); const p = m.poses.find((x) => x.id === id); if (!p) return null;
    const f = poseFile(uid, slug, p); if (!fs.existsSync(f)) return null;
    return { file: f, name: poseNames(slug, m.poses)[p.id], sub: `char/${slug}`, id: p.id };
  }
  // ---------- Google Drive ----------
  const G = 'https://www.googleapis.com';
  const gfetch = async (at, url, init = {}) => {
    const r = await fetch(url, { ...init, headers: { authorization: `Bearer ${at}`, ...(init.headers || {}) }, signal: AbortSignal.timeout(init.timeout || 120000) });
    const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(`drive ${r.status} ${j.error?.message || ''}`.trim()); e.status = r.status; throw e; }
    return j;
  };
  const mkFolder = (at, name, parent) => gfetch(at, `${G}/drive/v3/files?fields=id`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) }).then((j) => j.id);
  const multipart = (metaObj, buf, mime) => {
    const b = `mcrich${crypto.randomBytes(8).toString('hex')}`;
    return { body: Buffer.concat([Buffer.from(`--${b}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metaObj)}\r\n--${b}\r\ncontent-type: ${mime}\r\n\r\n`), buf, Buffer.from(`\r\n--${b}--`)]), type: `multipart/related; boundary=${b}` };
  };
  const createFile = async (at, parent, name, buf, mime) => { const m = multipart({ name, parents: [parent] }, buf, mime); return (await gfetch(at, `${G}/upload/drive/v3/files?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'content-type': m.type }, body: m.body, timeout: 600000 })).id; };
  const updateFile = async (at, id, name, buf, mime) => { const m = multipart({ name }, buf, mime); await gfetch(at, `${G}/upload/drive/v3/files/${id}?uploadType=multipart&fields=id`, { method: 'PATCH', headers: { 'content-type': m.type }, body: m.body, timeout: 600000 }); };
  const moveFile = async (at, id, name, from, to) => {
    const qs = new URLSearchParams({ fields: 'id' }); if (from !== to) { qs.set('addParents', to); qs.set('removeParents', from); }
    await gfetch(at, `${G}/drive/v3/files/${id}?${qs}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
  };

  const stFile = (uid) => path.join(STATE, `${Number(uid)}.json`);
  const status = new Map(); // uid → { at, ok, err, up, moved, running }
  const timers = new Map(); const running = new Map();
  // เรียกทุกครั้งที่บท/ตัวละคร/คลิปเปลี่ยน · รวมงานแล้วซิงก์หลัง 15 วิ (กันส่งถี่)
  function touch(uid, delay = 15000) {
    uid = Number(uid); if (!uid) return;
    clearTimeout(timers.get(uid));
    timers.set(uid, setTimeout(() => { timers.delete(uid); run(uid); }, delay));
  }
  async function run(uid) {
    if (running.get(uid)) { running.set(uid, 'again'); return; }
    running.set(uid, true);
    try { await syncUser(uid); } catch (e) { log('drama sync fail', uid, String(e.message).slice(0, 160)); status.set(uid, { ...(status.get(uid) || {}), at: Date.now(), ok: false, err: String(e.message).slice(0, 160) }); }
    const again = running.get(uid) === 'again'; running.delete(uid);
    if (again) touch(uid, 3000);
  }

  // สิ่งที่ควรมีใน Drive ตอนนี้: key → { dir, name, ver, load() }
  async function desired(uid) {
    const want = new Map(); const warn = [];
    const chars = charList(uid);
    for (const m of chars) { const names = poseNames(m.slug, m.poses); for (const p of m.poses) want.set(`pose:${m.slug}:${p.id}`, { dir: `char/${m.slug}`, name: names[p.id], ver: String(p.at), load: () => { const f = poseFile(uid, m.slug, p); return fs.existsSync(f) ? fs.readFileSync(f) : null; } }); }
    await LOC.want(uid, want);
    await PROP.want(uid, want, async (u) => (await propItems(u)).filter((p) => p.pitch || Object.values(p.links).some(Boolean)).map((p) => ({ slug: p.slug, name: 'links.txt', text: propLinksText(p) })));
    const its = (await q("SELECT id, title, data FROM prompt_items WHERE user_id=$1 AND kind='script' ORDER BY id", [uid])).rows;
    const taken = new Map();
    for (const it of its) {
      const D = it.data || {}; const code = storyCode(D);
      if (!code) continue;
      const k = `${code}/s${seasonNo(D)}`;
      if (taken.has(k)) { warn.push(`บท "${it.title}" ใช้รหัส ${code} Season ${seasonNo(D)} ซ้ำกับ "${taken.get(k)}" · ข้ามไป`); continue; }
      taken.set(k, it.title);
      const cmap = new Map(chars.map((m) => [m.slug, m]));
      const castInfo = (D.cast || []).map((c) => { const slug = castSlug(D, c.id); const m = cmap.get(slug); return { slug, name: c.name || '', role: c.role || '', voice: c.voice || '', detail: c.detail || '', poses: m ? Object.values(poseNames(slug, m.poses)).map((n) => `char/${slug}/${n}`) : [] }; });
      for (const [ei, E] of (D.eps || []).entries()) {
        const ep = { code, season: seasonNo(D), story: it.title, ep: ei + 1, title: E.title || '', dir: epDir(D, ei), cast: castInfo, scenes: [] };
        const txt = [`${it.title} · ${code} Season ${seasonNo(D)} · ${E.title || `EP ${ei + 1}`}`, ''];
        for (const [si, S] of (E.scenes || []).entries()) {
          const sc = { no: si + 1, title: S.title || '', subs: [] }; ep.scenes.push(sc); txt.push(`--- ฉาก ${si + 1} ${S.title || ''} ---`);
          for (const [bi, B] of (S.subs || []).entries()) {
            const dir = subDir(D, ei, si, bi); const sb = { no: bi + 1, title: B.title || '', dir, lines: [] }; sc.subs.push(sb); txt.push(`[ฉากย่อย ${bi + 1}] ${B.title || ''}`);
            // 🎞️ คลิปฉากย่อยที่ต่อแล้ว + ซับ
            const af = ASM.m?.fileFor(it.id, `sub-${B.id}`);
            if (af) { const base = `${code}-s${p2(seasonNo(D))}e${p2(ei + 1)}-sc${p2(si + 1)}-sub${p2(bi + 1)}-full`; sb.full = `${base}.mp4`;
              want.set(`asub:${it.id}:${B.id}`, { dir, name: `${base}.mp4`, ver: af.m.ver, load: () => (fs.existsSync(af.mp4) ? fs.readFileSync(af.mp4) : null) });
              want.set(`asrt:${it.id}:${B.id}`, { dir, name: `${base}.srt`, ver: af.m.ver, load: () => (fs.existsSync(af.srt) ? fs.readFileSync(af.srt) : null) }); }
            for (const [li, L] of (B.lines || []).entries()) {
              const slug = castSlug(D, L.c); const lc = lineCode(D, ei, si, bi, li, slug);
              const row = { code: lc, no: li + 1, who: slug, name: L.c === '_nar' ? 'บรรยาย' : (D.cast || []).find((c) => c.id === L.c)?.name || '', text: L.text || '', tone: L.tone || '', speed: lineSpeed(D, L), audio: null, clip: null, pose: null };
              const m = cmap.get(slug); const p = m && pickPose(m.poses, L.pose); if (p) row.pose = `char/${slug}/${poseNames(slug, m.poses)[p.id]}`;
              if (L.audio?.f && /^[\w-]+\.mp3$/.test(L.audio.f)) {
                const src = path.join(DATA_DIR, 'script-audio', String(it.id), L.audio.f); const sp = lineSpeed(D, L);
                row.audio = `${lc}.mp3`;
                want.set(`aud:${it.id}:${L.id}`, { dir, name: row.audio, ver: `${L.audio.f}@${sp}`, load: async () => (fs.existsSync(src) ? fs.readFileSync(await speedFile(src, sp).catch(() => src)) : null) });
              }
              const j = L.clip?.job && /^[\w-]{4,40}$/.test(L.clip.job) ? readJ(path.join(DATA_DIR, 'comfy', 'jobs', `${L.clip.job}.json`)) : null;
              const outs = j?.status === 'done' ? (j.outputs || []).filter((o) => o.kind === 'video' || o.kind === 'image') : [];
              for (const [n, o] of outs.entries()) {
                const ext = path.extname(o.f).toLowerCase(); const name = `${lc}-clip${outs.length > 1 ? n + 1 : ''}${ext}`;
                if (!n) row.clip = name;
                want.set(`clip:${it.id}:${L.id}:${n}`, { dir, name, ver: `${j.id}/${o.f}`, load: () => { const f = path.join(DATA_DIR, 'comfy', 'out', j.id, o.f); return fs.existsSync(f) ? fs.readFileSync(f) : null; } });
              }
              // ภาพช็อตที่ใช้ทำคลิป (จาก 🚀 ส่งฉากย่อยเข้าคิว)
              const sj = L.clip?.shot && /^[\w-]{4,40}$/.test(L.clip.shot) ? readJ(path.join(DATA_DIR, 'comfy', 'jobs', `${L.clip.shot}.json`)) : null;
              const so = sj?.status === 'done' ? (sj.outputs || []).find((o) => o.kind === 'image') : null;
              if (so) { row.shot = `${lc}-shot${path.extname(so.f).toLowerCase()}`; want.set(`shot:${it.id}:${L.id}`, { dir, name: row.shot, ver: `${sj.id}/${so.f}`, load: () => { const f = path.join(DATA_DIR, 'comfy', 'out', sj.id, so.f); return fs.existsSync(f) ? fs.readFileSync(f) : null; } }); }
              sb.lines.push(row);
              txt.push(`${lc} ${row.name || slug}${L.tone ? ` (${L.tone})` : ''}: ${L.text || ''}${row.audio ? '' : '  (ยังไม่มีเสียง)'}`);
            }
          }
        }
        const js = Buffer.from(JSON.stringify(ep, null, 2), 'utf8'); const tx = Buffer.from(`﻿${txt.join('\r\n')}`, 'utf8');
        const h = (b) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 16);
        const ef = ASM.m?.fileFor(it.id, `ep-${E.id}`);
        if (ef) { const base = `${code}-s${p2(seasonNo(D))}e${p2(ei + 1)}-full`;
          want.set(`aep:${it.id}:${E.id}`, { dir: ep.dir, name: `${base}.mp4`, ver: ef.m.ver, load: () => (fs.existsSync(ef.mp4) ? fs.readFileSync(ef.mp4) : null) });
          want.set(`aeps:${it.id}:${E.id}`, { dir: ep.dir, name: `${base}.srt`, ver: ef.m.ver, load: () => (fs.existsSync(ef.srt) ? fs.readFileSync(ef.srt) : null) }); }
        want.set(`epj:${it.id}:${E.id}`, { dir: ep.dir, name: 'ep.json', ver: h(js), load: () => js });
        want.set(`ept:${it.id}:${E.id}`, { dir: ep.dir, name: 'script.txt', ver: h(tx), load: () => tx });
      }
    }
    for (const fn of EXTRA) { try { await fn(uid, want); } catch (e) { warn.push(`ไฟล์เพิ่มเติม: ${String(e.message).slice(0, 120)}`); } }
    return { want, warn };
  }

  async function syncUser(uid) {
    if (!(await isAdmin(uid))) return;
    const acc = drive && await drive.access(uid).catch((e) => { throw new Error(e.message === 'revoked' ? 'Google Drive ถูกยกเลิกสิทธิ์ เชื่อมใหม่ในโปรไฟล์' : `ต่อ Drive ไม่ได้: ${e.message}`); });
    if (!acc) { status.set(uid, { at: Date.now(), ok: false, err: 'ยังไม่ได้เชื่อม Google Drive (โปรไฟล์ → Google Drive)' }); return; }
    const { at } = acc;
    const st = readJ(stFile(uid), null) || { root: '', folders: {}, files: {} };
    // โฟลเดอร์หลัก: ถ้าถูกลบ/ย้ายลงถังขยะ สร้างใหม่และเริ่มนับใหม่
    let rootOk = false;
    if (st.root) { try { const j = await gfetch(at, `${G}/drive/v3/files/${st.root}?fields=id,trashed`); rootOk = !j.trashed; } catch (e) { if (e.status !== 404) throw e; } }
    if (!rootOk) { st.root = await mkFolder(at, ROOT_NAME); st.folders = {}; st.files = {}; }
    const save = () => writeJ(stFile(uid), st);
    const folderOf = async (dir) => {
      if (!dir) return st.root;
      if (st.folders[dir]) return st.folders[dir];
      const parent = await folderOf(path.posix.dirname(dir) === '.' ? '' : path.posix.dirname(dir));
      st.folders[dir] = await mkFolder(at, path.posix.basename(dir), parent); save();
      return st.folders[dir];
    };
    const { want, warn } = await desired(uid);
    let upN = 0, mvN = 0, skip = 0;
    for (const [key, w] of want) {
      const cur = st.files[key];
      if (cur && cur.ver === w.ver && cur.dir === w.dir && cur.name === w.name) continue;
      try {
        const parent = await folderOf(w.dir);
        if (cur && cur.ver === w.ver) { await moveFile(at, cur.id, w.name, st.folders[cur.dir] || parent, parent); mvN++; }
        else {
          const buf = await w.load();
          if (!buf) { if (cur) { await moveFile(at, cur.id, w.name, st.folders[cur.dir] || parent, parent); mvN++; st.files[key] = { ...cur, dir: w.dir, name: w.name }; save(); } else skip++; continue; } // ต้นฉบับหมดอายุ: เก็บไฟล์เดิมใน Drive ไว้
          const mime = MIME[path.extname(w.name).toLowerCase()] || 'application/octet-stream';
          if (cur) { await moveFile(at, cur.id, w.name, st.folders[cur.dir] || parent, parent); await updateFile(at, cur.id, w.name, buf, mime); }
          else st.files[key] = { id: await createFile(at, parent, w.name, buf, mime) };
          upN++;
        }
        st.files[key] = { ...st.files[key], ver: w.ver, dir: w.dir, name: w.name }; save();
      } catch (e) {
        if (e.status === 404) { // ไฟล์/โฟลเดอร์ใน Drive ถูกลบไป: ล้างแคช แล้วรอบหน้าสร้างใหม่
          delete st.files[key]; for (const [d, id] of Object.entries(st.folders)) if (d === w.dir || (cur && d === cur.dir)) delete st.folders[d]; save(); touch(uid, 5000); continue;
        }
        throw e;
      }
    }
    // ของที่ถูกลบออกจากบท/คลัง: ย้ายไปโฟลเดอร์ _ลบแล้ว (ไม่ลบทิ้ง กู้คืนได้)
    for (const [key, cur] of Object.entries(st.files)) {
      if (want.has(key)) continue;
      try { const t = await folderOf(TRASH); await moveFile(at, cur.id, cur.name, st.folders[cur.dir] || t, t); mvN++; } catch (e) { if (e.status !== 404) throw e; }
      delete st.files[key]; save();
    }
    status.set(uid, { at: Date.now(), ok: true, err: warn.join(' · '), up: upN, moved: mvN, skip, email: acc.email || '', files: Object.keys(st.files).length });
    if (upN || mvN) log('drama sync', uid, `up ${upN} moved ${mvN}`);
  }

  app.get('/api/drama/status', auth, admin(async (req, res) => {
    const d = drive ? await drive.info(req.uid) : { ready: false, connected: false };
    const st = readJ(stFile(req.uid), null);
    res.json({ drive: d, sync: status.get(req.uid) || null, pending: timers.has(req.uid) || !!running.get(req.uid), folder: st?.root ? `https://drive.google.com/drive/folders/${st.root}` : '', root: ROOT_NAME });
  }));
  app.post('/api/drama/sync', auth, admin(async (req, res) => { touch(req.uid, 500); res.json({ ok: true }); }));

  // มีท่าแต่เป็นแผ่นอ้างอิงทั้งหมด → ต้องทำภาพช็อตก่อนจึงทำคลิปได้
  const sheetOnly = (uid, slug) => { if (!slug || toSlug(slug) !== slug) return false; const P = meta(uid, slug).poses || []; return P.length > 0 && P.every(isSheet); };
  return { driveState: (uid) => { const st = readJ(stFile(uid), null); return st ? { ...st, rootName: ROOT_NAME } : null; }, touch, sheetOnly, poseFor, poseExact, locFor, propFor, charList, locList, importPose, locKeep, charKeep, propRole, propAsset, setAssemble: (m) => { ASM.m = m; }, addSource: (fn) => EXTRA.push(fn) };
}
