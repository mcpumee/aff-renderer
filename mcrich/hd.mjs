// ⬆️ ขยายคลิปที่เสร็จแล้วเป็น 1080p ด้วย SeedVR2 บน pod (ใช้กับ 🛍️ ตัวละครขายของ และ 🕺 คลิปเทรนด์)
// ทดสอบ 21 ธ.ค. 2026: SeedVR2 คม + ผิว/ผมธรรมชาติกว่า ESRGAN · ใช้เวลา ~43 เท่าของความยาวคลิป (คลิป 30 วิ ≈ 20 นาที)
// ไฟล์ต้นฉบับไม่ถูกแตะ · ผลเก็บเป็น <ชื่อเดิม>_hd.mp4 (เสียงเดิมใส่กลับบนเซิร์ฟเวอร์)
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const ff = (args) => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-y', ...args], { timeout: 600000, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' '))) : ok(out))));

export const HD_NAMES = ['final', 'silent', 'audio'];

// base = 'promo' | 'trend' · itemF/getItem/saveItem/dirOf มาจากโมดูลนั้น
export function registerHd(app, { base, auth, admin, comfy, itemF, getItem, saveItem, dirOf, log = () => {}, notify = null }) {
  const kind = `${base}-hd`;
  app.post(`/api/${base}/:id/hd`, auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (it.status !== 'done') return res.status(409).json({ error: 'ขยายได้เฉพาะคลิปที่เสร็จแล้ว' });
    if (['waiting', 'queued', 'running', 'held'].includes(it.hd?.status)) return res.status(409).json({ error: it.hd.status === 'held' ? 'อยู่ในคิว HD แล้ว (รอเริ่มรอบ HD)' : 'กำลังขยายอยู่แล้ว' });
    const d = dirOf(it); const main = ['final.mp4', 'silent.mp4'].map((n) => path.join(d, n)).find((f) => fs.existsSync(f));
    if (!main) return res.status(404).json({ error: 'ไม่พบไฟล์คลิป' });
    try {
      const j = await comfy.hdSubmit({ file: main, uid: req.uid, label: `⬆️ 1080p · ${clean(it.title, 50)}`, ref: { kind, id: it.id } });
      it.hd = { status: comfy.hdSt ? comfy.hdSt(j) : j.status === 'waiting' ? 'waiting' : 'queued', job: j.id, at: Date.now() }; saveItem(it);
      res.json({ hd: it.hd });
    } catch (e) { res.status(502).json({ error: clean(e.message, 200) }); }
  }));
  comfy.onState?.(async (j) => { // พัก/ส่งต่อ → ป้าย HD ของคลิปเปลี่ยนตาม
    if (j.ref?.kind !== kind) return; const f = itemF(j.ref.id); const it = f && readJ(f); if (!it || it.hd?.job !== j.id) return;
    it.hd = { ...it.hd, status: comfy.hdSt(j) }; saveItem(it);
  });
  comfy.onDone(async (j) => {
    if (j.ref?.kind !== kind) return;
    const f = itemF(j.ref.id); const it = f && readJ(f); if (!it || it.hd?.job !== j.id) return;
    if (j.status === 'error') { it.hd = { ...it.hd, status: 'error', err: clean(j.error, 200) || 'งานบน pod ไม่สำเร็จ' }; saveItem(it); return; }
    const o = (j.outputs || []).find((x) => x.kind === 'video');
    if (!o) { it.hd = { ...it.hd, status: 'error', err: 'pod ไม่ได้ส่งวิดีโอกลับมา' }; saveItem(it); return; }
    const v = comfy.outFile(j, o.f); const d = dirOf(it); const files = [];
    try {
      // ใส่เสียงของไฟล์เดิมกลับ (ภาพจาก SeedVR2 · เสียงจากต้นฉบับ) · ไม่มีเสียง = เอาภาพอย่างเดียว
      for (const n of HD_NAMES) {
        const src = path.join(d, `${n}.mp4`); if (!fs.existsSync(src)) continue;
        const out = path.join(d, `${n}_hd.mp4`);
        if (n === 'silent') await ff(['-i', v, '-map', '0:v', '-c:v', 'copy', '-an', '-movflags', '+faststart', out]);
        else await ff(['-i', v, '-i', src, '-map', '0:v', '-map', '1:a?', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
        files.push(n);
      }
      it.hd = { ...it.hd, status: 'done', files, done: Date.now() }; saveItem(it);
      notify?.(it.uid, `⬆️ คลิป 1080p พร้อมแล้ว: ${it.title}`).catch(() => {});
    } catch (e) { it.hd = { ...it.hd, status: 'error', err: clean(e.message, 200) }; saveItem(it); log(`${kind} mux`, it.id, e.message); }
  });
}

// ===== ⬆️ HD ของ "ไฟล์ผลงานสรุป" ในหน้าต่างๆ (ฉากย่อยละคร · เล่าเรื่องสั้น · รีวิวอวตาร) =====
// แต่ละโมดูลลงทะเบียนแหล่งไฟล์ด้วย addHdSource(kind, async (uid, id, key) => ({ file, label }) | null)
// สถานะเก็บข้างไฟล์: <ไฟล์>.hd.json · ผล: <ชื่อเดิม>_hd.mp4 (ภาพ SeedVR2 + เสียงเดิม) · ไฟล์เดิมเปลี่ยน (ทำใหม่) = HD เดิมใช้ไม่ได้
const HD_SRC = {};
export const addHdSource = (kind, fn) => { HD_SRC[kind] = fn; };
export const hdOutOf = (file) => file.replace(/\.mp4$/i, '') + '_hd.mp4';
const hdStateF = (file) => `${file}.hd.json`;
export const fileVer = (file) => { try { const s = fs.statSync(file); return `${Math.round(s.mtimeMs)}|${s.size}`; } catch { return ''; } };
// สถานะ HD ของไฟล์ (stale = ไฟล์ต้นฉบับถูกทำใหม่หลังสั่ง HD)
// ver = เวอร์ชันเนื้อหาของต้นฉบับ (โมดูลส่งมาเองได้ เช่นฉากย่อยใช้ ver ของแผนต่อคลิป · ไม่ส่ง = เวลาแก้ไฟล์+ขนาด)
export function hdState(file, ver = fileVer(file)) {
  const s = readJ(hdStateF(file)); if (!s) return null;
  const stale = s.ver && s.ver !== ver;
  return { status: stale && s.status === 'done' ? 'stale' : s.status, err: s.err || '', at: s.at, done: s.done || 0 };
}
// ไฟล์ HD ที่ยังตรงกับต้นฉบับปัจจุบัน (ไม่มี = null) · ใช้ตอนต่อ EP
export function hdFileFor(file, ver) { const s = hdState(file, ver); const o = hdOutOf(file); return s?.status === 'done' && fs.existsSync(o) ? o : null; }

export function registerFileHd(app, { auth, admin, comfy, log = () => {}, notify = null }) {
  const BUSY = ['waiting', 'queued', 'running', 'held'];
  const src = async (uid, kind, id, key) => { const fn = HD_SRC[kind]; if (!fn) return null; try { return await fn(uid, String(id || ''), String(key || '')); } catch { return null; } };
  const submit = async (uid, kind, id, key) => {
    const S = await src(uid, kind, id, key); if (!S?.file || !fs.existsSync(S.file)) throw Object.assign(new Error('ยังไม่มีไฟล์ (ต่อคลิปก่อน)'), { status: 404 });
    const V = S.ver || fileVer(S.file); const cur = hdState(S.file, V); if (BUSY.includes(cur?.status) || cur?.status === 'done') return cur;
    const j = await comfy.hdSubmit({ file: S.file, uid, label: `⬆️ 1080p · ${clean(S.label, 50)}`, ref: { kind: 'file-hd', k: kind, id: String(id), key: String(key), uid: Number(uid) } });
    const st = { status: comfy.hdSt ? comfy.hdSt(j) : j.status === 'waiting' ? 'waiting' : 'queued', job: j.id, at: Date.now(), ver: V };
    fs.writeFileSync(hdStateF(S.file), JSON.stringify(st)); return hdState(S.file, V);
  };
  // สั่ง HD: { kind, id, key } หรือหลายไฟล์ { kind, id, keys: [...] }
  app.post('/api/filehd', auth, admin(async (req, res) => {
    const b = req.body || {}; const keys = Array.isArray(b.keys) ? b.keys.slice(0, 60) : [b.key];
    const out = {}; let err = '';
    for (const k of keys) { try { out[k] = await submit(req.uid, b.kind, b.id, k); } catch (e) { err = e.message; if (keys.length === 1) return res.status(e.status || 502).json({ error: clean(e.message, 200) }); } }
    res.json({ hd: out, error: err ? clean(err, 200) : '' });
  }));
  app.get('/api/filehd', auth, admin(async (req, res) => {
    const keys = String(req.query.keys ?? req.query.key ?? '').split(',').filter(Boolean).slice(0, 200); const out = {};
    for (const k of keys) { const S = await src(req.uid, req.query.kind, req.query.id, k); if (S?.file && fs.existsSync(S.file)) out[k] = hdState(S.file, S.ver || undefined); }
    res.json({ hd: out });
  }));
  app.get('/api/filehd/file', auth, admin(async (req, res) => {
    const S = await src(req.uid, req.query.kind, req.query.id, req.query.key); const f = S?.file && hdFileFor(S.file, S.ver || undefined);
    if (!f) return res.status(404).json({ error: 'ยังไม่มีไฟล์ HD' });
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="${encodeURIComponent(path.basename(f))}"`);
    res.sendFile(f);
  }));
  comfy.onState?.(async (j) => { // พัก/ส่งต่อ → ป้าย HD ของไฟล์เปลี่ยนตาม
    if (j.ref?.kind !== 'file-hd') return; const S = await src(j.ref.uid, j.ref.k, j.ref.id, j.ref.key); if (!S?.file) return;
    const sf = hdStateF(S.file); const st = readJ(sf); if (!st || st.job !== j.id) return; fs.writeFileSync(sf, JSON.stringify({ ...st, status: comfy.hdSt(j) }));
  });
  comfy.onDone(async (j) => {
    if (j.ref?.kind !== 'file-hd') return;
    const S = await src(j.ref.uid, j.ref.k, j.ref.id, j.ref.key); if (!S?.file) return;
    const sf = hdStateF(S.file); const st = readJ(sf); if (!st || st.job !== j.id) return;
    const save = (v) => fs.writeFileSync(sf, JSON.stringify({ ...st, ...v }));
    if (j.status === 'error') return save({ status: 'error', err: clean(j.error, 200) || 'งานบน pod ไม่สำเร็จ' });
    const o = (j.outputs || []).find((x) => x.kind === 'video'); if (!o) return save({ status: 'error', err: 'pod ไม่ได้ส่งวิดีโอกลับมา' });
    const out = hdOutOf(S.file);
    try {
      await ff(['-i', comfy.outFile(j, o.f), '-i', S.file, '-map', '0:v', '-map', '1:a?', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${out}.tmp.mp4`]);
      fs.renameSync(`${out}.tmp.mp4`, out); save({ status: 'done', done: Date.now() });
      notify?.(j.ref.uid, `⬆️ HD 1080p พร้อมแล้ว: ${clean(S.label, 60)}`).catch(() => {});
    } catch (e) { save({ status: 'error', err: clean(e.message, 200) }); log('file-hd', j.ref.k, e.message); }
  });
}
