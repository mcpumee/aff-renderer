// 🎞️ ต่อคลิปละคร (ffmpeg บนเซิร์ฟเวอร์ Mc Rich ไม่ใช้ pod)
// ฉากย่อย: คลิปพูดรายบรรทัดเรียงตามบท · บรรทัดบรรยาย = ภาพฉากซูมช้า + เสียง · บรรทัดที่ยังไม่มีคลิป = ภาพนิ่งชั่วคราว + เสียง (ร่าง)
// โหมดเล่าเรื่อง: บรรทัดบรรยาย = ภาพเคลื่อนไหว (ยืดช้า/ค้างภาพท้ายให้พอดีเสียง) + เสียงเฉพาะจุด (MMAudio) › ภาพช็อตซูมช้า › ภาพฉาก
// เสียงบรรยากาศของฉากย่อย (B.amb.f จาก ElevenLabs) วนใต้ทั้งฉากย่อย เบากว่าเสียงพูด และหรี่ลงเองตอนมีเสียงพูด
// EP: ต่อทุกฉากย่อย เฟดดำสั้นๆ ระหว่างฉากย่อย · ทุกไฟล์มีซับ .srt คู่กัน · ขึ้น Drive โฟลเดอร์เดียวกับเสียง/คลิป
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { storyCode, seasonNo, p2, castSlug } from './drama.mjs';
import { speedFile, lineSpeed } from './scriptvoice.mjs';
import { addHdSource, hdFileFor, hdState, fileVer } from './hd.mjs';
import { addWorkSource, safeName, DRIVE_ROOT } from './works.mjs';
import sharp from 'sharp';

export const W = 720, H = 1280, FPS = 25, FADE = 0.15;
export const AMB_LV = { low: -34, mid: -30, high: -26 }; // ความดังเสียงบรรยากาศ (LUFS) · เสียงพูดอยู่ที่ -16
export const subBase = (D, ei, si, bi) => `${storyCode(D)}-s${p2(seasonNo(D))}e${p2(ei + 1)}-sc${p2(si + 1)}-sub${p2(bi + 1)}`;
export const epBase = (D, ei) => `${storyCode(D)}-s${p2(seasonNo(D))}e${p2(ei + 1)}`;
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
const sh = (bin, args, timeout = 600000) => new Promise((ok, no) => execFile(bin, args, { timeout, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : ok(String(out)))));
const ff = (args, t) => sh('ffmpeg', ['-v', 'error', '-y', ...args], t);
async function probe(f) {
  const j = JSON.parse(await sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', f], 30000));
  return { dur: Number(j.format?.duration) || 0, audio: (j.streams || []).some((s) => s.codec_type === 'audio'), video: (j.streams || []).some((s) => s.codec_type === 'video') };
}
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart'];
const AF = 'aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11';
const FIT = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${FPS},format=yuv420p`;
// ภาพนิ่ง: เต็มจอ 9:16 ซูมเข้าช้าๆ
const KB = (frames) => `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='min(1+0.0006*on,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},trim=end_frame=${frames},setsar=1,format=yuv420p`;
const srtT = (s) => { const ms = Math.max(0, Math.round(s * 1000)); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${p2(h)}:${p2(m)}:${p2(sec)},${String(ms % 1000).padStart(3, '0')}`; };
// 🎬 การ์ดเปิดตอน (27 ธ.ค.): ชื่อเรื่อง · EP n/ทั้งหมด · ชื่อตอน บนภาพปกเดียวกันทุก EP (D.series)
export const CARD_SEC = 3;
export const seriesOf = (D, it) => { const S = D?.series || {}; return { on: S.on !== false && !!String(S.title || '').trim(), title: String(S.title || it?.title || '').trim(), total: Math.max(0, Math.round(Number(S.total) || 0)), poster: S.poster || null, eps: S.eps || {} }; };
export const cardText = (D, it, ei) => { const S = seriesOf(D, it); const E = (D?.eps || [])[ei] || {}; const tot = S.total || (D?.eps || []).length || 1;
  return { title: S.title, ep: `EP ${ei + 1}/${Math.max(tot, ei + 1)}`, name: String(S.eps[E.id] ?? E.title ?? '').trim() }; };
const xmlE = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// ตัดบรรทัดยาว (นับตัวอักษรที่กินที่ ไม่นับสระบน/ล่าง)
const wrapTh = (t, max) => { const vis = (x) => x.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length; const words = String(t).split(/(\s+)/); const out = []; let cur = '';
  for (const w of words) { if (vis(cur + w) > max && cur.trim()) { out.push(cur.trim()); cur = w.trimStart(); } else cur += w; } if (cur.trim()) out.push(cur.trim());
  return out.flatMap((l) => { const r = []; let x = l; while (vis(x) > max) { let k = max; while (k < x.length && /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(x[k])) k++; r.push(x.slice(0, k)); x = x.slice(k); } r.push(x); return r; }).slice(0, 3); };
export async function cardJpg(poster, txt, w, h, out) {
  const base = poster && fs.existsSync(poster) ? sharp(poster).rotate().resize(w, h, { fit: 'cover', position: 'attention' }) : sharp({ create: { width: w, height: h, channels: 3, background: '#0b0b10' } });
  const u = w / 720; const fam = 'Kanit, Prompt, Sarabun, Noto Sans Thai, Garuda, Loma, sans-serif';
  const T = wrapTh(txt.title, 16); const N = txt.name ? wrapTh(`ตอน ${txt.name}`, 22) : [];
  const fsT = Math.round(64 * u), fsE = Math.round(40 * u), fsN = Math.round(44 * u), gap = Math.round(18 * u);
  const blockH = T.length * fsT * 1.25 + gap + fsE * 1.3 + (N.length ? gap + N.length * fsN * 1.3 : 0); let y = Math.round(h * 0.80 - blockH);
  const line = (t, size, weight, fill, yy) => `<text x="${w / 2}" y="${yy}" text-anchor="middle" font-family="${fam}" font-weight="${weight}" font-size="${size}" fill="${fill}" filter="url(#s)">${xmlE(t)}</text>`;
  const parts = []; for (const t of T) { y += fsT * 1.1; parts.push(line(t, fsT, 800, '#ffffff', y)); y += fsT * 0.15; }
  y += gap + fsE; const pw = Math.round(fsE * 4.2), ph = Math.round(fsE * 1.5);
  parts.push(`<rect x="${(w - pw) / 2}" y="${y - fsE * 1.08}" width="${pw}" height="${ph}" rx="${ph / 2}" fill="#e11d48"/>`, line(txt.ep, fsE, 700, '#ffffff', y));
  y += fsE * 0.3; for (const t of N) { y += gap * 0.6 + fsN; parts.push(line(t, fsN, 600, '#fde68a', y)); }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/></linearGradient><filter id="s" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="${Math.max(1, 3 * u)}" stdDeviation="${4 * u}" flood-color="#000" flood-opacity="0.8"/></filter></defs><rect width="${w}" height="${h}" fill="url(#g)"/>${parts.join('')}</svg>`;
  await base.composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 90 }).toFile(out); return out;
}
export const srtOf = (cues) => `${cues.map((c, i) => `${i + 1}\n${srtT(c.a)} --> ${srtT(c.b)}\n${c.t}`).join('\n\n')}\n`;

