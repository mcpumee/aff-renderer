// ⬆️ ขยายคลิปที่เสร็จแล้วเป็น 1080p ด้วย SeedVR2 บน pod (ใช้กับ 🛍️ ตัวละครขายของ และ 🕺 คลิปเทรนด์)
// ทดสอบ 21 ธ.ค. 2026: SeedVR2 คม + ผิว/ผมธรรมชาติกว่า ESRGAN · ใช้เวลา ~43 เท่าของความยาวคลิป (คลิป 30 วิ ≈ 20 นาที)
// ไฟล์ต้นฉบับไม่ถูกแตะ · ผลเก็บเป็น <ชื่อเดิม>_hd.mp4 (เสียงเดิมใส่กลับบนเซิร์ฟเวอร์)
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const readJ = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const ff = (args) => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-y', ...args], { timeout: 600000, maxBuffer: 8 << 20 }, (e, out, err) => (e ? no(new Error(String(err || e.message).trim().split('\n').slice(-2).join(' '))) : ok(out))));

export const HD_NAMES = ['final', 'silent', 'audio'];

// base = 'promo' | 'trend' · itemF/getItem/saveItem/dirOf มาจากโมดูลนั้น
export function registerHd(app, { base, auth, admin, comfy, itemF, getItem, saveItem, dirOf, log = () => {}, notify = null }) {
  const kind = `${base}-hd`;
  app.post(`/api/${base}/:id/hd`, auth, admin(async (req, res) => {
    const it = getItem(req.uid, req.params.id); if (!it) return res.status(404).json({ error: 'ไม่พบ' });
    if (it.status !== 'done') return res.status(409).json({ error: 'ขยายได้เฉพาะคลิปที่เสร็จแล้ว' });
    if (['waiting', 'queued', 'running'].includes(it.hd?.status)) return res.status(409).json({ error: 'กำลังขยายอยู่แล้ว' });
    const d = dirOf(it); const main = ['final.mp4', 'silent.mp4'].map((n) => path.join(d, n)).find((f) => fs.existsSync(f));
    if (!main) return res.status(404).json({ error: 'ไม่พบไฟล์คลิป' });
    try {
      const j = await comfy.hdSubmit({ file: main, uid: req.uid, label: `⬆️ 1080p · ${clean(it.title, 50)}`, ref: { kind, id: it.id } });
      it.hd = { status: j.status === 'waiting' ? 'waiting' : 'queued', job: j.id, at: Date.now() }; saveItem(it);
      res.json({ hd: it.hd });
    } catch (e) { res.status(502).json({ error: clean(e.message, 200) }); }
  }));
  comfy.onDone(async (j) => {
    if (j.ref?.kind !== kind) return;
    const f = itemF(j.ref.id); const it = f && readJ(f); if (!it || it.hd?.job !== j.id) return;
    if (j.status === 'error') { it.hd = { ...it.hd, status: 'error', err: clean(j.error, 200) || 'งานบน pod ไม่สำเร็จ' }; saveItem(it); return; }
    const o = (j.outputs || []).find((x) => x.kind === 'video');
    if (!o) { it.hd = { ...it.hd, status: 'error', err: 'pod ไม่ได้ส่งวิดีโอกลับมา' }; saveItem(it); return; }
    const v = comfy.outFile(j, o.f); const d = dirOf(it); const files = [];
    try {
      // ใส่เสียงของไฟล์เดิมกลับ (ภาพจาก SeedVR2 · เสียงจากต้นฉบับ) · ไม่มีเสียง = เอาภาพอย่างเดียว
      for (const n of HD_NAMES) {
        const src = path.join(d, `${n}.mp4`); if (!fs.existsSync(src)) continue;
        const out = path.join(d, `${n}_hd.mp4`);
        if (n === 'silent') await ff(['-i', v, '-map', '0:v', '-c:v', 'copy', '-an', '-movflags', '+faststart', out]);
        else await ff(['-i', v, '-i', src, '-map', '0:v', '-map', '1:a?', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
        files.push(n);
      }
      it.hd = { ...it.hd, status: 'done', files, done: Date.now() }; saveItem(it);
      notify?.(it.uid, `⬆️ คลิป 1080p พร้อมแล้ว: ${it.title}`).catch(() => {});
    } catch (e) { it.hd = { ...it.hd, status: 'error', err: clean(e.message, 200) }; saveItem(it); log(`${kind} mux`, it.id, e.message); }
  });
}
