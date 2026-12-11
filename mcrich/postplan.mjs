// Mc Rich — แผนโพสต์ราย EP × แพลตฟอร์ม + ภารกิจรายเดือน (เช่น Shopee Affiliate)
// ดูบนมือถือที่ #plan?tab=ep / #plan?tab=mission · ถึงเวลาโพสต์ → แจ้งเตือนมือถือ + LINE · สรุปทุกเช้า 08:00 (เวลาไทย) ทาง LINE
export const PP_PLATFORMS = { tiktok: 'TikTok', fb: 'Facebook Reels', ig: 'Instagram Reels', yts: 'YouTube Shorts', yt: 'YouTube (ยาว)', shopee: 'Shopee Video', lemon8: 'Lemon8' };
export const PP_STATUS = { todo: 'ยังไม่ทำ', edited: 'ตัดเสร็จ', uploaded: 'อัปแล้ว/ตั้งเวลา', posted: 'โพสต์แล้ว', skip: 'ข้าม' };
const TZ = 7 * 3600e3;
const bkk = (d = new Date()) => new Date(d.getTime() + TZ); // อ่านค่า UTC* = เวลาไทย
const monthStart = (d = new Date()) => { const b = bkk(d); return `${b.getUTCFullYear()}-${String(b.getUTCMonth() + 1).padStart(2, '0')}-01`; };
const at = (date, time) => { const t = /^\d{1,2}:\d{2}$/.test(time || '') ? time.padStart(5, '0') : '19:00'; const d = new Date(`${date}T${t}:00+07:00`); return Number.isNaN(d.getTime()) ? null : d; };
const txt = (s, n) => String(s ?? '').trim().slice(0, n);
const int = (v, lo, hi, def = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };

// ตัวอย่างจากภารกิจ Shopee เดือนก่อน ๆ (ตัวเลขจริงต่างกันทุกเดือน/ทุกบัญชี ให้แก้ตามหน้า Affiliate > ภารกิจ ในแอป)
const SAMPLE = [
  ['โพสต์คลิป Shopee Video ขั้น 1', 'clips', 'shopee', 10, 100, 'คลิป', 'คลิป ≥15 วิ ติดตะกร้า · เคยนับให้ไม่เกิน 2 คลิป/วัน'],
  ['โพสต์คลิป Shopee Video ขั้น 2', 'clips', 'shopee', 20, 200, 'คลิป', ''],
  ['โพสต์คลิป Shopee Video ขั้น 3', 'clips', 'shopee', 40, 500, 'คลิป', ''],
  ['ทำออเดอร์ ขั้น 1', 'manual', null, 10, 250, 'ออเดอร์', 'นับเฉพาะออเดอร์สำเร็จที่ Shopee ตรวจผ่าน · กรอกยอดจากแอป'],
  ['ทำออเดอร์ ขั้น 2', 'manual', null, 20, 520, 'ออเดอร์', ''],
  ['ทำออเดอร์ ขั้น 3', 'manual', null, 30, 800, 'ออเดอร์', ''],
];

