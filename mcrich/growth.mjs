// Mc Rich — แผนโพสต์ › เป้าหมาย: แผน 12 สัปดาห์ (เป้าโพสต์ต่อวันแต่ละช่วง), ตัวเลขรายสัปดาห์, เส้นชัยแต่ละแพลตฟอร์ม, คำแนะนำปรับแผน
// จำนวนที่โพสต์จริงนับจาก post_plan (status=posted) ของแท็บแผน EP/วันนี้ · ตั้งค่า+ตัวเลขเก็บเป็น JSON ต่อผู้ใช้ใน DATA_DIR/growth/<uid>.json
import fs from 'node:fs';
import path from 'node:path';

export const PLATFORMS = [
  ['shopee', 'Shopee Video'], ['tiktok', 'TikTok'], ['youtube', 'YouTube Shorts'], ['facebook', 'Facebook Reels'], ['ig', 'IG Reels'], ['thaimart', 'Thaimart'],
];
const PK = PLATFORMS.map(([k]) => k);
// คีย์แพลตฟอร์มของ post_plan → คีย์ในแผนนี้ (yt = ละครเต็มตอน)
export const PP_MAP = { shopee: 'shopee', tiktok: 'tiktok', yts: 'youtube', fb: 'facebook', ig: 'ig', thaimart: 'thaimart', yt: 'yt_ep' };
// เป้าต่อวันตามช่วง (ตามเอกสารแผน) · yt_ep = ละครเต็มตอนต่อสัปดาห์
export const DEFAULT_PHASES = [
  { name: 'ตั้งฐาน', weeks: [1, 4], day: { shopee: 2, tiktok: 2, youtube: 2, facebook: 2, ig: 2, thaimart: 1 }, ep: 1 },
  { name: 'เร่งตัวที่ได้ผล', weeks: [5, 8], day: { shopee: 3, tiktok: 3, youtube: 3, facebook: 3, ig: 3, thaimart: 1 }, ep: 1 },
  { name: 'ขยาย', weeks: [9, 12], day: { shopee: 4, tiktok: 4, youtube: 3, facebook: 3, ig: 3, thaimart: 1 }, ep: 2 },
];
// ตัวเลขรายสัปดาห์ที่จด: total = ยอดสะสม ณ วันจด · week = ของสัปดาห์นั้น
export const FIELDS = {
  shopee: [['orders', 'ออเดอร์จากคลิป (สัปดาห์)', 'week'], ['commission', 'ค่าคอม ฿ (สัปดาห์)', 'week']],
  tiktok: [['followers', 'ผู้ติดตาม (รวม)', 'total'], ['views', 'ยอดวิว (สัปดาห์)', 'week'], ['orders', 'ออเดอร์ตะกร้า (สัปดาห์)', 'week']],
  youtube: [['subs', 'ผู้ติดตาม (รวม)', 'total'], ['shorts', 'วิว Shorts (สัปดาห์)', 'week'], ['hours', 'ชั่วโมงดู (รวม 12 เดือน)', 'total']],
  facebook: [['followers', 'ผู้ติดตาม (รวม)', 'total'], ['reels1k', 'Reels ที่วิวเกิน 1,000 (สัปดาห์)', 'week']],
  ig: [['followers', 'ผู้ติดตาม (รวม)', 'total']],
  thaimart: [['orders', 'ออเดอร์ (สัปดาห์)', 'week']],
};
export const DEFAULT_START = '2026-12-20';
const DAY = 864e5;
export const bkkToday = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
const dnum = (d) => Date.parse(`${d}T00:00:00Z`) / DAY;
const ddate = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s));
const int = (v, max = 1e9) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0; };

export const weekOf = (start, d) => Math.floor((dnum(d) - dnum(start)) / 7) + 1; // ≤0 = ก่อนเริ่ม
export const weekStart = (start, w) => ddate(dnum(start) + (w - 1) * 7);
export function phaseOf(phases, w) { return phases.find((p) => w >= p.weeks[0] && w <= p.weeks[1]) || (w > 0 ? phases[phases.length - 1] : null); }

export function blank() { return { start: DEFAULT_START, phases: structuredClone(DEFAULT_PHASES), weekly: {}, remind: true, reminded: '' }; }
export function normalize(s) {
  const b = blank();
  if (!s || typeof s !== 'object') return b;
  return { ...b, ...s, phases: Array.isArray(s.phases) && s.phases.length === 3 ? s.phases : b.phases, weekly: s.weekly || {} };
}

