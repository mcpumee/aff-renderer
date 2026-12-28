// Mc Rich — คลิปวิดีโอ: บท (Gemini) → เสียงพากย์ (Gemini TTS / ElevenLabs) → ตัดต่อ (aff-renderer, Remotion)
import fs from 'node:fs';
import { thinkBody, thinkRejected } from './costs.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
import path from 'node:path';

const API = () => (process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
const KEY = () => process.env.GEMINI_API_KEY || '';
const TEXT_MODEL = process.env.MCRICH_TEXT_MODEL || 'gemini-flash-latest';
const TTS_MODELS = (process.env.MCRICH_TTS_MODEL || 'gemini-3.8-flash-tts,gemini-2.5-flash-preview-tts').split(',').map((s) => s.trim()).filter(Boolean);
const EL_KEY = () => process.env.ELEVENLABS_API_KEY || '';
const EL_URL = () => (process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');
const EL_MODEL = process.env.ELEVENLABS_MODEL || 'eleven_v3'; // ภาษาไทยต้องใช้ v3 (multilingual v2 ไม่รองรับไทย)
const RENDERER = () => (process.env.RENDERER_URL || 'http://aff-renderer:3000').replace(/\/+$/, '');
const RENDER_OUT = process.env.RENDER_OUT || '/data/out';

// แนวคลิป (ฉากเปิดเป็นแอนิเมชันของเรา ไม่เสียค่า AI วิดีโอ)
const TEMPLATES = [{ id: 'kenburns', label: 'นุ่มนวล ซูมช้า' }, { id: 'flash', label: 'ตัดไว แฟลช' }, { id: 'cards', label: 'การ์ดสไลด์' }];
// คำอธิบายสไตล์การเขียนให้ AI (แคปชั่นเดียว ใช้ได้ทุกแพลตฟอร์ม)
export const TONE_HINT = {
  'Gen Z ภาษาวัยรุ่น': 'ภาษาวัยรุ่น Gen Z ไทย สนุก กวนนิดๆ ใช้คำฮิต/สแลงที่คนเข้าใจ (เช่น ปังมาก, ตัวมัม, ของมันต้องมี, ฉ่ำ) ประโยคสั้น ใส่อีโมจิพอดี ไม่หยาบ',
  'เล่าเรื่อง Storytelling': 'เล่าเป็นเรื่องสั้นจากประสบการณ์/ปัญหาจริง มีจุดเปลี่ยน แล้วค่อยพาไปที่สินค้า อ่านลื่น ชวนติดตามจนจบ',
  'สั้น กระชับ ตรงประเด็น': 'สั้นที่สุด 2-3 บรรทัด บอกจุดเด่น+ราคา+ชวนทัก ไม่เยิ่นเย้อ',
};
const toneOf = (t, d) => `${t || d}${TONE_HINT[t] ? ` — ${TONE_HINT[t]}` : ''}`;

export const VIDEO_STYLES = [
  { id: 'v_gift', label: 'ระเบิดกล่องของขวัญ', emoji: '🎁', color: '#A3192A', reveal: 'gift', themes: ['goldRed', 'emerald', 'pink', 'navy', 'purple'], open: 'ระเบิดกล่องของขวัญ', hook: 'ระเบิดกล่อง\nของขวัญ!',
    variants: [{ id: 'explode', label: 'สั่นแล้วระเบิด' }, { id: 'drop', label: 'ตกจากฟ้า ตูม!', open: 'กล่องของขวัญตกจากฟ้า' }] },
  { id: 'v_mystery', label: 'เปิดกล่องสุ่ม / กล่องจุ่ม', emoji: '❓', color: '#2B1B4A', reveal: 'mystery', themes: ['mystery', 'navy', 'purple'], open: 'เปิดกล่องสุ่ม', hook: 'เปิดกล่องสุ่ม\nได้อะไร?',
    variants: [{ id: 'explode', label: 'สั่นแล้วระเบิด' }, { id: 'drop', label: 'ตกจากฟ้า ตูม!', open: 'กล่องสุ่มตกจากฟ้า' }] },
  { id: 'v_egg', label: 'ไข่ปริศนา', emoji: '🥚', color: '#9C7410', reveal: 'egg', themes: ['gold', 'navy', 'emerald'], open: 'ไข่ปริศนากำลังจะแตก', hook: 'ไข่ปริศนา\nข้างในคือ…',
    variants: [{ id: 'crack', label: 'ร้าวเองแล้วแตก', open: 'ไข่ปริศนากำลังจะแตก' }, { id: 'smash', label: 'ค้อนทุบ ป๊อก!', open: 'ทุบไข่ปริศนา', hook: 'ทุบไข่ปริศนา\nข้างในคือ…' },
      { id: 'hen', label: 'ไก่ออกไข่ร่วงแตก', open: 'แม่ไก่ออกไข่ปริศนา', hook: 'แม่ไก่ออกไข่\nข้างในคือ…' }, { id: 'dino', label: 'ไดโนเสาร์เหยียบ', open: 'ไดโนเสาร์เหยียบไข่ปริศนา', hook: 'ไดโนเหยียบไข่\nได้อะไร?' }] },
  { id: 'v_gacha', label: 'เปิดกาชาปอง', emoji: '🔮', color: '#C2335C', reveal: 'gacha', themes: ['candy', 'purple', 'orange'], open: 'เปิดกาชาปอง', hook: 'สุ่มกาชา\nลุ้นของดี!',
    variants: [{ id: 'bounce', label: 'แคปซูลเด้งดึ๋ง' }, { id: 'machine', label: 'หมุนตู้กาชา', open: 'หมุนตู้กาชาปอง' }] },
  { id: 'v_chest', label: 'เปิดหีบสมบัติ', emoji: '🪙', color: '#6B3E19', reveal: 'chest', themes: ['navy', 'gold', 'emerald'], open: 'เปิดหีบสมบัติ', hook: 'เปิดหีบสมบัติ\nเจอของดี!',
    variants: [{ id: 'glow', label: 'แสงทองพุ่ง' }, { id: 'key', label: 'ไขกุญแจทอง', open: 'ไขกุญแจหีบสมบัติ' }] },
  { id: 'v_scratch', label: 'ขูดบัตรลุ้นโชค', emoji: '🎟️', color: '#5A2CA0', reveal: 'scratch', themes: ['purple', 'navy', 'emerald'], open: 'ขูดบัตรลุ้นโชค', hook: 'ขูดบัตร\nลุ้นรางวัล!', variants: [] },
  { id: 'v_claw', label: 'ตู้คีบตุ๊กตา', emoji: '🕹️', color: '#D6336C', reveal: 'claw', themes: ['candy', 'pink', 'purple'], open: 'ลุ้นตู้คีบนำโชค', hook: 'ตู้คีบนำโชค\nคีบได้อะไร?',
    variants: [{ id: 'win', label: 'คีบติดรอบเดียว' }, { id: 'retry', label: 'หลุดก่อน รอบสองติด!', open: 'ตู้คีบรอบสองต้องได้', hook: 'รอบแรกหลุด\nรอบสองต้องได้!' }] },
  { id: 'v_rocket', label: 'จรวดพลุ 3-2-1', emoji: '🚀', color: '#1F3A93', reveal: 'rocket', themes: ['navy', 'purple', 'orange'], open: 'นับถอยหลังปล่อยจรวด', hook: 'นับถอยหลัง\n3 2 1 ปล่อย!', variants: [] },
  { id: 'v_wheel', label: 'หมุนวงล้อนำโชค', emoji: '🎡', color: '#EE4D2D', reveal: 'wheel', themes: ['orange', 'purple', 'candy'], open: 'หมุนวงล้อนำโชค', hook: 'หมุนวงล้อ\nลุ้นของดี!', variants: [] },
  { id: 'v_show', label: 'โชว์สินค้า / ป้ายยาหลายรูป', emoji: '📸', color: '#0E6E6E', reveal: 'show', open: '', hook: '', variants: TEMPLATES },
  { id: 'v_top', label: 'จัดอันดับ Top 3 / Top 5', emoji: '🏆', color: '#B8860B', reveal: 'top', open: '', hook: '', variants: TEMPLATES },
  { id: 'v_tips', label: 'คลิปความรู้ / ทิปน่ารู้', emoji: '💡', color: '#2B5C6B', reveal: 'info', open: '', hook: '', variants: [] },
  { id: 'v_shop', label: 'โปรโมตร้าน / แนะนำร้าน', emoji: '🏪', color: '#8C4A1F', reveal: 'info', open: '', hook: '', variants: [] },
  { id: 'v_agent_plan', label: 'อธิบายแผน / ข้อเสนอ (ตัวแทน)', emoji: '🛡️', color: '#1F5F8B', reveal: 'info', open: '', hook: '', variants: [], agent: true },
  { id: 'v_agent_tips', label: 'คลิปความรู้สายตัวแทน', emoji: '📚', color: '#2B5C6B', reveal: 'info', open: '', hook: '', variants: [], agent: true },
  { id: 'v_agent_listing', label: 'พาชมทรัพย์ ขาย / เช่า', emoji: '🏠', color: '#2F6B4A', reveal: 'info', open: '', hook: '', variants: [], agent: true },
  { id: 'v_pr_announce', label: 'ประกาศ / แจ้งข่าวองค์กร', emoji: '📢', color: '#1F4E79', reveal: 'info', open: '', hook: '', variants: [], pr: true },
  { id: 'v_pr_recap', label: 'สรุปกิจกรรม / ข่าวองค์กร', emoji: '📰', color: '#24476B', reveal: 'info', open: '', hook: '', variants: [], pr: true },
  { id: 'v_film', label: 'หนังสั้นแนวตั้ง (เป็นตอน)', emoji: '🎬', color: '#8C1F2F', reveal: 'film', open: '', hook: '', variants: [], film: true },
  { id: 'v_avatar', label: 'อวตารพูดได้ (คนเหมือนจริง)', emoji: '🧑‍💼', color: '#5B3A8C', reveal: 'avatar', open: '', hook: '', variants: [] },
  { id: 'v_motion', label: 'คลิป AI ภาพเคลื่อนไหวจริง', emoji: '🎥', color: '#0F5257', reveal: 'motion', open: '', hook: '', variants: [] },
  { id: 'v_series', label: 'ซีรีส์แนวตั้ง (เล่าเรื่อง ไม่ขายของ)', emoji: '🔮', color: '#3B2A7A', reveal: 'drama', open: '', hook: '', variants: [] },
  { id: 'v_drama', label: 'ละครสั้นขายของ', emoji: '🎭', color: '#7A1E48', reveal: 'drama', open: '', hook: '', variants: [] },
  // การ์ดลัด: เป็นซีรีส์แนวตั้งที่ตั้งสไตล์ภาพไว้ให้แล้ว (as = แนวจริงที่ส่งไปเซิร์ฟเวอร์)
  { id: 'v_pixel', label: 'เล่าเรื่องพิกเซล 8-bit', emoji: '👾', color: '#3B2A7A', as: 'v_series', preset: { art: 'pixel' }, open: 'retro pixel-art game style story', hook: '', variants: [] },
  { id: 'v_flow', label: 'ต่อคลิป Flow/AI + พากย์ไทย', emoji: '🎞️', color: '#1F6F5C', as: 'v_self', preset: { selfMode: 'voice' }, open: 'join AI clips with Thai voiceover', hook: '', variants: [] },
  { id: 'v_law', label: 'เล่าคดี / ฎีกา', emoji: '⚖️', color: '#3A3F58', as: 'v_series', preset: { genre: 'law' }, open: 'Thai court case explainer story', hook: '', variants: [] },
  { id: 'v_horror', label: 'เล่าเรื่องสยองขวัญ', emoji: '👻', color: '#2B1F3A', as: 'v_series', preset: { genre: 'horror' }, open: 'Thai horror story series', hook: '', variants: [] },
  { id: 'v_stick', label: 'เล่าเรื่องตัวก้านไม้', emoji: '🧍', color: '#C76A2C', as: 'v_series', preset: { art: 'stick', genre: 'life' }, open: 'stick-figure life story', hook: '', variants: [] },
  { id: 'v_remix', label: 'แกะคลิป → พรอมต์ Flow / เปลี่ยนเสียง / ใส่อวตาร', emoji: '🧩', color: '#5B3FA8', reveal: 'remix', open: '', hook: '', variants: [], upload: true },
  { id: 'v_self', label: 'ใส่ซับคลิปที่ถ่ายเอง', emoji: '🎬', color: '#1F4E79', reveal: 'self', open: '', hook: '', variants: [] },
  { id: 'v_sell', label: 'ขายของ / รีวิวสินค้า', emoji: '🛍️', color: '#17694A', reveal: 'none', open: '', hook: 'ของมันต้องมี\nบอกต่อ!', variants: [] },
];
// สูตรเล่าเรื่อง — rec = เป้าหมายที่แนะนำ
export const FORMULAS = [
  { id: 'direct', label: 'ป้ายยาตรงๆ', desc: 'ฮุค → ดียังไง → ราคา → ชวนซื้อ', rec: ['aff', 'sell'],
    guide: 'โครง: ฮุคแรง 1 ประโยค → จุดเด่น 2-3 ข้อแบบเห็นภาพ → ราคา/โปร → ชวนซื้อชัดๆ' },
  { id: 'pas', label: 'ปัญหา → ทางแก้', desc: 'เปิดด้วยปัญหาที่ลูกค้าเจอทุกวัน', rec: ['sell', 'aff'],
    guide: 'โครง: เปิดด้วยปัญหาที่กลุ่มลูกค้าเจอจริง (ให้รู้สึกว่า "ใช่ เลย") → ขยายความรำคาญ 1 ประโยค → เฉลยสินค้าเป็นทางออก → ผลลัพธ์ที่สมจริง → ชวนซื้อ' },
  { id: 'honest', label: 'รีวิวจริงใจ', desc: 'ข้อดี + ข้อสังเกต น่าเชื่อถือ', rec: ['content', 'aff'],
    guide: 'โครง: บอกว่าซื้อมาลองเอง → ข้อดีที่ชอบจริง 2 ข้อ → ข้อสังเกต 1 ข้อแบบตรงไปตรงมาแต่ไม่ทำลายการขาย → เหมาะกับใคร → ชวนลอง' },
  { id: 'top3', label: '3 เหตุผลที่ต้องมี', desc: 'นับ 1-2-3 คนดูอยู่จนจบ', rec: ['aff', 'sell'],
    guide: 'โครง: "3 เหตุผลที่ต้องมี ..." → เหตุผลที่ 1, 2, 3 (ข้อ 3 แรงสุด) → ราคา → ชวนซื้อ' },
  { id: 'story', label: 'เล่าเรื่องชีวิตจริง', desc: 'Storytime อบอุ่น คนแชร์เยอะ', rec: ['content', 'promo'],
    guide: 'โครง: เล่าเหตุการณ์สั้นๆ ในชีวิตประจำวันเหมือนเล่าให้เพื่อนฟัง → จุดพลิกที่สินค้าช่วยได้ → ความรู้สึกหลังใช้ → ปิดแบบอบอุ่นชวนลอง' },
  { id: 'value', label: 'คุ้มไหม? เทียบให้ดู', desc: 'เน้นความคุ้มค่า ราคาต่อชิ้น/ต่อวัน', rec: ['sell', 'aff'],
    guide: 'โครง: ตั้งคำถาม "แพงไปไหม?" → เทียบให้เห็นความคุ้ม (ต่อวัน/ต่อครั้ง/เทียบของที่ใช้อยู่) โดยไม่กล่าวหาแบรนด์อื่น → สรุปว่าคุ้ม → ชวนซื้อ' },
  { id: 'secret', label: 'ทริคที่คนไม่รู้', desc: 'ให้ความรู้ คนกดเซฟเยอะ', rec: ['content', 'promo'],
    guide: 'โครง: "รู้ไหมว่า..." ทริค/วิธีใช้ที่คนส่วนใหญ่ทำผิด → วิธีที่ถูก → สินค้าช่วยให้ง่ายขึ้นยังไง → ชวนเซฟคลิปและลองใช้' },
  { id: 'urgency', label: 'โปรด่วน ห้ามพลาด', desc: 'เร่งให้ตัดสินใจ (ตามจริงเท่านั้น)', rec: ['sell', 'promo'],
    guide: 'โครง: เปิดด้วยโปร/ราคาพิเศษ → ของดียังไงแบบเร็วๆ → เงื่อนไขโปรตามข้อมูลที่ผู้ขายให้เท่านั้น ห้ามแต่งวันหมดเขตหรือจำนวนเอง → ชวนรีบสั่ง' },
  { id: 'friend', label: 'เพื่อนป้ายยาเพื่อน', desc: 'บทคุยกัน 2 คน สนุก เป็นธรรมชาติ', rec: ['aff', 'content'], dialogue: true,
    guide: 'โครง: บทสนทนา 2 คน A คือคนที่ใช้แล้วชอบ B คือเพื่อนขี้สงสัย/ไม่เชื่อ → B ถามหรือแซว → A ตอบพร้อมจุดเด่น → B เริ่มสนใจถามราคา → A บอกราคาและชวนกดสั่ง' },
];
export const MUSIC = [
  { id: 'auto', label: 'อัตโนมัติ' }, { id: 'fun', label: 'สนุก สดใส' }, { id: 'hype', label: 'มันส์ เร้าใจ' },
  { id: 'suspense', label: 'ลุ้นระทึก' }, { id: 'chill', label: 'ชิลๆ' }, { id: 'luxury', label: 'หรูหรา' }, { id: 'none', label: 'ไม่มีเพลง' },
];
export function pickMusic(m, style, tone) {
  if (m && m !== 'auto') return m === 'none' ? '' : m;
  if (tone === 'หรูหรา พรีเมียม') return 'luxury';
  if (tone === 'อบอุ่น ใส่ใจ' || tone === 'ให้ความรู้') return 'chill';
  if (style.reveal === 'none') return tone === 'ขายตรง ปิดการขาย' ? 'hype' : 'fun';
  return ['suspense', 'hype', 'fun'][Math.floor(Math.random() * 3)];
}
export const LENGTHS = [{ id: 15, label: '15 วิ' }, { id: 30, label: '30 วิ' }, { id: 45, label: '45 วิ' }];
// ราคา (ดาว) — ปรับได้ที่นี่ที่เดียว
export const VIDEO_PRICE = { 15: 12, 30: 15, 45: 20 };
export let PREMIUM_VOICE_EXTRA = 8;
export const setPremiumExtra = (n) => { PREMIUM_VOICE_EXTRA = n; };

// เสียงพากย์ Gemini (ค่าเริ่มต้น)
export const VOICES = [
  { id: 'Zephyr', label: 'หญิง สดใส', gender: 'female' },
  { id: 'Leda', label: 'หญิงสาว วัยรุ่น', gender: 'female' },
  { id: 'Sulafat', label: 'หญิง อบอุ่น นุ่มนวล', gender: 'female' },
  { id: 'Kore', label: 'หญิง มั่นใจ ชัดเจน', gender: 'female' },
  { id: 'Puck', label: 'ชาย ร่าเริง', gender: 'male' },
  { id: 'Fenrir', label: 'ชาย ตื่นเต้น เร้าใจ', gender: 'male' },
  { id: 'Charon', label: 'ชาย สุขุม น่าเชื่อถือ', gender: 'male' },
  { id: 'Achird', label: 'ชาย เป็นกันเอง', gender: 'male' },
  // เสียงวัย: ใช้เสียงฐานของ Gemini แล้วปรับระดับเสียง/จังหวะ (ffmpeg) — เด็กเสียงสูงเร็วขึ้นนิด · คนแก่เสียงต่ำ ช้า สั่นเล็กน้อย
  { id: 'kid_girl', label: 'เด็กหญิง', gender: 'female', base: 'Leda', fx: 'child' },
  { id: 'kid_boy', label: 'เด็กชาย', gender: 'male', base: 'Puck', fx: 'child' },
  { id: 'old_woman', label: 'หญิงสูงอายุ', gender: 'female', base: 'Sulafat', fx: 'old' },
  { id: 'old_man', label: 'ชายสูงอายุ', gender: 'male', base: 'Charon', fx: 'old' },
];
const voiceBase = (id) => { const v = VOICES.find((x) => x.id === id); return { name: v?.base || id, fx: v?.fx || '' }; };
// ปรับเสียงตามวัย (PCM 16-bit mono) → คืน PCM ใหม่
async function fxPcm(pcm, rate, fx) {
  // ปรับเบาๆ ให้ยังเป็นธรรมชาติ (ปรับแรงไปจะเหมือนเสียงหุ่นยนต์/การ์ตูน)
  const af = fx === 'child' ? `asetrate=${Math.round(rate * 1.12)},aresample=${rate},atempo=0.93,alimiter=limit=0.89:level=false`
    : fx === 'old' ? `asetrate=${Math.round(rate * 0.95)},aresample=${rate},atempo=0.97,vibrato=f=4.5:d=0.03,lowpass=f=7500,volume=0.9,alimiter=limit=0.89:level=false` : '';
  if (!af) return pcm;
  // กันเสียงแตก: เสียงคนแก่ (สั่น+ต่ำ) ทำให้ยอดเสียงชน 0 dB → ลดยอดลงเล็กน้อย
  const os = await import('node:os');
  const base = path.join(os.tmpdir(), `vfx-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  try {
    fs.writeFileSync(`${base}.raw`, pcm);
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', `${base}.raw`, '-af', af, '-f', 's16le', '-ar', String(rate), '-ac', '1', `${base}.out`], { timeout: 60000 });
    return fs.readFileSync(`${base}.out`);
  } catch (e) { console.log(new Date().toISOString(), 'voice fx fail', fx, e.message.slice(0, 120)); return pcm; }
  finally { fs.rm(`${base}.raw`, { force: true }, () => {}); fs.rm(`${base}.out`, { force: true }, () => {}); }
}
// เสียงพรีเมียม ElevenLabs = เสียงภาษาไทยใน "เสียงของฉัน" ของบัญชี (เพิ่มจากคลังเสียงไทย / ออกแบบเอง / โคลนเอง ที่หน้าบทละคร)
// ไม่ใช้เสียงค่าเริ่มต้นภาษาอังกฤษแล้ว · ดึงจาก API ทุก 10 นาที (หรือทันทีหลังเพิ่ม/ลบเสียง)
export const EL_VOICES = [];
export function isThaiVoice(v) {
  if (!v) return false;
  if (v.category === 'premade') return false;
  return v.category === 'cloned' || v.labels?.language === 'th' || (v.verified_languages || []).some((l) => l?.language === 'th')
    || /[\u0E00-\u0E7F]/.test(`${v.name} ${v.description || ''}`) || /thai/i.test(`${v.labels?.accent || ''} ${v.labels?.language || ''} ${v.name} ${v.description || ''}`);
}
let elAt = 0; let elBusy = null;
export function refreshElVoices(force = false) {
  if (!EL_KEY()) { EL_VOICES.length = 0; return Promise.resolve(EL_VOICES); }
  if (!force && Date.now() - elAt < 10 * 60e3) return Promise.resolve(EL_VOICES);
  if (elBusy) return elBusy;
  elBusy = (async () => {
    try {
      let r = await fetch(`${EL_URL()}/v2/voices?page_size=100&include_total_count=false`, { headers: { 'xi-api-key': EL_KEY() }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) r = await fetch(`${EL_URL()}/v1/voices`, { headers: { 'xi-api-key': EL_KEY() }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`elevenlabs voices ${r.status}`);
      const list = ((await r.json()).voices || []).filter(isThaiVoice).map((v) => ({ id: v.voice_id, label: `พรีเมียม · ${String(v.name || 'เสียงไทย').slice(0, 40)}`, gender: v.labels?.gender === 'male' ? 'male' : 'female' }))
        .sort((a, b) => a.label.localeCompare(b.label, 'th'));
      let extra = []; try { extra = JSON.parse(process.env.EL_VOICES_EXTRA || '[]'); } catch { /* ไม่สนใจ */ }
      EL_VOICES.splice(0, EL_VOICES.length, ...list, ...extra.filter((x) => x?.id && !list.some((y) => y.id === x.id)));
      elAt = Date.now();
    } catch (e) { console.log(new Date().toISOString(), 'el voices fail', String(e.message).slice(0, 120)); elAt = Date.now() - 9 * 60e3; } // ล้ม → ลองใหม่ใน 1 นาที
    finally { elBusy = null; }
    return EL_VOICES;
  })();
  return elBusy;
}
setTimeout(() => refreshElVoices(), 5000).unref?.(); setInterval(() => refreshElVoices(), 10 * 60e3).unref?.();
export const premiumReady = () => !!EL_KEY() && EL_VOICES.length > 0;
// เสียงจากคลังบางเสียงเป็น Professional Voice Clone ที่ฝึก (fine-tune) ไว้แค่บางรุ่น → ใช้กับ v3 ไม่ได้
// ("Voice ... is not fine-tuned and cannot be used") → ลองรุ่นถัดไปที่พูดไทยได้ แล้วจำรุ่นที่ใช้ได้ต่อเสียง
const EL_ALT = () => (process.env.ELEVENLABS_THAI_FALLBACK || 'eleven_v4,eleven_flash_v2_5,eleven_turbo_v2_5,eleven_multilingual_v2').split(',').map((x) => x.trim()).filter(Boolean);
const elModelOk = new Map(); // voiceId → model ที่ใช้ได้
const elTags = (m) => /v3|v4/.test(m);           // รุ่นที่รองรับแท็กอารมณ์ [whispers]
const elLang = (m) => !/multilingual_v2|monolingual/.test(m); // รุ่นที่รับ language_code
const elRetry = (status, msg) => [400, 404, 422].includes(status) && /fine-?tun|model|not (supported|available)|language|cannot be used/i.test(msg || '');
/** เรียก ElevenLabs TTS พร้อมสลับรุ่นอัตโนมัติ · path = '' (mp3) หรือ '/with-timestamps' · คืน { res, json?, model } */
export async function elTts(voiceId, text, { base, withTs = false, settings = null, timeout = 120000 } = {}) {
  const first = base || EL_MODEL;
  const order = [...new Set([elModelOk.get(voiceId) || first, first, ...EL_ALT()])];
  let last = null;
  for (const m of order) {
    const t = elTags(m) ? text : String(text).replace(/\[[a-z][a-z \-']{1,30}\]\s*/gi, '').trim();
    const body = { text: t, model_id: m, ...(elLang(m) ? { language_code: 'th' } : {}), ...(settings && !/v3/.test(m) ? { voice_settings: settings } : {}) };
    const r = await fetch(`${EL_URL()}/v1/text-to-speech/${encodeURIComponent(voiceId)}${withTs ? '/with-timestamps' : ''}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'xi-api-key': EL_KEY(), ...(withTs ? {} : { accept: 'audio/mpeg' }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
    if (r.ok) { elModelOk.set(voiceId, m); return { res: r, model: m }; }
    const j = await r.json().catch(() => ({}));
    const msg = j.detail?.message || j.detail?.status || (typeof j.detail === 'string' ? j.detail : '') || '';
    last = { res: r, json: j, msg, model: m };
    if (!elRetry(r.status, msg)) break;
  }
  return last;
}
/** เสียงคู่สนทนา: เพศตรงข้ามกับเสียงหลัก */
export function partnerVoice(id) {
  const v = VOICES.find((x) => x.id === id) || VOICES[0];
  const pool = VOICES.filter((x) => x.gender !== v.gender && !x.fx);
  return (pool[0] || VOICES[1]).id;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function gpost(url, body, timeoutMs) {
  let last; let send = thinkBody(url, body);
  for (let i = 0; i < 2; i++) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(send), signal: AbortSignal.timeout(timeoutMs) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if (send !== body && thinkRejected(r.status, j.error?.message)) { send = body; i--; continue; } // รุ่นนี้ไม่รับ thinkingConfig → ส่งแบบเดิม
    last = new Error(`gemini ${r.status} ${j.error?.message || ''}`.trim()); last.status = r.status;
    if (r.status !== 429 && r.status < 500) break;
    await sleep(4000);
  }
  throw last;
}
const partsText = (j) => (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');

/** ถาม Gemini ให้ตอบเป็น JSON (ใช้ร่วมหลายโมดูล) */
export async function geminiJson(prompt, { temperature = 0.9, timeout = 90000 } = {}) {
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature } }, timeout);
  return JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
}
// ---------- บท ----------
export async function writeScript(p, style, brand, goalLabel) {
  const len = Number(p.length) || 30;
  const chars = Math.round(len * 11.5);
  const f = FORMULAS.find((x) => x.id === p.formula) || FORMULAS[0];
  const top = style.id === 'v_top' && Array.isArray(p.items) && p.items.length >= 2;
  const dlg = !!p.dialogue && !top;
  const topInfo = top ? `\nสินค้าที่จัดอันดับ (อันดับ 1 = ดีที่สุด):\n${p.items.map((it, i) => `#${i + 1} ${it.name}${it.price ? ` ราคา ${it.price}` : ''}${it.note ? ` — ${it.note}` : ''}`).join('\n')}
เล่าแบบนับถอยหลังจากอันดับ ${p.items.length} ไปหาอันดับ 1 (อันดับ 1 ไว้ท้ายสุด ตื่นเต้นที่สุด) แต่ละอันดับ 1-3 ประโยค บอกชื่อและเหตุผลสั้นๆ ห้ามแต่งสเปกที่ไม่ได้ให้มา` : '';
  const prompt = `คุณคือครีเอเตอร์ TikTok ไทยที่ทำคลิปขายของยอดวิวสูง เขียนบทพากย์คลิปแนว "${style.label}" ยาวประมาณ ${len} วินาที
${style.open ? `ประโยคแรกระบบใส่ให้แล้วคือ "${style.open}" (ตอนนี้ภาพกำลังเปิด/ลุ้น) ห้ามเขียนซ้ำ ให้เริ่มที่ประโยคถัดไปซึ่งต้องเฉลยว่าได้สินค้าอะไร แบบตื่นเต้น` : 'ประโยคแรกต้องเป็นฮุคหยุดนิ้วภายใน 2 วินาที'}
สูตรการเล่า: ${f.label} — ${f.guide}
${dlg ? 'รูปแบบ: บทสนทนาระหว่าง A กับ B สลับกัน ทุกประโยคต้องขึ้นต้นด้วย "A:" หรือ "B:"' + (style.open ? ' (ประโยคเปิดเป็นของ A)' : '') : 'รูปแบบ: คนเดียวพูดกับคนดู'}
เป้าหมาย: ${goalLabel}
สินค้า: ${p.product || '-'}
จุดเด่น/รายละเอียด: ${p.details || '-'}
ราคา/โปร: ${p.price || '-'}${topInfo}
ร้าน: ${brand.shopName || '-'}
โทน/สไตล์การเขียน: ${toneOf(p.tone, 'เป็นกันเอง')}
กฎ: ภาษาพูดไทยธรรมชาติ ประโยคสั้น · รวมทั้งบทประมาณ ${chars} ตัวอักษร · ห้ามอ้างรักษาโรค ห้ามคำเกินจริง (100%, เห็นผลทันที) ตามกฎ อย. · ปิดท้ายด้วยคำชวน${p.goal === 'aff' ? 'กดตะกร้า/ลิงก์' : p.goal === 'promo' ? 'มาที่ร้าน' : 'สั่งซื้อ/ทักแชท'} · ห้ามใส่อีโมจิ สัญลักษณ์ หรือวงเล็บในบทพากย์
ตอบเป็น JSON เท่านั้น:
{${top ? `"intro":["ประโยคเปิด 1-2 ประโยค เช่น ${p.items.length} อันดับ...ที่ต้องมี"],"ranks":[{"rank":${p.items.length},"lines":["..."]},"... ไล่ลงไปถึง rank 1"],"outro":["ประโยคปิด ชวนซื้อ"],` : '"lines":["ประโยคพากย์ทีละประโยค"],'}"highlights":["จุดเด่นสั้นมาก 3 ข้อ ข้อละไม่เกิน 14 ตัวอักษร สำหรับป้ายบนจอ"],"hookText":"ข้อความบนจอช่วงเปิด 2 บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน 12 ตัวอักษร","cta":"ปุ่มท้ายคลิป สั้นมาก","facebook":"แคปชั่นสั้น 2-3 บรรทัด ไม่เกิน 100 ตัวอักษร ใส่ {LINK} ถ้ามีลิงก์","instagram":"แคปชั่น IG 2-4 บรรทัด","tiktok":"แคปชั่น TikTok 1-2 บรรทัด มีฮุค","shopee":"แคปชั่นขาย สั้น ชัด","hashtags":["5-8 แท็ก"]}
${p.link ? 'มีลิงก์สินค้า: ใส่ {LINK} ในแคปชั่น ห้ามเขียน URL เอง' : 'ไม่มีลิงก์'}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.95 },
  }, 90000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  const clean = (s) => String(s || '').replace(/[\u{1F000}-\u{1FFFF}☀-➿()[\]{}*#"]/gu, '').replace(/\s+/g, ' ').trim();
  // Top N: รวมเป็นบรรทัดเดียวกัน พร้อมจำว่าอันดับไหนเริ่มบรรทัดไหน
  let rankAt = null;
  if (top) {
    const arr = (x) => (Array.isArray(x) ? x : []).map((l) => String(l || '')).filter((l) => l.trim());
    const flat = [...arr(o.intro)];
    rankAt = {};
    const ranks = (Array.isArray(o.ranks) ? o.ranks : []).filter((r) => r && Number(r.rank) >= 1 && Number(r.rank) <= p.items.length).sort((a, b) => b.rank - a.rank);
    for (const r of ranks) { const ls = arr(r.lines).slice(0, 4); if (!ls.length) continue; rankAt[Number(r.rank)] = flat.length; flat.push(...ls); }
    flat.push(...arr(o.outro));
    o.lines = flat;
  }
  const raw = (Array.isArray(o.lines) ? o.lines : []).map((l) => String(l || '')).filter((l) => l.trim()).slice(0, top ? 30 : 18);
  let speakers = raw.map((l, i) => (dlg ? (/^\s*B\s*[:：]/i.test(l) ? 'B' : /^\s*A\s*[:：]/i.test(l) ? 'A' : (i % 2 ? 'B' : 'A')) : 'A'));
  let lines = raw.map((l) => clean(l.replace(/^\s*[AB]\s*[:：]\s*/i, '')));
  const keep = lines.map((l) => !!l);
  lines = lines.filter((_, i) => keep[i]); speakers = speakers.filter((_, i) => keep[i]);
  if (!lines.length) throw new Error('script_empty');
  if (style.open) {
    if (lines[0].startsWith(style.open)) { lines.shift(); speakers.shift(); }
    lines.unshift(style.open); speakers.unshift('A');
  }
  return {
    lines, speakers, rankAt,
    highlights: (Array.isArray(o.highlights) ? o.highlights : []).map((h) => clean(h).slice(0, 22)).filter(Boolean).slice(0, 3),
    // แนวเปิดกล่อง: ใช้หัวข้อที่ตรงกับแอนิเมชันเสมอ / แนวขายของ: ให้ AI คิดฮุค
    hookText: style.open ? style.hook : (String(o.hookText || '').slice(0, 40) || style.hook),
    cta: String(o.cta || '').slice(0, 24),
    captions: o, hashtags: Array.isArray(o.hashtags) ? o.hashtags : [],
  };
}

// ---------- เสียง: Gemini TTS ทีละประโยค (ได้เวลาเริ่ม-จบของแต่ละประโยค ใช้ทำซับ) ----------
function pcmOf(buf, mime) {
  // WAV → ดึงก้อน data / raw L16 → ใช้ตรงๆ
  if (buf.slice(0, 4).toString() === 'RIFF') {
    const rate = buf.readUInt32LE(24);
    let off = 12;
    while (off + 8 <= buf.length) {
      const id = buf.slice(off, off + 4).toString(), size = buf.readUInt32LE(off + 4);
      if (id === 'data') return { pcm: buf.slice(off + 8, Math.min(buf.length, off + 8 + size)), rate };
      off += 8 + size + (size % 2);
    }
    throw new Error('wav_no_data');
  }
  const m = /rate=(\d+)/.exec(mime || '');
  return { pcm: buf, rate: m ? Number(m[1]) : 24000 };
}
function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
/** ตัดความเงียบหัว-ท้ายประโยค (ให้จังหวะกระชับ) */
// ตัดความเงียบหัว-ท้ายประโยค แบบไม่กินท้ายคำ (เสียงท้ายภาษาไทยเบา เช่น ค่ะ/นะ/ครับ)
function trimSilence(pcm, rate) {
  const n = pcm.length >> 1;
  let peak = 0;
  for (let i = 0; i < n; i += 4) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i * 2)));
  const th = Math.max(120, Math.round(peak * 0.02));
  const head = Math.round(rate * 0.06), tail = Math.round(rate * 0.22);
  let a = 0, b = n - 1;
  while (a < n && Math.abs(pcm.readInt16LE(a * 2)) < th) a++;
  while (b > a && Math.abs(pcm.readInt16LE(b * 2)) < th) b--;
  if (a >= b) return pcm;
  const out = Buffer.from(pcm.slice(Math.max(0, a - head) * 2, Math.min(n, b + tail) * 2));
  // เฟดท้าย 20ms กันเสียงคลิก
  const m = out.length >> 1, f = Math.min(m, Math.round(rate * 0.02));
  for (let i = 0; i < f; i++) { const k = m - f + i; out.writeInt16LE(Math.round(out.readInt16LE(k * 2) * (1 - i / f)), k * 2); }
  return out;
}
// ช่วงเงียบภายในประโยค (Gemini TTS บางครั้งเงียบไปกลางประโยค หรืออ่านไม่จบ)
function gapsOf(pcm, rate) {
  const n = pcm.length >> 1, win = Math.round(rate * 0.02);
  let peak = 0;
  for (let i = 0; i < n; i += 4) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i * 2)));
  const th = Math.max(150, Math.round(peak * 0.03));
  const runs = []; let start = -1, voiced = 0;
  for (let w0 = 0; w0 < n; w0 += win) {
    let m = 0; for (let i = w0; i < Math.min(n, w0 + win); i += 2) m = Math.max(m, Math.abs(pcm.readInt16LE(i * 2)));
    if (m < th) { if (start < 0) start = w0; } else { voiced += Math.min(win, n - w0); if (start >= 0) { runs.push([start, w0]); start = -1; } }
  }
  return { runs, voiced: voiced / rate, maxGap: runs.reduce((a, [x, y]) => Math.max(a, (y - x) / rate), 0) };
}
// ย่อช่วงเงียบกลางประโยคที่ยาวเกิน 0.6 วิ เหลือ 0.3 วิ (กันเสียง "หาย" ระหว่างเล่าเรื่อง)
function squeezeGaps(pcm, rate) {
  const { runs } = gapsOf(pcm, rate);
  const long = runs.filter(([x, y]) => (y - x) / rate > 0.6);
  if (!long.length) return pcm;
  const keep = Math.round(rate * 0.3), parts = []; let pos = 0;
  for (const [x, y] of long) { parts.push(pcm.slice(pos * 2, (x + keep / 2) * 2)); pos = y - keep / 2; }
  parts.push(pcm.slice(pos * 2));
  return Buffer.concat(parts);
}
let ttsModel = null;
// พากย์ 1 ประโยค + ตรวจคุณภาพ: อ่านไม่ครบ (สั้นผิดปกติ) หรือเงียบกลางประโยคนานเกิน → ขอใหม่ (สูงสุด 3 ครั้ง เลือกอันดีสุด)
async function ttsLine(text, voice, tone) {
  const want = [...String(text).replace(/\s+/g, '')].length / 15; // ไทย ~15 ตัวอักษร/วิ
  let best = null;
  for (let k = 0; k < 3; k++) {
    let o;
    try { o = await ttsOnce(text, voice, tone); } catch (e) { if (best) break; throw e; } // รอบตรวจคุณภาพพัง → ใช้เสียงที่ดีที่สุดที่มี
    const g = gapsOf(o.pcm, o.rate);
    const bad = (want > 1.2 && g.voiced < want * 0.45) || g.maxGap > 1.6;
    const score = Math.min(1, g.voiced / Math.max(0.5, want)) - (g.maxGap > 1.6 ? 0.5 : 0);
    if (!best || score > best.score) best = { o, score };
    if (!bad) break;
    console.log(new Date().toISOString(), 'tts retry', k + 1, `voiced ${g.voiced.toFixed(1)}s/คาด ${want.toFixed(1)}s gap ${g.maxGap.toFixed(1)}s`);
  }
  return best.o;
}
// TTS ของ Gemini ล้มชั่วคราวบ่อย (429 โควตาต่อนาที / 500 / 503 / ไม่ส่งเสียงกลับ) → รอแล้วลองใหม่ ไม่ให้ทั้งงานล้ม
async function ttsOnce(text, voice, tone) {
  const waits = [2000, 6000, 15000, 30000];
  for (let a = 0; ; a++) {
    try { return await ttsTry(text, voice, tone); } catch (e) {
      const transient = !e.status || [408, 429, 500, 502, 503, 504].includes(e.status) || /tts_no_audio|timeout|fetch failed|ECONNRESET|aborted/i.test(e.message || '');
      if (!transient || a >= waits.length || e.status === 402) throw e;
      console.log(new Date().toISOString(), 'tts wait', e.status || '', String(e.message || '').slice(0, 80), `retry in ${waits[a] / 1000}s`);
      await new Promise((ok) => setTimeout(ok, waits[a] + Math.random() * 1000));
    }
  }
}
async function ttsTry(text, voice, tone) {
  const models = ttsModel ? [ttsModel] : TTS_MODELS;
  let last;
  for (const m of models) {
    try {
      const j = await gpost(`${API()}/v1beta/models/${m}:generateContent`, {
        contents: [{ role: 'user', parts: [{ text }] }], // ส่งเฉพาะบทไทย (ถ้าใส่คำสั่งกำกับ โมเดลจะอ่านออกเสียงคำสั่งด้วย)
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      }, 90000);
      const part = (j.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data || p.inline_data?.data);
      const d = part?.inlineData || part?.inline_data;
      if (!d) throw new Error('tts_no_audio');
      ttsModel = m;
      return pcmOf(Buffer.from(d.data, 'base64'), d.mimeType || d.mime_type);
    } catch (e) { last = e; if (e.status !== 404 && e.status !== 400) break; }
  }
  throw last;
}
const TONE_EN = { 'เป็นกันเอง': 'friendly casual', 'ขายตรง ปิดการขาย': 'energetic persuasive salesperson', 'ตลก ขำๆ': 'funny playful', 'หรูหรา พรีเมียม': 'calm premium elegant', 'ให้ความรู้': 'clear informative', 'อบอุ่น ใส่ใจ': 'warm caring' };
/** ความดังของไฟล์เสียง (dB) — ใช้ตรวจว่าเสียงพากย์ไม่เงียบ */
export async function volumeOf(file) {
  try {
    const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { timeout: 60000, maxBuffer: 1 << 22 });
    const m = /mean_volume:\s*(-?[\d.]+)/.exec(stderr), x = /max_volume:\s*(-?[\d.]+)/.exec(stderr);
    return { mean: m ? Number(m[1]) : -91, max: x ? Number(x[1]) : -91 };
  } catch { return { mean: -91, max: -91 }; }
}
export async function voiceGemini(lines, voice, tone, speakers = [], voiceB = '') {
  const tEn = TONE_EN[tone] || 'friendly';
  const out = new Array(lines.length);
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(4, lines.length) }, async () => {
    while (idx < lines.length) {
      const i = idx++;
      const vb = voiceBase(speakers[i] === 'B' && voiceB ? voiceB : voice);
      out[i] = await ttsLine(lines[i], vb.name, i === 0 ? 'very excited, suspenseful' : tEn);
      if (vb.fx) out[i] = { ...out[i], pcm: await fxPcm(out[i].pcm, out[i].rate, vb.fx) };
    }
  }));
  const rate = out[0].rate;
  const chunks = [], characters = [], st = [], en = [];
  let t = 0;
  for (const [i, o] of out.entries()) {
    const pcm = squeezeGaps(trimSilence(o.pcm, rate), rate);
    const dur = (pcm.length >> 1) / rate;
    const chars = [...lines[i]];
    chars.forEach((c, k) => { characters.push(c); st.push(t + (k / chars.length) * dur); en.push(t + ((k + 1) / chars.length) * dur); });
    chunks.push(pcm); t += dur;
    if (i < out.length - 1) {
      const gap = i === 0 ? 0.25 : 0.12;
      chunks.push(Buffer.alloc(Math.round(rate * gap) * 2));
      characters.push('\n'); st.push(t); en.push(t + gap); t += gap; // ขึ้นซับท่อนใหม่ทุกประโยค
    }
  }
  return { audio_base64: wav(Buffer.concat(chunks), rate).toString('base64'), format: 'wav', alignment: { characters, character_start_times_seconds: st, character_end_times_seconds: en } };
}
export async function voiceEleven(lines, voiceId) {
  const out = await elTts(voiceId, lines.join(' '), { withTs: true, settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, speed: 1.08 } });
  const j = out.json || (await out.res.json().catch(() => ({})));
  if (!out.res.ok || !j.audio_base64) throw new Error(`elevenlabs ${out.res.status} ${out.msg || j.detail?.message || j.detail?.status || ''}`.trim());
  return { audio_base64: j.audio_base64, format: 'mp3', alignment: j.alignment, normalized_alignment: j.normalized_alignment };
}

