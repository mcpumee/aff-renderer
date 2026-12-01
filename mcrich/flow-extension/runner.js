// โค้ดที่รันในหน้า Google Flow (world: MAIN) — ทำ 1 ช็อต: อัปภาพเฟรมแรก → ใส่พรอมต์ → กดสร้าง → รอ → ดึงไฟล์ mp4
// สถานะเก็บไว้ที่ window.__mcr ให้ background มาอ่านทุก ~30 วิ
// ตัวเลือกบนหน้าเว็บอ้างอิง Flow เวอร์ชัน ธ.ค. 2569 (ภาษาไทย) — ถ้า Google เปลี่ยนหน้าเว็บ ระบบจะ "หยุดรอ" แล้วแจ้ง LINE
export function mcrRunJob(job, imageB64, imageType) {
  if (window.__mcr && window.__mcr.state === 'running') return 'busy';
  const S = (window.__mcr = { state: 'running', step: 'เริ่ม', jobId: job.id, at: Date.now() });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const txt = (e) => (e?.innerText || '').trim();
  const btns = () => [...document.querySelectorAll('button')];
  const byLabel = (l) => document.querySelector(`button[aria-label="${l}"]`);
  const byText = (re, root = document) => [...root.querySelectorAll('button,[role=menuitem],[role=tab],[role=radio]')].find((b) => re.test(txt(b)));
  const menuItem = (re) => [...document.querySelectorAll('[role=menuitem]')].find((b) => re.test(txt(b)));
  const settingsOpen = () => !!document.querySelector('input[type=range][aria-label="ความยาว"]');
  const until = async (fn, ms, step) => { const end = Date.now() + ms; for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw Object.assign(new Error(`ui:${step}`), { ui: true }); await sleep(400); } };
  const step = (s) => { S.step = s; };
  // ข้อความที่แปลว่าต้องให้คนมาดู (หยุดทั้งคิว)
  const BLOCK = /captcha|robot|ไม่ใช่โปรแกรม|ยืนยันว่าคุณ|เครดิตไม่พอ|เครดิตหมด|not enough credits|out of credits|insufficient|ลงชื่อเข้าใช้|sign in/i;
  const blockerText = () => {
    const el = [...document.querySelectorAll('[role=dialog],[role=alert],[role=alertdialog],mat-snack-bar-container,.mat-mdc-snack-bar-container,.cdk-overlay-pane')].find((e) => BLOCK.test(txt(e)));
    return el ? txt(el).slice(0, 160) : '';
  };

  (async () => {
    try {
      if (/accounts\.google\.com/.test(location.host)) throw Object.assign(new Error('Google หลุดล็อกอิน'), { pause: true });
      step('รอหน้า Flow');
      const box = await until(() => document.querySelector('div[role=textbox][contenteditable=true]'), 90000, 'prompt box');
      const agent = byLabel('Agent จาก Flow');
      if (agent?.getAttribute('aria-pressed') === 'true') { agent.click(); await sleep(800); }

      // ตั้งค่า: วิดีโอ · เฟรม · 9:16 · x1 (โมเดลและความยาวใช้ตามที่ตั้งไว้ในหน้า Flow)
      step('ตั้งค่าวิดีโอ');
      const trig = await until(() => byLabel('ทริกเกอร์การตั้งค่า'), 20000, 'settings');
      const okSet = () => { const t = txt(byLabel('ทริกเกอร์การตั้งค่า')); return /วิดีโอ/.test(t) && /9_16|9:16/.test(t) && /x1\b/.test(t) && !!byLabel('สลับเฟรมแรกและเฟรมสุดท้าย'); };
      if (!okSet()) {
        trig.click(); await sleep(800);
        for (const re of [/^.{0,12}วิดีโอ$/, /^.{0,12}เฟรม$/, /9:16/, /^x1$/]) { const b = byText(re); if (b) { b.click(); await sleep(500); } }
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.querySelector('.cdk-overlay-backdrop')?.click(); await sleep(600);
        if (settingsOpen()) { byLabel('ทริกเกอร์การตั้งค่า')?.click(); await sleep(600); } // ปิดแผงตั้งค่า (กันกดโดนปุ่ม 720p ของแผงนี้ตอนดาวน์โหลด)
        if (!okSet()) throw Object.assign(new Error('ตั้งค่าวิดีโอ 9:16 x1 แบบเฟรมไม่ได้ (หน้า Flow อาจเปลี่ยน)'), { pause: true });
      }

      // อัปโหลดภาพเฟรมแรก
      step('อัปโหลดภาพ');
      const startBtn = await until(() => btns().find((b) => txt(b) === 'เริ่ม'), 15000, 'start slot');
      startBtn.click();
      const upBtn = await until(() => btns().find((b) => txt(b).includes('อัปโหลดสื่อ')), 15000, 'upload button');
      let input = null; const oc = HTMLInputElement.prototype.click;
      HTMLInputElement.prototype.click = function () { if (this.type === 'file') { input = this; return; } return oc.call(this); };
      try { upBtn.click(); await until(() => input, 5000, 'file input'); } finally { HTMLInputElement.prototype.click = oc; }
      const bin = Uint8Array.from(atob(imageB64), (c) => c.charCodeAt(0));
      const fname = `mcrich-${job.id}.jpg`;
      const dt = new DataTransfer(); dt.items.add(new File([bin], fname, { type: imageType || 'image/jpeg' }));
      input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(2500);
      const addBtn = await until(() => { const b = btns().find((x) => txt(x) === 'เพิ่มไปยังพรอมต์'); return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b : null; }, 90000, 'upload done');
      await sleep(1500); addBtn.click(); await sleep(1500);
      if (btns().some((b) => txt(b) === 'เริ่ม')) throw Object.assign(new Error('ใส่ภาพเฟรมแรกไม่สำเร็จ'), { ui: true });

      // พรอมต์
      step('ใส่พรอมต์');
      box.focus(); document.execCommand('selectAll', false); document.execCommand('delete', false);
      document.execCommand('insertText', false, job.prompt);
      await sleep(600);
      if (!txt(box)) throw Object.assign(new Error('ใส่พรอมต์ไม่ได้'), { ui: true });

      // ดักไฟล์ mp4 ตอนกดดาวน์โหลด (หน้า Flow โหลดจาก flow-content.google)
      window.__mcrVideo = null;
      if (!window.__mcrFetchHooked) {
        window.__mcrFetchHooked = true; const of = window.fetch;
        window.fetch = async function (u, o) {
          const r = await of.apply(this, arguments);
          try { if (window.__mcrWant && /flow-content\.google/.test(String(u?.url || u)) && /video\/mp4/.test(r.headers.get('content-type') || '')) r.clone().blob().then((b) => { window.__mcrVideo = b; }); } catch { /* */ }
          return r;
        };
      }

      step('กดสร้าง');
      const before = new Set(document.querySelectorAll('flow-tile-container'));
      const submit = await until(() => { const s = document.querySelector('button[type=submit][aria-label="เริ่มสร้าง"]'); return s && !s.disabled ? s : null; }, 15000, 'submit');
      submit.click();
      const tile = await until(() => {
        const b = blockerText(); if (b) throw Object.assign(new Error(b), { pause: true });
        return [...document.querySelectorAll('flow-tile-container')].find((t) => !before.has(t) && t.querySelector('flow-video-tile'));
      }, 90000, 'new tile').catch((e) => { if (e.ui) throw Object.assign(new Error(blockerText() || 'กดสร้างแล้ว Flow ไม่เริ่มงาน (อาจติด captcha หรือเครดิตหมด)'), { pause: true }); throw e; });

      step('Flow กำลังสร้าง');
      await until(() => {
        const t = txt(tile);
        if (/ล้มเหลว|ไม่สำเร็จ|failed|นโยบาย|policy/i.test(t) && !tile.querySelector('flow-pending-tile')) throw Object.assign(new Error(`Flow ไม่สร้างช็อตนี้: ${t.replace(/\s+/g, ' ').slice(0, 140)}`), { job: true });
        const p = tile.querySelector('.loading-percentage'); if (p) S.step = `Flow กำลังสร้าง ${txt(p)}`;
        const b = blockerText(); if (b) throw Object.assign(new Error(b), { pause: true });
        return !tile.querySelector('flow-pending-tile');
      }, 15 * 60e3, 'generate');
      await sleep(2000);

      step('ดาวน์โหลดวิดีโอ');
      if (settingsOpen()) { byLabel('ทริกเกอร์การตั้งค่า')?.click(); await sleep(600); }
      S.warn = /เครดิต[^\n]{0,30}เหลือน้อย/.test(document.body.innerText) ? 'เครดิต Google Flow เหลือน้อย' : '';
      window.__mcrWant = true;
      tile.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const more = await until(() => tile.querySelector('button[aria-label="ตัวเลือกเพิ่มเติม"]'), 10000, 'tile menu');
      more.click(); await sleep(800);
      (await until(() => menuItem(/ดาวน์โหลด/), 8000, 'download menu')).click(); await sleep(800);
      (await until(() => menuItem(/720p/), 8000, '720p')).click();
      const vid = await until(() => window.__mcrVideo, 180000, 'video file');
      window.__mcrWant = false;
      step('เตรียมส่งไฟล์');
      const buf = new Uint8Array(await vid.arrayBuffer()); let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      Object.assign(S, { state: 'done', b64: btoa(s), size: buf.length, step: 'เสร็จ' });
    } catch (e) {
      window.__mcrWant = false;
      const kind = e.pause || e.ui ? 'pause' : e.job ? 'fail' : 'fail';
      Object.assign(S, { state: kind, reason: `${e.message || e}`.slice(0, 200), step: S.step });
    }
  })();
  return 'started';
}

export function mcrStatus() {
  const m = window.__mcr; if (!m) return null;
  const { b64, ...rest } = m;
  if (m.state === 'done') { window.__mcr = { ...rest, state: 'sent' }; return { ...rest, b64 }; }
  return rest;
}
