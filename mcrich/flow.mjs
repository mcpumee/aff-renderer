// โหมด Google Flow (เฉพาะแอดมิน): ช็อตวิดีโอหนังสั้นไม่เรียก API เสียเงิน แต่เข้าคิวให้ "ตัวรับงาน" (ส่วนขยาย Chrome บนเครื่องแอดมิน)
// ไปสร้างบน Google Flow ด้วยบัญชีของแอดมินเอง แล้วส่ง mp4 กลับมา → Mc Rich ทำต่อ (พากย์ ซับ เพลง) เหมือนเดิม
// ถ้า Flow ติด captcha / เครดิตหมด / ค้าง → ตัวรับงานกด "หยุด" → คิวหยุดรอ + แจ้ง LINE แอดมิน (ไม่สลับไปใช้ API เสียเงิน)
// เส้นทางของตัวรับงานอยู่ใต้ /flowq (ไม่ใช่ /api) เพราะ /api ห้ามคำขอจากต้นทางอื่น · ยืนยันตัวด้วยโทเคนที่คำนวณจาก SESSION_SECRET
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

const DATA_DIR = process.env.DATA_DIR || '/data/mcrich';
const DIR = path.join(DATA_DIR, 'flow'); fs.mkdirSync(DIR, { recursive: true });
const TIMEOUT_MIN = () => Number(process.env.FLOW_TIMEOUT_MIN || 720); // รอได้นานสุดต่อช็อต (ค่าเริ่ม 12 ชม. เผื่อพี่เข้ามาแก้ captcha)
export const FLOW_MAX_SEC = 8; // Veo ใน Flow ได้คลิปละ 8 วิ
export const flowToken = () => crypto.createHmac('sha256', process.env.SESSION_SECRET || 'dev').update('flow-worker-v1').digest('hex').slice(0, 40);

let Q = null, LOG = console.log, NOTIFY = async () => {};
const state = { paused: false, reason: '', seen: 0, lastAlert: 0, agent: '' };

async function alertAdmins(text) {
  if (!Q) return;
  const { rows } = await Q('SELECT id FROM users WHERE is_admin AND NOT banned');
  await Promise.allSettled(rows.map((r) => NOTIFY(Number(r.id), text)));
}