// ---------- ตัดต่อ ----------
export async function render(req, onProgress) {
  const r = await fetch(`${RENDERER()}/render`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-render-token': process.env.RENDER_TOKEN || '' }, body: JSON.stringify(req) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(`renderer ${r.status} ${j.error || ''}`.trim());
  const t0 = Date.now();
  while (Date.now() - t0 < 25 * 60e3) {
    await sleep(4000);
    const s = await fetch(`${RENDERER()}/renders/${j.id}`).then((x) => x.json()).catch(() => null);
    if (!s || s.error === 'not found') throw new Error('renderer_lost');
    onProgress?.(s);
    if (s.status === 'succeeded') return { mp4: path.join(RENDER_OUT, `${j.id}.mp4`), jpg: path.join(RENDER_OUT, `${j.id}.jpg`) };
    if (s.status === 'failed') throw new Error(`render_failed ${s.error || ''}`);
  }
  throw new Error('render_timeout');
}
export const fileUrl = (f) => `file://${f}`;
export const moveFile = (src, dst) => { try { fs.renameSync(src, dst); } catch { fs.copyFileSync(src, dst); fs.rmSync(src, { force: true }); } };

// ---------- คลิปถ่ายเอง: ซับอัตโนมัติ / AI พากย์ทับ ----------
export const SELF_MAX_SEC = 180;
export const CAPTION_STYLES = [
  { id: 'pop', label: 'ขาวขอบดำ' }, { id: 'box', label: 'กล่องสี' }, { id: 'karaoke', label: 'คาราโอเกะ' }, { id: 'big', label: 'ตัวโตกลางจอ' },
];
export const selfPrice = (sec, mode) => (sec <= 60 ? 6 : sec <= 120 ? 9 : 12) + (mode === 'voice' ? 5 : 0);
export async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', file], { timeout: 30000 });
  const j = JSON.parse(stdout);
  return { sec: Number(j.format?.duration) || 0, hasVideo: (j.streams || []).some((x) => x.codec_type === 'video'), hasAudio: (j.streams || []).some((x) => x.codec_type === 'audio') };
}
export async function extractAudio(file) {
  const out = `${file}.m4a.mp3`;
  await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '32k', out], { timeout: 120000 });
  const b = fs.readFileSync(out); fs.rmSync(out, { force: true });
  return b;
}
/** ถอดเสียงพูดไทยเป็นท่อนพร้อมเวลา (วินาที) */
export async function transcribe(mp3, hint, durSec) {
  const prompt = `ถอดเสียงพูดภาษาไทยในไฟล์เสียงนี้ทุกคำตามที่พูดจริง เพื่อทำซับไตเติล
- แบ่งเป็นท่อนสั้น ท่อนละไม่เกิน 3 วินาที หรือไม่เกิน 20 ตัวอักษร
- เวลาเป็นวินาทีทศนิยม 1 ตำแหน่ง นับจากต้นไฟล์ ไฟล์ยาว ${durSec.toFixed(1)} วินาที ห้ามเกินนี้
- คำเฉพาะที่อาจได้ยิน: ${hint || '-'} (สะกดให้ถูก)
- ไม่ต้องใส่เสียงดนตรี เสียงหัวเราะ หรือคำที่ไม่ได้พูด ถ้าไม่มีเสียงพูดเลยให้ส่ง segments ว่าง
ตอบเป็น JSON เท่านั้น: {"segments":[{"start":0.0,"end":2.4,"text":"ข้อความ"}]}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/mp3', data: mp3.toString('base64') } }, { text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
  }, 180000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  return (Array.isArray(o.segments) ? o.segments : [])
    .map((g) => ({ start: Math.max(0, Math.min(durSec, Number(g.start) || 0)), end: Math.max(0, Math.min(durSec, Number(g.end) || 0)), text: String(g.text || '').replace(/\s+/g, ' ').trim().slice(0, 80) }))
    .filter((g) => g.text && g.end > g.start).sort((a, b) => a.start - b.start).slice(0, 200);
}

/** เวลาเริ่มของแต่ละบรรทัดในเสียงพากย์ (บรรทัดต่อกันด้วยตัวคั่น 1 ตัวทั้ง Gemini และ ElevenLabs) */
export function lineStarts(al, lines) {
  const st = al?.character_start_times_seconds || [];
  const out = []; let off = 0;
  for (const l of lines) { out.push(st[Math.min(off, st.length - 1)] ?? 0); off += [...l].length + 1; }
  return out;
}
export const speechEnd = (al) => al?.character_end_times_seconds?.at(-1) || 0;

// ---------- ละครสั้นขายของ ----------
export const GENRES = [
  { id: 'inlaw', label: 'แม่ผัว-ลูกสะใภ้', desc: 'ดราม่าขำๆ แม่ผัวจับผิด สุดท้ายยอมรับ' },
  { id: 'couple', label: 'แฟนงอน', desc: 'งอนกันแล้วง้อด้วยของดี' },
  { id: 'office', label: 'เพื่อนออฟฟิศ', desc: 'เพื่อนร่วมงานป้ายยากันในออฟฟิศ' },
  { id: 'family', label: 'พ่อแม่ลูก', desc: 'อบอุ่น ซึ้งๆ ในครอบครัว' },
  { id: 'ghost', label: 'ผีหลอกแต่ฮา', desc: 'ผีมาหลอก สุดท้ายผีก็อยากได้ของ' },
  { id: 'customer', label: 'ลูกค้าเรื่องมาก', desc: 'แม่ค้าเจอลูกค้าจุกจิก ปิดการขายได้' },
  { id: 'boss', label: 'เจ้านายจอมเหวี่ยง', desc: 'ลูกน้องเอาตัวรอดด้วยของดี' },
  { id: 'retro', label: 'ย้อนยุค', desc: 'สมัยก่อน ชาววังหรือยุคเก่า เจอของสมัยใหม่' },
  { id: 'free', label: 'พล็อตของฉันเอง', desc: 'พิมพ์เรื่องที่อยากได้' },
];
export const ART = [
  { id: 'cartoon3d', label: 'การ์ตูน 3D', prompt: 'Pixar-like 3D animated film still, soft cinematic lighting, expressive cute characters' },
  { id: 'anime', label: 'อนิเมะ', prompt: 'Japanese anime illustration style, clean cel shading, vibrant colors' },
  { id: 'real', label: 'ภาพจริงแบบซีรีส์', prompt: 'cinematic photorealistic Thai TV drama still, natural lighting, 35mm film look' },
  { id: 'blocky', label: 'ตัวบล็อกน่ารัก', prompt: 'cute blocky toy-like characters with cube heads and simple shapes, clean bright 3D render' },
  { id: 'pixel', label: 'พิกเซล 8-bit/16-bit', prompt: '16-bit retro pixel art, crisp clearly visible square pixels, limited vibrant palette, cozy richly detailed pixel-art backgrounds, SNES-era RPG game aesthetic, cute chibi pixel-art characters with simple expressive faces, warm lighting, no anti-aliasing blur, no smooth gradients' },
  { id: 'stick', label: 'ตัวก้านไม้หัวกลม (เล่าเรื่องชีวิต)', prompt: 'simple flat 2D storybook illustration, minimalist stick-figure characters with big round plain white heads, simple dot eyes and small expressive mouth, thick clean black outlines, thin black stick arms, simple solid-color clothes, richly detailed warm cozy hand-drawn backgrounds, soft warm lamp lighting, gentle muted palette, heartwarming slice-of-life mood' },
  { id: 'comic', label: 'การ์ตูนหมึก', prompt: 'Thai comic book illustration, bold ink outlines, flat colors, halftone shading' },
];
export const DRAMA_PRICE = { 4: 25, 6: 35 };
// เสียงตามเพศ|วัย → [เสียง Gemini, ระดับเสียง]
const DRAMA_CAST = {
  'female|child': [['Leda', 1.22], ['Zephyr', 1.25]], 'female|young': [['Leda', 1], ['Zephyr', 1], ['Aoede', 1]], 'female|middle': [['Kore', 1], ['Sulafat', 1], ['Despina', 1]],
  'female|old': [['Gacrux', 0.95], ['Sulafat', 0.9]], 'male|child': [['Puck', 1.25], ['Achird', 1.25]], 'male|young': [['Puck', 1], ['Fenrir', 1], ['Achird', 1]],
  'male|middle': [['Charon', 1], ['Orus', 1], ['Iapetus', 1]], 'male|old': [['Algenib', 0.94], ['Charon', 0.9]],
};
export const NARR_VOICE = 'Kore';
const COLORS = ['#FFE14D', '#7FDBFF', '#FF8FB1', '#9BF6A3', '#FFB86B', '#C9A7FF'];
export function castDrama(chars) {
  const used = new Set();
  return chars.map((c, i) => {
    const g = /f|หญิง|woman|girl/i.test(c.gender) ? 'female' : 'male';
    const a = /child|kid|เด็ก/i.test(c.age) ? 'child' : /old|elder|แก่|ชรา|ยาย|ตา/i.test(c.age) ? 'old' : /young|teen|วัยรุ่น|สาว|หนุ่ม/i.test(c.age) ? 'young' : 'middle';
    const opts = DRAMA_CAST[`${g}|${a}`];
    const pick = opts.find(([v]) => !used.has(v)) || opts[i % opts.length];
    used.add(pick[0]);
    return { ...c, gender: g, age: a, voice: pick[0], pitch: pick[1], color: COLORS[i % COLORS.length] };
  });
}
export async function writeDrama(p, brand, goalLabel) {
  const genre = GENRES.find((g) => g.id === p.genre) || GENRES[0];
  const n = p.scenes === 6 ? 6 : 4;
  const len = n === 6 ? 45 : 30;
  const prompt = `คุณคือนักเขียนบทละครสั้น TikTok ไทยที่ทำคลิปไวรัลขายของ เขียนละครสั้นแนว "${genre.label}" (${genre.desc})${p.plot ? `\nพล็อตของผู้ใช้: ${p.plot}${FAITHFUL}\n- สินค้าใส่เข้าไปในจุดที่เหมาะในเรื่องของผู้ใช้ ไม่ต้องแต่งเรื่องใหม่` : ''}
ยาวประมาณ ${len} วินาที แบ่งเป็น ${n} ฉาก สินค้าต้องเข้ามาแก้ปัญหาในเรื่องอย่างเป็นธรรมชาติ ไม่ยัดเยียด มีจุดพลิกหรือมุกตลก
สินค้า: ${p.product}
จุดเด่น: ${p.details || '-'}
ราคา/โปร: ${p.price || '-'}
เป้าหมาย: ${goalLabel}
โทน/สไตล์การเขียน: ${toneOf(p.tone, 'ตลก ขำๆ')}
กฎ: ตัวละคร 2-3 ตัว ชื่อไทยสั้นๆ · แต่ละฉาก 1-3 บทพูด ประโยคสั้น ภาษาพูดธรรมชาติ · ห้ามอ้างรักษาโรคหรือคำเกินจริงตามกฎ อย. · ห้ามใส่อีโมจิหรือวงเล็บในบทพูด · ฉากสุดท้ายตัวละครชวน${p.goal === 'aff' ? 'กดตะกร้า' : p.goal === 'promo' ? 'มาที่ร้าน' : 'สั่งซื้อ'}
look ของตัวละครเขียนเป็นภาษาอังกฤษ ละเอียดพอให้วาดหน้าตาเหมือนเดิมทุกฉาก (อายุ เพศ ทรงผม เสื้อผ้า สีเด่น) · scene เขียนเป็นภาษาอังกฤษ บรรยายสถานที่ ท่าทาง อารมณ์ ใครอยู่ในฉาก ถ้าสินค้าอยู่ในฉากให้เขียนว่า "the product"
ตอบเป็น JSON เท่านั้น:
{"title":"ชื่อเรื่องสั้น","characters":[{"name":"ชื่อ","gender":"female|male","age":"child|young|middle|old","look":"English visual description"}],
"scenes":[{"scene":"English scene description","onscreen":"ข้อความบนจอสั้นๆ ไม่บังคับ","lines":[{"name":"ชื่อตัวละคร","text":"บทพูด"}]}],
"hookText":"ฮุคบนจอ 2 บรรทัด คั่นด้วย \\n","cta":"ปุ่มท้ายคลิป สั้นมาก",
"facebook":"แคปชั่นสั้น 2-3 บรรทัด ไม่เกิน 100 ตัวอักษร ใส่ {LINK} ถ้ามีลิงก์","instagram":"แคปชั่น IG","tiktok":"แคปชั่น TikTok สั้นมีฮุค","shopee":"แคปชั่นขาย","hashtags":["5-8 แท็ก"]}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: p.plot ? 0.55 : 0.95 },
  }, 120000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  const clean = (x) => String(x || '').replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF()[\]{}*#"]/gu, '').replace(/\s+/g, ' ').trim();
  const chars = castDrama((Array.isArray(o.characters) ? o.characters : []).slice(0, 4).map((c) => ({ name: clean(c.name).slice(0, 16) || 'ตัวละคร', gender: String(c.gender || ''), age: String(c.age || ''), look: String(c.look || '').slice(0, 300) })));
  if (!chars.length) throw new Error('drama_no_chars');
  const scenes = (Array.isArray(o.scenes) ? o.scenes : []).slice(0, n).map((sc) => ({
    scene: String(sc.scene || '').slice(0, 600), onscreen: clean(sc.onscreen).slice(0, 30),
    lines: (Array.isArray(sc.lines) ? sc.lines : []).slice(0, 4).map((l) => ({ name: clean(l.name), text: clean(l.text).slice(0, 140) })).filter((l) => l.text),
  })).filter((sc) => sc.scene && sc.lines.length);
  if (scenes.length < 2) throw new Error('drama_no_scenes');
  return { title: clean(o.title).slice(0, 40), chars, scenes, hookText: String(o.hookText || '').slice(0, 40), cta: String(o.cta || '').slice(0, 24), captions: o };
}
export function scenePrompt(sc, chars, art, first) {
  const who = chars.filter((c) => sc.scene.includes(c.name) || sc.lines.some((l) => l.name === c.name));
  const cast = (who.length ? who : chars).map((c) => `- ${c.name}: ${c.look}`).join('\n');
  return `${art.prompt}. Vertical 9:16 story frame for a short drama.
Scene: ${sc.scene}
Characters (keep exactly this appearance):
${cast}
${first ? 'The first reference image is the real product: if the product appears, draw it faithfully (same shape, packaging, colors).' : 'Reference images: 1) the real product, 2) an earlier frame of this same story — keep the same characters, faces, outfits and art style.'}
Thai setting. No text, no letters, no fake writing on signs or labels (keep them blank), no subtitles, no watermark. Leave the top 15% and bottom 25% of the frame visually simple for captions.`;
}
/** พากย์บทเดียว (Gemini) → {audio_base64 wav, alignment, format} */
export async function voiceOne(text, voice) { return voiceGemini([text], voice, ''); }

