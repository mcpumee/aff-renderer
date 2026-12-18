// 📤 อนุมัติคลิปละคร (ทั้ง EP) แล้วตั้งโพสต์ลงเพจ/บัญชีที่เชื่อมไว้ — ใช้คิวโพสต์ตรงเดียวกับผลงานทั่วไป (social.mjs)
// อนุมัติ = สร้าง "ผลงาน" (works) จากไฟล์ EP ที่ต่อแล้ว + แคปชั่น → ลงคิว schedules ตามเวลา → ตัวโพสต์ทุก 30 วิ โพสต์ให้ + แจ้ง LINE
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

export function registerDramaPost(app, { q, auth, wrap, log, DATA_DIR, assemble, social }) {
  const WORK_DIR = path.join(DATA_DIR, 'works');
  fs.mkdirSync(WORK_DIR, { recursive: true });
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const getItem = async (uid, itemId) => (await q("SELECT id, title, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(itemId) || 0, uid])).rows[0];
  const thumbOf = (src, out) => new Promise((ok) => execFile('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-i', src, '-frames:v', '1', '-vf', 'scale=360:-2', out], { timeout: 60000 }, (e) => ok(!e)));

  // บัญชีที่โพสต์ได้ (เพจ Facebook / Instagram / YouTube)
  app.get('/api/drama/post/accounts', auth, admin(async (req, res) => {
    res.json({ ready: { meta: social.ready.meta(), youtube: social.ready.youtube() }, accounts: (await social.accounts(req.uid)).filter((a) => !a.broken) });
  }));

  // อนุมัติ + ตั้งเวลาโพสต์ EP
  app.post('/api/drama/post', auth, admin(async (req, res) => {
    const b = req.body || {};
    const it = await getItem(req.uid, b.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const D = it.data || {}; const ei = (D.eps || []).findIndex((e) => e.id === String(b.epId || ''));
    if (ei < 0) return res.status(404).json({ error: 'ไม่พบ EP' });
    const E = D.eps[ei];
    const f = assemble.fileFor(it.id, `ep-${E.id}`);
    if (!f) return res.status(400).json({ error: 'ยังไม่มีคลิปทั้ง EP · กด "ต่อคลิปทั้ง EP" ก่อน' });
    if (f.m.draft && !b.draftOk) return res.status(400).json({ error: 'คลิปนี้ยังเป็นร่าง (บางบรรทัดยังไม่มีคลิป) · ต่อใหม่ให้ครบก่อนโพสต์' });
    const caption = String(b.caption || '').trim().slice(0, 5000);
    if (!caption) return res.status(400).json({ error: 'ใส่แคปชั่นก่อน' });
    const at = b.at ? new Date(b.at) : new Date();
    if (Number.isNaN(at.getTime()) || at > new Date(Date.now() + 60 * 864e5)) return res.status(400).json({ error: 'เวลาไม่ถูกต้อง (ตั้งล่วงหน้าได้ไม่เกิน 60 วัน)' });
    const title = String(b.title || `${it.title || D.title || 'ละคร'} · ${E.title || `EP ${ei + 1}`}`).slice(0, 120);
    // ก๊อปไฟล์ไปที่ผลงาน (ไฟล์ EP ต้นฉบับอาจถูกต่อใหม่ทับระหว่างรอโพสต์)
    const base = `drama-${it.id}-${String(E.id).replace(/[^\w-]/g, '').slice(0, 24)}-${Date.now().toString(36)}`;
    const mp4 = `${base}.mp4`, jpg = `${base}.jpg`;
    fs.copyFileSync(f.mp4, path.join(WORK_DIR, mp4));
    const hasThumb = await thumbOf(path.join(WORK_DIR, mp4), path.join(WORK_DIR, jpg));
    const file = { name: mp4, type: 'video', w: 720, h: 1280, ...(hasThumb ? { thumb: jpg } : {}) };
    // ไฟล์ต้องอยู่ถึงเวลาโพสต์ + 3 วัน (ปกติผลงานลบเองใน 7 วัน)
    const exp = new Date(Math.max(Date.now() + 7 * 864e5, at.getTime() + 3 * 864e5));
    const w = (await q(`INSERT INTO works(user_id,kind,style,title,params,status,files,captions,expires_at,done_at)
      VALUES($1,'video','drama',$2,$3,'done',$4,$5,$6,now()) RETURNING id`,
      [req.uid, title, { drama: { itemId: it.id, epId: E.id, ep: ei + 1, ver: f.m.ver || '' } }, JSON.stringify([file]), { facebook: caption, instagram: caption, youtube: caption }, exp])).rows[0];
    try {
      const n = await social.queue(req.uid, w.id, b.targets, at, { title: title.slice(0, 90), privacy: b.privacy });
      log('drama post', it.id, E.id, `work=${w.id}`, `n=${n}`, at.toISOString());
      res.json({ ok: true, n, workId: Number(w.id) });
    } catch (e) {
      await q('DELETE FROM works WHERE id=$1', [w.id]); fs.rmSync(path.join(WORK_DIR, mp4), { force: true }); fs.rmSync(path.join(WORK_DIR, jpg), { force: true });
      res.status(400).json({ error: e.message });
    }
  }));

  // คิว/ผลการโพสต์ของ EP นี้
  app.get('/api/drama/post', auth, admin(async (req, res) => {
    const { rows } = await q(`SELECT s.id, s.platform, s.at, s.status, s.result, s.error, a.name FROM schedules s
      JOIN works w ON w.id=s.work_id LEFT JOIN social_accounts a ON a.id=s.target_id
      WHERE s.user_id=$1 AND s.target_id IS NOT NULL AND w.style='drama' AND (w.params->'drama'->>'itemId')::bigint=$2 AND w.params->'drama'->>'epId'=$3
      AND s.status <> 'canceled' ORDER BY s.at DESC LIMIT 20`, [req.uid, Number(req.query.itemId) || 0, String(req.query.epId || '')]);
    res.json({ items: rows.map((r) => ({ id: Number(r.id), platform: r.platform, name: r.name || '', at: r.at, status: r.status, url: r.result?.url || '', error: r.error || '' })) });
  }));

  // ยกเลิกรายการที่ยังไม่ถึงเวลา
  app.delete('/api/drama/post/:id', auth, admin(async (req, res) => {
    const r = await q("UPDATE schedules SET status='canceled' WHERE id=$1 AND user_id=$2 AND status='scheduled' RETURNING id", [Number(req.params.id) || 0, req.uid]);
    if (!r.rowCount) return res.status(409).json({ error: 'ยกเลิกไม่ได้ (โพสต์ไปแล้วหรือกำลังโพสต์)' });
    res.json({ ok: true });
  }));
}
