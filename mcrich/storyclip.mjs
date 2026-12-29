// 🎬 สร้างคลิปจาก "เขียนเรื่อง" (ใช้ได้กับทุกเรื่อง ทุกตัวละคร ทุกสินค้า) · เฉพาะแอดมิน
// เก็บใน prompt_items kind='story' ช่อง data.clip · ผู้ใช้แก้: โหมดเล่าเรื่อง ความยาว ช่วงเข้า/ออก เสียง ภาพอ้างอิง และช็อต (พรอมต์ EN / บทไทย / วินาที)
// เซิร์ฟเวอร์ดูแล: ภาพที่สร้าง (tries) ภาพที่เลือก (pick) คลิป (clip) เสียง (audio) ไฟล์ที่ต่อแล้ว (out)
// พรอมต์ส่งตามที่แก้ทุกตัวอักษร ไม่กรอง · AI ช่วยปรับเมื่อสั่งเท่านั้น (เก็บของเดิมไว้ย้อนได้)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { audioSecs, padAudio } from './comfy.mjs';
import { speedFile, normSpeed } from './scriptvoice.mjs';
import { addHdSource } from './hd.mjs';
import { elTts } from './video.mjs';
import { addWorkSource, safeName, DRIVE_ROOT } from './works.mjs';
import { hdFileFor } from './hd.mjs';
import { funSeg, punchKB } from './funfx.mjs';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, n);
const num = (v, lo, hi, d) => { const n = Math.round((Number(v) || 0) * 10) / 10; return Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.max(lo, Math.min(hi, n)) : d; };
const sh = (bin, args, timeout = 600000) => new Promise((ok, no) => execFile(bin, args, { timeout, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : ok(String(out)))));
const ff = (args, t) => sh('ffmpeg', ['-v', 'error', '-y', ...args], t);
export const SC_MODES = ['nar', 'talk', 'none'];
export const SC_SIZE = { '9:16': [720, 1280], '16:9': [1280, 720], '1:1': [720, 720], '4:5': [720, 900], '21:9': [1260, 540] };
const IMG_RATIO = { '9:16': '9:16', '16:9': '16:9', '1:1': '1:1', '4:5': '3:4', '21:9': '16:9' };
const FPS = 25;
const sid = () => crypto.randomBytes(4).toString('hex');
const EL_KEY = () => process.env.ELEVENLABS_API_KEY || '';
const EL_URL = () => (process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');
const BG_LV = { low: 0.12, mid: 0.2, high: 0.32 };

// ช็อตจากผลเขียนเรื่อง → ช็อตของคลิป
export function initClip(D) {
  const st = D.settings || {};
  const shots = (D.shots || []).map((s) => ({ id: sid(), img: String(s.prompt || ''), mo: String(s.motion || ''), sec: num(s.sec || st.duration || 4, 0.5, 15, 4), vo: String(s.vo || ''), who: String(s.who || ''), note: String(s.summary || '') }));
  return { mode: SC_MODES.includes(st.narr) ? st.narr : 'nar', total: Number(st.total) || 0, lead: 0.7, tail: 0.7, xf: 'cut', speed: 1, voice: '', voices: {}, bg: { text: '', lvl: 'mid' }, refs: [], shots, at: Date.now() };
}
// ผู้ใช้แก้ได้เฉพาะช่องเหล่านี้ (ช่องที่เซิร์ฟเวอร์ดูแลคงไว้เสมอ)
export function mergeClip(cur, b) {
  const C = { ...cur };
  if (b.mode !== undefined && SC_MODES.includes(b.mode)) C.mode = b.mode;
  if (b.total !== undefined) C.total = [0, 15, 30, 45, 60, 90, 120].includes(Number(b.total)) ? Number(b.total) : 0;
  if (b.fun !== undefined) C.fun = !!b.fun;
  if (b.lead !== undefined) C.lead = num(b.lead, 0, 3, 0.7);
  if (b.tail !== undefined) C.tail = num(b.tail, 0, 3, 0.7);
  if (b.xf !== undefined) C.xf = ['cut', 'dip'].includes(b.xf) ? b.xf : 'cut';
  if (b.speed !== undefined) C.speed = normSpeed(b.speed);
  if (b.voice !== undefined) C.voice = /^[\w-]{0,60}$/.test(String(b.voice)) ? String(b.voice) : '';
  if (b.voices && typeof b.voices === 'object') C.voices = Object.fromEntries(Object.entries(b.voices).slice(0, 12).map(([k, v]) => [clean(k, 40), /^[\w-]{0,60}$/.test(String(v)) ? String(v) : '']).filter(([k]) => k));
  if (b.bg && typeof b.bg === 'object') C.bg = { ...(C.bg || {}), text: b.bg.text !== undefined ? clean(b.bg.text, 300) : C.bg?.text || '', lvl: BG_LV[b.bg.lvl] ? b.bg.lvl : C.bg?.lvl || 'mid' };
  if (Array.isArray(b.refs)) C.refs = b.refs.slice(0, 4).filter((r) => ['pose', 'loc', 'prop'].includes(r?.t) && /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(r.slug || ''))).map((r) => ({ t: r.t, slug: String(r.slug), id: clean(r.id, 40), name: clean(r.name, 40), url: clean(r.url, 300) }));
  if (Array.isArray(b.shots)) {
    const old = new Map((cur.shots || []).map((s) => [s.id, s]));
    C.shots = b.shots.slice(0, 30).map((x) => {
      const id = /^[\w-]{4,20}$/.test(String(x?.id || '')) ? String(x.id) : sid(); const o = old.get(id) || {};
      return { ...o, id, img: String(x?.img ?? o.img ?? '').slice(0, 8000), mo: String(x?.mo ?? o.mo ?? '').slice(0, 3000), sec: num(x?.sec ?? o.sec, 0.5, 15, 4), vo: clean(x?.vo ?? o.vo, 600), who: clean(x?.who ?? o.who, 40), note: clean(x?.note ?? o.note, 200) };
    });
  }
  C.at = Date.now();
  return C;
}
// ความยาวจริงของช็อต: วินาทีที่ตั้ง หรือยาวตามเสียงพูด (+0.25) ถ้าเสียงยาวกว่า
export const shotDur = (s, voiceSec = 0) => Math.max(Number(s.sec) || 4, voiceSec > 0 ? voiceSec + 0.25 : 0);