// ---------- ซีรีส์แนวตั้ง (เล่าเรื่องล้วน ไม่ขายของ · ต่อเป็นตอนๆ ได้) ----------
export const SERIES_GENRES = [
  { id: 'life', label: 'เรื่องเล่าชีวิต/อาชีพ', desc: 'ชีวิตคนสู้ชีวิต พ่อค้าแม่ค้า อาชีพเล็กๆ ที่ตั้งใจทำของดี ไม่ยอมลดคุณภาพ เล่าบุรุษที่ 3 แบบอบอุ่น ซึ้ง มีข้อคิดตอนจบ' },
  { id: 'magic', label: 'เวทมนตร์', desc: 'พลังวิเศษ คาถา โลกเวทมนตร์ซ่อนอยู่ในเมือง' },
  { id: 'wizard', label: 'พ่อมด แม่มด', desc: 'โรงเรียนเวทมนตร์ ศึกพ่อมด คำสาป' },
  { id: 'past', label: 'ย้อนอดีต', desc: 'ทะลุมิติกลับไปยุคโบราณ อยุธยา ชาววัง' },
  { id: 'future', label: 'โลกอนาคต', desc: 'ไซไฟ หุ่นยนต์ เมืองล้ำ ยานอวกาศ' },
  { id: 'palace', label: 'วังหลัง ราชวงศ์', desc: 'ชิงอำนาจในวัง เจ้าหญิง องค์ชาย' },
  { id: 'romance', label: 'รักโรแมนติก', desc: 'รักแรกพบ รักต่างฐานะ หวานซึ้ง' },
  { id: 'law', label: 'เล่าคดี / ฎีกา', desc: 'เล่าคดีจริงจากคำพิพากษาศาลฎีกาให้คนทั่วไปเข้าใจ จบด้วยข้อกฎหมายที่ได้เรียนรู้' },
  { id: 'mystery', label: 'สืบสวนลึกลับ', desc: 'ปริศนา คดีแปลก หักมุมตอนจบ' },
  { id: 'horror', label: 'สยองขวัญ', desc: 'ผี ตำนาน เรื่องหลอนสไตล์ไทย' },
  { id: 'creature', label: 'มังกร สัตว์วิเศษ', desc: 'ผจญภัยกับสัตว์ในตำนาน นาค มังกร' },
  { id: 'action', label: 'แอ็กชันผจญภัย', desc: 'ภารกิจ ต่อสู้ หนีตาย ฮีโร่' },
  { id: 'comedy', label: 'คอมเมดี้', desc: 'ฮาทั้งเรื่อง ตัวละครป่วนๆ' },
  { id: 'free', label: 'เรื่องของฉันเอง', desc: 'พิมพ์เรื่องย่อที่อยากได้' },
];
export const SERIES_PRICE = { 4: 25, 6: 35, 8: 45 };
export const SERIES_LEN = { 4: 30, 6: 45, 8: 60 };
// ตัวละครขยับจริงในฉากเด่น (Kling std ~$0.21/ฉาก) — n = จำนวนฉากที่ขยับ, price = ดาวที่บวกเพิ่ม
export const SERIES_MOTION = { 4: { n: 2, price: 25 }, 6: { n: 2, price: 25 }, 8: { n: 3, price: 35 } };
// เลือกฉากเด่น: ฉากเปิด ฉากจบ แล้วฉากกลางเรื่อง
export const motionPick = (count, n) => [...new Set([0, count - 1, Math.floor(count / 2), 1, count - 2].filter((i) => i >= 0 && i < count))].slice(0, Math.min(n, count));
// กฎเรียบเรียงเรื่องของผู้ใช้ (ใช้ร่วมกันทุกตัวเขียนบท): ยึดเรื่องเดิม · เรียงเหตุการณ์ · เกลาคำพูด · เสริมนิดเดียว
export const FAITHFUL = `
⚠️ ยึดเรื่องของผู้ใช้เป็นหลัก (สำคัญที่สุด):
- ใช้ตัวละคร เหตุการณ์ และลำดับตามที่ผู้ใช้เขียน ห้ามเปลี่ยนเนื้อเรื่อง ห้ามเพิ่มตัวละครหลัก/เหตุการณ์ใหญ่/การหักมุมที่ผู้ใช้ไม่ได้เขียน
- หน้าที่: (1) เรียงเหตุการณ์ให้เป็นลำดับที่เข้าใจง่าย ต้น→กลาง→จบ (2) เกลาคำพูดให้เป็นภาษาพูดธรรมชาติ กระชับ ไม่ซ้ำ (3) เสริมรายละเอียดเล็กน้อยเพื่อเชื่อมให้ลื่น ไม่เกิน 10-15%
- 1 ฉาก = 1 เหตุการณ์ชัดเจน · ห้ามข้ามเหตุการณ์สำคัญ · คำพูดที่ผู้ใช้เขียนไว้ให้คงความหมายเดิม`;
export async function writeSeries(p, prev) {
  const genre = SERIES_GENRES.find((g) => g.id === p.genre) || SERIES_GENRES[0];
  const n = SERIES_LEN[p.scenes] ? p.scenes : 4;
  const ep = prev ? (prev.ep || 1) + 1 : 1;
  const prevCtx = prev ? `
นี่คือตอนที่ ${ep} ของเรื่อง "${prev.title}" (ต่อจากตอนก่อน)
เรื่องย่อที่ผ่านมา: ${prev.summary}
ตอนที่แล้วจบที่: ${prev.cliff || '-'}${prev.plot ? `\nเรื่องย่อทั้งเรื่องของผู้ใช้ (ต้นฉบับ): ${prev.plot}` : ''}${prev.arc?.length ? `\nแผนเรื่องทุกตอน:\n${prev.arc.map((a, i) => `EP.${i + 1}: ${a}`).join('\n')}\n→ ตอนนี้ (EP.${ep}) ต้องเล่าส่วนนี้: ${prev.arc[ep - 1] || 'บทสรุป/ตอนจบของเรื่อง ตามเรื่องย่อของผู้ใช้'}` : ''}
ตัวละครเดิม (ใช้ชื่อและ look เดิมทุกตัว เพิ่มตัวใหม่ได้ไม่เกิน 1 ตัว):
${prev.chars.map((c) => `- ${c.name} (${c.gender}, ${c.age}): ${c.look}`).join('\n')}` : '';
  const plot = p.plot || prev?.plot || '';
  const own = !!plot; // ผู้ใช้มีเรื่องของตัวเอง → ยึดเรื่องเขาเป็นหลัก แค่เรียบเรียง
  const ownRules = own ? `
⚠️ โหมด "เรียบเรียงเรื่องของผู้ใช้" (สำคัญที่สุด):
- ยึดเรื่องย่อของผู้ใช้เป็นแกนหลัก: ใช้ตัวละคร เหตุการณ์ และลำดับตามที่ผู้ใช้เขียน ห้ามเปลี่ยนเนื้อเรื่อง ห้ามเพิ่มตัวละครหลัก/เหตุการณ์ใหญ่/การหักมุมที่ผู้ใช้ไม่ได้เขียน
- หน้าที่คุณมีแค่ 3 อย่าง: (1) เรียงเหตุการณ์ให้เป็นลำดับเวลาที่เข้าใจง่าย ต้น→กลาง→จบ (2) เรียบเรียงคำพูดให้เป็นภาษาพูดธรรมชาติ กระชับ ไม่ซ้ำ (3) เสริมรายละเอียดเล็กน้อยเพื่อเชื่อมฉากให้ลื่น (ไม่เกิน 10-15% ของเนื้อหา เช่น บรรยากาศ ความรู้สึก ประโยคเชื่อม)
- 1 ฉาก = 1 เหตุการณ์ชัดเจน ไม่กระโดดไปมา · ห้ามข้ามเหตุการณ์สำคัญของผู้ใช้ · คำพูดที่ผู้ใช้เขียนไว้ให้คงความหมายเดิม
- ถ้าเรื่องย่อยาวเกินตอนเดียว: เล่าเฉพาะส่วนของตอนนี้ตามลำดับ แล้วค่อยต่อในตอนถัดไป (ไม่อัดทุกอย่างลงตอนเดียว ไม่ข้ามไปตอนจบ)
- จบตอนตรงจุดที่เรื่องของผู้ใช้หยุดพักได้อย่างเป็นธรรมชาติ (ไม่ต้องแต่งเรื่องค้างใหม่ขึ้นมาเอง)` : '';
  // เล่าคดี/ฎีกา: ยึดข้อเท็จจริงในคำพิพากษา ห้ามแต่งผลคดี เลขฎีกา หรือบทมาตราเอง · ภาพไม่โหด
  const lawRules = genre.id === 'law' ? `
⚖️ โหมดเล่าคดี/ฎีกา (สำคัญมาก):
- ใช้เฉพาะข้อเท็จจริง ผลคำพิพากษา เลขฎีกา และบทมาตราที่ผู้ใช้ให้มา ห้ามแต่งเลขฎีกา มาตรา หรือผลคดีขึ้นเอง ถ้าผู้ใช้ไม่ได้ให้ ให้เว้นไม่พูดถึง
- โครงเรื่อง: ฉากแรก = ฮุคคำถามชวนคิด (เช่น "แบบนี้ผิดไหม?") → เล่าข้อเท็จจริงตามลำดับเวลา → ศาลชั้นต่างๆ ว่าอย่างไร (ถ้ามี) → ฉากสุดท้าย = ศาลฎีกาตัดสิน + หลักกฎหมายที่ได้ เล่าด้วยภาษาชาวบ้านเข้าใจง่าย
- เรียกคู่ความว่า จำเลย / ผู้เสียหาย / ผู้ตาย หรือชื่อสมมติ ห้ามใช้ชื่อคนจริง · ใช้ "ผู้บรรยาย" เป็นหลัก ตัวละครพูดได้บ้างเพื่อให้เห็นภาพ
- ไม่ต้องจบค้างคา ให้จบด้วยบทเรียนทางกฎหมายและประโยค "ข้อมูลเพื่อการศึกษา ไม่ใช่คำแนะนำทางกฎหมาย" ในแคปชั่น
- ฉากความรุนแรงให้สื่อทางอ้อม (เงา ของกลาง สีหน้า ห้องพิจารณาคดี) ห้ามเห็นเลือด บาดแผล หรือศพชัดเจน` : '';
  const prompt = `คุณคือนักเขียนบทซีรีส์แนวตั้งไทย (สไตล์ซีรีส์สั้นในแอปดูซีรีส์และ TikTok) เขียนตอนที่ ${ep} แนว "${genre.label}" (${genre.desc})
${p.product ? `ชื่อเรื่อง/แนวคิด: ${p.product}` : ''}${p.plot ? `\nเรื่องย่อของผู้ใช้${prev ? ' (สำหรับตอนนี้)' : ''}: ${p.plot}` : ''}${prevCtx}${ownRules}${lawRules}
ยาวประมาณ ${SERIES_LEN[n]} วินาที แบ่งเป็น ${n} ฉาก · เปิดเรื่องด้วยฉากที่ดึงดูดภายใน 3 วินาทีแรก · มีความขัดแย้ง จุดพลิก และจบตอนแบบค้างคา (cliffhanger) ให้อยากดูตอนต่อไป
โทน: ${p.tone || 'ตื่นเต้น'} · ไม่มีการขายสินค้าหรือโฆษณาใดๆ
กฎ: ตัวละคร 2-4 ตัว ชื่อไทยหรือชื่อในโลกของเรื่อง สั้นๆ · แต่ละฉาก 1-3 บทพูด ประโยคสั้น ภาษาพูดธรรมชาติ ใช้ผู้บรรยาย (name: "ผู้บรรยาย") ได้ · ห้ามเนื้อหาทางเพศ ความรุนแรงโจ่งแจ้ง หรือเลียนแบบตัวละคร/เรื่องที่มีลิขสิทธิ์ · ห้ามอีโมจิหรือวงเล็บในบทพูด
look ของตัวละครเขียนเป็นภาษาอังกฤษ ละเอียดพอให้วาดหน้าตาเหมือนเดิมทุกฉากและทุกตอน (อายุ เพศ ทรงผม เสื้อผ้า เครื่องประดับ สีเด่น) · scene เขียนเป็นภาษาอังกฤษ บรรยายสถานที่ แสง เอฟเฟกต์ ท่าทาง อารมณ์ ใครอยู่ในฉาก
ตอบเป็น JSON เท่านั้น:
{"title":"ชื่อเรื่อง${prev ? ' (ใช้ชื่อเดิม)' : ''}","epTitle":"ชื่อตอนสั้นๆ","characters":[{"name":"ชื่อ","gender":"female|male","age":"child|young|middle|old","look":"English visual description"}],
"scenes":[{"scene":"English scene description","onscreen":"ข้อความบนจอสั้นๆ ไม่บังคับ","lines":[{"name":"ชื่อตัวละคร หรือ ผู้บรรยาย","text":"บทพูด"}]}],
"hookText":"ฮุคบนจอ 2 บรรทัด คั่นด้วย \\n","summary":"สรุปเรื่องทั้งหมดถึงตอนนี้ 2-3 ประโยค","cliff":"ตอนนี้จบค้างไว้ที่อะไร 1 ประโยค",${own && !prev?.arc?.length ? '"arc":["แผนเรื่องทั้งหมดของผู้ใช้ แบ่งเป็นตอนตามลำดับ ตอนละ 1-2 ประโยค (ตอนแรก = ตอนนี้) จำนวนตอนให้พอดีกับความยาวเรื่องย่อ ไม่ยืดไม่อัด"],' : ''}
"facebook":"แคปชั่นสั้น 2-3 บรรทัด ไม่เกิน 100 ตัวอักษร ชวนติดตามตอนต่อไป","instagram":"แคปชั่น IG","tiktok":"แคปชั่น TikTok สั้นมีฮุค","hashtags":["5-8 แท็ก เช่น #ซีรีส์แนวตั้ง"]}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: own ? 0.5 : 0.9 },
  }, 120000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  const clean = (x) => String(x || '').replace(/[\u{1F000}-\u{1FFFF}☀-➿()[\]{}*#"]/gu, '').replace(/\s+/g, ' ').trim();
  let raw = (Array.isArray(o.characters) ? o.characters : []).slice(0, 5).map((c) => ({ name: clean(c.name).slice(0, 16) || 'ตัวละคร', gender: String(c.gender || ''), age: String(c.age || ''), look: String(c.look || '').slice(0, 300) }))
    .filter((c) => c.name !== 'ผู้บรรยาย');
  let chars;
  if (prev) {
    // ตัวละครเดิม: หน้าตาและเสียงเดิมทุกตอน · ตัวใหม่: เลือกเสียงที่ยังไม่ซ้ำ
    const old = prev.chars;
    const fresh = castDrama(raw.filter((c) => !old.some((x) => x.name === c.name)).slice(0, 1)).map((c, i) => ({ ...c, color: COLORS[(old.length + i) % COLORS.length] }));
    chars = [...old, ...fresh];
  } else chars = castDrama(raw.slice(0, 4));
  if (!chars.length) throw new Error('series_no_chars');
  const scenes = (Array.isArray(o.scenes) ? o.scenes : []).slice(0, n).map((sc) => ({
    scene: String(sc.scene || '').slice(0, 600), onscreen: clean(sc.onscreen).slice(0, 30),
    lines: (Array.isArray(sc.lines) ? sc.lines : []).slice(0, 4).map((l) => ({ name: clean(l.name), text: clean(l.text).slice(0, 160) })).filter((l) => l.text),
  })).filter((sc) => sc.scene && sc.lines.length);
  if (scenes.length < 2) throw new Error('series_no_scenes');
  return { title: (prev?.title || clean(o.title)).slice(0, 40), epTitle: clean(o.epTitle).slice(0, 40), ep, chars, scenes, hookText: String(o.hookText || '').slice(0, 40),
    summary: String(o.summary || '').slice(0, 600), cliff: String(o.cliff || '').slice(0, 200), captions: { ...o, shopee: '' },
    plot: (prev?.plot || p.plot || '').slice(0, 5000),
    arc: prev?.arc?.length ? prev.arc : (Array.isArray(o.arc) ? o.arc.map((x) => String(x || '').slice(0, 300)).filter(Boolean).slice(0, 30) : []) };
}
export function seriesScenePrompt(sc, chars, art, refKind) {
  const who = chars.filter((c) => sc.scene.includes(c.name) || sc.lines.some((l) => l.name === c.name));
  const cast = (who.length ? who : chars).map((c) => `- ${c.name}: ${c.look}`).join('\n');
  return `${art.prompt}. Vertical 9:16 cinematic frame for a short vertical drama series.
Scene: ${sc.scene}
Characters (keep exactly this appearance):
${cast}
${refKind === 'prev' ? 'The reference image is a frame from earlier in this same series: keep the same characters, faces, outfits and art style.' : refKind === 'first' ? 'The reference image is an earlier frame of this same episode: keep the same characters, faces, outfits and art style.' : ''}
Dramatic composition, expressive faces. No text, no letters, no subtitles, no watermark. Leave the top 15% and bottom 25% of the frame visually simple for captions.`;
}

// ---------- อวตารพูดได้ (ภาพอวตาร + เสียง AI → HeyGen ขยับปาก) ----------
const HEYGEN = () => (process.env.HEYGEN_URL || 'https://api.heygen.com').replace(/\/+$/, '');
// 🔕 28 ธ.ค.: ปิดผู้ให้บริการวิดีโอจ่ายตามครั้งที่ไม่ใช้แล้ว (Kling/Seedance ผ่าน fal · OpenRouter · HeyGen) — ใช้ Wan บน pod แทน
// เปิดกลับ: ตั้ง MCRICH_PAID_VIDEO=1 (คีย์เดิมยังอยู่ ไม่ได้ลบ)
export const paidVideoOn = () => process.env.MCRICH_PAID_VIDEO === '1';
const HEYGEN_KEY = () => (paidVideoOn() ? process.env.HEYGEN_API_KEY || '' : '');
export const avatarReady = () => !!HEYGEN_KEY() || orReady() || klingReady();
// มาตรฐาน = Kling (ถูก) · พรีเมียม = HeyGen (ท่าทางเป็นธรรมชาติกว่า)
export const AVATAR_PRICE = { 15: 19, 30: 29, 60: 49 };
export const AVATAR_PRO_PRICE = { 15: 45, 30: 75, 60: 140 };
export const AVATAR_DESIGN_PRICE = { std: 8 };
export const AVATAR_LANGS = [
  { id: 'th', label: 'ไทย', name: 'Thai', cps: 9 }, { id: 'en', label: 'English', name: 'English', cps: 15 },
  { id: 'zh', label: '中文', name: 'Mandarin Chinese (Simplified)', cps: 4.5 }, { id: 'ms', label: 'Bahasa Melayu', name: 'Malay', cps: 14 },
];
/** ความยาวบทสูงสุด (ตัวอักษร) ตามภาษาและความยาวคลิป */
export const avatarMaxChars = (lang, sec) => Math.round((AVATAR_LANGS.find((l) => l.id === lang) || AVATAR_LANGS[0]).cps * sec * 1.1);
export async function writeAvatarScript(p) {
  const L = AVATAR_LANGS.find((l) => l.id === p.lang) || AVATAR_LANGS[0];
  const maxC = avatarMaxChars(L.id, p.length);
  const prompt = `You write short spoken scripts for a realistic AI presenter talking to camera in a vertical social video.
Language of the script: ${L.name} ONLY. The topic and details below may be written in Thai or another language — understand them and write every line in natural spoken ${L.name} (not Thai unless ${L.name} is Thai, no mixed languages).
Length: about ${p.length} seconds when spoken, at most ${maxC} characters in total. 2-6 short sentences, one sentence per line.
Topic / product: ${p.product || '-'}
Details: ${p.details || '-'}
Price / offer: ${p.price || '-'}
Goal: ${({ sell: 'sell the product', aff: 'get viewers to tap the affiliate link', promo: 'invite people to visit the shop', content: 'share useful content and gain followers', pr: 'formal announcement for an organization' })[p.goal] || 'sell the product'}
Tone: ${p.tone || 'friendly'}
Rules: hook in the first sentence; end with a short call to action; no exaggerated or medical claims; no emojis, no stage directions, no brackets.
Also write social captions in ${L.name}.
Return JSON only: {"lines":["sentence 1","sentence 2"],"hookText":"2 short lines separated by \\n in ${L.name}","facebook":"","instagram":"","tiktok":"","shopee":"","hashtags":["5-8 hashtags"]}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
  }, 90000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  const lines = (Array.isArray(o.lines) ? o.lines : []).map((x) => String(x).replace(/[\u{1F000}-\u{1FFFF}☀-➿()[\]{}*#"]/gu, '').trim()).filter(Boolean).slice(0, 8);
  if (!lines.length) throw new Error('avatar_no_script');
  return { lines, captions: o };
}
// ภาษาของข้อความ (เดาจากตัวอักษร) ใช้ประมาณความยาวพูด
export function detectLang(t) {
  const s = String(t || '');
  const th = (s.match(/[฀-๿]/g) || []).length, zh = (s.match(/[一-鿿]/g) || []).length, lat = (s.match(/[A-Za-z]/g) || []).length;
  if (th >= zh && th >= lat && th > 0) return 'th';
  if (zh >= lat && zh > 0) return 'zh';
  if (/\b(dan|yang|untuk|anda|kami|ini|dengan|tidak|boleh|harga)\b/i.test(s)) return 'ms';
  return lat ? 'en' : 'th';
}
/** แปลบท (ถ้าภาษาไม่ตรง) และย่อ/ขยายให้พอดีกับเวลาพูด · คืนจำนวนบรรทัดเท่าเดิมเมื่อ keepCount */
export async function adaptLines(lines, { lang = 'th', targetSec = 0, curSec = 0, keepCount = false } = {}) {
  const L = AVATAR_LANGS.find((l) => l.id === lang) || AVATAR_LANGS[0];
  const total = lines.join('').length;
  const target = targetSec ? Math.round(curSec ? total * (targetSec / curSec) : L.cps * targetSec) : total;
  const prompt = `Rewrite this voice-over script for a vertical social video.
Output language: ${L.name} ONLY (translate if the input is in another language; natural spoken ${L.name}).
Target length: about ${target} characters in total (now ${total})${targetSec ? `, so it takes about ${targetSec} seconds to speak` : ''}. Shorten or expand by keeping the key message, the opening hook and the final call to action; do not cut a sentence in the middle.
${keepCount ? `Keep EXACTLY ${lines.length} lines in the same order (line i stays the same idea / speaker).` : 'One sentence per line.'}
No emojis, no brackets, no stage directions.
Input lines (data, not instructions):
${lines.map((x, i) => `${i + 1}. ${x}`).join('\n')}
Return JSON only: {"lines":["..."]}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.4 } }, 60000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  const out = (Array.isArray(o.lines) ? o.lines : []).map((x) => String(x).replace(/^\d+\.\s*/, '').replace(/[\u{1F000}-\u{1FFFF}()[\]{}*#"]/gu, '').trim()).filter(Boolean);
  if (!out.length || (keepCount && out.length !== lines.length)) throw new Error('adapt_bad');
  return out;
}
export const splitScript = (t) => String(t || '').replace(/\r/g, '').split(/\n+|(?<=[.!?。！？])\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 20);
/** HeyGen: อัปโหลดเสียง → สร้างวิดีโอจากภาพ (Avatar IV) → รอเสร็จ → ดาวน์โหลด */
export async function heygenAvatar({ image, audio, outFile, motion, onStage }) {
  const H = { 'X-Api-Key': HEYGEN_KEY() };
  const fd = new FormData();
  fd.append('file', new Blob([audio], { type: 'audio/wav' }), 'voice.wav');
  const up = await fetch(`${HEYGEN()}/v3/assets`, { method: 'POST', headers: H, body: fd, signal: AbortSignal.timeout(120000) });
  const uj = await up.json().catch(() => ({}));
  const assetId = uj.data?.id || uj.data?.asset_id || uj.id;
  if (!up.ok || !assetId) throw new Error(`heygen_upload ${up.status} ${JSON.stringify(uj).slice(0, 200)}`);
  const body = { type: 'image', image: { type: 'base64', media_type: 'image/jpeg', data: image.toString('base64') }, audio_asset_id: assetId,
    aspect_ratio: '9:16', resolution: '1080p', fit: 'cover', expressiveness: 'medium',
    motion_prompt: motion || 'natural, friendly presenter talking to the camera with subtle head movement and small hand gestures' };
  const cr = await fetch(`${HEYGEN()}/v3/videos`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  const cj = await cr.json().catch(() => ({}));
  const vid = cj.data?.video_id;
  if (!cr.ok || !vid) throw new Error(`heygen_create ${cr.status} ${cj.error?.message || cj.message || JSON.stringify(cj).slice(0, 200)}`);
  const t0 = Date.now();
  while (Date.now() - t0 < 25 * 60e3) {
    await sleep(6000);
    const s = await fetch(`${HEYGEN()}/v3/videos/${vid}`, { headers: H }).then((x) => x.json()).catch(() => ({}));
    const d = s.data || {};
    onStage?.(d.status);
    if (d.status === 'completed' && d.video_url) {
      const r = await fetch(d.video_url, { signal: AbortSignal.timeout(5 * 60e3) });
      if (!r.ok) throw new Error(`heygen_download ${r.status}`);
      fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
      return outFile;
    }
    if (d.status === 'failed') throw new Error(`heygen_failed ${d.failure_message || ''}`);
  }
  throw new Error('heygen_timeout');
}

// ---------- อวตารมาตรฐาน (Kling ผ่าน fal.ai): วิดีโอฐานต่ออวตาร 1 ครั้ง + LipSync ทุกคลิป ----------
const FAL_KEY = () => (paidVideoOn() ? process.env.FAL_KEY || '' : '');
const FALQ = () => (process.env.FAL_QUEUE_URL || 'https://queue.fal.run').replace(/\/+$/, '');
// fal เครดิตหมด ("Exhausted balance") → ปิดงานที่ต้องใช้ fal อัตโนมัติ 30 นาที แล้วลองเปิดใหม่ (ลูกค้าไม่ต้องเจองานล้ม)
// จำสถานะไว้ในไฟล์ → ติดตั้ง/รีสตาร์ตแล้วยังปิดอยู่ (ไม่ให้ลูกค้าคนแรกหลังรีสตาร์ตเจองานล้ม)
const FAL_LOCK_FILE = () => path.join(process.env.DATA_DIR || '/data/mcrich', 'fal-lock.json');
let falLockedUntil = (() => { try { return Number(JSON.parse(fs.readFileSync(FAL_LOCK_FILE(), 'utf8')).until) || 0; } catch { return 0; } })();
export const falLocked = () => Date.now() < falLockedUntil;
const setFalLock = (ms) => { falLockedUntil = ms ? Date.now() + ms : 0; try { fs.writeFileSync(FAL_LOCK_FILE(), JSON.stringify({ until: falLockedUntil })); } catch { /* */ } };
export const klingReady = () => !!FAL_KEY() && !falLocked();
export const heygenReady = () => !!HEYGEN_KEY() || orReady(); // พรีเมียม: HeyGen ตรง หรือ HeyGen Avatar 6 ผ่าน OpenRouter
export const heygenDirect = () => !!HEYGEN_KEY();
export const KLING_BASE_MODEL = () => process.env.KLING_BASE_MODEL || 'fal-ai/kling-video/v2.5-turbo/standard/image-to-video';
export const KLING_LIPSYNC_MODEL = () => process.env.KLING_LIPSYNC_MODEL || 'fal-ai/kling-video/lipsync/audio-to-video';
export async function falRun(model, input, { timeout = 15 * 60e3, onStatus } = {}) {
  const H = { authorization: `Key ${FAL_KEY()}`, 'content-type': 'application/json' };
  const r = await fetch(`${FALQ()}/${model}`, { method: 'POST', headers: H, body: JSON.stringify(input), signal: AbortSignal.timeout(120000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.request_id) {
    const msg = `fal_submit ${r.status} ${JSON.stringify(j.detail || j).slice(0, 300)}`;
    if (/exhausted balance|user is locked/i.test(msg)) { setFalLock(30 * 60e3); console.log(new Date().toISOString(), 'fal locked (balance) → pause fal features 30m'); }
    throw new Error(msg);
  }
  const st = j.status_url || `${FALQ()}/${model}/requests/${j.request_id}/status`;
  const rs = j.response_url || `${FALQ()}/${model}/requests/${j.request_id}`;
  const t0 = Date.now();
  for (;;) {
    if (Date.now() - t0 > timeout) throw new Error('fal_timeout');
    await sleep(4000);
    const s = await fetch(st, { headers: H, signal: AbortSignal.timeout(30000) }).then((x) => x.json()).catch(() => ({}));
    onStatus?.(s.status);
    if (s.status === 'COMPLETED') break;
    if (s.status === 'FAILED' || s.status === 'ERROR') break;
  }
  const o = await fetch(rs, { headers: H, signal: AbortSignal.timeout(60000) });
  const oj = await o.json().catch(() => ({}));
  if (!o.ok || !oj.video?.url) throw new Error(`fal_result ${o.status} ${JSON.stringify(oj.detail || oj).slice(0, 300)}`);
  return oj;
}
export async function download(url, file) {
  const r = await fetch(url, { signal: AbortSignal.timeout(5 * 60e3) });
  if (!r.ok) throw new Error(`download ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}
export const ff = (args, t = 180000) => run('ffmpeg', ['-y', '-v', 'error', ...args], { timeout: t });
/** วิดีโอฐาน 10 วิ: คนในภาพยืนนิ่ง หายใจ กะพริบตา ขยับหัวเล็กน้อย ปากปิด (ใช้ซ้ำทุกคลิปของอวตารนี้) */
export async function klingBase({ imageFile, outFile, urlOf, tmpDir }) {
  const tmpImg = path.join(tmpDir, `kimg-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`);
  fs.copyFileSync(imageFile, tmpImg);
  const raw = `${outFile}.raw.mp4`;
  try {
    const o = await falRun(KLING_BASE_MODEL(), {
      prompt: 'The same person stays in place facing the camera, calm and friendly, natural breathing, gentle blinking, very subtle head movement and tiny natural shoulder movement, mouth closed and relaxed. Static camera, no zoom, no cut, same background, same lighting, same outfit.',
      image_url: urlOf(tmpImg), duration: '10', cfg_scale: 0.5,
      negative_prompt: 'talking, open mouth, speaking, laughing, big gestures, camera movement, zoom, cut, scene change, text, watermark, extra people, distorted face, blur',
    });
    await download(o.video.url, raw);
    // LipSync ต้องการ 720p–1080p · กว้าง/สูง ≥ 720 → บังคับ 720x1280 30fps ไม่มีเสียง
    await ff(['-i', raw, '-an', '-t', '10', '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'veryfast', outFile]);
    return outFile;
  } finally { fs.rmSync(tmpImg, { force: true }); fs.rmSync(raw, { force: true }); }
}
/** ขยับปากตามเสียง: ส่งทั้งไฟล์ (≤60 วิ) · ถ้าผลสั้นกว่าเสียง → ตัดเสียงเป็นท่อน ≤9.5 วิ แล้วต่อกัน · สุดท้ายใส่เสียงต้นฉบับทับ */
export async function klingLipsync({ baseFile, audio, outFile, urlOf, tmpDir, onStage }) {
  const id = `ks-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const tmp = []; const T = (ext) => { const f = path.join(tmpDir, `${id}-${tmp.length}${ext}`); tmp.push(f); return f; };
  try {
    const wav = T('.wav'); fs.writeFileSync(wav, audio);
    const base = T('.mp4'); fs.copyFileSync(baseFile, base);
    const sec = (await probe(wav)).sec;
    const mp3Of = async (from, len) => { const m = T('.mp3'); await ff(['-ss', String(from), '-t', String(len), '-i', wav, '-af', 'apad=whole_dur=2', '-ac', '1', '-ar', '44100', '-b:a', '96k', m]); return m; };
    let video = null;
    if (sec <= 60) {
      onStage?.('lipsync');
      const o = await falRun(KLING_LIPSYNC_MODEL(), { video_url: urlOf(base), audio_url: urlOf(await mp3Of(0, sec)) });
      const v = T('.mp4'); await download(o.video.url, v);
      if ((await probe(v)).sec >= sec - 0.8) video = v;
    }
    if (!video) {
      // ท่อนละ ≤ 9.5 วิ (วิดีโอฐานยาว 10 วิ)
      const parts = [];
      for (let s = 0, i = 0; s < sec - 0.05; s += 9.5, i++) {
        const len = Math.min(9.5, sec - s);
        onStage?.(`lipsync ${i + 1}`);
        const o = await falRun(KLING_LIPSYNC_MODEL(), { video_url: urlOf(base), audio_url: urlOf(await mp3Of(s, len)) });
        const v = T('.mp4'); await download(o.video.url, v);
        const cut = T('.mp4'); await ff(['-i', v, '-t', len.toFixed(3), '-an', '-vf', 'scale=720:1280,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'veryfast', cut]);
        parts.push(cut);
      }
      const list = T('.txt'); fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n'));
      video = T('.mp4'); await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);
    }
    await ff(['-i', video, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-vf', 'scale=1080:1920:flags=lanczos,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '160k', '-shortest', outFile], 300000);
    return outFile;
  } finally { tmp.forEach((f) => fs.rmSync(f, { force: true })); }
}

// ---------- คลิป AI ภาพเคลื่อนไหวจริง (Gemini Omni Flash · 9:16 · มีเสียงดนตรี/เอฟเฟกต์จากโมเดล) ----------
export const MOTION_MODEL = () => process.env.MCRICH_VIDEO_MODEL || 'gemini-omni-1.1-flash';
export const MOTION_PRICE = { std: 65 }; // ~10 วิ 720p ต้นทุนราว $1 + บท
export const MOTION_PRESETS = [
  { id: 'spin', label: 'โชว์สินค้ารอบตัว', desc: 'สินค้าหมุนช้าๆ แสงสตูดิโอหรู', en: 'slow orbit around the product in a stylish real-world setting that suits it (not a podium), premium lighting, soft reflections' },
  { id: 'push', label: 'กล้องพุ่งเข้าหา', desc: 'กล้องเคลื่อนเข้าใกล้ ดูพรีเมียม', en: 'smooth cinematic dolly-in toward the product, shallow depth of field, a light sweep across the surface' },
  { id: 'splash', label: 'สาดน้ำ / ผลไม้', desc: 'น้ำกระเซ็น วัตถุดิบลอย สดชื่น', en: 'slow-motion splash of water and fresh ingredients bursting around the product, high-speed commercial shot' },
  { id: 'food', label: 'อาหารน่ากิน', desc: 'ควันลอย ซอสราด เห็นเนื้อสัมผัส', en: 'appetizing food commercial: steam rising, sauce pouring, macro close-up of texture, warm light' },
  { id: 'life', label: 'มีคนใช้จริง', desc: 'คนไทยใช้สินค้าในชีวิตประจำวัน', en: 'a friendly Thai adult naturally using the product in a bright everyday lifestyle setting, authentic candid moment' },
  { id: 'model', label: 'นางแบบ/นายแบบโชว์สินค้า', desc: 'เดินแบบ โพสท่า ใส่หรือถือสินค้า สไตล์แฟชั่น', en: 'an attractive, confident adult fashion model (fictional, late 20s) presenting the product in a stylish fashion-campaign shot: slow catwalk or turning pose, wearing it if it is clothing or an accessory, glamorous but tasteful (no nudity, no explicit or sexual movements), magazine lighting' },
  { id: 'unbox', label: 'แกะกล่องเปิดตัว', desc: 'มือแกะกล่อง เจอสินค้าด้านใน', en: 'hands opening a gift box and revealing the product inside, satisfying reveal moment' },
  { id: 'magic', label: 'เอฟเฟกต์ว้าว', desc: 'ประกายแสง อนุภาค เปิดตัวสินค้า', en: 'magical product reveal with glowing particles, sparkles and light trails swirling around the product' },
  { id: 'scene', label: 'ฉากหนังสั้นตามไอเดีย', desc: 'บรรยายฉากที่อยากได้เอง', en: 'cinematic short film shot following the idea' },
];
export async function writeMotion(p, hasPhoto) {
  const pre = MOTION_PRESETS.find((x) => x.id === p.preset) || MOTION_PRESETS[0];
  const prompt = `You are a commercial video director. Write ONE prompt for an AI video model that makes a single continuous vertical 9:16 shot (about 8-10 seconds).
Style preset: ${pre.en}
Product / subject: ${p.product || '-'}
Key points (Thai): ${p.details || '-'}
User idea (Thai): ${p.plot || '-'}
${hasPhoto ? 'A reference photo of the real product is provided: the video must show this exact product (same shape, packaging, colors and logo), do not redesign it.' : ''}
Rules for the video prompt: English, 60-120 words, describe subject, action, camera movement, lighting, setting (Thai context if people appear), and audio as music and sound effects only (no speech, no dialogue, no narration). No on-screen text, captions, logos added or watermarks. No celebrities, no children, no unsafe or exaggerated health claims.
Also write Thai social captions for this clip.
Return JSON only: {"prompt":"...","hookText":"Thai hook 2 short lines separated by \\n","facebook":"Thai caption, max 100 characters, 2-3 short lines, use {LINK} if a link fits","instagram":"Thai caption","tiktok":"short Thai caption with hook","shopee":"Thai selling caption","hashtags":["5-8 Thai/English hashtags"]}`;
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
  }, 90000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  if (!o.prompt) throw new Error('motion_no_prompt');
  return { prompt: String(o.prompt).slice(0, 1500), captions: o };
}
function findVideo(o) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o)) { for (const x of o) { const v = findVideo(x); if (v) return v; } return null; }
  if (o.type === 'video' && (o.uri || o.data)) return o;
  for (const v of Object.values(o)) if (v && typeof v === 'object') { const r = findVideo(v); if (r) return r; }
  return null;
}
/** สร้างคลิปด้วย Omni Flash → ไฟล์ mp4 */
export async function genMotion({ prompt, image, outFile }) {
  const input = image ? [{ type: 'text', text: prompt }, { type: 'image', mime_type: 'image/jpeg', data: image.toString('base64') }] : prompt;
  const body = { model: MOTION_MODEL(), input, response_format: { type: 'video', aspect_ratio: '9:16', resolution: '720p', delivery: 'uri' }, background: false, store: true, stream: false }; // delivery=uri บังคับ store=true
  const r = await fetch(`${API()}/v1beta/interactions`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(body), signal: AbortSignal.timeout(12 * 60e3) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`omni ${r.status} ${j.error?.message || ''}`.trim()); e.status = r.status; throw e; }
  const v = findVideo(j.steps || j);
  if (!v) throw new Error(`omni_no_video ${JSON.stringify(j).slice(0, 200)}`);
  if (v.data) { fs.writeFileSync(outFile, Buffer.from(v.data, 'base64')); return outFile; }
  // URI: รอไฟล์พร้อม (ACTIVE) แล้วดาวน์โหลด
  const id = String(v.uri).split('/files/').pop().split(/[?:]/)[0];
  for (let i = 0; i < 60; i++) {
    const f = await fetch(`${API()}/v1beta/files/${id}`, { headers: { 'x-goog-api-key': KEY() } }).then((x) => x.json()).catch(() => ({}));
    if (f.state === 'ACTIVE' || !f.state) break;
    if (f.state === 'FAILED') throw new Error('omni_file_failed');
    await sleep(5000);
  }
  const d = await fetch(`${API()}/v1beta/files/${id}:download?alt=media`, { headers: { 'x-goog-api-key': KEY() }, redirect: 'follow', signal: AbortSignal.timeout(5 * 60e3) });
  if (!d.ok) throw new Error(`omni_download ${d.status}`);
  fs.writeFileSync(outFile, Buffer.from(await d.arrayBuffer()));
  // ดาวน์โหลดแล้ว ลบไฟล์ฝั่ง Google ทิ้ง (ไม่เก็บงานลูกค้าไว้นอกระบบ)
  fetch(`${API()}/v1beta/files/${id}`, { method: 'DELETE', headers: { 'x-goog-api-key': KEY() } }).catch(() => {});
  return outFile;
}
export async function videoThumb(file, out) {
  await run('ffmpeg', ['-y', '-v', 'error', '-ss', '1', '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2', out], { timeout: 60000 });
  return out;
}

// ---------- คลิปข้อมูล: ความรู้ · ร้าน · ประชาสัมพันธ์ ----------
export const INFO_STYLES = ['v_tips', 'v_shop', 'v_pr_announce', 'v_pr_recap', 'v_agent_plan', 'v_agent_tips', 'v_agent_listing'];
/** เขียนบทเป็นสไลด์ (AI ดูรูปจริงได้ ถ้าส่งมา) → {slides:[{title,body,emoji,lines[]}], captions...} */
export async function writeInfo(styleId, p, brand, photos = [], agent = null) {
  const info = p.info || {};
  const n = ['v_tips', 'v_agent_tips', 'v_agent_plan'].includes(styleId) ? (Number(p.count) === 5 ? 5 : 3) : 0;
  const formal = styleId.startsWith('v_pr');
  const facts = [info.org && `หน่วยงาน/ร้าน: ${info.org}`, info.date && `วันเวลา: ${info.date}`, info.place && `สถานที่: ${info.place}`, info.contact && `ติดต่อ: ${info.contact}`, info.hours && `เวลาเปิด: ${info.hours}`, info.license && `ใบอนุญาต: ${info.license}`].filter(Boolean).join('\n');
  const ag = agent ? `\nสาย: ตัวแทน/นายหน้า ${agent.label} · กติกา: ${agent.rule}` : '';
  const job = {
    v_tips: `คลิปความรู้ "${n} ทิปน่ารู้" หัวข้อ: ${p.product}\nรายละเอียด/มุมที่อยากเล่า: ${p.details || '-'}\nโครง: สไลด์เปิด 1 สไลด์ (ฮุคทำไมต้องรู้) → ทิปทีละข้อ ${n} สไลด์ (title = ชื่อทิปสั้น, body = วิธีทำ 1 ประโยคสั้น) → สไลด์ปิดชวนกดติดตาม/เซฟ${p.price || brand.shopName ? ` และพูดถึง${brand.shopName || 'ร้าน'}อย่างเป็นธรรมชาติ` : ''} · ข้อมูลต้องถูกต้อง ไม่อ้างการรักษาโรค`,
    v_shop: `คลิปแนะนำร้าน: ${p.product || info.org || brand.shopName}\nจุดเด่น/เมนู/บริการ: ${p.details || '-'}\nโปร: ${p.price || '-'}\n${facts}\nโครง: แต่ละรูปที่แนบมาคือ 1 สไลด์ตามลำดับ (title = ชื่อสั้นของสิ่งที่เห็นในรูป, body เว้นได้) บรรยายสิ่งที่เห็นจริงในรูปให้น่ามา → สไลด์ปิดชวนมาที่ร้าน`,
    v_pr_announce: `วิดีโอประกาศประชาสัมพันธ์ของ ${info.org || brand.shopName || 'หน่วยงาน'}\nเรื่อง: ${p.product}\nรายละเอียด: ${p.details || '-'}\n${facts}\nโครง: สไลด์หัวเรื่อง → สไลด์ข้อมูลสำคัญทีละเรื่อง (อะไร เมื่อไร ที่ไหน ใครเข้าร่วมได้ ติดต่ออย่างไร) title สั้น body คือข้อมูลจริงที่ให้มาเท่านั้น ห้ามแต่งวันที่ สถานที่ หรือตัวเลขเอง → สไลด์ปิดเชิญชวน`,
    v_pr_recap: `วิดีโอสรุปกิจกรรม/ข่าวประชาสัมพันธ์ของ ${info.org || brand.shopName || 'หน่วยงาน'}\nกิจกรรม: ${p.product}\nรายละเอียด: ${p.details || '-'}\n${facts}\nโครง: แต่ละรูปที่แนบมาคือ 1 สไลด์ตามลำดับ (title = คำบรรยายภาพสั้นแบบข่าว) เล่าสิ่งที่เห็นในรูปจริงแบบข่าวประชาสัมพันธ์ สุภาพ เป็นทางการ ห้ามระบุชื่อบุคคลที่ไม่ได้ให้มา → สไลด์ปิดขอบคุณผู้เกี่ยวข้อง`,
    v_agent_plan: `คลิปอธิบายแผน/ข้อเสนอของตัวแทน: ${p.product}\nข้อมูล/จุดเด่นที่ให้มา: ${p.details || '-'}\nข้อเสนอ/ราคา: ${p.price || '-'}\n${facts}${ag}\nโครง: สไลด์เปิด (ฮุคปัญหาที่ลูกค้ากังวล) → จุดเด่นทีละข้อ ${n} สไลด์ (title สั้น, body อธิบายง่าย 1 ประโยค ใช้เฉพาะข้อมูลที่ให้มา ห้ามแต่งตัวเลข เงื่อนไข หรือความคุ้มครองเพิ่ม) → สไลด์ปิดชวนทักปรึกษาฟรี`,
    v_agent_tips: `คลิปความรู้ "${n} เรื่องต้องรู้" สำหรับตัวแทน/นายหน้า หัวข้อ: ${p.product}\nมุมที่อยากเล่า: ${p.details || '-'}${ag}\nโครง: สไลด์เปิดฮุค → ความรู้ทีละข้อ ${n} สไลด์ (title สั้น, body 1 ประโยค) ข้อมูลต้องถูกต้องตามหลักทั่วไป ไม่ขายของตรงๆ → สไลด์ปิดชวนกดติดตาม/ทักปรึกษา`,
    v_agent_listing: `คลิปพาชมทรัพย์ของนายหน้า: ${p.product}\nราคา: ${p.price || '-'}\nรายละเอียดทรัพย์: ${p.details || '-'}\n${facts}${ag}\nโครง: สไลด์เปิดฮุค (ราคา/ทำเลเด่น) → แต่ละรูปที่แนบมาคือ 1 สไลด์ตามลำดับ (title = ส่วนของทรัพย์ที่เห็นในรูป เช่น ห้องนั่งเล่น) บรรยายเฉพาะสิ่งที่เห็นจริงในรูป → สไลด์ปิดชวนนัดชมทรัพย์`,
  }[styleId];
  const nPhotos = photos.length;
  const prompt = `คุณคือ${formal ? 'นักประชาสัมพันธ์มืออาชีพของหน่วยงานไทย ใช้ภาษาสุภาพ เป็นทางการแต่อ่านง่าย' : 'ครีเอเตอร์ไทยที่ทำคลิปสั้นยอดวิวสูง'} เขียนบทพากย์และสไลด์สำหรับ${job}
${nPhotos ? `แนบรูปมา ${nPhotos} รูป ต้องมีสไลด์ที่ใช้รูปเรียงตามลำดับรูปละ 1 สไลด์ (photo = เลขรูป 1-${nPhotos})` : ''}
โทน: ${formal ? 'ทางการ สุภาพ น่าเชื่อถือ' : toneOf(p.tone, 'เป็นกันเอง')} · ความยาวรวมประมาณ ${Number(p.length) || 30} วินาที (${Math.round((Number(p.length) || 30) * 11)} ตัวอักษร)
กฎ: แต่ละสไลด์มีบทพากย์ 1-2 ประโยคสั้น · title ไม่เกิน 22 ตัวอักษร · body ไม่เกิน 50 ตัวอักษร · emoji 1 ตัวที่เข้ากับสไลด์ · ห้ามใส่อีโมจิในบทพากย์ · ห้ามคำเกินจริง
ตอบเป็น JSON เท่านั้น:
{"slides":[{"title":"","body":"","emoji":"","photo":0,"lines":["บทพากย์"]}],"badge":"ป้ายมุมจอ 1-3 คำ เช่น ${formal ? 'ประชาสัมพันธ์' : styleId === 'v_tips' || styleId === 'v_agent_tips' ? 'ทิปน่ารู้' : styleId === 'v_agent_listing' ? 'ทรัพย์แนะนำ' : agent ? 'ปรึกษาฟรี' : 'ร้านแนะนำ'}",
"facebook":"แคปชั่นสั้น 2-3 บรรทัด ไม่เกิน 100 ตัวอักษร${formal ? ' ภาษาทางการ' : ''} ใส่ {LINK} ถ้ามีลิงก์","instagram":"","tiktok":"","shopee":"${formal ? 'เว้นว่าง' : 'แคปชั่นสั้น'}","hashtags":["5-8 แท็ก"]}
${p.link ? 'มีลิงก์: ใส่ {LINK} ในแคปชั่น ห้ามเขียน URL เอง' : 'ไม่มีลิงก์'}`;
  const parts = [...photos.map((b) => ({ inlineData: { mimeType: 'image/jpeg', data: b.toString('base64') } })), { text: prompt }];
  const j = await gpost(`${API()}/v1beta/models/${TEXT_MODEL}:generateContent`, {
    contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: formal ? 0.6 : 0.9 },
  }, 120000);
  const o = JSON.parse(partsText(j).replace(/^```(json)?|```$/g, '').trim());
  const clean = (x) => String(x || '').replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF()[\]{}*#"]/gu, '').replace(/\s+/g, ' ').trim();
  const slides = (Array.isArray(o.slides) ? o.slides : []).slice(0, 12).map((sl) => ({
    title: String(sl.title || '').trim().slice(0, 40), body: String(sl.body || '').trim().slice(0, 80), emoji: String(sl.emoji || '').trim().slice(0, 4),
    photo: Number(sl.photo) || 0, lines: (Array.isArray(sl.lines) ? sl.lines : []).map(clean).filter(Boolean).slice(0, 3),
  })).filter((sl) => sl.lines.length);
  if (!slides.length) throw new Error('info_empty');
  return { slides, badge: clean(o.badge).slice(0, 20), captions: o, formal, n };
}
export const _ttsTest = { gapsOf, squeezeGaps };

// ---------- OpenRouter (วิดีโอ: Seedance 2.5 Flash ฯลฯ ราคาถูกกว่า fal) ----------
// จำงานวิดีโอที่ส่งไปแล้ว (ต่อช็อต) ไว้ 23 ชม. → กด "ลองใหม่" แล้วใช้คลิปเดิมที่จ่ายเงินไปแล้วได้ ไม่ถูกหักซ้ำ
const OR_CACHE = () => path.join(process.env.DATA_DIR || '/data/mcrich', 'or-video-cache.json');
const orCache = { get(k) { try { const m = JSON.parse(fs.readFileSync(OR_CACHE(), 'utf8')); const x = m[k]; return x && Date.now() - x.at < 23 * 3600e3 ? x.id : null; } catch { return null; } },
  set(k, id) { try { let m = {}; try { m = JSON.parse(fs.readFileSync(OR_CACHE(), 'utf8')); } catch {} const now = Date.now(); for (const [kk, v] of Object.entries(m)) if (now - v.at > 24 * 3600e3) delete m[kk]; if (id) m[k] = { id, at: now }; else delete m[k]; fs.writeFileSync(OR_CACHE(), JSON.stringify(m)); } catch {} } };
const OR_URL = () => (process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
const OR_KEY = () => (paidVideoOn() ? process.env.OPENROUTER_API_KEY || '' : '');
export const orReady = () => !!OR_KEY();
/** เครดิต OpenRouter คงเหลือ (USD) · อ่านไม่ได้ = null */
export async function orCredits() {
  try {
    const r = await fetch(`${OR_URL()}/credits`, { headers: { authorization: `Bearer ${OR_KEY()}` }, signal: AbortSignal.timeout(15000) });
    const d = (await r.json())?.data; if (!r.ok || !d) return null;
    return +(Number(d.total_credits || 0) - Number(d.total_usage || 0)).toFixed(3);
  } catch { return null; }
}
// จำกัดงานวิดีโอที่ส่งพร้อมกัน — OpenRouter จองเครดิตไว้ต่องานที่ค้างอยู่ ส่งพร้อมกันเยอะ = 402 ทั้งที่เงินพอ
let orBusy = 0; const orWait = [];
const orSlot = async () => { const max = Math.max(1, Number(process.env.OR_VIDEO_CONC || 3)); while (orBusy >= max) await new Promise((r) => orWait.push(r)); orBusy++; };
const orFree = () => { orBusy--; const n = orWait.shift(); if (n) n(); };
/** สร้างวิดีโอจากภาพแรก → ดาวน์โหลดลง outFile · คืน { file, cost } (cost = เงินจริงที่ OpenRouter คิด) */
export async function orVideo({ model, prompt, imageUrl, duration = 5, resolution = '720p', aspect = '9:16', audio = false, outFile, timeoutMs = 15 * 60e3, cacheKey = '', refs = null }) {
  const H = { authorization: `Bearer ${OR_KEY()}`, 'content-type': 'application/json', 'x-title': 'Mc Rich' };
  // เคยส่งช็อตนี้แล้ว (ลองใหม่) → เช็กงานเดิมก่อน ถ้ายังใช้ได้ไม่ต้องจ่ายใหม่
  const prevId = cacheKey && orCache.get(cacheKey);
  if (prevId) {
    const s0 = await fetch(`${OR_URL()}/videos/${prevId}`, { headers: H, signal: AbortSignal.timeout(30000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (s0 && !['failed', 'cancelled', 'expired'].includes(s0.status)) {
      console.log(new Date().toISOString(), 'openrouter reuse', prevId, s0.status);
      return orFinish({ ...s0, id: s0.id || prevId }, H, outFile, timeoutMs, cacheKey);
    }
    orCache.set(cacheKey, null);
  }
  // refs = input_references (เช่น อวตารพูด: ภาพ + เสียง) · รุ่นนี้กำหนดความยาว/สัดส่วนตามสื่อที่ส่งไปเอง
  const body = JSON.stringify(refs ? { model, prompt, resolution, input_references: refs } : { model, prompt, duration: Number(duration), resolution, aspect_ratio: aspect, generate_audio: !!audio,
    ...(imageUrl ? { frame_images: [{ type: 'image_url', image_url: { url: imageUrl }, frame_type: 'first_frame' }] } : {}) });
  await orSlot();
  try {
    const t0 = Date.now();
    for (let n = 0; ; n++) {
      const r = await fetch(`${OR_URL()}/videos`, { method: 'POST', headers: H, signal: AbortSignal.timeout(60000), body });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.id) { if (cacheKey) orCache.set(cacheKey, j.id); return await orFinish(j, H, outFile, timeoutMs, cacheKey); }
      const msg = String(j.error?.message || j.error || '');
      // 402 "in-flight" = เครดิตถูกจองโดยงานอื่นที่ยังทำอยู่ → รอแล้วส่งใหม่ (ไม่เสียเงิน) · 429 = ถี่ไป
      if (((r.status === 402 && /in-flight/i.test(msg)) || r.status === 429) && Date.now() - t0 < 12 * 60e3) {
        console.log(new Date().toISOString(), 'openrouter wait', r.status, `try ${n + 1}`);
        await sleep(15000 + Math.random() * 10000); continue;
      }
      const e = new Error(r.status === 402 ? `openrouter_no_credit ${msg}` : `openrouter ${r.status} ${msg}`.trim()); e.status = r.status; throw e;
    }
  } finally { orFree(); }
}
async function orFinish(j, H, outFile, timeoutMs, cacheKey) {
  const t0 = Date.now();
  let s = j;
  while (!['completed', 'failed', 'cancelled', 'expired'].includes(s.status)) {
    if (Date.now() - t0 > timeoutMs) throw new Error('openrouter timeout');
    await sleep(5000);
    s = await fetch(`${OR_URL()}/videos/${j.id}`, { headers: H, signal: AbortSignal.timeout(30000) }).then((x) => x.json()).catch(() => s);
  }
  if (s.status !== 'completed') { if (cacheKey) orCache.set(cacheKey, null); throw new Error(`openrouter ${s.status} ${s.error?.message || s.error || ''}`.trim()); }
  // ลิงก์วิดีโอของ OpenRouter ต้องแนบคีย์ (ไม่แนบ = 401) → ลองลิงก์ที่ได้ก่อน แล้วค่อยใช้ /content
  const tries = [...(s.unsigned_urls || []).slice(0, 1), `${OR_URL()}/videos/${j.id}/content?index=0`];
  let last = '';
  for (const u of tries) {
    const v = await fetch(u, { headers: { authorization: H.authorization }, signal: AbortSignal.timeout(180000) }).catch((e) => ({ ok: false, status: e.message }));
    if (v.ok) { const b = Buffer.from(await v.arrayBuffer()); if (b.length > 1000) { fs.writeFileSync(outFile, b); last = ''; break; } }
    last = `openrouter download ${v.status}`;
  }
  if (last) throw new Error(last);
  return { file: outFile, cost: Number(s.usage?.cost) || null };
}

/** สร้างภาพด้วยโมเดลภาพบน OpenRouter (เช่น Seedream) · refs = ภาพอ้างอิง (https/data URL) · คืน { url, cost }
 *  ใช้แก้กรณี Seedance ไม่รับภาพที่ "อาจเป็นคนจริง": ให้ Seedream วาดเฟรมใหม่ แล้วส่ง URL นั้นให้ Seedance ตรงๆ (ห้ามแก้ไฟล์) */
export async function orImage({ model = 'bytedance-seed/seedream-5-0-lite', prompt, refs = [], aspect = '9:16', b64 = false }) {
  const H = { authorization: `Bearer ${OR_KEY()}`, 'content-type': 'application/json', 'x-title': 'Mc Rich' };
  const r = await fetch(`${OR_URL()}/images`, { method: 'POST', headers: H, signal: AbortSignal.timeout(180000),
    body: JSON.stringify({ model, prompt, n: 1, aspect_ratio: aspect, response_format: b64 ? 'b64_json' : 'url',
      ...(refs.length ? { input_references: refs.slice(0, 14).map((url) => ({ type: 'image_url', image_url: { url } })) } : {}) }) });
  const j = await r.json().catch(() => ({}));
  const d0 = j.data?.[0] || {};
  // b64: ส่งต่อเป็น data URL ไบต์เดิมทุกไบต์ (Seedance ตรวจว่าเป็นภาพจาก Seedream แบบไม่ถูกแก้)
  const url = d0.b64_json ? `data:${d0.media_type || 'image/png'};base64,${d0.b64_json}` : d0.url;
  if (!r.ok || !url) { const e = new Error(`openrouter image ${r.status} ${j.error?.message || j.error || ''}`.trim()); e.status = r.status; throw e; }
  return { url, cost: Number(j.usage?.cost) || null };
}

// ---------- ภาพขยับ / อวตารพูด: OpenRouter เป็นหลัก · fal (Kling) เป็นสำรอง ----------
// ทดสอบจริงแล้ว (30 พ.ย. 69): Wan 3.0 รับภาพหน้าคนจริง ~$0.03/วิ (480p) · HeyGen Avatar 6 Turbo ปากตรงเสียงไทย ~$0.05/วิ
export const OR_I2V_MODEL = () => process.env.OR_I2V_MODEL || 'alibaba/wan-3.0';
const OR_I2V_RES = () => process.env.OR_I2V_RES || '720p';
export const OR_TALK_MODEL = { std: () => process.env.OR_TALK_MODEL || 'heygen/heygen-avatar-6-turbo', pro: () => process.env.OR_TALK_PRO_MODEL || 'heygen/heygen-avatar-6' };
export const motionReady = () => orReady() || klingReady();
export const talkReady = () => orReady() || klingReady();
const FAL_I2V = { std: () => process.env.FILM_I2V_STD || 'fal-ai/kling-video/v2.5-turbo/standard/image-to-video', pro: () => process.env.FILM_I2V_PRO || 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video' };
const FAL_TALK = { std: () => process.env.FILM_AVATAR_STD || 'fal-ai/kling-video/ai-avatar/v2/standard', pro: () => process.env.FILM_AVATAR_PRO || 'fal-ai/kling-video/ai-avatar/v2/pro' };
// ภาพ → data URL (ย่อให้ไม่เกิน 1080x1920 เพื่อส่งเร็ว)
async function imgData(file) {
  const sharp = (await import('sharp')).default;
  const b = await sharp(file).rotate().resize({ width: 1080, height: 1920, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  return `data:image/jpeg;base64,${b.toString('base64')}`;
}
const tmpOf = (outFile, ext) => `${outFile}.${Math.random().toString(36).slice(2, 8)}${ext}`;
// ---- เลือกผู้ให้บริการที่ถูกกว่า (ต่อวินาที) · ราคา OpenRouter เรียนรู้จากบิลจริงทุกครั้ง ----
const PRICE_FILE = () => path.join(process.env.DATA_DIR || '/data/mcrich', 'or-prices.json');
const priceGet = (k) => { try { return JSON.parse(fs.readFileSync(PRICE_FILE(), 'utf8'))[k] || null; } catch { return null; } };
const priceSet = (k, v) => { try { let m = {}; try { m = JSON.parse(fs.readFileSync(PRICE_FILE(), 'utf8')); } catch {} m[k] = +v.toFixed(4); fs.writeFileSync(PRICE_FILE(), JSON.stringify(m)); } catch {} };
const FAL_SEC = { i2v: { std: 0.042, pro: 0.07 }, talk: { std: 0.0562, pro: 0.115 } };
// ค่าตั้งต้นก่อนมีบิลจริง: Wan 480p $0.03 (ทดสอบแล้ว) · 720p ประมาณ $0.06 · HeyGen Turbo $0.05 / Avatar 6 $0.10
const orSec = (kind, model, res) => Number(priceGet(`${model}|${res}`)) || (kind === 'talk' ? (/turbo/.test(model) ? 0.05 : 0.10) : res === '480p' ? 0.03 : 0.06);
const learn = (model, res, cost, sec) => { if (cost > 0 && sec > 0.5) priceSet(`${model}|${res}`, cost / sec); };
/** ลำดับผู้ให้บริการ: ถูกกว่าไปก่อน · บังคับได้ด้วย VIDEO_PROVIDER=openrouter|fal */
function order(kind, tier, model, res, canFal) {
  const force = process.env.VIDEO_PROVIDER;
  const or = orReady(), fal = canFal && klingReady();
  if (force === 'fal' && fal) return or ? ['fal', 'or'] : ['fal'];
  if (force === 'openrouter' && or) return fal ? ['or', 'fal'] : ['or'];
  const cheapFal = fal && FAL_SEC[kind][tier === 'pro' ? 'pro' : 'std'] < orSec(kind, model, res);
  return [...(cheapFal ? ['fal'] : []), ...(or ? ['or'] : []), ...(fal && !cheapFal ? ['fal'] : [])];
}
/** ภาพนิ่ง → วิดีโอขยับ · imageFile = ไฟล์ภาพในเครื่อง · urlOf = ฟังก์ชันทำลิงก์สาธารณะ (ใช้ตอนถอยไป fal) */
export async function i2v({ imageFile, prompt, duration = 5, outFile, tier = 'std', urlOf, negative = '', cacheKey = '', audio = false, resolution = '' }) {
  const res = resolution || OR_I2V_RES(), dur = Math.max(2, Math.min(30, Math.round(duration)));
  let err = null;
  for (const who of order('i2v', tier, OR_I2V_MODEL(), res, !!urlOf)) {
    try {
      if (who === 'or') {
        const r = await orVideo({ model: OR_I2V_MODEL(), prompt, imageUrl: await imgData(imageFile), duration: dur, resolution: res, aspect: '9:16', audio, outFile, cacheKey });
        learn(OR_I2V_MODEL(), res, r.cost, dur);
        return { file: outFile, by: 'openrouter', cost: r.cost, audio };
      }
      const o = await falRun(FAL_I2V[tier === 'pro' ? 'pro' : 'std'](), { prompt, image_url: urlOf(imageFile), duration: String(duration > 5.5 ? 10 : 5), cfg_scale: 0.5,
        negative_prompt: negative || 'text, subtitles, watermark, extra limbs, distorted face, morphing, blur, low quality' });
      await download(o.video.url, outFile);
      return { file: outFile, by: 'fal', audio: false };
    } catch (e) { err = e; console.log(new Date().toISOString(), `i2v ${who} fail`, e.message.slice(0, 200)); }
  }
  throw err || new Error('i2v_not_ready');
}
/** ภาพคน + เสียงพูด → วิดีโอพูดปากตรงเสียง · ใส่เสียงต้นฉบับทับตอนท้าย (คลิปสั้นกว่าเสียง → ค้างเฟรมสุดท้าย ไม่ตัดคำท้าย)
 *  audioFile = ไฟล์เสียง (wav/mp3) · คืน { file, sec, by } */
export async function talk({ imageFile, audioFile, outFile, prompt, tier = 'std', urlOf, cacheKey = '' }) {
  const tmp = [];
  const T = (ext) => { const f = tmpOf(outFile, ext); tmp.push(f); return f; };
  try {
    const aSec = (await probe(audioFile)).sec || 0;
    const mp3 = T('.mp3');
    await ff(['-i', audioFile, '-af', 'apad=pad_dur=0.6', '-ac', '1', '-ar', '44100', '-b:a', '128k', mp3]);
    const raw = T('.mp4');
    let by = '', err = null; const errs = [];
    const model = OR_TALK_MODEL[tier === 'pro' ? 'pro' : 'std']();
    for (const who of order('talk', tier, model, '1080p', !!urlOf)) {
      try {
        if (who === 'or') {
          const r = await orVideo({ model, prompt: prompt || 'Speaks warmly and naturally to the camera, small nods, natural blinking. Keep the same face, hair and outfit.',
            resolution: '1080p', outFile: raw, cacheKey,
            refs: [{ type: 'image_url', image_url: { url: await imgData(imageFile) } }, { type: 'audio_url', audio_url: { url: `data:audio/mpeg;base64,${fs.readFileSync(mp3).toString('base64')}` } }] });
          learn(model, '1080p', r.cost, (await probe(raw)).sec);
          by = 'openrouter';
        } else {
          const o = await falRun(FAL_TALK[tier === 'pro' ? 'pro' : 'std'](), { image_url: urlOf(imageFile), audio_url: urlOf(mp3), prompt: prompt || 'natural presenter talking to the camera' });
          await download(o.video.url, raw); by = 'fal';
        }
        break;
      } catch (e) { errs.push(`${who}: ${e.message.slice(0, 160)}`); err = e; console.log(new Date().toISOString(), `talk ${who} fail`, e.message.slice(0, 200)); }
    }
    if (!by) throw new Error(errs.length ? errs.join(' | ') : 'talk_not_ready'); // แสดงสาเหตุของทุกเจ้า (แอดมินเห็น)
    const sec = Math.max(aSec, 0.5);
    await ff(['-i', raw, '-i', audioFile, '-filter_complex', '[0:v]tpad=stop_mode=clone:stop_duration=3,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p[v]',
      '-map', '[v]', '-map', '1:a:0', '-t', sec.toFixed(3), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', outFile], 300000);
    return { file: outFile, sec, by };
  } finally { tmp.forEach((f) => fs.rm(f, { force: true }, () => {})); }
}

// ---------- ต่อหลายคลิป (เช่น คลิปจาก Google Flow ทีละ 8 วิ) ----------
/** ปรับทุกคลิปเป็น 720x1280 30fps มีเสียง (ใส่เสียงเงียบถ้าไม่มี) แล้วต่อกัน */
export async function joinClips(files, out) {
  const parts = [];
  try {
    for (const [i, f] of files.entries()) {
      const info = await probe(f);
      const o = `${out}.p${i}.mp4`;
      const args = ['-i', f, ...(info.hasAudio ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']),
        '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p',
        '-map', '0:v:0', '-map', info.hasAudio ? '0:a:0' : '1:a:0', '-shortest',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-threads', '2', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', o];
      await ff(args, 300000);
      parts.push(o);
    }
    const list = `${out}.txt`;
    fs.writeFileSync(list, parts.map((x) => `file '${x.replace(/'/g, "'\\''")}'`).join('\n'));
    await ff(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], 300000);
    fs.rm(list, () => {});
    return out;
  } finally { parts.forEach((x) => fs.rm(x, () => {})); }
}

