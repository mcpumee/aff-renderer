// 🛍️ ตัวละครขายของ (แอดมิน): ตัวละคร 1–2 ตัวจากเรื่องไหนก็ได้ + สินค้าจากคลัง 📦 + ฉาก → คลิปพร้อมโพสต์ · สั่งทิ้งไว้ได้ (pod ปิด = รอคิว)
// แบบงาน
// - talk    พูดรีวิวหน้ากล้อง: AI เขียนบทจากสินค้า → เสียงประจำตัวละคร (ElevenLabs) → ภาพหลัก (ตัวละครถือสินค้าในฉาก · Qwen) → คลิปพูด (InfiniteTalk) ทีละช่วง ≤13 วิ
//           2 ตัว = คุยกัน ตัดสลับคนพูด (คนละภาพหลัก)
// - dance   เต้นกับสินค้า: ภาพหลักเต็มตัวถือสินค้าในฉาก + คลิปเต้นต้นแบบ → Wan Animate (workflow "เต้นตาม")
// - replace แทนคนในคลิป: ภาพหลักตัวละครถือสินค้า + คลิปต้นแบบ (คลิปรีวิวที่ถ่ายเอง/คลิปเทรนด์) → workflow "แทนคนในคลิป"
// ประกอบบนเซิร์ฟเวอร์: 9:16 · ซับไทย (แบบพูด) · ป้ายชื่อสินค้า + ราคา · ป้าย "สร้างด้วย AI" · ช่วงท้ายชวนกดตะกร้า · แคปชั่น + ลิงก์ Affiliate · แจ้ง LINE
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { registerHd } from './hd.mjs';
import { elTts, geminiJson } from './video.mjs';
import { qwenGraph } from './comfy.mjs';
import { fpsOf, fitLen, capOf } from './trend.mjs';
import { addWorkSource, ym, safeName, DRIVE_ROOT } from './works.mjs';
import { locGroup } from './drama.mjs';

const W = 720, H = 1280, FPS = 25, SEG_MAX = 13, GAP = 0.18, TAIL = 0.5;
export const MODES = { talk: 'พูดรีวิวหน้ากล้อง', chat: 'ตัวละครคุยกัน', dance: 'เต้นกับสินค้า', replace: 'แทนคนในคลิป' };
const ROLE = { talk: 'lipsync', chat: 'lipsync', dance: 'tdance', replace: 'treplace' };
const TONES = { fun: 'สนุก เป็นกันเอง', honest: 'รีวิวจริงใจ มีข้อดีข้อสังเกต', hype: 'ตื่นเต้น ป้ายยาแรง', calm: 'นุ่มนวล น่าเชื่อถือ' };
// 💬 ตัวละครคุยกัน (ใช้ระบบเดียวกับพูดรีวิว: บท → เสียงประจำตัว → ภาพหลัก → ลิปซิงก์ → ประกอบ) · สินค้าบังคับเฉพาะแบบ "คุยกันป้ายยา"
export const KINDS = { intro: 'แนะนำตัว', interview: 'สัมภาษณ์ก่อนเปิดเรื่อง', product: 'คุยกันป้ายยาสินค้า', free: 'เขียนเอง' };
const CHAT_TONES = { fun: 'สนุก เป็นกันเอง', warm: 'อบอุ่น จริงใจ', cool: 'เท่ มั่นใจ', deep: 'ลึกซึ้ง มีอารมณ์' };
const LENS = [15, 20, 30, 45, 60];
const isTalk = (m) => m === 'talk' || m === 'chat';
const needProp = (it) => it.mode !== 'chat' || it.kind === 'product';
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
const sh = (bin, args, timeout = 600000) => new Promise((ok, no) => execFile(bin, args, { timeout, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : ok(String(out)))));
const ff = (args, t) => sh('ffmpeg', ['-v', 'error', '-y', ...args], t);
const secsOf = async (f) => Number((await sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], 30000)).trim()) || 0;
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart'];
const AENC = ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'];
const FIT = (w, h) => `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=${FPS},format=yuv420p`;
const fill = (dur) => `tpad=stop_mode=clone:stop_duration=${Math.ceil(dur + 1)},trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS`;
const escF = (s) => String(s).replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
const baht = (n) => `฿${Number(n).toLocaleString('en-US')}`;
// ElevenLabs จำกัดคำขอพร้อมกัน (แพ็กเริ่มต้น 3) → ทำเสียงทีละประโยคต่อคิวเดียวทั้งระบบ + ลองใหม่เมื่อเจอ 429
let TTSQ = Promise.resolve();
const ttsOne = (voice, text, opt) => { const run = TTSQ.then(async () => { for (let n = 0; ; n++) { const r = await elTts(voice, text, opt); if (r?.res?.status !== 429 || n >= 6) return r; await new Promise((ok) => setTimeout(ok, 2500 * (n + 1))); } }); TTSQ = run.catch(() => {}); return run; };

// ---- ซับ/ป้าย (ASS · ฟอนต์ไทย Garuda จาก fonts-thai-tlwg) ----
const MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/; // สระบน/ล่าง วรรณยุกต์ (ห้ามตัดคำตรงนี้)
function splitText(t, max = 26) {
  t = String(t).trim(); if ([...t].length <= max) return [t];
  const mid = Math.floor(t.length / 2); let cut = -1;
  for (let d = 0; d < mid; d++) { if (t[mid + d] === ' ') { cut = mid + d; break; } if (t[mid - d] === ' ') { cut = mid - d; break; } }
  if (cut < 0) { cut = mid; while (cut < t.length - 1 && MARK.test(t[cut])) cut++; }
  return [...splitText(t.slice(0, cut), max), ...splitText(t.slice(cut), max)].map((x) => x.trim()).filter(Boolean);
}
const assT = (s) => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h}:${String(m).padStart(2, '0')}:${x.toFixed(2).padStart(5, '0')}`; };
const assTxt = (s) => String(s).replace(/[{}\\]/g, '').replace(/\n/g, '\\N');
// ข้อความบนคลิป: มีเฉพาะที่พี่พิมพ์ (ป้ายบน / ข้อความท้ายคลิป / ซับ) · ไม่พิมพ์ = ไม่มีอะไรบนจอ (ไม่ใส่ป้าย "สร้างด้วย AI" เอง)
function assOf({ dur, cues = [], tag = '', cta = '', qs = [] }) {
  const ev = (st, a, b, t) => `Dialogue: 0,${assT(a)},${assT(b)},${st},,0,0,0,,${assTxt(t)}`;
  const ctaAt = Math.max(0, dur - 3);
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Garuda,46,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3.2,0,2,40,40,170,1
Style: Tag,Garuda,34,&H00FFFFFF,&H00FFFFFF,&H002A2AE0,&H002A2AE0,1,0,0,0,100,100,0,0,3,10,0,8,40,40,70,1
Style: Cta,Garuda,44,&H0000E5FF,&H0000E5FF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,3,14,0,2,40,40,330,1
Style: Q,Garuda,40,&H00FFFFFF,&H00FFFFFF,&H00141414,&HB0141414,1,0,0,0,100,100,0,0,3,16,0,8,50,50,${tag ? 150 : 90},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${[tag && ev('Tag', 0, dur, tag), ...qs.map((c) => ev('Q', c.a, c.b, c.t)), ...cues.map((c) => ev('Sub', c.a, c.b, c.t)), cta && ev('Cta', ctaAt, dur, cta)].filter(Boolean).join('\n')}
`;
}

