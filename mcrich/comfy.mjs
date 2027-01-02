// สะพาน Mc Rich → ComfyUI บน RunPod (ใช้เฉพาะแอดมิน)
// - ตั้ง Pod ID / ที่อยู่ ComfyUI ในแอป · รหัสผ่าน (ถ้ามี) ใส่ตอนติดตั้ง: COMFYUI_PASSWORD
// - อัปโหลด workflow แบบ API (Export (API)) → ระบบหาช่องใส่ภาพ/เสียง/ข้อความ/seed ให้เอง
// - ส่งงาน → รอผล → ดึงไฟล์กลับมาเก็บ (เก็บ 30 วัน)
// - บทละคร: กด "ทำคลิปพูด" ใช้ภาพตัวละคร + เสียงบรรทัด (ตามความเร็วที่ตั้ง) ส่งเข้า workflow ที่ตั้งเป็นค่าเริ่มต้น
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { execFile } from 'node:child_process';
import { speedFile, lineSpeed } from './scriptvoice.mjs';
import { locate, castSlug, lineCode, subDir, storyCode } from './drama.mjs';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const KEEP_DAYS = Number(process.env.COMFY_KEEP_DAYS) || 30;
const MEDIA = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.ogg': 'audio/ogg' };

// หาช่องที่ควรให้กรอกจาก workflow แบบ API
export function detectInputs(api) {
  const out = [];
  for (const [id, n] of Object.entries(api || {})) {
    if (!n || typeof n !== 'object' || !n.class_type || !n.inputs) continue;
    const t = n.class_type, title = clean(n._meta?.title || t, 60);
    for (const [k, v] of Object.entries(n.inputs)) {
      if (Array.isArray(v)) continue; // ต่อสายจากโหนดอื่น
      let kind = null;
      if (k === 'image' && /LoadImage/i.test(t)) kind = 'image';
      else if (k === 'audio' && /LoadAudio/i.test(t)) kind = 'audio';
      else if ((k === 'video' || k === 'file') && /LoadVideo/i.test(t)) kind = 'video'; // VHS_LoadVideo = video · LoadVideo (native) = file
      else if (typeof v === 'string' && /^(text|prompt|positive|negative|positive_prompt|negative_prompt|text_[gl]|string|caption)$/i.test(k) && !/\.(safetensors|ckpt|pt|pth|gguf|bin|onnx)$/i.test(v)) kind = 'text';
      else if (typeof v === 'number' && /^(seed|noise_seed)$/i.test(k)) kind = 'seed';
      else if (typeof v === 'number' && /^(width|height|length|num_frames|frames|frame_count|fps|frame_rate|steps|cfg|duration|max_frames|batch_size)$/i.test(k)) kind = 'number';
      if (kind) out.push({ key: `${id}.${k}`, node: id, input: k, kind, title, cls: t, def: v });
    }
  }
  return out;
}

// ความยาวเสียง (วินาที) ด้วย ffprobe · ใช้ตั้งจำนวนเฟรมคลิปพูดให้ยาวเท่าเสียง
export function audioSecs(file) {
  return new Promise((ok) => execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { timeout: 20000 }, (e, out) => { const v = parseFloat(String(out || '').trim()); ok(!e && v > 0 ? v : 0); }));
}
// เติมความเงียบท้ายเสียง (ช่วงค้างหลังพูดจบ ให้คลิปไม่ตัดทันที) · คืนไฟล์ใหม่ หรือไฟล์เดิมถ้าไม่ต้องเติม/เติมไม่ได้
export const TAIL_DEF = 0.6;
export const tailSec = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1.5, Math.round(n * 10) / 10)) : TAIL_DEF; };
export function padAudio(src, sec, out) {
  if (!(sec > 0)) return Promise.resolve(src);
  return new Promise((ok) => execFile('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-af', `apad=pad_dur=${sec}`, '-c:a', 'libmp3lame', '-b:a', '192k', out], { timeout: 60000 }, (e) => ok(!e && fs.existsSync(out) ? out : src)));
}
// คลิปพูด (InfiniteTalk ฯลฯ): จำนวนเฟรม = ความยาวเสียง × fps ปัดขึ้นเป็น 4n+1 (ข้อกำหนดของ Wan) · เผื่อท้าย 2 เฟรม · จำกัด 16 วิ
// คลิปพูดยาวสุด 16 วิ (workflow สร้างทั้งคลิปรอบเดียว) · เกินนี้ไม่ส่งทำ (กันท้ายคลิปถูกตัดหาย) · แจ้งให้แบ่งบรรทัด
export const TALK_MAX = 16;
export const talkTooLong = (secs) => secs > TALK_MAX + 0.02;
export function talkFrames(secs, fps = 25) {
  if (!(secs > 0)) return 0;
  const n = Math.ceil(secs * fps) + 2;
  return Math.min(Math.ceil((n - 1) / 4) * 4 + 1, 16 * fps + 1);
}
// ตั้งช่อง length ของโหนดคลิปพูดใน workflow (คืนจำนวนโหนดที่ตั้ง)
export function setTalkLength(api, secs) {
  let fps = 25;
  for (const n of Object.values(api || {})) { const f = n?.inputs?.fps ?? n?.inputs?.frame_rate; if (/CreateVideo|VHS_VideoCombine/i.test(n?.class_type || '') && typeof f === 'number' && f > 0) { fps = f; break; } }
  const frames = talkFrames(secs, fps); if (!frames) return 0;
  let k = 0;
  for (const n of Object.values(api || {})) if (/InfiniteTalk|SoundImageToVideo|HuMo|S2V/i.test(n?.class_type || '') && typeof n.inputs?.length === 'number') { n.inputs.length = frames; k++; }
  return k;
}

// ภาพเคลื่อนไหวของบรรทัดบรรยาย (Wan i2v): ความยาวตามเสียง 2–7 วิ (เกินกว่านั้นตอนต่อคลิปจะยืดช้า/ค้างภาพท้ายให้พอดีเสียง)
export function setMotionLength(api, secs) {
  let fps = 16;
  for (const n of Object.values(api || {})) { const f = n?.inputs?.fps ?? n?.inputs?.frame_rate; if (/CreateVideo|VHS_VideoCombine/i.test(n?.class_type || '') && typeof f === 'number' && f > 0) { fps = f; break; } }
  const sec = Math.max(2, Math.min(7, Number(secs) || 5)); const frames = Math.ceil((Math.ceil(sec * fps) + 1 - 1) / 4) * 4 + 1;
  let k = 0;
  for (const n of Object.values(api || {})) if (/WanImageToVideo|Wan22ImageToVideo|WanFirstLastFrame|ImageToVideoLatent/i.test(n?.class_type || '') && typeof n.inputs?.length === 'number') { n.inputs.length = frames; k++; }
  return k;
}
// พรอมต์ภาพเคลื่อนไหว: ตัดประโยคที่อ้าง imageN ออกจากพรอมต์ภาพช็อต แล้วเติมการเคลื่อนไหวแบบช้าๆ
export const motionPrompt = (shot) => `${String(shot || '').split('\n').filter((x) => x.trim() && !/image\d/i.test(x)).join(' ').slice(0, 900)} Slow subtle cinematic motion, gentle camera push-in, natural small movements, atmospheric. Nobody speaks, mouths closed. No text.`.trim();

// ---- สร้างภาพ (Qwen Image 2.1 Edit) จากพรอมต์ที่แอดมินแก้เอง ----
// ส่งข้อความตามที่พิมพ์ทุกตัวอักษร (ไม่ผ่านตัวเกลาพรอมต์ของ workflow) · ภาพอ้างอิงสูงสุด 4 ภาพ = image1..image4 ในข้อความ
export const IMG_SIZES = { '9:16': [864, 1536], '16:9': [1536, 864], '1:1': [1152, 1152], '3:4': [1008, 1344], '4:3': [1344, 1008] };
export const QWEN = { unet: 'qwen_image_2.1_int8_convrot.safetensors', clip: 'qwen3vl_8b_int8_convrot.safetensors', vae: 'qwen_image_2.1_vae_bf16.safetensors' };
// ⬆️ ขยายคลิป 1080p ด้วย SeedVR2 (ทดสอบ 21 ธ.ค.: คม + ผิวธรรมชาติกว่า ESRGAN) · ต้องมี node ComfyUI-SeedVR2_VideoUpscaler บน pod (runpod/seedvr2-node.sh)
// SeedVR2 ไม่ใช้ระบบจัดการหน่วยความจำของ ComfyUI → ปล่อยโมเดลที่ค้างใน VRAM ก่อนด้วย VRAM_Debug (KJNodes) ไม่งั้น OOM
// image = ไฟล์ภาพนิ่ง (ขยายภาพเดียว · batch_size 1) แทน video
// tile = ขนาดชิ้นตอนเข้ารหัส/ถอดภาพ (1024 = ทดสอบแล้วบน 48GB · ใหญ่ขึ้น = เร็วขึ้นแต่เสี่ยงการ์ดจอเต็ม ตั้งใน config hdTile หลังทดสอบบน pod)
export function seedvrGraph({ video, image, prefix = 'mcrich/hd', resolution = 1080, tile = 1024 }) {
  const still = !!image;
  return {
    ...(still ? { 1: { class_type: 'LoadImage', inputs: { image } } } : { 1: { class_type: 'LoadVideo', inputs: { file: video } }, 2: { class_type: 'GetVideoComponents', inputs: { video: ['1', 0] } } }),
    3: { class_type: 'VRAM_Debug', inputs: { empty_cache: true, gc_collect: true, unload_all_models: true, image_pass: still ? ['1', 0] : ['2', 0] } },
    4: { class_type: 'SeedVR2LoadDiTModel', inputs: { model: 'seedvr2_ema_3b_fp8_e4m3fn.safetensors', device: 'cuda:0', blocks_to_swap: 0, swap_io_components: false, offload_device: 'cpu', cache_model: false, attention_mode: 'sdpa' } },
    5: { class_type: 'SeedVR2LoadVAEModel', inputs: { model: 'ema_vae_fp16.safetensors', device: 'cuda:0', encode_tiled: true, encode_tile_size: tile, encode_tile_overlap: 128, decode_tiled: true, decode_tile_size: tile, decode_tile_overlap: 128, tile_debug: 'false', offload_device: 'cpu', cache_model: false } },
    6: { class_type: 'SeedVR2VideoUpscaler', inputs: { image: ['3', 1], dit: ['4', 0], vae: ['5', 0], seed: 42, resolution, max_resolution: 0, batch_size: still ? 1 : 21, uniform_batch_size: false, temporal_overlap: 0, prepend_frames: 0, color_correction: 'lab', input_noise_scale: 0, latent_noise_scale: 0, offload_device: 'cpu', enable_debug: false } },
    ...(still ? { 8: { class_type: 'SaveImage', inputs: { images: ['6', 0], filename_prefix: prefix } } }
      : { 7: { class_type: 'CreateVideo', inputs: { images: ['6', 0], fps: ['2', 2] } }, 8: { class_type: 'SaveVideo', inputs: { video: ['7', 0], filename_prefix: prefix, format: 'mp4', codec: 'h264' } } }),
  };
}
// ⬆️ HD ของงานใดก็ได้: ภาพนิ่ง = ขยาย 2 เท่า (ด้านสั้นไม่เกิน 2160) · วิดีโอ = ด้านสั้น 1080 · ชัดพออยู่แล้ว = 0 (ไม่ต้องทำ)
export function hdTarget(kind, w, h) {
  const s = Math.min(Number(w) || 0, Number(h) || 0); if (!s) return kind === 'image' ? 2048 : 1080;
  if (kind === 'image') { const t = Math.min(2160, Math.round(s * 2 / 16) * 16); return t > s + 16 ? t : 0; }
  return s < 1060 ? 1080 : 0;
}
export const hdName = (f) => { const e = path.extname(f); return `${f.slice(0, f.length - e.length)}_hd${e}`; };
export function mediaSize(file) {
  return new Promise((ok) => execFile('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { timeout: 20000 }, (e, out) => { const [w, h] = String(out || '').trim().split(',').map(Number); ok(!e && w > 0 && h > 0 ? [w, h] : [0, 0]); }));
}
export function qwenGraph({ prompt, neg = '', refs = [], ratio = '9:16', batch = 1, seed = 0, steps = 25, prefix = 'mcrich/img' }) {
  const [width, height] = IMG_SIZES[ratio] || IMG_SIZES['9:16'];
  const g = {
    1: { class_type: 'UNETLoader', inputs: { unet_name: QWEN.unet, weight_dtype: 'default' } },
    2: { class_type: 'QwenImage21Cache', inputs: { model: ['1', 0], device: 'auto', dtype: 'default' } },
    3: { class_type: 'CLIPLoader', inputs: { clip_name: QWEN.clip, type: 'qwen_image', device: 'default' } },
    4: { class_type: 'VAELoader', inputs: { vae_name: QWEN.vae } },
    6: { class_type: 'TextEncodeQwenImage21', _meta: { title: 'Prompt (ส่งตามที่พิมพ์)' }, inputs: { clip: ['3', 0], vae: ['4', 0], prompt: String(prompt), negative_prompt: String(neg || ''), resolution: 1024 } },
    7: { class_type: 'EmptyLatentImage', inputs: { width, height, batch_size: Math.max(1, Math.min(4, Number(batch) || 1)) } },
    8: { class_type: 'KSampler', inputs: { model: ['2', 0], positive: ['6', 0], negative: ['6', 1], latent_image: ['7', 0], seed: Number(seed) || 0, steps, cfg: 1, sampler_name: 'euler', scheduler: 'simple', denoise: 1 } },
    9: { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['4', 0] } },
    10: { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: prefix } },
  };
  refs.slice(0, 4).forEach((name, i) => { const id = String(21 + i); g[id] = { class_type: 'LoadImage', _meta: { title: `image${i + 1}` }, inputs: { image: name } }; g[6].inputs[`images.image_${i + 1}`] = [id, 0]; });
  return g;
}