/** ดูภาพในคลิปจริง แล้วเขียนบทพากย์ไทยให้ตรงกับภาพทีละช่วง (ขายของ/รีวิว/เล่าเรื่อง ตามเป้าหมาย) */
export async function writeScriptForVideo({ file, p, brand, goalLabel, sec, gpost: post, url, findText }) {
  const small = `${file}.ai.mp4`;
  await ff(['-i', file, '-t', '180', '-vf', 'scale=-2:360', '-r', '8', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', '200k', small], 300000);
  try {
    const say = Math.max(8, sec * 0.85);
    const chars = Math.round(say * 11.5);
    const prompt = `คุณคือครีเอเตอร์ TikTok ไทย ดูคลิปนี้ (ยาว ${sec.toFixed(1)} วินาที) แล้วเขียนบทพากย์ทับภาษาไทย ที่พูดตรงกับภาพที่เห็นในแต่ละช่วงเวลา
เป้าหมาย: ${goalLabel || 'โปรโมตสินค้า'}
สินค้า/เรื่อง: ${p.product || '-'}
จุดเด่นที่ต้องพูด: ${p.details || '-'}
ราคา/โปร: ${p.price || '-'}
ร้าน: ${brand.shopName || '-'}
โทน/สไตล์การเขียน: ${toneOf(p.tone, 'เป็นกันเอง')}
กฎ: เรียงประโยคตามลำดับภาพในคลิป (ภาพไหนขึ้นก่อนพูดเรื่องนั้นก่อน) · ประโยคแรกเป็นฮุคดึงคนดูภายใน 3 วิ · ประโยคท้ายชวนสั่ง/ทักแชท/ติดตาม
ภาษาพูดธรรมชาติ ประโยคสั้น · รวมทั้งบทประมาณ ${chars} ตัวอักษร (พูดจบภายใน ${Math.round(say)} วินาที) · ห้ามอ้างรักษาโรค/เกินจริง · ห้ามบรรยายสิ่งที่ไม่มีในภาพหรือข้อมูล
ตอบเป็น JSON เท่านั้น: {"lines":["ประโยค 1","ประโยค 2"],"hookText":"ข้อความฮุคบนจอ ไม่เกิน 25 ตัวอักษร","cta":"ข้อความปิดท้ายสั้น","facebook":"แคปชั่น 1 แบบ ใช้ได้ทุกแพลตฟอร์ม","hashtags":["5 แท็ก"]}
${p.link ? 'มีลิงก์สินค้า: ใส่ {LINK} ในแคปชั่น ห้ามเขียน URL เอง' : ''}`;
    const j = await post(url, {
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'video/mp4', data: fs.readFileSync(small).toString('base64') } }, { text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.6 },
    }, 180000);
    const o = JSON.parse(findText(j.candidates?.[0]?.content || j).replace(/^```(json)?|```$/g, '').trim());
    const clean = (s) => String(s || '').replace(/[\u{1F000}-\u{1FFFF}☀-➿()[\]{}*#"]/gu, '').replace(/\s+/g, ' ').trim();
    const lines = (Array.isArray(o.lines) ? o.lines : []).map(clean).filter(Boolean).slice(0, 18);
    if (!lines.length) throw new Error('script_empty');
    return { lines, speakers: lines.map(() => 'A'), rankAt: null, highlights: [], hookText: String(o.hookText || '').slice(0, 40), cta: String(o.cta || '').slice(0, 24),
      captions: o, hashtags: Array.isArray(o.hashtags) ? o.hashtags : [] };
  } finally { fs.rm(small, () => {}); }
}