// รวมตัวเลข "week" ย้อนหลัง n สัปดาห์ที่จบที่สัปดาห์ w
const sumWeeks = (st, k, f, w, n) => { let t = 0; for (let i = w; i > w - n && i >= 0; i--) t += int(st.weekly[i]?.[k]?.[f]); return t; };
const lastTotal = (st, k, f, w) => { for (let i = w; i >= 0; i--) { const v = st.weekly[i]?.[k]?.[f]; if (v !== undefined && v !== '') return int(v); } return 0; };
// posts = { 'YYYY-MM-DD': { shopee: n, ... } } นับจากที่โพสต์จริง
const postsInWeek = (st, posts, k, w) => { let t = 0; const s = dnum(weekStart(st.start, w)); for (let i = 0; i < 7; i++) t += int(posts[ddate(s + i)]?.[k]); return t; };

export function milestones(st, today, posts = {}) {
  const w = Math.max(0, weekOf(st.start, today));
  const m = today.slice(0, 7);
  let shopeeDays = 0;
  for (const [d, v] of Object.entries(posts)) if (d.startsWith(m) && int(v.shopee) > 0) shopeeDays++;
  const shopeeOrders = sumWeeks(st, 'shopee', 'orders', w, 4);
  const ypp = today >= '2027-02-01' ? 20e6 : 10e6;
  const ttF = lastTotal(st, 'tiktok', 'followers', w), ytS = lastTotal(st, 'youtube', 'subs', w), shorts90 = sumWeeks(st, 'youtube', 'shorts', w, 13);
  const hours = lastTotal(st, 'youtube', 'hours', w);
  const g = (have, need) => ({ have, need });
  return [
    { k: 'shopee1', p: 'shopee', name: 'Shopee Creator Level 1', note: 'เกณฑ์สิงคโปร์ ของไทยดูในแอป แล้วแก้ได้ในอนาคต', parts: [['วันที่โพสต์เดือนนี้', g(shopeeDays, 5)], ['ออเดอร์ 4 สัปดาห์ล่าสุด', g(shopeeOrders, 65)]] },
    { k: 'tiktok1k', p: 'tiktok', name: 'TikTok ปักตะกร้า', parts: [['ผู้ติดตาม', g(ttF, 1000)]] },
    { k: 'shopee2', p: 'shopee', name: 'Shopee Creator Level 2', parts: [['วันที่โพสต์เดือนนี้', g(shopeeDays, 10)], ['ออเดอร์ 4 สัปดาห์ล่าสุด', g(shopeeOrders, 110)]] },
    { k: 'ytshop', p: 'youtube', name: 'YouTube ปักสินค้า Shopee', parts: [['ผู้ติดตาม', g(ytS, 500)], ['วิว Shorts 90 วัน', g(shorts90, 3e6)]] },
    { k: 'ypp', p: 'youtube', name: 'YouTube รายได้โฆษณา', note: today >= '2027-02-01' ? 'เกณฑ์ใหม่ตั้งแต่ 1 ก.พ. 2570' : 'ตั้งแต่ 1 ก.พ. 2570 เพิ่มเป็น 8,000 ชม. หรือ 20 ล้านวิว', parts: [['ผู้ติดตาม', g(ytS, 1000)], [`วิว Shorts 90 วัน (หรือ ${today >= '2027-02-01' ? '8,000' : '4,000'} ชม.: มี ${hours.toLocaleString('en-US')})`, g(shorts90, ypp)]] },
    { k: 'tiktok10k', p: 'tiktok', name: 'TikTok Creator Rewards', note: 'ต้องเช็กในแอปว่าเปิดให้บัญชีไทยหรือยัง · คลิปยาว 1 นาทีขึ้นไป', parts: [['ผู้ติดตาม', g(ttF, 10000)]] },
  ].map((x) => ({ ...x, done: x.parts.every(([, v]) => v.have >= v.need) }));
}