export function registerAssemble(app, { q, auth, wrap, log, DATA_DIR, drama, notify = null, link = '' }) {
  const ROOT = path.join(DATA_DIR, 'assemble'); const SEG = path.join(ROOT, '_seg'); const TMP = path.join(ROOT, '_tmp');
  for (const d of [ROOT, SEG, TMP]) fs.mkdirSync(d, { recursive: true });
  const dirOf = (itemId) => path.join(ROOT, String(Number(itemId)));
  const metaF = (itemId, key) => path.join(dirOf(itemId), `${key}.json`);
  const JOBS = path.join(DATA_DIR, 'comfy', 'jobs'); const OUT = path.join(DATA_DIR, 'comfy', 'out');
  const job = (id) => (/^[\w-]{4,40}$/.test(String(id || '')) ? readJ(path.join(JOBS, `${id}.json`)) : null);
  // ภาพปกเรื่อง = ภาพผลงานบน pod (job + ชื่อไฟล์) ที่พี่เลือก · ใช้ซ้ำทุก EP
  const posterFile = (P) => { if (!P?.job || !/^[\w.-]+$/.test(String(P.f || ''))) return null; const j = job(P.job); const f = j && path.join(OUT, j.id, P.f); return f && fs.existsSync(f) ? f : null; };
  const tail = () => { const n = Number(readJ(path.join(DATA_DIR, 'comfy', 'config.json'), {})?.tail); return Number.isFinite(n) ? Math.max(0, Math.min(1.5, n)) : 0.6; };
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เฉพาะแอดมิน' }); return fn(req, res); });
  const getItem = async (uid, itemId) => (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [itemId, uid])).rows[0];
  // ⬆️ HD คลิปฉากย่อย (แบบ ก.: ทำ HD ทีละฉากย่อย → ต่อ EP ใช้ไฟล์ HD ให้เอง)
  addHdSource('sub', async (uid, id, key) => {
    if (!/^[\w-]{1,40}$/.test(key)) return null; const it = await getItem(uid, id); if (!it) return null;
    let label = 'ฉากย่อย'; for (const [ei, E] of (it.data?.eps || []).entries()) for (const [si, S] of (E.scenes || []).entries()) for (const [bi, B] of (S.subs || []).entries()) if (B.id === key) label = `${E.title || `EP${ei + 1}`} ฉาก ${si + 1}.${bi + 1}`;
    return { file: path.join(dirOf(it.id), `sub-${key}.mp4`), label, ver: readJ(metaF(it.id, `sub-${key}`), {})?.ver || '' };
  });
  const findSub = (D, subId) => { for (const [ei, E] of (D.eps || []).entries()) for (const [si, S] of (E.scenes || []).entries()) for (const [bi, B] of (S.subs || []).entries()) if (B.id === subId) return { E, S, B, ei, si, bi }; return null; };
  const stamp = (f) => { try { return `${f}@${fs.statSync(f).mtimeMs}`; } catch { return f; } };

  // ---- แผนฉากย่อย: ชิ้นส่วนรายบรรทัด ----
  function subPlan(uid, it, at) {
    const D = it.data || {}; const { B } = at; const segs = []; const warn = []; let draft = false;
    const loc = B.loc?.slug ? drama?.locFor?.(uid, String(B.loc.slug), String(B.loc.id || '')) : null;
    const chars = new Map((drama?.charList?.(uid) || []).map((m) => [m.slug, m]));
    // ช็อตแทรกสินค้าหลังบรรทัด: คลิปสินค้า (หมุนรอบ/ถ่ายจริง) › ภาพต้นแบบซูมช้า · ไม่มีเสียงพูด
    const addIns = (L, n) => {
      if (!L.ins?.slug) return; const slug = String(L.ins.slug); const sec = Math.max(1, Math.min(6, Number(L.ins.sec) || 2.5));
      const spin = drama?.propAsset?.(uid, slug, 'spin'); const img = spin ? null : drama?.propFor?.(uid, slug, '')?.file;
      if (!spin && !img) { warn.push(`บรรทัด ${n}: สินค้า ${slug} ยังไม่มีภาพหรือคลิป (ข้ามช็อตแทรก)`); return; }
      segs.push({ kind: 'ins', n, file: spin?.file || null, img, sec, text: '', key: { k: 'ins', f: stamp(spin?.file || img), sec } });
    };
    // 🚶 ช็อตเชื่อมฉาก (ต้นฉากย่อย · เงียบ มีแค่เสียงบรรยากาศ): คลิปภาพเคลื่อนไหว › ภาพที่เลือกซูมช้า
    if (B.bridge && B.bridge.on !== false) {
      const br = B.bridge; const sec = Math.max(1.5, Math.min(6, Number(br.sec) || 3));
      const cj = br.clip ? job(br.clip) : null; const co = cj?.status === 'done' ? (cj.outputs || []).find((o) => o.kind === 'video') : null;
      const cf = co && path.join(OUT, cj.id, co.f); const sj = br.shot?.job ? job(br.shot.job) : null; const sf = sj && /^[\w.-]+$/.test(String(br.shot.f || '')) ? path.join(OUT, sj.id, br.shot.f) : null;
      if (cf && fs.existsSync(cf)) segs.push({ kind: 'bridge', n: 0, file: cf, sec, text: '', key: { k: 'bridge', f: stamp(cf), sec } });
      else if (sf && fs.existsSync(sf)) { segs.push({ kind: 'bridge', n: 0, img: sf, sec, text: '', key: { k: 'bridge', i: stamp(sf), sec } }); if (br.clip && cj?.status !== 'error') warn.push('ช็อตเชื่อม: ภาพเคลื่อนไหวยังไม่เสร็จ (ใช้ภาพนิ่งซูมช้าไปก่อน)'); }
      else if (String(br.img || '').trim()) warn.push('ช็อตเชื่อม: ยังไม่ได้เลือกภาพ (ข้ามไปก่อน)');
    }
    for (const [li, L] of (B.lines || []).entries()) {
      const text = String(L.text || '').trim(); if (!text) continue;
      const n = li + 1; const nar = !L.c || L.c === '_nar';
      const aSrc = L.audio?.f && /^[\w-]+\.mp3$/.test(L.audio.f) ? path.join(DATA_DIR, 'script-audio', String(it.id), L.audio.f) : null;
      if (!aSrc || !fs.existsSync(aSrc)) { warn.push(`บรรทัด ${n} ไม่มีเสียง (ข้าม)`); draft = true; continue; }
      if (L.stale) warn.push(`บรรทัด ${n} แก้บทหลังสร้างเสียง (ใช้เสียงเดิม)`);
      const who = nar ? '' : (D.cast || []).find((c) => c.id === L.c)?.name || '';
      const cj = L.clip?.job ? job(L.clip.job) : null; const co = cj?.status === 'done' ? (cj.outputs || []).find((o) => o.kind === 'video') : null;
      const cf = co && path.join(OUT, cj.id, co.f);
      // 🎭 บรรทัดที่สองของคู่เข้าเฟรมรวม: อยู่ในคลิปเดียวกับบรรทัดก่อนหน้าแล้ว → ข้าม (ถ้าคลิปคู่ยังไม่เสร็จ ใช้แบบแยกตามปกติ)
      const prevL = (B.lines || [])[li - 1];
      if (L.clip?.cover && prevL?.id === L.clip.cover && prevL.clip?.pair === L.id && prevL.clip?.job === L.clip.job && cf && fs.existsSync(cf)) continue;
      const pairN = L.clip?.pair ? (B.lines || [])[li + 1] : null;
      if (pairN && pairN.id === L.clip.pair && pairN.clip?.job === L.clip.job && cf && fs.existsSync(cf)) {
        const bSrc = pairN.audio?.f && /^[\w-]+\.mp3$/.test(pairN.audio.f) ? path.join(DATA_DIR, 'script-audio', String(it.id), pairN.audio.f) : null;
        segs.push({ kind: 'clip', n, file: cf, audio: aSrc, speed: lineSpeed(D, L), text, who, text2: String(pairN.text || '').trim(), pairA: aSrc,
          key: { k: 'clip2', f: stamp(cf), a: L.audio.f, b: pairN.audio?.f || '', sp: lineSpeed(D, L), t: tail() } });
        addIns(pairN, n + 1); continue;
      }
      if (nar && cf && fs.existsSync(cf)) {
        // เสียงเฉพาะจุด: ไฟล์เสียง หรือวิดีโอที่มีเสียง จากงาน MMAudio
        const sj = L.clip?.sfx ? job(L.clip.sfx) : null; const so = sj?.status === 'done' ? (sj.outputs || []).find((o) => o.kind === 'audio') || (sj.outputs || []).find((o) => o.kind === 'video') : null;
        const sf = so && fs.existsSync(path.join(OUT, sj.id, so.f)) ? path.join(OUT, sj.id, so.f) : null;
        if (L.clip?.sfx && !sf && sj && sj.status !== 'error') warn.push(`บรรทัด ${n}: เสียงเฉพาะจุดยังไม่เสร็จ (ต่อแบบไม่มีไปก่อน)`);
        segs.push({ kind: 'motion', n, file: cf, sfx: sf, audio: aSrc, speed: lineSpeed(D, L), text, who: '', key: { k: 'motion', f: stamp(cf), s: sf ? stamp(sf) : '', a: L.audio.f, sp: lineSpeed(D, L), t: tail() } }); addIns(L, n); continue;
      }
      if (!nar && cf && fs.existsSync(cf)) { segs.push({ kind: 'clip', n, file: cf, audio: aSrc, speed: lineSpeed(D, L), text, who, key: { k: 'clip', f: stamp(cf), a: L.audio.f, sp: lineSpeed(D, L), t: tail() } }); addIns(L, n); continue; }
      if (!nar) { warn.push(`บรรทัด ${n} ยังไม่มีคลิป (ใช้ภาพนิ่งชั่วคราว)`); draft = true; }
      // ภาพนิ่ง: บรรยาย = ภาพฉาก · ตัวละคร = ภาพช็อต › ท่า ⭐ › ภาพฉาก
      let img = null;
      if (nar && L.clip?.shot) { const sj = job(L.clip.shot); const so = sj?.status === 'done' ? (sj.outputs || []).find((o) => o.kind === 'image') : null; if (so && fs.existsSync(path.join(OUT, sj.id, so.f))) img = path.join(OUT, sj.id, so.f); }
      if (!nar) {
        const sj = job(L.clip?.shot); const so = sj?.status === 'done' ? (sj.outputs || []).find((o) => o.kind === 'image') : null;
        if (so && fs.existsSync(path.join(OUT, sj.id, so.f))) img = path.join(OUT, sj.id, so.f);
        if (!img) { const slug = castSlug(D, L.c); const m = chars.get(slug); const p = (m?.poses || []).find((x) => x.id === m.main) ? m.main : L.pose; img = drama?.poseFor?.(uid, slug, p, { anim: true })?.file || null; }
      }
      if (!img && loc) img = loc.file;
      if (img && !fs.existsSync(img)) img = null;
      if (nar && !img) warn.push(`บรรทัด ${n} บรรยาย: ฉากย่อยยังไม่มีภาพฉาก (ใช้จอดำ)`);
      segs.push({ kind: 'still', n, img, audio: aSrc, speed: lineSpeed(D, L), text, who, key: { k: 'still', i: img ? stamp(img) : 'black', a: L.audio.f, sp: lineSpeed(D, L), t: tail() } });
      addIns(L, n);
    }
    const af = B.amb?.f && /^[\w-]+\.mp3$/.test(B.amb.f) ? path.join(DATA_DIR, 'script-audio', String(it.id), B.amb.f) : null;
    const amb = af && fs.existsSync(af) ? { file: af, lvl: AMB_LV[B.amb.lvl] ? B.amb.lvl : 'mid' } : null;
    if (B.amb?.f && !amb) warn.push('ไฟล์เสียงบรรยากาศหมดอายุ (สร้างใหม่ในแท็บเขียนเรื่อง)');
    const ver = crypto.createHash('sha1').update(JSON.stringify([W, H, FPS, segs.map((s) => s.key), amb ? [stamp(amb.file), amb.lvl] : 0])).digest('hex').slice(0, 16);
    return { segs, warn, draft, ver, amb };
  }

  async function renderSeg(s) {
    const h = crypto.createHash('sha1').update(JSON.stringify([W, H, FPS, s.key])).digest('hex').slice(0, 20);
    const out = path.join(SEG, `${h}.mp4`); if (fs.existsSync(out)) return out;
    const tmp = path.join(TMP, `${h}_${crypto.randomBytes(3).toString('hex')}`); fs.mkdirSync(tmp, { recursive: true });
    try {
      if (s.kind === 'bridge') {
        // เงียบ (เสียงบรรยากาศใส่ทีหลังทั้งฉากย่อย) · วิดีโอ: ยืดด้วยการค้างเฟรมท้ายให้ครบเวลา · ภาพ: ซูมช้า
        const part = path.join(tmp, 'p.mp4'); const sil = ['-f', 'lavfi', '-t', String(s.sec), '-i', 'anullsrc=r=48000:cl=stereo']; const frames = Math.ceil(s.sec * FPS);
        if (s.file) await ff(['-i', s.file, ...sil, '-filter_complex', `[0:v]${FIT},tpad=stop_mode=clone:stop_duration=${Math.ceil(s.sec + 1)},trim=duration=${s.sec},setpts=PTS-STARTPTS[v]`, '-map', '[v]', '-map', '1:a', '-t', String(s.sec), ...ENC, part]);
        else await ff(['-loop', '1', '-framerate', String(FPS), '-i', s.img, ...sil, '-filter_complex', `[0:v]${KB(frames)}[v]`, '-map', '[v]', '-map', '1:a', '-t', String(s.sec), ...ENC, part]);
        fs.renameSync(part, out); return out;
      }
      if (s.kind === 'ins') {
        const part = path.join(tmp, 'p.mp4'); const sil = ['-f', 'lavfi', '-t', String(s.sec), '-i', 'anullsrc=r=48000:cl=stereo'];
        const WP = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=white,setsar=1,fps=${FPS},format=yuv420p`;
        if (s.file) await ff(['-stream_loop', '-1', '-i', s.file, ...sil, '-filter_complex', `[0:v]${WP}[v]`, '-map', '[v]', '-map', '1:a', '-t', String(s.sec), ...ENC, part]);
        else { const frames = Math.ceil(s.sec * FPS); await ff(['-loop', '1', '-framerate', String(FPS), '-i', s.img, ...sil, '-filter_complex', `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=decrease,pad=${W * 2}:${H * 2}:(ow-iw)/2:(oh-ih)/2:color=white,zoompan=z='min(1+0.0008*on,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},trim=end_frame=${frames},setsar=1,format=yuv420p[v]`, '-map', '[v]', '-map', '1:a', '-t', String(s.sec), ...ENC, part]); }
        fs.renameSync(part, out); return out;
      }
      // เสียงตามความเร็วบรรทัด + ช่วงค้างท้าย
      const sped = await speedFile(s.audio, s.speed).catch(() => s.audio);
      const aud = path.join(tmp, 'a.wav'); const tl = tail();
      await ff(['-i', sped, '-af', `apad=pad_dur=${tl}`, '-ar', '48000', '-ac', '2', aud]);
      const adur = (await probe(aud)).dur || 1;
      const part = path.join(tmp, 'p.mp4');
      if (s.kind === 'motion') {
        // ภาพเคลื่อนไหวสั้นกว่าเสียง: ยืดช้าลงได้ถึง 1.6 เท่า แล้วค้างภาพสุดท้ายจนจบเสียง · เสียงเฉพาะจุดยืดตามภาพ เบากว่าเสียงเล่า
        const vd = (await probe(s.file)).dur || 1; const f = Math.min(1.6, Math.max(1, adur / vd));
        const vchain = `[0:v]setpts=${f.toFixed(4)}*PTS,${FIT},tpad=stop_mode=clone:stop_duration=${Math.ceil(adur + 1)},trim=duration=${adur.toFixed(3)},setpts=PTS-STARTPTS[v]`;
        if (s.sfx && (await probe(s.sfx)).audio) await ff(['-i', s.file, '-i', aud, '-i', s.sfx, '-filter_complex', `${vchain};[1:a]${AF}[n];[2:a]aresample=48000,aformat=channel_layouts=stereo,atempo=${(1 / f).toFixed(4)},volume=0.45,apad[x];[n][x]amix=inputs=2:duration=first:normalize=0[a]`, '-map', '[v]', '-map', '[a]', '-t', adur.toFixed(3), ...ENC, part]);
        else await ff(['-i', s.file, '-i', aud, '-filter_complex', `${vchain};[1:a]${AF}[a]`, '-map', '[v]', '-map', '[a]', '-t', adur.toFixed(3), ...ENC, part]);
      } else if (s.kind === 'clip') {
        const p = await probe(s.file);
        if (p.audio) await ff(['-i', s.file, '-filter_complex', `[0:v]${FIT}[v];[0:a]${AF}[a]`, '-map', '[v]', '-map', '[a]', ...ENC, part]);
        else await ff(['-i', s.file, '-i', aud, '-filter_complex', `[0:v]${FIT}[v];[1:a]${AF}[a]`, '-map', '[v]', '-map', '[a]', '-shortest', ...ENC, part]);
      } else {
        const frames = Math.max(1, Math.ceil(adur * FPS));
        const vin = s.img ? ['-loop', '1', '-framerate', String(FPS), '-i', s.img] : ['-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=${FPS}`];
        const vf = s.img ? KB(frames) : `setsar=1,format=yuv420p,trim=end_frame=${frames}`;
        await ff([...vin, '-i', aud, '-filter_complex', `[0:v]${vf}[v];[1:a]${AF}[a]`, '-map', '[v]', '-map', '[a]', '-t', adur.toFixed(3), ...ENC, part]);
      }
      fs.renameSync(part, out); return out;
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  async function concat(files, out) {
    const list = path.join(TMP, `l_${crypto.randomBytes(4).toString('hex')}.txt`);
    fs.writeFileSync(list, files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
    try { await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', `${out}.tmp.mp4`]); fs.renameSync(`${out}.tmp.mp4`, out); } finally { fs.rmSync(list, { force: true }); }
  }

  // เสียงบรรยากาศ: วนตลอดฉากย่อย · ปรับความดังเป็น LUFS (เสียงพูด -16) · หรี่ลงตอนมีเสียงพูด (sidechain) · เฟดเข้า/ออก
  async function ambMix(src, amb, dur, out) {
    const fo = Math.max(0, dur - 1.2).toFixed(3);
    await ff(['-i', src, '-stream_loop', '-1', '-i', amb.file, '-filter_complex',
      `[1:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=${AMB_LV[amb.lvl]}:TP=-6:LRA=11,atrim=duration=${dur.toFixed(3)},afade=t=in:d=1.2,afade=t=out:st=${fo}:d=1.2[am];[0:a]asplit=2[v][k];[am][k]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=600[ad];[v][ad]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]`,
      '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', '-t', dur.toFixed(3), `${out}.tmp.mp4`], 900000);
    fs.renameSync(`${out}.tmp.mp4`, out);
  }
  async function buildSub(uid, itemId, subId, force = false) {
    const it = await getItem(uid, itemId); if (!it) throw new Error('ไม่พบบท');
    const at = findSub(it.data || {}, subId); if (!at) throw new Error('ไม่พบฉากย่อย');
    const plan = subPlan(uid, it, at); const mf = metaF(itemId, `sub-${subId}`); const old = readJ(mf, {});
    const mp4 = path.join(dirOf(itemId), `sub-${subId}.mp4`);
    if (!plan.segs.length) { writeJ(mf, { status: 'error', at: Date.now(), err: 'ฉากย่อยนี้ยังไม่มีบรรทัดที่มีเสียง', warn: plan.warn }); return null; }
    if (!force && old.status === 'done' && old.ver === plan.ver && fs.existsSync(mp4)) { const { pending, ...o } = old; writeJ(mf, o); return o; }
    writeJ(mf, { ...old, pending: 'running' });
    const files = []; const cues = []; let t = 0;
    for (const s of plan.segs) {
      const f = await renderSeg(s); const d = (await probe(f)).dur; files.push(f);
      if (s.text2) { const d1 = Math.min(d - 0.5, ((await probe(s.pairA)).dur || 1) / (s.speed || 1) + 0.25); cues.push({ a: t, b: t + Math.max(0.3, d1 - 0.1), t: s.text }, { a: t + d1, b: t + Math.max(d1 + 0.3, d - tail() * 0.8), t: s.text2 }); }
      else if (s.text) cues.push({ a: t, b: t + Math.max(0.3, d - tail() * 0.8), t: s.text });
      t += d;
    }
    fs.mkdirSync(dirOf(itemId), { recursive: true });
    if (plan.amb) { const raw = path.join(TMP, `raw_${crypto.randomBytes(4).toString('hex')}.mp4`); try { await concat(files, raw); await ambMix(raw, plan.amb, t, mp4); } finally { fs.rmSync(raw, { force: true }); } }
    else await concat(files, mp4);
    fs.writeFileSync(path.join(dirOf(itemId), `sub-${subId}.srt`), srtOf(cues));
    const m = { status: 'done', at: Date.now(), ver: plan.ver, dur: Math.round(t * 10) / 10, lines: plan.segs.filter((x) => x.kind !== 'ins' && x.kind !== 'bridge').length, inserts: plan.segs.filter((x) => x.kind === 'ins').length, draft: plan.draft, warn: plan.warn, label: `${it.data?.eps?.[at.ei]?.title || `EP ${at.ei + 1}`} ฉาก ${at.si + 1}.${at.bi + 1}${at.B.title ? ` ${at.B.title}` : ''}` };
    writeJ(mf, m); drama?.touch?.(uid); return m;
  }
  async function buildEp(uid, itemId, epId) {
    const it = await getItem(uid, itemId); if (!it) throw new Error('ไม่พบบท');
    // epId ลงท้าย "-ok" = ✅ ต่อเฉพาะฉากย่อยที่ผ่านแล้ว (เรียงตามลำดับเดิม)
    const onlyOk = /-ok$/.test(epId); const eid = onlyOk ? epId.slice(0, -3) : epId;
    const D = it.data || {}; const E = (D.eps || []).find((e) => e.id === eid); if (!E) throw new Error('ไม่พบ EP');
    const mf = metaF(itemId, `ep-${epId}`); writeJ(mf, { ...readJ(mf, {}), pending: 'running' });
    const parts = []; const cues = []; const warn = []; let t = 0; let draft = false; const subsUsed = [];
    for (const [si, S] of (E.scenes || []).entries()) for (const [bi, B] of (S.subs || []).entries()) {
      if (onlyOk && !B.pass) continue;
      let m; try { m = await buildSub(uid, itemId, B.id); } catch (e) { warn.push(`ฉาก ${si + 1}.${bi + 1}: ${e.message}`); continue; }
      if (!m || m.status !== 'done') { warn.push(`ฉาก ${si + 1}.${bi + 1}: ยังไม่มีบรรทัดที่มีเสียง (ข้าม)`); continue; }
      if (m.draft) { draft = true; warn.push(`ฉาก ${si + 1}.${bi + 1}: ยังเป็นร่าง`); }
      const src0 = path.join(dirOf(itemId), `sub-${B.id}.mp4`);
      subsUsed.push({ B, src0, hd: hdFileFor(src0, m.ver), si, bi, m });
    }
    // ทุกฉากย่อยมี HD ตรงกับฉบับล่าสุด → ต่อ EP เป็น 1080p · ไม่ครบ = 720p เหมือนเดิม (บอกว่าฉากไหนยังไม่ HD)
    const allHd = subsUsed.length > 0 && subsUsed.every((x) => x.hd); const noHd = subsUsed.filter((x) => !x.hd);
    if (subsUsed.some((x) => x.hd) && !allHd) warn.push(`ยังไม่ HD ${noHd.length} ฉากย่อย (${noHd.slice(0, 6).map((x) => `${x.si + 1}.${x.bi + 1}`).join(', ')}) · EP นี้จึงต่อเป็น 720p`);
    for (const { B, src0, hd, m } of subsUsed) {
      const src = allHd ? hd : src0; const d = (await probe(src)).dur;
      // เฟดเข้า/ออกสั้นๆ ระหว่างฉากย่อย (แคชตามเวอร์ชันฉากย่อย)
      const fx = path.join(SEG, `fade_${crypto.createHash('sha1').update(`${m.ver}|${FADE}|${W}${allHd ? `|hd|${fileVer(src)}` : ''}`).digest('hex').slice(0, 20)}.mp4`);
      if (!fs.existsSync(fx)) {
        const st = Math.max(0, d - FADE).toFixed(3);
        await ff(['-i', src, '-vf', `fade=t=in:st=0:d=${FADE},fade=t=out:st=${st}:d=${FADE}`, '-af', `afade=t=in:st=0:d=${FADE},afade=t=out:st=${st}:d=${FADE}`, ...ENC, `${fx}.tmp.mp4`]);
        fs.renameSync(`${fx}.tmp.mp4`, fx);
      }
      parts.push(fx);
      const srt = fs.existsSync(path.join(dirOf(itemId), `sub-${B.id}.srt`)) ? fs.readFileSync(path.join(dirOf(itemId), `sub-${B.id}.srt`), 'utf8') : '';
      for (const blk of srt.split(/\n\n+/)) { const mm = blk.match(/(\d+):(\d+):(\d+),(\d+) --> (\d+):(\d+):(\d+),(\d+)\n([\s\S]+)/); if (!mm) continue; const s2 = (a) => Number(a[0]) * 3600 + Number(a[1]) * 60 + Number(a[2]) + Number(a[3]) / 1000; cues.push({ a: t + s2(mm.slice(1, 5)), b: t + s2(mm.slice(5, 9)), t: mm[9].trim() }); }
      t += (await probe(fx)).dur;
    }
    if (!parts.length) { const m = { status: 'error', at: Date.now(), err: onlyOk ? 'ยังไม่มีฉากย่อยที่ติ๊ก ✅ ผ่านแล้ว' : 'EP นี้ยังไม่มีฉากย่อยที่ต่อได้ (ต้องมีเสียงอย่างน้อย 1 บรรทัด)', warn }; writeJ(mf, m); return m; }
    // 🎬 การ์ดเปิดตอน: ขนาดเดียวกับคลิปที่ต่อ (720p / 1080p) · เลื่อนซับตามเวลาการ์ด
    const ei = (D.eps || []).indexOf(E); const S = seriesOf(D, it);
    if (S.on) { try {
      const dims = (await sh('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', parts[0]], 30000)).trim().split(',').map(Number);
      const [cw, ch] = dims[0] > 0 && dims[1] > 0 ? dims : [W, H]; const txt = cardText(D, it, ei); const pf = posterFile(S.poster);
      const key = crypto.createHash('sha1').update(JSON.stringify([txt, cw, ch, pf ? fileVer(pf) : '', CARD_SEC, 2])).digest('hex').slice(0, 20);
      const cv = path.join(SEG, `card_${key}.mp4`);
      if (!fs.existsSync(cv)) { const jpg = path.join(TMP, `card_${key}.jpg`); await cardJpg(pf, txt, cw, ch, jpg); const fr = CARD_SEC * FPS;
        await ff(['-loop', '1', '-i', jpg, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(CARD_SEC), '-vf', `scale=${cw * 2}:${ch * 2},zoompan=z='min(1+0.0008*on,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${cw}x${ch}:fps=${FPS},fade=t=in:st=0:d=0.4,fade=t=out:st=${CARD_SEC - 0.35}:d=0.35,format=yuv420p,setsar=1`, '-frames:v', String(fr), '-shortest', ...ENC, `${cv}.tmp.mp4`]);
        fs.renameSync(`${cv}.tmp.mp4`, cv); fs.rmSync(jpg, { force: true }); }
      const cd = (await probe(cv)).dur; parts.unshift(cv); for (const c of cues) { c.a += cd; c.b += cd; } t += cd;
    } catch (e) { warn.push(`การ์ดเปิดตอน: ${String(e.message).slice(0, 120)}`); } }
    const mp4 = path.join(dirOf(itemId), `ep-${epId}.mp4`); await concat(parts, mp4);
    fs.writeFileSync(path.join(dirOf(itemId), `ep-${epId}.srt`), srtOf(cues));
    const m = { status: 'done', at: Date.now(), ver: crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16), dur: Math.round(t * 10) / 10, subs: parts.length, draft, warn, hd: allHd, label: `${E.title || 'EP'}${onlyOk ? ' (เฉพาะฉากที่ผ่าน)' : ''}` };
    writeJ(mf, m); drama?.touch?.(uid); return m;
  }

  // ---- คิว: ทีละงาน (กันเครื่องหนัก) ----
  const queue = []; let busy = false;
  const keyOf = (x) => `${x.type}:${x.itemId}:${x.id}`;
  function enqueue(x) {
    if (!queue.some((y) => keyOf(y) === keyOf(x))) { queue.push(x); const mf = metaF(x.itemId, `${x.type}-${x.id}`); const m = readJ(mf, {}); if (m.pending !== 'running') writeJ(mf, { ...m, pending: 'queued' }); }
    pump();
  }
  async function pump() {
    if (busy) return; const x = queue.shift(); if (!x) return; busy = true;
    const mmss = (d) => `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, '0')}`;
    try {
      const m = x.type === 'sub' ? await buildSub(x.uid, x.itemId, x.id, x.force) : await buildEp(x.uid, x.itemId, x.id);
      // แจ้ง LINE: ฉากย่อยที่ต่อเองหลังผลิตเสร็จ · ต่อทั้ง EP
      if (notify && m && (x.auto || x.type === 'ep')) {
        if (m.status === 'done') await notify(x.uid, `🎞️ ${x.type === 'ep' ? 'ต่อคลิปทั้ง' : 'ผลิตเสร็จ + ต่อคลิปแล้ว:'} ${m.label} (${mmss(m.dur)} นาที)${m.draft ? '\nยังเป็นร่าง: บางบรรทัดยังไม่มีคลิป' : ''}${link ? `\n${link}` : ''}`).catch(() => {});
        else if (m.status === 'error') await notify(x.uid, `❌ ต่อคลิป${x.type === 'ep' ? 'ทั้ง EP' : 'ฉากย่อย'}ไม่สำเร็จ: ${m.err || ''}${link ? `\n${link}` : ''}`).catch(() => {});
      }
    }
    catch (e) { log('assemble fail', keyOf(x), String(e.message).slice(0, 200)); if (notify && (x.auto || x.type === 'ep')) notify(x.uid, `❌ ต่อคลิปไม่สำเร็จ: ${String(e.message).slice(0, 160)}`).catch(() => {}); const { pending, ...o } = readJ(metaF(x.itemId, `${x.type}-${x.id}`), {}); writeJ(metaF(x.itemId, `${x.type}-${x.id}`), { ...o, status: 'error', at: Date.now(), err: String(e.message).slice(0, 300) }); }
    finally { busy = false; setImmediate(pump); }
  }
  // งานค้างตอนเซิร์ฟเวอร์ดับ → ไม่ค้างเป็น running
  for (const d of fs.readdirSync(ROOT).filter((x) => /^\d+$/.test(x))) for (const f of fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith('.json'))) { const { pending, ...m } = readJ(path.join(ROOT, d, f), {}); if (pending) writeJ(path.join(ROOT, d, f), m.status ? m : { status: 'error', err: 'เซิร์ฟเวอร์รีสตาร์ตระหว่างต่อคลิป · กดต่อใหม่' }); }

  // คลิปพูดเสร็จ → ถ้าทุกบรรทัดตัวละครในฉากย่อยมีคลิปครบ ต่อฉากย่อยให้เอง (รอ 20 วิ รวมงานที่เสร็จติดกัน)
  const autoT = new Map();
  // รวมบรรทัดที่เสร็จใกล้กันของบทเดียวกันเป็นรอบเดียว (กันต่อคลิปซ้ำ/แจ้ง LINE ซ้ำ)
  function onClip(uid, itemId, lineId) {
    const k = `${uid}:${itemId}`; const prev = autoT.get(k); if (prev) clearTimeout(prev.t);
    const ids = prev?.ids || new Set(); ids.add(lineId);
    autoT.set(k, { ids, t: setTimeout(async () => {
      autoT.delete(k);
      try {
        const it = await getItem(uid, itemId); if (!it) return; const D = it.data || {};
        for (const [, E] of (D.eps || []).entries()) for (const S of E.scenes || []) for (const B of S.subs || []) {
          if (!(B.lines || []).some((L) => ids.has(L.id))) continue;
          const talk = (B.lines || []).filter((L) => String(L.text || '').trim() && ((L.c && L.c !== '_nar') || (D.mode === 'narrate' && L.clip)));
          // บรรทัดบรรยาย: ภาพเคลื่อนไหวเสร็จ (และเสียงเฉพาะจุดเสร็จ/ล้ม) หรือมีแค่ภาพช็อต
          const fin = (id) => ['done', 'error'].includes(job(id)?.status);
          const done = talk.every((L) => { if (L.c && L.c !== '_nar') return job(L.clip?.job)?.status === 'done'; if (!L.clip?.job) return job(L.clip?.shot)?.status === 'done'; return job(L.clip.job)?.status === 'done' && (!L.clip.sfx || fin(L.clip.sfx)) && !(job(L.clip.job)?.ref?.chain === 'sfx' && !L.clip.sfx && !job(L.clip.job)?.chainErr); });
          if (talk.length && done) enqueue({ type: 'sub', uid, itemId: it.id, id: B.id, auto: true });
        }
      } catch (e) { log('assemble auto', String(e.message).slice(0, 160)); }
    }, 20000) });
  }

  app.post('/api/assemble/sub', auth, admin(async (req, res) => {
    const it = await getItem(req.uid, req.body?.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    if (!findSub(it.data || {}, String(req.body?.subId || ''))) return res.status(404).json({ error: 'ไม่พบฉากย่อย' });
    enqueue({ type: 'sub', uid: req.uid, itemId: it.id, id: String(req.body.subId), force: !!req.body.force }); res.json({ ok: true });
  }));
  app.post('/api/assemble/ep', auth, admin(async (req, res) => {
    const it = await getItem(req.uid, req.body?.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const eid = String(req.body?.epId || ''); if (!(it.data?.eps || []).some((e) => e.id === eid)) return res.status(404).json({ error: 'ไม่พบ EP' });
    if (req.body?.onlyOk && !(it.data.eps.find((e) => e.id === eid).scenes || []).some((S) => (S.subs || []).some((B) => B.pass))) return res.status(400).json({ error: 'ยังไม่มีฉากย่อยที่ติ๊ก ✅ ผ่านแล้ว' });
    enqueue({ type: 'ep', uid: req.uid, itemId: it.id, id: req.body?.onlyOk ? `${eid}-ok` : eid }); res.json({ ok: true });
  }));
  // 🎬 ตั้งค่าการ์ดเปิดตอน (ชื่อเรื่อง / จำนวน EP / ภาพปก / ชื่อตอนของแต่ละ EP)
  app.put('/api/assemble/series', auth, admin(async (req, res) => {
    const b = req.body || {}; const it = await getItem(req.uid, b.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const D = it.data || {}; const S = { ...(D.series || {}) }; const cl = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
    if (b.title !== undefined) S.title = cl(b.title, 80);
    if (b.total !== undefined) S.total = Math.max(0, Math.min(99, Math.round(Number(b.total) || 0)));
    if (b.on !== undefined) S.on = !!b.on;
    if (b.poster !== undefined) { if (!b.poster) delete S.poster; else { const P = { job: cl(b.poster.job, 40), f: cl(b.poster.f, 80) }; if (!posterFile(P)) return res.status(400).json({ error: 'ไม่พบภาพนี้แล้ว' }); S.poster = P; } }
    if (b.epId) { if (!(D.eps || []).some((e) => e.id === b.epId)) return res.status(404).json({ error: 'ไม่พบ EP' }); S.eps = { ...(S.eps || {}), [b.epId]: cl(b.epTitle, 80) }; }
    D.series = S; await q('UPDATE prompt_items SET data=$1 WHERE id=$2 AND user_id=$3', [D, it.id, req.uid]); drama?.touch?.(req.uid);
    res.json({ series: S });
  }));
  // ภาพตัวอย่างการ์ด (ไว้ดูก่อนต่อ EP)
  app.get('/api/assemble/card/:itemId/:epId', auth, admin(async (req, res) => {
    const it = await getItem(req.uid, req.params.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const D = it.data || {}; const ei = (D.eps || []).findIndex((e) => e.id === req.params.epId); if (ei < 0) return res.status(404).json({ error: 'ไม่พบ EP' });
    const S = seriesOf(D, it); const out = path.join(TMP, `cardprev_${crypto.randomBytes(4).toString('hex')}.jpg`);
    try { await cardJpg(posterFile(S.poster), cardText(D, it, ei), 540, 960, out); res.setHeader('content-type', 'image/jpeg'); res.setHeader('cache-control', 'no-store'); res.send(fs.readFileSync(out)); } finally { fs.rmSync(out, { force: true }); }
  }));
  app.get('/api/assemble/status', auth, admin(async (req, res) => {
    const it = await getItem(req.uid, req.query.itemId); if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const d = dirOf(it.id); const out = { subs: {}, eps: {} };
    if (fs.existsSync(d)) for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.json'))) { const m = readJ(path.join(d, f), {}); const mm = f.match(/^(sub|ep)-([\w-]+)\.json$/); if (mm) out[mm[1] === 'sub' ? 'subs' : 'eps'][mm[2]] = mm[1] === 'sub' ? { ...m, hd: hdState(path.join(d, `sub-${mm[2]}.mp4`), m.ver) } : m; }
    res.json(out);
  }));
  app.get('/api/assemble/file/:itemId/:name', auth, admin(async (req, res) => {
    const it = await getItem(req.uid, req.params.itemId); const nm = String(req.params.name);
    const f = it && /^(sub|ep)-[\w-]+\.(mp4|srt)$/.test(nm) ? path.join(dirOf(it.id), nm) : null;
    if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ยังไม่มีไฟล์' });
    const isSrt = nm.endsWith('.srt'); res.setHeader('content-type', isSrt ? 'text/plain; charset=utf-8' : 'video/mp4');
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="${String(req.query.dl).replace(/[^\w.-]/g, '') || nm}"`);
    const st = fs.statSync(f); const range = req.headers.range;
    if (!isSrt && range && /^bytes=\d*-\d*$/.test(range)) {
      let [s, e] = range.slice(6).split('-').map((x) => (x === '' ? NaN : Number(x)));
      if (Number.isNaN(s)) { s = st.size - e; e = st.size - 1; } if (Number.isNaN(e) || e >= st.size) e = st.size - 1;
      res.status(206).setHeader('content-range', `bytes ${s}-${e}/${st.size}`); res.setHeader('accept-ranges', 'bytes'); res.setHeader('content-length', e - s + 1);
      return fs.createReadStream(f, { start: s, end: e }).pipe(res);
    }
    res.setHeader('content-length', st.size); fs.createReadStream(f).pipe(res);
  }));
  // ทำความสะอาดชิ้นส่วนแคชที่ไม่ได้ใช้เกิน 14 วัน
  setInterval(() => { try { const lim = Date.now() - 14 * 864e5; for (const f of fs.readdirSync(SEG)) { const p = path.join(SEG, f); if (fs.statSync(p).mtimeMs < lim) fs.rmSync(p, { force: true }); } } catch {} }, 6 * 3600e3).unref();

  // ไฟล์ที่ต่อแล้ว (ให้ Drive ซิงก์)
  const fileFor = (itemId, key) => { const m = readJ(metaF(itemId, key), null); const f = path.join(dirOf(itemId), `${key}.mp4`); return m?.status === 'done' && fs.existsSync(f) ? { m, mp4: f, srt: path.join(dirOf(itemId), `${key}.srt`) } : null; };
  // 🗂️ ผลงาน: คลิปทั้ง EP ที่ต่อแล้ว (ทั้งหมด / เฉพาะฉากที่ผ่าน) → Drive ผลงาน/ละคร/<เรื่อง>/EPxx/ · EP 1080p (ฉากย่อย HD ครบ) ตั้งชื่อ _1080p
  addWorkSource(async (uid) => {
    const out = []; const rows = (await q("SELECT id, title, data FROM prompt_items WHERE user_id=$1 AND kind='script' ORDER BY id", [uid])).rows;
    for (const it of rows) {
      const D = it.data || {}; const code = storyCode(D); const base0 = code ? `${code}-s${p2(seasonNo(D))}` : safeName(it.title, 30);
      for (const [ei, E] of (D.eps || []).entries()) for (const ok of [false, true]) {
        const key = `ep-${E.id}${ok ? '-ok' : ''}`; const ff = fileFor(it.id, key); if (!ff) continue;
        const nm = `${base0}e${p2(ei + 1)}-${ok ? 'passed' : 'full'}${ff.m.hd ? '_1080p' : ''}`;
        const files = [{ k: 'main', label: ff.m.hd ? 'คลิป EP 1080p' : 'คลิป EP 720p', path: ff.mp4, name: `${nm}.mp4`, hd: !!ff.m.hd }];
        if (fs.existsSync(ff.srt)) files.push({ k: 'srt', label: 'ซับ .srt', path: ff.srt, name: `${nm}.srt` });
        out.push({ key: `drama:${it.id}:${key}`, type: 'drama', title: `${it.title} · EP ${ei + 1}${E.title ? ` ${E.title}` : ''}${ok ? ' (เฉพาะฉากที่ผ่าน)' : ''}`, group: it.title, at: ff.m.at, dur: ff.m.dur,
          dir: `${DRIVE_ROOT}/ละคร/${safeName(it.title, 60)}/EP${p2(ei + 1)}`, files, page: '#prompts?tab=board' });
      }
    }
    return out;
  });
  return { enqueue, onClip, buildSub, buildEp, fileFor, ROOT };
}