export function registerPostPlan(app, { q, auth, wrap, log, push = async () => 0, notify = async () => false, appUrl = (p) => `./#${p}` }) {
  const view = (r) => ({ id: r.id, series: r.series, ep: r.ep, platform: r.platform, platformLabel: PP_PLATFORMS[r.platform] || r.platform, channel: r.channel,
    planAt: r.plan_at, status: r.status, postedAt: r.posted_at, url: r.url, note: r.note });

  async function missions(uid, month) {
    const { rows } = await q("SELECT *, to_char(deadline,'YYYY-MM-DD') AS dl FROM post_missions WHERE user_id=$1 AND month=$2 ORDER BY id", [uid, month]);
    if (!rows.length) return [];
    const from = new Date(`${month}T00:00:00+07:00`); const nx = new Date(`${month}T00:00:00Z`); nx.setUTCMonth(nx.getUTCMonth() + 1); const to = new Date(`${nx.toISOString().slice(0, 10)}T00:00:00+07:00`);
    const cnt = (await q(`SELECT platform, count(*)::int n FROM post_plan WHERE user_id=$1 AND status='posted' AND posted_at >= $2 AND posted_at < $3 GROUP BY platform`, [uid, from, to])).rows;
    const by = Object.fromEntries(cnt.map((c) => [c.platform, c.n])); const all = cnt.reduce((a, c) => a + c.n, 0);
    const end = new Date(to.getTime() - 1); const daysLeft = Math.max(1, Math.ceil((end - Date.now()) / 864e5));
    const deadline = (m) => (m.dl ? Math.max(1, Math.ceil((new Date(`${m.dl}T23:59:59+07:00`) - Date.now()) / 864e5)) : daysLeft);
    return rows.map((m) => {
      const done = m.kind === 'clips' ? (m.platform ? by[m.platform] || 0 : all) : m.done;
      const left = Math.max(0, m.target - done); const dl = deadline(m);
      return { id: m.id, title: m.title, kind: m.kind, platform: m.platform, platformLabel: PP_PLATFORMS[m.platform] || '', target: m.target, reward: m.reward, unit: m.unit,
        done, left, perDay: left ? Math.round((left / dl) * 10) / 10 : 0, daysLeft: dl, deadline: m.dl, note: m.note, ok: done >= m.target };
    });
  }

  app.get('/api/postplan', auth, wrap(async (req, res) => {
    const { rows } = await q(`SELECT * FROM post_plan WHERE user_id=$1 AND (status NOT IN ('posted','skip') OR coalesce(posted_at, updated_at) > now() - interval '45 days')
      ORDER BY series, ep, plan_at NULLS LAST, id LIMIT 1500`, [req.uid]);
    const month = monthStart();
    res.json({ items: rows.map(view), platforms: PP_PLATFORMS, status: PP_STATUS, month, missions: await missions(req.uid, month), now: new Date() });
  }));
  app.get('/api/postplan/has', auth, wrap(async (req, res) => {
    res.json({ n: (await q('SELECT count(*)::int n FROM post_plan WHERE user_id=$1', [req.uid])).rows[0].n });
  }));

  // เพิ่มหลาย EP × หลายแพลตฟอร์มทีเดียว · วันโพสต์ไล่ตาม "ทุกกี่วัน"
  app.post('/api/postplan/bulk', auth, wrap(async (req, res) => {
    const b = req.body || {};
    const series = txt(b.series, 80); if (!series) return res.status(400).json({ error: 'ใส่ชื่อซีรีส์/งาน' });
    const plats = (Array.isArray(b.platforms) ? b.platforms : []).filter((p) => PP_PLATFORMS[p]);
    if (!plats.length) return res.status(400).json({ error: 'เลือกแพลตฟอร์มอย่างน้อย 1 ที่' });
    const from = int(b.epFrom, 0, 999, 1); const to = int(b.epTo, from, 999, from);
    if ((to - from + 1) * plats.length > 400) return res.status(400).json({ error: 'เพิ่มได้ครั้งละไม่เกิน 400 รายการ' });
    const every = int(b.everyDays, 0, 60, 1); const start = /^\d{4}-\d{2}-\d{2}$/.test(b.start || '') ? b.start : null;
    const n0 = (await q('SELECT count(*)::int n FROM post_plan WHERE user_id=$1', [req.uid])).rows[0].n;
    if (n0 > 5000) return res.status(429).json({ error: 'รายการเยอะเกินไป ลบของเก่าก่อน' });
    let n = 0;
    for (let e = from; e <= to; e++) {
      const ep = b.single ? txt(b.epLabel, 40) || 'คลิป' : `EP${String(e).padStart(2, '0')}`;
      let when = null; if (start) { when = at(start, b.time); if (when) when = new Date(when.getTime() + (e - from) * every * 864e5); }
      for (const p of plats) {
        const r = await q(`INSERT INTO post_plan(user_id,series,ep,platform,channel,plan_at) VALUES($1,$2,$3,$4,$5,$6)
          ON CONFLICT (user_id, series, ep, platform) DO NOTHING RETURNING id`, [req.uid, series, ep, p, txt(b.channel, 80), when]);
        n += r.rowCount;
      }
      if (b.single) break;
    }
    res.json({ ok: true, n });
  }));

  app.patch('/api/postplan/:id', auth, wrap(async (req, res) => {
    const b = req.body || {}; const id = Number(req.params.id) || 0;
    const cur = (await q('SELECT * FROM post_plan WHERE id=$1 AND user_id=$2', [id, req.uid])).rows[0];
    if (!cur) return res.status(404).json({ error: 'ไม่พบรายการ' });
    const set = []; const v = [id];
    const add = (col, val) => { v.push(val); set.push(`${col}=$${v.length}`); };
    if (b.status !== undefined) {
      if (!PP_STATUS[b.status]) return res.status(400).json({ error: 'สถานะไม่ถูกต้อง' });
      add('status', b.status);
      if (b.status === 'posted' && !cur.posted_at) set.push('posted_at=now()');
      if (b.status !== 'posted') set.push('posted_at=NULL');
    }
    if (b.planAt !== undefined) { const d = b.planAt ? new Date(b.planAt) : null; if (d && Number.isNaN(d.getTime())) return res.status(400).json({ error: 'วันเวลาไม่ถูกต้อง' }); add('plan_at', d); set.push('notified_at=NULL'); }
    if (b.url !== undefined) { const u = txt(b.url, 500); if (u && !/^https?:\/\//.test(u)) return res.status(400).json({ error: 'ลิงก์ต้องขึ้นต้น http' }); add('url', u); }
    if (b.note !== undefined) add('note', txt(b.note, 300));
    if (b.channel !== undefined) add('channel', txt(b.channel, 80));
    if (b.ep !== undefined && txt(b.ep, 40)) add('ep', txt(b.ep, 40));
    if (!set.length) return res.json({ ok: true });
    set.push('updated_at=now()');
    try { await q(`UPDATE post_plan SET ${set.join(', ')} WHERE id=$1`, v); }
    catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'มี EP นี้ในแพลตฟอร์มนี้แล้ว' }); throw e; }
    res.json({ ok: true });
  }));
  app.delete('/api/postplan/:id', auth, wrap(async (req, res) => {
    await q('DELETE FROM post_plan WHERE id=$1 AND user_id=$2', [Number(req.params.id) || 0, req.uid]); res.json({ ok: true });
  }));

  // ---------- ภารกิจรายเดือน ----------
  const mBody = (b) => ({ title: txt(b.title, 120), kind: b.kind === 'clips' ? 'clips' : 'manual', platform: PP_PLATFORMS[b.platform] ? b.platform : null,
    target: int(b.target, 1, 100000, 1), reward: int(b.reward, 0, 10000000, 0), unit: txt(b.unit, 20) || (b.kind === 'clips' ? 'คลิป' : 'ครั้ง'),
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(b.deadline || '') ? b.deadline : null, note: txt(b.note, 300) });
  app.post('/api/missions', auth, wrap(async (req, res) => {
    const m = mBody(req.body || {}); if (!m.title) return res.status(400).json({ error: 'ใส่ชื่อภารกิจ' });
    if ((await q('SELECT count(*)::int n FROM post_missions WHERE user_id=$1 AND month=$2', [req.uid, monthStart()])).rows[0].n >= 60) return res.status(429).json({ error: 'ภารกิจเดือนนี้เยอะเกินไป' });
    await q(`INSERT INTO post_missions(user_id,month,title,kind,platform,target,reward,unit,deadline,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [req.uid, monthStart(), m.title, m.kind, m.platform, m.target, m.reward, m.unit, m.deadline, m.note]);
    res.json({ ok: true });
  }));
  app.patch('/api/missions/:id', auth, wrap(async (req, res) => {
    const b = req.body || {}; const id = Number(req.params.id) || 0;
    const cur = (await q("SELECT *, to_char(deadline,'YYYY-MM-DD') AS dl FROM post_missions WHERE id=$1 AND user_id=$2", [id, req.uid])).rows[0];
    if (!cur) return res.status(404).json({ error: 'ไม่พบภารกิจ' });
    if (b.done !== undefined) await q('UPDATE post_missions SET done=$2 WHERE id=$1', [id, int(b.done, 0, 1000000, cur.done)]);
    if (b.title !== undefined) { const m = mBody({ ...cur, ...b, deadline: b.deadline ?? cur.dl ?? '' });
      if (!m.title) return res.status(400).json({ error: 'ใส่ชื่อภารกิจ' });
      await q('UPDATE post_missions SET title=$2,kind=$3,platform=$4,target=$5,reward=$6,unit=$7,deadline=$8,note=$9 WHERE id=$1', [id, m.title, m.kind, m.platform, m.target, m.reward, m.unit, m.deadline, m.note]); }
    res.json({ ok: true });
  }));
  app.delete('/api/missions/:id', auth, wrap(async (req, res) => {
    await q('DELETE FROM post_missions WHERE id=$1 AND user_id=$2', [Number(req.params.id) || 0, req.uid]); res.json({ ok: true });
  }));
  // เริ่มเดือนใหม่: ใส่ตัวอย่าง Shopee หรือคัดลอกจากเดือนก่อน (ยอด "กรอกเอง" เริ่มที่ 0)
  app.post('/api/missions/start', auth, wrap(async (req, res) => {
    const month = monthStart();
    if ((await q('SELECT 1 FROM post_missions WHERE user_id=$1 AND month=$2 LIMIT 1', [req.uid, month])).rowCount) return res.status(409).json({ error: 'เดือนนี้มีภารกิจแล้ว' });
    let list;
    if (req.body?.from === 'last') {
      const prev = new Date(`${month}T00:00:00Z`); prev.setUTCMonth(prev.getUTCMonth() - 1);
      list = (await q('SELECT title,kind,platform,target,reward,unit,note FROM post_missions WHERE user_id=$1 AND month=$2 ORDER BY id', [req.uid, prev.toISOString().slice(0, 10)])).rows
        .map((m) => [m.title, m.kind, m.platform, m.target, m.reward, m.unit, m.note]);
      if (!list.length) return res.status(404).json({ error: 'เดือนก่อนไม่มีภารกิจ' });
    } else list = SAMPLE;
    for (const [title, kind, platform, target, reward, unit, note] of list)
      await q('INSERT INTO post_missions(user_id,month,title,kind,platform,target,reward,unit,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [req.uid, month, title, kind, platform, target, reward, unit, note]);
    res.json({ ok: true, n: list.length });
  }));

  // ---------- แจ้งเตือน ----------
  async function dueTick() {
    const { rows } = await q(`UPDATE post_plan SET notified_at=now() WHERE status NOT IN ('posted','skip') AND plan_at IS NOT NULL AND notified_at IS NULL
      AND plan_at <= now() + interval '1 minute' AND plan_at > now() - interval '1 day' RETURNING user_id, series, ep, platform`);
    const by = {};
    for (const r of rows) ((by[r.user_id] ||= {})[`${r.series} ${r.ep}`] ||= []).push(PP_PLATFORMS[r.platform] || r.platform);
    for (const [uid, eps] of Object.entries(by)) {
      const lines = Object.entries(eps).map(([k, ps]) => `• ${k} → ${ps.join(', ')}`).join('\n');
      const p = await push(uid, { title: 'ถึงเวลาโพสต์ 📣', body: lines.replace(/• /g, ''), url: './#plan?tab=ep', tag: 'pp' }).catch(() => 0);
      const l = await notify(uid, `📣 ถึงเวลาโพสต์\n${lines}\nกดเปลี่ยนสถานะเป็น "โพสต์แล้ว" 👉 ${appUrl('plan?tab=ep')}`).catch(() => false);
      log('postplan due', uid, Object.keys(eps).length, `push=${p}`, `line=${l}`);
    }
  }
  // สรุปเช้า 08:00 เวลาไทย: เลยกำหนด / วันนี้ / ภารกิจ
  async function dailyTick() {
    const b = bkk(); if (b.getUTCHours() < 8) return;
    const day = b.toISOString().slice(0, 10);
    const last = (await q("SELECT value FROM app_settings WHERE key='postplan_daily'")).rows[0]?.value;
    if (last?.day === day) return;
    await q("INSERT INTO app_settings(key,value) VALUES('postplan_daily',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [{ day }]);
    const end = new Date(`${day}T23:59:59+07:00`); const start = new Date(`${day}T00:00:00+07:00`);
    const users = (await q(`SELECT user_id, count(*) FILTER (WHERE plan_at < $1)::int late, count(*) FILTER (WHERE plan_at >= $1 AND plan_at <= $2)::int today
      FROM post_plan WHERE status NOT IN ('posted','skip') AND plan_at IS NOT NULL GROUP BY user_id`, [start, end])).rows;
    const mUsers = (await q('SELECT DISTINCT user_id FROM post_missions WHERE month=$1', [monthStart()])).rows.map((r) => String(r.user_id));
    const ids = [...new Set([...users.filter((u) => u.late || u.today).map((u) => String(u.user_id)), ...mUsers])];
    for (const uid of ids) {
      const u = users.find((x) => String(x.user_id) === uid) || { late: 0, today: 0 };
      const ms = (await missions(uid, monthStart())).filter((m) => !m.ok).slice(0, 6);
      const msg = ['☀️ แผนโพสต์วันนี้', `🔴 เลยกำหนด ${u.late} · 🟠 ต้องโพสต์วันนี้ ${u.today}`,
        ...(ms.length ? ['', '🎯 ภารกิจเดือนนี้', ...ms.map((m) => `• ${m.title}: ${m.done}/${m.target} ${m.unit} (ต้องทำ ~${m.perDay}/วัน)`)] : []),
        '', `ดูทั้งหมด 👉 ${appUrl('plan?tab=ep')}`].join('\n');
      await notify(uid, msg).catch(() => false);
    }
    if (ids.length) log('postplan daily', ids.length);
  }
  function start() {
    setInterval(() => dueTick().catch((e) => log('postplan due', e.message)), 60e3).unref();
    setInterval(() => dailyTick().catch((e) => log('postplan daily', e.message)), 5 * 60e3).unref();
    setTimeout(() => { dueTick().catch(() => {}); dailyTick().catch(() => {}); }, 20e3).unref();
  }
  return { start };
}
