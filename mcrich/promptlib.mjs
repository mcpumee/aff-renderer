// คลังพรอมต์ (Prompt Studio): โฟลเดอร์ต่อเรื่อง → รายการตามหมวด (ฉาก/ตัวละคร/…) · เปิดกลับมาใช้ซ้ำได้
export const PLIB_KINDS = ['script', 'story', 'scene', 'char', 'prop', 'vehicle', 'tool', 'weapon', 'household'];
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export function registerPromptLib(app, { q, auth, wrap, onScript }) {
  const scriptTouched = (uid, kind) => { if (kind === 'script' && onScript) try { onScript(uid); } catch {} };
  const own = async (uid, id) => (await q('SELECT id, name FROM prompt_folders WHERE id=$1 AND user_id=$2', [id, uid])).rows[0];

  // โฟลเดอร์ทั้งหมดเรียงเป็นต้นไม้ (แม่ → ลูก) · label = ทางเต็ม "แม่ › ลูก" · depth 1–4
  const tree = (rows) => {
    const by = new Map(rows.map((f) => [String(f.id), { ...f, parent_id: f.parent_id ? String(f.parent_id) : null }]));
    const kids = new Map(); for (const f of by.values()) { const k = f.parent_id && by.has(f.parent_id) ? f.parent_id : ''; if (!kids.has(k)) kids.set(k, []); kids.get(k).push(f); }
    const out = []; const walk = (k, d, path) => { for (const f of kids.get(k) || []) { if (d > 6) continue; const label = path ? `${path} › ${f.name}` : f.name; out.push({ ...f, id: String(f.id), depth: d, label, kids: (kids.get(String(f.id)) || []).length }); walk(String(f.id), d + 1, label); } };
    walk('', 1, ''); return out;
  };
  const allFolders = async (uid) => tree((await q(`SELECT f.id, f.name, f.parent_id, f.updated_at,
        COALESCE(jsonb_object_agg(c.kind, c.n) FILTER (WHERE c.kind IS NOT NULL), '{}'::jsonb) AS counts
      FROM prompt_folders f LEFT JOIN (SELECT folder_id, kind, count(*)::int AS n FROM prompt_items WHERE user_id=$1 GROUP BY 1, 2) c ON c.folder_id=f.id
      WHERE f.user_id=$1 GROUP BY f.id ORDER BY f.updated_at DESC LIMIT 300`, [uid])).rows);
  const MAXD = 4;
  const height = (list, id) => { let h = 1; for (const f of list) if (f.parent_id === String(id)) h = Math.max(h, 1 + height(list, f.id)); return h; };

  app.get('/api/plib', auth, wrap(async (req, res) => { res.json({ folders: await allFolders(req.uid) }); }));
  app.post('/api/plib/folders', auth, wrap(async (req, res) => {
    const name = clean(req.body?.name, 60);
    if (!name) return res.status(400).json({ error: 'ตั้งชื่อโฟลเดอร์ก่อน' });
    const n = (await q('SELECT count(*)::int n FROM prompt_folders WHERE user_id=$1', [req.uid])).rows[0].n;
    if (n >= 300) return res.status(400).json({ error: 'โฟลเดอร์เต็ม 300 แล้ว ลบอันที่ไม่ใช้ก่อน' });
    let parent = null;
    if (req.body?.parentId) {
      const list = await allFolders(req.uid); const p = list.find((f) => f.id === String(req.body.parentId));
      if (!p) return res.status(404).json({ error: 'ไม่พบโฟลเดอร์แม่' });
      if (p.depth >= MAXD) return res.status(400).json({ error: `ซ้อนโฟลเดอร์ได้ไม่เกิน ${MAXD} ชั้น` });
      parent = Number(p.id);
    }
    const { rows } = await q('INSERT INTO prompt_folders(user_id, name, parent_id) VALUES($1,$2,$3) RETURNING id, name, parent_id', [req.uid, name, parent]);
    if (parent) await q('UPDATE prompt_folders SET updated_at=now() WHERE id=$1', [parent]);
    res.json({ ...rows[0], id: String(rows[0].id) });
  }));
  // เปลี่ยนชื่อ และ/หรือ ย้ายไปอยู่ใต้โฟลเดอร์อื่น (parentId: null = ชั้นบนสุด) · กันวนซ้ำและเกิน 4 ชั้น
  app.patch('/api/plib/folders/:id', auth, wrap(async (req, res) => {
    const b = req.body || {}; const list = await allFolders(req.uid); const me = list.find((f) => f.id === String(req.params.id));
    if (!me) return res.status(404).json({ error: 'ไม่พบโฟลเดอร์' });
    if (b.name !== undefined) { const name = clean(b.name, 60); if (!name) return res.status(400).json({ error: 'ตั้งชื่อโฟลเดอร์ก่อน' }); await q('UPDATE prompt_folders SET name=$3, updated_at=now() WHERE id=$1 AND user_id=$2', [me.id, req.uid, name]); }
    if (b.parentId !== undefined) {
      let parent = null;
      if (b.parentId) {
        const p = list.find((f) => f.id === String(b.parentId)); if (!p) return res.status(404).json({ error: 'ไม่พบโฟลเดอร์ปลายทาง' });
        for (let x = p; x; x = list.find((f) => f.id === x.parent_id)) if (x.id === me.id) return res.status(400).json({ error: 'ย้ายโฟลเดอร์ไปไว้ในตัวเอง/โฟลเดอร์ลูกไม่ได้' });
        if (p.depth + height(list, me.id) > MAXD) return res.status(400).json({ error: `ซ้อนโฟลเดอร์ได้ไม่เกิน ${MAXD} ชั้น` });
        parent = Number(p.id);
      }
      await q('UPDATE prompt_folders SET parent_id=$3, updated_at=now() WHERE id=$1 AND user_id=$2', [me.id, req.uid, parent]);
    }
    res.json({ ok: true });
  }));
  app.delete('/api/plib/folders/:id', auth, wrap(async (req, res) => {
    await q('DELETE FROM prompt_folders WHERE id=$1 AND user_id=$2', [req.params.id, req.uid]);
    scriptTouched(req.uid, 'script');
    res.json({ ok: true });
  }));
  app.get('/api/plib/folders/:id/items', auth, wrap(async (req, res) => {
    const f = await own(req.uid, req.params.id);
    if (!f) return res.status(404).json({ error: 'ไม่พบโฟลเดอร์' });
    const kind = PLIB_KINDS.includes(req.query.kind) ? req.query.kind : 'scene';
    const { rows } = await q('SELECT id, kind, title, created_at FROM prompt_items WHERE folder_id=$1 AND user_id=$2 AND kind=$3 ORDER BY id DESC LIMIT 300', [f.id, req.uid, kind]);
    res.json({ folder: f, items: rows });
  }));
  app.post('/api/plib/items', auth, wrap(async (req, res) => {
    const b = req.body || {};
    const kind = PLIB_KINDS.includes(b.kind) ? b.kind : '';
    if (!kind) return res.status(400).json({ error: 'หมวดไม่ถูกต้อง' });
    let fid = Number(b.folderId) || 0;
    if (!fid) {
      const name = clean(b.folderName, 60) || 'คลังกลาง'; // ไม่เลือกโฟลเดอร์ = เก็บใน "คลังกลาง" (ทุกหน้าดึงจากทุกโฟลเดอร์ได้อยู่แล้ว)
      const ex = (await q('SELECT id FROM prompt_folders WHERE user_id=$1 AND name=$2 ORDER BY (parent_id IS NULL) DESC, id LIMIT 1', [req.uid, name])).rows[0];
      fid = ex ? ex.id : (await q('INSERT INTO prompt_folders(user_id, name) VALUES($1,$2) RETURNING id', [req.uid, name])).rows[0].id;
    } else if (!(await own(req.uid, fid))) return res.status(404).json({ error: 'ไม่พบโฟลเดอร์' });
    const data = b.data && typeof b.data === 'object' ? b.data : {};
    if (JSON.stringify(data).length > (kind === 'script' ? 1500000 : 200000)) return res.status(400).json({ error: 'ข้อมูลใหญ่เกินไป' });
    const n = (await q('SELECT count(*)::int n FROM prompt_items WHERE user_id=$1', [req.uid])).rows[0].n;
    if (n >= 2000) return res.status(400).json({ error: 'คลังเต็มแล้ว ลบรายการที่ไม่ใช้ก่อน' });
    const { rows } = await q('INSERT INTO prompt_items(user_id, folder_id, kind, title, data) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [req.uid, fid, kind, clean(b.title, 120) || 'ไม่มีชื่อ', data]);
    await q('UPDATE prompt_folders SET updated_at=now() WHERE id=$1', [fid]);
    res.json({ id: rows[0].id, folderId: fid });
  }));
  // แก้รายการที่บันทึกไว้ (บทละครบันทึกอัตโนมัติระหว่างพิมพ์)
  app.patch('/api/plib/items/:id', auth, wrap(async (req, res) => {
    const b = req.body || {};
    const cur = (await q('SELECT id, kind, folder_id FROM prompt_items WHERE id=$1 AND user_id=$2', [req.params.id, req.uid])).rows[0];
    if (!cur) return res.status(404).json({ error: 'ไม่พบรายการ' });
    const data = b.data && typeof b.data === 'object' ? b.data : null;
    // เหตุการณ์ฉากย่อย (B.plan) แก้ได้ทางแท็บเขียนเรื่องเท่านั้น: คงค่าเดิมในฐานข้อมูลไว้เสมอ กันหน้าบทที่เปิดค้างทับ
    if (data && cur.kind === 'script') {
      // เหมือนกันกับพรอมต์ช็อต (B.shots) · คลิปพูด (L.clip) ที่ระบบคิวบันทึกเอง: อันที่ใหม่กว่าชนะ
      const old = (await q('SELECT data FROM prompt_items WHERE id=$1', [cur.id])).rows[0]?.data || {}; const keep = new Map(); const clips = new Map();
      const ambs = new Map(); const sfxs = new Map(); const outs = new Map();
      for (const E of old.eps || []) for (const S of E.scenes || []) if (S?.outfits) outs.set(S.id, S.outfits);
      for (const E of old.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) { keep.set(B.id, { plan: B.plan, shots: B.shots, bridge: B.bridge, pass: B.pass }); if (B.amb) ambs.set(B.id, B.amb); for (const L of B.lines || []) { if (L?.clip) clips.set(L.id, L.clip); if (L && Object.prototype.hasOwnProperty.call(L, 'sfx')) sfxs.set(L.id, L.sfx); } }
      // 🎬 การ์ดเปิดตอน (data.series) แก้ที่บอร์ดผลิต: ใช้ของฐานข้อมูลเสมอ
      if (old.series) data.series = old.series; else delete data.series;
      // 👗 ชุดต่อฉาก (S.outfits) แก้ที่บอร์ดผลิต: ใช้ของฐานข้อมูลเสมอ
      for (const E of data.eps || []) for (const S of E?.scenes || []) if (S && typeof S === 'object') { if (outs.has(S.id)) S.outfits = outs.get(S.id); else delete S.outfits; }
      for (const E of data.eps || []) for (const S of E?.scenes || []) for (const B of S?.subs || []) {
        if (!B || typeof B !== 'object') continue; const k = keep.get(B.id) || {};
        for (const f of ['plan', 'shots', 'bridge', 'pass']) { if (k[f]) B[f] = k[f]; else delete B[f]; }
        // เสียงบรรยากาศ (B.amb) / เสียงเฉพาะจุด (L.sfx) แก้ที่แท็บเขียนเรื่อง: มีในฐานข้อมูลแล้วใช้ของฐานข้อมูล (บทใหม่จาก Storyboard ใช้ของที่ส่งมา)
        if (ambs.has(B.id)) B.amb = ambs.get(B.id);
        for (const L of Array.isArray(B.lines) ? B.lines : []) { const c = L && clips.get(L.id); if (c && (!L.clip || (Number(c.at) || 0) > (Number(L.clip.at) || 0))) L.clip = c; if (L && sfxs.has(L.id)) { if (sfxs.get(L.id)) L.sfx = sfxs.get(L.id); else delete L.sfx; } }
      }
    }
    if (data && JSON.stringify(data).length > (cur.kind === 'script' ? 1500000 : 200000)) return res.status(400).json({ error: 'ข้อมูลใหญ่เกินไป' });
    const title = b.title != null ? clean(b.title, 120) || 'ไม่มีชื่อ' : null;
    await q('UPDATE prompt_items SET data=COALESCE($3, data), title=COALESCE($4, title) WHERE id=$1 AND user_id=$2', [cur.id, req.uid, data, title]);
    await q('UPDATE prompt_folders SET updated_at=now() WHERE id=$1', [cur.folder_id]);
    scriptTouched(req.uid, cur.kind);
    res.json({ ok: true });
  }));
  // รายการตามหมวดจากทุกโฟลเดอร์ (เช่น เลือกละครในแท็บเขียนเรื่อง)
  app.get('/api/plib/items', auth, wrap(async (req, res) => {
    const kind = PLIB_KINDS.includes(req.query.kind) ? req.query.kind : 'script';
    const { rows } = await q(`SELECT i.id, i.kind, i.title, i.folder_id, f.name AS folder FROM prompt_items i JOIN prompt_folders f ON f.id=i.folder_id
      WHERE i.user_id=$1 AND i.kind=$2 ORDER BY i.id DESC LIMIT 300`, [req.uid, kind]);
    res.json({ items: rows });
  }));
  // เหตุการณ์ของฉากย่อย (แท็บเขียนเรื่อง) · รวมเข้าบทละครตาม id ฉากย่อย ไม่ทับส่วนอื่นของบท
  app.put('/api/plib/items/:id/plans', auth, wrap(async (req, res) => {
    const cur = (await q('SELECT id, kind, folder_id, data FROM prompt_items WHERE id=$1 AND user_id=$2', [req.params.id, req.uid])).rows[0];
    if (!cur || cur.kind !== 'script') return res.status(404).json({ error: 'ไม่พบบทละคร' });
    const plans = req.body?.plans && typeof req.body.plans === 'object' ? req.body.plans : {};
    const shots = req.body?.shots && typeof req.body.shots === 'object' ? req.body.shots : {};
    const ambs = req.body?.amb && typeof req.body.amb === 'object' ? req.body.amb : {};   // { subId: { text?, lvl? } | null }
    const sfxs = req.body?.sfx && typeof req.body.sfx === 'object' ? req.body.sfx : {};   // { lineId: "EN sound" }
    // 🚶 ช็อตเชื่อมฉาก (ต้นฉากย่อย) { subId: { on, th, img, mo, who[], sec } | null } · งานภาพ/คลิปเก็บโดย /api/comfy/bridge
    const bridges = req.body?.bridge && typeof req.body.bridge === 'object' ? req.body.bridge : {};
    // 🎭 เข้าเฟรมรวม: { lineId: true|false } = บรรทัดนี้ + บรรทัดถัดไป ถ่ายเป็นภาพ 2 คนในเฟรมเดียว
    const twos = req.body?.two && typeof req.body.two === 'object' ? req.body.two : {};
    // 🔄 เริ่มฉากย่อยใหม่: { subId: true } = ล้างคลิป/ภาพที่ลองของทุกบรรทัด + พรอมต์ช็อตกลับเป็นรออนุมัติ (เก็บข้อความพรอมต์ไว้) · ไฟล์งานเดิมไม่ลบ
    const resets = req.body?.reset && typeof req.body.reset === 'object' ? req.body.reset : {};
    // ✅ ฉากย่อยผ่านแล้ว (ล็อก): { subId: true|false } · ล็อกแล้วห้ามสร้างภาพ/คลิปทับ และใช้ใน "ต่อเฉพาะฉากที่ผ่าน"
    const passes = req.body?.pass && typeof req.body.pass === 'object' ? req.body.pass : {};
    // 👗 ชุดต่อฉาก: { sceneId: { castId: { en, th, wid, by } | null } | null } · en ส่งตรงไปพรอมต์ ไม่กรองคำ (ตัดแค่ความยาว/อักขระควบคุม)
    const outfits = req.body?.outfits && typeof req.body.outfits === 'object' ? req.body.outfits : {};
    const data = cur.data || {}; let n = 0;
    const raw = (v, m) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, m);
    for (const E of data.eps || []) for (const S of E.scenes || []) {
      if (!Object.prototype.hasOwnProperty.call(outfits, S.id)) continue;
      const x = outfits[S.id]; n++;
      if (!x || typeof x !== 'object') { delete S.outfits; continue; }
      const cur2 = S.outfits && typeof S.outfits === 'object' ? S.outfits : {};
      for (const [cid, f] of Object.entries(x).slice(0, 12)) { const k = clean(cid, 40); if (!k) continue;
        if (!f || typeof f !== 'object' || !raw(f.en, 400)) delete cur2[k];
        else cur2[k] = { en: raw(f.en, 400), th: raw(f.th, 60), wid: raw(f.wid, 20), by: f.by === 'me' ? 'me' : 'ai', at: Date.now() }; }
      if (Object.keys(cur2).length) S.outfits = cur2; else delete S.outfits;
    }
    for (const E of data.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) if (resets[B.id] && B.pass && passes[B.id] !== false) return res.status(409).json({ error: 'ฉากย่อยนี้ผ่านแล้ว (ล็อกไว้) · ปลดล็อกก่อนล้าง' });
    for (const E of data.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) {
      if (Object.prototype.hasOwnProperty.call(ambs, B.id)) {
        const x = ambs[B.id]; n++;
        if (!x || typeof x !== 'object') delete B.amb;
        else { const t = x.text !== undefined ? clean(String(x.text).replace(/[\u0E00-\u0E7F]+/g, ' '), 300) : B.amb?.text || ''; const same = t === (B.amb?.text || '');
          B.amb = { text: t, ...(same && B.amb?.f ? { f: B.amb.f, at: B.amb.at } : {}), lvl: ['low', 'mid', 'high'].includes(x.lvl) ? x.lvl : B.amb?.lvl || 'mid' }; }
      }
      if (Object.prototype.hasOwnProperty.call(passes, B.id)) { n++; if (passes[B.id]) B.pass = { at: Date.now() }; else delete B.pass; }
      if (resets[B.id]) { n++; for (const L of B.lines || []) { delete L.clip; delete L.shotTry; } if (B.shots) B.shots = { ...B.shots, ok: false, at: Date.now(), lat: {} }; if (B.bridge) { delete B.bridge.shot; delete B.bridge.clip; delete B.bridge.tries; } }
      if (Object.prototype.hasOwnProperty.call(bridges, B.id)) {
        const x = bridges[B.id]; n++;
        if (!x || typeof x !== 'object') delete B.bridge;
        else { const keep = B.bridge || {}; const img = clean(x.img ?? keep.img ?? '', 900); const mo = clean(x.mo ?? keep.mo ?? '', 600);
          B.bridge = { on: x.on === undefined ? keep.on !== false : !!x.on, th: clean(x.th ?? keep.th ?? '', 300), img, mo,
            who: (Array.isArray(x.who) ? x.who : keep.who || []).slice(0, 2).map((v) => clean(v, 40)).filter(Boolean),
            sec: Math.max(1.5, Math.min(6, Number(x.sec ?? keep.sec) || 3)),
            // ภาพ/คลิปเดิมใช้ต่อได้ถ้าพรอมต์ภาพไม่เปลี่ยน
            ...(img === keep.img && keep.shot ? { shot: keep.shot } : {}), ...(img === keep.img && mo === keep.mo && keep.clip ? { clip: keep.clip } : {}) }; }
      }
      for (const L of B.lines || []) if (Object.prototype.hasOwnProperty.call(twos, L.id)) { n++; if (twos[L.id]) L.two = true; else delete L.two; }
      for (const L of B.lines || []) if (Object.prototype.hasOwnProperty.call(sfxs, L.id)) { n++; const t = clean(String(sfxs[L.id] || '').replace(/[\u0E00-\u0E7F]+/g, ' '), 160); if (t) L.sfx = t; else delete L.sfx; }
      if (Object.prototype.hasOwnProperty.call(shots, B.id)) {
        const x = shots[B.id]; n++;
        if (!x || typeof x !== 'object') delete B.shots;
        else {
          // dir = 🎬 คำกำกับของพี่ต่อบรรทัด {th, en} · ไม่ส่งมา = เก็บของเดิมไว้ (บันทึกพรอมต์ช็อตแบบอื่นไม่ลบคำกำกับ)
          const dir = x.dir && typeof x.dir === 'object' ? Object.fromEntries(Object.entries(x.dir).slice(0, 80).map(([k, v]) => [clean(k, 40), { th: clean(v?.th, 300), en: clean(v?.en, 500), ...(v?.act ? { act: clean(v.act, 600) } : {}) }]).filter(([, v]) => v.th || v.en)) : (B.shots?.dir || {});
          // รอบภาพรายบรรทัด (lat): ภาพเก่าซ่อนเฉพาะบรรทัดที่พรอมต์เปลี่ยน · บรรทัดอื่นภาพยังอยู่
          // (บั๊ก 22 ธ.ค.: กำกับบรรทัดเดียว → at ใหม่ทั้งฉาก → ภาพบรรทัดอื่นที่โอเคแล้วหายหมด)
          const now = Date.now(); const prev = B.shots; const lines = Object.fromEntries(Object.entries(x.lines && typeof x.lines === 'object' ? x.lines : {}).slice(0, 80).map(([k, v]) => [clean(k, 40), String(v ?? '').slice(0, 4000)]));
          const lat = { ...(prev?.lat || {}) }; if (prev) for (const [k, v] of Object.entries(lines)) if (prev.lines?.[k] !== v) lat[k.split('#')[0]] = now;
          B.shots = { ok: !!x.ok, at: prev?.at || now, lat, lines, ...(Object.keys(dir).length ? { dir } : {}) };
        }
      }
      if (!Object.prototype.hasOwnProperty.call(plans, B.id)) continue;
      const p = plans[B.id]; n++;
      if (!p || !clean(p.text, 400)) delete B.plan; else B.plan = { text: clean(p.text, 400), ok: !!p.ok };
    }
    if (!n) return res.status(400).json({ error: 'ไม่พบฉากย่อยในบท (บทอาจถูกแก้ ลองโหลดใหม่)' });
    await q('UPDATE prompt_items SET data=$3 WHERE id=$1 AND user_id=$2', [cur.id, req.uid, data]);
    await q('UPDATE prompt_folders SET updated_at=now() WHERE id=$1', [cur.folder_id]);
    scriptTouched(req.uid, 'script');
    res.json({ ok: true, n });
  }));
  app.get('/api/plib/items/:id', auth, wrap(async (req, res) => {
    const { rows } = await q('SELECT id, folder_id, kind, title, data, created_at FROM prompt_items WHERE id=$1 AND user_id=$2', [req.params.id, req.uid]);
    if (!rows[0]) return res.status(404).json({ error: 'ไม่พบรายการ' });
    res.json(rows[0]);
  }));
  app.delete('/api/plib/items/:id', auth, wrap(async (req, res) => {
    const del = (await q('DELETE FROM prompt_items WHERE id=$1 AND user_id=$2 RETURNING kind', [req.params.id, req.uid])).rows[0];
    scriptTouched(req.uid, del?.kind);
    res.json({ ok: true });
  }));
}
