// 🗂️ ผลงาน: รวมงานที่ "เสร็จแล้ว" จากทุกหน้า (ละคร · ขายของ · เทรนด์ · เล่าเรื่อง · รีวิว · ภาพ) แยกจากหน้าสร้าง/ติดตาม
// - แต่ละโมดูลลงทะเบียนแหล่งงานด้วย addWorkSource(async (uid) => [งาน]) · ผลงานเก่าที่ยังมีไฟล์อยู่ถูกดึงเข้ามาเองตอนสแกน
// - สมุดผลงานต่อผู้ใช้ (works/<uid>.json) เก็บถาวร: ไฟล์บนเซิร์ฟเวอร์หมดอายุ 30 วันแล้วรายการยังอยู่ ไฟล์อยู่ใน Drive
// - Drive: McRich-Studio/ผลงาน/<ประเภท>/… (ซิงก์ผ่านระบบ Drive ของละคร · มี HD ใช้ไฟล์ HD)
// งาน = { key, type, title, group?, at, dir, files: [{ k, label, path, name, hd? }], caption?, page?, dur? }
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(v)); fs.renameSync(`${f}.tmp`, f); };

export const WORK_TYPES = { drama: 'ละคร', promo: 'ขายของ', trend: 'เทรนด์', story: 'เล่าเรื่อง', review: 'รีวิว', image: 'ภาพ' };
export const DRIVE_ROOT = 'ผลงาน';
// ชื่อไฟล์/โฟลเดอร์บน Drive: ตัวอักษรไทย/อังกฤษ/ตัวเลข ช่องว่าง . _ - เท่านั้น
export const safeName = (s, n = 60) => clean(s, 200).replace(/[^\p{L}\p{M}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim() || 'งาน';
export const ym = (t) => { const d = new Date(Number(t) || Date.now()); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const SRC = [];
export const addWorkSource = (fn) => { SRC.push(fn); };
const verOf = (f) => { try { const s = fs.statSync(f); return `${Math.round(s.mtimeMs)}|${s.size}`; } catch { return ''; } };
const idOf = (key) => crypto.createHash('sha1').update(key).digest('hex').slice(0, 12);

// รวมรายการใหม่เข้าสมุด (คงสถานะโพสต์ · ไฟล์ที่หายจากเซิร์ฟเวอร์ = เก็บข้อมูลเดิม ไฟล์อยู่ที่ Drive)
export function mergeWorks(book, found, now = Date.now()) {
  const out = { ...book }; let changed = false;
  for (const w of found) {
    if (!w?.key || !WORK_TYPES[w.type] || !Array.isArray(w.files)) continue;
    const id = idOf(w.key); const old = out[id];
    const files = w.files.filter((f) => f?.path && f.name).map((f) => ({ k: clean(f.k, 20) || 'main', label: clean(f.label, 40), path: f.path, name: f.name, hd: !!f.hd, ver: verOf(f.path) || f.ver || '' })).filter((f) => f.ver);
    if (!files.length) continue;
    const rec = { id, key: w.key, type: w.type, title: clean(w.title, 120), group: clean(w.group, 120), at: Number(w.at) || now, dir: w.dir, files, caption: clean(w.caption, 2000), page: clean(w.page, 120), dur: Number(w.dur) || 0,
      hd: files.some((f) => f.hd), posted: old?.posted || null, seen: now, added: old?.added || now };
    // ไฟล์เดิมที่ยังไม่อยู่ในรอบนี้ (เช่น ต้นฉบับหมดอายุ) เก็บไว้ (Drive ยังมี)
    for (const f of old?.files || []) if (!rec.files.some((x) => x.k === f.k)) rec.files.push(f);
    if (!old || JSON.stringify({ ...old, seen: 0 }) !== JSON.stringify({ ...rec, seen: 0 })) changed = true;
    out[id] = rec;
  }
  return { book: out, changed };
}
// ไฟล์ที่ควรใช้: HD ก่อน
export const bestFile = (rec) => rec.files.find((f) => f.hd && fs.existsSync(f.path)) || rec.files.find((f) => fs.existsSync(f.path)) || null;

export function registerWorks(app, { auth, wrap, log = () => {}, DATA_DIR, drama, comfy, isAdmin }) {
  const ROOT = path.join(DATA_DIR, 'works'); const KEEP = path.join(ROOT, 'files'); const TH = path.join(ROOT, 'thumbs');
  for (const d of [ROOT, KEEP, TH]) fs.mkdirSync(d, { recursive: true });
  const bookF = (uid) => path.join(ROOT, `${Number(uid)}.json`);
  const pinsF = (uid) => path.join(ROOT, `${Number(uid)}.pins.json`);
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });

  // 🖼️ ภาพที่กด "เก็บเป็นผลงาน": คัดลอกเก็บถาวร (ไฟล์คิวหมดอายุ 30 วัน)
  addWorkSource(async (uid) => (readJ(pinsF(uid), []) || []).map((p) => ({ key: `image:${p.id}`, type: 'image', title: p.title, at: p.at, page: '#prompts?tab=img',
    dir: `${DRIVE_ROOT}/ภาพ/${ym(p.at)}`, files: [{ k: 'main', label: 'ภาพ', path: path.join(KEEP, p.file), name: `${safeName(p.title, 50)}_${p.id.slice(0, 6)}${path.extname(p.file)}`, hd: !!p.hd }] })));

  const busy = new Set();
  async function refresh(uid) {
    if (busy.has(uid)) return readJ(bookF(uid), {}) || {};
    busy.add(uid);
    try {
      const found = [];
      for (const fn of SRC) { try { found.push(...((await fn(uid)) || [])); } catch (e) { log('works src', String(e.message).slice(0, 160)); } }
      const { book, changed } = mergeWorks(readJ(bookF(uid), {}) || {}, found);
      if (changed) { writeJ(bookF(uid), book); drama?.touch?.(uid, 5000); }
      return book;
    } finally { busy.delete(uid); }
  }
  // Drive: ทุกไฟล์ของทุกผลงาน (ต้นฉบับหมดอายุ = load คืน null → ไฟล์ใน Drive คงอยู่)
  drama?.addSource?.((uid, want) => {
    for (const r of Object.values(readJ(bookF(uid), {}) || {})) for (const f of r.files) {
      want.set(`work:${r.id}:${f.k}`, { dir: r.dir, name: f.name, ver: f.ver, load: () => (fs.existsSync(f.path) ? fs.readFileSync(f.path) : null) });
    }
  });
  const view = (uid, r, ds) => {
    const b = bestFile(r); const dir = ds?.folders?.[r.dir]; const df = (k) => ds?.files?.[`work:${r.id}:${k}`]?.id;
    return { id: r.id, type: r.type, typeLabel: WORK_TYPES[r.type], title: r.title, group: r.group, at: r.at, dur: r.dur, hd: r.hd, caption: r.caption, page: r.page, posted: r.posted,
      files: r.files.map((f) => ({ k: f.k, label: f.label, name: f.name, hd: f.hd, here: fs.existsSync(f.path), drive: df(f.k) ? `https://drive.google.com/file/d/${df(f.k)}/view` : '' })),
      main: b ? b.k : '', kind: /\.(png|jpe?g|webp)$/i.test(b?.name || r.files[0]?.name || '') ? 'image' : 'video',
      driveDir: dir ? `https://drive.google.com/drive/folders/${dir}` : '', drivePath: `${ds?.rootName || 'McRich-Studio'}/${r.dir}`, inDrive: r.files.every((f) => df(f.k)) };
  };
  app.get('/api/works', auth, admin(async (req, res) => {
    const book = await refresh(req.uid); const ds = drama?.driveState?.(req.uid) || null;
    const items = Object.values(book).sort((a, b) => b.at - a.at).map((r) => view(req.uid, r, ds));
    res.json({ items, types: WORK_TYPES, drive: ds?.root ? `https://drive.google.com/drive/folders/${ds.folders?.[DRIVE_ROOT] || ds.root}` : '' });
  }));
  const recOf = (uid, id) => (readJ(bookF(uid), {}) || {})[id] || null;
  app.get('/api/works/:id/file/:k', auth, admin(async (req, res) => {
    const r = recOf(req.uid, req.params.id); const f = r?.files.find((x) => x.k === req.params.k);
    if (!f || !fs.existsSync(f.path)) return res.status(404).json({ error: 'ไฟล์บนเซิร์ฟเวอร์หมดอายุแล้ว เปิดจาก Drive' });
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    res.sendFile(f.path);
  }));
  app.get('/api/works/:id/thumb', auth, admin(async (req, res) => {
    const r = recOf(req.uid, req.params.id); const b = r && bestFile(r); if (!b) return res.status(404).end();
    const t = path.join(TH, `${r.id}_${crypto.createHash('sha1').update(b.ver).digest('hex').slice(0, 8)}.jpg`);
    if (!fs.existsSync(t)) {
      const img = /\.(png|jpe?g|webp)$/i.test(b.path);
      const grab = (ss) => new Promise((ok) => execFile('ffmpeg', ['-v', 'error', '-y', ...(ss ? ['-ss', String(ss)] : []), '-i', b.path, '-frames:v', '1', '-vf', 'scale=360:-2', t], { timeout: 30000 }, () => ok()));
      await grab(img ? 0 : Math.min(1, (r.dur || 2) / 2)); if (!fs.existsSync(t) && !img) await grab(0); // คลิปสั้นกว่าจุดที่ตัด → เอาเฟรมแรก
      if (!fs.existsSync(t)) return res.status(404).end();
    }
    res.setHeader('cache-control', 'private, max-age=86400'); res.sendFile(t);
  }));
  app.post('/api/works/:id/posted', auth, admin(async (req, res) => {
    const book = readJ(bookF(req.uid), {}) || {}; const r = book[req.params.id]; if (!r) return res.status(404).json({ error: 'ไม่พบผลงาน' });
    r.posted = req.body?.posted ? { at: Date.now(), where: clean(req.body.where, 60) } : null; writeJ(bookF(req.uid), book); res.json({ posted: r.posted });
  }));
  // 🖼️ เก็บภาพจากคิวเป็นผลงาน { job, f }
  app.post('/api/works/pin', auth, admin(async (req, res) => {
    const j = comfy.jobGet(String(req.body?.job || '')); const f = String(req.body?.f || '');
    const o = j && (j.outputs || []).find((x) => x.f === f && x.kind === 'image'); if (!o) return res.status(404).json({ error: 'ไม่พบภาพ' });
    const src = comfy.outFile(j, f); if (!fs.existsSync(src)) return res.status(404).json({ error: 'ไฟล์หมดอายุแล้ว' });
    const pins = readJ(pinsF(req.uid), []) || []; const pid = idOf(`${j.id}/${f}`);
    if (!pins.some((p) => p.id === pid)) {
      const file = `${pid}${path.extname(f).toLowerCase() || '.png'}`; fs.copyFileSync(src, path.join(KEEP, file));
      pins.push({ id: pid, file, title: clean(req.body?.title || j.label || j.wfName || 'ภาพ', 80), at: Date.now(), hd: !!o.hdOf }); writeJ(pinsF(req.uid), pins);
    }
    await refresh(req.uid); res.json({ ok: true, id: idOf(`image:${pid}`) });
  }));
  app.delete('/api/works/pin/:pid', auth, admin(async (req, res) => {
    const pins = (readJ(pinsF(req.uid), []) || []).filter((p) => p.id !== req.params.pid); writeJ(pinsF(req.uid), pins);
    const book = readJ(bookF(req.uid), {}) || {}; delete book[idOf(`image:${req.params.pid}`)]; writeJ(bookF(req.uid), book); res.json({ ok: true });
  }));
  // สแกนเป็นระยะ: ผู้ใช้ที่มีสมุดผลงานแล้ว (งานเสร็จใหม่ขึ้น Drive เองแม้ไม่ได้เปิดหน้า)
  setInterval(() => { for (const f of fs.readdirSync(ROOT).filter((x) => /^\d+\.json$/.test(x))) refresh(Number(f.split('.')[0])).catch(() => {}); }, 10 * 60e3).unref?.();
  return { refresh };
}
