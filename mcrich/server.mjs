// Mc Rich — เว็บแอปสร้างภาพ/คลิปสำหรับลูกค้าทั่วไป (เฟส 2: ล็อกอิน โปรไฟล์ ความสนใจ ชุดแบรนด์ บัญชีดาว)
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import multer from 'multer';
import sharp from 'sharp';
import { registerPay } from './pay.mjs';
import { registerCreate } from './create.mjs';
import { registerExtras } from './extras.mjs';
import { registerSchedule } from './schedule.mjs';
import { registerPostPlan } from './postplan.mjs';
import { registerGrowth } from './growth.mjs';
import { registerSocial } from './social.mjs';
import { registerFilm } from './film.mjs';
import { registerPromptLib } from './promptlib.mjs';
import { registerScriptVoice } from './scriptvoice.mjs';
import { registerComfy } from './comfy.mjs';
import { registerDrama } from './drama.mjs';
import { registerAssemble } from './assemble.mjs';
import { registerStoryClip } from './storyclip.mjs';
import { registerTrendStory } from './trendstory.mjs';
import { registerTeaser } from './teaser.mjs';
import { registerTrend } from './trend.mjs';
import { registerPromo } from './promo.mjs';
import { registerFileHd } from './hd.mjs';
import { registerDeploy } from './deploy.mjs';
import { registerWorks } from './works.mjs';
import { registerFlow } from './flow.mjs';
import { registerAvatarReview } from './avatar.mjs';
import { probe as probeVideo } from './video.mjs';
import { registerChat } from './chat.mjs';
import { registerAuto } from './auto.mjs';
import { registerBackoffice } from './backoffice.mjs';
import { registerPrivacy, TERMS_VERSION, idHash } from './privacy.mjs';
import { registerViral } from './viral.mjs';
import { registerSamples } from './samples.mjs';
import { installCostMeter, withCost, tagCost, loadPrices } from './costs.mjs';
import { registerCosts } from './costreport.mjs';
import { VIDEO_PRICE } from './video.mjs';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3200);
const PUBLIC_URL = String(process.env.PUBLIC_URL || 'http://localhost:3200').replace(/\/+$/, '');
const SECRET = process.env.SESSION_SECRET || '';
const DATA_DIR = process.env.DATA_DIR || '/data/mcrich';
const LINE_ID = process.env.LINE_CHANNEL_ID || '';
const LINE_SECRET = process.env.LINE_CHANNEL_SECRET || '';
const G_ID = process.env.GOOGLE_CLIENT_ID || '';
const G_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const SIGNUP_STARS = 20;
const SECURE = PUBLIC_URL.startsWith('https://');
if (!SECRET || SECRET.length < 32) { console.error('ต้องตั้ง SESSION_SECRET อย่างน้อย 32 ตัว'); process.exit(1); }

const LOGO_DIR = path.join(DATA_DIR, 'logos');
fs.mkdirSync(LOGO_DIR, { recursive: true });
const log = (...a) => console.log(new Date().toISOString(), ...a);