/** ใช้แทน V.i2v ในงานหนังสั้นของแอดมิน: เข้าคิว แล้วรอจนตัวรับงานส่งวิดีโอกลับ */
export async function flowI2v({ workId, shot, imageFile, prompt, duration, outFile, onWait, kind = 'motion' }) {
  const img = `${workId}-${shot}-${kind}-${Date.now().toString(36)}${path.extname(imageFile) || '.jpg'}`;
  fs.copyFileSync(imageFile, path.join(DIR, img));
  const id = (await Q(`INSERT INTO flow_jobs(work_id, shot, kind, prompt, image, duration) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
    [String(workId), shot, kind, prompt.slice(0, 4000), img, Math.min(FLOW_MAX_SEC, Math.max(4, Math.round(duration || 8)))])).rows[0].id;
  const end = Date.now() + TIMEOUT_MIN() * 60e3;
  try {
    for (;;) {
      await new Promise((r) => setTimeout(r, 5000));
      const j = (await Q('SELECT status, out_file, error FROM flow_jobs WHERE id=$1', [id])).rows[0];
      if (!j || j.status === 'cancelled') throw new Error('flow_cancelled');
      if (j.status === 'done') { fs.renameSync(path.join(DIR, j.out_file), outFile); return { audio: true, sec: FLOW_MAX_SEC }; }
      if (j.status === 'failed') throw new Error(`flow_failed ${j.error || ''}`);
      if (onWait) onWait(state.paused ? `Flow หยุดรอ: ${state.reason}` : j.status === 'working' ? 'กำลังสร้างบน Google Flow' : 'รอคิว Google Flow');
      if (Date.now() > end) { await Q("UPDATE flow_jobs SET status='cancelled', error='timeout' WHERE id=$1", [id]); throw new Error('flow_timeout'); }
    }
  } finally { fs.rm(path.join(DIR, img), { force: true }, () => {}); }
}

export function registerFlow(app, { q, auth, wrap, log, notify }) {
  Q = q; LOG = log; NOTIFY = notify || NOTIFY;
  // เริ่มระบบใหม่ = งานหนังที่รอ Flow ถูกเริ่มใหม่หมด → ยกเลิกช็อตค้างของรอบก่อน (กัน Flow สร้างทิ้งเปล่า)
  q("UPDATE flow_jobs SET status='cancelled', error='server restart' WHERE status IN ('queued','working')").catch((e) => log('flow init', e.message));
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (req, res, next) => isAdmin(req.uid).then((ok) => (ok ? next() : res.status(403).json({ error: 'เฉพาะแอดมิน' })));
  const worker = (req, res, next) => {
    const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!t || t.length !== flowToken().length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(flowToken()))) return res.status(401).json({ error: 'token' });
    state.seen = Date.now(); state.agent = String(req.headers['x-flow-agent'] || '').slice(0, 60);
    next();
  };
  const up = multer({ dest: path.join(DIR, 'tmp'), limits: { fileSize: 300 * 1024 * 1024, files: 1 } });

  // ---- ตัวรับงาน (ส่วนขยาย Chrome) ----
  app.options('/flowq/*', (_req, res) => res.sendStatus(204));
  app.get('/flowq/next', worker, wrap(async (req, res) => {
    if (state.paused) return res.json({ paused: true, reason: state.reason });
    // งานที่ค้าง working เกิน 20 นาที (ตัวรับงานปิดกลางทาง) → กลับเข้าคิว
    await q("UPDATE flow_jobs SET status='queued', claimed_at=NULL WHERE status='working' AND claimed_at < now() - interval '20 minutes' AND attempts < 3");
    const j = (await q(`UPDATE flow_jobs SET status='working', claimed_at=now(), attempts=attempts+1 WHERE id = (
      SELECT id FROM flow_jobs WHERE status='queued' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id, kind, prompt, duration`)).rows[0];
    res.json(j ? { job: { ...j, id: Number(j.id), image: `/flowq/jobs/${j.id}/image` } } : { job: null });
  }));
  app.get('/flowq/jobs/:id/image', worker, wrap(async (req, res) => {
    const j = (await q('SELECT image FROM flow_jobs WHERE id=$1', [Number(req.params.id) || 0])).rows[0];
    if (!j) return res.status(404).end();
    res.sendFile(path.join(DIR, path.basename(j.image)));
  }));
  app.post('/flowq/jobs/:id/result', worker, up.single('video'), wrap(async (req, res) => {
    const id = Number(req.params.id) || 0;
    if (!req.file) return res.status(400).json({ error: 'no video' });
    const name = `out-${id}-${Date.now().toString(36)}.mp4`;
    fs.renameSync(req.file.path, path.join(DIR, name));
    const r = await q("UPDATE flow_jobs SET status='done', out_file=$2, done_at=now() WHERE id=$1 AND status IN ('working','queued') RETURNING id", [id, name]);
    if (!r.rowCount) { fs.rm(path.join(DIR, name), { force: true }, () => {}); return res.status(409).json({ error: 'job not active' }); }
    log('flow done', id, `${(req.file.size / 1e6).toFixed(1)}MB`);
    res.json({ ok: true });
  }));
  // ช็อตนี้ทำไม่ได้ (เช่น Flow ปฏิเสธพรอมต์) → คืนเข้าคิวลองใหม่ได้ 3 ครั้ง แล้วค่อยล้ม
  app.post('/flowq/jobs/:id/fail', worker, wrap(async (req, res) => {
    const id = Number(req.params.id) || 0; const why = String(req.body?.reason || '').slice(0, 300);
    const r = (await q("UPDATE flow_jobs SET status=CASE WHEN attempts >= 3 THEN 'failed' ELSE 'queued' END, error=$2, claimed_at=NULL WHERE id=$1 RETURNING status", [id, why])).rows[0];
    log('flow job fail', id, r?.status, why);
    res.json({ ok: true, status: r?.status });
  }));
  // หยุดทั้งคิว (captcha / เครดิต Flow หมด / หน้าเว็บเปลี่ยน) → แจ้ง LINE · งานที่ถืออยู่กลับเข้าคิว
  app.post('/flowq/pause', worker, wrap(async (req, res) => {
    const why = String(req.body?.reason || 'ไม่ทราบสาเหตุ').slice(0, 200);
    if (req.body?.jobId) await q("UPDATE flow_jobs SET status='queued', claimed_at=NULL, attempts=GREATEST(attempts-1,0) WHERE id=$1 AND status='working'", [Number(req.body.jobId)]);
    if (!state.paused) { state.paused = true; state.reason = why; await alertAdmins(`⏸️ Google Flow หยุดรอ: ${why}\nเปิด Chrome บนโน้ตบุ๊ก แก้ปัญหา แล้วกด "ทำต่อ" ที่ส่วนขยาย Mc Rich Flow`); }
    log('flow pause', why);
    res.json({ ok: true });
  }));
  // เตือน (ไม่หยุดคิว) เช่น เครดิต Flow เหลือน้อย → แจ้ง LINE วันละครั้ง
  app.post('/flowq/warn', worker, wrap(async (req, res) => {
    const why = String(req.body?.reason || '').slice(0, 200);
    if (why && Date.now() - (state.warnAt || 0) > 864e5) { state.warnAt = Date.now(); await alertAdmins(`⚠️ ${why}\nงานยังทำต่อได้ แต่ถ้าเครดิตหมด คิวจะหยุดรอ`); }
    res.json({ ok: true });
  }));
  app.post('/flowq/resume', worker, wrap(async (_req, res) => { state.paused = false; state.reason = ''; log('flow resume'); res.json({ ok: true }); }));
  app.get('/flowq/ping', worker, (_req, res) => res.json({ ok: true, paused: state.paused, reason: state.reason }));

  // ---- หน้าแอดมิน ----
  app.get('/api/flow/status', auth, admin, wrap(async (_req, res) => {
    const c = (await q("SELECT status, count(*)::int n FROM flow_jobs WHERE created_at > now() - interval '3 days' GROUP BY status")).rows;
    res.json({ online: Date.now() - state.seen < 120e3, lastSeen: state.seen || null, agent: state.agent, paused: state.paused, reason: state.reason, counts: Object.fromEntries(c.map((r) => [r.status, r.n])), token: flowToken() });
  }));
  app.post('/api/flow/cancel', auth, admin, wrap(async (_req, res) => {
    const r = await q("UPDATE flow_jobs SET status='cancelled', error='ยกเลิกโดยแอดมิน' WHERE status IN ('queued','working')");
    res.json({ ok: true, cancelled: r.rowCount });
  }));

  // เฝ้าดู: มีงานรอแต่ตัวรับงานไม่ออนไลน์เกิน 10 นาที → แจ้ง LINE (ไม่เกินชั่วโมงละครั้ง)
  setInterval(async () => {
    try {
      const n = (await q("SELECT count(*)::int n FROM flow_jobs WHERE status='queued' AND created_at < now() - interval '10 minutes'")).rows[0].n;
      if (n && Date.now() - state.seen > 10 * 60e3 && Date.now() - state.lastAlert > 3600e3) {
        state.lastAlert = Date.now();
        await alertAdmins(`⚠️ มีช็อตรอ Google Flow ${n} ช็อต แต่โน้ตบุ๊กไม่ได้ต่อ\nเปิดโน้ตบุ๊ก + Chrome (ส่วนขยาย Mc Rich Flow) ให้ทำงานต่อ`);
      }
      // ล้างไฟล์ผลลัพธ์ที่ไม่มีใครมารับ (> 2 วัน)
      for (const f of fs.readdirSync(DIR)) { const p = path.join(DIR, f); if (f.startsWith('out-') && Date.now() - fs.statSync(p).mtimeMs > 2 * 864e5) fs.rm(p, { force: true }, () => {}); }
    } catch (e) { LOG('flow watch', e.message); }
  }, 5 * 60e3).unref();

  return { isAdmin, state };
}
