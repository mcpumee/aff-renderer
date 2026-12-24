// 🚀 อัปเดตระบบจากแอป (ไม่ต้องเปิดคอม) — คู่กับ scripts/deploy-watch.sh (cron บน VPS ทุก 1 นาที)
// POST /api/admin/deploy → เขียน deploy/request.json · cron เห็นแล้วรัน install.sh → เขียน deploy/status.json
// Mc Rich เห็นผลใหม่ (notified=false) → แจ้ง LINE แอดมินทุกคน + ตั้ง notified=true
import fs from 'node:fs';
import path from 'node:path';

export function registerDeploy(app, { q, auth, wrap, log, DATA_DIR, notify, isAdmin, every = 30000 }) {
  const DIR = path.join(DATA_DIR, 'deploy'); fs.mkdirSync(DIR, { recursive: true });
  const REQ = path.join(DIR, 'request.json'), ST = path.join(DIR, 'status.json');
  const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const fmt = (s) => (s.ok ? `✅ อัปเดตระบบเสร็จ (${s.from} → ${s.to})${s.msg ? `\n${s.msg}` : ''}\nรีเฟรชแอป 2 ครั้งเพื่อใช้เวอร์ชันใหม่` : `❌ อัปเดตระบบไม่สำเร็จ (code ${s.code}) · ระบบเดิมยังทำงานอยู่${s.tail ? `\n${String(s.tail).split('\n').slice(-4).join('\n')}` : ''}`);

  app.get('/api/admin/deploy', auth, admin(async (_req, res) => {
    const st = readJ(ST); const rq = readJ(REQ);
    res.json({ pending: rq ? { at: rq.at } : null, last: st ? { at: st.at, done: st.done, by: st.by, from: st.from, to: st.to, ok: st.ok, msg: st.msg, tail: st.ok ? '' : st.tail } : null });
  }));
  app.post('/api/admin/deploy', auth, admin(async (req, res) => {
    const rq = readJ(REQ); if (rq && Date.now() - rq.at < 10 * 60000) return res.json({ ok: true, already: true, at: rq.at });
    fs.writeFileSync(REQ, JSON.stringify({ at: Date.now(), uid: req.uid }));
    log('deploy', `ขออัปเดตจากแอป (uid ${req.uid})`); res.json({ ok: true, at: Date.now() });
  }));

  // แจ้งผลการอัปเดตครั้งล่าสุด (ทั้งจากปุ่มในแอปและจาก Claude ผ่าน GitHub)
  async function tick() {
    const st = readJ(ST); if (!st || st.notified) return;
    st.notified = true; fs.writeFileSync(ST, JSON.stringify(st));
    log('deploy', `${st.ok ? 'สำเร็จ' : 'ไม่สำเร็จ'} ${st.from} → ${st.to} (${st.by})`);
    const ids = (await q('SELECT id FROM users WHERE is_admin = TRUE AND banned IS NOT TRUE')).rows.map((r) => r.id);
    for (const id of ids.slice(0, 5)) await notify?.(id, fmt(st)).catch(() => {});
  }
  setTimeout(() => tick().catch(() => {}), 5000).unref?.();
  setInterval(() => tick().catch(() => {}), every).unref?.();
  return { tick };
}