// 🎭 ปรับ workflow คลิป 2 คน (ทดสอบแล้วค่อยเปิดใช้): หน้ากากแบ่งซ้าย/ขวา → เฉพาะช่วงหัว-ไหล่ (บน 58%) · more = step 10 + LoRA 0.8 + เสียง 1.15
export function tuneTwo(api, mode) {
  if (!mode) return api; const a = JSON.parse(JSON.stringify(api)); const n = Object.values(a);
  const masks = n.filter((x) => /^SolidMask$/.test(x?.class_type || '') && Number(x.inputs?.value) === 1 && typeof x.inputs?.height === 'number');
  for (const m of masks) m.inputs.height = Math.round(m.inputs.height * 0.58);
  if (mode === 'face_more') for (const x of n) {
    const i = x?.inputs || {};
    if (typeof i.steps === 'number' && i.steps < 10) i.steps = 10;
    if (/Lora/i.test(x.class_type || '') && typeof i.strength_model === 'number' && i.strength_model > 0.8) i.strength_model = 0.8;
    if (typeof i.audio_scale === 'number') i.audio_scale = 1.15;
  }
  return a;
}
export const STOP_IDLE_MIN = Number(process.env.MCRICH_POD_IDLE_MIN) || 15;
// สั่งหยุด pod ผ่าน Runpod API (REST v1 → GraphQL สำรอง) · คืน true เมื่อสำเร็จ
export async function stopPod(pod, key, f = fetch) {
  try { const r = await f(`https://api.runpod.io/v2/pods/${encodeURIComponent(pod)}/action`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'stop' }), signal: AbortSignal.timeout(20000) }); if (r.ok) return true; } catch {} // REST v2 (v1 rest.runpod.io เลิกใช้แล้ว)
  try { const r = await f(`https://rest.runpod.io/v1/pods/${encodeURIComponent(pod)}/stop`, { method: 'POST', headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) }); if (r.ok) return true; } catch {}
  try {
    const r = await f('https://api.runpod.io/graphql', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ query: `mutation { podStop(input: { podId: "${String(pod).replace(/[^a-z0-9]/gi, '')}" }) { id desiredStatus } }` }) });
    const j = await r.json().catch(() => ({})); return r.ok && !j.errors;
  } catch { return false; }
}
// ▶️ เปิด pod เดิม (Runpod REST → สำรอง GraphQL podResume) · คืน { ok, error }
export async function startPod(pod, key, f = fetch) {
  const id = String(pod).replace(/[^a-z0-9]/gi, ''); let err = '';
  try { const r = await f(`https://api.runpod.io/v2/pods/${id}/action`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'start' }), signal: AbortSignal.timeout(30000) }); if (r.ok) return { ok: true }; const j = await r.json().catch(() => ({})); err = j.detail || j.title || `HTTP ${r.status}`; } catch (e) { err = String(e.message || e).slice(0, 120); }
  try { const r = await f(`https://rest.runpod.io/v1/pods/${id}/start`, { method: 'POST', headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000) }); if (r.ok) return { ok: true }; err = err || (await r.text().catch(() => '')).slice(0, 200); } catch (e) { err = err || String(e.message || e).slice(0, 120); }
  try {
    const r = await f('https://api.runpod.io/graphql', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ query: `mutation { podResume(input: { podId: "${id}", gpuCount: 1 }) { id desiredStatus } }` }) });
    const j = await r.json().catch(() => ({})); if (r.ok && !j.errors) return { ok: true };
    err = j.errors?.[0]?.message || err || `HTTP ${r.status}`;
  } catch (e) { err = err || String(e.message || e).slice(0, 120); }
  return { ok: false, error: podErrTh(err), noGpu: /not enough free gpu|no.*gpu|gpus? .*(not|no longer) available|insufficient/i.test(err) };
}
// ข้อความ Runpod → ไทยสั้นๆ (เคสที่เจอบ่อย: เครื่องเดิมไม่มี GPU ว่าง)
export const podErrTh = (e) => (/not enough free gpu|no.*gpu|gpus? .*(not|no longer) available|insufficient/i.test(e || '') ? 'เครื่องเดิมของ Runpod ไม่มี GPU ว่างตอนนี้ (ลองใหม่ภายหลัง หรือสร้าง pod ใหม่ที่หน้า Runpod)' : String(e || 'สั่ง Runpod ไม่สำเร็จ').slice(0, 200));
// สถานะ pod จาก Runpod: RUNNING / EXITED ฯลฯ · ค่า $/ชม. · เปิดมาตั้งแต่
export async function podInfo(pod, key, f = fetch) {
  try {
    const r = await f(`https://api.runpod.io/v2/pods/${String(pod).replace(/[^a-z0-9]/gi, '')}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return { error: r.status === 404 ? 'ไม่พบ pod นี้ใน Runpod (ถูกลบแล้ว?)' : `Runpod ตอบ ${r.status}` };
    const j = await r.json();
    const t = j.startedAt || j.lastStartedAt; const g = j.mounts?.global?.[0]; return { spec: j.template && g?.volumeId ? { template: j.template, volumeId: g.volumeId, path: g.path || '/workspace-global', disk: Number(j.disk) || 150, ports: Array.isArray(j.ports) ? j.ports : ['8188/http', '8888/http', '22/tcp'], cloud: j.cloud || 'SECURE', gpuId: j.gpu?.id || '' } : null, boot: hasBoot(j), status: j.status || j.desiredStatus || '', name: j.name || '', costPerHr: Number(j.cost ?? j.costPerHr) || null, gpu: String(j.gpu?.displayName || j.gpu?.id || '').replace(/^NVIDIA (GeForce )?/, '').replace(/ Blackwell Server Edition/, ''), startedAt: t ? Date.parse(t) || null : null };
  } catch (e) { return { error: `ต่อ Runpod ไม่ได้: ${String(e.message || e).slice(0, 80)}` }; }
}
// 🟢 2 ม.ค.: สั่ง boot.sh เองผ่าน JupyterLab ของ pod (ไม่แตะคำสั่งเริ่มเครื่อง ซึ่งเคยทำ ComfyUI ไม่ขึ้น)
//   token = JUPYTER_PASSWORD ใน env ของ pod (template comfyui-base ใช้เป็น token ของ Jupyter) · ไม่ส่งออกไปหน้าแอป
export function jupyterTokenOf(j) {
  const e = j?.env; if (!e) return '';
  if (Array.isArray(e)) { const x = e.find((v) => /^JUPYTER_(PASSWORD|TOKEN)$/.test(String(v?.key || v?.name || ''))); return String(x?.value || ''); }
  return String(e.JUPYTER_PASSWORD || e.JUPYTER_TOKEN || '');
}
export async function jupyterToken(pod, key, f = fetch) {
  try { const r = await f(`https://api.runpod.io/v2/pods/${String(pod).replace(/[^a-z0-9]/gi, '')}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) }); if (!r.ok) return ''; return jupyterTokenOf(await r.json()); } catch { return ''; }
}
// 2 ม.ค.: ย้าย boot.log เก่าออกก่อนเริ่ม → ตัวเฝ้า log ไม่เผลออ่าน ❌ ของรอบก่อนแล้วปิดเครื่องผิด
export const BOOT_SH = 'pgrep -f "tools/boot.sh" >/dev/null || { mv -f /workspace/boot.log /workspace/boot.prev.log 2>/dev/null; nohup bash /workspace-global/tools/boot.sh action >/dev/null 2>&1 & }';
export async function jupyterRun(pod, token, cmd, { f = fetch, WS = globalThis.WebSocket, base = process.env.MCRICH_JUPYTER_BASE } = {}) {
  const http = base ? String(base).replace(/\/+$/, '') : `https://${String(pod).replace(/[^a-z0-9]/gi, '')}-8888.proxy.runpod.net`;
  const q = token ? `?token=${encodeURIComponent(token)}` : '';
  const r = await f(`${http}/api/terminals${q}`, { method: 'POST', headers: token ? { authorization: `token ${token}` } : {}, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Jupyter ตอบ ${r.status}`);
  const { name } = await r.json(); if (!name) throw new Error('Jupyter ไม่คืนเทอร์มินัล');
  await new Promise((ok, no) => {
    const ws = new WS(`${http.replace(/^http/, 'ws')}/terminals/websocket/${encodeURIComponent(name)}${q}`);
    const t = setTimeout(() => { try { ws.close(); } catch {} no(new Error('ต่อเทอร์มินัลไม่ทัน')); }, 20000);
    ws.onopen = () => { ws.send(JSON.stringify(['stdin', `${cmd}\r`])); setTimeout(() => { clearTimeout(t); try { ws.close(); } catch {} ok(); }, 1500); };
    ws.onerror = () => { clearTimeout(t); no(new Error('เทอร์มินัลต่อไม่ได้')); };
  });
  return true;
}
// 🩺 2 ม.ค.: อ่าน /workspace/boot.log ผ่าน Jupyter (contents API · ไม่ต้องเปิดเทอร์มินัล) → เห็นว่า boot ค้างขั้นไหน
export async function jupyterReadLog(pod, token, { f = fetch, base = process.env.MCRICH_JUPYTER_BASE, path = 'boot.log' } = {}) {
  const http = base ? String(base).replace(/\/+$/, '') : `https://${String(pod).replace(/[^a-z0-9]/gi, '')}-8888.proxy.runpod.net`;
  const q = token ? `&token=${encodeURIComponent(token)}` : '';
  const get = (pp) => f(`${http}/api/contents/${pp}?content=1&type=file&format=text${q}`, { headers: token ? { authorization: `token ${token}` } : {}, signal: AbortSignal.timeout(15000) });
  let r = await get(path); if (r.status === 404) r = await get(`workspace/${path}`); // เผื่อ Jupyter ตั้ง root เป็น / แทน /workspace
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Jupyter ตอบ ${r.status}`);
  const j = await r.json(); const all = String(j.content || ''); const k = all.lastIndexOf('== boot.sh เริ่ม');
  return k >= 0 ? all.slice(k) : all.slice(-6000);
}
// สรุป log → { lines: บรรทัดสำคัญ, fail: บรรทัด ❌ แรก | '', done: พร้อมแล้ว }
export function bootLogSummary(txt) {
  const lines = String(txt || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => /^(==|✓|✅|⚠️|❌)/.test(l) || /^\s*✅/.test(l));
  const fail = lines.find((l) => l.startsWith('❌')) || ''; const done = lines.some((l) => l.startsWith('✅ pod พร้อม'));
  return { lines, fail, done };
}
// 🆕 สร้าง pod ใหม่ (template + Global volume + ดิสก์ เดียวกับ pod เดิม) · รหัส ComfyUI = COMFYUI_PASSWORD ของ Mc Rich เอง (ไม่ผ่านแชท)
//   Runpod v2 สร้างได้ทีละการ์ด ไม่มีสำรองในตัว → ไล่การ์ดตามลำดับเอง · คืน { ok, id, cost, gpu } หรือ { ok:false, error, stop }
// สเปคเดียวกันหรือสูงกว่า (VRAM ≥48GB · พอสำหรับลิปซิงก์/ภาพ/HD): การ์ดเดิม → 48GB ราคาใกล้กัน → PRO 6000 เต็มใบ 96GB (แพงกว่า ~$2.7/ชม. แต่เร็วกว่า)
// 🚀 ให้ pod รัน boot.sh เองทุกครั้งที่เปิด: ครอบคำสั่งเริ่มของ template (/start.sh) ด้วย bash -c
//   ตั้งทั้ง entrypoint + cmd (ไม่ว่า image จะใช้ ENTRYPOINT หรือ CMD เรียก /start.sh ก็ได้ผลเหมือนกัน) · boot.sh รอ ComfyUI ของ template ขึ้นก่อนเอง
export const BOOT_ENTRY = ['bash', '-c'];
export const BOOT_CMD = ['nohup bash /workspace-global/tools/boot.sh action >/dev/null 2>&1 & exec /start.sh'];
export const hasBoot = (j) => /boot\.sh/.test(JSON.stringify([j?.cmd, j?.entrypoint, j?.args, j?.dockerStartCmd, j?.dockerArgs].filter(Boolean)));
// ตั้งคำสั่งเริ่มให้ pod เดิม (PATCH) · คืน true/false (ไม่สำเร็จ = เปิดได้ตามเดิม แต่ต้องรัน boot.sh เอง)
// 25 ธ.ค.: การแทนคำสั่งเริ่มเครื่อง (entrypoint/cmd) ทำให้ ComfyUI ไม่ขึ้น → ปิดไว้เป็นค่าเริ่ม · เปิดกลับ MCRICH_POD_BOOTCMD=1
export const BOOTCMD_ON = () => process.env.MCRICH_POD_BOOTCMD === '1';
// ล้างคำสั่งเริ่มที่เคยแทนไว้ → กลับไปใช้คำสั่งเดิมของ template
export async function clearPodBoot(pod, key, f = fetch) {
  try { const r = await f(`https://api.runpod.io/v2/pods/${String(pod).replace(/[^a-z0-9]/gi, '')}`, { method: 'PATCH', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ entrypoint: [], cmd: [] }), signal: AbortSignal.timeout(30000) }); return r.ok; } catch { return false; }
}
export async function setPodBoot(pod, key, f = fetch) {
  try { const r = await f(`https://api.runpod.io/v2/pods/${String(pod).replace(/[^a-z0-9]/gi, '')}`, { method: 'PATCH', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ entrypoint: BOOT_ENTRY, cmd: BOOT_CMD }), signal: AbortSignal.timeout(30000) }); return r.ok; } catch { return false; }
}
// ⏰ ให้ Runpod ปิด pod เองตามเวลา (กันงบบานแม้ Mc Rich ล่ม) · ตั้งได้เฉพาะตอน pod เปิดอยู่
export async function setPodStopAt(pod, key, at, f = fetch) {
  try { const r = await f(`https://api.runpod.io/v2/pods/${String(pod).replace(/[^a-z0-9]/gi, '')}`, { method: 'PATCH', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ stopAt: new Date(at).toISOString() }), signal: AbortSignal.timeout(20000) }); return r.ok; } catch { return false; }
}
// 💰 ประมาณเวลา pod ของงานในคิว (นาที) จากเวลาที่วัดจริง: ภาพ ~1 · ลิปซิงก์ 3–9/ท่อน · HD ~43 วิต่อวิดีโอ 1 วิ · แทนคน/เต้น ~8 · Wan ~5 · ตั้งค่า pod ~12
// 💳 ยอดเงินในบัญชี Runpod (REST v2 GET /billing/balance · ต้องมีสิทธิ์ billing:read) · สำรอง GraphQL myself.clientBalance
export async function runpodBalance(key, f = fetch) {
  let denied = false;
  try { const r = await f('https://api.runpod.io/v2/billing/balance', { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (r.ok) { const j = await r.json(); const usd = Number(j.balanceAmount ?? j.balance); if (Number.isFinite(usd)) return { usd, mode: j.billingMode || '' }; }
    else if (r.status === 401 || r.status === 403) denied = true; } catch {}
  try { const r = await f('https://api.runpod.io/graphql', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ query: '{ myself { clientBalance } }' }), signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({})); const usd = Number(j?.data?.myself?.clientBalance); if (r.ok && !j.errors && Number.isFinite(usd)) return { usd, mode: '' };
    if (r.status === 401 || r.status === 403 || /permission|unauthori|forbidden/i.test(JSON.stringify(j.errors || ''))) denied = true; } catch {}
  return { error: denied ? 'คีย์ Runpod ยังไม่มีสิทธิ์ดูยอดเงิน (Billing: Read)' : 'ดึงยอดเงิน Runpod ไม่ได้', denied };
}
export const POD_SETUP_MIN = 12;
export function jobMin(j, hdRate = 43) {
  const t = `${j?.wf || ''} ${j?.wfName || ''}`;
  if (j?.wf === 'hd' || /SeedVR|1080p|ขยาย/i.test(t)) return Math.max(1, ((Number(j?.ref?.secs || j?.ref?.dur) || 10) * hdRate) / 60);
  if (j?.wf === 'imagine' || /Qwen|สร้างภาพ/i.test(t)) return 1.2 * Math.max(1, Number(j?.ref?.count) || 1) / 1.5;
  if (/ลิปซิงก์|InfiniteTalk/i.test(t)) return 6;
  if (/แทนคน|SCAIL|เต้น/i.test(t)) return 8;
  return 5;
}
export const THB = 35;
export function podEstimate(jobs, rate = 1.41, hdRate = 43) {
  const min = Math.round(POD_SETUP_MIN + jobs.reduce((a, j) => a + jobMin(j, hdRate), 0));
  const thb = Math.round((min / 60) * rate * THB);
  const autoThb = Math.max(40, Math.ceil((thb * 1.5) / 10) * 10); // เผื่อ 50% (เครื่องช้า/ก๊อปโมเดลนาน) · ปัดขึ้นหลักสิบ
  return { jobs: jobs.length, min, thb, autoThb };
}
export const POD_GPUS = ['NVIDIA RTX PRO 6000 Blackwell Server Edition MIG 2g.48gb', 'NVIDIA L40S', 'NVIDIA RTX 6000 Ada Generation', 'NVIDIA RTX PRO 6000 Blackwell Server Edition'];
export async function createPod(spec, gpus, env, key, f = fetch) {
  let last = '';
  for (const id of [...new Set(gpus.filter(Boolean))]) {
    const body = { name: `mcrich-${new Date().toISOString().slice(5, 16).replace(/[-:T]/g, '')}`, templateId: spec.template, ...(BOOTCMD_ON() ? { entrypoint: BOOT_ENTRY, cmd: BOOT_CMD } : {}), gpu: { id, count: 1 }, cloud: spec.cloud || 'SECURE', disk: spec.disk || 150, mounts: { global: [{ volumeId: spec.volumeId, path: spec.path || '/workspace-global' }] }, ports: spec.ports, env };
    try {
      const r = await f('https://api.runpod.io/v2/pods', { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.id) return { ok: true, id: j.id, cost: Number(j.cost) || null, gpu: id };
      last = j.detail || j.title || `HTTP ${r.status}`;
      if (r.status === 402) return { ok: false, stop: true, error: 'เงินในบัญชี Runpod ไม่พอ · เติมเงินก่อน' };
      if (r.status === 401 || r.status === 422) return { ok: false, stop: true, error: podErrTh(last) };
    } catch (e) { last = String(e.message || e).slice(0, 120); }
  }
  return { ok: false, error: podErrTh(last) };
}
export function registerComfy(app, { q, auth, wrap, log, DATA_DIR, drama, assemble = null, notify = null, link = '' }) {
  const DIR = path.join(DATA_DIR, 'comfy');
  const WF = path.join(DIR, 'workflows'), JOBS = path.join(DIR, 'jobs'), OUT = path.join(DIR, 'out'), CAST = path.join(DIR, 'cast'), TMP = path.join(DIR, 'tmp');
  for (const d of [WF, JOBS, OUT, CAST, TMP]) fs.mkdirSync(d, { recursive: true });
  const CFG = path.join(DIR, 'config.json');
  const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const writeJ = (f, o) => { fs.writeFileSync(`${f}.tmp`, JSON.stringify(o)); fs.renameSync(`${f}.tmp`, f); };
  const cfg = () => readJ(CFG, {}) || {};
  // ⬆️ ประมาณเวลา/ค่าใช้จ่ายรอบ HD: วินาทีที่ pod ใช้ต่อวิดีโอ 1 วิ (วัดจริง 22 ธ.ค. PRO 6000 ครึ่งการ์ด ~43) · ค่า pod $/ชม.
  const hdRate = () => Number(cfg().hdRate) || 43;
  const podRate = () => Number(cfg().podRate) || 1.41;
  const base = () => {
    const c = cfg(); const v = String(c.base || process.env.COMFYUI_URL || '').trim();
    if (!v) return '';
    if (/^https?:\/\//.test(v)) return v.replace(/\/+$/, '');
    return /^[a-z0-9]{6,40}$/i.test(v) ? `https://${v}-8188.proxy.runpod.net` : '';
  };
  const headers = () => {
    const p = process.env.COMFYUI_PASSWORD || '';
    return p ? { authorization: `Basic ${Buffer.from(`${cfg().user || process.env.COMFYUI_USER || 'admin'}:${p}`).toString('base64')}` } : {};
  };
  const offline = (m) => Object.assign(new Error(m), { offline: true });
  const cf = async (p, init = {}) => {
    const b = base(); if (!b) throw offline('ยังไม่ได้ตั้งที่อยู่ ComfyUI (Pod ID)');
    let r;
    try { r = await fetch(`${b}${p}`, { ...init, headers: { ...headers(), ...(init.headers || {}) }, signal: AbortSignal.timeout(init.timeout || 30000) }); }
    catch (e) { throw offline(/abort|timeout/i.test(String(e)) ? 'ComfyUI ไม่ตอบ (pod ปิดอยู่ หรือ ComfyUI ยังไม่พร้อม)' : `ต่อ ComfyUI ไม่ได้: ${String(e.message || e).slice(0, 80)}`); }
    if (r.status === 401 || r.status === 403) throw new Error(`ComfyUI ขอรหัสผ่าน (${r.status}) · ตั้ง COMFYUI_PASSWORD ตอนติดตั้ง`);
    // pod ปิด/ComfyUI ยังไม่ขึ้น: proxy ของ RunPod ตอบ 404/5xx เป็นหน้า HTML
    const html = /text\/html/i.test(r.headers.get('content-type') || '');
    // 404 จาก /prompt, /upload ฯลฯ = เส้นทางของ ComfyUI ที่มีอยู่จริง → แปลว่า proxy หา pod ไม่เจอ (pod ปิด) · ยกเว้น /view ที่ 404 ได้จริงเมื่อไม่มีไฟล์
    if ([502, 503, 504, 520, 521, 522, 523, 524].includes(r.status) || (r.status === 404 && (!p.startsWith('/view') || html))) throw offline(`ComfyUI ยังไม่พร้อม (${r.status}) · pod เปิดอยู่และรัน ComfyUI แล้วหรือยัง`);
    return r;
  };
  const HOOKS = []; // งานเสร็จ/ล้ม → แจ้งโมดูลอื่น (เช่น 🧑‍🎤 รีวิวอวตาร)
  const isAdmin = async (uid) => !!(await q('SELECT is_admin FROM users WHERE id=$1', [uid])).rows[0]?.is_admin;
  const admin = (fn) => wrap(async (req, res) => { if (!(await isAdmin(req.uid))) return res.status(403).json({ error: 'เมนู ComfyUI เปิดให้เฉพาะแอดมิน' }); return fn(req, res); });
  const up = multer({ dest: TMP, limits: { fileSize: 200 * 1024 * 1024, files: 12 } });
  // workflow นี้เหมาะกับหน้าที่ไหน: ดูจากชนิดโหนด + ชื่อไฟล์โมเดลใน workflow · ไม่รู้จักตระกูลโมเดล = null (แสดงทุกปุ่มที่ช่องตรง)
  const ROLE_SIG = { lipsync: /infinite_?talk|multi_?talk/i, motion: /i2v|image_?to_?video|imagetovideo/i, sfx: /mmaudio/i, tdance: /animate/i, treplace: /animate/i, tmusic: /danc/i };
  const wfFits = (w) => {
    const sig = Object.values(w?.api || {}).map((n) => [n?.class_type || '', ...Object.values(n?.inputs || {}).filter((v) => typeof v === 'string' && /\.(safetensors|gguf|pth?|ckpt|bin)$/i.test(v))].join(' ')).join(' ');
    const fam = { talk: ROLE_SIG.lipsync.test(sig), sfx: ROLE_SIG.sfx.test(sig), anim: ROLE_SIG.tdance.test(sig) || /scail/i.test(sig), dance: ROLE_SIG.tmusic.test(sig) };
    // SCAIL (WanSCAILToVideo) = แทนคนในคลิป (ไม่มีคำว่า animate ในชื่อโหนด)
    const out = [];
    // 2 คน = InfiniteTalk + Load Audio 2 ช่องขึ้นไป
    if (fam.talk) out.push(Object.values(w?.api || {}).filter((n) => /LoadAudio/i.test(n?.class_type || '')).length >= 2 ? 'lipsync2' : 'lipsync');
    if (fam.sfx) out.push('sfx');
    if (fam.dance) out.push('tmusic');
    else if (fam.anim) out.push('tdance', 'treplace');
    if (!fam.talk && !fam.anim && !fam.dance && ROLE_SIG.motion.test(sig)) out.push('motion');
    return out.length ? out : null;
  };
  const wfList = () => fs.readdirSync(WF).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(WF, f))).filter(Boolean).sort((a, b) => b.at - a.at);
  const wfGet = (id) => (/^[\w-]{4,40}$/.test(id || '') ? readJ(path.join(WF, `${id}.json`)) : null);
  const jobGet = (id) => (/^[\w-]{4,40}$/.test(id || '') ? readJ(path.join(JOBS, `${id}.json`)) : null);
  const jobView = (j) => j && ({ hd: j.hd || null, kept: j.kept || 0, chained: j.chained || '', chainErr: j.chainErr || '', id: j.id, wf: j.wf, wfName: j.wfName, status: j.status, error: j.error, at: j.at, done: j.done, outputs: j.outputs || [], ref: j.ref || null, queue: j.queue ?? null, label: j.label || '', code: j.code || '', why: ['waiting', 'held'].includes(j.status) ? j.why || '' : '', made: j.made || j.at });

  // ---- ตั้งค่า / ทดสอบ ----
  app.get('/api/comfy/config', auth, admin(async (_req, res) => {
    const c = cfg(); res.json({ base: c.base || '', url: base(), user: c.user || '', hasPass: !!process.env.COMFYUI_PASSWORD, two: c.two || '', autoStop: !!c.autoStop, autoStart: !!c.autoStart, autoNew: c.autoNew !== false, startDelay: c.startDelay || 0, gate: c.gate || null, hasRunpodKey: !!process.env.RUNPOD_API_KEY, idleMin: STOP_IDLE_MIN, stopped: c.stopped || null, lipsync: c.lipsync || '', lipsync2: c.lipsync2 || '', motion: c.motion || '', sfx: c.sfx || '', tdance: c.tdance || '', treplace: c.treplace || '', tmusic: c.tmusic || '', tail: c.tail === undefined ? TAIL_DEF : tailSec(c.tail), hdTile: c.hdTile || 1024, hdHold: c.hdHold === true, hdRate: hdRate(), podRate: podRate() });
  }));
  app.put('/api/comfy/config', auth, admin(async (req, res) => {
    const b = req.body || {}; const c = cfg();
    if (b.base !== undefined) { const v = clean(b.base, 200).replace(/\/+$/, ''); const m = v.match(/^https?:\/\/([a-z0-9]{6,40})-8188\.proxy\.runpod\.net/i); c.base = m ? m[1] : v; delete c.gate; }
    if (b.user !== undefined) c.user = clean(b.user, 40);
    if (b.hdTile !== undefined) c.hdTile = [1024, 1536, 2048].includes(Number(b.hdTile)) ? Number(b.hdTile) : 1024; // ⬆️ HD: ขนาดชิ้นถอดภาพ (ค่าเริ่ม 1024 ที่ทดสอบแล้ว)
    if (b.lipsync !== undefined) c.lipsync = wfGet(b.lipsync) ? b.lipsync : '';
    if (b.lipsync2 !== undefined) c.lipsync2 = wfGet(b.lipsync2) ? b.lipsync2 : '';   // 🎭 คลิปพูด 2 คนในเฟรมเดียว (InfiniteTalk two_speakers: ภาพ + เสียง 2 ช่อง)
    if (b.motion !== undefined) c.motion = wfGet(b.motion) ? b.motion : '';   // ภาพเคลื่อนไหวบรรทัดบรรยาย (Wan i2v: ภาพ + ข้อความ)
    for (const k of ['tdance', 'treplace', 'tmusic']) if (b[k] !== undefined) c[k] = wfGet(b[k]) ? b[k] : ''; // 🕺 คลิปเทรนด์: เต้นตาม (Wan Animate 2) · แทนคนในคลิป (Wan 2.2 Animate Mix) · เต้นจากเพลง (Wan Dancer)
    if (b.sfx !== undefined) c.sfx = wfGet(b.sfx) ? b.sfx : '';               // เสียงเฉพาะจุดจากวิดีโอ (MMAudio: วิดีโอ + ข้อความ)
    if (b.tail !== undefined) c.tail = tailSec(b.tail);
    if (b.autoStop !== undefined) c.autoStop = !!b.autoStop;
    if (b.autoStart !== undefined) { c.autoStart = !!b.autoStart; if (c.autoStart) c.autoStop = true; delete c.startHold; }   // ▶️ เปิด pod เองเมื่อมีงานรอ (บังคับเปิดปิดอัตโนมัติด้วย กันลืมปิด)
    if (b.autoNew !== undefined) c.autoNew = !!b.autoNew;   // 🆕 เปิด pod เดิมไม่ได้เกิน NEW_AFTER นาที → สร้าง pod ใหม่เอง
    if (Array.isArray(b.podGpus)) c.podGpus = b.podGpus.map((x) => clean(x, 80)).filter(Boolean).slice(0, 6);
    if (b.startDelay !== undefined) c.startDelay = [0, 30, 60, 120, 240].includes(Number(b.startDelay)) ? Number(b.startDelay) : 0;   // รอรวมงานกี่นาทีก่อนเปิด
    if (b.hdHold !== undefined) c.hdHold = !!b.hdHold;   // ⬆️ กด HD = พักไว้ใน "คิว HD" ก่อน (ต้องเปิดเอง) · ค่าเริ่ม = ส่งเข้าคิว pod ทันทีแบบเดิม
    if (b.hdRate !== undefined) { const v = Number(b.hdRate); if (v >= 5 && v <= 300) c.hdRate = v; }   // วินาทีที่ pod ใช้ต่อวิดีโอ 1 วินาที (วัดจริงแล้วแก้)
    if (b.podRate !== undefined) { const v = Number(b.podRate); if (v > 0 && v <= 20) c.podRate = v; }   // ค่า pod $/ชม.
    if (b.two !== undefined) c.two = ['', 'face', 'face_more'].includes(b.two) ? b.two : '';   // 🎭 ปรับคลิป 2 คน: face = หน้ากากเฉพาะหัว-ไหล่ (ลดปากคนฟังขยับ) · face_more = + ขยับมากขึ้น                    // ⏹️ ปิด pod อัตโนมัติเมื่อคิวหมด (ต้องมี RUNPOD_API_KEY)
    writeJ(CFG, c); res.json({ ok: true, url: base() });
  }));
  app.get('/api/comfy/test', auth, admin(async (_req, res) => {
    const r = await cf('/system_stats', { timeout: 15000 });
    if (!r.ok) return res.status(502).json({ error: `ComfyUI ตอบ ${r.status}` });
    const s = await r.json().catch(() => ({}));
    let queue = null; try { const qq = await (await cf('/queue')).json(); queue = { running: (qq.queue_running || []).length, pending: (qq.queue_pending || []).length }; } catch {}
    const d = (s.devices || [])[0] || {};
    lastCheck = 0; setTimeout(tick, 500); // pod เพิ่งเปิด → ส่งงานที่รอทันที
    res.json({ ok: true, waiting: waitingJobs().length, version: s.system?.comfyui_version || '', gpu: d.name || '', vram: d.vram_total ? Math.round(d.vram_total / 2 ** 30) : null, vramFree: d.vram_free ? Math.round(d.vram_free / 2 ** 30) : null, queue });
  }));

  // ---- workflow ----
  app.get('/api/comfy/workflows', auth, admin(async (_req, res) => {
    res.json({ items: wfList().map((w) => ({ id: w.id, name: w.name, at: w.at, inputs: w.inputs, fits: wfFits(w) })), lipsync: cfg().lipsync || '', lipsync2: cfg().lipsync2 || '', motion: cfg().motion || '', sfx: cfg().sfx || '' });
  }));
  app.post('/api/comfy/workflows', auth, up.single('file'), admin(async (req, res) => {
    let txt = req.body?.json || '';
    if (req.file) { txt = fs.readFileSync(req.file.path, 'utf8'); fs.rm(req.file.path, { force: true }, () => {}); }
    let api; try { api = JSON.parse(txt); } catch { return res.status(400).json({ error: 'ไฟล์ไม่ใช่ JSON' }); }
    if (Array.isArray(api?.nodes)) return res.status(400).json({ error: 'นี่คือ workflow แบบหน้าจอ · ใน ComfyUI ใช้เมนู Workflow → Export (API) แล้วอัปโหลดไฟล์นั้นแทน' });
    if (api?.prompt && typeof api.prompt === 'object') api = api.prompt;
    if (!Object.values(api || {}).some((n) => n?.class_type)) return res.status(400).json({ error: 'ไม่พบโหนดใน workflow (ต้องเป็นไฟล์ Export (API))' });
    const id = crypto.randomBytes(5).toString('hex');
    const w = { id, name: clean(req.body?.name, 60) || clean(req.file?.originalname, 60).replace(/\.json$/i, '') || 'workflow', at: Date.now(), api, inputs: detectInputs(api) };
    writeJ(path.join(WF, `${id}.json`), w);
    res.json({ id, name: w.name, inputs: w.inputs });
  }));
  app.patch('/api/comfy/workflows/:id', auth, admin(async (req, res) => {
    const w = wfGet(req.params.id); if (!w) return res.status(404).json({ error: 'ไม่พบ workflow' });
    if (req.body?.name) w.name = clean(req.body.name, 60);
    writeJ(path.join(WF, `${w.id}.json`), w); res.json({ ok: true });
  }));
  app.delete('/api/comfy/workflows/:id', auth, admin(async (req, res) => {
    const w = wfGet(req.params.id); if (w) fs.rmSync(path.join(WF, `${w.id}.json`), { force: true });
    const c = cfg(); let ch = false; for (const k of ['lipsync', 'motion', 'sfx', 'tdance', 'treplace', 'tmusic']) if (c[k] === req.params.id) { c[k] = ''; ch = true; } if (ch) writeJ(CFG, c);
    res.json({ ok: true });
  }));

  // ---- ส่งงาน ----
  // อัปโหลดเข้า input/<subfolder>/<name> ของ ComfyUI (โครงเดียวกับ Drive)
  const uploadTo = async (file, name, subfolder = 'mcrich') => {
    const fd = new FormData();
    fd.append('image', new Blob([fs.readFileSync(file)]), name);
    fd.append('overwrite', 'true');
    fd.append('type', 'input');
    if (subfolder) fd.append('subfolder', subfolder);
    const r = await cf('/upload/image', { method: 'POST', body: fd, timeout: 180000 });
    if (!r.ok) throw new Error(`อัปโหลดไฟล์เข้า ComfyUI ไม่สำเร็จ (${r.status})`);
    const j = await r.json(); return j.subfolder ? `${j.subfolder}/${j.name}` : j.name;
  };
  async function submit({ w, values = {}, files = {}, ref = null, label = '', uid = 0, code = '', prefix = '', talkSecs = 0, motionSecs = 0, uploads = [], jobId = '' }) {
    for (const u of uploads) await uploadTo(u.path, u.as, u.sub); // ไฟล์อ้างอิงที่ต้องขึ้น pod ก่อน (เช่น ภาพอ้างอิงของ 🎨 สร้างภาพ)
    const api = JSON.parse(JSON.stringify(w.api));
    if (talkSecs) setTalkLength(api, talkSecs);
    if (motionSecs) setMotionLength(api, motionSecs);
    // ไฟล์ผลลัพธ์บน Runpod ลง output/<prefix> ตามรหัสบรรทัด (โหนด Save/Video Combine ที่มีช่อง filename_prefix)
    if (prefix) for (const n of Object.values(api)) if (n?.inputs && typeof n.inputs.filename_prefix === 'string') n.inputs.filename_prefix = prefix;
    for (const inp of w.inputs) {
      const n = api[inp.node]; if (!n) continue;
      if (['image', 'audio', 'video'].includes(inp.kind)) {
        const f = files[inp.key];
        if (f) n.inputs[inp.input] = await uploadTo(f.path, f.as || `mcrich_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}${path.extname(f.name || f.path) || (inp.kind === 'audio' ? '.mp3' : '.png')}`, f.sub ?? 'mcrich');
      } else if (inp.kind === 'seed') {
        const v = values[inp.key];
        n.inputs[inp.input] = v === '' || v == null || v === 'random' ? Math.floor(Math.random() * 2 ** 48) : Number(v) || 0;
      } else if (values[inp.key] !== undefined && values[inp.key] !== '') {
        n.inputs[inp.input] = inp.kind === 'number' ? Number(values[inp.key]) : String(values[inp.key]).slice(0, 8000);
      }
    }
    const r = await cf('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: api, client_id: 'mcrich' }), timeout: 60000 });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.prompt_id) {
      const ne = Object.values(j.node_errors || {}).flatMap((e) => (e.errors || []).map((x) => `${e.class_type}: ${x.message}${x.details ? ` (${x.details})` : ''}`));
      const err = new Error(`ComfyUI ไม่รับงาน: ${clean(ne.join(' · ') || j.error?.message || r.status, 300)}`);
      // รายชื่อโมเดลว่าง ("not in []") = pod เพิ่งเปิด ComfyUI ยังโหลดโมเดลไม่เสร็จ → ถือว่ายังไม่พร้อม รอคิวแล้วส่งใหม่เอง (ไม่ขึ้นพัง)
      if (ne.length && ne.every((m) => /not in \[\]/.test(m))) { err.offline = true; err.message = 'ComfyUI ยังโหลดโมเดลไม่เสร็จ · รอส่งใหม่อัตโนมัติ'; }
      throw err;
    }
    const id = jobId || crypto.randomBytes(6).toString('hex');
    const old = jobId ? jobGet(jobId) : null;
    const job = { id, pid: j.prompt_id, wf: w.id, wfName: w.name, status: 'queued', at: Date.now(), made: old?.made || Date.now(), ref, label, outputs: [], uid: Number(uid) || 0, code };
    writeJ(path.join(JOBS, `${id}.json`), job);
    return job;
  }
  // ---- คิวรอ pod: pod ปิด/ออฟไลน์ → เก็บงาน + ไฟล์ไว้ในเซิร์ฟเวอร์ แล้วส่งเองทันทีที่ pod เปิด (เรียงตามลำดับที่สั่ง) ----
  const PEND = path.join(DIR, 'pending'); fs.mkdirSync(PEND, { recursive: true });
  const waitingJobs = () => fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter((j) => j?.status === 'waiting').sort((a, b) => a.made - b.made);
  function park(args, why = '') {
    const id = crypto.randomBytes(6).toString('hex'); const d = path.join(PEND, id); fs.mkdirSync(d, { recursive: true });
    const keep = (f, i) => { if (!f?.path || !fs.existsSync(f.path)) return f; const dst = path.join(d, `${i}${path.extname(f.path) || path.extname(f.name || '') || ''}`); fs.copyFileSync(f.path, dst); return { ...f, path: dst }; };
    let n = 0;
    const files = Object.fromEntries(Object.entries(args.files || {}).map(([k, f]) => [k, keep(f, `f${n++}`)]));
    const uploads = (args.uploads || []).map((u) => keep(u, `u${n++}`));
    const spec = { ...args, files, uploads, w: { id: args.w.id, name: args.w.name, api: args.w.api, inputs: args.w.inputs } };
    const job = { id, wf: args.w.id, wfName: args.w.name, status: 'waiting', at: Date.now(), made: Date.now(), ref: args.ref || null, label: args.label || '', outputs: [], uid: Number(args.uid) || 0, code: args.code || '', spec, why };
    writeJ(path.join(JOBS, `${id}.json`), job);
    return job;
  }
  // ส่งงานทันทีถ้า pod ออนไลน์ · ถ้า pod ปิด หรือมีงานรอคิวอยู่แล้ว → ต่อท้ายคิว (ลำดับไม่สลับ)
  async function submitOrWait(args) {
    if (waitingJobs().length) return park(args, 'มีงานรอคิวอยู่ก่อน');
    if (cfg().gate) return park(args, 'pod กำลังเปิด/ตั้งค่า');
    try { return await submit(args); } catch (e) { if (e.offline) return park(args, e.message); throw e; }
  }
  let lastCheck = 0;
  async function dispatchWaiting() {
    const list = waitingJobs(); if (!list.length) return;
    if (Date.now() - lastCheck < 15000) return; lastCheck = Date.now();
    try { const r = await cf('/system_stats', { timeout: 10000 }); if (!r.ok) return; } catch { return; } // pod ยังไม่เปิด
    if (!(await bootOk())) return; // Mc Rich เพิ่งสั่งเปิด pod → รอ boot.sh ตั้งค่าเสร็จก่อน
    log('comfy queue', `pod ออนไลน์ · ส่งงานที่รอ ${list.length} งาน`);
    for (const j of list) {
      try { const nj = await submit({ ...j.spec, jobId: j.id }); fs.rmSync(path.join(PEND, j.id), { recursive: true, force: true }); await emitState(nj); }
      catch (e) {
        if (e.offline) { log('comfy queue', 'pod หลุดระหว่างส่ง · รอรอบถัดไป'); return; }
        const cur = jobGet(j.id) || j; cur.status = 'error'; cur.error = clean(e.message, 300); delete cur.spec; writeJ(path.join(JOBS, `${j.id}.json`), cur);
        fs.rmSync(path.join(PEND, j.id), { recursive: true, force: true });
      }
    }
  }
  app.post('/api/comfy/run', auth, up.any(), admin(async (req, res) => {
    const files = {};
    try {
      const w = wfGet(req.body?.wf); if (!w) return res.status(404).json({ error: 'ไม่พบ workflow' });
      for (const f of req.files || []) files[f.fieldname.replace(/^f:/, '')] = { path: f.path, name: f.originalname };
      let values = {}; try { values = JSON.parse(req.body?.values || '{}'); } catch {}
      const job = await submitOrWait({ w, values, files, label: clean(req.body?.label, 80), uid: req.uid });
      res.json({ job: jobView(job) });
    } catch (e) { res.status(502).json({ error: e.message }); }
    finally { for (const f of req.files || []) fs.rm(f.path, { force: true }, () => {}); }
  }));

  // ---- บทละคร: ภาพตัวละคร + คลิปพูดต่อบรรทัด ----
  const castImg = (itemId, castId) => path.join(CAST, `${Number(itemId)}-${String(castId).replace(/[^\w-]/g, '')}.img`);
  app.post('/api/comfy/cast-image', auth, up.single('img'), admin(async (req, res) => {
    try {
      if (!req.file || !/^image\//.test(req.file.mimetype)) return res.status(400).json({ error: 'เลือกไฟล์ภาพ' });
      const it = (await q("SELECT id FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [req.body?.itemId, req.uid])).rows[0];
      if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
      const dst = castImg(it.id, req.body?.castId); fs.copyFileSync(req.file.path, dst);
      fs.writeFileSync(`${dst}.ext`, path.extname(req.file.originalname || '.png').toLowerCase() || '.png');
      res.json({ at: Date.now() });
    } finally { if (req.file) fs.rm(req.file.path, { force: true }, () => {}); }
  }));
  app.get('/api/comfy/cast-image/:item/:cast', auth, admin(async (req, res) => {
    const it = (await q("SELECT id FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [req.params.item, req.uid])).rows[0];
    const f = it && castImg(it.id, req.params.cast);
    if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ยังไม่มีภาพตัวละคร' });
    const ext = fs.existsSync(`${f}.ext`) ? fs.readFileSync(`${f}.ext`, 'utf8') : '.png';
    res.setHeader('content-type', MEDIA[ext] || 'image/png'); fs.createReadStream(f).pipe(res);
  }));
  // ดึงท่าตัวละครจาก pod: อ่าน input/char/index.json (สร้างด้วย `mcs index`) แล้วนำเข้าคลังตัวละคร
  const POSE_RE = /^([a-z0-9-]{1,20})_(front|3q|side-l|side-r|back)_(full|half|close|sheet)_([a-z][a-z0-9]{0,15})(?:-([a-z0-9-]{1,12}))?_\d{1,3}\.(png|jpe?g|webp)$/;
  app.post('/api/comfy/import-poses', auth, admin(async (req, res) => {
    if (!drama?.importPose) return res.status(500).json({ error: 'ระบบคลังตัวละครยังไม่พร้อม' });
    let r; try { r = await cf(`/view?${new URLSearchParams({ filename: 'index.json', subfolder: 'char', type: 'input' })}`); } catch (e) { return res.status(400).json({ error: e.message }); }
    if (!r.ok) return res.status(404).json({ error: 'ไม่พบ input/char/index.json บน pod · รัน mcs index ใน terminal ก่อน' });
    let idx; try { idx = JSON.parse(await r.text()); } catch { return res.status(400).json({ error: 'index.json อ่านไม่ได้' }); }
    const n = { ok: 0, dup: 0, skip: 0, err: 0 }; const bad = [];
    for (const rel of (idx.files || []).slice(0, 300)) {
      const [slug, file, extra] = String(rel).split('/');
      const m = !extra && file && POSE_RE.exec(file);
      if (!m || m[1] !== slug) { n.skip++; bad.push(rel); continue; }
      try {
        const v = await cf(`/view?${new URLSearchParams({ filename: file, subfolder: `char/${slug}`, type: 'input' })}`, { timeout: 60000 });
        if (!v.ok) throw new Error(String(v.status));
        const buf = Buffer.from(await v.arrayBuffer()); const ext = `.${m[6].replace('jpeg', 'jpg')}`;
        const st = drama.importPose(req.uid, slug, { buf, ext, src: `pod:char/${rel}@${buf.length}`, view: m[2], frame: m[3], act: m[4], mood: m[5] || '' });
        n[st] = (n[st] || 0) + 1; if (st === 'full' || st === 'bad') bad.push(`${rel} (${st})`);
      } catch (e) { n.err++; bad.push(`${rel} (${String(e.message || e).slice(0, 40)})`); }
    }
    res.json({ ...n, bad: bad.slice(0, 20) });
  }));
  // คลิปพูด 1 บรรทัด: ภาพ (ท่าในคลัง หรือภาพช็อตที่ส่งมา) + เสียงบรรทัด → InfiniteTalk · คืนงาน หรือ throw { status, message }
  const bad = (status, message) => Object.assign(new Error(message), { status });
  // 🎭 คู่เข้าเฟรมรวม: L.two = บรรทัดนี้ + บรรทัดพูดถัดไปของอีกคน (ติดกัน) · ต้องตรงกับแอป (stPair)
  // ประมาณความยาวคลิปพูดก่อนส่งทำ (เสียง ÷ ความเร็ว + เว้นระหว่างคน 0.25 + ช่วงค้างท้าย) · ตรงกับ chainTalk/chainTalk2
  async function estTalk(itemId, D, lines) {
    let t = 0;
    for (const L of lines) t += (await audioSecs(path.join(DATA_DIR, 'script-audio', String(itemId), L.audio.f))) / (Number(lineSpeed(D, L)) || 1);
    return t + (lines.length > 1 ? 0.25 : 0) + (cfg().tail === undefined ? TAIL_DEF : tailSec(cfg().tail));
  }
  function stPair(B, L) {
    if (B.phone?.on || !L?.two || !L.c || L.c === '_nar') return null; const ls = B.lines || []; const N = ls[ls.indexOf(L) + 1]; // 📞 โทรคุย = อยู่คนละที่ ไม่รวมเฟรม
    return N && N.c && N.c !== '_nar' && N.c !== L.c && String(N.text || '').trim() ? N : null;
  }
  // ท่าทางคลิปพูด: ตัวละครคุยกับคู่สนทนาจริง ขยับไหล่/แขน/มือตามจังหวะคำพูด สายตาระดับเดียวกับคู่สนทนา · ดึงท่าทาง/อารมณ์จากพรอมต์ช็อตของบรรทัด
  function talkPrompt(at) {
    const sp = String(at.B?.shots?.lines?.[at.L.id] || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const act = sp.find((x) => !/^(The person|The .+ from image\d|Camera angle|Only one person|Draw the product|Outfit|The outfit|Person \d)/i.test(x) && !/image\d/.test(x)) || '';
    const cam = sp.find((x) => /^Camera angle/.test(x)) || '';
    const side = /LEFT side/.test(cam) ? 'just past the camera on frame right' : /RIGHT side/.test(cam) ? 'just past the camera on frame left' : 'just past the camera';
    const tone = clean(at.L.tone || '', 60);
    return [`The person is having a real conversation with someone sitting across from them, speaking the line with natural, lively body language${tone ? ` (${tone})` : ''}.`,
      act && `Action: ${act.replace(/\s+/g, ' ').slice(0, 300)}`,
      'Shoulders, arms and hands move naturally with the rhythm of the speech: relaxed hand gestures, slight lean forward or back, natural breathing, head nods and tilts, eyebrows and cheeks move with the words, natural blinking.',
      `Eyes stay on the conversation partner ${side}, at the same eye level (horizontal gaze, not looking up or down, not into the lens).`,
      'Body stays in the same seat and position, no stiff or frozen arms, no robotic movement. Static camera, realistic lighting, photorealistic.'].filter(Boolean).join(' ');
  }
  async function talkJob({ uid, it, lineId, wf = '', prompt = '', img: shot = null }) {
    const D = it.data || {};
    const at = locate(D, lineId);
    if (!at) throw bad(404, 'ไม่พบบรรทัดนี้ (บันทึกบทก่อน)');
    const L = at.L, E0 = at.E;
    const w = wfGet(wf || cfg().lipsync); if (!w) throw bad(400, 'ยังไม่ได้เลือก workflow คลิปพูด (ตั้งในหน้า ComfyUI)');
    const aSrc = L.audio?.f && /^[\w-]+\.mp3$/.test(L.audio.f) ? path.join(DATA_DIR, 'script-audio', String(it.id), L.audio.f) : null;
    if (!aSrc || !fs.existsSync(aSrc)) throw bad(400, 'บรรทัดนี้ยังไม่มีเสียง (สร้างเสียงก่อน)');
    if (L.c === '_nar') throw bad(400, 'บรรทัดผู้บรรยายไม่มีตัวละครในภาพ');
    // ภาพ: ภาพช็อตที่ส่งมา › ท่าจากคลังตัวละครกลาง (ตามชื่ออังกฤษ) › ภาพเดิมของบท
    const slug = castSlug(D, L.c);
    const pose = shot ? null : drama?.poseFor(uid, slug, L.pose, { anim: true });
    if (!shot && !pose && drama?.sheetOnly?.(uid, slug)) throw bad(400, `ตัวละคร ${slug} มีแต่แผ่นอ้างอิง (หลายมุม) ใช้ทำคลิปพูดตรงๆ ไม่ได้ · ทำ 🎨 ภาพช็อต แล้วเลือกภาพก่อน`);
    const img = shot || pose?.file || castImg(it.id, L.c);
    if (!fs.existsSync(img)) throw bad(400, 'ตัวละครนี้ยังไม่มีภาพ (เพิ่มท่าที่หน้าแรกของบท)');
    const sped = await speedFile(aSrc, lineSpeed(D, L)).catch(() => aSrc);
    const tl = cfg().tail === undefined ? TAIL_DEF : tailSec(cfg().tail);
    const padOut = path.join(TMP, `pad_${crypto.randomBytes(5).toString('hex')}.mp3`);
    const audio = await padAudio(sped, tl, padOut);
    try {
      const code = storyCode(D) ? lineCode(D, at.ei, at.si, at.bi, at.li, slug) : '';
      const dir = code ? subDir(D, at.ei, at.si, at.bi) : 'mcrich';
      const imgIn = w.inputs.find((x) => x.kind === 'image'), audIn = w.inputs.find((x) => x.kind === 'audio');
      if (!imgIn || !audIn) throw bad(400, 'workflow นี้ไม่มีช่องรับภาพ (Load Image) และเสียง (Load Audio)');
      const ext = shot ? (path.extname(shot) || '.png') : fs.existsSync(`${img}.ext`) ? fs.readFileSync(`${img}.ext`, 'utf8') : '.png';
      const values = {};
      const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
      // คลิปพูดจากภาพช็อต: ไม่มีพรอมต์ส่งมา → เขียนท่าทางตามบท (ท่าเดิมของ workflow สั่ง "ขยับเล็กน้อย" ทำให้แขน/ตัวแข็ง)
      if (txt && !prompt && shot) prompt = talkPrompt(at);
      if (txt && prompt) values[txt.key] = clean(prompt, 1000);
      const imgFile = shot ? { path: img, name: `shot${ext}`, as: `${code || `shot_${crypto.randomBytes(3).toString('hex')}`}_shot${ext}`, sub: dir }
        : pose ? { path: img, name: pose.name, as: pose.name, sub: pose.sub } : { path: img, name: `cast${ext}`, ...(code ? { as: `${slug}_legacy${ext}`, sub: `char/${slug}` } : {}) };
      const audFile = { path: audio, name: 'line.mp3', ...(code ? { as: `${code}.mp3`, sub: dir } : {}) };
      const talkSecs = await audioSecs(audio);
      if (talkTooLong(talkSecs)) throw bad(400, `บรรทัดนี้เสียงยาว ${talkSecs.toFixed(1)} วิ เกิน ${TALK_MAX} วิ · ไม่ได้ทำคลิป (กันท้ายถูกตัด) · แบ่งบรรทัดให้สั้นลงหรือเร่งความเร็วเสียง`);
      return await submitOrWait({ w, values, talkSecs, files: { [imgIn.key]: imgFile, [audIn.key]: audFile }, ref: { itemId: it.id, lineId: L.id }, label: `${code || E0?.title || ''} · ${clean(L.text, 40)}`, uid, code, prefix: code ? `${dir}/${code}` : '' });
    } finally { if (audio === padOut) fs.rm(padOut, { force: true }, () => {}); }
  }
  app.post('/api/comfy/run-line', auth, admin(async (req, res) => {
    const b = req.body || {};
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [b.itemId, req.uid])).rows[0];
    if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    try { const job = await talkJob({ uid: req.uid, it, lineId: b.lineId, wf: b.wf, prompt: b.prompt }); res.json({ job: jobView(job) }); }
    catch (e) { res.status(e.status || 502).json({ error: e.message }); }
  }));

  // ---- 🚀 ฉากย่อยพร้อมผลิต: ภาพช็อตทุกบรรทัด (พรอมต์ที่อนุมัติแล้ว) → คลิปพูดต่ออัตโนมัติเมื่อภาพเสร็จ ----
  // ลำดับภาพอ้างอิง (ต้องตรงกับฝั่งแอป): image1 ท่าตัวละคร · image2 ภาพฉาก (ถ้ามี) · ถัดไป สินค้าที่ตัวละครใช้ · สินค้าในฉาก
  const subFind = (D, subId) => { for (const [ei, E] of (D.eps || []).entries()) for (const [si, S] of (E.scenes || []).entries()) for (const [bi, B] of (S.subs || []).entries()) if (B.id === subId) return { E, S, B, ei, si, bi }; return null; };
  app.post('/api/comfy/run-sub', auth, admin(async (req, res) => {
    const b = req.body || {};
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [b.itemId, req.uid])).rows[0];
    if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const D = it.data || {}; const at = subFind(D, String(b.subId || ''));
    if (!at) return res.status(404).json({ error: 'ไม่พบฉากย่อยนี้' });
    const { B } = at;
    if (B.pass) return res.status(409).json({ error: 'ฉากย่อยนี้ผ่านแล้ว (ล็อกไว้) · ปลดล็อกในบอร์ดฉากก่อนทำใหม่' });
    if (!B.shots?.ok) return res.status(400).json({ error: 'อนุมัติพรอมต์ช็อตของฉากย่อยนี้ก่อน' });
    // review = ทำภาพช็อตอย่างเดียว (ยังไม่ทำคลิป) ให้ตรวจตัวละคร/สินค้า/องค์ประกอบก่อน → อนุมัติที่ /run-sub-clips · lineIds = ทำใหม่เฉพาะบางบรรทัด
    const review = b.review === true; const only = Array.isArray(b.lineIds) && b.lineIds.length ? new Set(b.lineIds.slice(0, 60).map(String)) : null;
    // โหมดเล่าเรื่อง (D.mode = narrate): บรรทัดบรรยายได้ภาพช็อตด้วย → ภาพเคลื่อนไหว (ถ้าตั้ง workflow) แทนคลิปพูด
    const tell = D.mode === 'narrate';
    const isNar = (L) => !L.c || L.c === '_nar';
    const lines = (B.lines || []).filter((L) => String(L.text || '').trim() && (!isNar(L) || tell) && (!only || only.has(String(L.id))));
    if (!lines.length) return res.status(400).json({ error: tell ? 'ฉากย่อยนี้ยังไม่มีบท' : 'ฉากย่อยนี้ไม่มีบทพูดของตัวละคร' });
    if (!review && lines.some((L) => !isNar(L)) && !wfGet(cfg().lipsync)) return res.status(400).json({ error: 'ยังไม่ได้เลือก workflow คลิปพูด (ตั้งในหน้า ComfyUI)' });
    const loc = B.loc?.slug ? drama?.locFor?.(req.uid, String(B.loc.slug), String(B.loc.id || '')) : null;
    const chars = new Map((drama?.charList?.(req.uid) || []).map((m) => [m.slug, m]));
    // ภาพฉากมุมอื่นของคนพูดคนที่ 2+ · ต้องตรงกับแอป (stLocAlt): ภาพอื่นใน slug เดิม → สถานที่ตระกูลเดียวกัน (ตัด -คำท้าย) เรียงตามชื่อ
    const talkOrder = [...new Set((B.lines || []).filter((L) => L.c && L.c !== '_nar' && String(L.text || '').trim()).map((L) => L.c))];
    const fam = (sl) => String(sl).replace(/-[a-z0-9]+$/, '');
    const locAlt = (L) => {
      // 📞 โทรคุย: ตัวละครที่ตั้งฉากของตัวเองไว้ ใช้ฉากนั้น (อยู่คนละที่) · ต้องตรงกับแอป (stLocAlt)
      const pl = B.phone?.on && B.phone.locs?.[L.c]; if (pl?.slug) { const r = drama?.locFor?.(req.uid, String(pl.slug), String(pl.id || '')); if (r) return { ...r, label: String(pl.slug) }; }
      if (!loc) return null; const k = talkOrder.indexOf(L.c); if (k < 1) return { ...loc, label: B.loc.slug };
      const all = drama?.locList?.(req.uid) || []; const bm = all.find((m) => m.slug === B.loc.slug);
      const AO = ['reverse', 'mid', 'wide', 'high']; const angSort = (imgs) => imgs.map((im, i) => [im, AO.includes(im.angle) ? AO.indexOf(im.angle) : 9, i]).sort((a, b) => a[1] - b[1] || (a[1] < 9 ? b[2] - a[2] : a[2] - b[2])).map((x) => x[0]); // มุมซ้ำ → ภาพใหม่สุดก่อน (ตรงกับแอป)
      const cand = [...angSort((bm?.imgs || []).filter((x) => x.id !== loc.id)).map((im) => [bm.slug, im.id]),
        ...all.filter((m) => m.slug !== B.loc.slug && fam(m.slug) === fam(B.loc.slug) && fam(m.slug) !== m.slug && fam(m.slug).includes('-')).sort((a, b) => (a.slug < b.slug ? -1 : 1)).map((m) => [m.slug, (m.imgs.find((x) => x.id === m.main) || m.imgs[0])?.id]).filter((x) => x[1])];
      if (!cand.length) return { ...loc, label: B.loc.slug };
      const [sl, id] = cand[(k - 1) % cand.length]; const r = drama?.locFor?.(req.uid, sl, id); return r ? { ...r, label: sl } : { ...loc, label: B.loc.slug };
    };
    const plan = []; const miss = []; const pairSkip = new Set();
    for (const L of lines) {
      if (pairSkip.has(L.id)) continue; // บรรทัดที่สองของคู่ 🎭 อยู่ในภาพเดียวกับบรรทัดก่อนหน้าแล้ว
      const n = (B.lines || []).indexOf(L) + 1; const prompt = String(B.shots.lines?.[L.id] ?? '').slice(0, 8000);
      if (isNar(L)) {
        // บรรทัดบรรยาย: ภาพอ้างอิง = ตัวละครที่เห็นในภาพ (≤2 · ท่า ⭐) + ภาพฉาก · ลำดับต้องตรงกับแอป (stShotRefs)
        const aOk = L.audio?.f && /^[\w-]+\.mp3$/.test(L.audio.f) && fs.existsSync(path.join(DATA_DIR, 'script-audio', String(it.id), L.audio.f)) && !L.stale;
        if (!prompt.trim()) miss.push(`บรรทัด ${n}: ไม่มีพรอมต์ช็อต`);
        if (!aOk) miss.push(`บรรทัด ${n}: ยังไม่มีเสียง/เสียงเก่า`);
        const seen = (Array.isArray(L.see) ? L.see : []).slice(0, 2).map((cid) => { const sl = castSlug(D, cid); const m = chars.get(sl); const p = sl ? drama?.poseFor(req.uid, sl, (m?.poses || []).some((x) => x.id === m.main) ? m.main : '') : null; if (!p) miss.push(`บรรทัด ${n}: ตัวละคร ${sl || '?'} ยังไม่มีภาพ`); return p && { ...p, label: sl }; }).filter(Boolean);
        const refs = [...seen, loc && { ...loc, label: B.loc.slug }].filter(Boolean).slice(0, 4);
        plan.push({ L, prompt, slug: 'nar', refs, nar: true });
        continue;
      }
      const slug = castSlug(D, L.c); const m = chars.get(slug);
      const pose = drama?.poseFor(req.uid, slug, (m?.poses || []).some((p) => p.id === m.main) ? m.main : L.pose);
      // 🎭 เข้าเฟรมรวม: บรรทัดนี้ + บรรทัดถัดไป (คนละคน) = ภาพ 2 คน 1 ภาพ → คลิปพูด 2 คน (workflow "ลิปซิงก์ 2 คน") · ภาพอ้างอิง = คนพูดคนแรก, คนที่สอง, ภาพฉากหลัก · ต้องตรงกับแอป (stShotRefs)
      const N = stPair(B, L);
      if (N) {
        pairSkip.add(N.id);
        const sl2 = castSlug(D, N.c); const m2 = chars.get(sl2); const pose2 = drama?.poseFor(req.uid, sl2, (m2?.poses || []).some((p) => p.id === m2.main) ? m2.main : N.pose);
        const okA = (x) => x.audio?.f && /^[\w-]+\.mp3$/.test(x.audio.f) && fs.existsSync(path.join(DATA_DIR, 'script-audio', String(it.id), x.audio.f)) && !x.stale;
        if (!prompt.trim()) miss.push(`บรรทัด ${n}: ไม่มีพรอมต์ภาพ 2 คน`);
        if (!pose) miss.push(`บรรทัด ${n}: ตัวละคร ${slug || '?'} ยังไม่มีภาพ`); if (!pose2) miss.push(`บรรทัด ${n + 1}: ตัวละคร ${sl2 || '?'} ยังไม่มีภาพ`);
        if (!okA(L) || !okA(N)) miss.push(`บรรทัด ${n}–${n + 1}: ยังไม่มีเสียง/เสียงเก่า`);
        else { const est = await estTalk(it.id, D, [L, N]); if (talkTooLong(est)) miss.push(`บรรทัด ${n}–${n + 1} (🎭 2 คน): เสียงรวม ${est.toFixed(1)} วิ เกิน ${TALK_MAX} วิ · ปิด 🎭 ให้ทำแยกคลิป หรือแบ่งบรรทัด`); }
        const refs = [pose && { ...pose, label: slug }, pose2 && { ...pose2, label: sl2 }, loc && { ...loc, label: B.loc.slug }].filter(Boolean);
        plan.push({ L, prompt, slug: `${slug}-${sl2}`.slice(0, 20), refs, pair: N });
        continue;
      }
      const aOk = L.audio?.f && /^[\w-]+\.mp3$/.test(L.audio.f) && fs.existsSync(path.join(DATA_DIR, 'script-audio', String(it.id), L.audio.f)) && !L.stale;
      if (!prompt.trim()) miss.push(`บรรทัด ${n}: ไม่มีพรอมต์ช็อต`);
      if (!pose) miss.push(`บรรทัด ${n}: ตัวละคร ${slug || '?'} ยังไม่มีภาพ`);
      if (!aOk) miss.push(`บรรทัด ${n}: ยังไม่มีเสียง/เสียงเก่า`);
      else { const est = await estTalk(it.id, D, [L]); if (talkTooLong(est)) miss.push(`บรรทัด ${n}: เสียงยาว ${est.toFixed(1)} วิ เกิน ${TALK_MAX} วิ · แบ่งบรรทัดให้สั้นลง`); }
      const props = [...new Set([L.prop?.slug, B.prop].filter(Boolean))].map((ps) => [ps, drama?.propFor?.(req.uid, String(ps), '')]);
      for (const [ps, x] of props) if (!x) miss.push(`บรรทัด ${n}: สินค้า ${ps} ยังไม่มีภาพ`);
      // ภาพมือถือสินค้า (บอกขนาดจริง) ต่อท้ายสินค้าที่ตัวละครใช้ · ลำดับต้องตรงกับแอป (stShotRefs)
      const held = L.prop?.slug && L.prop.use !== 'place' ? drama?.propRole?.(req.uid, String(L.prop.slug), 'hand') : null;
      const refs = [pose && { ...pose, label: slug }, locAlt(L), ...props.flatMap(([ps, x]) => [x && { ...x, label: ps }, ps === L.prop?.slug && held && held.id !== x?.id ? { ...held, label: `${ps}-hand` } : null])].filter(Boolean).slice(0, 4);
      plan.push({ L, prompt, slug, refs });
    }
    if (miss.length) return res.status(400).json({ error: `ยังไม่พร้อม: ${miss.slice(0, 6).join(' · ')}${miss.length > 6 ? ` (+${miss.length - 6})` : ''}` });
    const day = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const jobs = [];
    for (const x of plan) {
      const names = x.refs.map((r) => `${r.sub}/${r.name}`); const uploads = x.refs.map((r) => ({ path: r.file, as: r.name, sub: r.sub }));
      const seed = Math.floor(Math.random() * 2 ** 48);
      const code = storyCode(D) ? lineCode(D, at.ei, at.si, at.bi, (B.lines || []).indexOf(x.L), x.slug) : '';
      const api = qwenGraph({ prompt: x.prompt, refs: names, ratio: '9:16', batch: 1, seed, prefix: code ? `${subDir(D, at.ei, at.si, at.bi)}/${code}_shot` : `mcrich/img/${day}/shot` });
      const w = { id: 'imagine', name: '🎨 ภาพช็อต → 🎬 คลิปพูด', api, inputs: [] };
      const next = x.pair ? 'talk2' : x.nar ? (wfGet(cfg().motion) ? 'motion' : 'nar') : 'talk'; const chain = review ? 'hold' : next;
      if (x.nar) w.name = next === 'motion' ? '🎨 ภาพช็อต → 🌫️ ภาพเคลื่อนไหว (บรรยาย)' : '🎨 ภาพช็อต (บรรยาย)';
      if (review) w.name = '🎨 ภาพช็อต (รอตรวจก่อนทำคลิป)';
      jobs.push(await submitOrWait({ w, uploads, ref: { kind: 'imagine', hint: 'shot', prompt: x.prompt.slice(0, 4000), refs: x.refs.map((r) => r.label), ratio: '9:16', count: 1, seed, src: 'run-sub', chain, ctx: { itemId: String(it.id), lineId: x.L.id, slug: x.slug, mood: B.loc?.slug || '', subId: B.id, next, ...(x.pair ? { pair: x.pair.id } : {}) } }, label: `${code || 'shot'} · ภาพช็อต`, uid: req.uid, code }));
    }
    if (review) { // จำภาพที่ลองไว้ในบท (4 ล่าสุด/บรรทัด) ให้เปิดดูได้แม้รายการงานเลื่อนหาย · อ่านบทล่าสุดก่อนเขียน
      const fresh = (await q('SELECT data FROM prompt_items WHERE id=$1 AND user_id=$2', [it.id, req.uid])).rows[0]?.data;
      if (fresh) { for (let i = 0; i < plan.length; i++) { const a = locate(fresh, plan[i].L.id); if (a && jobs[i]?.id) a.L.shotTry = [...(Array.isArray(a.L.shotTry) ? a.L.shotTry : []), jobs[i].id].slice(-4); }
        await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, req.uid, fresh]); }
    }
    res.json({ jobs: jobs.map(jobView) });
  }));
  // 🚶 ช็อตเชื่อมฉาก (ต้นฉากย่อย · ไม่มีเสียงพูด): step=shot → ภาพเฟรมแรก (ตัวละครใน who + ภาพฉากของฉากย่อยนี้) · pick → เลือกภาพ · motion → ภาพเคลื่อนไหว (workflow "ภาพเคลื่อนไหว")
  async function setBridge(uid, itemId, subId, fn) {
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(itemId), uid])).rows[0]; if (!it) throw bad(404, 'ไม่พบบท');
    const D = it.data || {}; let B = null;
    for (const E of D.eps || []) for (const S of E.scenes || []) for (const x of S.subs || []) if (x.id === subId) B = x;
    if (!B?.bridge) throw bad(400, 'ฉากย่อยนี้ยังไม่มีช็อตเชื่อม'); fn(B.bridge, B, D);
    await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, uid, D]);
  }
  app.post('/api/comfy/bridge', auth, admin(async (req, res) => {
    const b = req.body || {}; const subId = clean(b.subId, 40);
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(b.itemId), req.uid])).rows[0];
    if (!it) return res.status(404).json({ error: 'ไม่พบบท' });
    const D = it.data || {}; let B = null;
    for (const E of D.eps || []) for (const S of E.scenes || []) for (const x of S.subs || []) if (x.id === subId) B = x;
    const br = B?.bridge; if (!br) return res.status(400).json({ error: 'ฉากย่อยนี้ยังไม่มีช็อตเชื่อม' });
    if (B.pass) return res.status(409).json({ error: 'ฉากย่อยนี้ผ่านแล้ว (ล็อกไว้) · ปลดล็อกในบอร์ดฉากก่อนทำใหม่' });
    try {
      if (b.step === 'pick') {
        const j = jobGet(String(b.job || '')); const o = j && (j.outputs || []).find((x) => x.f === b.f && x.kind === 'image');
        if (!j || Number(j.uid) !== Number(req.uid) || !o) return res.status(400).json({ error: 'ไม่พบภาพนี้' });
        await setBridge(req.uid, it.id, subId, (x) => { x.shot = { job: j.id, f: o.f }; delete x.clip; });
        return res.json({ ok: true });
      }
      if (b.step === 'motion') {
        const sj = br.shot?.job ? jobGet(br.shot.job) : null; const sf = sj && path.join(OUT, sj.id, br.shot.f);
        if (!sf || !fs.existsSync(sf)) return res.status(400).json({ error: 'เลือกภาพช็อตเชื่อมก่อน' });
        const w = wfGet(cfg().motion); if (!w) return res.status(400).json({ error: 'ยังไม่ได้ตั้ง workflow "ภาพเคลื่อนไหว" ในหน้า ComfyUI · ระหว่างนี้ตอนต่อคลิปจะใช้ภาพที่เลือกซูมช้าแทน' });
        const imgIn = w.inputs.find((x) => x.kind === 'image'); if (!imgIn) return res.status(400).json({ error: 'workflow ภาพเคลื่อนไหวไม่มีช่อง Load Image' });
        const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
        const prompt = `${br.mo || 'The people move naturally through the scene.'} No talking, mouths closed. Static or slow camera, realistic motion, photorealistic.`;
        const t = await submitOrWait({ w, values: txt ? { [txt.key]: prompt } : {}, motionSecs: br.sec || 3, files: { [imgIn.key]: { path: sf, name: `bridge${path.extname(sf)}`, sub: 'mcrich/bridge' } },
          ref: { kind: 'bridge', itemId: it.id, subId, lineId: (B.lines || [])[0]?.id || '' }, label: `🚶 ช็อตเชื่อม · ${clean(B.title, 40)}`, uid: req.uid });
        await setBridge(req.uid, it.id, subId, (x) => { x.clip = t.id; });
        return res.json({ job: jobView(t) });
      }
      // step = shot
      if (!String(br.img || '').trim()) return res.status(400).json({ error: 'ยังไม่มีพรอมต์ภาพช็อตเชื่อม (กด ✨ ให้ AI เสนอ หรือพิมพ์เอง)' });
      const chars = new Map((drama?.charList?.(req.uid) || []).map((m) => [m.slug, m]));
      const people = (br.who || []).slice(0, 2).map((cid) => { const sl = castSlug(D, cid); const m = chars.get(sl); const p = sl ? drama?.poseFor(req.uid, sl, (m?.poses || []).some((x) => x.id === m.main) ? m.main : '') : null; return p ? { ...p, label: sl, cname: (D.cast || []).find((c) => c.id === cid)?.name || sl } : null; }).filter(Boolean);
      const loc = B.loc?.slug ? drama?.locFor?.(req.uid, String(B.loc.slug), String(B.loc.id || '')) : null;
      const refs = [...people, loc && { ...loc, label: B.loc.slug }].filter(Boolean).slice(0, 4);
      const li = refs.length; const locN = loc ? li : 0;
      const head = people.map((p, i) => `${i ? 'The second person' : 'The person'} from image${i + 1} (${p.cname}): exact face, hair and outfit from image${i + 1}.`).join(' ');
      const text = [head, locN ? `Inside the location from image${locN}: keep its decor, materials and lighting.` : '', br.img,
        `Exactly ${people.length || 'the described'} ${people.length === 1 ? 'person' : 'people'} in the frame, no other people, natural real-life proportions, mid-movement, not posing. Photorealistic cinematic still for a Thai drama, vertical 9:16, no text, no logos.`].filter(Boolean).join('\n');
      const names = refs.map((r) => `${r.sub}/${r.name}`); const uploads = refs.map((r) => ({ path: r.file, as: r.name, sub: r.sub }));
      const day = new Date().toISOString().slice(2, 10).replace(/-/g, '');
      const api = qwenGraph({ prompt: text, refs: names, ratio: '9:16', batch: Math.max(1, Math.min(4, Number(b.count) || 2)), seed: Math.floor(Math.random() * 2 ** 48), prefix: `mcrich/img/${day}/bridge` });
      const job = await submitOrWait({ w: { id: 'imagine', name: '🎨 สร้างภาพ (Qwen Image 2.1)', api, inputs: [] }, uploads,
        ref: { kind: 'imagine', hint: 'bridge', prompt: text.slice(0, 4000), refs: refs.map((r) => r.label), ratio: '9:16', ctx: { itemId: String(it.id), subId, bridge: '1' } }, label: `🚶 ภาพช็อตเชื่อม · ${clean(B.title, 40)}`, uid: req.uid });
      await setBridge(req.uid, it.id, subId, (x) => { x.tries = [...(Array.isArray(x.tries) ? x.tries : []), job.id].slice(-4); });
      res.json({ job: jobView(job) });
    } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
  }));
  // ✅ ตรวจภาพช็อตแล้ว → ทำคลิปตามบทจากภาพที่เลือก (บรรทัดละ 1 ภาพ) · picks = [{ lineId, job }]
  app.post('/api/comfy/run-sub-clips', auth, admin(async (req, res) => {
    const b = req.body || {}; const picks = (Array.isArray(b.picks) ? b.picks : []).slice(0, 60);
    if (!picks.length) return res.status(400).json({ error: 'ยังไม่ได้เลือกภาพ' });
    { const it0 = (await q("SELECT data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(b.itemId), req.uid])).rows[0]; const ids = new Set(picks.map((p) => String(p?.lineId || '')));
      for (const E of it0?.data?.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) if (B.pass && (B.lines || []).some((L) => ids.has(L.id))) return res.status(409).json({ error: 'ฉากย่อยนี้ผ่านแล้ว (ล็อกไว้) · ปลดล็อกในบอร์ดฉากก่อนทำใหม่' }); }
    const out = []; const errs = [];
    for (const p of picks) {
      const j = jobGet(String(p?.job || '')); const c = j?.ref?.ctx || {};
      if (!j || Number(j.uid) !== Number(req.uid) || c.itemId !== String(b.itemId) || c.lineId !== String(p.lineId) || j.ref?.chain !== 'hold') { errs.push('ภาพไม่ตรงบรรทัด'); continue; }
      const next = ['talk', 'talk2', 'motion', 'nar'].includes(c.next) ? c.next : 'talk';
      if (next === 'talk' && !wfGet(cfg().lipsync)) return res.status(400).json({ error: 'ยังไม่ได้เลือก workflow คลิปพูด (ตั้งในหน้า ComfyUI)' });
      if (next === 'talk2' && !wfGet(cfg().lipsync2)) return res.status(400).json({ error: 'ยังไม่ได้ตั้ง workflow คลิปพูด 2 คน (หน้า ComfyUI) · ระหว่างนี้ปิด 🎭 เข้าเฟรมรวม แล้วทำแยกมุมก่อนได้' });
      if (j.status !== 'done') { errs.push('ภาพยังไม่เสร็จ'); continue; }
      try { const t = next === 'talk2' ? await chainTalk2(j) : next === 'talk' ? await chainTalk(j) : next === 'motion' ? await chainMotion(j) : await chainNar(j); j.chained = t.id || '-'; j.chainErr = ''; writeJ(path.join(JOBS, `${j.id}.json`), j); if (t.id) out.push(jobView(jobGet(t.id)) || { id: t.id, status: t.status || 'queued' }); }
      catch (e) { errs.push(clean(e.message, 120)); }
    }
    res.json({ jobs: out, errors: errs });
  }));
  // ภาพช็อตเสร็จ → ส่งคลิปพูดของบรรทัดนั้นต่อ + บันทึก L.clip ลงบท
  async function chainTalk(j) {
    const c = j.ref?.ctx || {}; const o = (j.outputs || []).find((x) => x.kind === 'image'); if (!o) throw new Error('ไม่มีภาพช็อต');
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(c.itemId), j.uid])).rows[0];
    if (!it) throw new Error('ไม่พบบท');
    const t = await talkJob({ uid: j.uid, it, lineId: c.lineId, img: path.join(OUT, j.id, o.f) });
    const fresh = (await q('SELECT data FROM prompt_items WHERE id=$1 AND user_id=$2', [it.id, j.uid])).rows[0]?.data || it.data;
    const at = locate(fresh, c.lineId); if (at) { at.L.clip = { job: t.id, at: Date.now(), shot: j.id }; await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, j.uid, fresh]); }
    return t;
  }

  // 🎭 ภาพ 2 คนเสร็จ → คลิปพูด 2 คนในเฟรมเดียว (workflow "ลิปซิงก์ 2 คน": Load Image 1 ช่อง + Load Audio 2 ช่อง · คนแรก = ซ้ายของภาพ)
  // เสียง: คนแรกพูดจบ + เว้น 0.25 วิ แล้วคนที่สองพูด + ช่วงค้างท้าย · ความยาวคลิป = เสียงรวม · บันทึก L.clip (pair) และ N.clip (cover) ชี้งานเดียวกัน
  async function chainTalk2(j) {
    const c = j.ref?.ctx || {}; const o = (j.outputs || []).find((x) => x.kind === 'image'); if (!o) throw new Error('ไม่มีภาพ 2 คน');
    const w = wfGet(cfg().lipsync2); if (!w) throw new Error('ยังไม่ได้ตั้ง workflow คลิปพูด 2 คน (หน้า ComfyUI)');
    const imgIn = w.inputs.find((x) => x.kind === 'image'); const auds = w.inputs.filter((x) => x.kind === 'audio');
    if (!imgIn || auds.length < 2) throw new Error('workflow คลิปพูด 2 คนต้องมี Load Image 1 ช่อง และ Load Audio 2 ช่อง');
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(c.itemId), j.uid])).rows[0]; if (!it) throw new Error('ไม่พบบท');
    const D = it.data || {}; const at = locate(D, c.lineId); const bt = c.pair ? locate(D, c.pair) : null; if (!at || !bt) throw new Error('ไม่พบบรรทัดคู่');
    const src = (L) => (L.audio?.f && /^[\w-]+\.mp3$/.test(L.audio.f) ? path.join(DATA_DIR, 'script-audio', String(it.id), L.audio.f) : '');
    const a1 = src(at.L), a2 = src(bt.L); if (!a1 || !fs.existsSync(a1) || !a2 || !fs.existsSync(a2)) throw new Error('บรรทัดคู่ยังไม่มีเสียง');
    const tl = cfg().tail === undefined ? TAIL_DEF : tailSec(cfg().tail);
    const p1 = await padAudio(await speedFile(a1, lineSpeed(D, at.L)).catch(() => a1), 0.25, path.join(TMP, `p2a_${crypto.randomBytes(5).toString('hex')}.mp3`));
    const p2 = await padAudio(await speedFile(a2, lineSpeed(D, bt.L)).catch(() => a2), tl, path.join(TMP, `p2b_${crypto.randomBytes(5).toString('hex')}.mp3`));
    try {
      const secs = (await audioSecs(p1)) + (await audioSecs(p2));
      if (talkTooLong(secs)) throw new Error(`คู่บรรทัด 🎭 เสียงรวม ${secs.toFixed(1)} วิ เกิน ${TALK_MAX} วิ · ไม่ได้ทำคลิป (กันท้ายถูกตัด) · ปิด 🎭 เข้าเฟรมรวมให้ทำแยกคนละคลิป หรือแบ่งบรรทัดให้สั้นลง`);
      const code = storyCode(D) ? lineCode(D, at.ei, at.si, at.bi, at.li, `${castSlug(D, at.L.c)}-${castSlug(D, bt.L.c)}`.slice(0, 20)) : '';
      const dir = code ? subDir(D, at.ei, at.si, at.bi) : 'mcrich';
      const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
      const prompt = 'Static camera. Two people are having a real conversation across the table. The person on the left speaks first, then the person on the right answers. Whoever speaks moves naturally: shoulders, arms and hands gesture with the rhythm of the words, head nods and tilts, natural breathing and blinking. The listener keeps eye contact, nods and reacts. Both stay in their seats and positions, eyes at the same height looking at each other. Photorealistic, realistic lighting.';
      const t = await submitOrWait({ w: cfg().two ? { ...w, api: tuneTwo(w.api, cfg().two) } : w, values: txt ? { [txt.key]: prompt } : {}, talkSecs: secs,
        files: { [imgIn.key]: { path: path.join(OUT, j.id, o.f), name: `two${path.extname(o.f)}`, as: `${code || `two_${crypto.randomBytes(3).toString('hex')}`}_two${path.extname(o.f)}`, sub: dir },
          [auds[0].key]: { path: p1, name: 'a1.mp3', ...(code ? { as: `${code}-a1.mp3`, sub: dir } : {}) }, [auds[1].key]: { path: p2, name: 'a2.mp3', ...(code ? { as: `${code}-a2.mp3`, sub: dir } : {}) } },
        ref: { itemId: it.id, lineId: at.L.id, pair: bt.L.id }, label: `${code || ''} · 🎭 ${clean(at.L.text, 24)} / ${clean(bt.L.text, 24)}`, uid: j.uid, code, prefix: code ? `${dir}/${code}` : '' });
      const fresh = (await q('SELECT data FROM prompt_items WHERE id=$1 AND user_id=$2', [it.id, j.uid])).rows[0]?.data || D;
      const A = locate(fresh, at.L.id), Bx = locate(fresh, bt.L.id);
      if (A && Bx) { A.L.clip = { job: t.id, at: Date.now(), shot: j.id, pair: bt.L.id }; Bx.L.clip = { job: t.id, at: Date.now(), shot: j.id, cover: at.L.id }; await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, j.uid, fresh]); }
      return t;
    } finally { for (const f of [p1, p2]) if (f !== a1 && f !== a2 && String(f).startsWith(TMP)) fs.rm(f, { force: true }, () => {}); }
  }

  // บันทึก L.clip ของบรรทัด (อ่านบทล่าสุดก่อนเขียน กันทับงานอื่น)
  async function setClip(uid, itemId, lineId, patch) {
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(itemId), uid])).rows[0]; if (!it) return null;
    const at = locate(it.data || {}, lineId); if (!at) return null;
    at.L.clip = { ...(at.L.clip || {}), ...patch, at: Date.now() }; await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [it.id, uid, it.data]); return it;
  }
  // บรรทัดบรรยาย (ไม่มี workflow ภาพเคลื่อนไหว): ใช้ภาพช็อตเป็นภาพนิ่งซูมช้าตอนต่อคลิป
  async function chainNar(j) {
    const c = j.ref?.ctx || {}; if (!(j.outputs || []).some((x) => x.kind === 'image')) throw new Error('ไม่มีภาพช็อต');
    await setClip(j.uid, c.itemId, c.lineId, { shot: j.id, job: '', sfx: '' }); assemble?.onClip(j.uid, c.itemId, c.lineId);
    return { id: '' };
  }
  // บรรทัดบรรยาย: ภาพช็อต → ภาพเคลื่อนไหว (Wan i2v) ยาวตามเสียงบรรยาย · มีเสียงเฉพาะจุด (L.sfx) + ตั้ง workflow MMAudio → ทำเสียงต่อ
  async function chainMotion(j) {
    const c = j.ref?.ctx || {}; const o = (j.outputs || []).find((x) => x.kind === 'image'); if (!o) throw new Error('ไม่มีภาพช็อต');
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(c.itemId), j.uid])).rows[0]; if (!it) throw new Error('ไม่พบบท');
    const D = it.data || {}; const at = locate(D, c.lineId); if (!at) throw new Error('ไม่พบบรรทัด');
    const w = wfGet(cfg().motion); if (!w) return chainNar(j);
    const imgIn = w.inputs.find((x) => x.kind === 'image'); if (!imgIn) throw new Error('workflow ภาพเคลื่อนไหวไม่มีช่อง Load Image');
    const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
    const aSrc = at.L.audio?.f ? path.join(DATA_DIR, 'script-audio', String(it.id), at.L.audio.f) : '';
    const secs = aSrc && fs.existsSync(aSrc) ? (await audioSecs(await speedFile(aSrc, lineSpeed(D, at.L)).catch(() => aSrc))) + 0.4 : 5;
    const code = storyCode(D) ? lineCode(D, at.ei, at.si, at.bi, at.li, 'nar') : ''; const dir = code ? subDir(D, at.ei, at.si, at.bi) : 'mcrich';
    const sfx = String(at.L.sfx || '').trim() && wfGet(cfg().sfx) ? 'sfx' : '';
    const prompt = motionPrompt(String(at.B?.shots?.lines?.[at.L.id] ?? j.ref?.prompt ?? ''));
    const t = await submitOrWait({ w, values: txt ? { [txt.key]: prompt } : {}, motionSecs: secs, files: { [imgIn.key]: { path: path.join(OUT, j.id, o.f), name: `shot${path.extname(o.f)}`, as: `${code || `nar_${crypto.randomBytes(3).toString('hex')}`}_shot${path.extname(o.f)}`, sub: dir } },
      ref: { itemId: it.id, lineId: at.L.id, chain: sfx }, label: `${code || 'บรรยาย'} · ภาพเคลื่อนไหว`, uid: j.uid, code, prefix: code ? `${dir}/${code}-motion` : '' });
    await setClip(j.uid, it.id, at.L.id, { shot: j.id, job: t.id, sfx: '' });
    return t;
  }
  // ภาพเคลื่อนไหวเสร็จ → MMAudio ทำเสียงเฉพาะจุดให้ตรงภาพ (วิดีโอ + คำอธิบายเสียง)
  async function chainSfx(j) {
    const o = (j.outputs || []).find((x) => x.kind === 'video'); if (!o) throw new Error('ไม่มีวิดีโอ');
    const it = (await q("SELECT id, data FROM prompt_items WHERE id=$1 AND user_id=$2 AND kind='script'", [Number(j.ref.itemId), j.uid])).rows[0]; if (!it) throw new Error('ไม่พบบท');
    const at = locate(it.data || {}, j.ref.lineId); if (!at) throw new Error('ไม่พบบรรทัด');
    const w = wfGet(cfg().sfx); const vIn = w?.inputs.find((x) => x.kind === 'video' || x.kind === 'file');
    if (!w || !vIn) { assemble?.onClip(j.uid, it.id, at.L.id); throw new Error('workflow เสียงเฉพาะจุดไม่มีช่อง Load Video'); }
    const txt = w.inputs.find((x) => x.kind === 'text' && !/neg/i.test(`${x.input} ${x.title}`));
    const t = await submitOrWait({ w, values: txt ? { [txt.key]: clean(at.L.sfx, 300) } : {}, files: { [vIn.key]: { path: path.join(OUT, j.id, o.f), name: `motion${path.extname(o.f)}`, sub: 'mcrich/sfx' } },
      ref: { kind: 'sfx', itemId: it.id, lineId: at.L.id }, label: `${j.code || 'บรรยาย'} · เสียงเฉพาะจุด`, uid: j.uid, code: j.code || '' });
    await setClip(j.uid, it.id, at.L.id, { sfx: t.id });
    return t;
  }

  // ---- 🎨 สร้างภาพ: พรอมต์ (แก้เองแล้ว) + ภาพอ้างอิงจากคลังตัวละคร/ฉาก/อัปเอง → 1 งานต่อ 1 พรอมต์ ----
  app.post('/api/comfy/imagine', auth, up.any(), admin(async (req, res) => {
    const files = Object.fromEntries((req.files || []).map((f) => [f.fieldname, f]));
    try {
      let b = {}; try { b = JSON.parse(req.body?.data || '{}'); } catch { return res.status(400).json({ error: 'ข้อมูลไม่ถูกต้อง' }); }
      const ctxOf = (c) => (c && typeof c === 'object' ? { itemId: clean(c.itemId, 20), lineId: clean(c.lineId, 40), slug: clean(c.slug, 20), mood: clean(c.mood, 20) } : null);
      const prompts = (Array.isArray(b.prompts) ? b.prompts : []).map((p) => ({ text: String(p?.text ?? '').slice(0, 8000), label: clean(p?.label, 80), hint: clean(p?.hint, 40), ctx: ctxOf(p?.ctx) })).filter((p) => p.text.trim());
      if (!prompts.length) return res.status(400).json({ error: 'ยังไม่มีพรอมต์' });
      if (prompts.length > 8) return res.status(400).json({ error: 'ส่งได้ครั้งละไม่เกิน 8 พรอมต์' });
      const ratio = IMG_SIZES[b.ratio] ? b.ratio : '9:16';
      const count = Math.max(1, Math.min(4, Math.round(Number(b.count) || 1)));
      // เก็บผลเข้าคลังฉากอัตโนมัติเมื่อเสร็จ (หน้า 🎬 สร้างฉาก) → ขึ้น Drive loc/<slug>/
      // keep.t 'loc' = ภาพฉาก (angle = ชื่อมุม) · 'char' = ท่าในคลังตัวละคร (view/frame/act/mood)
      const okSlug = /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(b.keep?.slug || ''));
      const keep = !b.keep || typeof b.keep !== 'object' || !okSlug ? null
        : b.keep.t === 'loc' ? { t: 'loc', slug: String(b.keep.slug), name: clean(b.keep.name, 40), group: clean(b.keep.group, 30), ...(clean(b.keep.angle, 30) ? { angle: clean(b.keep.angle, 30) } : {}) }
        : b.keep.t === 'char' ? { t: 'char', slug: String(b.keep.slug), name: clean(b.keep.name, 40), view: clean(b.keep.view, 10), frame: clean(b.keep.frame, 10), act: clean(b.keep.act, 20), mood: clean(b.keep.mood, 20) } : null;
      if (b.keep && !keep) return res.status(400).json({ error: 'ชื่ออังกฤษใช้ได้แค่ a-z 0-9 และ - เช่น boy-room' });
      const lock = b.seed !== undefined && b.seed !== null && b.seed !== '' && Number.isFinite(Number(b.seed)) ? Math.max(0, Math.min(2 ** 48, Math.floor(Number(b.seed)))) : null;
      const refsIn = (Array.isArray(b.refs) ? b.refs : []).slice(0, 4);
      // ภาพอ้างอิง → ไฟล์บนเซิร์ฟเวอร์
      const refs = [];
      for (const r of refsIn) {
        if (r?.t === 'pose') { const x = drama?.poseExact?.(req.uid, String(r.slug || ''), String(r.id || '')); if (!x) return res.status(400).json({ error: `ไม่พบท่าตัวละคร ${clean(r.slug, 20)}` }); refs.push({ path: x.file, as: x.name, sub: x.sub, label: `${r.slug}` }); }
        else if (r?.t === 'prop') { const x = drama?.propFor?.(req.uid, String(r.slug || ''), String(r.id || '')); if (!x) return res.status(400).json({ error: `ไม่พบภาพสินค้า ${clean(r.slug, 20)}` }); refs.push({ path: x.file, as: x.name, sub: x.sub, label: `${r.slug}` }); }
        else if (r?.t === 'loc') { const x = drama?.locFor?.(req.uid, String(r.slug || ''), String(r.id || '')); if (!x) return res.status(400).json({ error: `ไม่พบภาพฉาก ${clean(r.slug, 20)}` }); refs.push({ path: x.file, as: x.name, sub: x.sub, label: `${r.slug}` }); }
        else if (r?.t === 'job') { const j = /^[\w-]{4,40}$/.test(String(r.job || '')) ? jobGet(r.job) : null; const o = j && (j.outputs || []).find((x) => x.f === r.f && x.kind === 'image'); const f = o && path.join(OUT, j.id, o.f); if (!f || !fs.existsSync(f)) return res.status(400).json({ error: 'ไม่พบภาพผลงานนี้ (หมดอายุ?)' }); refs.push({ path: f, as: `out_${j.id}_${o.f}`, sub: 'mcrich/ref', label: 'ผลงาน' }); }
        else if (r?.t === 'up') { const f = files[`ref_${String(r.key || '').replace(/\W/g, '')}`]; if (!f || !/^image\//.test(f.mimetype || '')) return res.status(400).json({ error: 'ไฟล์ภาพอ้างอิงไม่ถูกต้อง' }); refs.push({ path: f.path, as: `ref_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}${path.extname(f.originalname || '') || '.png'}`, sub: 'mcrich/ref', label: 'อัปเอง' }); }
      }
      // ชื่อไฟล์บน pod รู้ล่วงหน้า (input/<sub>/<as>) · อัปโหลดจริงตอนส่งงาน จึงรอคิวได้แม้ pod ปิด
      const names = refs.map((r) => (r.sub ? `${r.sub}/${r.as}` : r.as)); const uploads = refs.map((r) => ({ path: r.path, as: r.as, sub: r.sub }));
      const day = new Date().toISOString().slice(2, 10).replace(/-/g, '');
      const jobs = [];
      for (const p of prompts) {
        const seed = lock ?? Math.floor(Math.random() * 2 ** 48);
        const api = qwenGraph({ prompt: p.text, refs: names, ratio, batch: count, seed, prefix: `mcrich/img/${day}/${String(p.hint || 'img').replace(/[^\w-]/g, '') || 'img'}` });
        const w = { id: 'imagine', name: '🎨 สร้างภาพ (Qwen Image 2.1)', api, inputs: [] };
        jobs.push(await submitOrWait({ w, uploads, ref: { kind: 'imagine', hint: p.hint, prompt: p.text.slice(0, 4000), refs: refs.map((r) => r.label), ratio, count, seed, src: clean(b.src, 80), ...(p.ctx ? { ctx: p.ctx } : {}), ...(keep ? { keep } : {}) }, label: p.label || clean(p.text, 50), uid: req.uid }));
      }
      res.json({ jobs: jobs.map(jobView) });
    } catch (e) { res.status(502).json({ error: e.message }); }
    finally { for (const f of req.files || []) fs.rm(f.path, { force: true }, () => {}); }
  }));
  // ---- งาน / ผลลัพธ์ ----
  app.get('/api/comfy/jobs', auth, admin(async (req, res) => {
    const ids = String(req.query.ids || '').split(',').filter((x) => /^[\w-]{4,40}$/.test(x)).slice(0, 100);
    const all = ids.length ? ids.map(jobGet).filter(Boolean) : fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter(Boolean).sort((a, b) => b.at - a.at);
    // งานที่รอคิว pod ต้องเห็นครบทุกงาน (ไม่ถูกตัด) · งานอื่นแสดง 40 งานล่าสุด
    // งานที่ยังไม่จบ (รอคิว/อยู่ในคิว pod/กำลังรัน) แสดงครบทุกงาน · งานที่จบแล้วแสดง 40 งานที่เสร็จล่าสุด
    const open = (j) => ['waiting', 'queued', 'running', 'held'].includes(j.status);
    const fin = (j) => j.done || j.at || 0;
    const list = ids.length ? all : [...all.filter(open), ...all.filter((j) => !open(j)).sort((a, b) => fin(b) - fin(a)).slice(0, 40)];
    const n = (st) => all.filter((j) => j.status === st).length;
    res.json({ items: list.map(jobView), ...(ids.length ? {} : { waiting: n('waiting'), queued: n('queued') + n('running'), held: n('held') }) });
  }));
  async function cancelJob(id) {
    const j = jobGet(id); if (!j) return;
    // ⚠️ บั๊กเดิม (แก้ 21 ธ.ค.): ยกเลิกงานที่ยังรอคิวก็สั่ง /interrupt → งานอื่นที่กำลังรันอยู่ถูกฆ่าไปด้วย
    // ตอนนี้: รอคิว = ลบออกจากคิวอย่างเดียว · กำลังรัน = หยุดเฉพาะงานนี้ (prompt_id) และต้องเป็นงานที่รันอยู่จริง
    if (j.status === 'queued' || j.status === 'running') {
      try { await cf('/queue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ delete: [j.pid] }) }); } catch {}
      try { const qq = await (await cf('/queue', { timeout: 15000 })).json(); if ((qq?.queue_running || []).some((x) => x[1] === j.pid)) await cf('/interrupt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt_id: j.pid }) }); } catch {}
    }
    fs.rmSync(path.join(OUT, j.id), { recursive: true, force: true }); fs.rmSync(path.join(PEND, j.id), { recursive: true, force: true }); fs.rmSync(path.join(JOBS, `${j.id}.json`), { force: true });
  }
  app.delete('/api/comfy/jobs/:id', auth, admin(async (req, res) => { await cancelJob(req.params.id); res.json({ ok: true }); }));

  // ---- ⏸️ พักงาน / ▶️ ส่งต่อ (ทุกประเภทงาน) ----
  // พัก: งานรอ pod เปิด → เก็บไว้ (ไม่ส่งเอง) · งานรอคิวบน pod (ยังไม่เริ่มรัน) → ดึงกราฟงานจากคิว ComfyUI เก็บไว้ แล้วถอนออกจากคิว
  //      งานที่กำลังรันพักไม่ได้ (ไม่แตะงานที่รันอยู่เด็ดขาด) · ไฟล์ input อยู่บน volume ของ pod (relink) เลยส่งต่อรอบหน้าได้
  // ส่งต่อ: กลับเป็น "รอ pod" → ระบบส่งเองตามลำดับทันทีที่ pod ออนไลน์ (ใช้คิวรอเดิม)
  const STATE = []; // แจ้งโมดูลอื่นเมื่อสถานะเปลี่ยน (พัก/ส่งต่อ) เช่น ป้าย HD ของงานต้นทาง
  const emitState = async (j) => { for (const fn of STATE) { try { await fn(j); } catch (e) { log('comfy state', j.id, String(e.message).slice(0, 120)); } } };
  const hdSt = (j) => (j?.status === 'held' ? 'held' : j?.status === 'waiting' ? 'waiting' : 'queued');
  async function holdJob(id, why = 'พักไว้รอบหน้า') {
    const j = jobGet(id); if (!j) throw Object.assign(new Error('ไม่พบงาน'), { status: 404 });
    if (j.status === 'held') return j;
    if (j.status === 'waiting') { j.status = 'held'; j.why = why; writeJ(path.join(JOBS, `${j.id}.json`), j); await emitState(j); return j; }
    if (j.status !== 'queued' && j.status !== 'running') throw Object.assign(new Error('พักได้เฉพาะงานที่ยังไม่เริ่ม'), { status: 409 });
    let qq; try { qq = await (await cf('/queue', { timeout: 15000 })).json(); } catch { throw Object.assign(new Error('ต่อ pod ไม่ได้ · ลองใหม่'), { status: 502 }); }
    if ((qq.queue_running || []).some((x) => x[1] === j.pid)) throw Object.assign(new Error('งานนี้กำลังรันอยู่ พักไม่ได้ (ไม่หยุดงานที่รันอยู่)'), { status: 409 });
    const it = (qq.queue_pending || []).find((x) => x[1] === j.pid);
    if (!it?.[2]) throw Object.assign(new Error('ไม่พบงานนี้ในคิว pod (อาจเพิ่งเสร็จ)'), { status: 409 });
    await cf('/queue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ delete: [j.pid] }) });
    const cur = jobGet(id) || j;
    cur.spec = { w: { id: cur.wf, name: cur.wfName, api: it[2], inputs: [] }, ref: cur.ref || null, label: cur.label || '', uid: cur.uid || 0, code: cur.code || '' };
    cur.status = 'held'; cur.why = why; cur.queue = null; cur.oldPid = cur.pid; delete cur.pid; delete cur.runAt;
    writeJ(path.join(JOBS, `${cur.id}.json`), cur); await emitState(cur); return cur;
  }
  async function resumeJob(id) {
    const j = jobGet(id); if (!j) throw Object.assign(new Error('ไม่พบงาน'), { status: 404 });
    // งานที่พังเพราะ "หายจากคิว" (pod ปิด/รีสตาร์ต/พักกลางทาง) ส่งใหม่ได้ถ้ายังมีข้อมูลงาน
    const lost = j.status === 'error' && /หายจากคิว/.test(j.error || '') && j.spec?.w?.api;
    if (j.status !== 'held' && !lost) return j;
    if (!j.spec) throw Object.assign(new Error('งานนี้ไม่มีข้อมูลให้ส่งต่อ'), { status: 409 });
    if (lost) { j.error = ''; delete j.pid; j.outputs = []; }
    if (j.wf === 'hd') for (const n of Object.values(j.spec.w?.api || {})) if (n?.class_type === 'SeedVR2LoadVAEModel') { n.inputs.encode_tile_size = hdTileNow(); n.inputs.decode_tile_size = hdTileNow(); } // ใช้ขนาดชิ้นล่าสุดตอนเริ่มรอบ HD
    j.status = 'waiting'; j.why = 'ส่งต่อจากที่พักไว้'; j.made = Date.now(); lastCheck = 0; // ต่อท้ายคิวรอ
    writeJ(path.join(JOBS, `${j.id}.json`), j); await emitState(j); return j;
  }
  const heldJobs = () => fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter((j) => j?.status === 'held').sort((a, b) => a.made - b.made);
  app.post('/api/comfy/jobs/:id/hold', auth, admin(async (req, res) => { try { res.json({ job: jobView(await holdJob(req.params.id)) }); } catch (e) { res.status(e.status || 502).json({ error: clean(e.message, 200) }); } }));
  app.post('/api/comfy/jobs/:id/resume', auth, admin(async (req, res) => { try { res.json({ job: jobView(await resumeJob(req.params.id)) }); } catch (e) { res.status(e.status || 502).json({ error: clean(e.message, 200) }); } }));
  // หลายงานทีเดียว { ids } หรือ { hd: true } = เฉพาะงาน HD · ข้ามงานที่ทำไม่ได้ (เช่นกำลังรัน) แล้วรายงานกลับ
  app.post('/api/comfy/hold', auth, admin(async (req, res) => {
    const b = req.body || {}; const ids = Array.isArray(b.ids) ? b.ids.slice(0, 200) : fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter((j) => j && ['waiting', 'queued'].includes(j.status) && (!b.hd || j.wf === 'hd')).map((j) => j.id);
    const done = [], skip = []; for (const id of ids) { try { done.push((await holdJob(id)).id); } catch (e) { skip.push({ id, why: clean(e.message, 100) }); } }
    res.json({ held: done, skip });
  }));
  app.post('/api/comfy/resume', auth, admin(async (req, res) => {
    const b = req.body || {}; const ids = Array.isArray(b.ids) ? b.ids.slice(0, 200) : heldJobs().filter((j) => !b.hd || j.wf === 'hd').map((j) => j.id);
    const done = []; for (const id of ids) { try { done.push((await resumeJob(id)).id); } catch {} }
    res.json({ resumed: done });
  }));
  // ⬆️ รอบ HD: สรุปงาน HD ที่พักไว้ (กี่งาน · วิดีโอรวมกี่วินาที · ประมาณเวลา + ค่า pod)
  const fileSecs = (f) => new Promise((ok) => execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { timeout: 20000 }, (e, out) => ok(e ? 0 : Number(String(out).trim()) || 0)));
  app.get('/api/comfy/hdround', auth, admin(async (req, res) => {
    const list = heldJobs().filter((j) => j.wf === 'hd' && (!j.uid || j.uid === Number(req.uid)));
    let secs = 0, unknown = 0, images = 0;
    for (const j of list) {
      if (j.ref?.image || /ภาพ/.test(j.wfName || '')) { images++; continue; }
      if (!j.secs) { const u = (j.spec?.uploads || []).find((x) => x?.path && fs.existsSync(x.path)); j.secs = u ? Math.round(await fileSecs(u.path)) : 0; if (j.secs) writeJ(path.join(JOBS, `${j.id}.json`), j); }
      if (j.secs) secs += j.secs; else unknown++;
    }
    const estSecs = (secs + unknown * 30) * hdRate() + images * 60; // ไม่รู้ความยาว = คิด 30 วิ · ภาพ ~1 นาที
    res.json({ n: list.length, videoSecs: secs, unknown, images, estMin: Math.round(estSecs / 60), estCost: Math.round((estSecs / 3600) * podRate() * 100) / 100, rate: hdRate(), podRate: podRate(), items: list.map((j) => ({ id: j.id, label: j.label, secs: j.secs || 0 })) });
  }));
  app.get('/api/comfy/out/:job/:file', auth, admin(async (req, res) => {
    const j = jobGet(req.params.job); const f = j && /^[\w.\-]{1,120}$/.test(req.params.file) ? path.join(OUT, j.id, req.params.file) : null;
    if (!f || !fs.existsSync(f)) return res.status(404).json({ error: 'ไฟล์หมดอายุหรือถูกลบแล้ว' });
    res.setHeader('content-type', MEDIA[path.extname(f).toLowerCase()] || 'application/octet-stream');
    if (req.query.dl) res.setHeader('content-disposition', `attachment; filename="${req.params.file}"`);
    const st = fs.statSync(f); const range = req.headers.range;
    if (range && /^bytes=\d*-\d*$/.test(range)) {
      let [s, e] = range.slice(6).split('-').map((x) => (x === '' ? NaN : Number(x)));
      if (Number.isNaN(s)) { s = st.size - e; e = st.size - 1; } if (Number.isNaN(e) || e >= st.size) e = st.size - 1;
      res.status(206).set({ 'content-range': `bytes ${s}-${e}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': e - s + 1 });
      return fs.createReadStream(f, { start: s, end: e }).pipe(res);
    }
    res.setHeader('content-length', st.size); res.setHeader('accept-ranges', 'bytes'); fs.createReadStream(f).pipe(res);
  }));

  // ---- ตัวติดตามงาน: เช็กทุก 5 วิ ดึงผลกลับมาเก็บ ----
  const TIMEOUT_ERR = ['รันนานเกิน 3 ชม.', 'เกินเวลา 3 ชม.'];
  let ticking = false;
  const tick = async () => {
    if (ticking || !base()) return; ticking = true;
    try {
      await dispatchWaiting();
      // งานที่เคยถูกตัดว่า "เกินเวลา" (รุ่นเก่านับเวลารอคิวด้วย) ยังอยู่บน pod → ตามเก็บผลต่อ (ภายใน 2 วัน)
      const lateErr = (j) => j?.status === 'error' && j.pid && j.error === TIMEOUT_ERR[1] && Date.now() - j.at < 48 * 3600e3;
      const open = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter((j) => j && (j.status === 'queued' || j.status === 'running' || lateErr(j)));
      if (!open.length) return;
      let qq = null; try { qq = await (await cf('/queue', { timeout: 15000 })).json(); } catch {}
      for (const j of open) {
        try {
          const late = lateErr(j);
          if (late) j.error = '';
          const h = await (await cf(`/history/${j.pid}`, { timeout: 20000 })).json();
          const rec = h?.[j.pid];
          if (!rec) {
            const running = (qq?.queue_running || []).some((x) => x[1] === j.pid);
            const pos = (qq?.queue_pending || []).findIndex((x) => x[1] === j.pid);
            if (late && !running && pos < 0) { j.error = TIMEOUT_ERR[1]; continue; } // ไม่อยู่บน pod แล้ว → คงสถานะพังไว้
            j.status = running ? 'running' : 'queued'; j.queue = pos >= 0 ? pos + 1 : running ? 0 : null;
            if (running && !j.runAt) j.runAt = Date.now();
            if (qq && !running && pos < 0 && Date.now() - j.at > 120000) { j.status = 'error'; j.error = 'งานหายจากคิว ComfyUI (pod ถูกปิด/รีสตาร์ท?)'; }
            // นับเวลาเฉพาะตอนรันจริง · งานที่รอคิว pod ยาวๆ (เช่นคิวลิปซิงก์หลายสิบงาน) ห้ามถูกตัดว่าเกินเวลา
            if (running && Date.now() - j.runAt > 3 * 3600e3) { j.status = 'error'; j.error = TIMEOUT_ERR[0]; }
          } else if (rec.status?.status_str === 'error') {
            const m = (rec.status.messages || []).find((x) => x[0] === 'execution_error')?.[1];
            j.status = 'error'; j.error = clean(m ? `${m.node_type}: ${m.exception_message}` : 'ComfyUI รันไม่สำเร็จ', 300);
          } else if (rec.status?.completed || rec.outputs) {
            const files = [];
            for (const o of Object.values(rec.outputs || {})) for (const key of ['images', 'gifs', 'videos', 'video', 'audio']) for (const x of o[key] || []) if (x?.filename) files.push(x);
            // ไฟล์ผลลัพธ์จริง = type "output" · LoadVideo/LoadImage รายงานไฟล์ input ของตัวเองมาด้วย (คลิปต้นแบบ/ช่วงก่อนหน้า) ห้ามนับเป็นผลลัพธ์
            // (เคยทำให้คลิปเทรนด์ต่อช่วงหยิบคลิปต้นฉบับมาแทนผลงาน → ตัวละครไม่เข้าไปแทน)
            const outs = files.filter((x) => (x.type || 'output') === 'output'); const keep = outs.length ? outs : files.filter((x) => x.type !== 'temp' && x.type !== 'input'); const pick = keep.length ? keep : files;
            const d = path.join(OUT, j.id); fs.mkdirSync(d, { recursive: true });
            j.outputs = [];
            for (const [i, x] of pick.slice(0, 20).entries()) {
              const r = await cf(`/view?${new URLSearchParams({ filename: x.filename, subfolder: x.subfolder || '', type: x.type || 'output' })}`, { timeout: 300000 });
              if (!r.ok) continue;
              const ext = (path.extname(x.filename) || '.bin').toLowerCase();
              const name = `${String(i + 1).padStart(2, '0')}${ext}`;
              fs.writeFileSync(path.join(d, name), Buffer.from(await r.arrayBuffer()));
              j.outputs.push({ f: name, kind: /^\.(mp4|webm|mov|gif)$/.test(ext) ? 'video' : /^\.(mp3|wav|flac|ogg)$/.test(ext) ? 'audio' : 'image', src: x.filename, type: x.type || 'output', dl: j.code ? `${j.code}-clip${pick.length > 1 ? i + 1 : ''}${ext}` : x.filename });
            }
            j.status = j.outputs.length ? 'done' : 'error'; if (!j.outputs.length) j.error = 'รันเสร็จแต่ไม่มีไฟล์ผลลัพธ์ (มีโหนด Save/Video Combine ไหม)';
            j.done = Date.now();
            if (j.status === 'done' && j.uid && j.ref) drama?.touch(j.uid); // คลิปพูดเสร็จ → ส่งเข้า Drive
            if (j.status === 'done' && j.uid && j.ref?.itemId && j.ref?.lineId && !j.ref.kind && j.ref.chain !== 'sfx') assemble?.onClip(j.uid, j.ref.itemId, j.ref.lineId); // คลิปพูดเสร็จ → ต่อฉากย่อยเองเมื่อครบ
            if (j.ref?.kind === 'sfx' && j.uid && (j.status === 'done' || j.status === 'error')) assemble?.onClip(j.uid, j.ref.itemId, j.ref.lineId);
            if (j.ref?.kind === 'bridge' && j.uid && j.status === 'done' && j.ref.lineId) assemble?.onClip(j.uid, j.ref.itemId, j.ref.lineId); // ช็อตเชื่อมเสร็จ → ต่อคลิปฉากย่อยใหม่ // เสียงเฉพาะจุดเสร็จ/ล้ม → ต่อฉากย่อย (ล้ม = ใช้แบบไม่มีเสียงเฉพาะจุด)
            if (j.status === 'done' && j.ref?.keep?.t === 'loc' && !j.kept) { let n = 0; for (const o of j.outputs || []) if (o.kind === 'image' && drama?.locKeep?.(j.uid, j.ref.keep.slug, j, o.f, j.ref.keep.name, j.ref.keep.group || '', j.ref.keep.angle || '')) n++; j.kept = n || -1; }
            if (j.status === 'done' && j.ref?.keep?.t === 'char' && !j.kept) { const k = j.ref.keep; let n = 0; for (const o of j.outputs || []) if (o.kind === 'image' && drama?.charKeep?.(j.uid, k.slug, j, o.f, { name: k.name, view: k.view, frame: k.frame, act: k.act, mood: k.mood })) n++; j.kept = n || -1; }
            if (j.status === 'done' && j.ref?.chain === 'talk2' && !j.chained && !j.chainErr) { try { j.chained = (await chainTalk2(j)).id; } catch (e) { j.chainErr = clean(e.message, 200); log('comfy chain2', j.id, j.chainErr); } }
            if (j.status === 'done' && j.ref?.chain === 'talk' && !j.chained) { try { j.chained = (await chainTalk(j)).id; } catch (e) { j.chainErr = clean(e.message, 200); log('comfy chain', j.id, j.chainErr); } }
            if (j.status === 'done' && ['motion', 'nar'].includes(j.ref?.chain) && !j.chained && !j.chainErr) { try { j.chained = (j.ref.chain === 'motion' ? await chainMotion(j) : await chainNar(j)).id || '-'; } catch (e) { j.chainErr = clean(e.message, 200); log('comfy chain', j.id, j.chainErr); } }
            if (j.status === 'done' && j.ref?.chain === 'sfx' && !j.ref.kind && !j.chained && !j.chainErr) { try { j.chained = (await chainSfx(j)).id; } catch (e) { j.chainErr = clean(e.message, 200); log('comfy chain', j.id, j.chainErr); } }
            if (j.status === 'error' && j.ref?.chain === 'sfx' && !j.ref.kind && j.uid) assemble?.onClip(j.uid, j.ref.itemId, j.ref.lineId);
          }
          // ระหว่างเช็ก งานอาจถูกพัก/ส่งต่อ (hold → held / resume → waiting) · ห้ามเขียนทับด้วยข้อมูลเก่า (เคยทำให้งานที่พักแล้วกลายเป็น "หายจากคิว")
          { const cur = readJ(path.join(JOBS, `${j.id}.json`)); if (cur && (cur.status === 'held' || cur.status === 'waiting' || cur.pid !== j.pid)) continue; }
          writeJ(path.join(JOBS, `${j.id}.json`), j);
          if (j.uid && (j.status === 'error' || j.chainErr)) alertErr(j);
          if ((j.status === 'done' || j.status === 'error') && j.ref?.kind) for (const fn of HOOKS) { try { await fn(j); } catch (e) { log('comfy hook', j.id, String(e.message).slice(0, 120)); } }
        } catch (e) { log('comfy tick', j.id, String(e.message).slice(0, 120)); }
      }
    } catch (e) { log('comfy tick fail', String(e.message).slice(0, 120)); }
    finally { ticking = false; }
  };
  setInterval(tick, 5000).unref?.();
  // ---- แจ้ง LINE: งานพัง (รวบทุก 10 นาที/คน) · มีงานรอเปิด pod นานเกิน 10 นาที (ไม่เกินชั่วโมงละครั้ง) ----
  const ERRQ = new Map(); const lastErr = new Map(); const lastWait = new Map();
  function alertErr(j) { if (!notify) return; const a = ERRQ.get(j.uid) || []; a.push(`• ${clean(j.label || j.wfName || j.id, 60)}: ${clean(j.chainErr || j.error || 'ไม่ทราบสาเหตุ', 120)}`); ERRQ.set(j.uid, a); }
  async function alertTick() {
    if (!notify) return; const now = Date.now();
    for (const [uid, a] of ERRQ) {
      if (!a.length || now - (lastErr.get(uid) || 0) < 600000) continue;
      ERRQ.set(uid, []); lastErr.set(uid, now);
      await notify(uid, `❌ งานบน pod ไม่สำเร็จ ${a.length} งาน\n${a.slice(0, 5).join('\n')}${a.length > 5 ? `\n…อีก ${a.length - 5} งาน` : ''}${link ? `\n${link}` : ''}`).catch(() => {});
    }
    const by = new Map(); for (const j of waitingJobs()) if (j.uid) { const x = by.get(j.uid) || { n: 0, made: now }; x.n++; x.made = Math.min(x.made, j.made || now); by.set(j.uid, x); }
    for (const [uid, x] of by) {
      if (now - x.made < 600000 || now - (lastWait.get(uid) || 0) < 3600000) continue;
      lastWait.set(uid, now);
      await notify(uid, `⏳ มีงานรอเปิด pod ${x.n} งาน (รอมา ${Math.round((now - x.made) / 60000)} นาที)\nเปิด pod แล้วระบบจะส่งงานให้เอง${link ? `\n${link}` : ''}`).catch(() => {});
    }
  }
  setInterval(() => { alertTick().catch((e) => log('comfy alert', String(e.message).slice(0, 120))); }, 60000).unref?.();
  // ⏹️ ปิด pod อัตโนมัติ: เปิดตัวเลือกไว้ + มี RUNPOD_API_KEY + ไม่มีงานรอ/ในคิว/กำลังทำ + ว่างมา STOP_IDLE_MIN นาที (นับจากงานล่าสุดเสร็จ/สั่ง) → สั่ง Runpod stop (ข้อมูลใน Global volume อยู่ครบ)
  let idleSince = 0; let downSince = 0;
  async function autoStopTick() {
    const c = cfg(); const key = process.env.RUNPOD_API_KEY; const pod = String(c.base || '').match(/^([a-z0-9]{6,40})$/i)?.[1];
    if (!c.autoStop || !key || !pod) { idleSince = 0; return; }
    const all = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter(Boolean);
    if (all.some((j) => ['waiting', 'queued', 'running'].includes(j.status))) { idleSince = 0; return; }
    if (c.gate) { idleSince = 0; return; } // 2 ม.ค.: ระหว่างบูต (boot.sh ยังก๊อปโมเดล) ห้ามนับว่าว่าง · เคยปิดเครื่องกลางบูตเพราะไม่มีงานรอ (งบรอบ + BOOT_MAX ยังคุมเงินอยู่)
    const last = Math.max(0, ...all.map((j) => j.done || j.at || 0));
    if (!idleSince) idleSince = Date.now();
    if (Date.now() - Math.max(idleSince, last) < STOP_IDLE_MIN * 60000) return;
    let up = false; try { up = (await cf('/system_stats', { timeout: 10000 })).ok; } catch {}
    if (!up) { // 28 ธ.ค.: ComfyUI ไม่ตอบ อาจเพราะ pod ปิดอยู่แล้ว หรือเปิดอยู่แต่ ComfyUI ล่ม → ถาม Runpod · เปิดค้างไม่มีงาน ≥ 20 นาที = ปิด
      if (c.gate) return; const info = await podInfo(pod, key).catch(() => ({}));
      if (info.status !== 'RUNNING') { downSince = 0; return; }
      if (!downSince) downSince = Date.now(); if (Date.now() - downSince < 20 * 60000) return;
    }
    downSince = 0;
    const ok = await stopPod(pod, key);
    idleSince = 0;
    if (ok) { c.stopped = { pod, at: Date.now() }; writeJ(CFG, c); log('comfy autostop', pod); const uids = [...new Set(all.map((j) => j.uid).filter(Boolean))].slice(0, 3); for (const u of uids) notify?.(u, `⏹️ ปิด pod ${pod} ให้แล้ว (คิวหมด ว่างมา ${STOP_IDLE_MIN} นาที)${link ? `\n${link}` : ''}`).catch(() => {}); }
  }
  setInterval(() => { autoStopTick().catch((e) => log('comfy autostop', String(e.message).slice(0, 120))); }, 60000).unref?.();
  // ▶️ เปิด pod อัตโนมัติ: เปิดตัวเลือกไว้ + มี key + มี Pod ID (ช่อง Pod ID ว่าง = พักไว้ ไม่เปิดเอง) + มีงานรอ pod (ไม่นับคิว HD ที่พักไว้) + รอรวมงานครบ startDelay นาที
  //   → Runpod start → ตั้ง gate: ยังไม่ส่งงานจนกว่า boot.sh บน pod จะตั้งค่าเสร็จ (สร้างไฟล์ temp/mcrich_ready.txt) · ตั้งค่าไม่เสร็จใน BOOT_MAX นาที → ปิด pod กันเสียเงินฟรี
  const BOOT_MAX = Number(process.env.MCRICH_POD_BOOT_MAX) || 50; // เครื่องใหม่ก๊อปโมเดลช้าสุดที่เจอ ~40 นาที
  const podOf = (c = cfg()) => String(c.base || '').match(/^([a-z0-9]{6,40})$/i)?.[1] || '';
  const tell = (uids, msg) => { for (const u of [...new Set(uids.filter(Boolean))].slice(0, 3)) notify?.(u, `${msg}${link ? `\n${link}` : ''}`).catch(() => {}); };
  async function bootOk() {
    const c = cfg(); if (!c.gate) return true;
    try { const r = await cf('/view?filename=mcrich_ready.txt&type=temp', { timeout: 10000 }); if (!r.ok) return false; } catch { return false; }
    const n = cfg(); const g = n.gate; delete n.gate; const okPod = podOf(n); if (okPod) n.goodPods = [okPod, ...(n.goodPods || []).filter((x) => x !== okPod)].slice(0, 4); writeJ(CFG, n);
    log('comfy autostart', `pod พร้อม (ตั้งค่าเสร็จใน ${Math.round((Date.now() - (g?.at || Date.now())) / 60000)} นาที)`);
    tell(waitingJobs().map((j) => j.uid), `✅ pod พร้อมแล้ว · กำลังส่งงานที่รอ ${waitingJobs().length} งาน`);
    return true;
  }
  // 28 ธ.ค.: ทุกครั้งที่เปิด/สร้าง pod ต้องมีงบรอบ (→ ตั้งให้ Runpod ปิดเองด้วย stopAt + ครบงบปิด) และเปิดปิดอัตโนมัติไว้เสมอ
  function ensureRound(n, why) {
    n.autoStop = true;
    if (!n.round) { const est = podEstimate(waitingJobs(), podRate(), hdRate()); n.round = { capThb: est.autoThb, capUsd: est.autoThb / THB, est: est.min, set: Date.now(), auto: true, why: String(why || '').slice(0, 80) }; }
  }
  async function doStart(c, why) {
    const key = process.env.RUNPOD_API_KEY; const pod = podOf(c);
    let boot = (await podInfo(pod, key)).boot;
    if (BOOTCMD_ON()) { if (!boot) { boot = await setPodBoot(pod, key); log('comfy boot', `${pod} ตั้งคำสั่งเริ่ม boot.sh: ${boot ? 'สำเร็จ' : 'ไม่สำเร็จ'}`); } }
    else { if (boot) { const ok = await clearPodBoot(pod, key); log('comfy boot', `${pod} ล้างคำสั่งเริ่มที่แทนไว้: ${ok ? 'สำเร็จ' : 'ไม่สำเร็จ'}`); } boot = false; }
    let r = await startPod(pod, key); r.boot = boot; let use = pod;
    if (!r.ok && r.noGpu) { // 2 ม.ค.: เครื่องนี้ไม่มี GPU ว่าง → ลอง pod อื่นที่เคยใช้ (ติดตั้ง ComfyUI ไว้แล้ว บูตเร็วกว่าสร้างใหม่) · pod ที่ลบไปแล้ว/เปิดอยู่ข้าม
      const cc = cfg(); const cands = [...new Set([...(cc.goodPods || []), ...(cc.prevPods || [])])].filter((x) => x && x !== pod).slice(0, 6);
      for (const alt of cands) {
        const info = await podInfo(alt, key); if (info.error || !info.status || ['RUNNING', 'STARTING', 'PROVISIONING'].includes(info.status)) continue;
        if (!BOOTCMD_ON() && info.boot) await clearPodBoot(alt, key);
        const r2 = await startPod(alt, key); log('comfy autostart', `ลองเครื่องเดิม ${alt}: ${r2.ok ? 'เปิดได้' : (r2.error || 'ไม่ได้').slice(0, 60)}`);
        if (r2.ok) { r = { ...r2, boot: false, switched: alt }; use = alt; const n = cfg(); n.prevPods = [pod, ...(n.prevPods || []).filter((x) => x !== alt && x !== pod)].slice(0, 6); n.base = alt; writeJ(CFG, n); break; }
      }
    }
    const n = cfg();
    if (r.ok && use !== pod) { ensureRound(n, why); n.gate = { at: Date.now(), pod: use, why: `${why} · ใช้เครื่องเดิม ${use}`, boot: false }; delete n.pendingStart; n.startAt = Date.now(); delete n.stopped; delete n.noGpuSince; writeJ(CFG, n); log('comfy autostart', `${use} · ${why} (แทน ${pod} ที่ไม่มี GPU)`); return r; }
    if (r.ok) { ensureRound(n, why); n.gate = { at: Date.now(), pod, why, boot }; delete n.pendingStart; n.startAt = Date.now(); delete n.stopped; delete n.noGpuSince; writeJ(CFG, n); log('comfy autostart', `${pod} · ${why}`); }
    return r;
  }
  const NEW_AFTER = Number(process.env.MCRICH_POD_NEW_AFTER) || 5; // เครื่องเดิมไม่ว่าง → รอ 5 นาทีลองเปิดเดิมอีกครั้ง → ยังไม่ได้ = หา GPU ใหม่
  const keepSpec = (info) => { if (!info?.spec) return; const n = cfg(); if (JSON.stringify(n.podSpec) !== JSON.stringify(info.spec)) { n.podSpec = info.spec; writeJ(CFG, n); } };
  async function doCreate(why) {
    const c = cfg(); const key = process.env.RUNPOD_API_KEY; const old = podOf(c);
    if (!c.podSpec) return { ok: false, error: 'ยังไม่รู้ค่าตั้งของ pod เดิม (template/volume) · เปิดหน้าสถานะ pod ตอนมี Pod ID เดิมก่อน 1 ครั้ง' };
    if (!process.env.COMFYUI_PASSWORD) return { ok: false, error: 'Mc Rich ไม่มี COMFYUI_PASSWORD · ตั้งตอนติดตั้งก่อน' };
    const gpus = [...(c.podGpus?.length ? c.podGpus : []), c.podSpec.gpuId, ...POD_GPUS];
    const jt = crypto.randomBytes(18).toString('hex'); // token Jupyter ของ pod ใหม่ (ใช้สั่ง boot.sh เอง · เก็บฝั่งเซิร์ฟเวอร์เท่านั้น)
    const r = await createPod(c.podSpec, gpus, { COMFYUI_PASSWORD: process.env.COMFYUI_PASSWORD, JUPYTER_PASSWORD: jt }, key);
    if (!r.ok) return r;
    const n = cfg(); n.jupTok = { ...(n.jupTok || {}), [r.id]: jt }; ensureRound(n, why); n.prevPods = [old, ...(n.prevPods || [])].filter(Boolean).slice(0, 5); n.base = r.id; n.gate = { at: Date.now(), pod: r.id, why, created: true, boot: BOOTCMD_ON() }; delete n.pendingStart; n.startAt = Date.now(); delete n.noGpuSince; delete n.stopped; delete n.startHold; writeJ(CFG, n);
    log('comfy newpod', `${r.id} · ${r.gpu} · แทน ${old}`); return r;
  }
  const gpuShort = (g) => String(g || '').replace(/^NVIDIA (GeForce )?/, '').replace(/ Blackwell Server Edition/, '');
  async function autoStartTick() {
    const c = cfg(); const key = process.env.RUNPOD_API_KEY; const pod = podOf(c); const now = Date.now();
    if (!key || !pod) return;
    if (c.gate) { // กำลังเปิด/ตั้งค่า: ตั้งค่าไม่เสร็จนานเกิน → ปิด pod + พักการเปิดเอง 6 ชม.
      if (await bootOk()) { lastCheck = 0; return; }
      // 🩺 เช็กระหว่างบูต (25 ธ.ค.): ComfyUI ไม่ขึ้นใน 15 นาที = เครื่องเสีย ไม่ต้องรอครบ 50 นาที · ขึ้นแล้วแต่ boot.sh ยังไม่เสร็จ = เตือนให้รันเอง
      const mins = (now - c.gate.at) / 60000; let up = false; try { up = (await cf('/system_stats', { timeout: 8000 })).ok; } catch {}
      if (up && !c.gate.upAt) { const n = cfg(); if (n.gate) { n.gate.upAt = now; writeJ(CFG, n); } log('comfy autostart', `ComfyUI ขึ้นแล้ว (${Math.round(mins)} นาที)`); tell(waitingJobs().map((j) => j.uid), `🟡 pod เปิดแล้ว ComfyUI ขึ้นแล้ว (${Math.round(mins)} นาที) · รอ boot.sh ก๊อปโมเดล${c.gate.boot ? '' : ' (ต้องสั่งรัน boot.sh เอง)'}`); }
      if (!BOOTCMD_ON() && !c.gate.bootSent && (!c.gate.bootTry || now - c.gate.bootTry > 60000)) { // 🟢 สั่ง boot.sh เองทุก 1 นาทีจนสำเร็จ (Jupyter ขึ้นก่อน ComfyUI)
        { const n = cfg(); if (n.gate) { n.gate.bootTry = now; writeJ(CFG, n); } }
        try {
          const tok = (await jupyterToken(pod, key)) || cfg().jupTok?.[pod] || ''; await jupyterRun(pod, tok, BOOT_SH);
          const n = cfg(); if (n.gate) { n.gate.bootSent = now; n.gate.boot = true; writeJ(CFG, n); }
          log('comfy autostart', `สั่ง boot.sh ผ่าน Jupyter แล้ว (${Math.round(mins)} นาที)`);
        } catch (e) { log('comfy autostart', `สั่ง boot.sh ยังไม่ได้: ${String(e.message || e).slice(0, 100)}`); }
      }
      // 🩺 อ่าน boot.log ทุก 2 นาทีหลังสั่ง boot.sh: แจ้งความคืบหน้าทาง LINE · ❌ = ปิดทันที · log ไม่ขยับ 12 นาที / ไม่มี log 6 นาที = ปิดทันที (ไม่รอครบ 50 นาที)
      if (c.gate.bootSent && (!c.gate.logAt || now - c.gate.logAt > 120000)) {
        { const n = cfg(); if (n.gate) { n.gate.logAt = now; writeJ(CFG, n); } }
        let txt; let err = '';
        try { txt = await jupyterReadLog(pod, (await jupyterToken(pod, key)) || cfg().jupTok?.[pod] || ''); } catch (e) { err = String(e.message || e).slice(0, 80); }
        const g = cfg().gate || {}; let why = '';
        if (txt != null && !err) {
          const S = bootLogSummary(txt); const n = cfg();
          if (n.gate) {
            if (txt.length !== (n.gate.logLen || 0)) { n.gate.logLen = txt.length; n.gate.logMoved = now; }
            const fresh = S.lines.slice(n.gate.logN || 0); n.gate.logN = S.lines.length; n.gate.logLast = S.lines.slice(-4); writeJ(CFG, n);
            if (fresh.length && !S.fail) tell(waitingJobs().map((j) => j.uid), `🔧 boot ${pod} (${Math.round(mins)} นาที)\n${fresh.slice(-4).join('\n').slice(0, 400)}`);
          }
          if (S.fail) why = `boot.sh ล้ม: ${S.fail.slice(0, 120)}`;
          else if (!S.done && now - (n.gate?.logMoved || g.bootSent) > 12 * 60000) why = `boot.log ไม่ขยับ 12 นาที (ค้างที่: ${(S.lines.slice(-1)[0] || '—').slice(0, 100)})`;
        } else if (txt === null && now - g.bootSent > 6 * 60000) why = 'สั่ง boot.sh แล้ว 6 นาทียังไม่มี boot.log (boot.sh ไม่ได้เริ่ม)';
        else if (err) log('comfy autostart', `อ่าน boot.log ไม่ได้: ${err}`);
        if (why) {
          const ok = await stopPod(pod, key); const n = cfg(); const last = n.gate?.logLast || []; delete n.gate; n.startHold = now + 6 * 3600e3; if (ok) n.stopped = { pod, at: now }; n.autoStart = false; n.autoNew = false; n.lastBootFail = { pod, at: now, why, last }; writeJ(CFG, n);
          log('comfy autostart', `${why} · ปิด pod (${ok ? 'สำเร็จ' : 'ไม่สำเร็จ'})`);
          tell(waitingJobs().map((j) => j.uid), `🛑 ${why}\n${ok ? 'ปิด pod ให้ทันทีแล้ว (ใช้ไป ~' + Math.round(mins) + ' นาที)' : 'ปิด pod ไม่สำเร็จ ปิดเองที่ Runpod ด่วน'}\n${last.join('\n').slice(0, 300)}`);
          return;
        }
      }
      const EARLY = (Number(process.env.MCRICH_POD_UP_MAX) || 15) * (c.gate.created ? 2 : 1); // 2 ม.ค.: pod ใหม่ต้องติดตั้ง ComfyUI ครั้งแรก (เคยเกิน 15 นาที) → ให้ 30 นาที
      if (!up && !c.gate.upAt && mins >= EARLY) {
        const ok = await stopPod(pod, key); const n = cfg(); delete n.gate; n.startHold = now + 6 * 3600e3; if (ok) n.stopped = { pod, at: now }; n.autoStart = false; n.autoNew = false; writeJ(CFG, n); // 28 ธ.ค.: ล้มแล้วห้ามวนเปิดเอง (เคยวนทุก ~7 ชม.)
        log('comfy autostart', `ComfyUI ไม่ขึ้นใน ${EARLY} นาที · ปิด pod (${ok ? 'สำเร็จ' : 'ไม่สำเร็จ'})`);
        tell(waitingJobs().map((j) => j.uid), `⚠️ เปิด pod ${pod} แล้วแต่ ComfyUI ไม่ขึ้นใน ${EARLY} นาที · ${ok ? 'ปิด pod ให้แล้ว (กันเสียเงินฟรี) · ปิดเปิดอัตโนมัติแล้ว' : 'ปิด pod ไม่สำเร็จ · ปิดเองด่วน'} · งานยังรออยู่ครบ`);
        return;
      }
      if (c.gate.upAt && !c.gate.warned && now - c.gate.upAt > 25 * 60000) { const n = cfg(); if (n.gate) { n.gate.warned = now; writeJ(CFG, n); } tell(waitingJobs().map((j) => j.uid), `⚠️ ComfyUI ขึ้นมา 25 นาทีแล้วแต่ boot.sh ยังไม่เสร็จ · ถ้าไม่เสร็จใน ${BOOT_MAX} นาทีหลังเปิด จะปิด pod เอง`); }
      if (now - c.gate.at < BOOT_MAX * 60000) return;
      const ok = await stopPod(pod, key); const n = cfg(); delete n.gate; n.startHold = now + 6 * 3600e3; if (ok) n.stopped = { pod, at: now }; n.autoStart = false; n.autoNew = false; writeJ(CFG, n); // 28 ธ.ค.: ล้มแล้วห้ามวนเปิดเอง (เคยวนทุก ~7 ชม.)
      log('comfy autostart', `ตั้งค่าไม่เสร็จใน ${BOOT_MAX} นาที · ปิด pod (${ok ? 'สำเร็จ' : 'ไม่สำเร็จ'})`);
      tell(waitingJobs().map((j) => j.uid), `⚠️ เปิด pod ${pod} แล้วแต่ตั้งค่าไม่เสร็จใน ${BOOT_MAX} นาที (boot.sh ไม่ทำงาน?) · ${ok ? 'ปิด pod ให้แล้วกันเสียเงิน · ปิดเปิดอัตโนมัติแล้ว ต้องกดเปิดเองรอบหน้า' : '❗ปิด pod ไม่สำเร็จ ปิดเองที่หน้า Runpod ด่วน'} · พักการเปิดเอง 6 ชม.`);
      return;
    }
    if (c.pendingStart && now - c.pendingStart > 40 * 60000) { const n = cfg(); delete n.pendingStart; writeJ(CFG, n); tell(waitingJobs().map((j) => j.uid), '❌ เปิด pod ไม่สำเร็จใน 40 นาที (GPU ไม่ว่าง/สร้างใหม่ไม่ได้) · ลองกดเปิดอีกครั้งภายหลัง'); return; }
    // 28 ธ.ค.: เปิดเองอัตโนมัติได้เฉพาะเมื่อ boot.sh รันเองได้ (MCRICH_POD_BOOTCMD=1) · ไม่งั้นเครื่องเปิดแล้วค้างจนหมดเวลา
    const auto = c.autoStart && BOOTCMD_ON();
    if (!(auto || c.pendingStart) || now < (c.startHold || 0) || now - (c.startAt || 0) < 10 * 60000) return;
    const wait = waitingJobs(); if (!wait.length) return;
    if (now - Math.min(...wait.map((j) => j.made || j.at || now)) < (c.startDelay || 0) * 60000) return;
    try { const r = await cf('/system_stats', { timeout: 10000 }); if (r.ok) return; } catch {} // ออนไลน์อยู่แล้ว (ระบบส่งงานเอง)
    const info = await podInfo(pod, key); if (info.error || ['RUNNING', 'STARTING', 'PROVISIONING'].includes(info.status)) return; // ผู้ใช้เปิดเองอยู่/เช็กไม่ได้
    const r = await doStart(c, `มีงานรอ ${wait.length} งาน`);
    if (r.ok) tell(wait.map((j) => j.uid), `▶️ เปิด pod ${pod} ให้แล้ว (มีงานรอ ${wait.length} งาน) · รอตั้งค่า ~5–10 นาที แล้วระบบส่งงานเอง · คิวหมดจะปิดให้เอง`);
    else if (r.noGpu && c.autoNew !== false) { // เครื่องเดิมไม่มี GPU ว่าง: รอ NEW_AFTER นาทีแล้วลองเปิดเดิมอีกครั้ง · ยังไม่ได้ → สร้าง pod ใหม่ (สเปคเดียวกันหรือสูงกว่า)
      const n = cfg(); n.noGpuSince = n.noGpuSince || now; n.startHold = now + NEW_AFTER * 60000 - 30000; writeJ(CFG, n);
      if (!c.noGpuSince) tell(wait.map((j) => j.uid), `⏳ เครื่องของ pod ${pod} ไม่มี GPU ว่าง · รอ ${NEW_AFTER} นาทีแล้วลองอีกครั้ง ถ้ายังไม่ว่างจะหา GPU ใหม่ (สเปคเดียวกันหรือสูงกว่า · Global volume เดิม)`);
      if (now - n.noGpuSince >= NEW_AFTER * 60000 - 60000) {
        const x = await doCreate(`เครื่องเดิมไม่ว่าง ${NEW_AFTER} นาที · งานรอ ${wait.length}`);
        if (x.ok) tell(wait.map((j) => j.uid), `🆕 สร้าง pod ใหม่ ${x.id} ให้แล้ว (${gpuShort(x.gpu)}${x.cost ? ` $${x.cost}/ชม.` : ''}) · รอตั้งค่า ~10 นาที แล้วระบบส่งงานเอง · pod เดิมไม่ได้ลบ`);
        else { const m = cfg(); m.startHold = now + (x.stop ? 6 * 3600e3 : 30 * 60000); writeJ(CFG, m); tell(wait.map((j) => j.uid), `❌ สร้าง pod ใหม่ไม่ได้: ${x.error}${x.stop ? '' : ' · จะลองใหม่ใน 30 นาที'}`); }
      }
    }
    else { const n = cfg(); n.startHold = now + 30 * 60000; writeJ(CFG, n); if (now - (c.startErrAt || 0) > 3 * 3600e3) { const m = cfg(); m.startErrAt = now; writeJ(CFG, m); tell(wait.map((j) => j.uid), `❌ เปิด pod ${pod} ไม่ได้: ${r.error} · จะลองใหม่ทุก 30 นาที`); } }
  }
  setInterval(() => { autoStartTick().catch((e) => log('comfy autostart', String(e.message).slice(0, 120))); }, Number(process.env.MCRICH_AUTOSTART_TICK_MS) || 60000).unref?.();
  // 💰 งบต่อรอบ: ใช้เกินงบ → พักงานที่ยังไม่เริ่ม + ปิด pod + แจ้ง LINE · และตั้งเวลาให้ Runpod ปิดเองอีกชั้น (เผื่อ 5 นาที)
  async function budgetTick() {
    const c = cfg(); const R = c.round; const key = process.env.RUNPOD_API_KEY; const pod = podOf(c); if (!R || !key || !pod) return;
    const info = await podInfo(pod, key); if (info.error) return;
    if (info.status !== 'RUNNING' || !info.startedAt) { if (R.started && !c.gate && !c.pendingStart) { const n = cfg(); delete n.round; writeJ(CFG, n); } return; }
    const rate = info.costPerHr || podRate(); const capMin = (R.capUsd / rate) * 60; const upMin = (Date.now() - info.startedAt) / 60000;
    if (!R.started || R.pod !== pod) { const n = cfg(); n.round = { ...R, started: info.startedAt, pod, rate }; writeJ(CFG, n); }
    if (!R.stopAt || R.pod !== pod) { const at = info.startedAt + (capMin + 5) * 60000; if (at > Date.now() + 60000 && await setPodStopAt(pod, key, at)) { const n = cfg(); n.round = { ...n.round, stopAt: at }; writeJ(CFG, n); log('comfy budget', `ตั้งให้ Runpod ปิดเอง ${new Date(at).toISOString()}`); } }
    if (upMin < capMin) return;
    const wait = waitingJobs(); for (const j of wait) { try { await holdJob(j.id, 'เกินงบรอบนี้ · กด ▶️ ส่งต่อรอบหน้า'); } catch {} }
    const ok = await stopPod(pod, key); const n = cfg(); delete n.round; delete n.gate; if (ok) n.stopped = { pod, at: Date.now() }; n.startHold = Date.now() + 30 * 60000; writeJ(CFG, n);
    log('comfy budget', `ครบงบ ${R.capThb} บาท · ปิด pod (${ok ? 'สำเร็จ' : 'ไม่สำเร็จ'}) · พักงาน ${wait.length}`);
    tell([...wait.map((j) => j.uid), ...fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))?.uid)], `💰 ครบงบรอบนี้ ${R.capThb} บาท · ${ok ? 'ปิด pod ให้แล้ว' : '⚠️ ปิด pod ไม่สำเร็จ ปิดเองที่หน้า Runpod'}${wait.length ? ` · งานที่ยังไม่เริ่ม ${wait.length} งาน พักไว้ (กด ▶️ ส่งต่อรอบหน้า)` : ''}`);
  }
  setInterval(() => { budgetTick().catch((e) => log('comfy budget', String(e.message).slice(0, 120))); }, Number(process.env.MCRICH_BUDGET_TICK_MS) || 60000).unref?.();
  let balC = { at: 0, v: null };
  const balance = async (key) => { if (!key) return null; if (Date.now() - balC.at < 5 * 60000 && balC.v) return balC.v; const v = await runpodBalance(key); balC = { at: Date.now(), v }; return v; };
  // 🟢🔴 ปุ่มเปิด/ปิด pod + สถานะ (เปิดมากี่นาที ประมาณค่าใช้จ่าย)
  app.get('/api/comfy/pod', auth, admin(async (_req, res) => {
    const c = cfg(); const key = process.env.RUNPOD_API_KEY; const pod = podOf(c);
    let online = false; try { online = (await cf('/system_stats', { timeout: 8000 })).ok; } catch {}
    const info = key && pod ? await podInfo(pod, key) : null;
    keepSpec(info); const hasSpec = !!(cfg().podSpec || info?.spec);
    const rate = info?.costPerHr || podRate(); const run = info?.status === 'RUNNING' && info.startedAt ? Math.max(0, Date.now() - info.startedAt) : 0;
    const rnd = c.round || null; const bal = await balance(key); res.json({ balance: bal, est: podEstimate(waitingJobs(), rate, hdRate()), round: rnd, pendingStart: c.pendingStart || null, lastBootFail: c.lastBootFail || null, pod, hasKey: !!key, online, ready: online && !c.gate, gate: c.gate || null, info, rate, upMin: Math.round(run / 60000), cost: Math.round((run / 3600e3) * rate * 100) / 100, waiting: waitingJobs().length, autoStart: !!c.autoStart, autoStop: !!c.autoStop, startDelay: c.startDelay || 0, startHold: c.startHold && c.startHold > Date.now() ? c.startHold : null, bootMax: BOOT_MAX, autoNew: c.autoNew !== false, newAfter: NEW_AFTER, noGpuSince: c.noGpuSince || null, canNew: hasSpec && !!key && !!process.env.COMFYUI_PASSWORD, prevPods: c.prevPods || [] });
  }));
  app.post('/api/comfy/pod/start', auth, admin(async (_req, res) => {
    const c = cfg(); const pod = podOf(c);
    if (!process.env.RUNPOD_API_KEY) return res.status(400).json({ error: 'ยังไม่ได้ใส่ Runpod API key' });
    if (!pod) return res.status(400).json({ error: 'ใส่ Pod ID ก่อน' });
    const info = await podInfo(pod, process.env.RUNPOD_API_KEY); if (['RUNNING', 'STARTING', 'PROVISIONING'].includes(info.status)) return res.json({ ok: true, already: true });
    const est = podEstimate(waitingJobs(), info.costPerHr || podRate(), hdRate());
    const want = Number(_req.body?.budget); const capThb = Number.isFinite(want) && want >= 20 ? Math.min(5000, Math.round(want)) : est.autoThb;
    { const n = cfg(); n.round = { capThb, capUsd: capThb / THB, est: est.min, set: Date.now() }; writeJ(CFG, n); }
    const r = await doStart(cfg(), `กดเปิดจากแอป · งบ ${capThb} บาท`);
    if (!r.ok) {
      if (r.noGpu && c.autoNew !== false) { const n = cfg(); n.pendingStart = Date.now(); n.noGpuSince = Date.now(); n.startHold = Date.now() + NEW_AFTER * 60000 - 30000; writeJ(CFG, n);
        return res.json({ ok: true, retrying: true, capThb, msg: `เครื่องเดิมไม่มี GPU ว่าง · จะลองใหม่ใน ${NEW_AFTER} นาที ถ้ายังไม่ว่างจะสร้าง pod ใหม่ให้เอง (งบ ${capThb} บาท)` }); }
      return res.status(502).json({ error: r.error, noGpu: !!r.noGpu });
    }
    const n = cfg(); delete n.startHold; writeJ(CFG, n); res.json({ ok: true, capThb, boot: r.boot, switched: r.switched || '' });
  }));
  app.post('/api/comfy/pod/new', auth, admin(async (_req, res) => {
    if (!process.env.RUNPOD_API_KEY) return res.status(400).json({ error: 'ยังไม่ได้ใส่ Runpod API key' });
    const c = cfg(); const pod = podOf(c);
    if (pod) { const info = await podInfo(pod, process.env.RUNPOD_API_KEY); keepSpec(info); if (['RUNNING', 'STARTING', 'PROVISIONING'].includes(info.status)) return res.status(409).json({ error: 'pod เดิมเปิดอยู่ · ปิดก่อนถ้าจะสร้างใหม่' }); }
    { const est = podEstimate(waitingJobs(), 1.41, hdRate()); const want = Number(_req.body?.budget); const capThb = Number.isFinite(want) && want >= 20 ? Math.min(5000, Math.round(want)) : est.autoThb; const n = cfg(); n.round = { capThb, capUsd: capThb / THB, est: est.min, set: Date.now() }; writeJ(CFG, n); }
    const r = await doCreate('กดสร้างจากแอป'); if (!r.ok) return res.status(502).json({ error: r.error });
    res.json({ ok: true, id: r.id, gpu: gpuShort(r.gpu), cost: r.cost });
  }));
  app.post('/api/comfy/pod/stop', auth, admin(async (_req, res) => {
    const c = cfg(); const pod = podOf(c); const key = process.env.RUNPOD_API_KEY;
    if (!key || !pod) return res.status(400).json({ error: !key ? 'ยังไม่ได้ใส่ Runpod API key' : 'ไม่มี Pod ID' });
    const busy = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter((j) => ['queued', 'running'].includes(j?.status)).length;
    const ok = await stopPod(pod, key); if (!ok) return res.status(502).json({ error: 'สั่งปิดไม่สำเร็จ · ปิดเองที่หน้า Runpod' });
    const n = cfg(); delete n.gate; delete n.round; delete n.pendingStart; n.stopped = { pod, at: Date.now() }; n.startHold = Date.now() + 30 * 60000; writeJ(CFG, n); // กดปิดเอง = ไม่เปิดเองซ้ำภายใน 30 นาที
    log('comfy podstop', pod); res.json({ ok: true, busy });
  }));
  // ลบงานเก่าเกิน 30 วัน
  const sweep = () => { const cut = Date.now() - KEEP_DAYS * 864e5; for (const f of fs.readdirSync(JOBS)) { const j = readJ(path.join(JOBS, f)); if (j && j.at < cut) { fs.rmSync(path.join(OUT, j.id), { recursive: true, force: true }); fs.rmSync(path.join(JOBS, f), { force: true }); } } };
  setTimeout(sweep, 90e3); setInterval(sweep, 6 * 3600e3).unref?.();
  // ⬆️ ส่งงานขยาย 1080p: อัปคลิปขึ้น pod (ไว้ชั้นบนสุดของ input เพราะ LoadVideo ของ ComfyUI ไม่อ่านโฟลเดอร์ย่อย) → SeedVR2 → ผลกลับมาเป็น outputs ของงาน (เสียงเดิมให้โมดูลที่เรียกใส่กลับเอง)
  const hdSubmit = ({ file, uid, label, ref, image = false, resolution = 1080 }) => { const as = `hd_${crypto.randomBytes(5).toString('hex')}${path.extname(file) || (image ? '.png' : '.mp4')}`;
    const args = { w: { id: 'hd', name: image ? '⬆️ ขยายภาพ HD (SeedVR2)' : '⬆️ ขยาย 1080p (SeedVR2)', api: seedvrGraph({ ...(image ? { image: as } : { video: as }), resolution, tile: hdTileNow(), prefix: `mcrich/hd/${ref?.id || 'x'}` }), inputs: [] }, uploads: [{ path: file, as, sub: '' }], ref: { ...(ref || {}), ...(image ? { image: true } : {}) }, label, uid };
    // ค่าเริ่ม (25 ธ.ค.): กด HD = เข้าคิวทำจริงทันที (pod ปิด = รอเปิด pod) · ต้องการพักไว้ทำรวดเดียว → เปิดในตั้งค่า (hdHold=true)
    if (cfg().hdHold === true) { const j = park(args, 'รอรอบ HD'); j.status = 'held'; writeJ(path.join(JOBS, `${j.id}.json`), j); return Promise.resolve(j); }
    return submitOrWait(args); };
  const hdTileNow = () => ([1024, 1536, 2048].includes(Number(cfg().hdTile)) ? Number(cfg().hdTile) : 1024);
  // ⬆️ ปุ่ม HD ของทุกงานในคิว (ภาพ/วิดีโอ ไม่ว่าจากหน้าไหน) · ผลเก็บในงานเดิมเป็น <ชื่อเดิม>_hd · ไฟล์เดิมไม่ถูกแตะ · วิดีโอใส่เสียงเดิมกลับให้
  const HD_BUSY = ['waiting', 'queued', 'running', 'held'];
  app.post('/api/comfy/jobs/:id/hd', auth, admin(async (req, res) => {
    const j = jobGet(req.params.id); const f = String(req.body?.f || '');
    if (!j) return res.status(404).json({ error: 'ไม่พบงาน' });
    if (j.status !== 'done' || j.wf === 'hd') return res.status(409).json({ error: 'ทำ HD ได้เฉพาะงานที่เสร็จแล้ว' });
    const o = (j.outputs || []).find((x) => x.f === f);
    if (!o || o.hdOf || !['image', 'video'].includes(o.kind) || /\.gif$/i.test(f)) return res.status(400).json({ error: 'ไฟล์นี้ทำ HD ไม่ได้' });
    if (HD_BUSY.includes(j.hd?.[f]?.status)) return res.status(409).json({ error: 'กำลังทำ HD อยู่แล้ว' });
    const file = path.join(OUT, j.id, f); if (!fs.existsSync(file)) return res.status(404).json({ error: 'ไฟล์หมดอายุหรือถูกลบแล้ว' });
    const [w, h] = await mediaSize(file); const resolution = hdTarget(o.kind, w, h);
    if (!resolution) return res.status(409).json({ error: `ชัดพออยู่แล้ว (${w}×${h})` });
    try {
      const x = await hdSubmit({ file, uid: req.uid, image: o.kind === 'image', resolution, label: `⬆️ HD · ${clean(j.label || j.wfName, 50)}`, ref: { kind: 'job-hd', id: j.id, f } });
      const cur = jobGet(j.id) || j; cur.hd = { ...(cur.hd || {}), [f]: { status: hdSt(x), job: x.id, at: Date.now(), res: resolution } };
      writeJ(path.join(JOBS, `${j.id}.json`), cur); res.json({ hd: cur.hd });
    } catch (e) { res.status(502).json({ error: clean(e.message, 200) }); }
  }));
  STATE.push(async (hj) => { // พัก/ส่งต่อ → ป้าย HD ของงานต้นทางเปลี่ยนตาม
    if (hj.ref?.kind !== 'job-hd') return; const j = jobGet(hj.ref.id); const f = hj.ref.f; if (!j || j.hd?.[f]?.job !== hj.id) return;
    j.hd = { ...j.hd, [f]: { ...j.hd[f], status: hdSt(hj) } }; writeJ(path.join(JOBS, `${j.id}.json`), j);
  });
  HOOKS.push(async (hj) => {
    if (hj.ref?.kind !== 'job-hd') return;
    const j = jobGet(hj.ref.id); const f = hj.ref.f; if (!j || j.hd?.[f]?.job !== hj.id) return;
    const put = (v) => { const cur = jobGet(j.id) || j; cur.hd = { ...(cur.hd || {}), [f]: { ...(cur.hd?.[f] || {}), ...v } }; if (v.out) cur.outputs = [...(cur.outputs || []).filter((x) => x.f !== v.out.f), v.out]; writeJ(path.join(JOBS, `${j.id}.json`), cur); };
    if (hj.status === 'error') return put({ status: 'error', err: clean(hj.error, 200) || 'งานบน pod ไม่สำเร็จ' });
    const src = (j.outputs || []).find((x) => x.f === f); const o = (hj.outputs || []).find((x) => x.kind === src?.kind);
    if (!src || !o) return put({ status: 'error', err: 'pod ไม่ได้ส่งไฟล์ HD กลับมา' });
    const got = path.join(OUT, hj.id, o.f); const name = src.kind === 'image' ? hdName(f).replace(/\.[^.]+$/, path.extname(o.f)) : hdName(f); const dst = path.join(OUT, j.id, name);
    try {
      if (src.kind === 'image') fs.copyFileSync(got, dst);
      else await new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-y', '-i', got, '-i', path.join(OUT, j.id, f), '-map', '0:v', '-map', '1:a?', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', dst], { timeout: 600000 }, (e, _o, err) => (e ? no(new Error(String(err || e.message).trim().slice(-200))) : ok())));
      const dl = hdName(src.dl || src.src || f).replace(/\.[^.]+$/, path.extname(name));
      put({ status: 'done', f: name, done: Date.now(), out: { f: name, kind: src.kind, src: name, type: 'output', dl, hdOf: f } });
    } catch (e) { put({ status: 'error', err: clean(e.message, 200) }); log('job-hd', j.id, e.message); }
  });
  return { hdSt, onState: (fn) => STATE.push(fn), holdJob, resumeJob, hdSubmit, submitOrWait, jobGet, wfGet, wfList, jobView, outFile: (j, f) => path.join(OUT, j.id, f), onDone: (fn) => HOOKS.push(fn), isAdmin, role: (k) => wfGet(cfg()[k]), qwenGraph, cancelJob };
}