// ---------- ฐานข้อมูล ----------
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
const q = (text, params) => pool.query(text, params);
async function migrate() {
  for (let i = 0; i < 30; i++) {
    try { await q(fs.readFileSync(path.join(__dir, 'schema.sql'), 'utf8')); break; }
    catch (e) { if (i === 29) throw e; log('รอฐานข้อมูล…', e.code || e.message); await new Promise((r) => setTimeout(r, 2000)); }
  }
  const { rows } = await q('SELECT count(*)::int n FROM trends');
  if (!rows[0].n) {
    const seed = [
      ['เปิดกล่องจุ่มสุ่มสินค้า', 'blind_box', 'video', '6 ดาว', 'กำลังมา', '#7A2E9C', ['เปิดกล่อง / สุ่ม', 'Affiliate', 'ขายของตัวเอง']],
      ['ละครสั้น ยายมาเยี่ยม', 'drama_family', 'video', 'เริ่ม 90 ดาว', 'ฮิต', '#7B4A24', ['ละครตลก', 'ทำคอนเทนต์', 'อาหาร ขนม']],
      ['โปสเตอร์เมนูสายสุขภาพ', 'poster_menu', 'image', 'ใช้ภาพฟรีได้', 'ฟรี', '#2F6B4A', ['อาหาร ขนม', 'สุขภาพ', 'โปรโมตร้าน', 'มินิมอล']],
      ['เปิดกล่องของขวัญ', 'gift_box', 'video', '6 ดาว', 'ไวรัล', '#A3366B', ['เปิดกล่อง / สุ่ม', 'Affiliate', 'ความงาม', 'แฟชั่น']],
      ['เรื่องผีตีสาม ป้ายยา', 'drama_ghost', 'video', 'เริ่ม 90 ดาว', 'มาแรง', '#0B1F1A', ['สยองขวัญ', 'ทำคอนเทนต์']],
      ['ภาพสินค้าพื้นหรู', 'product_luxury', 'image', '9 ดาว', '', '#3B4A8C', ['ความงาม', 'แฟชั่น', 'ไอที แก็ดเจ็ต']],
      ['ก่อน-หลังใช้สินค้า', 'before_after', 'video', '20 ดาว', '', '#1F6E8C', ['ของใช้ในบ้าน', 'ความงาม', 'Affiliate']],
      ['ตลาดเช้า แม่ค้าจัดให้', 'drama_market', 'video', 'เริ่ม 90 ดาว', '', '#B33A1E', ['ละครตลก', 'อาหาร ขนม', 'ขายของตัวเอง']],
    ];
    for (const [i, t] of seed.entries()) {
      await q('INSERT INTO trends(title,style,kind,price,badge,color,tags,sort) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [...t, i]);
    }
  }
  // รหัสแนวเดิมในการ์ดเทรนด์ → แนวงานปัจจุบัน
  for (const [a, b] of [['blind_box', 'v_mystery'], ['gift_box', 'v_gift'], ['before_after', 'v_sell'], ['drama_family', 'v_drama'], ['drama_ghost', 'v_drama'], ['drama_market', 'v_drama']]) {
    await q('UPDATE trends SET style=$2 WHERE style=$1', [a, b]);
  }
  await q("UPDATE trends SET price='เริ่ม 25 ดาว' WHERE style='v_drama' AND price LIKE 'เริ่ม 90%'");
  await q("UPDATE trends SET price='เริ่ม 12 ดาว' WHERE style IN ('v_mystery','v_gift','v_sell') AND price IN ('6 ดาว','20 ดาว')");
  // ราคาคลิปเปิดกล่องจริง (เฟส 6)
  await q("UPDATE trends SET price='เริ่ม 12 ดาว' WHERE style IN ('blind_box','gift_box') AND price='6 ดาว'");
  await q("UPDATE trends SET price='เริ่ม 12 ดาว' WHERE style='before_after' AND price='20 ดาว'");
  log('ฐานข้อมูลพร้อม');
}

// ---------- เซสชัน (คุกกี้เซ็นลายเซ็น) ----------
const b64u = (b) => Buffer.from(b).toString('base64url');
const sign = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function makeToken(obj, maxAgeSec) {
  const body = b64u(JSON.stringify({ ...obj, exp: Math.floor(Date.now() / 1000) + maxAgeSec }));
  return `${body}.${sign(body)}`;
}
function readToken(tok) {
  const [body, sig] = String(tok || '').split('.');
  if (!body || !sig) return null;
  const want = sign(body);
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try {
    const o = JSON.parse(Buffer.from(body, 'base64url').toString());
    return o.exp > Date.now() / 1000 ? o : null;
  } catch { return null; }
}
const getCookie = (req, name) => {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
};
const setCookie = (res, name, val, maxAge) => res.append('Set-Cookie',
  `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; ${SECURE ? 'Secure; ' : ''}SameSite=Lax; Max-Age=${maxAge}`);

const rand = (n, abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') => Array.from(crypto.randomBytes(n), (b) => abc[b % abc.length]).join('');

// ---------- ผู้ใช้ ----------
async function loginOrSignup(provider, subject, info, req) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const found = await c.query('SELECT user_id FROM identities WHERE provider=$1 AND subject=$2', [provider, subject]);
    let userId, isNew = false;
    if (found.rows.length) {
      userId = found.rows[0].user_id;
      await c.query(`UPDATE users SET last_login_at=now(),
        name = CASE WHEN name='' THEN $2 ELSE name END,
        avatar_url = CASE WHEN $3<>'' THEN $3 ELSE avatar_url END,
        email = CASE WHEN email='' THEN $4 ELSE email END WHERE id=$1`, [userId, info.name || '', info.picture || '', info.email || '']);
    } else {
      isNew = true;
      const reopened = (await c.query('SELECT 1 FROM closed_identities WHERE hash=$1', [idHash(provider, subject)])).rows.length > 0;
      const refCode = String(readToken(getCookie(req, 'mr_ref'))?.code || '').toUpperCase();
      const ref = refCode ? await c.query('SELECT id FROM users WHERE referral_code=$1', [refCode]) : { rows: [] };
      const u = await c.query(`INSERT INTO users(public_id,name,avatar_url,email,referral_code,referred_by)
        VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      ['MR' + rand(5), info.name || 'ผู้ใช้ใหม่', info.picture || '', info.email || '', rand(7), reopened ? null : ref.rows[0]?.id || null]);
      userId = u.rows[0].id;
      await c.query('INSERT INTO identities(provider,subject,user_id) VALUES($1,$2,$3)', [provider, subject, userId]);
      await c.query('INSERT INTO profiles(user_id) VALUES($1)', [userId]);
      // เคยปิดบัญชีแล้วสมัครใหม่ → ไม่ได้โบนัสต้อนรับซ้ำ
      await c.query('INSERT INTO free_quota(user_id, welcome_left) VALUES($1,$2)', [userId, reopened ? 0 : 10]);
      if (!reopened) await c.query(`INSERT INTO star_ledger(user_id,delta,kind,note) VALUES($1,$2,'signup_bonus','โบนัสสมัครสมาชิก')
        ON CONFLICT DO NOTHING`, [userId, SIGNUP_STARS]);
    }
    await c.query('INSERT INTO audit_log(user_id,action,detail,ip) VALUES($1,$2,$3,$4)',
      [userId, isNew ? 'signup' : 'login', { provider }, req.ip || '']);
    await c.query('COMMIT');
    return { userId, isNew };
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}

// ---------- เชื่อม/รวมบัญชี ----------
// เพิ่มช่องทางล็อกอินเข้าบัญชีปัจจุบัน · ถ้าช่องทางนั้นเคยสร้างบัญชีแยกไว้ (เจ้าของพิสูจน์แล้วว่าเป็นคนเดียวกันเพราะล็อกอินได้ทั้งสองทาง) → รวมบัญชีนั้นเข้ามา
async function linkIdentity(uid, provider, info, req) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const me_ = (await c.query('SELECT id FROM users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [uid])).rows[0];
    if (!me_) { await c.query('ROLLBACK'); return 'nouser'; }
    const cur = (await c.query('SELECT user_id FROM identities WHERE provider=$1 AND subject=$2', [provider, info.subject])).rows[0];
    let r = 'linked';
    if (cur && Number(cur.user_id) === uid) r = 'already';
    else if (cur) { await mergeUsers(c, Number(cur.user_id), uid); r = 'merged'; }
    else {
      const has = (await c.query('SELECT 1 FROM identities WHERE user_id=$1 AND provider=$2', [uid, provider])).rows.length;
      if (has) { await c.query('ROLLBACK'); return 'hasprovider'; }
      await c.query('INSERT INTO identities(provider,subject,user_id) VALUES($1,$2,$3)', [provider, info.subject, uid]);
    }
    await c.query("UPDATE users SET email = CASE WHEN email='' THEN $2 ELSE email END WHERE id=$1", [uid, info.email || '']);
    await c.query('INSERT INTO audit_log(user_id,action,detail,ip) VALUES($1,$2,$3,$4)', [uid, 'link_' + r, { provider }, req.ip || '']);
    await c.query('COMMIT');
    log('link', uid, provider, r);
    return r;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}
async function mergeUsers(c, from, into) {
  if (from === into) return;
  await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [from]);
  // โบนัสสมัคร/ชวนเพื่อนที่ซ้ำกันเก็บไว้ชุดเดียว (ของบัญชีหลัก)
  await c.query(`DELETE FROM star_ledger f WHERE f.user_id=$1 AND (f.kind='signup_bonus' AND EXISTS (SELECT 1 FROM star_ledger t WHERE t.user_id=$2 AND t.kind='signup_bonus')
    OR f.kind IN ('referral','refund') AND EXISTS (SELECT 1 FROM star_ledger t WHERE t.user_id=$2 AND t.kind=f.kind AND t.ref=f.ref))`, [from, into]);
  for (const t of ['identities', 'star_ledger', 'topups', 'works', 'links', 'schedules', 'push_subs', 'chat_messages', 'auto_plans', 'audit_log', 'avatars', 'films']) {
    await c.query(`UPDATE ${t} SET user_id=$2 WHERE user_id=$1`, [from, into]);
  }
  await c.query('UPDATE users SET referred_by=$2 WHERE referred_by=$1 AND id<>$2', [from, into]);
  await c.query('UPDATE drive_accounts SET user_id=$2 WHERE user_id=$1 AND NOT EXISTS (SELECT 1 FROM drive_accounts WHERE user_id=$2)', [from, into]);
  // โปรไฟล์: ใช้ของบัญชีหลัก เติมช่องที่ว่างจากบัญชีที่รวมเข้ามา
  await c.query(`UPDATE profiles t SET brand = f.brand || t.brand, hashtags = CASE WHEN cardinality(t.hashtags)=0 THEN f.hashtags ELSE t.hashtags END,
    interests = CASE WHEN t.interests='{}'::jsonb THEN f.interests ELSE t.interests END FROM profiles f WHERE t.user_id=$2 AND f.user_id=$1`, [from, into]);
  await c.query(`UPDATE users t SET is_admin = t.is_admin OR f.is_admin, onboarded = t.onboarded OR f.onboarded,
    terms_version = GREATEST(t.terms_version, f.terms_version), avatar_url = CASE WHEN t.avatar_url='' THEN f.avatar_url ELSE t.avatar_url END
    FROM users f WHERE t.id=$2 AND f.id=$1`, [from, into]);
  await c.query('DELETE FROM profiles WHERE user_id=$1', [from]);
  await c.query('DELETE FROM free_quota WHERE user_id=$1', [from]);
  await c.query('UPDATE social_accounts s SET user_id=$2 WHERE user_id=$1 AND NOT EXISTS (SELECT 1 FROM social_accounts t WHERE t.user_id=$2 AND t.kind=s.kind AND t.ext_id=s.ext_id)', [from, into]);
  await c.query('DELETE FROM social_accounts WHERE user_id=$1', [from]);
  await c.query('DELETE FROM drive_accounts WHERE user_id=$1', [from]);
  await c.query(`UPDATE users SET name='รวมเข้ากับบัญชีอื่นแล้ว', avatar_url='', email='', banned=TRUE, is_admin=FALSE, deleted_at=now() WHERE id=$1`, [from]);
  await c.query('INSERT INTO audit_log(user_id,action,detail) VALUES($1,$2,$3)', [into, 'account_merge', { from }]);
  BANNED.add(Number(from));
}

async function me(userId) {
  const u = (await q(`SELECT u.id,u.public_id,u.name,u.avatar_url,u.email,u.is_admin,u.onboarded,u.referral_code,u.created_at,u.terms_version,
      p.interests,p.brand,p.hashtags,
      COALESCE((SELECT sum(delta) FROM star_ledger s WHERE s.user_id=u.id),0)::int AS stars,
      f.welcome_left, f.daily_date, f.daily_used,
      (SELECT array_agg(provider) FROM identities i WHERE i.user_id=u.id) AS providers,
      (SELECT count(*) FROM users r WHERE r.referred_by=u.id)::int AS referred
    FROM users u JOIN profiles p ON p.user_id=u.id LEFT JOIN free_quota f ON f.user_id=u.id WHERE u.id=$1`, [userId])).rows[0];
  if (!u) return null;
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // เวลาไทย
  const dailyLeft = u.daily_date && u.daily_date.toISOString?.().slice(0, 10) === today ? Math.max(0, 1 - u.daily_used) : 1;
  return {
    id: u.public_id, name: u.name, avatar: u.avatar_url, email: u.email, admin: u.is_admin, onboarded: u.onboarded,
    referralCode: u.referral_code, referred: u.referred, createdAt: u.created_at, providers: u.providers || [],
    stars: u.stars, freeImages: { welcome: u.welcome_left ?? 0, today: dailyLeft },
    interests: u.interests, brand: u.brand, hashtags: u.hashtags, termsVersion: u.terms_version,
  };
}

// ---------- OAuth: LINE + Google ----------
const PROVIDERS = {
  line: {
    enabled: () => !!(LINE_ID && LINE_SECRET),
    authUrl: (state, nonce) => 'https://access.line.me/oauth2/v2.1/authorize?' + new URLSearchParams({
      response_type: 'code', client_id: LINE_ID, redirect_uri: `${PUBLIC_URL}/auth/line/callback`,
      state, nonce, scope: 'profile openid email', ...(process.env.LINEOA_ID ? { bot_prompt: 'aggressive' } : {}),
    }),
    async exchange(code, nonce) {
      const t = await post('https://api.line.me/oauth2/v2.1/token', {
        grant_type: 'authorization_code', code, redirect_uri: `${PUBLIC_URL}/auth/line/callback`, client_id: LINE_ID, client_secret: LINE_SECRET,
      });
      const v = await post('https://api.line.me/oauth2/v2.1/verify', { id_token: t.id_token, client_id: LINE_ID, nonce });
      if (!v.sub) throw new Error('LINE ไม่ยืนยันตัวตน');
      return { subject: v.sub, name: v.name, picture: v.picture, email: v.email };
    },
  },
  google: {
    enabled: () => !!(G_ID && G_SECRET),
    authUrl: (state, nonce) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      response_type: 'code', client_id: G_ID, redirect_uri: `${PUBLIC_URL}/auth/google/callback`,
      state, nonce, scope: 'openid email profile', prompt: 'select_account',
    }),
    async exchange(code) {
      const t = await post('https://oauth2.googleapis.com/token', {
        grant_type: 'authorization_code', code, redirect_uri: `${PUBLIC_URL}/auth/google/callback`, client_id: G_ID, client_secret: G_SECRET,
      });
      const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${t.access_token}` } });
      const u = await r.json();
      if (!r.ok || !u.sub) throw new Error('Google ไม่ยืนยันตัวตน');
      return { subject: u.sub, name: u.name, picture: u.picture, email: u.email_verified ? u.email : '' };
    },
  },
};
async function post(url, form) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}: ${j.error_description || j.error || ''}`);
  return j;
}

// ---------- แอป ----------
const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');
// ทุกคำขอ API มีบริบทต้นทุน (ผู้ใช้/เส้นทาง) — ใช้ผูกค่า AI ที่เกิดระหว่างคำขอ
app.use((req, _res, next) => withCost({ src: `api ${req.method} ${req.path.replace(/\/\d+/g, '/:id').slice(0, 60)}` }, next));
// คลังพรอมต์/บทละคร: บทยาวได้ (รับถึง 2MB เฉพาะเส้นทางนี้)
app.use('/api/plib/items', express.json({ limit: '2mb' }));
app.use(express.json({ limit: '200kb', verify: (req, _res, buf) => { if (req.url.startsWith('/line/')) req.rawBody = buf; } }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  // ป้องกันการยิงคำสั่งข้ามเว็บ: คำขอที่เปลี่ยนข้อมูลต้องมาจากเว็บเราเอง
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.path.startsWith('/api/')) {
    const origin = req.headers.origin;
    if (origin && origin !== new URL(PUBLIC_URL).origin) return res.status(403).json({ error: 'origin' });
  }
  next();
});

app.get('/api/health', (_q, r) => r.json({ ok: true }));

// ลิงก์ชวนเพื่อน /r/CODE → จำโค้ดไว้ 30 วัน แล้วไปหน้าแรก
app.get('/r/:code', (req, res) => {
  setCookie(res, 'mr_ref', makeToken({ code: String(req.params.code).slice(0, 12) }, 30 * 86400), 30 * 86400);
  res.redirect(`${PUBLIC_URL}/`);
});

app.get('/auth/:p', (req, res) => {
  const p = PROVIDERS[req.params.p];
  if (!p) return res.status(404).end();
  if (!p.enabled()) return res.redirect(`${PUBLIC_URL}/#login?err=notready`);
  const state = rand(24), nonce = rand(24);
  // เชื่อมบัญชี: ต้องล็อกอินอยู่แล้ว แล้วเพิ่มช่องทางล็อกอินอีกทาง (LINE/Google) เข้าบัญชีเดิม
  const link = req.query.link ? readToken(getCookie(req, 'mr_sid'))?.uid : null;
  if (req.query.link && !link) return res.redirect(`${PUBLIC_URL}/#login`);
  setCookie(res, 'mr_oauth', makeToken({ p: req.params.p, state, nonce, link: link || undefined }, 600), 600);
  res.redirect(p.authUrl(state, nonce));
});
app.get('/auth/:p/callback', async (req, res) => {
  const p = PROVIDERS[req.params.p];
  const st = readToken(getCookie(req, 'mr_oauth'));
  setCookie(res, 'mr_oauth', '', 0);
  if (!p || !st || st.p !== req.params.p || st.state !== req.query.state || !req.query.code) {
    return res.redirect(`${PUBLIC_URL}/#login?err=state`);
  }
  try {
    const info = await p.exchange(String(req.query.code), st.nonce);
    if (st.link) {
      const r = await linkIdentity(Number(st.link), req.params.p, info, req);
      return res.redirect(`${PUBLIC_URL}/#profile?linked=${req.params.p}&r=${r}`);
    }
    const { userId, isNew } = await loginOrSignup(req.params.p, info.subject, info, req);
    setCookie(res, 'mr_sid', makeToken({ uid: userId }, 60 * 86400), 60 * 86400);
    const u = (await q('SELECT onboarded FROM users WHERE id=$1', [userId])).rows[0];
    res.redirect(`${PUBLIC_URL}/#${isNew || !u.onboarded ? 'onboard' : 'home'}`);
  } catch (e) {
    log('login error', req.params.p, e.message);
    res.redirect(`${PUBLIC_URL}/#login?err=fail`);
  }
});
app.post('/api/logout', (_q, res) => { setCookie(res, 'mr_sid', '', 0); res.json({ ok: true }); });
// ใช้ทดสอบบนเครื่องนักพัฒนาเท่านั้น (ต้องเปิด TEST_LOGIN และรันบน localhost)
if (process.env.TEST_LOGIN === '1' && PUBLIC_URL.startsWith('http://localhost')) {
  app.get('/auth/test/:sub', async (req, res) => {
    const link = req.query.link ? readToken(getCookie(req, 'mr_sid'))?.uid : null;
    if (link) return res.json({ r: await linkIdentity(Number(link), 'test', { subject: req.params.sub, email: '' }, req) });
    const { userId } = await loginOrSignup('test', req.params.sub, { name: 'คุณแพรว', email: '' }, req);
    setCookie(res, 'mr_sid', makeToken({ uid: userId }, 3600), 3600);
    res.redirect(`${PUBLIC_URL}/#home`);
  });
}