export function registerPromo(app, { q, auth, wrap, log, DATA_DIR, drama, comfy, notify = null, link = '' }) {
  const ROOT = path.join(DATA_DIR, 'promo'); const ITEMS = path.join(ROOT, 'items'); const TSRC = path.join(DATA_DIR, 'trend', 'src');
  fs.mkdirSync(ITEMS, { recursive: true });
  const admin = (fn) => wrap(async (req, res) => { if (!(await comfy.isAdmin(req.uid))) return res.status(403).json({ error: 'เมนูนี้เปิดให้เฉพาะแอดมิน' }); return fn(req, res); });
  const itemF = (id) => (/^[\w-]{6,30}$/.test(id || '') ? path.join(ITEMS, `${id}.json`) : null);
  const getItem = (uid, id) => { const f = itemF(id); const it = f && readJ(f); return it && it.uid === Number(uid) ? it : null; };
  const saveItem = (it) => writeJ(itemF(it.id), it);
  const dirOf = (it) => path.join(ROOT, it.id);
  registerHd(app, { base: 'promo', auth, admin, comfy, itemF, getItem, saveItem, dirOf, log, notify }); // ⬆️ ขยาย 1080p
  // 🗂️ ผลงาน: คลิปขายของที่เสร็จ (มี HD = ใช้ HD) → Drive ผลงาน/ขายของ/<ปี-เดือน>/
  addWorkSource(async (uid) => fs.readdirSync(ITEMS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(ITEMS, f))).filter((it) => it && it.uid === Number(uid) && it.status === 'done').map((it) => {
    const d = dirOf(it); const base = safeName(`${it.prop?.title || it.title}_${(it.chars || []).map((c) => c.name).join('-')}`, 70);
    const main = ['final', 'audio', 'silent'].find((n) => fs.existsSync(path.join(d, `${n}.mp4`)));
    const files = main ? [{ k: 'main', label: 'คลิป', path: path.join(d, `${main}.mp4`), name: `${base}.mp4` }] : [];
    if (main && it.hd?.status === 'done' && fs.existsSync(path.join(d, `${main}_hd.mp4`))) files.push({ k: 'hd', label: 'HD 1080p', path: path.join(d, `${main}_hd.mp4`), name: `${base}_1080p.mp4`, hd: true });
    return { key: `promo:${it.id}`, type: 'promo', title: `${(it.chars || []).map((c) => c.name).join(' & ')} · ${it.prop?.title || (it.mode === 'chat' ? KINDS[it.kind] || it.title : it.title)}`, at: it.done || it.at, dur: it.dur, dir: `${DRIVE_ROOT}/${it.mode === 'chat' && !it.prop ? 'ตัวละครคุยกัน' : 'ขายของ'}/${ym(it.done || it.at)}`,
      files, caption: [it.caption, (it.tags || []).join(' ')].filter(Boolean).join('\n'), page: '#prompts?tab=promo' };
  }));
  const fail = (it, msg) => { it.status = 'error'; it.err = clean(msg, 300); saveItem(it); notify?.(it.uid, `❌ ${it.mode === 'chat' ? 'ตัวละครคุยกัน' : 'ตัวละครขายของ'}ไม่สำเร็จ: ${it.title}\n${it.err}${link ? `\n${link}` : ''}`).catch(() => {}); };

  // ภาพตัวละคร: พูด = ภาพต้นแบบ/หน้าตรง · เต้น/แทนคน = ภาพเต็มตัวก่อน
  const charOf = (uid, slug, mode) => {
    const m = (drama?.charList?.(uid) || []).find((x) => x.slug === slug); if (!m) return null;
    const P = (m.poses || []).filter((p) => p.frame !== 'sheet'); const full = P.find((p) => p.frame === 'full' && p.view === 'front') || P.find((p) => p.frame === 'full');
    const main = P.find((p) => p.id === m.main) || P.find((p) => p.view === 'front') || P[0];
    const pick = isTalk(mode) ? main : (full || main); const f = pick && drama.poseFor(uid, slug, pick.id, { anim: true });
    return f ? { file: f.file, fname: f.name, sub: f.sub, slug, name: m.name || slug, full: pick.frame === 'full', voice: /^[\w-]{6,60}$/.test(m.profile?.voiceId || '') ? m.profile.voiceId : '', outfit: clean(m.profile?.outfitEn, 300), speech: clean(m.profile?.speech, 200), traits: clean(m.profile?.traits, 200), animal: m.profile?.kind === 'animal', species: clean([m.profile?.breed, m.profile?.species].filter(Boolean).join(' '), 80) } : null;
  };
  // 👕 สินค้าเสื้อผ้า: ตัวละครต้อง "ใส่" ไม่ใช่ถือ · ภาพสินค้าร้านมักมีนางแบบ → สั่งชัดว่าใช้ภาพแค่ดูตัวเสื้อ ห้ามเอาคนในภาพมา (บั๊ก 23 ธ.ค.: นางแบบโผล่เป็นคนที่ 2)
  const isWear = (p) => !!p && (p.uses?.includes('wear') || (/เสื้อ|กางเกง|เดรส|กระโปรง|แจ็คเก็ต|แจ็กเก็ต|ฮู้ด|เบบี้ที|ครอป|ชุดนอน|ชุดเดรส|ชุดเซ็ต/.test(p.title || '') && !/เด็ก|ทารก|ตุ๊กตา|ของเล่น/.test(p.title || '')));
  async function propOf(uid, slug) {
    const r = (await q("SELECT title, data FROM prompt_items WHERE user_id=$1 AND kind='prop' AND data->>'slug'=$2 ORDER BY id DESC LIMIT 1", [uid, slug])).rows[0]; if (!r) return null;
    const d = (typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data) || {}; const img = drama?.propFor?.(uid, slug, ''); if (!img) return null;
    const links = d.links || {}; const lk = links.shopee || Object.values(links).find((x) => /^https:\/\//.test(x || '')) || '';
    return { slug, title: clean(r.title, 120), pitch: clean(d.pitch, 400), uses: Array.isArray(d.uses) ? d.uses : [], link: lk, price: Number(d.aff?.price) || 0, rate: Number(d.aff?.rate) || 0, img };
  }
  // เสียงประจำตัว: โปรไฟล์ในคลังตัวละครก่อน ไม่มีก็ใช้เสียงที่เลือกไว้ในบทละครล่าสุดที่มีตัวละครนี้
  async function castVoices(uid) {
    const rows = (await q("SELECT data FROM prompt_items WHERE user_id=$1 AND kind='script' ORDER BY id DESC", [uid])).rows; const m = {};
    for (const r of rows) { const d = (typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data) || {}; for (const c of d.cast || []) if (c?.slug && /^[\w-]{6,60}$/.test(c.voiceId || '') && !m[c.slug]) m[c.slug] = { id: c.voiceId, name: clean(c.voice, 80) }; }
    return m;
  }
  const srcMeta = (uid, id) => { const m = /^[\w-]{6,30}$/.test(id || '') && readJ(path.join(TSRC, `${id}.json`)); return m && Number(m.uid) === Number(uid) ? m : null; };

  app.get('/api/promo/setup', auth, admin(async (req, res) => {
    const roles = Object.fromEntries(Object.entries(ROLE).map(([m, r]) => { const w = comfy.role(r); return [m, w ? { name: w.name, cap: isTalk(m) ? 0 : capOf(m === 'dance' ? 'dance' : 'replace', w) } : null]; }));
    const CV = await castVoices(req.uid);
    const chars = (drama?.charList?.(req.uid) || []).map((m) => { const P = m.poses || []; const im = P.find((p) => p.id === m.main) || P.find((p) => p.frame === 'full') || P[0];
      return { slug: m.slug, name: m.name || m.slug, full: P.some((p) => p.frame === 'full'), voice: /^[\w-]{6,60}$/.test(m.profile?.voiceId || '') || !!CV[m.slug], voiceName: clean(m.profile?.voiceName, 80) || CV[m.slug]?.name || '', img: im ? `api/drama/chars/${m.slug}/${im.id}` : '' }; }).filter((c) => c.img);
    const locs = (drama?.locList?.(req.uid) || []).filter((m) => m.imgs?.length).map((m) => { const im = m.imgs.find((x) => x.id === m.main) || m.imgs[0]; return { slug: m.slug, name: m.name || m.slug, group: locGroup(m), img: `api/drama/locs/${m.slug}/${im.id}?v=${im.at}` }; });
    const stories = (await q("SELECT id, title FROM prompt_items WHERE user_id=$1 AND kind='script' ORDER BY id DESC LIMIT 40", [req.uid])).rows.map((r) => ({ id: r.id, title: clean(r.title, 80) || `บท ${r.id}` }));
    res.json({ modes: MODES, roles, chars, locs, tones: TONES, chatTones: CHAT_TONES, kinds: KINDS, stories, image: true, el: !!process.env.ELEVENLABS_API_KEY });
  }));

  // 📖 เรื่องที่จะเปิด (สัมภาษณ์ก่อนเปิดเรื่อง): ชื่อเรื่อง ตัวละคร ฉาก และบทพูดบางส่วน → ให้ AI ตั้งคำถาม/ตอบตามเรื่องจริง
  async function storyOf(uid, id) {
    if (!Number(id)) return null;
    const r = (await q("SELECT id, title, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(id), uid])).rows[0]; if (!r) return null;
    const D = (typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data) || {};
    const cast = new Map((D.cast || []).map((c) => [c.id, c.name || c.slug || '']));
    const out = [`ชื่อเรื่อง: ${clean(r.title, 120)}`, `ตัวละคร: ${[...cast.values()].filter(Boolean).join(', ') || '-'}`];
    for (const [ei, E] of (D.eps || []).entries()) {
      out.push(`EP${ei + 1} ${clean(E.title, 80)}`);
      for (const [si, S] of (E.scenes || []).entries()) {
        out.push(` ฉาก ${si + 1}: ${clean(S.title, 100)}`);
        for (const B of S.subs || []) { if (B.title) out.push(`  - ${clean(B.title, 100)}`); for (const L of (B.lines || []).slice(0, 4)) if (L?.text) out.push(`    ${L.c === '_nar' ? 'บรรยาย' : cast.get(L.c) || ''}: ${clean(L.text, 120)}`); }
      }
      if (out.join('\n').length > 3500) break;
    }
    return { id: r.id, title: clean(r.title, 120), text: out.join('\n').slice(0, 3800) };
  }
  const KIND_BRIEF = {
    intro: 'คลิปแนะนำตัวละคร: ตัวละครพูดกับคนดูโดยตรง บอกชื่อ นิสัย สิ่งที่ชอบ/เป้าหมาย ด้วยสำนวนของตัวเอง ปิดด้วยประโยคชวนติดตาม (2 ตัว = แนะนำตัวเองทีละคน แซวกันได้)',
    interview: 'คลิปสัมภาษณ์นักแสดงก่อนเปิดละครเรื่องใหม่ (เหมือนงานแถลงข่าว): ผู้สัมภาษณ์ไม่ปรากฏตัว คำถามขึ้นเป็นตัวหนังสือบนจอ ตัวละครตอบเหมือนนักแสดงพูดถึงบทของตัวเอง เช่น บทนี้ยากไหม ฉากไหนชอบ/ยากที่สุด คิดยังไงกับตัวละครอีกคน ฝากละคร · ห้ามสปอยตอนจบ · 2 ตัว = ผลัดกันตอบ แซว/ชมกันได้',
    product: 'คลิปตัวละครคุยกันแบบละครสั้นธรรมชาติ แล้วค่อยๆ เข้าเรื่องสินค้า (ไม่ขายตรงๆ ตั้งแต่ประโยคแรก) เช่น คนหนึ่งสังเกตเห็นความเปลี่ยนแปลง/ปัญหา อีกคนเล่าว่าใช้สินค้านี้ แล้วจบด้วยชวนลองกดดูในตะกร้า',
    free: 'ตามที่ผู้ใช้เขียนหรือสั่งมา ตัวละครพูดตามนิสัยของตัวเอง',
  };
  const QBR = (k) => (k === 'interview' ? ' ใส่ "q" = คำถามของผู้สัมภาษณ์ (สั้น ไม่เกิน 40 ตัวอักษร) เฉพาะบรรทัดแรกของคำตอบแต่ละข้อ' : '');
  // บทตัวละครคุยกัน: เขียนใหม่ / เกลาจากที่ผู้ใช้พิมพ์ (เก็บใจความผู้ใช้) / บทเสร็จแล้ว (fixed: ทำแค่แคปชั่น+ฉาก)
  function chatPrompt({ chars, kind, tone, len, prop, story, draft = '', note = '', polish = false, fixed = null }) {
    const duo = chars.length === 2;
    const who = chars.map((c, i) => `${i ? 'B' : 'A'} = ${c.name}${c.animal ? ` (เป็นสัตว์${c.species ? ` ${c.species}` : ''} ที่พูดภาษาคนได้ · มุกตลกจากมุมมองสัตว์)` : ''}${c.traits ? ` (นิสัย: ${c.traits})` : ''}${c.speech ? ` (วิธีพูด: ${c.speech})` : ''}`).join('\n');
    const facts = [prop ? `สินค้า: ${prop.title}\nจุดขาย: ${prop.pitch || '-'}\nราคา: ${prop.price ? baht(prop.price) : '-'}` : '', story ? `ข้อมูลละครที่กำลังจะเปิด:\n${story.text}` : '', note ? `สิ่งที่อยากให้พูด/เน้น: ${note}` : ''].filter(Boolean).join('\n');
    const tail = `"caption":"แคปชั่นโพสต์ 1–3 บรรทัด${prop ? ' ปิดท้ายด้วย {LINK}' : ''}","hashtags":["5-7 แท็ก ขึ้นต้นด้วย #"],"scene":"ฉากหลังที่เข้ากับคลิป ภาษาอังกฤษ 1 ประโยค"`;
    if (fixed) return `บทคลิป "${KINDS[kind]}" เขียนเสร็จแล้ว (ห้ามแก้บท):\n${fixed.map((l) => `${l.q ? `[ถาม: ${l.q}] ` : ''}${chars[l.who]?.name || ''}: ${l.text}`).join('\n')}\n${facts}\nตอบเป็น JSON เท่านั้น: {${tail}} · ${PROMO_RULES}`;
    return `คุณคือคนเขียนบทคลิปสั้น TikTok ภาษาไทยที่ทำให้ตัวละคร AI ดูเป็นคนจริง มีบุคลิกชัด
แบบคลิป: ${KINDS[kind]} — ${KIND_BRIEF[kind]}
${duo ? `ตัวละคร 2 คน (สลับกันพูด คนละ 1–2 ประโยคต่อครั้ง เปิดด้วย A):\n${who}` : `ตัวละคร 1 คน:\n${who}`}
${facts}
โทน: ${tone}
ความยาวประมาณ ${len} วินาที (รวมประมาณ ${Math.round(len * 11)} ตัวอักษร พูดเร็วปกติ)
${polish || draft ? `บทที่ผู้ใช้พิมพ์มา (อาจคร่าวๆ หรือยาว/สั้นเกิน):\n"""${draft || '(ไม่ได้พิมพ์ ให้เขียนใหม่ทั้งหมด)'}"""\nวิธีเกลา: เก็บใจความ มุก และสำนวนของผู้ใช้ไว้ให้มากที่สุด ตัด/ย่อ/เติมให้พอดีเวลาและครบตามแบบคลิป` : ''}
กฎ: ภาษาพูดไทยธรรมชาติ เหมือนคนคุยกันจริง มีอารมณ์ ประโยคสั้น 1 ประโยคต่อบรรทัด พูดตามนิสัยตัวละคร · ${PROMO_RULES}
ตอบเป็น JSON เท่านั้น: {"lines":[{"who":"A",${kind === 'interview' ? '"q":"คำถาม (เฉพาะบรรทัดแรกของคำตอบแต่ละข้อ)",' : ''}"text":"..."}],"added":["ส่วนที่เติมให้"],${tail}}${QBR(kind)}`;
  }
  const chatLines = (o, chars) => {
    const duo = chars.length === 2;
    const isB = (w) => { w = String(w || '').trim().toLowerCase(); return w === 'b' || w === String(chars[1]?.name || '').toLowerCase() || w === String(chars[1]?.slug || '').toLowerCase() || /^(b|2)\b/.test(w); };
    let lines = (Array.isArray(o?.lines) ? o.lines : []).map((l) => ({ who: duo && isB(l?.who) ? 1 : 0, text: cleanLine(l?.text), ...(l?.q ? { q: clean(String(l.q).replace(/[*#"]/g, ''), 60) } : {}) })).filter((l) => l.text).slice(0, 40);
    if (duo && lines.length > 1 && new Set(lines.map((l) => l.who)).size < 2) lines = lines.map((l, i) => ({ ...l, who: i % 2 }));
    return lines;
  };

  // บทที่พี่เกลา/แก้เองแล้ว → ใช้ตรงตามนั้น ไม่ผ่าน AI อีก (who 0 = ตัวแรก, 1 = ตัวที่สอง)
  const scriptIn = (x, n) => (Array.isArray(x) ? x : []).map((l) => ({ who: n === 2 && Number(l?.who) === 1 ? 1 : 0, text: clean(String(l?.text || ''), 200), ...(l?.q ? { q: clean(l.q, 60) } : {}), ...(l?.shot ? { shot: clean(l.shot, 200) } : {}) })).filter((l) => l.text).slice(0, 40);
  const CUTS = { off: 'ไม่ใช้', auto: 'ผสม (AI เลือก)', all: 'พากย์ล้วน' }; // 🎞️ ช็อตเล่าเรื่อง: ช่วงที่ไม่เห็นคนพูด ได้ยินเสียงตัวละครทับ (ลูกศรพุ่ง · สินค้าทำงาน)
  const kindOf = (b) => (b.mode === 'chat' && KINDS[b.kind] ? b.kind : b.mode === 'chat' ? 'intro' : '');
  const toneOf = (b) => (b.mode === 'chat' ? (CHAT_TONES[b.tone] ? b.tone : 'fun') : TONES[b.tone] ? b.tone : 'fun');
  const toneTxt = (it) => (it.mode === 'chat' ? CHAT_TONES[it.tone] || CHAT_TONES.fun : TONES[it.tone] || TONES.fun);
  const cleanLine = (t) => clean(String(t || '').replace(/[\u{1F000}-\u{1FFFF}☀-➿*#"[\]{}()]/gu, '').replace(/https?:\/\/\S+/g, ''), 200);
  const PROMO_RULES = 'ห้ามอ้างรักษาโรค ห้ามคำเกินจริง (100%, ดีที่สุดในโลก, เห็นผลทันที) ห้ามพูดถึงเครื่องดื่มแอลกอฮอล์หรือยี่ห้อเหล้าเบียร์ ห้ามใส่ URL ห้ามอีโมจิ';

  // 🎬 กำกับภาพหลัก (look) + ท่าทางตอนพูด (move): ไทยที่พี่เขียน/เกลาแล้ว + อังกฤษที่ส่ง ComfyUI · อังกฤษว่าง = แปลจากไทยตอนทำงาน (แปลอย่างเดียว ไม่เติม)
  // 🎨 ปรับแต่งตัวละคร: {slug: {wear|mood|pose: {th, en}}} · อังกฤษที่พี่เห็น/แก้แล้ว ส่งตรงไปพรอมต์
  const custIn = (x, slugs) => Object.fromEntries(slugs.map((sl) => [sl, Object.fromEntries(['wear', 'mood', 'pose'].map((k) => [k, { th: clean(x?.[sl]?.[k]?.th, 200), en: clean(x?.[sl]?.[k]?.en, 400) }]))]));
  const textIn = (x) => ({ tag: clean(x?.tag, 40), cta: clean(x?.cta, 60), sub: !!x?.sub });
  const hasText = (t, talk) => !!(t?.tag || t?.cta || (talk && t?.sub));
  const dirIn = (x) => ({ th: clean(x?.th, 400), en: clean(x?.en, 700) });
  async function dirEn(d) {
    if (!d?.th || d.en) return d?.en || '';
    try { const o = await geminiJson(`Translate this Thai video director's note into concise English for an AI image/video prompt. Keep every detail; add nothing. JSON only: {"en":"..."}\n${d.th}`); return clean(o.en, 700); } catch { return ''; }
  }
  // ---- 🎬 AI ช่วยเกลาการกำกับ: จากที่พิมพ์คร่าวๆ (หรือว่าง) → ท่าภาพหลัก + ท่าทางตอนพูดที่มีชีวิต ไม่แข็ง ----
  app.post('/api/promo/direct', auth, admin(async (req, res) => {
    const b = req.body || {};
    const kind = kindOf(b); const chat = b.mode === 'chat';
    const prop = b.prop ? await propOf(req.uid, clean(b.prop, 40)) : null; if (!prop && (!chat || kind === 'product')) return res.status(400).json({ error: 'เลือกสินค้าก่อน' });
    const slugs = [...new Set((Array.isArray(b.chars) ? b.chars : []).map((x) => clean(x, 20)).filter(Boolean))].slice(0, 2);
    const chars = slugs.map((s) => charOf(req.uid, s, 'talk')).filter(Boolean);
    const talk = b.mode !== 'dance' && b.mode !== 'replace';
    try {
      const o = await geminiJson(`คุณคือผู้กำกับคลิป TikTok ที่ทำให้ตัวละคร AI ดูมีชีวิต ไม่แข็ง${chat ? `\nแบบคลิป: ${KINDS[kind]} · ${KIND_BRIEF[kind]}` : ''}
${prop ? `สินค้า: ${prop.title}\nจุดขาย: ${prop.pitch || '-'}` : 'ไม่มีสินค้า: ห้ามถือหรือพูดถึงสินค้า'}
ตัวละคร: ${chars.map((c) => `${c.name}${c.traits ? ` (นิสัย: ${c.traits})` : ''}`).join(', ') || '-'}
โทน: ${chat ? CHAT_TONES[b.tone] || CHAT_TONES.fun : TONES[b.tone] || TONES.fun}
${talk ? `บทพูด: ${String(b.script || '').slice(0, 1500) || '-'}` : ''}
ผู้ใช้กำกับมา (อาจว่างหรือคร่าวๆ):\nภาพหลัก: ${clean(b.look, 400) || '-'}${talk ? `\nท่าทางตอนพูด: ${clean(b.move, 400) || '-'}` : ''}
งาน: เก็บไอเดียผู้ใช้ไว้ทั้งหมด แล้วเติมส่วนที่ขาดให้ครบและเป็นธรรมชาติ
- ภาพหลัก = ภาพนิ่ง 1 ภาพก่อนเริ่มพูด: ท่ายืน/นั่ง${prop ? ' ท่าถือสินค้า (มือไหน ระดับไหน เอียงโชว์)' : ''} สีหน้า มุมกล้อง ไม่ยืนตรงแข็ง เช่น เอียงตัว ทิ้งน้ำหนักขาข้างหนึ่ง
${talk ? `- ท่าทางตอนพูด = การเคลื่อนไหวตลอดคลิป: ${prop ? 'ยกสินค้าขึ้นโชว์ หมุนให้ดู ชี้ ' : ''}ทำมือประกอบคำพูด พยักหน้า เอียงหัว ขยับไหล่ ยิ้ม/ทำหน้าตามอารมณ์บท โน้มตัวเข้าหากล้อง เปลี่ยนท่าให้หลากหลาย${prop ? ' สินค้าอยู่ในมือตลอด' : ''}` : ''}
ห้ามเกี่ยวกับปาก/ลิปซิงก์ ห้ามเปลี่ยนชุดหรือหน้าตา
ตอบ JSON เท่านั้น: {"look_th":"ไทย 1-2 ประโยค","look_en":"English for image prompt"${talk ? ',"move_th":"ไทย 1-3 ประโยค","move_en":"English for image-to-video prompt, present tense, concrete motions"' : ''}}`);
      res.json({ look: { th: clean(o.look_th, 400), en: clean(o.look_en, 700) }, move: talk ? { th: clean(o.move_th, 400), en: clean(o.move_en, 700) } : null });
    } catch (e) { res.status(502).json({ error: `AI เกลาการกำกับไม่สำเร็จ: ${clean(e.message, 120)}` }); }
  }));

  // ---- ✨ AI เกลาบท: จากที่พิมพ์คร่าวๆ → บทพูดพอดีเวลา เติมส่วนที่ขาด (ฮุค จุดเด่น ราคา ชวนกดลิงก์) ----
  app.post('/api/promo/polish', auth, admin(async (req, res) => {
    const b = req.body || {};
    const slugs = [...new Set((Array.isArray(b.chars) ? b.chars : []).map((x) => clean(x, 20)).filter(Boolean))].slice(0, 2);
    if (!slugs.length) return res.status(400).json({ error: 'เลือกตัวละครก่อน' });
    const chars = slugs.map((s) => charOf(req.uid, s, 'talk')); if (chars.some((x) => !x)) return res.status(400).json({ error: 'ตัวละครที่เลือกยังไม่มีภาพในคลัง' });
    if (b.mode === 'chat') { // 💬 ตัวละครคุยกัน
      const kind = kindOf(b); const prop = b.prop ? await propOf(req.uid, clean(b.prop, 40)) : null;
      if (kind === 'product' && !prop) return res.status(400).json({ error: 'เลือกสินค้าก่อน (แบบคุยกันป้ายยา)' });
      const story = kind === 'interview' ? await storyOf(req.uid, b.story) : null;
      const len = LENS.includes(Number(b.len)) ? Number(b.len) : 20;
      try {
        const o = await geminiJson(chatPrompt({ chars, kind, tone: CHAT_TONES[toneOf(b)], len, prop, story, draft: String(b.draft || '').slice(0, 3000).trim(), polish: true }));
        const lines = chatLines(o, chars);
        if (!lines.length) return res.status(502).json({ error: 'AI เกลาบทไม่สำเร็จ ลองใหม่' });
        return res.json({ lines, added: (Array.isArray(o.added) ? o.added : []).map((x) => clean(x, 40)).filter(Boolean).slice(0, 6), names: chars.map((c) => c.name) });
      } catch (e) { return res.status(502).json({ error: `AI เกลาบทไม่สำเร็จ: ${clean(e.message, 120)}` }); }
    }
    const prop = await propOf(req.uid, clean(b.prop, 40)); if (!prop) return res.status(400).json({ error: 'เลือกสินค้าก่อน (เกลาบทตามสินค้าตัวแรกที่เลือก)' });
    const len = [15, 30, 45].includes(Number(b.len)) ? Number(b.len) : 30; const tone = TONES[b.tone] ? b.tone : 'fun';
    const draft = String(b.draft || '').slice(0, 3000).trim(); const duo = chars.length === 2;
    const who = chars.map((c, i) => `${i ? 'B' : 'A'} = ${c.name}${c.traits ? ` (นิสัย: ${c.traits})` : ''}${c.speech ? ` (วิธีพูด: ${c.speech})` : ''}`).join('\n');
    try {
      const o = await geminiJson(`คุณคือครีเอเตอร์ TikTok ไทยที่ทำคลิปรีวิวสินค้า Affiliate ยอดขายดี ช่วยเกลาบทพูดหน้ากล้องให้ยาวพอดีประมาณ ${len} วินาที (รวมประมาณ ${Math.round(len * 11)} ตัวอักษร พูดเร็วปกติ)
${duo ? `ตัวละคร 2 คนคุยสลับกัน:\n${who}` : `ตัวละครคนเดียวพูดกับคนดู:\n${who}`}
สินค้า: ${prop.title}\nจุดขาย: ${prop.pitch || '-'}\nราคา: ${prop.price ? baht(prop.price) : '-'}
โทน: ${TONES[tone]}
บทที่ผู้ใช้พิมพ์มา (อาจคร่าวๆ หรือยาว/สั้นเกิน):\n"""${draft || '(ไม่ได้พิมพ์ ให้เขียนใหม่ทั้งหมด)'}"""
วิธีเกลา: เก็บใจความ มุก และสำนวนของผู้ใช้ไว้ให้มากที่สุด ตัด/ย่อให้พอดีเวลา · ส่วนไหนที่บทยังขาดให้เติมเอง: ฮุคแรงใน 2 วินาทีแรก → จุดเด่นที่เห็นภาพ → ราคา/ความคุ้ม → ชวนกดลิงก์ในตะกร้า
กฎ: ภาษาพูดไทยธรรมชาติ ประโยคสั้น 1 ประโยคต่อบรรทัด · ${PROMO_RULES}
ตอบเป็น JSON เท่านั้น: {"lines":[{"who":"A","text":"..."}],"added":["ส่วนที่เติมให้ เช่น ฮุค, ราคา, ชวนกดลิงก์"]}`);
      const isB = (w) => { w = String(w || '').trim().toLowerCase(); return w === 'b' || w === String(chars[1]?.name || '').toLowerCase() || /^(b|2)\b/.test(w); };
      const lines = (Array.isArray(o.lines) ? o.lines : []).map((l) => ({ who: duo && isB(l?.who) ? 1 : 0, text: clean(String(l?.text || '').replace(/[\u{1F000}-\u{1FFFF}☀-➿*#"[\]{}()]/gu, '').replace(/https?:\/\/\S+/g, ''), 200) })).filter((l) => l.text).slice(0, 24);
      if (!lines.length) return res.status(502).json({ error: 'AI เกลาบทไม่สำเร็จ ลองใหม่' });
      res.json({ lines, added: (Array.isArray(o.added) ? o.added : []).map((x) => clean(x, 40)).filter(Boolean).slice(0, 6), names: chars.map((c) => c.name) });
    } catch (e) { res.status(502).json({ error: `AI เกลาบทไม่สำเร็จ: ${clean(e.message, 120)}` }); }
  }));

  // ---- สั่งงาน ----
  app.post('/api/promo', auth, admin(async (req, res) => {
    const b = req.body || {}; const mode = MODES[b.mode] ? b.mode : '';
    if (!mode) return res.status(400).json({ error: 'เลือกแบบงาน' });
    const w = comfy.role(ROLE[mode]); if (!w) return res.status(400).json({ error: `ยังไม่ได้ตั้ง workflow "${isTalk(mode) ? 'คลิปพูด' : MODES[mode]}" ในหน้า ComfyUI` });
    const slugs = [...new Set((Array.isArray(b.chars) ? b.chars : []).map((x) => clean(x, 20)).filter(Boolean))].slice(0, mode === 'replace' ? 1 : 2);
    if (!slugs.length) return res.status(400).json({ error: 'เลือกตัวละครอย่างน้อย 1 ตัว' });
    const chars = slugs.map((s) => charOf(req.uid, s, mode)); if (chars.some((x) => !x)) return res.status(400).json({ error: 'ตัวละครที่เลือกยังไม่มีภาพในคลัง' });
    const kind = kindOf(b);
    const prop = b.prop ? await propOf(req.uid, clean(b.prop, 40)) : null; if (!prop && (mode !== 'chat' || kind === 'product')) return res.status(400).json({ error: 'เลือกสินค้าที่มีภาพในคลัง 📦' });
    const story = kind === 'interview' && b.story ? await storyOf(req.uid, b.story) : null; if (kind === 'interview' && b.story && !story) return res.status(400).json({ error: 'ไม่พบบทละครที่เลือก' });
    const loc = b.loc ? drama?.locFor?.(req.uid, clean(b.loc, 40), '') : null; if (b.loc && !loc) return res.status(400).json({ error: 'ไม่พบภาพฉากนี้' });
    const voices = b.voices && typeof b.voices === 'object' ? b.voices : {};
    if (isTalk(mode)) {
      if (!process.env.ELEVENLABS_API_KEY) return res.status(503).json({ error: 'ยังไม่ได้ตั้งคีย์ ElevenLabs (ใช้ทำเสียงตัวละคร)' });
      const CV = await castVoices(req.uid);
      for (const c of chars) { const v = /^[\w-]{6,60}$/.test(String(voices[c.slug] || '')) ? String(voices[c.slug]) : (c.voice || CV[c.slug]?.id || ''); if (!v) return res.status(400).json({ error: `${c.name} ยังไม่มีเสียงประจำตัว · เลือกเสียงในฟอร์ม หรือตั้งที่คลังตัวละคร` }); c.voice = v; }
    }
    let src = null, start = 0, end = 0, dur = 0;
    if (!isTalk(mode)) {
      src = srcMeta(req.uid, clean(b.srcId, 30)); if (!src) return res.status(400).json({ error: 'อัปคลิปต้นแบบก่อน' });
      if (!w.inputs.some((x) => x.kind === 'image') || !w.inputs.some((x) => x.kind === 'video' || x.kind === 'file')) return res.status(400).json({ error: 'workflow นี้ต้องมีช่อง Load Image และ Load Video' });
      const cap = capOf(mode === 'dance' ? 'dance' : 'replace', w);
      start = Math.max(0, Math.min(src.dur - 0.5, Number(b.start) || 0)); end = Math.min(src.dur, Number(b.end) || src.dur, start + cap);
      if (!(end > start + 0.5)) return res.status(400).json({ error: 'ช่วงคลิปสั้นเกินไป' });
      dur = Math.round((end - start) * 100) / 100;
    }
    const id = crypto.randomBytes(6).toString('hex');
    const len = mode === 'chat' ? (LENS.includes(Number(b.len)) ? Number(b.len) : 20) : [15, 30, 45].includes(Number(b.len)) ? Number(b.len) : 30;
    const it = { id, uid: Number(req.uid), at: Date.now(), mode, kind, story: story ? { id: story.id, title: story.title } : null, status: 'writing', len, tone: toneOf(b), note: clean(b.note, 300),
      chars: chars.map((c) => ({ slug: c.slug, name: c.name, voice: c.voice || '' })), prop: prop ? { slug: prop.slug, title: prop.title, link: prop.link, price: prop.price, rate: prop.rate, wear: isWear(prop) } : null,
      loc: loc ? clean(b.loc, 40) : '', src: src ? { id: src.id, start, end, dur, audio: !!src.audio } : null, dur,
      script: isTalk(mode) ? scriptIn(b.script, chars.length) : [], cuts: isTalk(mode) && CUTS[b.cuts] ? b.cuts : 'off', text: textIn(b.text), cust: custIn(b.cust, chars.map((c) => c.slug)), look: dirIn(b.look), move: isTalk(mode) ? dirIn(b.move) : { th: '', en: '' },
      title: clean(b.title, 80) || `${chars.map((c) => c.name).join(' & ')} · ${prop ? prop.title.slice(0, 30) : story ? `${KINDS[kind]} ${story.title.slice(0, 24)}` : KINDS[kind] || MODES[mode]}`, keys: [], parts: [], segs: [], lines: [], caption: '', tags: [] };
    saveItem(it);
    res.json({ item: view(it) });
    build(it.id).catch((e) => { const x = readJ(itemF(id)); if (x) fail(x, e.message); log('promo build', id, e.message); });
  }));

  // 🎞️ วางช็อตเล่าเรื่อง (AI): auto = เลือก 30–50% ของประโยคที่เล่าด้วยภาพได้ดีกว่า · all = ทุกประโยค ไม่เห็นหน้าคน (โชว์สินค้า/เหตุการณ์ล้วน)
  //   บรรทัด "ภาพ: ..." ที่พี่เขียนเอง = บังคับเป็นช็อตเล่าเรื่องตามนั้น (AI แค่แปลอังกฤษ)
  async function planCuts(it, lines, chars, prop) {
    const all = it.cuts === 'all'; const auto = it.cuts === 'auto';
    const o = await geminiJson(`คุณคือผู้กำกับคลิป TikTok ไทย แนวตั้ง 9:16 วางช็อตภาพให้บทพากย์ต่อไปนี้ (เสียงพูดของตัวละครยังอยู่เหมือนเดิม)
ตัวละคร: ${chars.map((c, i) => `${i ? 'B' : 'A'} = ${c.name}${c.animal ? ` (${c.species || 'สัตว์'})` : ''}`).join(', ')}
${prop ? `สินค้า: ${prop.title}${prop.pitch ? ` · จุดขาย: ${prop.pitch}` : ''}` : ''}
บท:
${lines.map((l, i) => `${i}. ${chars[l.who]?.name || ''}: ${l.text}${l.shot ? `  [ภาพที่ผู้ใช้กำหนด: ${l.shot}]` : ''}`).join('\n')}
งาน: สำหรับแต่ละประโยค ตัดสินว่าใช้ "ภาพคนพูดหน้ากล้อง" หรือ "ช็อตเล่าเรื่อง" (ไม่เห็นคนพูด ได้ยินเสียงทับ เช่น ลูกศรพุ่งผ่านท้องฟ้าไปโดนอีกฝั่ง, มือกดปุ่มแล้วเครื่องทำงาน, ไอน้ำพุ่ง, ซูมรายละเอียดสินค้า, หมุนโชว์สินค้า)
${all ? '- ทุกประโยคต้องเป็นช็อตเล่าเรื่อง ห้ามเห็นหน้าคน เห็นได้แค่มือ เน้นสินค้าทำงานจริง/ใช้งานจริง/รายละเอียด ไล่เรื่องให้ต่อเนื่อง' : auto ? '- เลือกเป็นช็อตเล่าเรื่องประมาณ 30–50% ของประโยค เฉพาะประโยคที่ภาพเหตุการณ์/การใช้สินค้าเล่าได้ดีกว่าคนพูด · ประโยคฮุคแรกและประโยคชวนซื้อท้ายสุดให้เห็นคนพูด' : '- ใช้ช็อตเล่าเรื่องเฉพาะประโยคที่ผู้ใช้กำหนดภาพไว้เท่านั้น'}
- ประโยคที่ผู้ใช้กำหนดภาพไว้ ต้องเป็นช็อตเล่าเรื่องตามที่กำหนด
- ช็อตเล่าเรื่อง 1 ช็อต = ภาพเดียวที่ขยับได้ 3–6 วินาที บอกให้ชัดว่าอะไรเคลื่อนไหวอย่างไร และกล้องทำอะไร
- en: ภาษาอังกฤษ 1–2 ประโยค สำหรับสร้างภาพ+ทำให้ขยับ · ถ้ามีสินค้าในภาพ ให้เขียนว่า "the product" · ถ้าเห็นตัวละคร ให้ใส่ชื่อ A หรือ B ใน with (เห็นได้ไม่เกิน 1 คน)
ตอบ JSON เท่านั้น: {"shots":[{"i":0,"cut":true,"th":"คำอธิบายช็อตภาษาไทยสั้นๆ","en":"...","with":"A|B|none","product":true}]} (ประโยคที่เป็นคนพูด: cut=false ไม่ต้องมี th/en)`).catch((e) => { log('promo cuts', it.id, e.message); return null; });
    const sh = Array.isArray(o?.shots) ? o.shots : [];
    for (const [i, l] of lines.entries()) {
      const x = sh.find((v) => Number(v?.i) === i); const forced = !!l.shot;
      const en = clean(x?.en, 600) || (all ? (prop ? 'Close-up of the product on a clean surface, the product slowly rotates, soft studio light, shallow depth of field.' : 'Cinematic atmospheric establishing shot of the scene, slow camera push-in.') : '');
      if (!(x?.cut || forced || all) || !en) { delete l.cut; continue; }
      const w = String(x.with || '').trim().toUpperCase(); const wi = all ? -1 : w === 'A' ? 0 : w === 'B' && chars[1] ? 1 : -1;
      l.cut = { th: clean(l.shot || x?.th, 200), en, with: wi, product: !!prop && x?.product !== false };
    }
    if (auto && lines.length > 1 && lines.every((l) => l.cut)) delete lines[0].cut; // ผสม = ต้องมีคนพูดอย่างน้อย 1 ช่วง
  }

  // ---- ขั้น 1: บท/เสียง (พูด) หรือ ตัดคลิปต้นแบบ (เต้น/แทนคน) → ขั้น 2: ภาพหลัก ----
  async function build(id) {
    const it = readJ(itemF(id)); if (!it) return; const d = dirOf(it); fs.mkdirSync(d, { recursive: true });
    const chars = it.chars.map((c) => ({ ...charOf(it.uid, c.slug, it.mode), voice: c.voice })); if (chars.some((c) => !c.file)) throw new Error('ไม่พบภาพตัวละคร');
    const prop = it.prop ? await propOf(it.uid, it.prop.slug) : null; if (!prop && needProp(it)) throw new Error('ไม่พบสินค้าในคลัง');
    const duo = chars.length === 2;
    const facts = prop ? `สินค้า: ${prop.title}\nจุดขาย: ${prop.pitch || '-'}\nราคา: ${prop.price ? baht(prop.price) : '-'}${it.note ? `\nสิ่งที่อยากให้พูด/เน้น: ${it.note}` : ''}` : '';
    const who = chars.map((c, i) => `${i ? 'B' : 'A'} = ${c.name}${c.traits ? ` (นิสัย: ${c.traits})` : ''}${c.speech ? ` (วิธีพูด: ${c.speech})` : ''}`).join('\n');
    const rules = 'ห้ามอ้างรักษาโรค ห้ามคำเกินจริง (100%, ดีที่สุดในโลก, เห็นผลทันที) ห้ามพูดถึงเครื่องดื่มแอลกอฮอล์หรือยี่ห้อเหล้าเบียร์ ห้ามใส่ URL ห้ามอีโมจิ';
    if (isTalk(it.mode)) {
      const chars0 = Math.round(it.len * 11);
      const fixed = Array.isArray(it.script) && it.script.length ? it.script : null; // บทที่เกลา/แก้เองแล้ว: ใช้ตรงตามนั้น AI ทำแค่แคปชั่น/ฉาก/ท่าถือ
      const chat = it.mode === 'chat'; const story = chat && it.story ? await storyOf(it.uid, it.story.id) : null;
      const o = chat ? await geminiJson(chatPrompt({ chars, kind: it.kind, tone: toneTxt(it), len: it.len, prop, story, note: it.note, draft: '', fixed })) : await geminiJson(fixed ? `คุณคือครีเอเตอร์ TikTok ไทยที่ทำคลิปรีวิวสินค้า Affiliate บทพูดหน้ากล้องเขียนเสร็จแล้ว (ห้ามแก้บท):
${fixed.map((l) => `${chars[l.who]?.name || ''}: ${l.text}`).join('\n')}
${facts}
ตอบเป็น JSON เท่านั้น: {"caption":"แคปชั่นโพสต์ 1–3 บรรทัด ปิดท้ายด้วย {LINK}","hashtags":["5-7 แท็กภาษาไทย/อังกฤษ ขึ้นต้นด้วย #"],"scene":"ถ้าไม่มีฉาก: บรรยายฉากที่เข้ากับสินค้า เป็นภาษาอังกฤษ 1 ประโยค","hold":"ท่าถือ/ใช้สินค้าตอนรีวิว ภาษาอังกฤษ 1 ประโยค"} · ${rules}` : `คุณคือครีเอเตอร์ TikTok ไทยที่ทำคลิปรีวิวสินค้า Affiliate ยอดขายดี เขียนบทให้ตัวละครพูดหน้ากล้อง ยาวประมาณ ${it.len} วินาที (รวมประมาณ ${chars0} ตัวอักษร)
${duo ? `ตัวละคร 2 คนคุยกันสลับกัน (คนละ 1–2 ประโยคต่อครั้ง) เปิดด้วยฮุคจาก A:\n${who}` : `ตัวละครคนเดียวพูดกับคนดู:\n${who}`}
${facts}
โทน: ${TONES[it.tone]}
โครง: ฮุคแรงใน 2 วินาทีแรก → จุดเด่นที่เห็นภาพ 2–3 ข้อ → ราคา/ความคุ้ม → ชวนกดลิงก์ในตะกร้า
กฎ: ภาษาพูดไทยธรรมชาติ ประโยคสั้น พูดเป็นตัวละครตามนิสัย · ${rules}
ตอบเป็น JSON เท่านั้น: {"lines":[{"who":"A","text":"..."}],"caption":"แคปชั่นโพสต์ 1–3 บรรทัด ปิดท้ายด้วย {LINK}","hashtags":["5-7 แท็กภาษาไทย/อังกฤษ ขึ้นต้นด้วย #"],"scene":"ถ้าไม่มีฉาก: บรรยายฉากที่เข้ากับสินค้า เป็นภาษาอังกฤษ 1 ประโยค","hold":"ท่าถือ/ใช้สินค้าตอนรีวิว ภาษาอังกฤษ 1 ประโยค"}`);
      const isB = (w) => { w = String(w || '').trim().toLowerCase(); return w === 'b' || w === String(chars[1]?.name || '').toLowerCase() || w === String(chars[1]?.slug || '').toLowerCase() || /^(b|2)\b/.test(w); };
      let lines = fixed ? fixed.map((l) => ({ who: duo ? l.who : 0, text: l.text, ...(l.q ? { q: l.q } : {}), ...(l.shot ? { shot: l.shot } : {}) })) : chat ? chatLines(o, chars) : (Array.isArray(o.lines) ? o.lines : []).map((l) => ({ who: duo && isB(l?.who) ? 1 : 0, text: clean(String(l?.text || '').replace(/[\u{1F000}-\u{1FFFF}☀-➿*#"[\]{}()]/gu, '').replace(/https?:\/\/\S+/g, ''), 200) })).filter((l) => l.text).slice(0, 40);
      if (!lines.length) throw new Error('AI เขียนบทไม่สำเร็จ ลองใหม่');
      if (duo && new Set(lines.map((l) => l.who)).size < 2) lines = lines.map((l, i) => ({ ...l, who: i % 2 })); // AI ระบุคนพูดไม่ได้ → สลับกันพูด
      // เสียงทีละประโยค (ElevenLabs เสียงประจำตัว) → ได้เวลาแต่ละประโยค ใช้ทำซับ
      for (const [i, l] of lines.entries()) {
        const r = await ttsOne(chars[l.who].voice, l.text, { settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, speed: 1.05 } });
        if (!r?.res?.ok) throw new Error(`ทำเสียง ${chars[l.who].name} ไม่สำเร็จ (${r?.res?.status || '-'}) ${clean(r?.msg, 120)}`);
        const mp3 = path.join(d, `l${i}.mp3`); fs.writeFileSync(mp3, Buffer.from(await r.res.arrayBuffer()));
        const wav = path.join(d, `l${i}.wav`); await ff(['-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-ac', '1', '-ar', '44100', wav]);
        l.f = `l${i}.wav`; l.d = Math.round((await secsOf(wav)) * 1000) / 1000;
      }
      // 🎞️ ช็อตเล่าเรื่อง: ประโยคไหนไม่ต้องเห็นคนพูด (เสียงพากย์ทับภาพเหตุการณ์/สินค้าทำงาน)
      if ((it.cuts && it.cuts !== 'off') || lines.some((l) => l.shot)) await planCuts(it, lines, chars, prop);
      // ช่วงคลิปพูด: ประโยคติดกันของคนเดียวกัน รวมไม่เกิน 13 วิ · ช็อตเล่าเรื่อง = 1 ประโยคต่อช่วง
      const segs = [];
      for (const [i, l] of lines.entries()) { const s = segs[segs.length - 1]; const add = l.d + GAP; if (l.cut) segs.push({ who: l.who, lines: [i], d: l.d, cut: l.cut }); else if (s && !s.cut && s.who === l.who && s.d + add <= SEG_MAX) { s.lines.push(i); s.d += add; } else segs.push({ who: l.who, lines: [i], d: l.d }); }
      for (const [k, s] of segs.entries()) {
        const list = path.join(d, `s${k}.txt`); const sil = path.join(d, 'gap.wav'); const tail = path.join(d, 'tail.wav');
        if (!fs.existsSync(sil)) { await ff(['-f', 'lavfi', '-i', `anullsrc=r=44100:cl=mono`, '-t', String(GAP), sil]); await ff(['-f', 'lavfi', '-i', `anullsrc=r=44100:cl=mono`, '-t', String(TAIL), tail]); }
        fs.writeFileSync(list, [...s.lines.flatMap((i, n) => [`file '${path.join(d, lines[i].f)}'`, ...(n < s.lines.length - 1 ? [`file '${sil}'`] : [])]), `file '${tail}'`].join('\n'));
        s.f = `s${k}.wav`; await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'pcm_s16le', path.join(d, s.f)]);
        s.d = Math.round((await secsOf(path.join(d, s.f))) * 1000) / 1000;
      }
      it.lines = lines; it.segs = segs; it.dur = Math.round(segs.reduce((a, s) => a + s.d, 0) * 100) / 100;
      it.scene = clean(o.scene, 300); it.hold = clean(o.hold, 300); it.caption = clean(o.caption, 600); it.tags = (Array.isArray(o.hashtags) ? o.hashtags : []).map((x) => clean(x, 40)).filter((x) => /^#\S/.test(x)).slice(0, 7);
    } else {
      const w = comfy.role(ROLE[it.mode]); if (!w) throw new Error('workflow ถูกนำออกจากหน้า ComfyUI');
      const cut = path.join(d, 'cut.mp4');
      await ff(['-ss', String(it.src.start), '-i', path.join(TSRC, `${it.src.id}.mp4`), '-t', String(it.src.dur), '-r', String(fpsOf(w.api)), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', ...(it.src.audio ? AENC : ['-an']), cut]);
      const o = await geminiJson(`เขียนแคปชั่นโพสต์ TikTok ภาษาไทยสำหรับคลิปที่ ${chars.map((c) => c.name).join(' กับ ')} ${it.mode === 'dance' ? 'เต้นตามเทรนด์พร้อมถือสินค้า' : 'รีวิว/ใช้สินค้า'}\n${facts}\nกฎ: ${rules}\nตอบ JSON: {"caption":"1–3 บรรทัด ปิดท้ายด้วย {LINK}","hashtags":["5-7 แท็ก ขึ้นต้นด้วย #"],"scene":"ถ้าไม่มีฉาก: ฉากที่เข้ากับสินค้า ภาษาอังกฤษ 1 ประโยค","hold":"ท่าถือสินค้า ภาษาอังกฤษ 1 ประโยค"}`).catch(() => ({}));
      it.scene = clean(o.scene, 300); it.hold = clean(o.hold, 300); it.caption = clean(o.caption, 600) || `${prop.title} ${prop.price ? baht(prop.price) : ''}\n{LINK}`; it.tags = (Array.isArray(o.hashtags) ? o.hashtags : []).map((x) => clean(x, 40)).filter((x) => /^#\S/.test(x)).slice(0, 7);
    }
    saveItem(it);
    await sendKeys(it, chars, prop);
  }

  // ภาพหลัก: ตัวละคร (image1) ถือสินค้า (image2) ในฉาก (image3) · 2 ตัว = คนละภาพ (ตัดสลับคนพูด)
  async function sendKeys(it, chars, prop) {
    const loc = it.loc ? drama?.locFor?.(it.uid, it.loc, '') : null;
    const day = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const lookEn = await dirEn(it.look); if (it.look?.th && lookEn && !it.look.en) it.look.en = lookEn; // 🎬 กำกับภาพหลัก
    it.keys = []; it.ckeys = []; it.status = 'keys';
    const talkKeys = !isTalk(it.mode) || !(it.segs || []).length || it.segs.some((x) => !x.cut); // พากย์ล้วน = ไม่ต้องมีภาพตัวละครพูด
    for (const [k, c] of chars.entries()) {
      if (!talkKeys) break;
      const pImg = prop ? { path: prop.img.file, as: prop.img.name, sub: prop.img.sub } : null;
      const lImg = loc ? { path: loc.file, as: loc.name, sub: loc.sub } : null;
      const uploads = [{ path: c.file, as: c.fname || path.basename(c.file), sub: c.sub }, ...(pImg ? [pImg] : []), ...(lImg ? [lImg] : [])];
      const names = uploads.map((u) => `${u.sub}/${u.as}`);
      const talk = isTalk(it.mode); const locN = pImg ? 'image3' : 'image2';
      const chatPose = { intro: 'standing with a relaxed confident pose, body slightly turned, one hand gesturing naturally, looking straight into the camera with a charismatic smile', interview: 'seated or standing like an actor at a press interview, relaxed, looking just beside the camera as if answering an interviewer, warm natural expression', product: 'casually holding the product in one hand at chest level like in a natural everyday conversation, looking into the camera', free: 'natural relaxed pose, looking into the camera' }[it.kind] || '';
      const chatBg = { interview: 'a stylish press-interview set with soft studio lights, a blurred backdrop and bokeh', intro: 'a cinematic backdrop that suits the character, soft rim light' }[it.kind] || 'a setting that suits the character';
      const cu = Object.fromEntries(Object.entries(it.cust?.[c.slug] || {}).map(([k, v]) => [k, v?.en || ''])); // 🎨 ปรับแต่งตัวละคร
      const an = c.animal; const sp = c.species || 'animal'; const wear = !!pImg && !an && isWear(prop);
      const text = an ? [
        `The ${sp} from image1 (${c.name}): exact same species, breed, fur/skin colors, markings, face and body proportions from image1${c.outfit ? `, wearing ${c.outfit}` : ''}. Keep it a real ${sp}, not a human, no human clothes unless shown in image1.`,
        cu.mood ? `Expression: ${cu.mood}.` : '',
        pImg ? `The product from image2 placed right next to the ${sp}, keep its exact shape, colors, labels and real-life size.` : '',
        lookEn ? `${lookEn} Mouth closed.` : `The ${sp} sits or stands facing the camera, head up, alert expressive eyes, mouth closed, charming and funny like a pet influencer.`,
        lImg ? `Inside the location from ${locN}: keep its decor, materials and lighting.` : `Background: ${it.scene || (it.mode === 'chat' ? chatBg : 'a cozy bright home setting')}.`,
        `Close-medium shot, the ${sp}'s face large and clearly visible. Exactly 1 animal, no people. Photorealistic, natural light, vertical 9:16, no text, no logos, no watermark.`,
      ].filter(Boolean).join('\n') : [
        wear ? `The person from image1 (${c.name}): exact same face, hairstyle and body from image1, now WEARING the garment from image2 instead of their own top/outfit (same color, fabric, cut, length and details as in image2)${cu.wear ? `, together with ${cu.wear}` : ''}.`
          : cu.wear ? `The person from image1 (${c.name}): exact same face, hairstyle and body from image1, now wearing ${cu.wear}.` : `The person from image1 (${c.name}): exact same face, hairstyle, body and outfit from image1${c.outfit ? ` (${c.outfit})` : ''}.`,
        wear ? `image2 is ONLY a reference for the garment itself: do NOT copy the model, face, hair, skin or body of any person shown in image2. The only person in the picture is ${c.name} from image1.` : '',
        cu.mood ? `Facial expression: ${cu.mood}.` : '',
        cu.pose ? `Pose: ${cu.pose}.` : '',
        pImg && !wear ? `The product from image2: keep its exact shape, colors, materials, labels and real-life size.` : '',
        lookEn ? `${lookEn}${talk ? ' Mouth closed.' : ' Full body visible from head to feet, arms free.'}` : it.mode === 'chat' ? `${chatPose}, mouth closed.` : talk ? `${wear ? 'Showing off the outfit they are wearing, one hand lightly touching the garment, body slightly turned' : it.hold || 'Holding the product up near the chest with one hand, presenting it to the camera'}, looking straight into the camera with a friendly confident smile, mouth closed, like a TikTok product review.`
          : `${it.hold || 'Holding the product naturally in one hand'}, standing, full body visible from head to feet, arms relaxed and free, facing the camera.`,
        lImg ? `Inside the location from ${locN}: keep its decor, materials and lighting.` : `Background: ${it.scene || (it.mode === 'chat' ? chatBg : 'a clean bright modern setting that suits the product')}.`,
        `${talk ? (wear ? 'Medium-full shot from the knees up, the whole garment clearly visible on the body.' : `Medium shot from the waist up${pImg ? ', the product clearly visible in frame' : ''}.`) : 'Full body shot, plenty of space around the person.'} Exactly 1 person, no other people. Photorealistic, natural light, vertical 9:16, no text, no logos, no watermark.`,
      ].filter(Boolean).join('\n');
      const api = qwenGraph({ prompt: text, refs: names, ratio: '9:16', batch: 1, seed: Math.floor(Math.random() * 2 ** 48), prefix: `mcrich/img/${day}/promo` });
      const j = await comfy.submitOrWait({ w: { id: 'imagine', name: '🎨 สร้างภาพ (Qwen Image 2.1)', api, inputs: [] }, uploads,
        ref: { kind: 'promo', id: it.id, step: 'key', k, prompt: text.slice(0, 4000) }, label: `${it.mode === 'chat' ? '💬' : '🛍️'} ภาพหลัก · ${c.name} · ${(prop?.title || KINDS[it.kind] || '').slice(0, 24)}`, uid: it.uid });
      it.keys.push({ job: j.id, char: c.name, status: j.status === 'waiting' ? 'waiting' : 'queued' });
    }
    // 🎞️ ภาพตั้งต้นของช็อตเล่าเรื่อง (ทีละช่วง): ตัวละครที่เห็น (ถ้ามี) + สินค้า + ฉาก
    for (const [i, sg] of (it.segs || []).entries()) {
      if (!sg.cut) continue; const cut = sg.cut; const c = cut.with >= 0 ? chars[cut.with] : null;
      const pImg = prop && cut.product ? { path: prop.img.file, as: prop.img.name, sub: prop.img.sub } : null;
      const lImg = loc ? { path: loc.file, as: loc.name, sub: loc.sub } : null;
      const ups = [...(c ? [{ path: c.file, as: c.fname || path.basename(c.file), sub: c.sub }] : []), ...(pImg ? [pImg] : []), ...(lImg ? [lImg] : [])];
      const n = (u) => `image${ups.indexOf(u) + 1}`; const wear = pImg && isWear(prop);
      const text = [
        `${cut.en}`,
        c ? (c.animal ? `The ${c.species || 'animal'} is the one from ${n(ups[0])} (${c.name}): same species, fur and markings.` : `The person is ${c.name} from ${n(ups[0])}: exact same face, hairstyle${wear ? '' : ' and outfit'}.`) : 'No faces visible; at most hands or arms of a person.',
        pImg ? (wear ? `The garment from ${n(pImg)} (only the garment, do not copy any model from ${n(pImg)}).` : `The product is the one from ${n(pImg)}: keep its exact shape, colors, materials, labels and real-life size.`) : '',
        lImg ? `Setting: the location from ${n(lImg)}, same decor and lighting.` : it.scene ? `Setting: ${it.scene}.` : '',
        'Cinematic dramatic composition, the first frame of a dynamic shot. Photorealistic, natural light, vertical 9:16, no text, no logos, no watermark.',
      ].filter(Boolean).join('\n');
      const api = qwenGraph({ prompt: text, refs: ups.map((u) => `${u.sub}/${u.as}`), ratio: '9:16', batch: 1, seed: Math.floor(Math.random() * 2 ** 48), prefix: `mcrich/img/${day}/promo` });
      const j = await comfy.submitOrWait({ w: { id: 'imagine', name: '🎨 สร้างภาพ (Qwen Image 2.1)', api, inputs: [] }, uploads: ups,
        ref: { kind: 'promo', id: it.id, step: 'ckey', s: i, prompt: text.slice(0, 4000) }, label: `🎞️ ภาพช็อต ${i + 1} · ${(cut.th || cut.en).slice(0, 30)}`, uid: it.uid });
      it.ckeys[i] = { job: j.id, char: '🎞️', status: j.status === 'waiting' ? 'waiting' : 'queued' };
    }
    saveItem(it);
  }
  const keysReady = (it) => (it.keys || []).every((x) => x.status === 'done' && x.file) && (it.ckeys || []).every((x) => !x || (x.status === 'done' && x.file));

  // ขั้น 3: ภาพหลักครบ → คลิป (พูดทีละช่วง / เต้น / แทนคน)
  // only = Set ของลำดับช่วงที่จะส่งใหม่ (🔁 ทำเฉพาะช่วงที่พัง) · ไม่ระบุ = ส่งทุกช่วง
  async function sendParts(it, only = null) {
    const w = comfy.role(ROLE[it.mode]); if (!w) throw new Error(`ยังไม่ได้ตั้ง workflow "${isTalk(it.mode) ? 'คลิปพูด' : MODES[it.mode]}"`);
    const iIn = w.inputs.find((x) => x.kind === 'image'); const aIn = w.inputs.find((x) => x.kind === 'audio'); const vIn = w.inputs.find((x) => x.kind === 'video' || x.kind === 'file');
    const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
    if (!iIn) throw new Error('workflow ไม่มีช่อง Load Image');
    const d = dirOf(it); if (!only) it.parts = []; it.status = 'clips';
    const key = (k) => ({ path: it.keys[k].file, name: `key${path.extname(it.keys[k].file)}`, as: `promo_${it.id}_k${k}${path.extname(it.keys[k].file)}`, sub: 'mcrich/promo' });
    if (isTalk(it.mode)) {
      if (!aIn) throw new Error('workflow คลิปพูดไม่มีช่อง Load Audio');
      const moveEn = await dirEn(it.move); if (it.move?.th && moveEn && !it.move.en) it.move.en = moveEn; // 🎬 กำกับท่าทางตอนพูด
      const chatP = it.mode === 'chat' && `Slight natural handheld camera, medium shot. ${it.kind === 'interview' ? 'The person answers an interviewer standing just beside the camera, like an actor at a press interview' : 'The person talks to the camera like a real person, full of personality'}. ${moveEn || 'Natural hand gestures that follow the words, head nods and tilts, shoulders move, leans in on key words, changes expression with emotion'}.${it.prop ? ' The product stays in the hand and keeps its shape.' : ''} Natural breathing and blinking, expressive face. Photorealistic, realistic lighting.`;
      const prompt = chatP || (moveEn ? `Static camera, medium shot. The person talks directly to the camera like a lively TikTok product reviewer. ${moveEn} The product stays in the hand and keeps its shape, natural breathing and blinking, expressive face. Photorealistic, realistic lighting.`
        : 'Static camera, medium shot. The person talks directly to the camera like a friendly TikTok product reviewer, holding the product and showing it: small natural hand and arm gestures, the product stays in the hand and keeps its shape, head nods and tilts with the words, natural breathing and blinking, expressive face. Photorealistic, realistic lighting.');
      const wearP = (t) => ((it.prop?.wear || isWear(it.prop)) ? t.replace(/holding the product and showing it: /, '').replace(/The product stays in the hand and keeps its shape[.,]?/g, 'The outfit stays the same on the body, fabric moves naturally.') : t); // 👕 ใส่เสื้อ ไม่ได้ถือ
      const mw = it.segs.some((x) => x.cut) ? comfy.role('motion') : null; if (it.segs.some((x) => x.cut) && !mw) throw new Error('ยังไม่ได้ตั้ง workflow "ภาพเคลื่อนไหว (Wan)" ในหน้า ComfyUI (ใช้กับช็อตเล่าเรื่อง)');
      const mImg = mw?.inputs.find((x) => x.kind === 'image'); const mTxt = mw?.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
      for (const [i, s] of it.segs.entries()) {
        if (only && !only.has(i)) continue;
        if (s.cut) { // 🎞️ ช็อตเล่าเรื่อง: ภาพตั้งต้น → Wan ขยับตามคำอธิบาย (ไม่ทำปาก) · เสียงพากย์ใส่ตอนประกอบ
          const ck = it.ckeys?.[i]; if (!ck?.file) throw new Error(`ภาพช็อตเล่าเรื่อง ${i + 1} ยังไม่พร้อม`);
          const mp = `${s.cut.en} Smooth dynamic cinematic motion with realistic physics, the camera follows the action.${s.cut.with >= 0 ? ' The person keeps the same face and outfit.' : ''}${s.cut.product ? ' The product keeps its exact shape, colors and labels.' : ''} Nobody speaks, mouths closed. No text, no subtitles.`;
          const j = await comfy.submitOrWait({ w: mw, values: mTxt ? { [mTxt.key]: mp } : {}, motionSecs: Math.min(7, Math.max(2, s.d)), files: { [mImg.key]: { path: ck.file, name: `cut${path.extname(ck.file)}`, as: `promo_${it.id}_c${i}${path.extname(ck.file)}`, sub: 'mcrich/promo' } },
            ref: { kind: 'promo', id: it.id, step: 'part', part: i }, label: `🎞️ ช็อตเล่าเรื่อง ${i + 1}/${it.segs.length} · ${(s.cut.th || s.cut.en).slice(0, 24)}`, uid: it.uid, prefix: `mcrich/promo/${it.id}_${i}` });
          it.parts[i] = { job: j.id, char: '🎞️', status: j.status === 'waiting' ? 'waiting' : 'queued' };
          continue;
        }
        const md = it.cust?.[it.chars[s.who]?.slug]?.mood?.en; let pr = wearP(md ? `${prompt} Facial expression: ${md}.` : prompt); // 🎨 อารมณ์ที่ตั้งไว้
        const ac = charOf(it.uid, it.chars[s.who]?.slug, it.mode); // 🐾 สัตว์พูดภาษาคน: ปากงับตามจังหวะเสียง (ไม่ต้องเนียน)
        if (ac?.animal) pr = `Static camera, close-medium shot. The ${ac.species || 'animal'} talks to the camera like a funny talking-animal video: its mouth and jaw open and close clearly in rhythm with the speech, head bobs and tilts, ears and eyes react, expressive face. It stays a real ${ac.species || 'animal'} with the same fur and markings, no human features. Photorealistic.`;
        const j = await comfy.submitOrWait({ w, values: txt ? { [txt.key]: pr } : {}, talkSecs: s.d, files: { [iIn.key]: key(s.who), [aIn.key]: { path: path.join(d, s.f), name: 'line.wav', as: `promo_${it.id}_s${i}.wav`, sub: 'mcrich/promo' } },
          ref: { kind: 'promo', id: it.id, step: 'part', part: i }, label: `${it.mode === 'chat' ? '💬' : '🛍️'} ${it.chars[s.who].name} พูด ${i + 1}/${it.segs.length} · ${(it.prop?.title || KINDS[it.kind] || '').slice(0, 20)}`, uid: it.uid, prefix: `mcrich/promo/${it.id}_${i}` });
        it.parts[i] = { job: j.id, char: it.chars[s.who].name, status: j.status === 'waiting' ? 'waiting' : 'queued' };
      }
    } else {
      if (!vIn) throw new Error('workflow ไม่มีช่อง Load Video');
      const prompt = it.mode === 'dance' ? `The person from the reference image dances with the same moves as the video while holding the product, same outfit, same background. ${it.scene || ''}`.trim() : 'The person from the reference image replaces the person in the video, holding the product, same outfit, natural movement.';
      for (const [k] of it.keys.entries()) {
        if (only && !only.has(k)) continue;
        const ww = { ...w, api: fitLen(JSON.parse(JSON.stringify(w.api)), it.src.dur) };
        const j = await comfy.submitOrWait({ w: ww, values: txt ? { [txt.key]: prompt } : {}, files: { [iIn.key]: key(k), [vIn.key]: { path: path.join(d, 'cut.mp4'), name: 'drive.mp4', as: `promo_${it.id}.mp4`, sub: 'mcrich/promo' } },
          ref: { kind: 'promo', id: it.id, step: 'part', part: k }, label: `🛍️ ${it.chars[k].name} ${MODES[it.mode]} · ${it.prop.title.slice(0, 20)}`, uid: it.uid, prefix: `mcrich/promo/${it.id}_${k}` });
        it.parts[k] = { job: j.id, char: it.chars[k].name, side: it.keys.length > 1 ? (k ? 'right' : 'left') : '', status: j.status === 'waiting' ? 'waiting' : 'queued' };
      }
    }
    saveItem(it);
  }

  // 🔁 ทำเฉพาะช่วงที่พัง: ช่วงที่เสร็จบน pod แล้วเก็บผลเลย · ช่วงที่ยังรันอยู่รอ · ช่วงที่พัง/หายส่งใหม่ช่วงเดียว (ไม่ทำภาพหลัก/บทใหม่)
  app.post('/api/promo/:id/retry', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบงาน' });
    if (it.status !== 'error') return res.status(409).json({ error: 'งานนี้ไม่ได้ติดข้อผิดพลาด' });
    if (!((it.keys || []).length || (it.ckeys || []).some(Boolean)) || !keysReady(it) || !(it.parts || []).length) return res.status(409).json({ error: 'ภาพหลักยังไม่ครบ · ใช้ 🔄 ทำภาพ+คลิปใหม่' });
    const redo = new Set();
    for (const [i, p] of it.parts.entries()) {
      const j = p?.job && comfy.jobGet(p.job); const o = j?.status === 'done' && (j.outputs || []).find((x) => x.kind === 'video');
      if (o) { p.status = 'done'; p.file = comfy.outFile(j, o.f); } else if (j && ['waiting', 'queued', 'running'].includes(j.status)) p.status = j.status; else redo.add(i);
    }
    it.err = ''; it.status = 'clips'; saveItem(it);
    try {
      if (redo.size) await sendParts(it, redo); else if (it.parts.every((x) => x.status === 'done' && x.file)) { saveItem(it); await finish(it.id); return res.json({ item: view(readJ(itemF(it.id))), redo: 0 }); }
      saveItem(it); res.json({ item: view(it), redo: redo.size });
    } catch (e) { fail(it, e.message); res.status(502).json({ error: clean(e.message, 200) }); }
  }));

  comfy.onDone(async (j) => {
    if (j.ref?.kind !== 'promo') return;
    const f = itemF(j.ref.id); const it = f && readJ(f); if (!it || it.status === 'done') return;
    const step = j.ref.step; const isKey = step === 'key' || step === 'ckey'; const list = step === 'key' ? it.keys : step === 'ckey' ? it.ckeys : it.parts; const p = list?.[step === 'key' ? j.ref.k : step === 'ckey' ? j.ref.s : j.ref.part]; if (!p || p.job !== j.id) return;
    if (it.status === 'error') {
      // งานพังไปแล้ว แต่ช่วงที่ค้างบน pod ส่งผลกลับมาทีหลัง → เก็บผลไว้ · ครบทุกช่วงเมื่อไรประกอบคลิปต่อเอง (ไม่ต้องกดทำใหม่/ไม่เปลือง pod)
      const o = j.status === 'done' && (j.outputs || []).find((x) => x.kind === (isKey ? 'image' : 'video'));
      if (!o) return;
      p.status = 'done'; p.file = comfy.outFile(j, o.f); saveItem(it);
      if (step === 'part' && it.parts.every((x) => x.status === 'done' && x.file)) { it.err = ''; it.status = 'clips'; saveItem(it); try { await finish(it.id); } catch (e) { fail(readJ(f) || it, e.message); } }
      return;
    }
    p.status = j.status;
    if (j.status === 'error') return fail(it, `${p.char}: ${clean(j.error, 200) || 'งานบน pod ไม่สำเร็จ'}`);
    const o = (j.outputs || []).find((x) => x.kind === (isKey ? 'image' : 'video'));
    if (j.status === 'done' && !o) return fail(it, `pod ไม่ได้ส่ง${isKey ? 'ภาพ' : 'วิดีโอ'}กลับมา`);
    if (o) p.file = comfy.outFile(j, o.f);
    saveItem(it);
    try {
      if (isKey && keysReady(it)) await sendParts(it);
      if (step === 'part' && it.parts.every((x) => x.status === 'done' && x.file)) await finish(it.id);
    } catch (e) { fail(readJ(f) || it, e.message); log('promo step', it.id, e.message); }
  });

  // ขั้น 4: ประกอบ
  async function finish(id) {
    const it = readJ(itemF(id)); if (!it || it.status === 'done') return;
    it.status = 'making'; saveItem(it);
    const d = dirOf(it); const vid = path.join(d, 'video.mp4'); const ass = path.join(d, 'over.ass');
    if (isTalk(it.mode)) {
      const segs = []; const cues = []; const qs = []; let t = 0;
      for (const [i, s] of it.segs.entries()) {
        const out = path.join(d, `p${i}.mp4`); let slow = '';
        if (s.cut) { const vd = await secsOf(it.parts[i].file).catch(() => 0); if (vd > 0 && vd < s.d) slow = `setpts=${Math.min(1.6, s.d / vd).toFixed(3)}*PTS,`; } // ช็อตสั้นกว่าเสียง → สโลว์เล็กน้อย (ไม่เกิน 1.6 เท่า) ที่เหลือค้างเฟรมท้าย
        await ff(['-i', it.parts[i].file, '-vf', `${slow}${FIT(W, H)},${fill(s.d)}`, '-an', ...ENC, out]); segs.push(out);
        let lt = t; for (const li of s.lines) { const L = it.lines[li]; if (L.q) qs.push({ a: lt, t: L.q }); const pcs = splitText(L.text); const per = L.d / pcs.length; pcs.forEach((x, n) => cues.push({ a: lt + n * per, b: lt + (n + 1) * per, t: x })); lt += L.d + GAP; }
        t += s.d;
      }
      const vl = path.join(d, 'v.txt'); fs.writeFileSync(vl, segs.map((s) => `file '${s}'`).join('\n')); await ff(['-f', 'concat', '-safe', '0', '-i', vl, '-c', 'copy', vid]);
      const al = path.join(d, 'a.txt'); fs.writeFileSync(al, it.segs.map((s) => `file '${path.join(d, s.f)}'`).join('\n')); const voice = path.join(d, 'voice.wav'); await ff(['-f', 'concat', '-safe', '0', '-i', al, '-c:a', 'pcm_s16le', voice]);
      // 🎤 สัมภาษณ์: คำถามขึ้นจอด้านบน ตั้งแต่เริ่มตอบจนถึงคำถามถัดไป (ส่วนหนึ่งของรูปแบบคลิป · แสดงเสมอ)
      const qcs = qs.map((x, n) => ({ a: x.a, b: Math.max(x.a + 0.5, (qs[n + 1]?.a ?? t) - 0.05), t: x.t }));
      const tx = it.text || {}; const anyT = hasText(tx, true) || qcs.length > 0;
      if (anyT) fs.writeFileSync(ass, assOf({ dur: t, cues: tx.sub ? cues : [], tag: tx.tag, cta: tx.cta, qs: qcs }));
      await ff(['-i', vid, '-i', voice, ...(anyT ? ['-vf', `ass='${escF(ass)}'`] : []), '-map', '0:v', '-map', '1:a', ...ENC, ...AENC, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-shortest', path.join(d, 'final.mp4')]);
      it.dur = Math.round(t * 10) / 10; it.out = { final: true };
    } else {
      const dur = it.src.dur;
      if (it.parts.length > 1) await ff(['-i', it.parts[0].file, '-i', it.parts[1].file, '-filter_complex', `[0:v]${FIT(W / 2, H)},${fill(dur)}[a];[1:v]${FIT(W / 2, H)},${fill(dur)}[b];[a][b]hstack=inputs=2[v]`, '-map', '[v]', '-an', ...ENC, vid]);
      else await ff(['-i', it.parts[0].file, '-vf', `${FIT(W, H)},${fill(dur)}`, '-an', ...ENC, vid]);
      const tx = it.text || {}; if (hasText(tx, false)) fs.writeFileSync(ass, assOf({ dur, tag: tx.tag, cta: tx.cta }));
      await ff(['-i', vid, ...(hasText(tx, false) ? ['-vf', `ass='${escF(ass)}'`] : []), '-an', ...ENC, path.join(d, 'silent.mp4')]);
      const cut = path.join(d, 'cut.mp4');
      if (it.src.audio) await ff(['-i', path.join(d, 'silent.mp4'), '-i', cut, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...AENC, '-shortest', '-movflags', '+faststart', path.join(d, 'audio.mp4')]);
      it.out = { silent: true, audio: !!it.src.audio };
    }
    const main = path.join(d, it.out.final ? 'final.mp4' : 'silent.mp4');
    await ff(['-ss', String(Math.min(1.5, (it.dur || 2) / 2)), '-i', main, '-frames:v', '1', '-vf', 'scale=360:-2', path.join(d, 'thumb.jpg')]).catch(() => {});
    const lk = it.prop?.link || ''; it.caption = String(it.caption || '').includes('{LINK}') ? it.caption.replace(/\{LINK\}/g, lk ? `🛒 ${lk}` : '') : `${it.caption}${lk ? `\n🛒 ${lk}` : ''}`;
    it.caption = `${it.caption.trim()}\n(คลิปนี้สร้างด้วย AI)`; if (!it.tags.includes('#สร้างด้วยAI')) it.tags = [...it.tags, '#สร้างด้วยAI'].slice(0, 8);
    it.status = 'done'; it.done = Date.now(); saveItem(it);
    notify?.(it.uid, `${it.mode === 'chat' ? '💬' : '🛍️'} คลิปพร้อมโพสต์: ${it.title} (${Math.round(it.dur)} วิ)${link ? `\n${link}` : ''}`).catch(() => {});
  }

  // ---- ดู/จัดการ ----
  const view = (it) => ({ id: it.id, at: it.at, mode: it.mode, kind: it.kind || '', story: it.story || null, modeLabel: it.mode === 'chat' ? `💬 ${KINDS[it.kind] || MODES.chat}` : MODES[it.mode], title: it.title, tone: it.tone, chars: it.chars.map((c) => ({ slug: c.slug, name: c.name })), prop: it.prop, loc: it.loc, dur: it.dur, len: it.len,
    status: it.status, err: it.err || '', keys: (it.keys || []).map((k, i) => ({ char: k.char, status: k.status, img: k.file ? `api/promo/${it.id}/key/${i}` : '' })), parts: (it.parts || []).map((p) => ({ char: p.char, status: p.status })),
    lines: (it.lines || []).map((l) => ({ who: it.chars[l.who]?.name || '', text: l.text, ...(l.q ? { q: l.q } : {}), ...(l.cut ? { cut: l.cut.th || l.cut.en } : {}) })), cuts: it.cuts || 'off', ckeys: (it.ckeys || []).map((k, i) => (k ? { status: k.status, img: k.file ? `api/promo/${it.id}/ckey/${i}` : '' } : null)), look: it.look || null, move: it.move || null, text: it.text || null, out: it.out || null, hd: it.hd || null, caption: it.status === 'done' ? it.caption : '', tags: it.tags || [], planned: it.planned || null,
    thumb: it.status === 'done' ? `api/promo/${it.id}/file/thumb.jpg` : (it.keys?.[0]?.file ? `api/promo/${it.id}/key/0` : (() => { const i = (it.ckeys || []).findIndex((k) => k?.file); return i >= 0 ? `api/promo/${it.id}/ckey/${i}` : ''; })()) });
  app.get('/api/promo', auth, admin(async (req, res) => {
    const items = fs.readdirSync(ITEMS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(ITEMS, f))).filter((it) => it && it.uid === Number(req.uid)).sort((a, b) => b.at - a.at).slice(0, 60);
    res.json({ items: items.map(view) });
  }));
  app.get('/api/promo/:id/key/:k', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); const k = it?.keys?.[Number(req.params.k)];
    if (!k?.file || !fs.existsSync(k.file)) return res.status(404).json({ error: 'ยังไม่มีภาพ' }); res.sendFile(k.file);
  }));
  app.get('/api/promo/:id/ckey/:k', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); const k = it?.ckeys?.[Number(req.params.k)];
    if (!k?.file || !fs.existsSync(k.file)) return res.status(404).json({ error: 'ยังไม่มีภาพ' }); res.sendFile(k.file);
  }));
  app.get('/api/promo/:id/file/:name', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); const nm = String(req.params.name);
    if (!it || !/^(final|silent|audio)(_hd)?\.mp4$|^thumb\.jpg$/.test(nm)) return res.status(404).json({ error: 'ไม่พบไฟล์' });
    const f = path.join(dirOf(it), nm); if (!fs.existsSync(f)) return res.status(404).json({ error: 'ยังไม่มีไฟล์' });
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="promo-${it.id}-${nm === 'silent.mp4' ? 'no-music.mp4' : nm}"`);
    res.sendFile(f);
  }));
  app.delete('/api/promo/:id', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    for (const x of [...(it.keys || []), ...(it.ckeys || []).filter(Boolean), ...(it.parts || [])]) if (x?.job && x.status !== 'done') await comfy.cancelJob?.(x.job).catch(() => {});
    fs.rmSync(dirOf(it), { recursive: true, force: true }); fs.rmSync(itemF(it.id), { force: true }); res.json({ ok: true });
  }));
  // 🔄 ทำภาพหลัก + คลิปใหม่ (บท/เสียงเดิม) · ใช้ตอนภาพไม่สวยหรืองานล้ม
  // ✏️ แก้ข้อความบนคลิปแล้วประกอบใหม่ (ใช้คลิปเดิม ไม่ต้องเปิด pod)
  app.post('/api/promo/:id/retext', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (it.status !== 'done' || !(it.parts || []).every((p) => p.file && fs.existsSync(p.file))) return res.status(409).json({ error: 'ทำได้เฉพาะงานที่เสร็จแล้วและยังมีคลิปเดิมอยู่' });
    it.text = textIn(req.body?.text);
    if (it.caption?.includes('(คลิปนี้สร้างด้วย AI)')) it.caption = it.caption.replace(/\n?🛒 \S+/g, '\n{LINK}').replace(/\n\(คลิปนี้สร้างด้วย AI\)$/, '');
    it.status = 'making'; it.out = null; it.hd = null; saveItem(it); res.json({ item: view(it) });
    finish(it.id).catch((e) => { const x = readJ(itemF(it.id)); if (x) fail(x, e.message); });
  }));
  app.post('/api/promo/:id/redo', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (['writing', 'making'].includes(it.status)) return res.status(409).json({ error: 'กำลังทำอยู่ รอสักครู่' });
    it.err = ''; it.out = null; it.planned = null; it.hd = null;
    if (req.body?.text) it.text = textIn(req.body.text); if (req.body?.look) it.look = dirIn(req.body.look); if (req.body?.move && isTalk(it.mode)) it.move = dirIn(req.body.move); // 🎬 กำกับใหม่ก่อนทำซ้ำ
    if (isTalk(it.mode) && !it.segs?.length) { it.status = 'writing'; saveItem(it); res.json({ item: view(it) }); return build(it.id).catch((e) => { const x = readJ(itemF(it.id)); if (x) fail(x, e.message); }); }
    if (!isTalk(it.mode) && !fs.existsSync(path.join(dirOf(it), 'cut.mp4'))) { it.status = 'writing'; saveItem(it); res.json({ item: view(it) }); return build(it.id).catch((e) => { const x = readJ(itemF(it.id)); if (x) fail(x, e.message); }); }
    const chars = it.chars.map((c) => ({ ...charOf(it.uid, c.slug, it.mode), voice: c.voice })); const prop = it.prop ? await propOf(it.uid, it.prop.slug) : null;
    if (chars.some((c) => !c.file) || (!prop && needProp(it))) return res.status(400).json({ error: 'ไม่พบตัวละครหรือสินค้าในคลังแล้ว' });
    if (it.caption?.includes('(คลิปนี้สร้างด้วย AI)')) it.caption = it.caption.replace(/\n?🛒 \S+/g, '\n{LINK}').replace(/\n\(คลิปนี้สร้างด้วย AI\)$/, '');
    try { await sendKeys(it, chars, prop); res.json({ item: view(it) }); } catch (e) { fail(it, e.message); res.status(502).json({ error: e.message }); }
  }));
  // ใส่แผนโพสต์
  app.post('/api/promo/:id/plan', auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (it.status !== 'done') return res.status(400).json({ error: 'คลิปยังไม่เสร็จ' });
    const b = req.body || {}; const PL = ['tiktok', 'fb', 'ig', 'yts', 'shopee', 'thaimart', 'fbgroup', 'lemon8'];
    const plats = (Array.isArray(b.platforms) ? b.platforms : []).filter((p) => PL.includes(p)); if (!plats.length) return res.status(400).json({ error: 'เลือกแพลตฟอร์ม' });
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : null; const time = /^\d{1,2}:\d{2}$/.test(b.time || '') ? b.time.padStart(5, '0') : '19:00';
    const when = date ? new Date(`${date}T${time}:00+07:00`) : null;
    const series = clean(b.series, 80) || (it.mode === 'chat' ? 'ตัวละครคุยกัน' : 'ตัวละครขายของ'); const ep = clean(it.title, 40) || `promo ${it.id.slice(0, 4)}`;
    let n = 0; for (const p of plats) n += (await q(`INSERT INTO post_plan(user_id,series,ep,platform,plan_at,note) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id,series,ep,platform,channel) DO NOTHING`, [req.uid, series, ep, p, when, `${MODES[it.mode]} · ${(it.prop?.title || KINDS[it.kind] || '').slice(0, 40)}`])).rowCount;
    it.planned = { series, ep, at: Date.now(), n }; saveItem(it);
    res.json({ ok: true, n });
  }));
  setInterval(() => { const cut = Date.now() - 30 * 864e5; try { for (const f of fs.readdirSync(ITEMS)) { const it = readJ(path.join(ITEMS, f)); if (it && it.at < cut) { fs.rmSync(path.join(ROOT, it.id), { recursive: true, force: true }); fs.rmSync(path.join(ITEMS, f), { force: true }); } } } catch {} }, 6 * 3600e3).unref();
  return { finish };
}