export function registerStoryClip(app, { q, auth, wrap, log, DATA_DIR, drama, comfy }) {
  const ROOT = path.join(DATA_DIR, 'sclip'); fs.mkdirSync(ROOT, { recursive: true });
  const dirOf = (id) => path.join(ROOT, String(Number(id)));
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const LOCK = new Map(); // กันเขียนทับกันในรายการเดียวกัน
  const locked = (id, fn) => { const p = (LOCK.get(id) || Promise.resolve()).then(fn, fn); LOCK.set(id, p.catch(() => {})); return p; };
  const getIt = async (uid, id) => (await q("SELECT id, title, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='story'", [Number(id), uid])).rows[0];
  // 🗂️ ผลงาน: คลิปเล่าเรื่องล่าสุดของแต่ละเรื่อง → Drive ผลงาน/เล่าเรื่อง/
  addWorkSource(async (uid) => (await q("SELECT id, title, data FROM prompt_items WHERE user_id=$1 AND kind='story'", [uid])).rows.filter((it) => it.data?.clip?.out?.f).map((it) => {
    const O = it.data.clip.out; const f = path.join(dirOf(it.id), O.f); const nm = safeName(it.title || `เรื่อง ${it.id}`, 70); const hd = hdFileFor(f);
    const files = [{ k: 'main', label: 'คลิป', path: f, name: `${nm}.mp4` }, ...(hd ? [{ k: 'hd', label: 'HD 1080p', path: hd, name: `${nm}_1080p.mp4`, hd: true }] : []), ...(O.srt ? [{ k: 'srt', label: 'ซับ .srt', path: path.join(dirOf(it.id), O.srt), name: `${nm}.srt` }] : [])];
    return { key: `story:${it.id}`, type: 'story', title: it.title || `เรื่อง ${it.id}`, at: O.at, dur: O.sec, dir: `${DRIVE_ROOT}/เล่าเรื่อง`, files, page: '#prompts?tab=story' };
  }));
  // ⬆️ HD คลิปเล่าเรื่องที่ประกอบเสร็จ
  addHdSource('sclip', async (uid, id) => { const it = await getIt(uid, id); const f = it?.data?.clip?.out?.f; return f ? { file: path.join(dirOf(it.id), f), label: `เล่าเรื่อง · ${it.title || ''}` } : null; });
  // แก้ data.clip แบบอ่าน-แก้-เขียน (ค่าล่าสุดจากฐานข้อมูลเสมอ)
  const edit = (uid, id, fn) => locked(String(id), async () => {
    const it = await getIt(uid, id); if (!it) { const e = new Error('ไม่พบเรื่องนี้ (บันทึกลงโฟลเดอร์ก่อน)'); e.status = 404; throw e; }
    const D = it.data || {}; const C = D.clip || initClip(D); const r = await fn(C, D, it); D.clip = C;
    await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, uid, D]); return r === undefined ? C : r;
  });
  const shotOf = (C, id) => { const s = (C.shots || []).find((x) => x.id === String(id || '')); if (!s) { const e = new Error('ไม่พบช็อตนี้ (หน้าเก่า? รีเฟรช)'); e.status = 404; throw e; } return s; };
  const fileOk = (f) => f && fs.existsSync(f);
  const audioF = (id, f) => (/^[\w-]+\.mp3$/.test(String(f || '')) ? path.join(dirOf(id), f) : '');
  const jobImg = (jid, f) => { const j = jid ? comfy.jobGet(jid) : null; const o = j && (j.outputs || []).find((x) => x.kind === 'image' && (!f || x.f === f)); return o ? comfy.outFile(j, o.f) : ''; };
  const jobVid = (jid) => { const j = jid ? comfy.jobGet(jid) : null; const o = j?.status === 'done' && (j.outputs || []).find((x) => x.kind === 'video'); return o ? comfy.outFile(j, o.f) : ''; };
  const refFiles = (uid, C) => C.refs.map((r) => {
    const x = r.t === 'pose' ? drama?.poseExact?.(uid, r.slug, r.id) || drama?.poseFor?.(uid, r.slug, r.id) : r.t === 'loc' ? drama?.locFor?.(uid, r.slug, r.id) : drama?.propFor?.(uid, r.slug, r.id);
    return x ? { path: x.file, as: x.name, sub: x.sub, label: r.slug } : null;
  });
  const view = (C) => {
    const ids = new Set(); for (const s of C.shots || []) { for (const t of s.tries || []) ids.add(t); if (s.clip) ids.add(s.clip); }
    return { clip: C, jobs: Object.fromEntries([...ids].map((id) => [id, comfy.jobView(comfy.jobGet(id))]).filter(([, v]) => v)), render: RENDER.get(String(C._id || '')) || null };
  };

  // ---- Gemini ----
  async function ai(prompt, temp = 0.5) {
    const { gpost, findText, TEXT_MODEL_ID } = await import('./create.mjs');
    const j = await gpost(`${(process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '')}/v1beta/models/${TEXT_MODEL_ID || 'gemini-flash-latest'}:generateContent`,
      { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: temp } }, 90000);
    return JSON.parse(findText(j.candidates?.[0]?.content || j).replace(/^```(json)?|```$/g, '').trim());
  }
  const noTh = (s, n) => clean(String(s ?? '').replace(/[\u0E00-\u0E7F]+/g, ' ').replace(/\s{2,}/g, ' '), n);
  const ctxText = (C, D) => {
    const cast = (D.input?.cast || []).map((c) => clean(c?.name, 40)).filter(Boolean);
    const refs = C.refs.map((r, i) => `image${i + 1} = ${r.t === 'pose' ? 'character' : r.t === 'loc' ? 'location' : 'product'} "${r.name || r.slug}"`).join('; ');
    const mode = { nar: 'a narrator voice-over tells the story (Thai)', talk: 'characters speak their own lines on camera (Thai dialogue, lip-synced)', none: 'no speech at all, only visuals with background music/ambience' }[C.mode];
    return `Story (Thai): ${clean(D.input?.story, 3000)}\nCharacters: ${cast.join(', ') || '-'}\nArt style: ${clean(D.input?.style, 60) || 'not fixed'}\nAspect ratio: ${D.settings?.aspect || '9:16'}\nNarration: ${mode}\n${refs ? `Reference images sent with EVERY shot (write these literal tokens in image prompts to keep identity, e.g. "the woman from image1"): ${refs}\n` : 'No reference images.\n'}`;
  };

  // อ่าน (สร้างค่าเริ่มต้นจากช็อตของเรื่องถ้ายังไม่มี)
  app.get('/api/sclip/:id', auth, admin(async (req, res) => {
    const it = await getIt(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบเรื่องนี้' });
    const C = it.data?.clip || initClip(it.data || {}); C._id = it.id; res.json(view(C));
  }));
  // บันทึกการแก้ของผู้ใช้
  app.put('/api/sclip/:id', auth, admin(async (req, res) => {
    try { const C = await edit(req.uid, req.params.id, (c) => { Object.assign(c, mergeClip(c, req.body || {})); }); C._id = Number(req.params.id); res.json(view(C)); }
    catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  }));
  // ✨ AI ช่วย: shotId = ปรับช็อตเดียวตามคำสั่ง · ไม่มี shotId = จัดทั้งเรื่อง (วินาทีให้พอดีความยาว + บทพูด/บรรยายไทย + อ้างภาพ image1..)
  app.post('/api/sclip/:id/ai', auth, admin(async (req, res) => {
    const b = req.body || {}; const ask = clean(b.ask, 600);
    try {
      const it = await getIt(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบเรื่องนี้' });
      const D = it.data || {}; const C0 = mergeClip(D.clip || initClip(D), b.clip || {});
      const voRule = C0.mode === 'none' ? 'vo must be "" (no speech).' : C0.mode === 'nar' ? 'vo = short natural Thai narration for this shot (spoken Thai, fits the shot duration at ~3.5 syllables/sec), who = "".' : 'vo = what the character in this shot says in natural spoken Thai (short, fits the duration), who = that character\'s name exactly as in the Characters list (one speaker per shot, visible in frame, facing camera); a shot with no speech has vo "".';
      const rules = `Rules: image prompts ("img") and motion prompts ("mo") are 100% English. img = one self-contained still-image prompt (subject with full look, action, location, lighting, camera framing, mood${D.input?.style ? `, style ${D.input.style}` : ''}). mo = image-to-video motion for that still (natural body movement, gestures, facial expression, camera move), no new people. ${voRule} sec = seconds (decimals allowed, 0.5-15).`;
      let out;
      if (b.shotId) {
        const s = shotOf(C0, b.shotId);
        const o = await ai(`${ctxText(C0, D)}\nYou are editing ONE shot of a short video. Current shot:\n${JSON.stringify({ img: s.img, mo: s.mo, vo: s.vo, who: s.who, sec: s.sec })}\nUser request (Thai, may be empty = just polish it): ${ask || 'polish and improve this shot, keep the meaning'}\n${rules}\nChange only what the request needs. Return ONLY JSON {"img":"","mo":"","vo":"","who":"","sec":0}`);
        out = await edit(req.uid, it.id, (C) => {
          Object.assign(C, mergeClip(C, b.clip || {})); const x = shotOf(C, b.shotId);
          x.prev = { img: x.img, mo: x.mo, vo: x.vo, who: x.who, sec: x.sec };
          if (o.img) x.img = noTh(o.img, 8000); if (o.mo) x.mo = noTh(o.mo, 3000);
          if (C.mode !== 'none' && typeof o.vo === 'string') x.vo = clean(o.vo, 600); if (C.mode === 'talk' && typeof o.who === 'string') x.who = clean(o.who, 40);
          if (Number(o.sec) > 0) x.sec = num(o.sec, 0.5, 15, x.sec);
        });
      } else {
        const body = Math.max(0, (C0.total || 0) - C0.lead - C0.tail);
        const o = await ai(`${ctxText(C0, D)}\nYou are the director of a short video. Current shots:\n${JSON.stringify(C0.shots.map((s) => ({ id: s.id, img: s.img, mo: s.mo, vo: s.vo, who: s.who, sec: s.sec })))}\n${body ? `Total length of all shots must be about ${body.toFixed(1)} seconds (the video also has a ${C0.lead}s fade-in and ${C0.tail}s fade-out added separately).` : 'Choose good durations per shot.'}\nUser request (Thai, may be empty): ${ask || 'make the story flow smoothly, good pacing, strong opening hook and a clear ending'}\n${rules}\nYou may add, remove or reorder shots if it helps the story (max 20); keep the id of shots you keep, use "" id for new shots. Return ONLY JSON {"shots":[{"id":"","img":"","mo":"","vo":"","who":"","sec":0}]}`, 0.6);
        if (!Array.isArray(o.shots) || !o.shots.length) throw Object.assign(new Error('AI ตอบไม่ครบ ลองใหม่'), { status: 502 });
        out = await edit(req.uid, it.id, (C) => {
          Object.assign(C, mergeClip(C, b.clip || {}));
          C.prevAll = C.shots.map((s) => ({ id: s.id, img: s.img, mo: s.mo, vo: s.vo, who: s.who, sec: s.sec }));
          Object.assign(C, mergeClip(C, { shots: o.shots.slice(0, 20).map((x) => ({ id: x.id || '', img: noTh(x.img, 8000), mo: noTh(x.mo, 3000), vo: C.mode === 'none' ? '' : clean(x.vo, 600), who: C.mode === 'talk' ? clean(x.who, 40) : '', sec: x.sec })) }));
        });
      }
      out._id = it.id; res.json(view(out));
    } catch (e) { const { sysAiErr } = await import('./create.mjs'); log('sclip ai', String(e.message).slice(0, 160)); res.status(e.status || 502).json({ error: e.status ? e.message : sysAiErr(e) || 'AI ปรับไม่สำเร็จ ลองใหม่' }); }
  }));
  // ↩️ ย้อนการปรับของ AI (ช็อตเดียว หรือทั้งเรื่อง)
  app.post('/api/sclip/:id/undo', auth, admin(async (req, res) => {
    try {
      const C = await edit(req.uid, req.params.id, (c) => {
        if (req.body?.shotId) { const s = shotOf(c, req.body.shotId); if (s.prev) { Object.assign(s, s.prev); delete s.prev; } return; }
        if (c.prevAll) { Object.assign(c, mergeClip(c, { shots: c.prevAll })); delete c.prevAll; }
      }); C._id = Number(req.params.id); res.json(view(C));
    } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  }));
  // 🎨 ภาพช็อต (Qwen + ภาพอ้างอิงทั้งหมด) · พรอมต์ส่งตามที่เขียนทุกตัวอักษร
  const err = (status, m) => Object.assign(new Error(m), { status });
  async function doShot(uid, id, shotId, count = 2) {
    const it = await getIt(uid, id); if (!it) throw err(404, 'ไม่พบเรื่องนี้');
    const C = it.data?.clip || initClip(it.data || {}); const s = shotOf(C, shotId);
    if (!String(s.img || '').trim()) throw err(400, 'ช็อตนี้ยังไม่มีพรอมต์ภาพ');
    const rf = refFiles(uid, C); const miss = C.refs.filter((_, i) => !rf[i]); if (miss.length) throw err(400, `ไม่พบภาพอ้างอิง ${miss.map((r) => r.name || r.slug).join(', ')} (ลบออกแล้วเลือกใหม่)`);
    const ratio = IMG_RATIO[it.data?.settings?.aspect] || '9:16'; const day = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const api = comfy.qwenGraph({ prompt: s.img, refs: rf.map((r) => `${r.sub}/${r.as}`), ratio, batch: Math.max(1, Math.min(4, Number(count) || 2)), seed: Math.floor(Math.random() * 2 ** 48), prefix: `mcrich/img/${day}/sclip` });
    const n = C.shots.indexOf(s) + 1;
    const job = await comfy.submitOrWait({ w: { id: 'imagine', name: '🎨 สร้างภาพ (Qwen Image 2.1)', api, inputs: [] }, uploads: rf.map((r) => ({ path: r.path, as: r.as, sub: r.sub })),
      ref: { kind: 'imagine', hint: 'sclip', prompt: s.img.slice(0, 4000), refs: rf.map((r) => r.label), ratio, ctx: { itemId: String(it.id), sclip: s.id } }, label: `🎬 ${clean(it.title, 30)} · ช็อต ${n}`, uid });
    return edit(uid, it.id, (c) => { const x = shotOf(c, s.id); x.tries = [...(x.tries || []), job.id].slice(-6); });
  }
  app.post('/api/sclip/:id/shot', auth, admin(async (req, res) => {
    try { const C = await doShot(req.uid, req.params.id, req.body?.shotId, req.body?.count); C._id = Number(req.params.id); res.json(view(C)); }
    catch (e) { res.status(e.status || 502).json({ error: e.message }); }
  }));
  app.post('/api/sclip/:id/pick', auth, admin(async (req, res) => {
    const b = req.body || {};
    try {
      const C = await edit(req.uid, req.params.id, (c) => {
        const s = shotOf(c, b.shotId); if (!b.job) { delete s.pick; return; }
        const j = comfy.jobGet(String(b.job)); if (!j || Number(j.uid) !== Number(req.uid) || !(s.tries || []).includes(j.id) || !jobImg(j.id, String(b.f || ''))) throw Object.assign(new Error('ไม่พบภาพนี้'), { status: 400 });
        if (s.pick?.job !== j.id || s.pick?.f !== b.f) delete s.clip; s.pick = { job: j.id, f: String(b.f) };
      }); C._id = Number(req.params.id); res.json(view(C));
    } catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  }));
  // 🎙️ เสียงพูด/บรรยายของช็อต (ElevenLabs) · โหมดพูด = เสียงของตัวละคร · โหมดบรรยาย = เสียงผู้บรรยาย
  async function makeVoice(uid, id, shotId) {
    if (!EL_KEY()) throw Object.assign(new Error('ยังไม่ได้ใส่คีย์ ElevenLabs'), { status: 503 });
    const it = await getIt(uid, id); if (!it) throw Object.assign(new Error('ไม่พบเรื่องนี้'), { status: 404 });
    const C = it.data?.clip || initClip(it.data || {}); const s = shotOf(C, shotId);
    if (C.mode === 'none') throw Object.assign(new Error('โหมด "ไม่มีเสียงพูด" ไม่ต้องทำเสียง'), { status: 400 });
    if (!s.vo) throw Object.assign(new Error('ช็อตนี้ยังไม่มีบทพูด/บรรยาย'), { status: 400 });
    const v = C.mode === 'talk' ? C.voices?.[s.who] || '' : C.voice;
    if (!v) throw Object.assign(new Error(C.mode === 'talk' ? `ยังไม่ได้เลือกเสียงให้ ${s.who || 'ผู้พูด'}` : 'ยังไม่ได้เลือกเสียงผู้บรรยาย'), { status: 400 });
    const o = await elTts(v, s.vo, { base: process.env.ELEVENLABS_SCRIPT_MODEL || 'eleven_v3' }); const r = o?.res;
    if (!r?.ok) throw Object.assign(new Error(`ElevenLabs ${r?.status || ''} ${clean(o?.msg, 100)}`.trim()), { status: 502 });
    const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 500) throw Object.assign(new Error('ElevenLabs ส่งเสียงว่างกลับมา ลองใหม่'), { status: 502 });
    fs.mkdirSync(dirOf(it.id), { recursive: true }); const f = `${s.id}-${sid()}.mp3`; fs.writeFileSync(path.join(dirOf(it.id), f), buf);
    return edit(uid, it.id, (c) => { const x = shotOf(c, s.id); const old = x.audio?.f; x.audio = { f, text: s.vo, v, at: Date.now() }; if (old && old !== f) fs.rm(audioF(it.id, old), { force: true }, () => {}); if (C.mode === 'talk') delete x.clip; });
  }
  app.post('/api/sclip/:id/voice', auth, admin(async (req, res) => {
    try { const C = await makeVoice(req.uid, req.params.id, req.body?.shotId); C._id = Number(req.params.id); res.json(view(C)); }
    catch (e) { res.status(e.status || 502).json({ error: e.message }); }
  }));
  app.get('/api/sclip/:id/audio/:f', auth, admin(async (req, res) => {
    const it = await getIt(req.uid, req.params.id); const f = it && audioF(it.id, req.params.f); if (!fileOk(f)) return res.status(404).end();
    res.type('audio/mpeg'); fs.createReadStream(f).pipe(res);
  }));
  // 🎬 คลิปของช็อต: โหมดพูด + มีเสียง + ตั้งลิปซิงก์ไว้ = คลิปพูด · อื่นๆ = ภาพเคลื่อนไหว (Wan i2v) · ไม่มี workflow = ตอนต่อใช้ภาพนิ่งซูมช้า
  async function doMotion(uid, id, shotId) {
    {
      const it = await getIt(uid, id); if (!it) throw err(404, 'ไม่พบเรื่องนี้');
      const C = it.data?.clip || initClip(it.data || {}); const s = shotOf(C, shotId);
      const img = s.pick ? jobImg(s.pick.job, s.pick.f) : ''; if (!fileOk(img)) throw err(400, 'เลือกภาพของช็อตนี้ก่อน');
      const n = C.shots.indexOf(s) + 1; const ext = path.extname(img) || '.png'; const label = `🎬 ${clean(it.title, 30)} · ช็อต ${n}`;
      const aud = audioF(it.id, s.audio?.f); const talk = C.mode === 'talk' && s.vo && fileOk(aud) && comfy.role('lipsync');
      let job;
      if (talk) {
        const w = comfy.role('lipsync'); const imgIn = w.inputs.find((x) => x.kind === 'image'); const audIn = w.inputs.find((x) => x.kind === 'audio');
        if (!imgIn || !audIn) throw err(400, 'workflow คลิปพูดไม่มีช่อง Load Image / Load Audio');
        const sped = await speedFile(aud, C.speed).catch(() => aud); const tmp = path.join(dirOf(it.id), `pad-${sid()}.mp3`);
        const padded = await padAudio(sped, 0.3, tmp); const secs = await audioSecs(padded);
        if (secs > 16) { fs.rm(tmp, { force: true }, () => {}); throw err(400, `เสียงช็อตนี้ยาว ${secs.toFixed(1)} วิ เกิน 16 วิ · แบ่งเป็น 2 ช็อต`); }
        const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
        const prompt = `${s.mo || 'The person talks naturally to the camera.'} Natural relaxed gestures with hands and shoulders, lively facial expressions, blinking, small head movements. Only this person speaks; realistic lip sync.`;
        job = await comfy.submitOrWait({ w, values: txt ? { [txt.key]: prompt.slice(0, 1000) } : {}, talkSecs: secs, files: { [imgIn.key]: { path: img, name: `shot${ext}`, sub: 'mcrich/sclip' }, [audIn.key]: { path: padded, name: 'line.mp3', sub: 'mcrich/sclip' } },
          ref: { kind: 'sclip', itemId: it.id, lineId: s.id }, label: `${label} · พูด`, uid });
        fs.rm(tmp, { force: true }, () => {});
      } else {
        const w = comfy.role('motion'); if (!w) throw err(400, 'ยังไม่ได้ตั้ง workflow "ภาพเคลื่อนไหว" ในหน้า ComfyUI · ระหว่างนี้ตอนต่อคลิปจะใช้ภาพที่เลือกซูมช้าแทน');
        const imgIn = w.inputs.find((x) => x.kind === 'image'); if (!imgIn) throw err(400, 'workflow ภาพเคลื่อนไหวไม่มีช่อง Load Image');
        const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
        const vs = fileOk(aud) ? await audioSecs(await speedFile(aud, C.speed).catch(() => aud)) : 0;
        job = await comfy.submitOrWait({ w, values: txt ? { [txt.key]: s.mo || 'Natural subtle movement, slow camera.' } : {}, motionSecs: Math.min(15, shotDur(s, vs)), files: { [imgIn.key]: { path: img, name: `shot${ext}`, sub: 'mcrich/sclip' } },
          ref: { kind: 'sclip', itemId: it.id, lineId: s.id }, label: `${label} · เคลื่อนไหว`, uid });
      }
      return edit(uid, it.id, (c) => { shotOf(c, s.id).clip = job.id; });
    }
  }
  app.post('/api/sclip/:id/motion', auth, admin(async (req, res) => {
    try { const C = await doMotion(req.uid, req.params.id, req.body?.shotId); C._id = Number(req.params.id); res.json(view(C)); }
    catch (e) { res.status(e.status || 502).json({ error: e.message }); }
  }));
  // 🎵 เสียงพื้นหลัง (ElevenLabs Sound Effects วนลื่น 30 วิ) · พิมพ์ไทยได้ AI แปลเป็นอังกฤษก่อน
  app.post('/api/sclip/:id/bg', auth, admin(async (req, res) => {
    try {
      if (!EL_KEY()) return res.status(503).json({ error: 'ยังไม่ได้ใส่คีย์ ElevenLabs' });
      const text = clean(req.body?.text, 300); if (text.replace(/[\s\d.,]/g, '').length < 2) return res.status(400).json({ error: 'เขียนเสียงพื้นหลังก่อน เช่น เพลงบรรเลงสดใส เปียโนเบาๆ' });
      let en = text;
      if (/[\u0E00-\u0E7F]/.test(text)) { const o = await ai(`Turn this Thai description of background music/ambience into one English sound prompt (max 25 words) for an AI sound generator. Describe instruments, mood, tempo or ambient sounds only; no song titles, artists, lyrics or speech. Return ONLY JSON {"en":""}\nThai: ${text}`, 0.3); en = noTh(o.en, 300); }
      if (en.length < 4) return res.status(502).json({ error: 'แปลเป็นอังกฤษไม่สำเร็จ ลองใหม่ หรือพิมพ์อังกฤษเอง' });
      const r = await fetch(`${EL_URL()}/v1/sound-generation?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': EL_KEY(), 'content-type': 'application/json', accept: 'audio/mpeg' }, signal: AbortSignal.timeout(120000),
        body: JSON.stringify({ text: `${en}. Seamless background loop, no singing, no lyrics, no speech.`, loop: true, duration_seconds: 30, prompt_influence: 0.5, model_id: process.env.ELEVENLABS_SFX_MODEL || 'eleven_text_to_sound_v2' }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); const m = j.detail?.message || j.detail?.status || (typeof j.detail === 'string' ? j.detail : '') || ''; return res.status(502).json({ error: `ElevenLabs ${r.status}${/quota|credit/i.test(m) ? ': เครดิตไม่พอ' : m ? `: ${clean(m, 120)}` : ''}` }); }
      const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 500) return res.status(502).json({ error: 'ElevenLabs ส่งเสียงว่างกลับมา ลองใหม่' });
      const id = Number(req.params.id); fs.mkdirSync(dirOf(id), { recursive: true }); const f = `bg-${sid()}.mp3`; fs.writeFileSync(path.join(dirOf(id), f), buf);
      const C = await edit(req.uid, id, (c) => { const old = c.bg?.f; c.bg = { ...(c.bg || {}), text, en, f, at: Date.now() }; if (old && old !== f) fs.rm(audioF(id, old), { force: true }, () => {}); });
      C._id = id; res.json(view(C));
    } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
  }));

  // ---- 📦 ต่อคลิป (ffmpeg บนเซิร์ฟเวอร์) ----
  const RENDER = new Map();
  async function render(uid, it) {
    const C = it.data?.clip; const key = String(it.id); const st = { status: 'working', at: Date.now(), warn: [], step: 'เตรียม' }; RENDER.set(key, st);
    const asp = SC_SIZE[it.data?.settings?.aspect] ? it.data.settings.aspect : '9:16'; const [W, H] = SC_SIZE[asp];
    const FIT = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`;
    const KB = (fr) => `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='min(1+0.0006*on,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},trim=end_frame=${fr},setsar=1,format=yuv420p`;
    const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'];
    const tmp = path.join(dirOf(it.id), `_r${sid()}`); fs.mkdirSync(tmp, { recursive: true });
    try {
      const segs = []; const cues = []; let t = 0; const shots = C.shots || [];
      for (const [i, s] of shots.entries()) {
        st.step = `ช็อต ${i + 1}/${shots.length}`;
        const aud = C.mode !== 'none' ? audioF(it.id, s.audio?.f) : '';
        const hasA = fileOk(aud); if (C.mode !== 'none' && s.vo && !hasA) st.warn.push(`ช็อต ${i + 1}: ยังไม่มีเสียง (ใส่เป็นช่วงเงียบ)`);
        if (hasA && s.audio.text !== s.vo) st.warn.push(`ช็อต ${i + 1}: แก้บทหลังทำเสียง (ใช้เสียงเดิม)`);
        const sped = hasA ? await speedFile(aud, C.speed).catch(() => aud) : ''; const vs = sped ? await audioSecs(sped) : 0;
        const dur = Math.round(shotDur(s, vs) * 100) / 100; const fr = Math.ceil(dur * FPS);
        const vid = jobVid(s.clip); const img = s.pick ? jobImg(s.pick.job, s.pick.f) : ''; const img0 = !img && s.tries?.length ? jobImg(s.tries[s.tries.length - 1]) : '';
        if (!fileOk(vid)) { if (s.clip && comfy.jobGet(s.clip)?.status !== 'error') st.warn.push(`ช็อต ${i + 1}: คลิปยังไม่เสร็จ (ใช้ภาพนิ่งซูมช้า)`); if (!img && img0) st.warn.push(`ช็อต ${i + 1}: ยังไม่ได้เลือกภาพ (ใช้ภาพล่าสุด)`); if (!img && !img0) st.warn.push(`ช็อต ${i + 1}: ยังไม่มีภาพ (จอดำ)`); }
        const dip = C.xf === 'dip' ? [i > 0 ? `fade=t=in:st=0:d=0.2` : '', i < shots.length - 1 ? `fade=t=out:st=${Math.max(0, dur - 0.2).toFixed(2)}:d=0.2` : ''].filter(Boolean).join(',') : '';
        const vIn = fileOk(vid) ? ['-i', vid] : fileOk(img || img0) ? ['-loop', '1', '-framerate', String(FPS), '-i', img || img0] : ['-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=${FPS}`];
        const vf = fileOk(vid) ? `[0:v]${FIT},tpad=stop_mode=clone:stop_duration=${Math.ceil(dur + 1)},trim=duration=${dur},setpts=PTS-STARTPTS` : fileOk(img || img0) ? `[0:v]${KB(fr)}` : `[0:v]trim=duration=${dur},format=yuv420p`;
        const aIn = hasA ? ['-i', sped] : ['-f', 'lavfi', '-t', String(dur), '-i', 'anullsrc=r=48000:cl=stereo'];
        const af = hasA ? `[1:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11,apad=whole_dur=${dur},atrim=duration=${dur}` : `[1:a]atrim=duration=${dur}`;
        const out = path.join(tmp, `s${String(i).padStart(2, '0')}.mp4`);
        if (C.fun) {
          const F = await funSeg({ s, i, dur, vs, W, H, tmp, sfxDir: path.join(ROOT, '_sfx') });
          const vf2 = fileOk(vid) ? vf : fileOk(img || img0) ? `[0:v]${punchKB(W, H, FPS, fr)}` : vf;
          const fc = `${vf2}${dip ? `,${dip}` : ''}[v0]${F.vtail};[${F.vout}]null[v];${af}[va]${F.amix.length ? `;${F.amix.join(';')};[va]${F.amix.map((x) => x.match(/\[(x\d+)\]$/)[0]).join('')}amix=inputs=${F.amix.length + 1}:duration=first:normalize=0,alimiter=limit=0.95[a]` : ';[va]anull[a]'}`;
          await ff([...vIn, ...aIn, ...F.inputs, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-t', String(dur), ...ENC, out]);
        } else await ff([...vIn, ...aIn, '-filter_complex', `${vf}${dip ? `,${dip}` : ''}[v];${af}[a]`, '-map', '[v]', '-map', '[a]', '-t', String(dur), ...ENC, out]);
        segs.push(out);
        if (s.vo && C.mode !== 'none') cues.push({ a: C.lead + t, b: C.lead + t + Math.min(dur, (vs || dur) + 0.1), t: s.vo });
        t += dur;
      }
      if (!segs.length) throw new Error('ยังไม่มีช็อต');
      st.step = 'รวมคลิป';
      const list = path.join(tmp, 'list.txt'); fs.writeFileSync(list, segs.map((f) => `file '${f}'`).join('\n'));
      const body = path.join(tmp, 'body.mp4'); await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', body]);
      const L = C.lead, T = C.tail, tot = Math.round((t + L + T) * 100) / 100;
      const vchain = [L || T ? `tpad=start_mode=clone:start_duration=${L}:stop_mode=clone:stop_duration=${T}` : '', L ? `fade=t=in:st=0:d=${L}` : '', T ? `fade=t=out:st=${(tot - T).toFixed(2)}:d=${T}` : ''].filter(Boolean).join(',') || 'null';
      const achain = `${L ? `adelay=${Math.round(L * 1000)}:all=1,` : ''}apad=whole_dur=${tot},atrim=duration=${tot}${T ? `,afade=t=out:st=${(tot - T).toFixed(2)}:d=${T}` : ''}`;
      const bgf = audioF(it.id, C.bg?.f); const useBg = fileOk(bgf);
      const vol = C.mode === 'none' ? 0.8 : BG_LV[C.bg?.lvl] || 0.2;
      const fc = useBg
        ? `[0:v]${vchain}[v];[0:a]${achain}[va];[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=${vol},atrim=duration=${tot},afade=t=in:st=0:d=${Math.max(0.3, L).toFixed(2)},afade=t=out:st=${Math.max(0, tot - Math.max(0.5, T)).toFixed(2)}:d=${Math.max(0.5, T).toFixed(2)}[bg];[va][bg]amix=inputs=2:duration=first:normalize=0[a]`
        : `[0:v]${vchain}[v];[0:a]${achain}[a]`;
      const name = `clip-${sid()}`; const mp4 = path.join(dirOf(it.id), `${name}.mp4`);
      await ff(['-i', body, ...(useBg ? ['-stream_loop', '-1', '-i', bgf] : []), '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-t', String(tot), ...ENC, '-movflags', '+faststart', mp4]);
      const { srtOf } = await import('./assemble.mjs'); fs.writeFileSync(path.join(dirOf(it.id), `${name}.srt`), srtOf(cues));
      await edit(uid, it.id, (c) => { const old = c.out?.f; c.out = { f: `${name}.mp4`, srt: cues.length ? `${name}.srt` : '', sec: tot, at: Date.now(), warn: st.warn.slice(0, 30) }; if (old && old !== c.out.f) { fs.rm(path.join(dirOf(it.id), old), { force: true }, () => {}); fs.rm(path.join(dirOf(it.id), old.replace(/\.mp4$/, '.srt')), { force: true }, () => {}); } });
      Object.assign(st, { status: 'done', step: '', done: Date.now() });
    } catch (e) { Object.assign(st, { status: 'error', error: clean(e.message, 300) }); log('sclip render', it.id, String(e.message).slice(0, 200)); }
    finally { fs.rm(tmp, { recursive: true, force: true }, () => {}); }
  }
  app.post('/api/sclip/:id/render', auth, admin(async (req, res) => {
    const it = await getIt(req.uid, req.params.id); if (!it?.data?.clip?.shots?.length) return res.status(400).json({ error: 'ยังไม่มีช็อต' });
    if (RENDER.get(String(it.id))?.status === 'working') return res.json({ render: RENDER.get(String(it.id)) });
    render(req.uid, it); res.json({ render: RENDER.get(String(it.id)) });
  }));
  app.get('/api/sclip/:id/render', auth, admin(async (req, res) => {
    const it = await getIt(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบเรื่องนี้' });
    res.json({ render: RENDER.get(String(it.id)) || null, out: it.data?.clip?.out || null });
  }));
  app.get('/api/sclip/:id/file/:f', auth, admin(async (req, res) => {
    const it = await getIt(req.uid, req.params.id); const ok = /^clip-[\w]+\.(mp4|srt)$/.test(req.params.f);
    const f = it && ok ? path.join(dirOf(it.id), req.params.f) : ''; if (!fileOk(f)) return res.status(404).end();
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="${clean(it.title, 60).replace(/[^\w\u0E00-\u0E7F -]+/g, '') || 'clip'}${path.extname(f)}"`);
    res.sendFile(f);
  }));
  // ทุกช็อตในคำสั่งเดียว (ปุ่ม "ทำทุกช็อต") · step: shot | voice | motion
  app.post('/api/sclip/:id/all', auth, admin(async (req, res) => {
    const step = req.body?.step; const it = await getIt(req.uid, req.params.id); if (!it?.data?.clip) return res.status(404).json({ error: 'ไม่พบเรื่องนี้' });
    const C = it.data.clip; const errs = []; let n = 0;
    for (const s of C.shots) {
      try {
        if (step === 'voice') { if (C.mode === 'none' || !s.vo || (s.audio?.f && s.audio.text === s.vo && fileOk(audioF(it.id, s.audio.f)))) continue; await makeVoice(req.uid, it.id, s.id); n++; }
        else if (step === 'shot') { if (s.tries?.length) continue; await doShot(req.uid, it.id, s.id); n++; }
        else if (step === 'motion') { if (!s.pick || s.clip) continue; await doMotion(req.uid, it.id, s.id); n++; }
      } catch (e) { errs.push(`ช็อต ${C.shots.indexOf(s) + 1}: ${clean(e.message, 100)}`); if (/workflow|คีย์/.test(e.message)) break; }
    }
    const it2 = await getIt(req.uid, it.id); const C2 = it2.data.clip; C2._id = it.id; res.json({ ...view(C2), n, errors: errs });
  }));
}