// ---------- ต้องล็อกอิน ----------
const BANNED = new Set();
const auth = async (req, res, next) => {
  const t = readToken(getCookie(req, 'mr_sid'));
  if (!t?.uid) return res.status(401).json({ error: 'login' });
  if (BANNED.has(Number(t.uid))) return res.status(403).json({ error: 'บัญชีนี้ถูกระงับ ติดต่อแอดมิน' });
  req.uid = t.uid;
  tagCost({ userId: Number(t.uid) });
  next();
};
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { log('error', req.path, e.message); res.status(500).json({ error: 'ระบบขัดข้อง ลองใหม่อีกครั้ง' }); });
const strList = (v, max, len = 40) => (Array.isArray(v) ? v : []).map((x) => String(x).trim().slice(0, len)).filter(Boolean).slice(0, max);

app.get('/api/me', auth, wrap(async (req, res) => {
  const m = await me(req.uid);
  if (!m) { setCookie(res, 'mr_sid', '', 0); return res.status(401).json({ error: 'login' }); }
  res.json(m);
}));

app.put('/api/profile/interests', auth, wrap(async (req, res) => {
  const b = req.body || {};
  const interests = { goals: strList(b.goals, 10), categories: strList(b.categories, 20), styles: strList(b.styles, 20), platforms: strList(b.platforms, 10) };
  await q('UPDATE profiles SET interests=$2, updated_at=now() WHERE user_id=$1', [req.uid, interests]);
  await q('UPDATE users SET onboarded=TRUE WHERE id=$1', [req.uid]);
  res.json(await me(req.uid));
}));

