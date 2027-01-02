// 🎭 เล่ากระแส + แทรกสินค้า (เฉพาะแอดมิน): พี่เล่าเรื่องกระแสสังคม + เลือกสินค้า → AI เขียนบทพากย์ "พี่หลวง" 90–120 วิ
// เล่าเรื่อง ~70% ก่อน แล้วสินค้าโผล่มาเป็นทางออกของเรื่องแบบเนียน (~25–30%) · ตัวละครเป็นการ์ตูน 3D หัวโตตามบทบาท ไม่ใช่คนจริง
// ขั้นตอน: เขียนบท (ร่าง ยังไม่บันทึก) → จับคู่ตัวละคร/ฉากในคลัง หรือสร้างใหม่ → สร้างเป็นเรื่องในคลัง (kind='story') พร้อมช็อต/เสียง/ลูกเล่น → ไปทำภาพ-เสียง-คลิป-ต่อคลิปในหน้าเขียนเรื่องเดิม
import { readPage } from './linkread.mjs';
import { initClip } from './storyclip.mjs';
import crypto from 'node:crypto';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
const noTh = (s, n) => clean(String(s ?? '').replace(/[\u0E00-\u0E7F]+/g, ' ').replace(/\s{2,}/g, ' '), n);
const KEY_RE = /^[A-Z][A-Z0-9_]{0,15}$/;
export const TS_LENS = [90, 120];
export const TS_SFX = ['none', 'thud', 'boing', 'wind', 'coins', 'sad'];
export const LUANG_VOICE = () => process.env.MCRICH_LUANG_VOICE || 'W6njWQRgd4DjcACoXLgi';
export const TS_STYLE = '3D chibi cartoon render, big head small body, Pixar-like, soft daylight, vivid colors, clean background details, no text, no logos';
const sum = (a) => a.reduce((x, y) => x + y, 0);
// เวลาพูดโดยประมาณ (เสียงพี่หลวง ~11 ตัวอักษร/วิ ที่ความเร็ว 1.1×) ไม่นับแท็ก [..]
export const voSec = (vo) => [...String(vo || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, '')].length / 11;