// คำแนะนำจากตัวเลขสัปดาห์ w เทียบเกณฑ์ "ดีพอ" ในแผน
export function advise(st, w, posts = {}) {
  if (w < 1) return [];
  const W = st.weekly[w]; if (!W) return [];
  const out = [];
  const under = (k, test) => { let n = 0; for (let i = w; i >= 1 && i > w - 3; i--) if (st.weekly[i] && test(i)) n++; else break; return n; };
  const so = int(W.shopee?.orders);
  if (W.shopee) out.push(so >= 15 ? { p: 'shopee', ok: true, t: `ออเดอร์ ${so}/สัปดาห์ ทันเกณฑ์ เพิ่มคลิปแบบที่ขายได้` } : so < 10 ? { p: 'shopee', ok: false, t: `ออเดอร์ ${so}/สัปดาห์ ต่ำ: เปลี่ยนสินค้า เลือกตัวขายดีที่ค่าคอมสูง` } : { p: 'shopee', ok: null, t: `ออเดอร์ ${so}/สัปดาห์ ใกล้แล้ว (เป้า 15)` });
  const tp = postsInWeek(st, posts, 'tiktok', w), tv = int(W.tiktok?.views);
  if (W.tiktok && tp) { const avg = Math.round(tv / tp); out.push(avg < 500 ? { p: 'tiktok', ok: false, t: `วิวเฉลี่ย ${avg}/คลิป ต่ำกว่า 500: เปลี่ยนฮุก 3 วินาทีแรก` } : { p: 'tiktok', ok: true, t: `วิวเฉลี่ย ${avg}/คลิป` }); }
  const tf = int(W.tiktok?.followers) - lastTotal(st, 'tiktok', 'followers', w - 1);
  if (W.tiktok?.followers !== undefined && st.weekly[w - 1]) out.push({ p: 'tiktok', ok: tf >= 250, t: `ผู้ติดตาม +${tf} (เป้า +250/สัปดาห์)` });
  const ys = int(W.youtube?.subs) - lastTotal(st, 'youtube', 'subs', w - 1);
  if (W.youtube?.subs !== undefined && st.weekly[w - 1]) out.push({ p: 'youtube', ok: ys >= 40, t: `ผู้ติดตาม +${ys} (เป้า +40/สัปดาห์)` });
  if (W.youtube?.shorts !== undefined) { const v = int(W.youtube.shorts); out.push({ p: 'youtube', ok: v >= 250000, t: `วิว Shorts ${v.toLocaleString('en-US')} (เป้า 250,000/สัปดาห์)${v < 250000 ? ': ตัดให้สั้นลง ดูจนจบให้เกิน 60%' : ''}` }); }
  const fp = postsInWeek(st, posts, 'facebook', w), f1 = int(W.facebook?.reels1k);
  if (W.facebook && fp) out.push({ p: 'facebook', ok: f1 * 2 >= fp, t: `Reels วิวเกิน 1,000: ${f1}/${fp} คลิป (เป้าครึ่งหนึ่ง)` });
  // กฎ 3 สัปดาห์ติด
  const lowShopee = under('shopee', (i) => int(st.weekly[i].shopee?.orders) < 10);
  if (lowShopee >= 3) out.push({ p: 'shopee', ok: false, t: 'ต่ำกว่าเกณฑ์ 3 สัปดาห์ติด: ลดเหลือวันละ 1 คลิป แล้วย้ายเวลาไปช่องที่ได้ผล' });
  const lowTt = under('tiktok', (i) => { const p = postsInWeek(st, posts, 'tiktok', i); return p && int(st.weekly[i].tiktok?.views) / p < 500; });
  if (lowTt >= 3) out.push({ p: 'tiktok', ok: false, t: 'วิวต่ำ 3 สัปดาห์ติด: ลดเหลือวันละ 1 คลิป แล้วย้ายเวลาไปช่องที่ได้ผล' });
  return out;
}

export function view(st, today = bkkToday(), posts = {}) {
  const w = weekOf(st.start, today), ph = phaseOf(st.phases, w);
  const days = [];
  const s0 = Math.max(dnum(st.start), dnum(today) - 6);
  for (let n = s0; n <= dnum(today); n++) { const d = ddate(n), p = phaseOf(st.phases, weekOf(st.start, d)); if (!p) continue; const tgt = PK.reduce((a, k) => a + int(p.day[k]), 0); const done = PK.reduce((a, k) => a + Math.min(int(posts[d]?.[k]), int(p.day[k])), 0); days.push({ d, tgt, done }); }
  const wk = Math.max(1, w);
  return {
    today, start: st.start, week: Math.max(0, w), totalWeeks: 12, phase: ph ? { name: ph.name, i: st.phases.indexOf(ph) + 1 } : null,
    daysToStart: w < 1 ? dnum(st.start) - dnum(today) : 0,
    targets: ph ? ph.day : st.phases[0].day, ep: { need: ph ? ph.ep : st.phases[0].ep, have: postsInWeek(st, posts, 'yt_ep', wk) },
    done: posts[today] || {}, wk: Object.fromEntries([...PK, 'yt_ep'].map((k) => [k, postsInWeek(st, posts, k, wk)])), days, phases: st.phases, platforms: PLATFORMS, fields: FIELDS,
    weekly: st.weekly, milestones: milestones(st, today, posts), advice: advise(st, w >= 1 ? (st.weekly[w] ? w : w - 1) : 0, posts), remind: st.remind,
  };
}

