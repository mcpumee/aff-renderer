// Mc Rich — แผนโพสต์ราย EP × แพลตฟอร์ม + ภารกิจรายเดือน (เช่น Shopee Affiliate)
// ดูบนมือถือที่ #plan?tab=ep / #plan?tab=mission · ถึงเวลาโพสต์ → แจ้งเตือนมือถือ + LINE · สรุปทุกเช้า 08:00 (เวลาไทย) ทาง LINE
export const PP_PLATFORMS = { tiktok: 'TikTok', fb: 'Facebook Reels', ig: 'Instagram Reels', yts: 'YouTube Shorts', yt: 'YouTube (ยาว)', shopee: 'Shopee Video', thaimart: 'Thaimart', fbgroup: 'Facebook กลุ่ม (เฟสส่วนตัว)', lemon8: 'Lemon8' };
export const PP_STAGE = { idea: 'ยังไม่เริ่ม', script: 'เขียนบท', make: 'สร้างภาพ/เสียง/ถ่าย', edit: 'ตัดต่อ', ready: 'พร้อมโพสต์' };
const STAGE_ORDER = Object.keys(PP_STAGE);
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
    const { rows } = await q("SELECT *, to_char(deadline,'YYYY-MM-DD') AS dl, to_char(start_on,'YYYY-MM-DD') AS so FROM post_missions WHERE user_id=$1 AND month=$2 ORDER BY id", [uid, month]);
    if (!rows.length) return [];
    const from = new Date(`${month}T00:00:00+07:00`); const nx = new Date(`${month}T00:00:00Z`); nx.setUTCMonth(nx.getUTCMonth() + 1); const to = new Date(`${nx.toISOString().slice(0, 10)}T00:00:00+07:00`);
    const cnt = (await q(`SELECT platform, count(*)::int n FROM post_plan WHERE user_id=$1 AND status='posted' AND posted_at >= $2 AND posted_at < $3 GROUP BY platform`, [uid, from, to])).rows;
    const by = Object.fromEntries(cnt.map((c) => [c.platform, c.n])); const all = cnt.reduce((a, c) => a + c.n, 0);
    const end = new Date(to.getTime() - 1);
    // นับวันทำงานจาก "วันเริ่มลุย" (ถ้ายังไม่ถึง) หรือจากตอนนี้ ถึงวันหมดเขต/สิ้นเดือน
    const deadline = (m) => { const from = m.so ? Math.max(Date.now(), new Date(`${m.so}T00:00:00+07:00`).getTime()) : Date.now();
      const stop = m.dl ? new Date(`${m.dl}T23:59:59+07:00`).getTime() : end.getTime(); return Math.max(1, Math.ceil((stop - from) / 864e5)); };
    return rows.map((m) => {
      const done = m.kind === 'clips' ? (m.platform ? by[m.platform] || 0 : all) : m.done;
      const left = Math.max(0, m.target - done); const dl = deadline(m);
      return { id: m.id, title: m.title, kind: m.kind, platform: m.platform, platformLabel: PP_PLATFORMS[m.platform] || '', target: m.target, reward: m.reward, unit: m.unit,
        done, left, perDay: left ? Math.round((left / dl) * 10) / 10 : 0, daysLeft: dl, startOn: m.so, deadline: m.dl, note: m.note, ok: done >= m.target };
    });
  }

  app.get('/api/postplan', auth, wrap(async (req, res) => {
    const { rows } = await q(`SELECT * FROM post_plan WHERE user_id=$1 AND (status NOT IN ('posted','skip') OR coalesce(posted_at, updated_at) > now() - interval '45 days')
      ORDER BY series, ep, plan_at NULLS LAST, id LIMIT 1500`, [req.uid]);
    const month = monthStart();
    res.json({ items: rows.map(view), prod: await prodList(req.uid, rows), platforms: PP_PLATFORMS, status: PP_STATUS, stages: PP_STAGE, month, missions: await missions(req.uid, month), now: new Date() });
  }));
  // ช่วงวัน (ปฏิทิน): รายการที่นัดโพสต์ หรือโพสต์จริง อยู่ในช่วง from..to (เวลาไทย) · ไม่เกิน 62 วัน
  app.get('/api/postplan/range', auth, wrap(async (req, res) => {
    const ok = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || '');
    if (!ok(req.query.from) || !ok(req.query.to)) return res.status(400).json({ error: 'ช่วงวันไม่ถูกต้อง' });
    const from = new Date(`${req.query.from}T00:00:00+07:00`); const to = new Date(new Date(`${req.query.to}T00:00:00+07:00`).getTime() + 864e5);
    if (!(to > from) || to - from > 62 * 864e5) return res.status(400).json({ error: 'ช่วงวันยาวเกินไป' });
    const { rows } = await q(`SELECT * FROM post_plan WHERE user_id=$1 AND ((plan_at >= $2 AND plan_at < $3) OR (posted_at >= $2 AND posted_at < $3)) ORDER BY plan_at NULLS LAST, id LIMIT 3000`, [req.uid, from, to]);
    res.json({ items: rows.map(view) });
  }));
  app.get('/api/postplan/has', auth, wrap(async (req, res) => {
    res.json({ n: (await q('SELECT count(*)::int n FROM post_plan WHERE user_id=$1', [req.uid])).rows[0].n });
  }));

  // ---------- งานผลิตราย EP (เขียนบท → สร้าง → ตัดต่อ → พร้อมโพสต์) ----------
  // กำหนดเสร็จ = ที่ตั้งเอง หรือ 1 วันก่อนวันโพสต์แรกของ EP นั้น
  async function prodList(uid, rows) {
    const P = (await q('SELECT * FROM post_prod WHERE user_id=$1', [uid])).rows;
    const map = {};
    for (const r of rows) {
      if (r.status === 'skip') continue;
      const k = `${r.series}\u0000${r.ep}`; const m = (map[k] ||= { series: r.series, ep: r.ep, first: null, open: 0 });
      if (r.plan_at && r.status !== 'posted' && (!m.first || r.plan_at < m.first)) m.first = r.plan_at;
      if (!['posted', 'uploaded'].includes(r.status)) m.open++;
    }
    return Object.values(map).map((m) => {
      const p = P.find((x) => x.series === m.series && x.ep === m.ep) || {};
      const auto = m.first ? new Date(new Date(m.first).getTime() - 864e5) : null;
      return { series: m.series, ep: m.ep, stage: p.stage || 'idea', stageLabel: PP_STAGE[p.stage || 'idea'], due: p.due_at || auto, dueSet: !!p.due_at, note: p.note || '', open: m.open, firstPost: m.first };
    });
  }
  app.patch('/api/postprod', auth, wrap(async (req, res) => {
    const b = req.body || {}; const series = txt(b.series, 80), ep = txt(b.ep, 40);
    if (!series || !ep) return res.status(400).json({ error: 'ไม่พบ EP' });
    if (b.stage !== undefined && !PP_STAGE[b.stage]) return res.status(400).json({ error: 'ขั้นตอนไม่ถูกต้อง' });
    const due = b.dueAt === undefined ? undefined : b.dueAt ? new Date(b.dueAt) : null;
    if (due && Number.isNaN(due.getTime())) return res.status(400).json({ error: 'วันไม่ถูกต้อง' });
    await q(`INSERT INTO post_prod(user_id,series,ep,stage,due_at,note) VALUES($1,$2,$3,coalesce($4,'idea'),$5,coalesce($6,''))
      ON CONFLICT (user_id,series,ep) DO UPDATE SET stage=coalesce($4,post_prod.stage), due_at=CASE WHEN $7 THEN $5 ELSE post_prod.due_at END, note=coalesce($6,post_prod.note), updated_at=now()`,
      [req.uid, series, ep, b.stage ?? null, due ?? null, b.note === undefined ? null : txt(b.note, 300), due !== undefined]);
    // พร้อมโพสต์ → แพลตฟอร์มที่ยัง "ยังไม่ทำ" ขยับเป็น "ตัดเสร็จ"
    if (b.stage === 'ready') await q("UPDATE post_plan SET status='edited', updated_at=now() WHERE user_id=$1 AND series=$2 AND ep=$3 AND status='todo'", [req.uid, series, ep]);
    res.json({ ok: true });
  }));
  // สถานะโพสต์ขยับ → งานผลิตของ EP นั้นเป็น "พร้อมโพสต์" (ถ้ายังไม่ถึง)
  async function prodReady(uid, series, ep) {
    await q(`INSERT INTO post_prod(user_id,series,ep,stage) VALUES($1,$2,$3,'ready') ON CONFLICT (user_id,series,ep) DO UPDATE SET stage='ready', updated_at=now()`, [uid, series, ep]);
  }

  // เพิ่มหลาย EP × หลายแพลตฟอร์มทีเดียว · วันโพสต์ไล่ตาม "ทุกกี่วัน"
  app.post('/api/postplan/bulk', auth, wrap(async (req, res) => {
    const b = req.body || {};
    const series = txt(b.series, 80); if (!series) return res.status(400).json({ error: 'ใส่ชื่อซีรีส์/งาน' });
    const plats = (Array.isArray(b.platforms) ? b.platforms : []).filter((p) => PP_PLATFORMS[p]);
    if (!plats.length) return res.status(400).json({ error: 'เลือกแพลตฟอร์มอย่างน้อย 1 ที่' });
    const from = int(b.epFrom, 0, 999, 1); const to = int(b.epTo, from, 999, from);
    if ((to - from + 1) * plats.length > 400) return res.status(400).json({ error: 'เพิ่มได้ครั้งละไม่เกิน 400 รายการ' });
    const groups = [...new Set(String(b.groups || '').split(/[,\n]/).map((x) => txt(x, 80)).filter(Boolean))].slice(0, 30);
    if ((to - from + 1) * (plats.length + groups.length) > 400) return res.status(400).json({ error: 'เพิ่มได้ครั้งละไม่เกิน 400 รายการ' });
    const every = int(b.everyDays, 0, 60, 1); const start = /^\d{4}-\d{2}-\d{2}$/.test(b.start || '') ? b.start : null;
    const n0 = (await q('SELECT count(*)::int n FROM post_plan WHERE user_id=$1', [req.uid])).rows[0].n;
    if (n0 > 5000) return res.status(429).json({ error: 'รายการเยอะเกินไป ลบของเก่าก่อน' });
    let n = 0;
    for (let e = from; e <= to; e++) {
      const ep = b.single ? txt(b.epLabel, 40) || 'คลิป' : `EP${String(e).padStart(2, '0')}`;
      let when = null; if (start) { when = at(start, b.time); if (when) when = new Date(when.getTime() + (e - from) * every * 864e5); }
      for (const p of plats) {
        // Facebook กลุ่ม: 1 รายการต่อ 1 กลุ่ม (ช่อง = ชื่อกลุ่ม)
        const chans = p === 'fbgroup' && groups.length ? groups : [p === 'fbgroup' ? '' : txt(b.channel, 80)];
        for (const ch of chans) {
          const r = await q(`INSERT INTO post_plan(user_id,series,ep,platform,channel,plan_at) VALUES($1,$2,$3,$4,$5,$6)
            ON CONFLICT (user_id,series,ep,platform,channel) DO NOTHING RETURNING id`, [req.uid, series, ep, p, ch, when]);
          n += r.rowCount;
        }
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
    catch (e) { if (e.code === '23505') return res.status(409).json({ error: 'มี EP นี้ในแพลตฟอร์ม/กลุ่มนี้แล้ว' }); throw e; }
    if (['edited', 'uploaded', 'posted'].includes(b.status)) await prodReady(req.uid, cur.series, cur.ep);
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
    await q(`INSERT INTO post_missions(user_id,month,title,kind,platform,target,reward,unit,deadline,note,start_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
      (SELECT max(start_on) FROM post_missions WHERE user_id=$1 AND month=$2))`,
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
  // วันเริ่มลุยของเดือนนี้ (ใช้กับทุกภารกิจของเดือน)
  app.put('/api/missions/start-on', auth, wrap(async (req, res) => {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.date || '') ? req.body.date : null;
    await q('UPDATE post_missions SET start_on=$3 WHERE user_id=$1 AND month=$2', [req.uid, monthStart(), d]);
    res.json({ ok: true });
  }));
  // เริ่มเดือนใหม่: ใส่ตัวอย่าง Shopee หรือคัดลอกจากเดือนก่อน (ยอด "กรอกเอง" เริ่มที่ 0)
  app.post('/api/missions/start', auth, wrap(async (req, res) => {
    const month = monthStart();
    if ((await q('SELECT 1 FROM post_missions WHERE user_id=$1 AND month=$2 LIMIT 1', [req.uid, month])).rowCount) return res.status(409).json({ error: 'เดือนนี้มีภารกิจแล้ว' });
    let list; const startOn = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.startOn || '') ? req.body.startOn : null;
    if (req.body?.from === 'last') {
      const prev = new Date(`${month}T00:00:00Z`); prev.setUTCMonth(prev.getUTCMonth() - 1);
      list = (await q('SELECT title,kind,platform,target,reward,unit,note FROM post_missions WHERE user_id=$1 AND month=$2 ORDER BY id', [req.uid, prev.toISOString().slice(0, 10)])).rows
        .map((m) => [m.title, m.kind, m.platform, m.target, m.reward, m.unit, m.note]);
      if (!list.length) return res.status(404).json({ error: 'เดือนก่อนไม่มีภารกิจ' });
    } else list = SAMPLE;
    for (const [title, kind, platform, target, reward, unit, note] of list)
      await q('INSERT INTO post_missions(user_id,month,title,kind,platform,target,reward,unit,note,start_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [req.uid, month, title, kind, platform, target, reward, unit, note, startOn]);
    res.json({ ok: true, n: list.length });
  }));

  // วางคิวคลิปให้ทันภารกิจ: เติมช่องโพสต์ (คลิปเดี่ยว) ตั้งแต่วันนี้ถึงหมดเขต วันละ perDay คลิป จนครบส่วนที่ยังขาด
  app.post('/api/missions/:id/plan', auth, wrap(async (req, res) => {
    const month = monthStart();
    const m = (await missions(req.uid, month)).find((x) => String(x.id) === String(req.params.id));
    if (!m) return res.status(404).json({ error: 'ไม่พบภารกิจ' });
    if (m.kind !== 'clips' || !m.platform) return res.status(400).json({ error: 'ใช้ได้กับภารกิจนับคลิปที่เลือกแพลตฟอร์ม' });
    const b = req.body || {}; const perDay = int(b.perDay, 1, 10, 2);
    const times = (Array.isArray(b.times) ? b.times : ['12:00', '19:00']).filter((t) => /^\d{1,2}:\d{2}$/.test(t)).slice(0, perDay);
    while (times.length < perDay) times.push(times[times.length - 1] || '19:00');
    const series = txt(b.series, 80) || `คลิป ${PP_PLATFORMS[m.platform]}`;
    const extra = (Array.isArray(b.alsoPlatforms) ? b.alsoPlatforms : []).filter((p) => PP_PLATFORMS[p] && p !== m.platform);
    // ช่องที่วางไว้แล้วแต่ยังไม่โพสต์ในเดือนนี้ นับว่าจะได้
    const nx = new Date(`${month}T00:00:00Z`); nx.setUTCMonth(nx.getUTCMonth() + 1); const end = new Date(`${nx.toISOString().slice(0, 10)}T00:00:00+07:00`);
    const lastDay = m.deadline ? new Date(`${m.deadline}T23:59:59+07:00`) : new Date(end.getTime() - 1);
    const planned = (await q(`SELECT count(*)::int n FROM post_plan WHERE user_id=$1 AND platform=$2 AND status NOT IN ('posted','skip') AND plan_at >= now() AND plan_at <= $3`, [req.uid, m.platform, lastDay])).rows[0].n;
    let need = Math.max(0, m.target - m.done - planned);
    if (!need) return res.json({ ok: true, n: 0, msg: 'วางคิวครบแล้ว' });
    let n = 0; const today = bkk().toISOString().slice(0, 10); const day0 = m.startOn && m.startOn > today ? m.startOn : today;
    for (let d = 0; need > 0 && d < 62; d++) {
      const day = new Date(new Date(`${day0}T00:00:00Z`).getTime() + d * 864e5).toISOString().slice(0, 10);
      for (let k = 0; k < perDay && need > 0; k++) {
        const when = at(day, times[k]); if (!when || when < new Date() || when > lastDay) continue;
        const ep = `${day.slice(8, 10)}/${day.slice(5, 7)} #${k + 1}`;
        // ช่องนี้มีคิวแล้ว → ข้ามไปช่องถัดไป ไม่นับซ้ำ
        const ins = await q(`INSERT INTO post_plan(user_id,series,ep,platform,plan_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT (user_id,series,ep,platform,channel) DO NOTHING`, [req.uid, series, ep, m.platform, when]);
        if (!ins.rowCount) continue;
        for (const p of extra) await q(`INSERT INTO post_plan(user_id,series,ep,platform,plan_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT (user_id,series,ep,platform,channel) DO NOTHING`, [req.uid, series, ep, p, when]);
        // คลิปเดี่ยว: ผลิตเสร็จก่อนโพสต์ 3 ชม. (ไม่ใช่ 1 วันแบบ EP)
        await q(`INSERT INTO post_prod(user_id,series,ep,due_at) VALUES($1,$2,$3,$4) ON CONFLICT (user_id,series,ep) DO NOTHING`, [req.uid, series, ep, new Date(when.getTime() - 3 * 3600e3)]);
        need--; n++;
      }
    }
    res.json({ ok: true, n, short: need, msg: need ? `วางได้ ${n} คลิป ยังขาด ${need} (วันไม่พอ ลองเพิ่มคลิป/วัน)` : `วางคิว ${n} คลิปแล้ว` });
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
    const ids = [...new Set([...users.map((u) => String(u.user_id)), ...mUsers])];
    for (const uid of ids) {
      const u = users.find((x) => String(x.user_id) === uid) || { late: 0, today: 0 };
      const ms = (await missions(uid, monthStart())).filter((m) => !m.ok).slice(0, 6);
      const rows = (await q("SELECT * FROM post_plan WHERE user_id=$1 AND status NOT IN ('posted','skip')", [uid])).rows;
      const make = (await prodList(uid, rows)).filter((p) => p.stage !== 'ready' && p.due && new Date(p.due) <= end).sort((a, b) => new Date(a.due) - new Date(b.due));
      const post = rows.filter((r) => r.plan_at && r.plan_at <= end).sort((a, b) => a.plan_at - b.plan_at);
      const hm = (d) => new Date(new Date(d).getTime() + TZ).toISOString().slice(11, 16);
      const msg = ['☀️ งานวันนี้', `🔴 เลยกำหนด ${u.late} · 🟠 ต้องโพสต์วันนี้ ${u.today}`,
        ...(make.length ? ['', `🎬 ต้องผลิตให้เสร็จ (${make.length})`, ...make.slice(0, 6).map((p) => `• ${p.series} ${p.ep} — ตอนนี้: ${p.stageLabel}${new Date(p.due) < start ? ' ⚠️ เลยกำหนด' : ''}`)] : []),
        ...(post.length ? ['', `📣 ต้องโพสต์ (${post.length})`, ...post.slice(0, 8).map((r) => `• ${hm(r.plan_at)} ${r.series} ${r.ep} → ${PP_PLATFORMS[r.platform] || r.platform}`)] : []),
        ...(ms.length ? ['', '🎯 ภารกิจเดือนนี้', ...ms.map((m) => `• ${m.title}: ${m.done}/${m.target} ${m.unit} (ต้องทำ ~${m.perDay}/วัน)`)] : []),
        '', `ดูทั้งหมด 👉 ${appUrl('plan?tab=today')}`].join('\n');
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