const HEX = /^#[0-9a-fA-F]{6}$/;
const FONTS = ['Anuphan', 'Kanit', 'Prompt', 'Mitr', 'Sarabun', 'Chakra Petch'];
app.put('/api/profile/brand', auth, wrap(async (req, res) => {
  const b = req.body || {};
  const s = (v, n = 120) => String(v || '').trim().slice(0, n);
  const url = (v) => { const x = s(v, 300); return /^https?:\/\//i.test(x) ? x : ''; };
  const cur = (await q('SELECT brand FROM profiles WHERE user_id=$1', [req.uid])).rows[0]?.brand || {};
  const brand = {
    ...cur,
    shopName: s(b.shopName, 60), tagline: s(b.tagline, 80), line: s(b.line, 60), phone: s(b.phone, 20).replace(/[^\d+\- ]/g, ''),
    shopLink: url(b.shopLink), mapLink: url(b.mapLink),
    color: HEX.test(b.color) ? b.color : cur.color || '#C8F94A', accent: HEX.test(b.accent) ? b.accent : cur.accent || '#0B0C0F',
    font: FONTS.includes(b.font) ? b.font : cur.font || 'Anuphan',
  };
  await q('UPDATE profiles SET brand=$2, updated_at=now() WHERE user_id=$1', [req.uid, brand]);
  res.json(await me(req.uid));
}));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
app.post('/api/profile/logo', auth, upload.single('logo'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'ไม่มีไฟล์' });
  const name = `${req.uid}-${rand(6).toLowerCase()}.png`;
  try {
    await sharp(req.file.buffer).rotate().resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true }).png().toFile(path.join(LOGO_DIR, name));
  } catch { return res.status(400).json({ error: 'ไฟล์รูปไม่ถูกต้อง' }); }
  const cur = (await q('SELECT brand FROM profiles WHERE user_id=$1', [req.uid])).rows[0]?.brand || {};
  if (cur.logo) fs.rm(path.join(LOGO_DIR, path.basename(cur.logo)), () => {});
  await q('UPDATE profiles SET brand = brand || $2::jsonb, updated_at=now() WHERE user_id=$1', [req.uid, { logo: name }]);
  res.json(await me(req.uid));
}));
app.get('/api/logo/:file', auth, (req, res) => {
  const f = path.basename(req.params.file);
  if (!f.startsWith(`${req.uid}-`)) return res.status(404).end();
  res.sendFile(path.join(LOGO_DIR, f), (e) => e && res.status(404).end());
});