export function registerGrowth(app, { q, auth, wrap, log, DATA_DIR, notify, link }) {
  const DIR = path.join(DATA_DIR, 'growth');
  const file = (uid) => path.join(DIR, `${Number(uid)}.json`);
  const read = (uid) => { try { return normalize(JSON.parse(fs.readFileSync(file(uid), 'utf8'))); } catch { return blank(); } };
  const save = (uid, st) => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(`${file(uid)}.tmp`, JSON.stringify(st)); fs.renameSync(`${file(uid)}.tmp`, file(uid)); };
  const posts = async (uid) => {
    const { rows } = await q(`SELECT to_char(posted_at + interval '7 hours','YYYY-MM-DD') AS d, platform, count(*)::int AS n FROM post_plan
      WHERE user_id=$1 AND status='posted' AND posted_at > now() - interval '130 days' GROUP BY 1, 2`, [uid]);
    const out = {}; for (const r of rows) { const k = PP_MAP[r.platform]; if (k) (out[r.d] ||= {})[k] = (out[r.d][k] || 0) + r.n; } return out;
  };
  const send = async (res, uid, st) => res.json(view(st, bkkToday(), await posts(uid)));
  app.get('/api/growth', auth, wrap(async (req, res) => send(res, req.uid, read(req.uid))));
  // ตัวเลขรายสัปดาห์: { w, data: { tiktok: { followers } } } · w=0 = ตัวเลขก่อนเริ่ม
  app.put('/api/growth/weekly', auth, wrap(async (req, res) => {
    const b = req.body || {}, st = read(req.uid), w = int(b.w, 60);
    const out = {};
    for (const [k, fs_] of Object.entries(FIELDS)) for (const [f] of fs_) { const v = b.data?.[k]?.[f]; if (v !== undefined && v !== '' && v !== null) (out[k] ||= {})[f] = int(v); }
    if (Object.keys(out).length) st.weekly[w] = out; else delete st.weekly[w];
    save(req.uid, st); await send(res, req.uid, st);
  }));
  // ตั้งค่า: วันเริ่ม, เป้าต่อวันแต่ละช่วง, เตือน LINE วันอาทิตย์
  app.put('/api/growth/settings', auth, wrap(async (req, res) => {
    const b = req.body || {}, st = read(req.uid);
    if (b.start !== undefined) { if (!isDate(b.start)) return res.status(400).json({ error: 'วันเริ่มไม่ถูกต้อง' }); st.start = b.start; }
    if (Array.isArray(b.phases) && b.phases.length === 3) st.phases = st.phases.map((p, i) => ({ ...p, day: Object.fromEntries(PK.map((k) => [k, int(b.phases[i]?.day?.[k] ?? p.day[k], 20)])), ep: int(b.phases[i]?.ep ?? p.ep, 7) }));
    if (b.reset) st.phases = structuredClone(DEFAULT_PHASES);
    if (b.remind !== undefined) st.remind = !!b.remind;
    save(req.uid, st); await send(res, req.uid, st);
  }));

  // เตือนทาง LINE ทุกวันอาทิตย์ 20:00 (เวลาไทย) ให้จดตัวเลข
  async function tick(now = Date.now()) {
    const t = new Date(now + 7 * 3600e3);
    if (t.getUTCDay() !== 0 || t.getUTCHours() < 20) return 0;
    const today = bkkToday(now); let sent = 0;
    let files = []; try { files = fs.readdirSync(DIR).filter((f) => /^\d+\.json$/.test(f)); } catch { return 0; }
    for (const f of files) {
      const uid = Number(f.slice(0, -5)), st = read(uid);
      if (!st.remind || st.reminded === today || weekOf(st.start, today) < 1) continue;
      st.reminded = today; save(uid, st);
      try { await notify?.(uid, `📊 วันอาทิตย์แล้ว จดตัวเลขสัปดาห์ที่ ${weekOf(st.start, today)} ในแผนโพสต์ › เป้าหมาย แล้วดูคำแนะนำปรับแผนได้เลย\n${link || ''}`); sent++; } catch (e) { log?.('growth notify', e.message); }
    }
    return sent;
  }
  const timer = setInterval(() => tick().catch(() => {}), 10 * 60e3); timer.unref?.();
  return { tick, read };
}