// พรอมต์ให้ Gemini
export function tsPrompt({ story, news, product, len, narrator, chars }) {
  const P = product || {};
  return `You write fun Thai satire short videos for TikTok/Reels, narrated in first person by "พี่หลวง" (a friendly southern-Thai guy, the narrator AND a character in the story).
Goal: ${len} seconds total. About 70% = the funny story/social-trend satire the user tells. The last 25-30% = the product appears naturally as the solution/punchline of the story (soft sell, NOT a hard sell: no "ลดราคา/ด่วน/รีบซื้อ", just why it fits the situation, 2-3 real features, then ONE short CTA line at the very end. Product shots total must be 20-30% of the length, never more like "พิกัดในตะกร้าครับพี่น้อง").

USER STORY (Thai): ${clean(story, 4000)}
${news ? `NEWS CONTEXT (from a link the user gave): ${clean(news, 1500)}\n` : ''}PRODUCT: ${P.title ? clean(P.title, 200) : '(none — then make the whole video story only, no selling)'}${P.pitch ? `\nPRODUCT FACTS (only use these, never invent specs): ${clean(P.pitch, 800)}` : P.title ? '\nPRODUCT FACTS: none given — do NOT state any material, spec, number or feature; only say how it solves the story situation (e.g. warm, easy to wear) in general words.' : ''}${P.note ? `\nWHAT THE USER WANTS TO SAY ABOUT THE PRODUCT (Thai): ${clean(P.note, 800)}` : ''}

CHARACTERS IN THE USER'S LIBRARY (reuse when one fits; give its slug in "use"):
${(chars || []).slice(0, 60).map((c) => `- ${c.slug}: ${clean(c.name, 40)} ${clean(c.desc, 160)}`).join('\n') || '- (empty)'}
The narrator พี่หลวง is key "LUANG"${narrator ? ` = library slug "${narrator}"` : ''}.

KEEP THE USER'S SCRIPT (most important): this is the user's own satire. Use the user's own wording, jokes, punchlines, place puns, group names (e.g. "สว."), clothing colors and order of events as written — copy their sentences into "vo" as closely as possible, only splitting them into shots, smoothing grammar for speech and adding minimal bridging lines to reach the length. Do not replace their jokes with your own, do not soften punchlines, do not rename places or groups.

THE ONLY EXCEPTION (defamation): change a story element ONLY if it points at one specific real, identifiable person or family (a real name, or a detail that pins one real person/family such as "the owner of X sent his son abroad to escape") AND implies wrongdoing/a private matter about them. Replace just that element with a harmless gag that keeps the rhythm (e.g. a neighbor running with a water bucket) — renaming it is not enough. Satire of a group/institution as a whole (สว., ศาล, ท่านผู้ทรงเกียรติ) is fine. Characters are cartoon caricatures by role, never a real person's face or name. List every change you made in "notes" (Thai); if you changed nothing, return "notes": [].

FORMAT:
- 10-18 shots, vertical 9:16. Each shot sec 3-9. Sum of sec ≈ ${len}.
- "vo" = พี่หลวง's Thai narration for the shot: natural spoken Thai, fun, short sentences, light southern flavor OK, may include ElevenLabs v3 tags like [laughs] [excited] [whispers] [sighs] [sarcastic]. Real speaking pace is only ~10 Thai characters per second (count every character), so keep each vo SHORT: max about sec × 10 characters. The narration must fit the total length; cut words rather than overflow.
- "words" = the vo split into 2-5 short on-screen caption chunks (Thai, no tags), in order. "key" = which of those chunks to highlight yellow (the punchline words).
- "label" = optional short Thai sign shown at top (≤14 chars, e.g. "8 องศา", "เอกสารแสนแผ่น"), or "".
- "sfx" = one of ${TS_SFX.join(', ')}.
- "img" = ENGLISH still-image prompt for the shot. Write characters/locations ONLY as placeholders in braces: {LUANG}, {LOC}, {PRODUCT} and the cast keys you define (e.g. {OLDMEN}). Describe action, expression, camera framing, lighting. No Thai in img/mo. No text in the image.
- "mo" = ENGLISH image-to-video motion prompt (body movement, gesture, facial expression, camera move). No new people.
- "part" = "story" or "product".
- cast: every character group in the story except LUANG. key = UPPERCASE placeholder; name_th = the name the user uses (e.g. "สว."); age = e.g. "60-75"; group = true if it is a crowd of similar people (count = how many); look_en = full English look in the SAME 3D chibi big-head cartoon style as the narrator (age, body, hair, clothes and colors as the user describes, expression), generic invented faces; use = library slug or "".
- loc = the main location: name_th, look_en (English, same 3D cartoon style), slug_en (a-z0-9-).

Return ONLY JSON:
{"title":"Thai title","logline":"Thai one line","notes":["Thai"],"cast":[{"key":"","name_th":"","age":"","group":false,"count":1,"look_en":"","use":""}],"loc":{"name_th":"","look_en":"","slug_en":""},"shots":[{"part":"story","summary_th":"","img":"","mo":"","sec":0,"vo":"","words":[""],"key":[""],"label":"","sfx":"none"}],"caption":"Thai post caption (1-2 lines)","tags":["#..."]}`;
}

const slugOf = (s, d = 'x') => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || d;

