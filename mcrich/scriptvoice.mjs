// บทละคร → เสียงพากย์ ElevenLabs (Eleven v3) · ใช้ได้เฉพาะแอดมิน (ใช้คีย์/เครดิตของเจ้าของระบบ)
// ไฟล์เสียงเก็บ 30 วันแล้วลบเอง · ดาวน์โหลด ZIP จัดโฟลเดอร์ เรื่อง/EP/ฉาก/ภาพ/ลำดับ_ตัวละคร.mp3
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { makeZip } from './zip.mjs';
import { storyCode, castSlug, lineCode, subDir, seasonNo } from './drama.mjs';
import { isThaiVoice, refreshElVoices, elTts } from './video.mjs';

// ปรับความเร็วเสียงด้วย ffmpeg (atempo: เร็ว/ช้าลงโดยเสียงไม่แหลมไม่ทุ้ม) · ไม่เรียก ElevenLabs ซ้ำ ไม่เสียเครดิต
export const normSpeed = (v) => { const n = Math.round((Number(v) || 1) * 100) / 100; return n >= 0.5 && n <= 2 ? n : 1; };
const sped = (src, sp) => src.replace(/\.mp3$/, `-x${Math.round(sp * 100)}.mp3`);
const making = new Map();
export function speedFile(src, sp) {
  sp = normSpeed(sp);
  if (sp === 1 || !fs.existsSync(src)) return Promise.resolve(src);
  const out = sped(src, sp);
  if (fs.existsSync(out) && fs.statSync(out).size > 500) return Promise.resolve(out);
  if (making.has(out)) return making.get(out);
  const job = new Promise((ok, no) => execFile('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-filter:a', `atempo=${sp}`, '-c:a', 'libmp3lame', '-b:a', '128k', `${out}.tmp.mp3`], { timeout: 60000 }, (e) => {
    if (e) return no(e); fs.renameSync(`${out}.tmp.mp3`, out); ok(out);
  })).finally(() => making.delete(out));
  making.set(out, job); return job;
}
// ความเร็วที่ใช้จริงของบรรทัด: บรรทัด > ตัวละคร > ทั้งเรื่อง
export const lineSpeed = (D, L) => normSpeed(L?.speed || (L?.c === '_nar' ? D?.narrator?.speed : (D?.cast || []).find((c) => c.id === L?.c)?.speed) || D?.speed || 1);