app.put('/api/profile/hashtags', auth, wrap(async (req, res) => {
  const tags = [...new Set(strList(req.body?.hashtags, 40, 50).map((t) => '#' + t.replace(/^#+/, '').replace(/\s+/g, '')))].filter((t) => t.length > 1);
  await q('UPDATE profiles SET hashtags=$2, updated_at=now() WHERE user_id=$1', [req.uid, tags]);
  res.json(await me(req.uid));
}));

app.get('/api/stars/history', auth, wrap(async (req, res) => {
  const { rows } = await q('SELECT delta,kind,note,created_at FROM star_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.uid]);
  res.json({ items: rows });
}));

app.get('/api/trends', auth, wrap(async (req, res) => {
  const p = (await q('SELECT interests FROM profiles WHERE user_id=$1', [req.uid])).rows[0]?.interests || {};
  const mine = [...(p.goals || []), ...(p.categories || []), ...(p.styles || [])];
  const { rows } = await q('SELECT id,title,style,kind,price,badge,color,tags,sample FROM trends WHERE active ORDER BY sort, id');
  const scored = rows.map(({ sample, ...t }) => ({ ...t, sample: sample?.file ? { kind: sample.kind, src: `api/trends/${t.id}/sample?v=${sample.at}`, poster: sample.poster ? `api/trends/${t.id}/sample?poster=1&v=${sample.at}` : '' } : null, score: t.tags.filter((x) => mine.includes(x)).length })).sort((a, b) => b.score - a.score || 0);
  res.json({ items: scored.slice(0, 6), personalized: mine.length > 0 });
}));

// ---------- เติมดาว ----------
const pay = registerPay(app, { q, pool, auth, wrap, log, DATA_DIR, me, rand });
// ---------- สร้างภาพ ----------
const extras = registerExtras(app, { q, auth, wrap, log, DATA_DIR, rand, PUBLIC_URL, SECRET, makeToken, readToken, getCookie, setCookie, G_ID, G_SECRET });
const sched = registerSchedule(app, { q, auth, wrap, log, PUBLIC_URL });
const chat = registerChat(app, { q, auth, wrap, log, me, PUBLIC_URL });
const postplan = registerPostPlan(app, { q, auth, wrap, log, push: sched.push, notify: (uid, t) => chat.notifyLine(uid, t), appUrl: chat.appUrl });
registerGrowth(app, { q, auth, wrap, log, DATA_DIR, notify: (uid, t) => chat.notifyLine(uid, t), link: `${PUBLIC_URL}/#plan?tab=goal` });
sched.setNotify((uid, text) => chat.notifyLine(uid, text));
const social = registerSocial(app, { q, auth, wrap, log, DATA_DIR, rand, PUBLIC_URL, SECRET, makeToken, readToken, getCookie, setCookie, G_ID, G_SECRET, probe: probeVideo, notify: (uid, t) => chat.notifyLine(uid, t) });
const films = registerFilm(app, { q, auth, wrap, log });
const drama = registerDrama(app, { q, auth, wrap, log, DATA_DIR, drive: extras.drive });
registerPromptLib(app, { q, auth, wrap, onScript: (uid) => drama.touch(uid) });
registerScriptVoice(app, { q, auth, wrap, log, DATA_DIR });
const studioNotify = (uid, t) => chat.notifyLine(uid, t); // แจ้ง LINE (ตามการตั้งค่าแจ้งเตือนของผู้ใช้)
const assemble = registerAssemble(app, { q, auth, wrap, log, DATA_DIR, drama, notify: studioNotify, link: `${PUBLIC_URL}/#prompts?tab=board` }); drama.setAssemble?.(assemble);
const comfy = registerComfy(app, { q, auth, wrap, log, DATA_DIR, drama, assemble, notify: studioNotify, link: `${PUBLIC_URL}/#prompts?tab=board` });
registerStoryClip(app, { q, auth, wrap, log, DATA_DIR, drama, comfy });
registerTrendStory(app, { q, auth, wrap, log, drama });
registerTeaser(app, { q, auth, wrap, log, DATA_DIR });
registerTrend(app, { q, auth, wrap, log, DATA_DIR, drama, comfy, notify: studioNotify, link: `${PUBLIC_URL}/#prompts?tab=trend` });
registerPromo(app, { q, auth, wrap, log, DATA_DIR, drama, comfy, notify: studioNotify, link: `${PUBLIC_URL}/#prompts?tab=promo` });
// ⬆️ HD ไฟล์ผลงานสรุป (ฉากย่อยละคร · เล่าเรื่องสั้น · รีวิวอวตาร)
registerDeploy(app, { q, auth, wrap, log, DATA_DIR, notify: (uid, t) => chat.notifyLine(uid, t), isAdmin: (uid) => comfy.isAdmin(uid) }); // 🚀 อัปเดตระบบจากแอป/GitHub (scripts/deploy-watch.sh)
registerFileHd(app, { auth, admin: (fn) => wrap(async (req, res) => { if (!(await comfy.isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); }), comfy, log, notify: studioNotify });
// 🗂️ ผลงาน: งานที่เสร็จแล้วจากทุกหน้า + Drive McRich-Studio/ผลงาน/<ประเภท>/
registerWorks(app, { auth, wrap, log, DATA_DIR, drama, comfy, isAdmin: (uid) => comfy.isAdmin(uid) });
registerAvatarReview(app, { q, auth, wrap, log, DATA_DIR, comfy, drama });
registerFlow(app, { q, auth, wrap, log, notify: (uid, t) => chat.notifyLine(uid, t) });
const create = registerCreate(app, { q, pool, auth, wrap, log, DATA_DIR, me, rand, pubUrl: social.pubUrl, films, hooks: extras.hooks });
const auto = registerAuto(app, { q, auth, wrap, log, DATA_DIR, rand, create, videoPrice: VIDEO_PRICE, notify: (uid, t) => chat.notifyLine(uid, t) });
const office = registerBackoffice(app, { q, pool, auth, wrap, log, banned: BANNED });
installCostMeter({ q, log }); loadPrices(q);
registerCosts(app, { q, auth, wrap, log });
const viral = registerViral(app, { q, auth, wrap, log, DATA_DIR });
const samples = registerSamples(app, { q, auth, wrap, log, DATA_DIR, create });
const priv = registerPrivacy(app, { q, pool, auth, wrap, log, DATA_DIR, PUBLIC_DIR: path.join(__dir, 'public'), banned: BANNED, purgeFiles: create.purgeFiles, clearSession: (res) => setCookie(res, 'mr_sid', '', 0) });
// ผลงานเสร็จ → ส่ง Drive (ถ้าเชื่อม) + แจ้งเตือน LINE
{
  const driveDone = extras.hooks.onDone;
  extras.hooks.onDone = async (w) => {
    await Promise.allSettled([driveDone(w), chat.notifyLine(w.user_id, `✅ ผลงานเสร็จแล้ว: ${w.title || 'ผลงานของคุณ'}\nดู/บันทึก/ตั้งเวลาโพสต์ 👉 ${chat.appUrl(`work?id=${w.id}`)}`)]);
  };
}
app.get('/api/config', (_q, r) => r.json({ line: PROVIDERS.line.enabled(), google: PROVIDERS.google.enabled(), topup: pay.ready(), create: create.ready(), drive: extras.driveReady(), lineoa: chat.oaReady(), termsVersion: TERMS_VERSION }));

// ---------- หน้าเว็บ ----------
// index.html ห้ามจำ (ให้ได้เวอร์ชันใหม่ทุกครั้ง) ส่วน js/css ใส่เลขเวอร์ชันในลิงก์
const BUILD = Date.now().toString(36);
const INDEX = fs.readFileSync(path.join(__dir, 'public', 'index.html'), 'utf8').replace(/(app\.(?:js|css))"/g, `$1?v=${BUILD}"`);
app.get(['/', '/index.html'], (_q, res) => { res.setHeader('cache-control', 'no-cache'); res.type('html').send(INDEX); });
app.get('/sw.js', (_q, r) => { r.setHeader('cache-control', 'no-cache'); r.setHeader('service-worker-allowed', './'); r.sendFile(path.join(__dir, 'public', 'sw.js')); });
app.use(express.static(path.join(__dir, 'public'), { maxAge: '7d', index: false }));

migrate().then(() => office.start()).then(() => { create.start(); sched.start(); postplan.start(); social.start(); chat.start(); auto.start(); priv.start(); viral.start(); samples.start(); const srv = app.listen(PORT, () => log(`Mc Rich พร้อม :${PORT} (${PUBLIC_URL}) LINE=${PROVIDERS.line.enabled()} Google=${PROVIDERS.google.enabled()} เติมดาว=${pay.ready()} ตรวจสลิปอัตโนมัติ=${!!process.env.EASYSLIP_KEY} สร้างภาพ=${create.ready()} LINE OA=${chat.oaReady()}`));
  // พร็อกซีหน้าบ้าน (Traefik) ถือการเชื่อมต่อค้างไว้นานกว่าค่าเริ่มต้นของ Node (5 วิ) → คำขอแรกหลังว่างเจอ 502/Load failed · ให้ Node ถือนานกว่าพร็อกซี
  srv.keepAliveTimeout = 95000; srv.headersTimeout = 96000; })
  .catch((e) => { console.error('เริ่มระบบไม่สำเร็จ', e); process.exit(1); });