// ทำให้ผลจาก AI เรียบร้อย ปลอดภัยต่อการใช้งาน
export function tsNormalize(o, { len = 90, narrator = '' } = {}) {
  const cast = []; const seen = new Set(['LUANG', 'LOC', 'PRODUCT']);
  for (const c of Array.isArray(o?.cast) ? o.cast : []) {
    let k = String(c?.key || '').toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 16); if (!KEY_RE.test(k) || seen.has(k)) continue; seen.add(k);
    cast.push({ key: k, name: clean(c.name_th || c.name, 40) || k, age: clean(c.age, 20), group: !!c.group, count: Math.max(1, Math.min(30, Number(c.count) || 1)), look: noTh(c.look_en || c.look, 600), use: /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(c.use || '')) ? String(c.use) : '', slug: slugOf(c.slug_en || c.look_en?.split(/[ ,]/).slice(0, 3).join('-') || k, k.toLowerCase()) });
    if (cast.length >= 5) break;
  }
  const L = o?.loc || {};
  const loc = { name: clean(L.name_th || L.name, 40) || 'ฉากหลัก', look: noTh(L.look_en || L.look, 600), slug: slugOf(L.slug_en, 'story-loc'), use: '' };
  let shots = (Array.isArray(o?.shots) ? o.shots : []).slice(0, 20).map((s) => {
    const vo = clean(s?.vo, 600); const words = (Array.isArray(s?.words) ? s.words : []).map((w) => clean(String(w).replace(/\[[^\]]*\]/g, ''), 30)).filter(Boolean).slice(0, 6);
    return { part: s?.part === 'product' ? 'product' : 'story', note: clean(s?.summary_th || s?.summary, 200), img: noTh(s?.img, 4000), mo: noTh(s?.mo, 1500), sec: Math.max(2, Math.min(12, Math.round((Number(s?.sec) || 5) * 10) / 10)), vo, words, wordsFor: vo, key: (Array.isArray(s?.key) ? s.key : []).map((w) => clean(w, 30)).filter((w) => words.includes(w)), label: clean(s?.label, 16), sfx: TS_SFX.includes(s?.sfx) ? s.sfx : 'none' };
  }).filter((s) => s.img || s.vo);
  const tot = sum(shots.map((s) => s.sec));
  if (tot > 0 && Math.abs(tot - len) > len * 0.05) { const f = len / tot; shots = shots.map((s) => ({ ...s, sec: Math.max(2, Math.min(12, Math.round(s.sec * f * 10) / 10)) })); }
  const tags = (Array.isArray(o?.tags) ? o.tags : []).map((t) => clean(t, 40).replace(/^#?/, '#').replace(/\s+/g, '')).filter((t) => t.length > 1).slice(0, 8);
  const estSec = Math.round(shots.reduce((a, x) => a + voSec(x.vo), 0));
  return { estSec, title: clean(o?.title, 100) || 'เล่ากระแส', logline: clean(o?.logline, 300), notes: (Array.isArray(o?.notes) ? o.notes : []).map((n) => clean(n, 300)).filter(Boolean).slice(0, 6), narrator, cast, loc, shots, caption: clean(o?.caption, 600), tags, len };
}

// แปลงตัวแทน {KEY} → ภาพอ้างอิง imageN หรือคำบรรยายหน้าตา
export function resolveImg(text, map) {
  return String(text || '').replace(/\{([A-Z][A-Z0-9_]{0,15})\}/g, (m, k) => map[k] || '').replace(/\s{2,}/g, ' ').trim();
}
// ภาพอ้างอิง (สูงสุด 4): พี่หลวง → สินค้า → ฉาก → ตัวละครอื่น
export function planRefs(D, { narratorPose, productId, locId, castPose }) {
  const refs = []; const map = {};
  const add = (r, key, phrase) => { if (refs.length >= 4) return false; refs.push(r); map[key] = phrase(refs.length); return true; };
  if (D.narrator && narratorPose) add({ t: 'pose', slug: D.narrator, id: narratorPose, name: 'พี่หลวง' }, 'LUANG', (n) => `the cartoon man from image${n} (same face, hair, red headband, outfit)`);
  else map.LUANG = 'a friendly chubby 3D chibi Thai man with spiky black hair, red headband, mustache, black t-shirt, grey shorts';
  if (D.product?.slug && productId) add({ t: 'prop', slug: D.product.slug, id: productId, name: clean(D.product.title, 40) }, 'PRODUCT', (n) => `the product from image${n} (exact shape, colors and design)`);
  else map.PRODUCT = D.product?.title ? `the product (${noTh(D.product.title, 80) || 'the product'})` : 'the product';
  if (D.loc?.use && locId) add({ t: 'loc', slug: D.loc.use, id: locId, name: D.loc.name }, 'LOC', (n) => `the location from image${n}`);
  else map.LOC = D.loc?.look || 'the location';
  const short = { LUANG: 'the man with the red headband', PRODUCT: 'the product', LOC: 'the scene' };
  const bare = (c) => String(c.look || '').replace(/^(a\s+)?(group\s+of\s+)?(\d+\s+)?/i, '');
  for (const c of D.cast || []) {
    short[c.key] = c.group ? 'the group of characters' : 'the other character';
    const pose = castPose?.[c.key];
    if (!(c.use && pose && add({ t: 'pose', slug: c.use, id: pose, name: c.name }, c.key, (n) => (c.group ? `a group of ${c.count} cartoon characters who all look like the character from image${n} (same style, small variations)` : `the character from image${n}`)))) map[c.key] = c.group ? `a group of ${c.count} ${bare(c)}` : c.look;
  }
  return { refs, map, short };
}

export function buildStory(D, rp) {
  const extra = (img) => {
    const t = []; const hasL = /\{LUANG\}/.test(img);
    if (!/\{LOC\}/.test(img) && rp.map.LOC) t.push(`Background: ${rp.map.LOC}`);
    if (rp.refs.some((r) => r.slug === D.narrator)) t.push(hasL ? 'Only ONE man with a red headband in the whole image; every other character looks different (no red headbands, different faces)' : 'The man with the red headband from the reference does NOT appear in this shot; nobody wears a red headband');
    return t.length ? ` ${t.join('. ')}.` : '';
  };
  const shots = D.shots.map((s, i) => ({ shot: i + 1, prompt: `${resolveImg(s.img, rp.map)}.${extra(s.img)} ${TS_STYLE}, vertical 9:16.`.replace(/\.\s*\./g, '.'), motion: resolveImg(s.mo, rp.short) || 'Natural lively cartoon movement, slight camera push in.', sec: s.sec, vo: s.vo, summary: s.note }));
  const data = { title: D.title, logline: D.logline, kind: 'tstory', input: { story: D.story || '', style: '3D chibi cartoon', cast: [{ name: 'พี่หลวง' }, ...D.cast.map((c) => ({ name: c.name }))] }, settings: { aspect: '9:16', narr: 'nar', total: D.len === 120 ? 120 : 90 }, shots, tstory: { ...D, at: Date.now() } };
  const clip = initClip(data);
  clip.voice = LUANG_VOICE(); clip.fun = true; clip.speed = 1.1; clip.lead = 0.3; clip.tail = 0.5; clip.refs = rp.refs;
  clip.shots = clip.shots.map((x, i) => ({ ...x, words: D.shots[i].words, wordsFor: D.shots[i].wordsFor, key: D.shots[i].key, label: D.shots[i].label, sfx: D.shots[i].sfx, part: D.shots[i].part }));
  data.clip = clip; return data;
}

export function registerTrendStory(app, { q, auth, wrap, log, drama }) {
  const RECENT = new Map();
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const desc = (m) => { const p = m.profile || {}; return clean([p.age && `อายุ ${p.age}`, p.gender, p.look || p.desc || p.outfit, p.personality].filter(Boolean).join(' · '), 160); };
  const chars = (uid) => (drama?.charList?.(uid) || []).map((m) => ({ slug: m.slug, name: m.name || m.slug, desc: desc(m), poses: (m.poses || []).filter((p) => p.frame !== 'sheet').length, main: m.main || (m.poses || []).find((p) => p.frame !== 'sheet')?.id || '' }));
  const poseOf = (uid, slug) => { const c = chars(uid).find((x) => x.slug === slug); return c?.poses ? c.main : ''; };
  async function ai(prompt) {
    const { gpost, findText, TEXT_MODEL_ID } = await import('./create.mjs');
    const j = await gpost(`${(process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '')}/v1beta/models/${TEXT_MODEL_ID || 'gemini-flash-latest'}:generateContent`,
      { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.5 } }, 120000);
    return JSON.parse(findText(j.candidates?.[0]?.content || j).replace(/^```(json)?|```$/g, '').trim());
  }

  app.get('/api/tstory/setup', auth, admin(async (req, res) => {
    res.json({ chars: chars(req.uid), locs: (drama?.locList?.(req.uid) || []).map((m) => ({ slug: m.slug, name: m.name || m.slug, imgs: (m.imgs || []).length })), lens: TS_LENS, sfx: TS_SFX, voice: LUANG_VOICE(), narrator: chars(req.uid).find((c) => c.slug === 'luang3d') ? 'luang3d' : '' });
  }));
  // ✍️ เขียนบท (ยังไม่บันทึก)
  app.post('/api/tstory/write', auth, admin(async (req, res) => {
    const b = req.body || {}; const story = clean(b.story, 4000);
    if (story.length < 20) return res.status(400).json({ error: 'เล่าเรื่องให้ยาวขึ้นอีกหน่อย (อย่างน้อย 2–3 ประโยค)' });
    const len = TS_LENS.includes(Number(b.len)) ? Number(b.len) : 90;
    const narrator = /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(b.narrator || '')) ? String(b.narrator) : '';
    let news = '';
    if (/^https?:\/\/\S+$/.test(String(b.link || '').trim())) { try { const p = await readPage(String(b.link).trim()); news = [p.title, p.desc].filter(Boolean).join(' — '); } catch (e) { log('tstory link', String(e.message).slice(0, 80)); } }
    const product = b.product && typeof b.product === 'object' ? { slug: /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(b.product.slug || '')) ? String(b.product.slug) : '', title: clean(b.product.title, 200), pitch: clean(b.product.pitch, 800), note: clean(b.product.note, 800) } : null;
    try {
      const o = await ai(tsPrompt({ story, news, product, len, narrator, chars: chars(req.uid).filter((c) => c.slug !== narrator) }));
      const D = tsNormalize(o, { len, narrator });
      if (!D.shots.length) return res.status(502).json({ error: 'AI ตอบไม่ครบ ลองกดใหม่' });
      const lib = new Set(chars(req.uid).map((c) => c.slug)); for (const c of D.cast) if (c.use && !lib.has(c.use)) c.use = '';
      res.json({ draft: { ...D, story, link: clean(b.link, 400), news, product } });
    } catch (e) { const { sysAiErr } = await import('./create.mjs'); log('tstory write', String(e.message).slice(0, 160)); res.status(502).json({ error: sysAiErr?.(e) || 'AI เขียนบทไม่สำเร็จ ลองใหม่' }); }
  }));
  // 🎬 สร้างเป็นเรื่องในคลัง (ตัวละคร/ฉากที่จับคู่แล้วกลายเป็นภาพอ้างอิง)
  app.post('/api/tstory/create', auth, admin(async (req, res) => {
    const d = req.body?.draft; if (!d || !Array.isArray(d.shots) || !d.shots.length) return res.status(400).json({ error: 'ยังไม่มีบท' });
    // กันกดซ้ำ (2 ม.ค. เคยได้เรื่องซ้ำ 2 ชุด): บทเดียวกันภายใน 10 นาที → คืนเรื่องเดิม
    const h = crypto.createHash('sha1').update(JSON.stringify([req.uid, d.title, d.shots.map((x) => [x.vo, x.img])])).digest('hex');
    for (const [k, v] of RECENT) if (Date.now() - v.at > 600000) RECENT.delete(k);
    const prev = RECENT.get(h); if (prev) { const p = prev.p ? await prev.p : prev.r; if (p) return res.json({ ...p, dup: true }); }
    let done; RECENT.set(h, { at: Date.now(), p: new Promise((ok) => { done = ok; }) });
    const fin = (r) => { RECENT.set(h, { at: Date.now(), r }); done(r); return res.json(r); };
    try {
    const D = { ...tsNormalize({ ...d, cast: (d.cast || []).map((c) => ({ ...c, name_th: c.name, look_en: c.look })), loc: { name_th: d.loc?.name, look_en: d.loc?.look, slug_en: d.loc?.slug }, shots: d.shots.map((s) => ({ ...s, summary_th: s.note })) }, { len: Number(d.len) || 90, narrator: d.narrator || '' }), story: clean(d.story, 4000), product: d.product && typeof d.product === 'object' ? { slug: String(d.product.slug || '').slice(0, 40), title: clean(d.product.title, 200), pitch: clean(d.product.pitch, 800), note: clean(d.product.note, 800) } : null };
    D.cast.forEach((c, i) => { c.use = /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(d.cast?.[i]?.use || '')) ? String(d.cast[i].use) : ''; });
    D.loc.use = /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(d.loc?.use || '')) ? String(d.loc.use) : '';
    const castPose = Object.fromEntries(D.cast.filter((c) => c.use).map((c) => [c.key, poseOf(req.uid, c.use)]));
    const lm = D.loc.use ? (drama?.locList?.(req.uid) || []).find((m) => m.slug === D.loc.use) : null; const locImg = lm ? (lm.imgs || []).some((x) => x.id === lm.main) ? lm.main : lm.imgs?.[0]?.id || '' : '';
    let prodId = '';
    if (D.product?.slug) { const p = drama?.propFor?.(req.uid, D.product.slug, ''); prodId = p?.id || ''; }
    const rp = planRefs(D, { narratorPose: D.narrator ? poseOf(req.uid, D.narrator) : '', productId: prodId, locId: locImg, castPose });
    const data = buildStory(D, rp);
    const name = 'เล่ากระแส';
    const ex = (await q('SELECT id FROM prompt_folders WHERE user_id=$1 AND name=$2 ORDER BY (parent_id IS NULL) DESC, id LIMIT 1', [req.uid, name])).rows[0];
    const fid = ex ? ex.id : (await q('INSERT INTO prompt_folders(user_id, name) VALUES($1,$2) RETURNING id', [req.uid, name])).rows[0].id;
    const { rows } = await q('INSERT INTO prompt_items(user_id, folder_id, kind, title, data) VALUES($1,$2,$3,$4,$5) RETURNING id', [req.uid, fid, 'story', clean(D.title, 100), data]);
    await q('UPDATE prompt_folders SET updated_at=now() WHERE id=$1', [fid]);
    return fin({ id: rows[0].id, folderId: fid, refs: rp.refs.length, missing: [...D.cast.filter((c) => !castPose[c.key]).map((c) => c.name), ...(D.loc.use && locImg ? [] : [D.loc.name])] });
    } catch (e) { RECENT.delete(h); done(null); throw e; }
  }));
}