const KEY = () => process.env.ELEVENLABS_API_KEY || '';
const URL0 = () => (process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');
const MODEL = () => process.env.ELEVENLABS_SCRIPT_MODEL || 'eleven_v3';
const KEEP_DAYS = Number(process.env.SCRIPT_AUDIO_DAYS) || 30;
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const safe = (s, n = 40) => clean(s, n).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'x';
const p2 = (n) => String(n).padStart(2, '0');
// อารมณ์ภาษาไทย → แท็กเสียงของ v3 (พิมพ์แท็กอังกฤษเองในวงเล็บ [ ] ก็ได้)
const TONE = [[/กระซิบ/, 'whispers'], [/โกรธ|โมโห|ฉุน/, 'angry'], [/เศร้า|เสียใจ/, 'sad'], [/ร้องไห้|สะอื้น/, 'crying'], [/หัวเราะ|ขำ/, 'laughs'], [/ตกใจ|ประหลาดใจ/, 'surprised'],
  [/ตื่นเต้น|ดีใจ/, 'excited'], [/กลัว|หวาดกลัว/, 'scared'], [/ตะโกน|ตวาด/, 'shouting'], [/ถอนหายใจ/, 'sighs'], [/ประชด|เหน็บ/, 'sarcastic'], [/อ่อนโยน|นุ่มนวล/, 'softly'], [/เหนื่อย/, 'tired'], [/ลังเล/, 'hesitant'], [/ขี้เล่น|แซว/, 'playfully'], [/เย็นชา/, 'coldly'], [/หงุดหงิด|รำคาญ/, 'annoyed'], [/เขิน|อาย/, 'shy'], [/จริงจัง/, 'serious'], [/อ้อน|ออดอ้อน/, 'sweetly'], [/เมา/, 'drunk'], [/ง่วง/, 'sleepy'], [/ตื่นตระหนก|ลนลาน/, 'panicked'], [/สงสัย/, 'curious'], [/ลึกลับ|หลอน|ขนลุก|น่ากลัว/, 'mysteriously'], [/เบาลง|แผ่ว/, 'quietly'], [/สั่น|ประหม่า/, 'nervously'], [/ช้าๆ|ค่อยๆ/, 'slowly']];
export function toneTags(tone) {
  const t = clean(tone, 120); if (!t) return '';
  const own = t.match(/\[[a-z][a-z \-']{1,30}\]/gi); if (own) return own.slice(0, 3).join(' ');
  const tags = TONE.filter(([re]) => re.test(t)).map(([, x]) => `[${x}]`);
  return tags.slice(0, 2).join(' ');
}

export function registerScriptVoice(app, { q, auth, wrap, log, DATA_DIR }) {
  const DIR = path.join(DATA_DIR, 'script-audio');
  fs.mkdirSync(DIR, { recursive: true });
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => {
    if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'ระบบเสียง ElevenLabs เปิดให้เฉพาะแอดมิน' });
    if (!KEY()) return res.status(503).json({ error: 'ยังไม่ได้ใส่คีย์ ElevenLabs (ตั้งตอนติดตั้ง: SET_MCRICH_VOICE=1)' });
    return fn(req, res);
  });
  const el = async (p, init = {}) => {
    const r = await fetch(`${URL0()}${p}`, { ...init, headers: { 'xi-api-key': KEY(), ...(init.headers || {}) }, signal: AbortSignal.timeout(init.timeout || 30000) });
    return r;
  };
  const own = async (uid, id) => (await q("SELECT id, title, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [id, uid])).rows[0];
  const fileOf = (itemId, f) => (/^[\w-]+\.mp3$/.test(f || '') ? path.join(DIR, String(Number(itemId)), f) : null);

  // ลบไฟล์เก่าเกิน 30 วัน (เช็กทุก 6 ชม.)
  const sweep = () => {
    const cut = Date.now() - KEEP_DAYS * 864e5;
    for (const d of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) {
      const dd = path.join(DIR, d);
      try { for (const f of fs.readdirSync(dd)) { const p = path.join(dd, f); if (fs.statSync(p).mtimeMs < cut) fs.rmSync(p, { force: true }); } if (!fs.readdirSync(dd).length) fs.rmdirSync(dd); } catch {}
    }
  };
  setTimeout(sweep, 60e3); setInterval(sweep, 6 * 3600e3).unref?.();

  app.get('/api/script-voice/status', auth, wrap(async (req, res) => {
    const ok = await isAdmin(req.uid);
    res.json({ enabled: ok && !!KEY(), admin: ok, key: !!KEY(), model: MODEL(), keepDays: KEEP_DAYS });
  }));
  app.get('/api/script-voice/voices', auth, admin(async (_req, res) => {
    let voices = [];
    let r = await el('/v2/voices?page_size=100&include_total_count=false');
    if (r.ok) voices = (await r.json()).voices || [];
    else { r = await el('/v1/voices'); if (!r.ok) return res.status(502).json({ error: `ElevenLabs ${r.status}` }); voices = (await r.json()).voices || []; }
    let sub = null;
    try { const s = await el('/v1/user/subscription'); if (s.ok) { const j = await s.json(); sub = { used: j.character_count, limit: j.character_limit, reset: j.next_character_count_reset_unix, tier: j.tier || '' }; } } catch {}
    const paid = !!sub && sub.tier && sub.tier !== 'free';
    // แสดงเฉพาะเสียงภาษาไทย · แพ็กเสียเงินใช้ได้ทุกเสียง (รวมเสียงจากคลัง) · แพ็กฟรีใช้ได้เฉพาะเสียงที่ออกแบบเอง/โคลนเอง
    res.json({ voices: voices.filter(isThaiVoice).map((v) => ({ id: v.voice_id, name: v.name, category: v.category || '', lang: v.labels?.language || '', gender: v.labels?.gender || '', preview: /^https:\/\//.test(v.preview_url || '') ? v.preview_url : '',
      usable: paid || v.category === 'generated' || (v.category === 'cloned' && v.is_owner !== false && !v.sharing?.original_voice_id),
      th: true })).sort((a, b) => a.name.localeCompare(b.name, 'th')), sub });
  }));
  // คลังเสียงไทย (Voice Library): ค้นเสียงภาษาไทย แล้วเพิ่มเข้า "เสียงของฉัน" เพื่อใช้กับตัวละคร
  app.get('/api/script-voice/library', auth, admin(async (req, res) => {
    const qs = new URLSearchParams({ language: 'th', page_size: '40', page: String(Math.max(0, Math.min(20, Number(req.query.page) || 0))) });
    if (['male', 'female'].includes(req.query.gender)) qs.set('gender', req.query.gender);
    if (req.query.search) qs.set('search', clean(req.query.search, 60));
    const r = await el(`/v1/shared-voices?${qs}`);
    if (!r.ok) return res.status(502).json({ error: `ElevenLabs ${r.status}` });
    const j = await r.json();
    res.json({ more: !!j.has_more, voices: (j.voices || []).map((v) => ({ owner: v.public_owner_id, id: v.voice_id, name: clean(v.name, 60), gender: v.gender || '', age: v.age || '', accent: v.accent || '', desc: clean(v.description, 160), use: v.use_case || '', preview: /^https:\/\//.test(v.preview_url || '') ? v.preview_url : '' })) });
  }));
  app.post('/api/script-voice/library/add', auth, admin(async (req, res) => {
    const b = req.body || {};
    const owner = clean(b.owner, 100), id = clean(b.id, 60), name = clean(b.name, 60) || 'Thai voice';
    if (!/^[\w-]{6,100}$/.test(owner) || !/^[\w-]{6,60}$/.test(id)) return res.status(400).json({ error: 'ข้อมูลเสียงไม่ถูกต้อง' });
    const r = await el(`/v1/voices/add/${encodeURIComponent(owner)}/${encodeURIComponent(id)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ new_name: /[\u0E00-\u0E7F]|thai/i.test(name) ? name : `${name} (ไทย)`.slice(0, 60) }) }); // ให้รู้ว่าเป็นเสียงไทยเสมอ
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = j.detail?.message || j.detail?.status || ''; return res.status(502).json({ error: `เพิ่มเสียงไม่สำเร็จ (ElevenLabs ${r.status}${m ? `: ${String(m).slice(0, 120)}` : ''})` }); }
    refreshElVoices(true); // เสียงพรีเมียมในหน้าสร้างคลิป/รีวิวอวตารอัปเดตทันที
    res.json({ voiceId: j.voice_id || id });
  }));
  // ออกแบบเสียงไทยเอง (Voice Design · ใช้ได้กับแพ็กเกจฟรี): คำอธิบาย → ตัวอย่าง 2–3 เสียง → เลือกบันทึกเป็นเสียงของฉัน
  const DES = path.join(DIR, '_design');
  const DESIGN_TEXT = 'สวัสดีค่ะ วันนี้อากาศดีมากเลยนะ เดี๋ยวเราไปหาอะไรอร่อยๆ กินกันดีไหม ถ้าไปช้าเดี๋ยวคนเยอะ ต้องรอคิวนานแน่ๆ เลย รีบไปกันเถอะ';
  const DESIGN_TEXT_M = 'สวัสดีครับ วันนี้อากาศดีมากเลยนะ เดี๋ยวเราไปหาอะไรอร่อยๆ กินกันดีไหม ถ้าไปช้าเดี๋ยวคนเยอะ ต้องรอคิวนานแน่ๆ เลย รีบไปกันเถอะครับ';
  app.post('/api/script-voice/design', auth, admin(async (req, res) => {
    const b = req.body || {};
    const g = { male: 'male', female: 'female' }[b.gender] || 'female';
    const age = { child: 'a child (about 8-12 years old)', young: 'a young adult (about 20 years old)', adult: 'an adult (about 35 years old)', old: 'an elderly person (about 65 years old)' }[b.age] || 'a young adult';
    const extra = clean(b.desc, 400);
    const desc = `A native Thai ${g} voice of ${age}, speaking natural, clear Central Thai with a fluent native accent.${extra ? ` Character and tone: ${extra}` : ''}`.slice(0, 1000);
    const r = await el('/v1/text-to-voice/design?output_format=mp3_44100_128', { method: 'POST', headers: { 'content-type': 'application/json' }, timeout: 120000,
      body: JSON.stringify({ voice_description: desc, model_id: 'eleven_ttv_v3', text: g === 'male' ? DESIGN_TEXT_M : DESIGN_TEXT }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = j.detail?.message || j.detail?.status || ''; log('voice design fail', r.status, String(m).slice(0, 160)); return res.status(502).json({ error: `ออกแบบเสียงไม่สำเร็จ (ElevenLabs ${r.status}${m ? `: ${String(m).slice(0, 120)}` : ''})` }); }
    fs.mkdirSync(DES, { recursive: true });
    const previews = (j.previews || []).slice(0, 3).map((pv) => {
      const id = String(pv.generated_voice_id || '').replace(/[^\w-]/g, '').slice(0, 80);
      if (!id || !pv.audio_base_64) return null;
      fs.writeFileSync(path.join(DES, `${id}.mp3`), Buffer.from(pv.audio_base_64, 'base64'));
      return { gid: id, url: `api/script-voice/design/${id}.mp3` };
    }).filter(Boolean);
    if (!previews.length) return res.status(502).json({ error: 'ElevenLabs ไม่ส่งตัวอย่างเสียงกลับมา ลองใหม่' });
    res.json({ previews, desc });
  }));
  app.get('/api/script-voice/design/:f', auth, admin(async (req, res) => {
    const m = /^([\w-]{4,80})\.mp3$/.exec(req.params.f || ''); const f = m && path.join(DES, `${m[1]}.mp3`);
    if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ตัวอย่างหมดอายุ' });
    res.setHeader('content-type', 'audio/mpeg'); fs.createReadStream(f).pipe(res);
  }));
  app.post('/api/script-voice/design/save', auth, admin(async (req, res) => {
    const b = req.body || {};
    const gid = clean(b.gid, 80); if (!/^[\w-]{4,80}$/.test(gid)) return res.status(400).json({ error: 'เลือกตัวอย่างเสียงก่อน' });
    const r = await el('/v1/text-to-voice', { method: 'POST', headers: { 'content-type': 'application/json' }, timeout: 60000,
      body: JSON.stringify({ voice_name: clean(b.name, 60) || 'Thai voice', voice_description: clean(b.desc, 1000) || 'Native Thai voice', generated_voice_id: gid }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = j.detail?.message || j.detail?.status || ''; return res.status(502).json({ error: `บันทึกเสียงไม่สำเร็จ (ElevenLabs ${r.status}${m ? `: ${String(m).slice(0, 120)}` : ''})` }); }
    fs.rm(path.join(DES, `${gid}.mp3`), { force: true }, () => {});
    refreshElVoices(true);
    res.json({ voiceId: j.voice_id });
  }));
  // ลองเสียงไทย: สร้างประโยคตัวอย่างสั้นๆ ครั้งเดียวต่อเสียง แล้วเก็บไว้ฟังซ้ำ (ไม่เสียเครดิตซ้ำ)
  const SAMPLE = 'สวัสดีค่ะ นี่คือเสียงตัวอย่างภาษาไทย ฟังแล้วชอบไหมคะ';
  const sampleFile = (id) => path.join(DIR, '_samples', `${id}.mp3`);
  app.post('/api/script-voice/sample', auth, admin(async (req, res) => {
    const id = clean(req.body?.voiceId, 60);
    if (!/^[\w-]{6,60}$/.test(id)) return res.status(400).json({ error: 'เลือกเสียงก่อน' });
    const f = sampleFile(id);
    if (!fs.existsSync(f)) {
      const o = await elTts(id, SAMPLE, { base: MODEL() });
      if (!o.res.ok) return res.status(502).json({ error: `ElevenLabs ${o.res.status}${o.msg ? `: ${String(o.msg).slice(0, 120)}` : ''}` });
      const buf = Buffer.from(await o.res.arrayBuffer());
      if (buf.length < 500) return res.status(502).json({ error: 'ElevenLabs ส่งเสียงว่างกลับมา' });
      fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf);
    }
    res.json({ url: `api/script-voice/sample/${id}.mp3?v=${Math.round(fs.statSync(f).mtimeMs)}` });
  }));
  app.get('/api/script-voice/sample/:f', auth, admin(async (req, res) => {
    const m = /^([\w-]{6,60})\.mp3$/.exec(req.params.f || ''); const f = m && sampleFile(m[1]);
    if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ยังไม่มีเสียงตัวอย่าง' });
    res.setHeader('content-type', 'audio/mpeg'); fs.createReadStream(f).pipe(res);
  }));
  // สร้างเสียง 1 บรรทัด
  app.post('/api/script-voice/tts', auth, admin(async (req, res) => {
    const b = req.body || {};
    const it = await own(req.uid, b.itemId);
    if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const voiceId = clean(b.voiceId, 60);
    if (!/^[\w-]{6,60}$/.test(voiceId)) return res.status(400).json({ error: 'ตัวละครนี้ยังไม่ได้เลือกเสียง ElevenLabs' });
    const text = clean(b.text, 4000);
    if (!text) return res.status(400).json({ error: 'บรรทัดนี้ยังไม่มีบทพูด' });
    const lineId = clean(b.lineId, 20).replace(/[^\w-]/g, '') || 'x';
    const tags = toneTags(b.tone);
    const input = tags ? `${tags} ${text}` : text;
    const o = await elTts(voiceId, input, { base: MODEL() }); const r = o.res;
    if (!r.ok) {
      const j = o.json || {};
      if (/library voices/i.test(JSON.stringify(j))) return res.status(402).json({ error: 'เสียงนี้มาจาก Voice Library ใช้ผ่าน API ได้เฉพาะแพ็กเกจเสียเงิน (Starter ขึ้นไป) · เปลี่ยนเป็นเสียง Default หรือเสียงที่โคลนเอง' });
      const m = j.detail?.message || j.detail?.status || (typeof j.detail === 'string' ? j.detail : '') || '';
      log('script tts fail', r.status, String(m).slice(0, 160));
      return res.status(502).json({ error: `ElevenLabs ${r.status}${/quota|credit/i.test(m) ? ': เครดิตไม่พอ' : m ? `: ${String(m).slice(0, 120)}` : ''}` });
    }
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 500) return res.status(502).json({ error: 'ElevenLabs ส่งเสียงว่างกลับมา ลองใหม่' });
    const d = path.join(DIR, String(it.id)); fs.mkdirSync(d, { recursive: true });
    const f = `${lineId}-${crypto.randomBytes(4).toString('hex')}.mp3`;
    fs.writeFileSync(path.join(d, f), buf);
    if (b.oldFile && b.oldFile !== f) { const o = fileOf(it.id, b.oldFile); if (o) { const base = path.basename(o, '.mp3'); for (const x of fs.readdirSync(d)) if (x === `${base}.mp3` || x.startsWith(`${base}-x`)) fs.rm(path.join(d, x), { force: true }, () => {}); } }
    res.json({ audio: { f, at: Date.now(), chars: [...input].length, tags, v: voiceId } });
  }));
  // 🌫️ เสียงบรรยากาศของฉากย่อย: ElevenLabs Sound Effects (วนต่อกันลื่น 30 วิ) · บันทึก B.amb ลงบท · ตอนต่อคลิปจะวนใต้ทั้งฉากย่อย
  app.post('/api/script-voice/amb', auth, admin(async (req, res) => {
    const b = req.body || {};
    const it = await own(req.uid, b.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    // พิมพ์ไทยได้: แปลเป็นคำบรรยายเสียงภาษาอังกฤษด้วย Gemini ก่อนส่ง ElevenLabs (เก็บข้อความไทยของพี่ไว้ในบทตามเดิม)
    const text = clean(String(b.text || '').replace(/\s{2,}/g, ' '), 300);
    if (text.replace(/[\s\d.,]/g, '').length < 2) return res.status(400).json({ error: 'เขียนเสียงบรรยากาศก่อน เช่น ร้านเหล้าตอนกลางคืน คนคุยกันเบาๆ มีเพลงไทยเบาๆ' });
    let en = text;
    if (/[\u0E00-\u0E7F]/.test(text)) {
      try {
        const { gpost, findText, TEXT_MODEL_ID } = await import('./create.mjs');
        const j = await gpost(`${(process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '')}/v1beta/models/${TEXT_MODEL_ID || 'gemini-flash-latest'}:generateContent`, {
          contents: [{ role: 'user', parts: [{ text: `Turn this Thai description of a background ambience into one short English sound-effect prompt (max 25 words) for an AI sound generator. Describe only sounds (room tone, crowd murmur, glasses, rain, traffic, music style and volume). No song titles, no artist names, no lyrics, no speech words. Reply with the prompt only.\n\nThai: ${text}` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 120 } }, 30000);
        en = clean(findText(j?.candidates?.[0]?.content).replace(/^["'\s]+|["'\s]+$/g, ''), 300);
      } catch (e) { const { sysAiErr } = await import('./create.mjs'); return res.status(502).json({ error: sysAiErr(e) || `แปลข้อความเป็นอังกฤษไม่สำเร็จ ลองใหม่ หรือพิมพ์อังกฤษเอง (${clean(e.message, 80)})` }); }
      if (en.length < 4 || /[\u0E00-\u0E7F]/.test(en)) return res.status(502).json({ error: 'แปลข้อความเป็นอังกฤษไม่สำเร็จ ลองใหม่ หรือพิมพ์อังกฤษเอง' });
    }
    const music = /music|song|guitar|band|melody/i.test(en);
    let B = null; for (const E of it.data?.eps || []) for (const S of E.scenes || []) for (const x of S.subs || []) if (x.id === String(b.subId || '')) B = x;
    if (!B) return res.status(404).json({ error: 'ไม่พบฉากย่อย' });
    const r = await el('/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'audio/mpeg' }, timeout: 120000,
      body: JSON.stringify({ text: `${en}. Continuous ambient background loop, ${music ? 'no singing, no lyrics, no clear speech' : 'no voices, no music'}.`, loop: true, duration_seconds: 30, prompt_influence: 0.5, model_id: process.env.ELEVENLABS_SFX_MODEL || 'eleven_text_to_sound_v2' }) });
    if (!r.ok) {
      const j = await r.json().catch(() => ({})); const m = j.detail?.message || j.detail?.status || (typeof j.detail === 'string' ? j.detail : '') || '';
      log('amb sfx fail', r.status, String(m).slice(0, 160));
      return res.status(502).json({ error: `ElevenLabs ${r.status}${/quota|credit/i.test(m) ? ': เครดิตไม่พอ' : m ? `: ${String(m).slice(0, 120)}` : ''}` });
    }
    const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 500) return res.status(502).json({ error: 'ElevenLabs ส่งเสียงว่างกลับมา ลองใหม่' });
    const d = path.join(DIR, String(it.id)); fs.mkdirSync(d, { recursive: true });
    const f = `amb-${clean(B.id, 20).replace(/[^\w-]/g, '')}-${crypto.randomBytes(4).toString('hex')}.mp3`; fs.writeFileSync(path.join(d, f), buf);
    // เขียนลงบทล่าสุด (กันทับงานอื่นที่เพิ่งบันทึก)
    const cur = (await q('SELECT data FROM prompt_items WHERE id=$1 AND user_id=$2', [it.id, req.uid])).rows[0]?.data || it.data;
    let old = '';
    for (const E of cur.eps || []) for (const S of E.scenes || []) for (const x of S.subs || []) if (x.id === B.id) { old = x.amb?.f || ''; x.amb = { text, en: en !== text ? en : undefined, f, lvl: ['low', 'mid', 'high'].includes(b.lvl) ? b.lvl : x.amb?.lvl || 'mid', at: Date.now() }; B = x; }
    await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, req.uid, cur]);
    if (old && old !== f) { const o = fileOf(it.id, old); if (o) fs.rm(o, { force: true }, () => {}); }
    res.json({ amb: B.amb });
  }));
  app.get('/api/script-voice/audio/:id/:f', auth, admin(async (req, res) => {
    const it = await own(req.uid, req.params.id);
    const p = it && fileOf(it.id, req.params.f);
    if (!p || !fs.existsSync(p)) return res.status(404).json({ error: 'ไฟล์เสียงหมดอายุหรือถูกลบแล้ว' });
    let f = p;
    try { f = await speedFile(p, req.query.sp); } catch (e) { log('speed fail', String(e.message).slice(0, 120)); }
    res.setHeader('content-type', 'audio/mpeg'); res.setHeader('cache-control', 'private, max-age=86400');
    fs.createReadStream(f).pipe(res);
  }));
  // ZIP: ?ep=0&sc=1 (ไม่ใส่ = ทั้งเรื่อง) · โฟลเดอร์ เรื่อง/EP01/ฉาก01/ภาพ01/01_ชื่อ.mp3 + script.txt
  app.get('/api/script-voice/zip/:id', auth, admin(async (req, res) => {
    const it = await own(req.uid, req.params.id);
    if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const D = it.data || {}; const cast = new Map((D.cast || []).map((c) => [c.id, c]));
    const epSel = req.query.ep !== undefined && req.query.ep !== '' ? Number(req.query.ep) : null;
    const scSel = req.query.sc !== undefined && req.query.sc !== '' ? Number(req.query.sc) : null;
    // มีรหัสเรื่อง → ใช้ชื่อไฟล์ชุดเดียวกับ Drive / ComfyUI (series/<code>/s01/e03/sc02/sub01/<รหัสบรรทัด>.mp3)
    const code = storyCode(D);
    const root = code ? `series/${code}/s${p2(seasonNo(D))}` : safe(it.title, 60);
    const files = []; const jobs = []; const txt = [`${it.title}`, ''];
    let missing = 0;
    (D.eps || []).forEach((E, ei) => {
      if (epSel != null && ei !== epSel) return;
      txt.push(`===== EP${p2(ei + 1)} ${E.title || ''} =====`);
      (E.scenes || []).forEach((S, si) => {
        if (scSel != null && si !== scSel) return;
        txt.push(`--- ฉาก${p2(si + 1)} ${S.title || ''} ---`);
        (S.subs || []).forEach((B, bi) => {
          txt.push(`[ฉากย่อย${p2(bi + 1)}] ${B.title || ''}`);
          (B.lines || []).forEach((L, li) => {
            const who = L.c === '_nar' ? 'บรรยาย' : cast.get(L.c)?.name || 'ไม่ระบุ';
            const rel = code ? `${subDir(D, ei, si, bi)}/${lineCode(D, ei, si, bi, li, castSlug(D, L.c))}.mp3`
              : `${root}/EP${p2(ei + 1)}/ฉาก${p2(si + 1)}/ฉากย่อย${p2(bi + 1)}/${p2(li + 1)}_${safe(who, 30)}.mp3`;
            const p = L.audio?.f && fileOf(it.id, L.audio.f);
            const has = p && fs.existsSync(p);
            const sp = lineSpeed(D, L);
            if (has) jobs.push(speedFile(p, sp).catch(() => p).then((f) => files.push({ name: rel, data: fs.readFileSync(f) }))); else if (L.text) missing++;
            txt.push(`${ei + 1}-${si + 1}-${bi + 1}-${p2(li + 1)} ${who}${L.tone ? ` (${L.tone})` : ''}${sp !== 1 ? ` [x${sp}]` : ''}: ${L.text || ''}${has ? `  → ${rel.slice(root.length + 1)}` : '  (ยังไม่มีเสียง)'}`);
          });
        });
      });
      txt.push('');
    });
    await Promise.all(jobs);
    files.sort((a, b) => a.name.localeCompare(b.name));
    if (!files.length) return res.status(400).json({ error: 'ยังไม่มีไฟล์เสียงในส่วนที่เลือก (หรือหมดอายุ 30 วันแล้ว)' });
    files.push({ name: `${root}/script.txt`, data: Buffer.from(`﻿${txt.join('\r\n')}`, 'utf8') });
    const zip = makeZip(files);
    const fname = `${code ? `${code}-s${p2(seasonNo(D))}` : root}${epSel != null ? `_EP${p2(epSel + 1)}` : ''}${scSel != null ? `_ฉาก${p2(scSel + 1)}` : ''}.zip`;
    res.setHeader('content-type', 'application/zip');
    res.setHeader('content-disposition', `attachment; filename="script.zip"; filename*=UTF-8''${encodeURIComponent(fname)}`);
    res.setHeader('x-missing', String(missing));
    res.end(zip);
  }));
}
