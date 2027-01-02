'use strict';
// Mc Rich — หน้าเว็บแอป
const app = document.getElementById('app');
const $ = (s) => app.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('th-TH');
let ME = null;
let CFG = { line: false, google: false };

async function api(path, opt = {}) {
  const init = { method: opt.method || 'GET', credentials: 'same-origin', headers: {} };
  if (opt.body instanceof FormData) init.body = opt.body;
  else if (opt.body) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
  // Safari/iOS: ครั้งแรกหลังเปิดแอปจากพื้นหลังมักได้ "Load failed" (การเชื่อมต่อเก่าถูกตัด) → ลองใหม่อัตโนมัติ (เฉพาะ GET ไม่ให้สร้างงาน/ตัดดาวซ้ำ)
  const safe = init.method === 'GET';
  let r;
  for (let i = 0; ; i++) {
    try {
      r = await fetch(path, init);
      if (safe && [502, 503, 504].includes(r.status) && i < 2) throw Object.assign(new Error('gw'), { retry: true });
      break;
    } catch (e) {
      if (!safe || i >= 2) throw new Error(/load failed|failed to fetch|network/i.test(e.message) ? 'เชื่อมต่อไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่' : e.message);
      await new Promise((ok) => setTimeout(ok, i ? 1200 : 400));
    }
  }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { ME = null; go('login'); throw new Error('login'); }
  if (!r.ok) throw new Error(j.error || 'ระบบขัดข้อง');
  return j;
}
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2400);
}
const go = (r) => { if (location.hash !== '#' + r) location.hash = r; else route(); };

const ICON = {
  chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="flex:none;color:var(--muted)"><path d="M9 5l7 7-7 7"/></svg>',
  play: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  send: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  star: '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="#C6FF36"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l9-7 9 7v9H3z"/></svg>',
  works: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/></svg>',
  plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  chat: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  line: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 3.9 3.5 7.2 8.3 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.5 1.1-.4 5.9-3.5 8-6C21.4 14.3 22 12.7 22 11c0-4.4-4.5-8-10-8z" fill="#fff"/></svg>',
  google: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853"/><path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z" fill="#FBBC05"/><path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.3 3-4.1 5.6-4.1z" fill="#EA4335"/></svg>',
};

const topbar = (title, back) => `<header class="top">
  ${back ? `<div class="row" style="gap:4px"><a class="back" href="#${back}" aria-label="ย้อนกลับ">${ICON.back}</a><h1 style="font-size:18px">${esc(title)}</h1></div>`
    : `<a class="brand" href="#home" style="text-decoration:none;color:var(--fg)" aria-label="Mc Rich หน้าหลัก">${RICH('head', 34)}<span>Mc <em>Rich</em></span></a>`}
  ${ME ? `<a class="pill num" href="#stars">${ICON.star}${num(ME.stars)} ดาว</a>` : ''}
</header>`;
const nav = (cur) => `<nav class="tab" aria-label="เมนูหลัก"><div class="in">
  <a href="#home" ${cur === 'home' ? 'aria-current="page"' : ''}>${ICON.home}หน้าหลัก</a>
  <a href="#works" ${cur === 'works' ? 'aria-current="page"' : ''}>${ICON.works}ผลงาน</a>
  <a href="#create" aria-label="สร้างผลงาน" ${cur === 'create' ? 'aria-current="page"' : ''}><span class="plus">${ICON.plus}</span>สร้าง</a>
  <a href="#chat" ${cur === 'chat' ? 'aria-current="page"' : ''}>${RICH('head', 24, 'navbot')}แชท</a>
  <a href="#profile" ${cur === 'profile' ? 'aria-current="page"' : ''}>${ICON.user}โปรไฟล์</a>
</div></nav>`;

// ---------- Rich Robot (มาสคอต) · ตัวละครเดียวกันทุกหน้า ต่างกันแค่ท่าทาง ----------
// head: หัว (โลโก้/อวตาร) · wave: ทักทาย · think: กำลังคิด · cheer: สำเร็จ · create: ชู + สร้าง · empty: ว่าง/ยังไม่มีข้อมูล
const RICH_DEFS = `<defs>
  <radialGradient id="rgShell" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".62" stop-color="#EEF0F3"/><stop offset="1" stop-color="#BFC4CC"/></radialGradient>
  <radialGradient id="rgVisor" cx="45%" cy="30%" r="85%"><stop offset="0" stop-color="#2C3037"/><stop offset=".7" stop-color="#0D0F12"/><stop offset="1" stop-color="#050607"/></radialGradient>
  <radialGradient id="rgLime" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#E9FF9E"/><stop offset=".55" stop-color="#C6FF36"/><stop offset="1" stop-color="#7FB80F"/></radialGradient>
  <filter id="rgGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;
function richFace(mood) {
  const e = { happy: '<path d="M70 98q9-11 18 0M112 98q9-11 18 0" />', open: '<ellipse cx="79" cy="95" rx="7" ry="9" fill="#C6FF36" stroke="none" class="rb-eye"/><ellipse cx="121" cy="95" rx="7" ry="9" fill="#C6FF36" stroke="none" class="rb-eye"/>',
    wink: '<path d="M70 98q9-11 18 0"/><ellipse cx="121" cy="95" rx="7" ry="9" fill="#C6FF36" stroke="none" class="rb-eye"/>',
    think: '<ellipse cx="84" cy="90" rx="6.5" ry="8" fill="#C6FF36" stroke="none" class="rb-eye"/><ellipse cx="124" cy="90" rx="6.5" ry="8" fill="#C6FF36" stroke="none" class="rb-eye"/>',
    calm: '<path d="M71 96h16M113 96h16"/>' }[mood] || '';
  const mouth = mood === 'think' ? '<path d="M94 118q6 3 12 0"/>' : mood === 'calm' ? '<path d="M93 116q7 4 14 0"/>' : '<path d="M88 113q12 11 24 0"/>';
  return `<g fill="none" stroke="#C6FF36" stroke-width="5" stroke-linecap="round" filter="url(#rgGlow)">${e}${mouth}</g>`;
}
function richHead(mood) {
  return `<g class="rb-head"><line x1="100" y1="40" x2="100" y2="18" stroke="#2A2D33" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="15" r="9" fill="url(#rgShell)"/>
    <rect x="22" y="72" width="22" height="46" rx="11" fill="#2A2D33"/><rect x="156" y="72" width="22" height="46" rx="11" fill="#2A2D33"/>
    <rect x="25" y="80" width="6" height="30" rx="3" fill="#C6FF36" filter="url(#rgGlow)"/><rect x="169" y="80" width="6" height="30" rx="3" fill="#C6FF36" filter="url(#rgGlow)"/>
    <rect x="34" y="38" width="132" height="112" rx="52" fill="url(#rgShell)"/>
    <rect x="50" y="58" width="100" height="76" rx="36" fill="url(#rgVisor)"/>
    <path d="M62 70q16-9 40-8" stroke="rgba(255,255,255,.22)" stroke-width="5" stroke-linecap="round" fill="none"/>
    ${richFace(mood)}</g>`;
}
// ตัวโหลด: โลโก้แอปเต้นเบาๆ ให้รู้ว่ากำลังโหลด (sm = ในการ์ด)
function LOAD(text = 'กำลังโหลด…', sm = false) {
  return `<div class="loader${sm ? ' sm' : ''}" role="status"><span class="ld-logo">${RICH('head', sm ? 28 : 64)}</span>${sm ? '' : '<span class="brand ld-word">Mc <em>Rich</em></span>'}<span class="muted">${text}</span></div>`;
}
function RICH(pose = 'wave', size = 96, cls = '') {
  if (pose === 'head') return `<svg class="rich ${cls}" width="${size}" height="${size}" viewBox="14 0 172 160" aria-hidden="true">${RICH_DEFS}${richHead('happy')}</svg>`;
  const mood = { wave: 'happy', think: 'think', cheer: 'wink', create: 'happy', empty: 'calm' }[pose] || 'happy';
  const body = `<ellipse cx="100" cy="246" rx="44" ry="7" fill="rgba(0,0,0,.35)"/>
    <rect x="62" y="150" width="76" height="72" rx="30" fill="url(#rgShell)"/><circle cx="100" cy="180" r="9" fill="url(#rgLime)" filter="url(#rgGlow)"/>
    <rect x="72" y="214" width="20" height="26" rx="10" fill="url(#rgShell)"/><rect x="108" y="214" width="20" height="26" rx="10" fill="url(#rgShell)"/>`;
  const arm = (x, y, rot, extra = '') => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-9" y="0" width="18" height="44" rx="9" fill="url(#rgShell)"/><circle cx="0" cy="48" r="12" fill="url(#rgShell)"/>${extra}</g>`;
  const arms = {
    wave: arm(66, 160, 28) + `<g class="rb-wave">${arm(136, 160, -150)}</g>`,
    think: arm(66, 160, 28) + arm(132, 162, 150, ''),
    cheer: arm(64, 160, 150) + arm(136, 160, -150, '<rect x="-4" y="54" width="8" height="16" rx="4" fill="url(#rgShell)"/>'),
    create: arm(66, 160, 28) + arm(136, 160, -125) + `<g class="rb-plus" transform="translate(168 118)"><circle r="24" fill="url(#rgLime)" filter="url(#rgGlow)"/><path d="M0-11v22M-11 0h22" stroke="#121316" stroke-width="6" stroke-linecap="round"/></g>`,
    empty: arm(66, 160, 20) + arm(134, 160, -20),
  }[pose] || '';
  const bubble = pose === 'think' ? `<g class="rb-dots" transform="translate(150 22)"><rect x="-6" y="-14" width="52" height="28" rx="14" fill="#202127" stroke="#30323B"/><circle cx="8" cy="0" r="4" fill="#C6FF36"/><circle cx="20" cy="0" r="4" fill="#C6FF36"/><circle cx="32" cy="0" r="4" fill="#C6FF36"/></g>` : '';
  return `<svg class="rich rich-${pose} ${cls}" width="${size}" height="${Math.round(size * 1.25)}" viewBox="0 0 200 250" aria-hidden="true">${RICH_DEFS}<g class="rb-bob">${body}${arms}${richHead(mood)}</g>${bubble}</svg>`;
}
const richState = (pose, title, sub = '', action = '') => `<div class="rstate">${RICH(pose, 120)}<h2>${title}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}${action}</div>`;

// ---------- ความสนใจ ----------
const INTEREST_GROUPS = [
  ['goals', 'ใช้ Mc Rich ทำอะไร', ['ขายของตัวเอง', 'Affiliate', 'โปรโมตร้าน', 'ทำคอนเทนต์']],
  ['categories', 'หมวดสินค้า / ธุรกิจ', ['อาหาร ขนม', 'ความงาม', 'แฟชั่น', 'ของใช้ในบ้าน', 'แม่และเด็ก', 'ไอที แก็ดเจ็ต', 'สุขภาพ', 'ท่องเที่ยว ที่พัก', 'อสังหาฯ', 'ประกัน การเงิน']],
  ['styles', 'สไตล์คลิปที่ชอบ', ['เปิดกล่อง / สุ่ม', 'ละครตลก', 'สยองขวัญ', 'ย้อนยุค', 'รีวิวเห็นหน้า', 'มินิมอล', 'ASMR', 'ความรู้ วิชาการ']],
  ['platforms', 'โพสต์ลงที่ไหน', ['TikTok', 'Facebook', 'Instagram', 'Shopee', 'YouTube', 'LINE']],
];
function interestsView(mode) {
  const cur = ME.interests || {};
  const first = mode === 'onboard';
  app.innerHTML = `${first ? '' : topbar('ความสนใจ', 'profile')}
  <main style="padding-bottom:${first ? '24px' : '110px'}">
    ${first ? `<div style="display:flex;flex-direction:column;gap:8px;padding-top:calc(env(safe-area-inset-top) + 12px)">
      <span class="muted" style="font-weight:600">ตั้งค่าครั้งแรก · ใช้เวลา 30 วินาที</span>
      <h1>สวัสดี ${esc(ME.name)} คุณสนใจอะไรบ้าง?</h1>
      <p class="muted" style="font-size:14px">เราจะคัดคลิปไวรัลและสไตล์งานที่ตรงกับคุณมาไว้หน้าหลัก แก้ได้ภายหลังในโปรไฟล์</p></div>` : '<p class="muted">ใช้คัดไวรัลและสไตล์งานให้ตรงกับคุณ</p>'}
    ${INTEREST_GROUPS.map(([k, t, items]) => `<section style="display:flex;flex-direction:column;gap:10px">
      <h2>${t}</h2><div class="chips" role="group" aria-label="${t}">
      ${items.map((v) => `<button type="button" class="chip" data-g="${k}" data-v="${esc(v)}" aria-pressed="${(cur[k] || []).includes(v)}">${esc(v)}</button>`).join('')}
      </div></section>`).join('')}
    <button type="button" class="btn" id="save">${first ? 'เริ่มใช้งาน · ดูไวรัลที่ตรงกับฉัน' : 'บันทึก'}</button>
    ${first ? '<button type="button" class="btn ghost" id="skip">ข้ามไปก่อน</button>' : ''}
  </main>${first ? '' : nav('profile')}`;
  app.querySelectorAll('.chip').forEach((b) => b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')));
  const save = async () => {
    const body = {};
    INTEREST_GROUPS.forEach(([k]) => { body[k] = [...app.querySelectorAll(`.chip[data-g="${k}"][aria-pressed="true"]`)].map((b) => b.dataset.v); });
    ME = await api('api/profile/interests', { method: 'PUT', body });
    toast('บันทึกแล้ว'); go(first ? 'home' : 'profile');
  };
  $('#save').onclick = () => save().catch((e) => toast(e.message));
  if (first) $('#skip').onclick = () => api('api/profile/interests', { method: 'PUT', body: {} }).then((m) => { ME = m; go('home'); });
}

// ---------- หน้าต่างๆ ----------
function loginView(err) {
  const msg = { notready: 'ช่องทางนี้ยังไม่เปิดใช้งาน', state: 'หมดเวลา ลองกดเข้าสู่ระบบใหม่', fail: 'เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง' }[err];
  app.innerHTML = `<div class="login">
    <div class="brand" style="font-size:22px">${RICH('head', 42)}<span>Mc <em>Rich</em></span></div>
    <div style="display:flex;justify-content:center;margin-top:4px">${RICH('wave', 150)}</div>
    <div style="display:flex;flex-direction:column;gap:12px">
      <h1 style="font-size:31px">ภาพและคลิปขายของ<br>ทำเสร็จในแอปเดียว</h1>
      <p style="color:var(--muted2)">โปสเตอร์ เมนู คลิปเปิดกล่อง ละครสั้น รีวิวด้วยอวตาร พร้อมแคปชั่น แล้วโพสต์ลงเพจ IG TikTok ได้เลย</p>
    </div>
    <div class="grid3"><div class="stat"><b>10</b><span class="muted">ภาพฟรีเมื่อสมัคร</span></div><div class="stat"><b>20</b><span class="muted">ดาวต้อนรับ</span></div><div class="stat"><b>+1</b><span class="muted">ภาพฟรีทุกวัน</span></div></div>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:12px">
      ${msg ? `<p role="alert" style="background:var(--bad-bg);color:var(--bad);border-radius:12px;padding:10px 12px">${msg}</p>` : ''}
      <a class="btn line" href="auth/line" ${CFG.line ? '' : 'aria-disabled="true"'}>${ICON.line}เข้าสู่ระบบด้วย LINE</a>
      <a class="btn google" href="auth/google" ${CFG.google ? '' : 'aria-disabled="true"'}>${ICON.google}เข้าสู่ระบบด้วย Google</a>
      ${!CFG.line && !CFG.google ? '<p class="muted" style="text-align:center">ระบบล็อกอินกำลังตั้งค่า</p>' : ''}
      <p class="muted" style="text-align:center">เข้าใช้งานถือว่ายอมรับ <a href="terms">เงื่อนไขการใช้</a> <a href="privacy">นโยบายความเป็นส่วนตัว</a> และ <a href="refund">การคืนเงิน</a></p>
    </div></div>`;
}

async function homeView() {
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'อรุณสวัสดิ์' : hour < 17 ? 'สวัสดี' : 'สวัสดีตอนเย็น';
  const promo = !ME.brand?.shopName
    ? `<a class="promo" href="#brand">${RICH('create', 40)}<span><b>ตั้งชุดแบรนด์ครั้งเดียว</b><small class="muted">ทุกผลงานจะใส่ชื่อร้าน โลโก้ และสีของคุณ</small></span>${ICON.chev}</a>`
    : `<a class="promo" href="#profile">${RICH('cheer', 40)}<span><b>ชวนเพื่อน รับ 20 ดาว</b><small class="muted">โค้ดของคุณ ${esc(ME.referralCode)}</small></span>${ICON.chev}</a>`;
  app.innerHTML = `${topbar()}<main>
    <section id="ppHome" style="display:flex;flex-direction:column;gap:10px"></section>
    <section class="hero2">
      <div class="hello"><div><span class="muted" style="font-size:14px">${greet} ${esc(ME.name)}</span><h1>วันนี้สร้างอะไรดี?</h1></div>${RICH('wave', 104)}</div>
      <a class="btn cta" href="#create?new=1">${ICON.plus}สร้างผลงานใหม่</a>
      <div class="quota"><span>ภาพฟรีวันนี้ <b>${ME.freeImages.today}</b></span><span>ภาพฟรีต้อนรับ <b>${ME.freeImages.welcome}/10</b></span></div>
    </section>
    <section id="vBox" style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><h2>คลิปไวรัลแนะนำ</h2></div>${LOAD()}</section>
    <section style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><h2 id="th">แนวงานฮิต</h2><a href="#interests">ปรับความสนใจ</a></div>
      <div class="grid3" id="trends">${LOAD()}</div></section>
    <a class="promo" href="#prompts">${RICH('think', 40)}<span><b>Prompt Studio</b><small class="muted">อัปภาพฉาก → ได้พรอมต์ครบชุดไปผลิตต่อ · พรอมต์ตัวละคร</small></span>${ICON.chev}</a>
    ${promo}
  </main>${nav('home')}`;
  api('api/trends').then((t) => {
    $('#th').textContent = t.personalized ? 'แนวงานฮิต ตรงกับคุณ' : 'แนวงานฮิต';
    $('#trends').innerHTML = t.items.map((x) => `<button type="button" class="trend" data-trend="${x.id}" style="background:none;border:0;padding:0;font:inherit;text-align:left;cursor:pointer">
      <div class="thumb" style="background:${esc(x.color)}${x.sample?.poster ? ` url('${x.sample.poster}') center/cover` : ''};position:relative">${x.sample?.kind === 'video' ? '<span style="position:absolute;right:6px;top:6px;background:rgba(0,0,0,.6);border-radius:999px;padding:2px 7px;font-size:11px">▶ ตัวอย่าง</span>' : ''}${x.badge ? `<span style="background:rgba(0,0,0,.55);border-radius:999px;padding:2px 8px">${esc(x.badge)}</span>` : ''}</div>
      <b style="font-size:13px;line-height:1.3">${esc(x.title)}</b><span class="muted">${esc(x.price)}</span></button>`).join('');
    app.querySelectorAll('[data-trend]').forEach((b) => b.onclick = () => trendSheet(t.items.find((x) => String(x.id) === b.dataset.trend)));
  }).catch((e) => { if (e.message !== 'login' && $('#trends')) $('#trends').innerHTML = `<p class="muted">${esc(e.message)}</p>`; });
  ppHomeCard($('#ppHome')).catch(() => { const el = $('#ppHome'); if (el) el.innerHTML = ''; });
  viralBox($('#vBox'), { home: true }).catch((e) => { if (e.message !== 'login' && $('#vBox')) $('#vBox').innerHTML = ''; });
}
const PF = { tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', instagram: 'IG', web: 'คลิป' };
const views = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : n ? String(n) : '');
const clipCard = (x) => `<button type="button" class="vcard" data-open="${x.id}"><span class="ph">${x.thumb ? `<img src="${x.thumb}" alt="" loading="lazy">` : ''}
  <span class="pf">${x.pinned ? '⭐ ' : ''}${PF[x.platform] || 'คลิป'}</span>${x.views ? `<span class="vw">▶ ${views(x.views)}</span>` : x.likes ? `<span class="vw">♥ ${views(x.likes)}</span>` : ''}</span>
  <b>${esc(x.title)}</b><span class="muted" style="font-size:12px">${esc(x.channel)}</span></button>`;
function makeFromViral(x) {
  const i = x?.idea; if (!i) return toast('ไอเดียกำลังมา ลองใหม่อีกสักพัก');
  openDraft({ kind: i.kind, style: i.style, goal: (ME.interests?.goals || []).includes('Affiliate') ? 'aff' : 'sell', product: ME.brand?.shopName ? '' : i.product,
    headline: i.kind === 'image' ? i.hook : '', hookText: i.kind === 'video' ? i.hook : '', details: `เกาะกระแส "${x.title}": ${i.angle}${i.kind === 'video' ? ` · ฮุกเปิดคลิป: ${i.hook}` : ''}` });
}
const prefPf = () => { try { return localStorage.getItem('mr_vpf') || ''; } catch { return ''; } };
const savePf = (v) => { try { localStorage.setItem('mr_vpf', v); } catch {} };
const trendRow = (x, i) => `<button type="button" class="tcard" data-open="${x.id}" style="width:auto;flex-direction:row;align-items:center;gap:12px">
  ${x.thumb ? `<img src="${x.thumb}" alt="" loading="lazy" style="width:64px;height:64px;aspect-ratio:1;flex:none">` : ''}
  <span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="rk">#${i + 1}${x.traffic ? ` · ค้นหา ${esc(x.traffic)}` : ''}</span>
  <span class="tt">${esc(x.title)}</span>${x.idea?.hook ? `<span class="hk">💡 ${esc(x.idea.hook)}</span>` : ''}</span></button>`;
// กล่องไวรัล: แท็บแพลตฟอร์ม + ชิปเฉพาะสไตล์ของผู้ใช้ (ใช้ทั้งหน้าแรกและหน้าคลิปไวรัล)
async function viralBox(el, o = {}) {
  const st = { pf: o.pf || prefPf(), g: o.g || 'mine', sort: o.sort || 'hot', page: 0, items: [], retry: 0 };
  const limit = o.home ? 6 : 24;
  async function load(reset) {
    if (reset) { st.page = 0; st.items = []; }
    const d = await api(`api/viral/clips?platform=${encodeURIComponent(st.pf)}&group=${encodeURIComponent(st.g)}&sort=${st.sort}&page=${st.page}&limit=${limit}`);
    if (!el.isConnected) return;
    st.pf = d.platform; st.items = [...st.items, ...d.items];
    const google = st.pf === 'google';
    const tab = (t) => `<button type="button" class="chip" data-vpf="${t.key}" aria-pressed="${t.key === st.pf}" style="white-space:nowrap;flex:none">${esc(t.label)}</button>`;
    const chip = (k, label) => `<button type="button" class="chip" data-vg="${k}" aria-pressed="${st.g === k}" style="white-space:nowrap;flex:none;min-height:32px;padding:4px 12px;font-size:13px">${label}</button>`;
    el.innerHTML = `${o.home ? `<div class="sec-h"><h2>คลิปไวรัลแนะนำ</h2><a href="#viral?pf=${st.pf}&g=${st.g}">ดูทั้งหมด</a></div>` : ''}
      <div class="hs" role="tablist" aria-label="แพลตฟอร์ม" style="padding-bottom:0">${d.tabs.map(tab).join('')}</div>
      ${d.myChips.length ? `<div class="hs" style="padding-bottom:0">${d.myChips.length > 1 ? chip('mine', '✨ ทุกสไตล์ของฉัน') : ''}${d.myChips.map((c) => chip(c.key, `${c.emoji} ${esc(c.label)}`)).join('')}</div>` : ''}
      ${d.fallback ? '<span class="muted" style="font-size:13px">สไตล์นี้กำลังอัปเดต · ระหว่างนี้ดูคลิปมาแรงบนแพลตฟอร์มนี้ไปก่อน</span>' : ''}
      ${d.needStyles ? '<a class="card" href="#interests" style="text-decoration:none;color:var(--fg);padding:12px"><b>เลือกสไตล์ของคุณก่อน</b><span class="muted" style="font-size:13px">ตั้งหมวดสินค้าและสไตล์คลิป ระบบจะคัดเฉพาะไวรัลที่ตรงกับคุณ</span></a>' : ''}
      ${google && d.general && st.items.length ? '<span class="muted" style="font-size:13px">ยังไม่มีกระแสตรงสไตล์คุณวันนี้ · นี่คือกระแสยอดนิยมในไทย</span>' : ''}
      ${!o.home && !google ? `<div class="row" style="gap:8px">${['hot', 'new'].map((k) => `<button type="button" class="chip" data-vs="${k}" aria-pressed="${st.sort === k}" style="min-height:32px;padding:4px 12px;font-size:13px">${k === 'hot' ? '🔥 มาแรง' : '🆕 ใหม่สุด'}</button>`).join('')}</div>` : ''}
      <div class="vgrid" style="display:grid;grid-template-columns:${google ? '1fr' : `repeat(auto-fill,minmax(${o.home ? 104 : 150}px,1fr))`};gap:12px 10px">
        ${st.items.length ? st.items.map((x, i) => (google ? trendRow(x, i) : clipCard(x).replace('class="vcard"', 'class="vcard" style="width:auto"'))).join('')
          : `<div style="grid-column:1/-1">${richState(d.filling ? 'think' : 'empty', d.filling ? 'ริชกำลังหาคลิปให้' : 'ยังไม่มีคลิปในสไตล์นี้', d.filling ? 'อีกสักครู่จะขึ้นเอง' : `ลองแพลตฟอร์มอื่น หรือกลับมาใหม่อีกสักพัก`)}</div>`}</div>
      ${!o.home && st.items.length < d.total ? '<button type="button" class="btn dark" data-vmore>ดูเพิ่ม</button>' : ''}`;
    el.querySelectorAll('[data-vpf]').forEach((b) => b.onclick = () => { st.retry = 0; st.pf = b.dataset.vpf; savePf(st.pf); load(true).catch((e) => toast(e.message)); });
    el.querySelectorAll('[data-vg]').forEach((b) => b.onclick = () => { st.retry = 0; st.g = b.dataset.vg; load(true).catch((e) => toast(e.message)); });
    el.querySelectorAll('[data-vs]').forEach((b) => b.onclick = () => { st.sort = b.dataset.vs; load(true).catch((e) => toast(e.message)); });
    const more = el.querySelector('[data-vmore]'); if (more) more.onclick = () => { st.page++; load(false).catch((e) => toast(e.message)); };
    el.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => viralSheet(st.items.find((x) => String(x.id) === b.dataset.open), makeFromViral));
    if (!o.home) history.replaceState(null, '', `#viral?pf=${st.pf}&g=${st.g}`);
    clearTimeout(st.t);
    if (d.filling && st.retry < 4) { const key = `${st.pf}|${st.g}`; st.t = setTimeout(() => { if (el.isConnected && `${st.pf}|${st.g}` === key) { st.retry++; load(true).catch(() => {}); } }, 25000); } else if (!d.filling) st.retry = 0;
  }
  await load(true);
}
async function viralView(qs) {
  const ps = new URLSearchParams(qs || '');
  app.innerHTML = `${topbar('คลิปไวรัลแนะนำ', 'home')}<main><section id="vAll" style="display:flex;flex-direction:column;gap:12px">${LOAD()}</section></main>${nav('home')}`;
  if (ps.get('pf')) savePf(ps.get('pf'));
  await viralBox($('#vAll'), { pf: ps.get('pf') || '', g: ps.get('g') || 'mine' });
}
function sampleSheet(src, kind, label) {
  if (!src) return;
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="ตัวอย่าง ${esc(label)}"><span class="grab" aria-hidden="true"></span>
    ${kind === 'video' ? `<video src="${src}" autoplay loop playsinline controls style="width:100%;max-height:66vh;border-radius:14px;background:#000"></video>`
      : `<img src="${src}" alt="ตัวอย่าง ${esc(label)}" style="width:100%;max-height:66vh;object-fit:contain;border-radius:14px;background:var(--s2)">`}
    <b style="font-size:18px">${esc(label)}</b><span class="muted">ตัวอย่างที่สร้างด้วย Mc Rich · ผลงานของคุณจะใช้สินค้า/ข้อมูลของคุณเอง</span>
    <button type="button" class="btn" id="scl">ปิด</button></div>`;
  const close = () => { bg.remove(); window.removeEventListener('hashchange', close); };
  bg.onclick = (e) => { if (e.target === bg) close(); };
  window.addEventListener('hashchange', close);
  document.body.appendChild(bg);
  bg.querySelector('#scl').onclick = close;
}
function trendSheet(x) {
  if (!x) return;
  const go_ = () => go(`create?style=${encodeURIComponent(x.style)}&kind=${encodeURIComponent(x.kind)}`);
  if (!x.sample) return go_();
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(x.title)}"><span class="grab" aria-hidden="true"></span>
    ${x.sample.kind === 'video' ? `<video src="${x.sample.src}" poster="${x.sample.poster}" autoplay muted loop playsinline controls style="width:100%;max-height:62vh;border-radius:14px;background:#000"></video>`
      : `<img src="${x.sample.src}" alt="ตัวอย่าง ${esc(x.title)}" style="width:100%;max-height:62vh;object-fit:contain;border-radius:14px;background:var(--s2)">`}
    <b style="font-size:19px">${esc(x.title)}</b><span class="muted">ตัวอย่างที่สร้างด้วย Mc Rich · ${esc(x.price)} · ใส่สินค้าของคุณแทนได้เลย</span>
    <button type="button" class="btn" id="tmk">สร้างแบบนี้</button><button type="button" class="btn ghost" id="tcl">ปิด</button></div>`;
  const close = () => { bg.remove(); window.removeEventListener('hashchange', close); };
  bg.onclick = (e) => { if (e.target === bg) close(); };
  document.body.appendChild(bg);
  bg.querySelector('#tcl').onclick = close;
  bg.querySelector('#tmk').onclick = () => { close(); go_(); };
  window.addEventListener('hashchange', close);
}
function viralSheet(x, make) {
  if (!x) return;
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  const i = x.idea;
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(x.title)}"><span class="grab" aria-hidden="true"></span>
    ${x.thumb ? `<img src="${x.thumb}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:14px">` : ''}
    <b style="font-size:19px;line-height:1.35">${esc(x.title)}</b>
    <span class="muted">${x.source === 'gtrends' ? `🔥 คำค้นหามาแรง${x.traffic ? ` · ${esc(x.traffic)} ครั้ง` : ''}` : `🎬 ${PF[x.platform] || ''}${x.channel ? ' · ' + esc(x.channel) : ''}${x.views ? ` · ▶ ${views(x.views)}` : ''}${x.likes ? ` · ♥ ${views(x.likes)}` : ''}`}</span>
    ${i?.summary ? `<p style="margin:0;color:var(--muted2)">${esc(i.summary)}</p>` : ''}
    ${x.news ? `<a href="${esc(x.news.url)}" target="_blank" rel="noopener" class="card" style="text-decoration:none;color:var(--fg);padding:10px"><span style="font-size:14px">${esc(x.news.title)}</span><span class="muted" style="font-size:12px">${esc(x.news.source || 'ข่าว')} ↗</span></a>` : ''}
    ${i ? `<section class="card" style="background:var(--acc-card);border-color:var(--acc-line)"><b>${esc(i.emoji)} ไอเดียเกาะกระแส · ${esc(i.label)}</b>
      <span style="font-size:17px;font-weight:700">"${esc(i.hook)}"</span><span class="muted">${esc(i.angle)}</span>
      ${i.product ? `<span class="muted" style="font-size:13px">เหมาะกับ: ${esc(i.product)}</span>` : ''}</section>` : '<span class="muted">AI กำลังคิดไอเดียสำหรับกระแสนี้…</span>'}
    <span class="muted" style="font-size:12px">เกาะกระแสอย่างสร้างสรรค์ ไม่อ้างว่าเกี่ยวข้องกับคนดังหรือแบรนด์ในข่าว และตรวจข้อมูลก่อนโพสต์</span>
    <div class="grid2"><a class="btn dark" href="${esc(x.url)}" target="_blank" rel="noopener">ดูต้นทาง ↗</a><button type="button" class="btn" id="vmk" ${i ? '' : 'disabled'}>ทำคอนเทนต์นี้</button></div>
    <button type="button" class="btn ghost" id="vcl">ปิด</button></div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', esc_); window.removeEventListener('hashchange', close); };
  const esc_ = (e) => { if (e.key === 'Escape') close(); };
  bg.onclick = (e) => { if (e.target === bg) close(); };
  document.body.appendChild(bg);
  bg.querySelector('#vcl').onclick = close;
  bg.querySelector('#vmk').onclick = () => { close(); make(x); };
  document.addEventListener('keydown', esc_);
  window.addEventListener('hashchange', close);
  bg.querySelector('#vmk').focus();
}

const soon = (cur, title, text) => {
  app.innerHTML = `${topbar()}<main><div class="soon card"><span class="badge b-lime">กำลังเปิดเร็วๆ นี้</span><h2>${title}</h2><p class="muted" style="font-size:14px">${text}</p></div></main>${nav(cur)}`;
};

function profileView(qs) {
  const dq = new URLSearchParams(qs || '').get('drive');
  if (dq) { toast({ ok: 'เชื่อม Google Drive แล้ว', fail: 'เชื่อม Google Drive ไม่สำเร็จ ลองใหม่', notready: 'Google Drive ยังไม่เปิดใช้' }[dq] || ''); history.replaceState(null, '', '#profile'); }
  const lq = new URLSearchParams(qs || '');
  if (lq.get('linked')) {
    const pn = lq.get('linked') === 'line' ? 'LINE' : 'Google';
    toast({ linked: `เชื่อม ${pn} แล้ว ล็อกอินทางไหนก็เข้าบัญชีนี้`, merged: `รวมบัญชี ${pn} เข้ามาแล้ว (ดาวและผลงานย้ายมาครบ)`, already: `${pn} เชื่อมกับบัญชีนี้อยู่แล้ว`, hasprovider: `บัญชีนี้มี ${pn} อีกบัญชีเชื่อมอยู่แล้ว` }[lq.get('r')] || 'เชื่อมไม่สำเร็จ');
    history.replaceState(null, '', '#profile'); fetch('api/me').then((r) => r.json()).then((m) => { if (m.id) { ME = m; } }).catch(() => {});
  }
  const provs = ME.providers || [];
  const linkCard = `<section class="card"><h2 style="font-size:16px">ช่องทางเข้าสู่ระบบ</h2><span class="muted" style="font-size:13px">เชื่อมไว้ทั้งสองทาง ล็อกอินด้วย LINE หรือ Google ก็เข้าบัญชีเดียวกัน · ถ้าเคยสมัครแยกไว้ ระบบจะรวมดาวและผลงานให้</span>
    ${[['line', 'LINE', CFG.line], ['google', 'Google', CFG.google]].map(([k, l, on]) => `<div class="row between"><span>${l}</span>${provs.includes(k) ? '<span class="badge b-ok">เชื่อมแล้ว ✓</span>' : on ? `<a class="btn sm" href="auth/${k}?link=1">เชื่อม ${l}</a>` : '<span class="muted">ยังไม่เปิดใช้</span>'}</div>`).join('')}</section>`;
  const i = ME.interests || {};
  const iSum = [...(i.goals || []), ...(i.categories || []), ...(i.styles || [])].slice(0, 5).join(' · ') || 'ยังไม่ได้เลือก';
  const inviteUrl = new URL(`r/${ME.referralCode}`, location.href.split('#')[0]).href;
  app.innerHTML = `${topbar()}<main>
    <section class="row" style="gap:12px">
      ${ME.avatar ? `<img src="${esc(ME.avatar)}" alt="" width="56" height="56" style="border-radius:18px;object-fit:cover">` : `<div class="mark" style="width:56px;height:56px;font-size:20px;border-radius:18px">${esc((ME.name || '?').slice(0, 1))}</div>`}
      <div style="min-width:0"><b style="font-size:19px">${esc(ME.name)}</b><div class="muted">รหัสสมาชิก ${esc(ME.id)} · เข้าด้วย ${esc((ME.providers || []).map((p) => (p === 'line' ? 'LINE' : 'Google')).join(', '))}</div></div>
    </section>
    <section class="hero">
      <div class="row between"><span class="muted" style="font-weight:600">กระเป๋าดาว</span><span class="muted">1 ดาว = 1 บาท</span></div>
      <div class="row" style="gap:8px">${ICON.star.replace('17', '30').replace('17', '30')}<span class="num" style="font-size:40px;font-weight:700">${num(ME.stars)}</span></div>
      <div class="grid2"><button type="button" class="btn" id="topup">เติมดาว</button><a class="btn dark" href="#stars">ประวัติดาว</a></div>
    </section>
    <div class="list">
      <a href="#interests"><span><b>ความสนใจ</b><br><span class="muted">${esc(iSum)}</span></span><span aria-hidden="true">แก้ไข ›</span></a>
      <a href="#brand"><span><b>ชุดแบรนด์</b><br><span class="muted">${ME.brand?.shopName ? esc(ME.brand.shopName) : 'โลโก้ สี ฟอนต์ ชื่อร้าน ช่องทางสั่งซื้อ'}</span></span><span aria-hidden="true">›</span></a>
      <a href="#social"><span><b>โพสต์ตรงจากแอป</b><br><span class="muted">เชื่อม YouTube · Facebook Page · Instagram แล้วโพสต์/ตั้งเวลาได้ในคลิกเดียว</span></span><span aria-hidden="true">›</span></a>
      <a href="#prompts"><span><b>Prompt Studio</b><br><span class="muted">วิเคราะห์ภาพเป็นพรอมต์ · พรอมต์ตัวละคร · ใช้กับ ComfyUI / Flow</span></span><span aria-hidden="true">›</span></a>
      <a href="#avatars"><span><b>อวตารของฉัน</b><br><span class="muted">ออกแบบคนเหมือนจริง เก็บไว้ใช้ทำวิดีโอพูดได้ 4 ภาษา</span></span><span aria-hidden="true">›</span></a>
      <a href="#auto"><span><b>โหมดอัตโนมัติ</b><br><span class="muted">สร้างคอนเทนต์ให้เองตามวัน-เวลา คุมงบดาวต่อเดือน</span></span><span aria-hidden="true">›</span></a>
      <a href="#links"><span><b>ลิงก์ของฉัน · สถิติคลิก</b><br><span class="muted">ลิงก์สั้นนับคลิกแยกแพลตฟอร์ม</span></span><span aria-hidden="true">›</span></a>
      <a href="#tags"><span><b>แฮชแท็กประจำ</b><br><span class="muted">${(ME.hashtags || []).length} แท็ก · ติ๊กใช้ได้ตอนสร้าง</span></span><span aria-hidden="true">›</span></a>
    </div>
    ${linkCard}
    <section class="card" id="notif"><h2 style="font-size:16px">แจ้งเตือน</h2>${LOAD('กำลังโหลด…', true)}</section>
    <section class="card"><h2 style="font-size:16px">การเชื่อมต่อ</h2>
      <div id="drive" class="card" style="padding:12px;background:var(--s2)">${LOAD('Google Drive · กำลังโหลด…', true)}</div>
      <div class="grid2 muted">
        <span class="card" style="padding:10px;flex-direction:row;justify-content:space-between"><span>เพจ Facebook</span><span>เร็วๆ นี้</span></span>
        <span class="card" style="padding:10px;flex-direction:row;justify-content:space-between"><span>Instagram</span><span>เร็วๆ นี้</span></span>
        <span class="card" style="padding:10px;flex-direction:row;justify-content:space-between"><span>TikTok</span><span>เร็วๆ นี้</span></span>
        <span class="card" style="padding:10px;flex-direction:row;justify-content:space-between"><span>YouTube</span><span>เร็วๆ นี้</span></span>
      </div></section>
    <section class="card" style="background:var(--acc-card);border-color:var(--acc-line)"><b>ชวนเพื่อน รับคนละ 20 ดาว</b>
      <div class="row"><input type="text" id="inv" readonly value="${esc(inviteUrl)}" aria-label="ลิงก์ชวนเพื่อน"><button type="button" class="btn sm" id="copyInv">คัดลอก</button></div>
      <span class="muted">ชวนแล้ว ${ME.referred} คน · ได้ดาวเมื่อเพื่อนเติมดาวครั้งแรก</span></section>
    <section class="card"><b>ธีมแอป</b><span class="muted">อัตโนมัติ = สว่างหรือมืดตามการตั้งค่าของมือถือ</span>
      <div class="theme-seg">${[['auto', '🌓 อัตโนมัติ'], ['light', '☀️ กลางวัน'], ['dark', '🌙 มืด']].map(([k, l]) => `<button type="button" class="chip" data-theme-set="${k}" aria-pressed="${themeNow() === k}">${l}</button>`).join('')}</div></section>
    <div class="list"><a href="#mydata"><span><b>ข้อมูลและความเป็นส่วนตัว</b><br><span class="muted">ดาวน์โหลดข้อมูลของฉัน · ปิดบัญชี</span></span><span aria-hidden="true">›</span></a></div>
    <div class="row" style="justify-content:center;gap:16px;flex-wrap:wrap"><a href="terms" class="muted">เงื่อนไขการใช้</a><a href="privacy" class="muted">ความเป็นส่วนตัว</a><a href="refund" class="muted">การคืนเงิน</a></div>
    ${ME.admin ? '<section class="card" id="dplbox" style="gap:6px"><b>🚀 อัปเดตระบบ</b><span class="muted">กำลังเช็ก…</span></section>' : ''}
    ${ME.admin ? '<a class="btn dark" href="#admin">หลังบ้านแอดมิน</a>' : ''}
    <button type="button" class="btn ghost" id="logout">ออกจากระบบ</button>
  </main>${nav('profile')}`;
  if (ME.admin) dplLoad();
  $('#topup').onclick = () => go('topup');
  $('#copyInv').onclick = async () => {
    try { await navigator.clipboard.writeText($('#inv').value); toast('คัดลอกลิงก์แล้ว'); } catch { $('#inv').select(); toast('กดค้างเพื่อคัดลอก'); }
  };
  $('#logout').onclick = async () => { await api('api/logout', { method: 'POST' }); ME = null; go('login'); };
  driveCard().catch(() => {});
  notifCard().catch(() => {});
}
async function driveCard() {
  const d = await api('api/drive'); const el = $('#drive'); if (!el) return;
  if (!d.ready) { el.innerHTML = '<div class="row between"><b>Google Drive</b><span class="muted">เร็วๆ นี้</span></div>'; return; }
  if (!d.connected) {
    el.innerHTML = `<div class="row between"><span><b>Google Drive</b><br><span class="muted">เก็บผลงานถาวรในไดรฟ์ของคุณ (เซิร์ฟเวอร์เราเก็บแค่ 7 วัน)</span></span></div>
      <a class="btn sm" href="drive/connect" style="width:100%">เชื่อมต่อ Google Drive</a>
      <span class="muted">Mc Rich เห็นเฉพาะไฟล์ที่ส่งเข้าไปเอง ไม่เห็นไฟล์อื่นในไดรฟ์</span>`;
    return;
  }
  el.innerHTML = `<div class="row between"><span><b>Google Drive</b> <span class="badge b-ok">เชื่อมแล้ว</span><br><span class="muted">${esc(d.email)}</span></span>
      ${d.folder ? `<a href="${esc(d.folder)}" target="_blank" rel="noopener" style="font-size:14px">เปิดโฟลเดอร์</a>` : ''}</div>
    <label class="row between" for="dauto"><span>ส่งผลงานเข้าไดรฟ์อัตโนมัติเมื่อสร้างเสร็จ</span><input id="dauto" type="checkbox" class="sw-in" ${d.auto ? 'checked' : ''}></label>
    <button type="button" class="btn ghost sm" id="dcut" style="width:100%">ยกเลิกการเชื่อมต่อ</button>`;
  $('#dauto').onchange = (e) => api('api/drive', { method: 'PUT', body: { auto: e.target.checked } }).then(() => toast('บันทึกแล้ว')).catch((er) => toast(er.message));
  $('#dcut').onclick = async () => { if (!confirm('ยกเลิกการเชื่อม Google Drive? ไฟล์ที่ส่งไปแล้วยังอยู่ในไดรฟ์')) return; await api('api/drive', { method: 'DELETE' }); toast('ยกเลิกแล้ว'); driveCard(); };
}

let AVS = [], AVS_LOADED = false, AVOPT = null;
async function loadAvatars() { const r = await api('api/avatars'); AVS = r.items; AVOPT = r; AVS_LOADED = true; return r; }
const AV_LABEL = {
  gender: { female: 'ผู้หญิง', male: 'ผู้ชาย' }, age: { 0: '0+', 3: '3+', 7: '7+', 15: '15+', 18: '18+', 20: '20+', 30: '30+', 40: '40+', 50: '50+', 60: '60+' },
  look: { thai: 'ไทย', chinese: 'ไทยเชื้อสายจีน', malay: 'มลายู', indian: 'เอเชียใต้', western: 'ตะวันตก', korean: 'สไตล์เกาหลี', african: 'แอฟริกัน' },
  hair: { short: 'ผมสั้น', long: 'ผมยาวตรง', wavy: 'ผมลอนประบ่า', bun: 'มัดมวย', bob: 'บ๊อบ', bald: 'โกนหัว', hijab: 'คลุมฮิญาบ' },
  outfit: { business: 'สูททำงาน', casual: 'เสื้อลำลอง', smart: 'สมาร์ทแคชชวล', thai: 'ชุดไทยประยุกต์', chef: 'ชุดเชฟ', doctor: 'เสื้อกาวน์', apron: 'ผ้ากันเปื้อนเจ้าของร้าน', sport: 'ชุดกีฬา', swim: 'ชุดว่ายน้ำ', bodycon: 'ชุดรัดรูป', gown: 'ชุดราตรีเซ็กซี่', crop: 'เสื้อครอป + ยีนส์รัดรูป', gymfit: 'ชุดออกกำลังกายรัดรูป', satin: 'ชุดนอนผ้าซาติน' },
  sexy: { no: 'ปกติ', yes: 'เซ็กซี่ มั่นใจ (ไม่โป๊)' },
  bust: { auto: 'ตามธรรมชาติ', small: 'เล็ก', medium: 'กลาง', full: 'ใหญ่ (โค้งเว้า)', xl: 'ใหญ่มาก (สายแกลมเมอร์)' },
  body: { normal: 'ปกติ', chubby: 'อวบ', fit: 'หุ่นดี', slim: 'ผอม', muscle: 'เพาะกาย', athletic: 'หุ่นดีมาก', skinny: 'ผอมมาก', worn: 'โทรม' },
  bg: { studio: 'สตูดิโอเรียบ', shop: 'ในร้าน', office: 'ออฟฟิศ', cafe: 'คาเฟ่', home: 'ในบ้าน', outdoor: 'ถนนกลางแจ้ง', kitchen: 'ห้องครัว', bedroom: 'ห้องนอนบ้านไม้ แสงหน้าต่าง' },
  mood: { smile: 'ยิ้มอบอุ่น', confident: 'มั่นใจ', calm: 'สุขุมน่าเชื่อถือ', sad: 'หดหู่', sick: 'ป่วย', hyper: 'บ้าพลัง' },
};
let AVD = null;
// ---------- Prompt Studio: หมวดงานพรอมต์ ----------
let PS_TOCHAR = false;
// สร้างฉากแบบเขียนเอง: ตัวเลือก [ค่าอังกฤษ, ป้ายไทย] · "__o" = อื่นๆ พิมพ์เอง
const PSW = {
  place: ['สถานที่', [['dense tropical forest', 'ในป่า'], ['bedroom interior', 'ในห้องนอน'], ['living room interior', 'ห้องนั่งเล่น'], ['office building interior', 'ในตึก/ออฟฟิศ'], ['abandoned building interior', 'ตึกร้าง'], ['city center with tall buildings', 'กลางเมือง'], ['middle of a city street', 'กลางถนน'], ['Thai fresh market', 'ตลาดสด'], ['Thai night market', 'ตลาดนัดกลางคืน'], ['Thai school campus and classroom', 'โรงเรียน'], ['hospital corridor', 'โรงพยาบาล'], ['Thai Buddhist temple grounds', 'วัด'], ['tropical beach', 'ชายหาด'], ['mountain landscape', 'ภูเขา'], ['rice field countryside', 'ทุ่งนา/ชนบท'], ['old Thai wooden house', 'บ้านไม้ไทยเก่า'], ['cozy cafe interior', 'ร้านกาแฟ'], ['offshore oil rig at sea', 'แท่นขุดเจาะกลางทะเล'], ['inside a moving car', 'ในรถ']]],
  weather: ['บรรยากาศ/สภาพอากาศ', [['heavy rain, wet reflective surfaces', 'ฝนตก'], ['bright harsh sunlight', 'แดดจ้า'], ['outdoors, clear sky', 'กลางแจ้ง ฟ้าโปร่ง'], ['cold air, visible breath', 'หนาว'], ['falling snow', 'หิมะตก'], ['thick fog', 'หมอกลง'], ['overcast stormy sky, strong wind', 'ฟ้าครึ้ม/พายุ'], ['indoors, no weather', 'ในร่ม']]],
  time: ['ช่วงเวลา', [['early dawn', 'รุ่งเช้า'], ['midday', 'กลางวัน'], ['golden hour sunset', 'เย็น/พระอาทิตย์ตก'], ['dusk, blue hour', 'โพล้เพล้'], ['night', 'กลางคืน'], ['midnight, very dark', 'เที่ยงคืน']]],
  mood: ['อารมณ์/แนวเรื่อง', [['horror, eerie and dreadful', 'สยองขวัญ'], ['mysterious', 'ลึกลับ'], ['suspenseful thriller', 'ระทึก'], ['sad drama', 'ดราม่าเศร้า'], ['romantic', 'โรแมนติก'], ['warm and heartfelt', 'อบอุ่น'], ['comedy, playful', 'ตลก'], ['high-energy action', 'แอ็กชัน'], ['calm and peaceful', 'สงบ']]],
  light: ['แสง', [['soft natural light', 'แสงธรรมชาติ'], ['strong backlight, silhouettes', 'ย้อนแสง'], ['neon signs glow', 'ไฟนีออน'], ['candle or oil lamp light', 'เทียน/ตะเกียง'], ['cold moonlight', 'แสงจันทร์'], ['single flashlight beam in darkness', 'ไฟฉาย'], ['dim low-key lighting, deep shadows', 'สลัว เงาเข้ม'], ['flickering fluorescent light', 'ไฟกะพริบ']]],
  camera: ['มุมกล้อง/ระยะภาพ', [['wide establishing shot', 'ภาพกว้างเปิดฉาก'], ['medium shot', 'ระยะกลาง'], ['close-up', 'ใกล้'], ['high angle drone view', 'มุมสูง/โดรน'], ['low angle looking up', 'มุมต่ำ'], ['first-person POV', 'มุมมองตัวละคร (POV)'], ['over-the-shoulder shot', 'ข้ามไหล่']]],
  era: ['ยุคสมัย', [['present day', 'ปัจจุบัน'], ['1990s Thailand', 'ไทยยุค 90'], ['old Siam, early 1900s', 'ไทยย้อนยุค'], ['futuristic sci-fi', 'อนาคต/ไซไฟ'], ['fantasy world', 'แฟนตาซี']]],
};
const PSW_STYLE = [['real', 'สมจริง'], ['anime', 'อนิเมะ'], ['3d', 'การ์ตูน 3D'], ['blocky', 'ตัวบล็อก'], ['game2d', 'เกม 2 มิติ'], ['y90', 'ปี 90']];
let PS = { mode: 'image', W: { style: 'real', ratio: '9:16' }, WO: {}, tab: 'scene', purpose: 'same', target: 'anime', note: '', file: null, url: '', res: null, rtab: 'analysis', busy: false };
try { const j = JSON.parse(localStorage.getItem('mr_scene') || 'null'); if (j?.scene_analysis) PS.res = j; } catch {}
const PS_PUR = [['same', 'สร้างให้เหมือนต้นฉบับ'], ['newscene', 'ฉากใหม่ ใช้ตัวละครเดิม'], ['newbg', 'เปลี่ยนพื้นหลังใหม่'], ['toon', 'เปลี่ยนแนวภาพ'], ['video', 'นำไปทำวิดีโอ']];
const PS_TGT = [['anime', 'อนิเมะ'], ['3d', 'การ์ตูน 3D'], ['game2d', 'เกม 2 มิติ'], ['y90', 'ปี 90'], ['real', 'สมจริง']];
const PS_SA = [['summary', 'สรุปฉาก'], ['scene_type', 'ประเภทภาพ'], ['environment', 'สถานที่/สภาพแวดล้อม'], ['characters', 'ตัวละคร'], ['objects', 'วัตถุสำคัญ'], ['actions', 'การกระทำ'], ['composition', 'องค์ประกอบ'], ['camera', 'มุมกล้อง/ระยะภาพ'], ['lighting', 'แสงและเงา'], ['color_palette', 'โทนสี'], ['atmosphere', 'บรรยากาศ']];
const PS_PR = [['master_positive', '01 Master Positive Prompt'], ['negative', '02 Negative Prompt'], ['environment', '03 Environment'], ['character', '04 Character'], ['object', '05 Object'], ['camera', '06 Camera'], ['lighting', '07 Lighting'], ['style', '08 Style'], ['atmosphere', '09 Atmosphere'], ['composition', '10 Composition']];
const PS_PD = [['character_reference', 'Character Reference'], ['character_sheet', 'Character Sheet Prompt'], ['background_only', 'Background-only Prompt'], ['scene_reconstruction', 'Scene Reconstruction'], ['scene_variation', 'Scene Variation'], ['style_conversion', 'Style Conversion'], ['video_generation', 'Video Generation Prompt']];
const SCTYPE = { real: 'หนังจริง/สมจริง', anime: 'อนิเมะ', '3d': '3D', game: 'เกม' };
const copyTxt = (t) => { const done = () => toast('คัดลอกแล้ว'); if (navigator.clipboard) navigator.clipboard.writeText(t).then(done).catch(() => fallbackCopy(t, done)); else fallbackCopy(t, done); };
function fallbackCopy(t, done) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch {} a.remove(); }
function psItems(r) {
  // คืน [[หัวข้อ, ข้อความ]] ของแท็บปัจจุบัน (ใช้ทั้งแสดงผลและ "คัดลอกทั้งหมด")
  if (PS.rtab === 'analysis') return [...PS_SA.map(([k, l]) => [l, k === 'scene_type' ? (SCTYPE[r.scene_analysis[k]] || r.scene_analysis[k]) : r.scene_analysis[k]]), ...r.characters.map((c) => [c.label, c.description_th]), ['ข้อที่ AI ไม่แน่ใจ', r.uncertainties.join('\n')]].filter(([, v]) => v);
  if (PS.rtab === 'prompts') return [...PS_PR.map(([k, l]) => [l, r.prompts[k]]), ['Background-only (ฉากเปล่า ไม่มีคน)', r.production?.background_only], ['Video Generation (ภาพ → วิดีโอ)', r.production?.video_generation], ...r.characters.map((c) => [`Character · ${c.label}`, c.prompt_en])].filter(([, v]) => v);
  if (PS.rtab === 'production') {
    const t = r.technical;
    return [...PS_PD.map(([k, l]) => [l, r.production[k]]),
      ['Storyboard', r.production.storyboard.map((x) => `Shot ${x.shot} (${x.duration_s}s) · ${x.camera}\n${x.action}\n${x.prompt}`).join('\n\n')],
      ['ค่าเทคนิคแนะนำ', `Model: ${t.recommended_model}\nAspect ratio: ${t.aspect_ratio} · Resolution: ${t.resolution}\nControlNet: ${t.controlnet_suggestions.join(' / ')}\nภาพอ้างอิง: ${t.reference_image_suggestions.join(' / ')}`]].filter(([, v]) => v);
  }
  return [['JSON', JSON.stringify(r, null, 2)]];
}
// เมนู Studio: แถวเดียว เลื่อนซ้าย-ขวา ติดใต้แถบบน · เรียงตามลำดับงาน
// เมนู Studio แบบจัดกลุ่ม (แนวเว็บ studio): มือถือ = กลุ่มด้านบน + แท็บย่อย · iPad/จอกว้าง = แถบข้างซ้าย
const PS_LAST = {};
const PS_GROUPS = () => { const A = !!SCV?.admin; return [
  ['make', 'ผลิต', [A && ['board', 'บอร์ดผลิต'], A && ['comfy', 'ComfyUI']]],
  ['done', 'ผลงาน', [A && ['works', '🗂️ ผลงาน']]],
  ['write', 'เขียน', [['story', 'เขียนเรื่อง'], A && ['tstory', '🎭 เล่ากระแส'], ['script', 'บทละคร']]],
  ['lib', 'คลัง', [['char', 'ตัวละคร'], ['scene', 'ฉาก'], A && ['locang', 'คลังฉาก'], A && ['prop', 'สินค้า'], ['lib', 'โฟลเดอร์']]],
  ['gen', 'สร้าง', [A && ['img', 'สร้างภาพ'], A && ['video', 'สร้างวิดีโอ'], A && ['chat', 'ตัวละครคุยกัน'], A && ['promo', 'ตัวละครขายของ'], A && ['trend', 'คลิปเทรนด์'], A && ['avatar', 'รีวิวอวตาร']]],
].map(([k, l, it]) => [k, l, it.filter(Boolean)]).filter((g) => g[2].length); };
const PS_TABS = (cur) => {
  const G = PS_GROUPS(); const g = G.find((x) => x[2].some(([k]) => k === cur)) || G[0];
  PS_LAST[g[0]] = cur;
  const href = (k) => `#prompts?tab=${k}`; const here = (k) => (k === cur ? ' aria-current="page"' : '');
  setTimeout(() => { const a = document.querySelector('.ps-sub [aria-current="page"]'); const n = a?.parentElement; if (a && n && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, 0);
  return `<nav class="ps-nav studio-nav" aria-label="เมนู Studio">
    <div class="ps-seg" role="list">${G.map(([k, l, it]) => `<a role="listitem" href="${href(PS_LAST[k] && it.some(([x]) => x === PS_LAST[k]) ? PS_LAST[k] : it[0][0])}"${k === g[0] ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</div>
    ${g[2].length > 1 ? `<div class="ps-sub">${g[2].map(([k, l]) => `<a href="${href(k)}"${here(k)}>${l}</a>`).join('')}</div>` : ''}
    <div class="ps-tree">${G.map(([k, l, it]) => `<div class="ps-grp"><span class="ps-gl">${l}</span>${it.map(([x, t]) => `<a href="${href(x)}"${here(x)}>${t}</a>`).join('')}</div>`).join('')}</div>
  </nav>`;
};
// ---------- คลังพรอมต์: โฟลเดอร์ (เช่น ชื่อละคร) → หมวด ฉาก / ตัวละคร / (อนาคต) ----------
// ชื่อโฟลเดอร์แบบเต็มทาง (โฟลเดอร์ซ้อน ≤4 ชั้น) เช่น "ละคร › EP1"
const fLabel = (f) => f?.label || f?.name || '';
const F_MAXD = 4;
const PLIB_K = [['script', '🎙️ บทละคร', 1], ['story', '📝 เรื่อง', 1], ['scene', '🎬 ฉาก', 1], ['char', '🧑 ตัวละคร', 1], ['prop', '📦 สินค้า', 1], ['vehicle', '🚗 ยานพาหนะ', 0], ['tool', '🔧 เครื่องมือ', 0], ['weapon', '🗡️ อาวุธ', 0], ['household', '🛋️ ของใช้ในบ้าน', 0]];
let PLIB_LAST = 0;
async function plibSave(kind, title, data) {
  let folders = [];
  try { folders = (await api('api/plib')).folders; } catch (e) { return toast(e.message); }
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  const def = folders.find((f) => String(f.id) === String(PLIB_LAST)) ? PLIB_LAST : folders[0]?.id || '';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="บันทึกลงโฟลเดอร์"><span class="grab" aria-hidden="true"></span>
    <b style="font-size:18px">📁 บันทึกลงโฟลเดอร์</b>
    <label class="f" for="plt">ชื่อรายการ<input id="plt" type="text" maxlength="120" value="${esc(title)}"></label>
    <label class="f" for="plf">โฟลเดอร์<select id="plf">${folders.map((f) => `<option value="${f.id}"${String(f.id) === String(def) ? ' selected' : ''}>${esc(fLabel(f))}</option>`).join('')}<option value=""${folders.length ? '' : ' selected'}>+ สร้างโฟลเดอร์ใหม่</option></select></label>
    <label class="f" for="pln" id="plnw" ${folders.length ? 'hidden' : ''}>ชื่อโฟลเดอร์ใหม่<input id="pln" type="text" maxlength="60" placeholder="เช่น ละคร รักๆ"></label>
    <button type="button" class="btn" id="plok">บันทึก</button><button type="button" class="btn ghost" id="plcl">ยกเลิก</button></div>`;
  document.body.appendChild(bg);
  const close = () => { bg.remove(); window.removeEventListener('hashchange', close); };
  window.addEventListener('hashchange', close);
  bg.onclick = (e) => { if (e.target === bg) close(); };
  bg.querySelector('#plcl').onclick = close;
  bg.querySelector('#plf').onchange = (e) => { bg.querySelector('#plnw').hidden = !!e.target.value; if (!e.target.value) bg.querySelector('#pln').focus(); };
  bg.querySelector('#plok').onclick = async (e) => {
    const b = e.currentTarget; const fid = bg.querySelector('#plf').value; const name = bg.querySelector('#pln').value.trim();
    if (!fid && !name) return toast('พิมพ์ชื่อโฟลเดอร์ใหม่');
    b.disabled = true;
    try { const x = await api('api/plib/items', { method: 'POST', body: { kind, title: bg.querySelector('#plt').value, data, folderId: fid ? Number(fid) : 0, folderName: name } }); PLIB_LAST = x.folderId; close(); toast('บันทึกลงโฟลเดอร์แล้ว'); }
    catch (x) { b.disabled = false; toast(x.message); }
  };
}
function plibOpen(it) {
  if (it.kind === 'prop') return go(`prompts?tab=prop&id=${it.id}`);
  if (it.kind === 'script') { go(`prompts?tab=script&id=${it.id}`); return; }
  if (it.kind === 'story') { const d = it.data || {}; ST = { ...ST, props: [], ...(d.input || {}), aspect: d.settings?.aspect || '', duration: d.settings?.duration || 0, shots: d.settings?.shots || 0, total: d.settings?.total || 0, narr: d.settings?.narr || '', res: d, folderId: it.folder_id, itemId: it.id }; SK = null; go('prompts?tab=story'); setTimeout(() => $('#stres')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); return; }
  if (it.kind === 'scene') { PS.res = it.data; PS.rtab = 'prompts'; PS.mode = it.data?.scene_metadata?.mode === 'write' ? 'write' : PS.mode; go('prompts?tab=scene'); setTimeout(() => $('#pscall')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150); return; }
  if (it.kind === 'char') {
    const d = it.data || {};
    AVCP = { ...AVCP, ...(d.fields || {}), other: d.other || {}, result: d.base || '', picks: Array.isArray(d.picks) ? d.picks : [] };
    PS_TOCHAR = true; go('avatars?from=prompts'); setTimeout(() => $('#cpout')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400);
  }
}
// ---------- เขียนเนื้อเรื่อง → พรอมต์ช็อต (อังกฤษล้วน) · อ้างถึงด้วย @[ชื่อ] ----------
let ST = { folderId: '', cast: [], scenes: [], vehicles: [], props: [], sceneExtra: '', story: '', style: '', aspect: '', duration: 0, shots: 0, total: 0, narr: '', itemId: 0, res: null, busy: false, drama: null, dEp: 0, sub: null, planBusy: false };
let ST_DRAMAS = null, ST_PROPS = null;
let ST_HIDE = 0;
let ST_LIB = { fid: null, chars: [], scenes: [] };
const ST_STYLE = [['cinematic photorealistic', 'สมจริง'], ['Japanese anime', 'อนิเมะ'], ['3D animated film', 'การ์ตูน 3D'], ['blocky toy cartoon', 'ตัวบล็อก'], ['2D video game art', 'เกม 2 มิติ'], ['1990s retro film look', 'ปี 90']];
const stEnts = () => [...ST.cast.map((c) => ({ g: 'char', name: c.name })), ...ST.scenes.map((x) => ({ g: 'scene', name: x.name })), ...ST.vehicles.map((v) => ({ g: 'vihi', name: v.name })), ...ST.props.map((v) => ({ g: 'prop', name: v.name }))].filter((e) => e.name);
const ST_G = { char: '🧑 ตัวละคร', scene: '🎬 ฉาก', vihi: '🚗 ยานพาหนะ', prop: '📦 สินค้า' };
const ST_USE_EN = { hold: 'holds it in one hand', wear: 'wears it', drape: 'drapes it over the shoulder', use: 'uses it naturally', place: '' };
async function storyView() {
  let folders = [];
  try { folders = (await api('api/plib')).folders; } catch {}
  await scVoiceInit(); if (SCV?.admin) await dmLoad(true);
  if (!ST_DRAMAS) { try { ST_DRAMAS = (await api('api/plib/items?kind=script')).items; } catch { ST_DRAMAS = []; } }
  if (!ST_PROPS && SCV?.admin) { try { ST_PROPS = (await api('api/drama/products')).items.filter((p) => p.imgs.length || p.title); } catch { ST_PROPS = []; } }
  if (!ST.folderId && folders[0]) ST.folderId = String(folders[0].id);
  // 🌐 ค่าเริ่มต้น = ดึงตัวละคร/ฉากจากทุกโฟลเดอร์ (เลือกโฟลเดอร์เดียวได้)
  const libKey = ST.libAll !== false ? 'all' : ST.folderId;
  if (libKey && ST_LIB.fid !== libKey) {
    try {
      const [c, sc] = await Promise.all(['char', 'scene'].map((k) => api(libKey === 'all' ? `api/plib/items?kind=${k}` : `api/plib/folders/${encodeURIComponent(libKey)}/items?kind=${k}`)));
      ST_LIB = { fid: libKey, chars: c.items, scenes: sc.items };
    } catch { ST_LIB = { fid: libKey, chars: [], scenes: [] }; }
  }
  drawStory(folders);
}
function drawStory(folders) {
  const r = ST.res;
  // 🎭 เรื่องจากเล่ากระแส: หน้าเดียวจบ (ไม่ต้องเลื่อนผ่านฟอร์ม/พรอมต์) → เปิดหน้าทำคลิปให้เลย
  if (r?.kind === 'tstory' && SCV?.admin && ST.itemId) {
    const T = r.tstory || {};
    app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('story')}
      <section class="card" style="gap:6px"><div class="row between" style="gap:8px"><b style="font-size:17px">🎭 ${esc(r.title || 'เล่ากระแส')}</b><button type="button" class="btn ghost sm" id="tsback">✍️ แก้บท</button></div>
        <span class="muted" style="font-size:13px">${r.shots.length} ช็อต · ${Math.round(r.shots.reduce((a, x) => a + Number(x.sec || 0), 0))} วิ · เสียงพี่หลวง · ลูกเล่นสายฮาเปิดอยู่</span>
        ${T.caption ? `<details><summary class="muted" style="font-size:13px">แคปชั่นโพสต์</summary><div style="white-space:pre-wrap;font-size:13px;margin-top:4px">${esc(T.caption)}\n${esc((T.tags || []).join(' '))}</div><button type="button" class="btn ghost sm" id="tscap" style="margin-top:6px">📋 คัดลอกแคปชั่น</button></details>` : ''}
        <details><summary class="muted" style="font-size:13px">พรอมต์ภาพทั้งหมด (สำหรับตรวจ)</summary>${stItems(r).map(([l, v]) => `<div style="margin-top:8px"><b style="font-size:13px">${esc(l)}</b><div style="white-space:pre-wrap;font-size:12px;font-family:ui-monospace,monospace">${esc(v)}</div></div>`).join('')}</details></section>
      <div id="scw"></div></main>${nav('profile')}`;
    $('#tsback').onclick = () => go('prompts?tab=tstory');
    $('#tscap')?.addEventListener('click', () => navigator.clipboard?.writeText(`${T.caption}\n${(T.tags || []).join(' ')}`).then(() => toast('คัดลอกแล้ว'), () => toast('คัดลอกไม่ได้')));
    if (!SK || SK.id !== ST.itemId) skStart(); else { drawSkclip(); skPoll(); }
    return;
  }
  const tog = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button type="button" class="chip" data-stt="${k}" data-v="${v}" aria-pressed="${String(ST[k]) === String(v)}">${l}</button>`).join('')}</div>`;
  const inCast = (id) => ST.cast.some((c) => String(c.id) === String(id));
  const inScene = (id) => ST.scenes.some((c) => String(c.id) === String(id));
  const row = (arr, k, i, ph) => `<div style="display:flex;gap:6px;align-items:center"><span style="font-size:13px;white-space:nowrap">${arr[i].slot ? `🖼️ ${arr[i].slot}` : k === 'scenes' ? '🎬' : k === 'vehicles' ? '🚗' : '🧑'}</span><input type="text" maxlength="40" data-stn="${k}" data-i="${i}" value="${esc(arr[i].name)}" placeholder="${ph}" style="flex:1">${k === 'vehicles' ? `<input type="text" maxlength="300" data-stv="${i}" value="${esc(arr[i].desc || '')}" placeholder="ลักษณะ เช่น กระบะสีแดงเก่า" style="flex:1.4">` : ''}<button type="button" class="btn ghost sm" data-strm="${k}" data-i="${i}" aria-label="เอาออก">✕</button></div>`;
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('story')}
    <p class="bd-hint">เขียนเรื่องเป็นภาษาไทย ได้พรอมต์ภาพ/วิดีโอภาษาอังกฤษทีละช็อต · พิมพ์ @ เพื่อเรียกตัวละคร ฉาก หรือสินค้า</p>
    <label class="f" for="stf">โฟลเดอร์ <span class="muted" style="font-weight:400">(สลับได้ ของที่เลือกไว้ไม่หาย)</span><select id="stf"><option value="all"${ST.libAll !== false ? ' selected' : ''}>🌐 ทุกโฟลเดอร์</option>${folders.map((f) => `<option value="${f.id}"${ST.libAll === false && String(f.id) === String(ST.folderId) ? ' selected' : ''}>${esc(fLabel(f))}</option>`).join('')}</select></label>
    <section class="card" style="gap:8px"><b>🧑 ตัวละคร</b>
      ${ST_LIB.chars.length ? `<div class="chips">${ST_LIB.chars.map((c) => `<button type="button" class="chip" data-addc="${c.id}" aria-pressed="${inCast(c.id)}">${esc(c.title)}</button>`).join('')}</div>` : '<span class="muted" style="font-size:13px">ในโฟลเดอร์นี้ยังไม่มีตัวละคร · ใช้ช่องภาพด้านล่างแทนได้</span>'}
      <div class="chips">${['image1', 'image2', 'image3'].map((x) => `<button type="button" class="chip" data-adds="${x}" aria-pressed="${ST.cast.some((c) => c.slot === x)}">🖼️ ${x}</button>`).join('')}</div>
      <span class="muted" style="font-size:12px">image1–3 = ภาพอ้างอิงที่จะอัปโหลดในเครื่องมือสร้างภาพ/วิดีโอ (เช่น Flow) · ตั้งชื่อเรียกได้</span>
      ${ST.cast.map((_, i) => row(ST.cast, 'cast', i, 'ชื่อเรียกในเรื่อง')).join('')}</section>
    <section class="card" style="gap:8px"><b>🎬 ฉาก</b>
      ${ST_LIB.scenes.length ? `<div class="chips">${ST_LIB.scenes.map((c) => `<button type="button" class="chip" data-addsc="${c.id}" aria-pressed="${inScene(c.id)}">${esc(c.title.slice(0, 40))}</button>`).join('')}</div>` : '<span class="muted" style="font-size:13px">ในโฟลเดอร์นี้ยังไม่มีฉาก · สร้างที่แท็บ 🎬 สร้างฉาก แล้วบันทึกลงโฟลเดอร์</span>'}
      ${ST.scenes.map((_, i) => row(ST.scenes, 'scenes', i, 'ชื่อฉาก')).join('')}
      <label class="f" for="stx">เพิ่มเติม/แต่งฉาก (ไม่บังคับ)<input id="stx" type="text" maxlength="600" value="${esc(ST.sceneExtra)}" placeholder="เช่น ฝนเริ่มตก ไฟทางดับไปครึ่งหนึ่ง"></label></section>
    ${ST_PROPS?.length ? `<section class="card" style="gap:8px"><b>📦 สินค้า <span class="muted" style="font-weight:400;font-size:13px">ทุกโฟลเดอร์ · ไม่บังคับ</span></b>
      <div class="chips">${ST_PROPS.map((p) => `<button type="button" class="chip" data-addp="${esc(p.slug)}" aria-pressed="${ST.props.some((x) => x.slug === p.slug)}">📦 ${esc(p.title.slice(0, 30))}</button>`).join('')}</div>
      ${ST.props.length ? `<span class="muted" style="font-size:12px">AI จะใส่สินค้าให้เห็นชัด คงรูปทรง/สี/ลาย/โลโก้ · เรียกในเรื่องด้วย @prop</span>` : ''}</section>` : ''}
    <section class="card" style="gap:8px"><div class="row between"><b>🚗 ยานพาหนะ</b><button type="button" class="btn ghost sm" id="stav">+ เพิ่ม</button></div>
      ${ST.vehicles.map((_, i) => row(ST.vehicles, 'vehicles', i, 'ชื่อ เช่น รถกระบะ')).join('') || '<span class="muted" style="font-size:13px">ไม่บังคับ</span>'}</section>
    <label class="f" for="sts" style="position:relative">เกิดอะไรขึ้นในเรื่อง
      <div class="chips" style="margin:4px 0">${Object.entries({ char: '@char', scene: '@scene', vihi: '@vihi', ...(ST.props.length ? { prop: '@prop' } : {}) }).map(([g, l]) => `<button type="button" class="chip" data-stat="${g}">${l}</button>`).join('')}</div>
      <textarea id="sts" rows="7" maxlength="3000" placeholder="เช่น @[มินนี่] เดินเข้าไปใน @[ตลาดกลางคืน] แล้วเห็น @[รถกระบะ] จอดอยู่ ...">${esc(ST.story)}</textarea>
      <div id="stpop" class="card" hidden style="position:absolute;left:0;right:0;z-index:20;max-height:240px;overflow:auto;padding:6px;gap:2px;box-shadow:0 8px 24px rgba(0,0,0,.18)"></div></label>
    <section style="display:flex;flex-direction:column;gap:6px"><h2>สไตล์ภาพ <span class="muted" style="font-size:13px;font-weight:400">(ไม่เลือก = ไม่กำหนด)</span></h2>${tog('style', ST_STYLE)}</section>
    <section style="display:flex;flex-direction:column;gap:6px"><h2>ขนาดภาพ <span class="muted" style="font-size:13px;font-weight:400">(ไม่ติ๊ก = ไม่กำหนด)</span></h2>${tog('aspect', [['9:16', '9:16'], ['16:9', '16:9'], ['1:1', '1:1'], ['4:5', '4:5'], ['21:9', '21:9']])}</section>
    <section style="display:flex;flex-direction:column;gap:6px"><h2>เวลาต่อช็อต <span class="muted" style="font-size:13px;font-weight:400">(ไม่ติ๊ก = ไม่กำหนด)</span></h2>${tog('duration', [[5, '5 วิ'], [8, '8 วิ'], [10, '10 วิ'], [15, '15 วิ']])}</section>
    <section style="display:flex;flex-direction:column;gap:6px"><h2>จำนวนช็อต <span class="muted" style="font-size:13px;font-weight:400">(ไม่ติ๊ก = AI เลือก)</span></h2>${tog('shots', [[1, '1'], [3, '3'], [5, '5'], [8, '8']])}</section>
    <section style="display:flex;flex-direction:column;gap:6px"><h2>ความยาวรวม <span class="muted" style="font-size:13px;font-weight:400">(ไม่ติ๊ก = ไม่กำหนด · AI แบ่งวินาทีแต่ละช็อตให้)</span></h2>${tog('total', [[15, '15 วิ'], [30, '30 วิ'], [45, '45 วิ'], [60, '60 วิ'], [90, '90 วิ']])}</section>
    <section style="display:flex;flex-direction:column;gap:6px"><h2>วิธีเล่าเรื่อง <span class="muted" style="font-size:13px;font-weight:400">(ไม่ติ๊ก = ไม่เขียนบทเสียง)</span></h2>${tog('narr', [['nar', '🎙️ มีผู้บรรยาย'], ['talk', '🗣️ ตัวละครพูด'], ['none', '🎵 ไม่มีเสียงพูด']])}</section>
    <button type="button" class="btn" id="stgo" ${ST.busy ? 'disabled' : ''}>${ST.busy ? 'AI กำลังเขียนพรอมต์… (10–30 วิ)' : 'สร้างพรอมต์ตามเนื้อเรื่อง'}</button>
    ${r ? `<section class="card" id="stres" style="gap:10px"><b>${esc(r.title || 'Story prompts')}</b>${r.logline ? `<span class="muted" style="font-size:13px">${esc(r.logline)}</span>` : ''}
      <span class="muted" style="font-size:12px">${r.shots.length} ช็อต${r.settings?.aspect ? ` · ${r.settings.aspect}` : ''}${r.settings?.duration ? ` · ${r.settings.duration} วิ/ช็อต` : ''}</span>
      <div class="grid2"><button type="button" class="btn dark" id="stcall">📋 คัดลอกทั้งหมด</button><button type="button" class="btn" id="stsave">📁 บันทึกลงโฟลเดอร์</button></div>
      ${stItems(r).map(([l, v], i) => `<div class="card" style="padding:12px;gap:6px;background:var(--s2)"><div class="row between"><b style="font-size:14px">${esc(l)}</b><button type="button" class="btn ghost sm" data-stc="${i}">คัดลอก</button></div><div style="white-space:pre-wrap;font-size:13px;line-height:1.5;font-family:ui-monospace,monospace">${esc(v)}</div></div>`).join('')}
    </section>` : ''}
    ${r && SCV?.admin ? '<div id="scw"></div>' : ''}
  </main>${nav('profile')}`;
  const keep = () => { ST.story = $('#sts').value; ST.sceneExtra = $('#stx').value; };
  const redraw = () => { keep(); drawStory(folders); };
  $('#stf').onchange = (e) => { keep(); if (e.target.value === 'all') ST.libAll = true; else { ST.libAll = false; ST.folderId = e.target.value; } ST_LIB.fid = ''; storyView(); };
  app.querySelectorAll('[data-addp]').forEach((b) => b.onclick = () => { const p = (ST_PROPS || []).find((x) => x.slug === b.dataset.addp); if (!p) return; if (ST.props.some((x) => x.slug === p.slug)) ST.props = ST.props.filter((x) => x.slug !== p.slug); else if (ST.props.length < 4) ST.props.push({ slug: p.slug, name: p.title.slice(0, 60), desc: p.pitch || '', use: '' }); redraw(); });
  app.querySelectorAll('[data-addc]').forEach((b) => b.onclick = () => { const id = b.dataset.addc; if (inCast(id)) ST.cast = ST.cast.filter((c) => String(c.id) !== id); else if (ST.cast.length < 8) { const it = ST_LIB.chars.find((c) => String(c.id) === id); ST.cast.push({ id: Number(id), name: (it?.title || 'ตัวละคร').slice(0, 40) }); } redraw(); });
  app.querySelectorAll('[data-adds]').forEach((b) => b.onclick = () => { const x = b.dataset.adds; if (ST.cast.some((c) => c.slot === x)) ST.cast = ST.cast.filter((c) => c.slot !== x); else if (ST.cast.length < 8) ST.cast.push({ slot: x, name: x }); redraw(); });
  app.querySelectorAll('[data-addsc]').forEach((b) => b.onclick = () => { const id = b.dataset.addsc; if (inScene(id)) ST.scenes = ST.scenes.filter((c) => String(c.id) !== id); else if (ST.scenes.length < 6) { const it = ST_LIB.scenes.find((c) => String(c.id) === id); ST.scenes.push({ id: Number(id), name: (it?.title || 'ฉาก').slice(0, 40) }); } redraw(); });
  app.querySelectorAll('[data-stn]').forEach((e) => e.oninput = () => { ST[e.dataset.stn][Number(e.dataset.i)].name = e.value; });
  app.querySelectorAll('[data-stv]').forEach((e) => e.oninput = () => { ST.vehicles[Number(e.dataset.stv)].desc = e.value; });
  app.querySelectorAll('[data-strm]').forEach((b) => b.onclick = () => { ST[b.dataset.strm].splice(Number(b.dataset.i), 1); redraw(); });
  $('#stav').onclick = () => { if (ST.vehicles.length < 6) ST.vehicles.push({ name: '', desc: '' }); redraw(); };
  app.querySelectorAll('[data-stt]').forEach((b) => b.onclick = () => { const k = b.dataset.stt; const str = k === 'style' || k === 'aspect' || k === 'narr'; const v = str ? b.dataset.v : Number(b.dataset.v); ST[k] = String(ST[k]) === String(v) ? (str ? '' : 0) : v; redraw(); });
  // @ ตัวช่วยเลือกชื่อ
  const ta = $('#sts'), pop = $('#stpop');
  const tokenAt = () => { const t = ta.value.slice(0, ta.selectionStart); const m = t.match(/@([^\s@\[\]]*)$/); return m ? { start: t.length - m[0].length, word: m[1] } : null; };
  const showPop = () => {
    clearTimeout(ST_HIDE);
    const tk = tokenAt(); if (!tk) { pop.hidden = true; return; }
    const w = tk.word.toLowerCase(); const g = ['char', 'scene', 'vihi', 'prop'].find((x) => w.startsWith(x) || (w.length >= 2 && x.startsWith(w)));
    const rest = g && w.startsWith(g) ? w.slice(g.length) : '';
    const list = stEnts().filter((e) => (g ? e.g === g && e.name.toLowerCase().includes(rest) : !w || e.name.toLowerCase().includes(w)));
    pop.innerHTML = list.length ? list.map((e, i) => `<button type="button" class="chip" data-mi="${i}" style="justify-content:flex-start;width:100%">${ST_G[e.g]} · ${esc(e.name)}</button>`).join('')
      : `<span class="muted" style="font-size:13px;padding:6px">${g ? `ยังไม่ได้เพิ่ม${ST_G[g].slice(2)}ด้านบน` : 'ยังไม่มีชื่อให้เลือก เพิ่มตัวละคร/ฉาก/ยานพาหนะด้านบนก่อน'}</span>`;
    pop.style.top = `${ta.offsetTop + ta.offsetHeight + 4}px`; pop.hidden = false;
    pop.querySelectorAll('[data-mi]').forEach((b) => b.onmousedown = (ev) => { ev.preventDefault(); const e = list[Number(b.dataset.mi)]; const t = tokenAt(); if (!t) return;
      const ins = `@[${e.name}] `; ta.value = ta.value.slice(0, t.start) + ins + ta.value.slice(ta.selectionStart); const c = t.start + ins.length; ta.setSelectionRange(c, c); ST.story = ta.value; pop.hidden = true; ta.focus(); });
  };
  ta.oninput = () => { ST.story = ta.value; showPop(); };
  ta.onclick = showPop; ta.onkeyup = (e) => { if (e.key === 'Escape') pop.hidden = true; };
  ta.onblur = () => { ST_HIDE = setTimeout(() => { pop.hidden = true; }, 200); };
  app.querySelectorAll('[data-stat]').forEach((b) => b.onclick = () => { const p = ta.selectionStart ?? ta.value.length; const pre = ta.value.slice(0, p); const ins = `${pre && !/\s$/.test(pre) ? ' ' : ''}@${b.dataset.stat}`; ta.value = pre + ins + ta.value.slice(p); ta.focus(); const c = p + ins.length; ta.setSelectionRange(c, c); ST.story = ta.value; showPop(); });
  const items = r ? stItems(r) : [];
  app.querySelectorAll('[data-stc]').forEach((b) => b.onclick = () => copyTxt(items[Number(b.dataset.stc)][1]));
  const ca = $('#stcall'); if (ca) ca.onclick = () => copyTxt(items.map(([l, v]) => `## ${l}\n${v}`).join('\n\n'));
  if (r && SCV?.admin) drawSkclip();
  const sv = $('#stsave'); if (sv) { PLIB_LAST = PLIB_LAST || Number(ST.folderId) || 0; sv.onclick = () => plibSave('story', (r.title || 'Story').slice(0, 100), r); }
  $('#stgo').onclick = async () => {
    keep();
    if (ST.story.trim().length < 5) return toast('เขียนเนื้อเรื่องก่อน');
    ST.busy = true; drawStory(folders);
    try {
      const x = await api('api/prompts/story', { method: 'POST', body: { story: ST.story, sceneExtra: ST.sceneExtra, cast: ST.cast, scenes: ST.scenes, vehicles: ST.vehicles.filter((v) => v.name.trim()), props: ST.props.map((v) => ({ name: v.name, desc: v.desc, use: ST_USE_EN[v.use] || '' })), style: ST.style, aspect: ST.aspect, duration: ST.duration, shots: ST.shots, total: ST.total, narr: ST.narr } });
      ST.res = x.result; ST.itemId = 0; SK = null; toast(`สร้างเสร็จ · วันนี้เหลือ ${x.left} ครั้ง`);
    } catch (e) { toast(e.message); }
    ST.busy = false; if (location.hash.startsWith('#prompts?tab=story')) { drawStory(folders); setTimeout(() => $('#stres')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100); }
  };
}
// ===== 🎬 สร้างคลิปจากเรื่อง (แอดมิน): ภาพ → คลิป → เสียง → ต่อคลิป · ใช้กับทุกเรื่อง ทุกตัวละคร ทุกสินค้า =====
// พรอมต์ส่งตามที่แก้ทุกตัวอักษร · AI ปรับเมื่อสั่งเท่านั้น (ย้อนได้) · ช่วงเข้า/ออกคลิปค้างภาพ+เฟด ไม่ตัดดื้อๆ
let SK = null;
const SK_LUANG = 'W6njWQRgd4DjcACoXLgi';
const SK_MODE = [['nar', '🎙️ มีผู้บรรยาย'], ['talk', '🗣️ ตัวละครพูด'], ['none', '🎵 ไม่มีเสียงพูด']];
const SK_TOT = [[0, 'ไม่กำหนด'], [15, '15 วิ'], [30, '30 วิ'], [45, '45 วิ'], [60, '60 วิ'], [90, '90 วิ'], [120, '120 วิ']];
const SK_EDGE = [0, 0.3, 0.5, 0.7, 1, 1.5, 2];
const skJob = (id) => (id && SK?.jobs?.[id]) || null;
const skSum = (C) => (C.shots || []).reduce((a, s) => a + (Number(s.sec) || 0), 0);
const skBusy = () => !!SK && ((SK.clip?.shots || []).some((s) => [...(s.tries || []), s.clip].some((id) => { const j = skJob(id); return j && !['done', 'error'].includes(j.status); })) || SK.render?.status === 'working');
const skUser = (C) => ({ fun: !!C.fun, mode: C.mode, total: C.total, lead: C.lead, tail: C.tail, xf: C.xf, speed: C.speed, voice: C.voice, voices: C.voices, bg: { text: C.bg?.text || '', lvl: C.bg?.lvl || 'mid' }, refs: C.refs, shots: C.shots.map((s) => ({ id: s.id, img: s.img, mo: s.mo, sec: s.sec, vo: s.vo, who: s.who, note: s.note })) });
async function skSaveNow() { if (!SK?.dirty) return; clearTimeout(SK.t); SK.dirty = false; try { const x = await api(`api/sclip/${SK.id}`, { method: 'PUT', body: skUser(SK.clip) }); SK.jobs = x.jobs; } catch (e) { toast(e.message); } }
const skSave = () => { SK.dirty = true; clearTimeout(SK.t); SK.t = setTimeout(skSaveNow, 900); };
async function skAct(p, body = {}, msg = '') {
  await skSaveNow();
  try { const x = await api(`api/sclip/${SK.id}${p}`, { method: 'POST', body }); if (x.clip) { SK.clip = x.clip; SK.jobs = x.jobs; } if (x.render !== undefined) SK.render = x.render; if (x.errors?.length) toast(x.errors.slice(0, 2).join(' · ')); else if (msg) toast(msg); return x; }
  catch (e) { toast(e.message); return null; } finally { drawSkclip(); skPoll(); }
}
async function skStart() {
  const r = ST.res; if (!r) return;
  if (!ST.itemId) {
    const fid = Number(ST.folderId) || 0;
    try { const x = await api('api/plib/items', { method: 'POST', body: { kind: 'story', title: (r.title || 'Story').slice(0, 100), data: r, folderId: fid, folderName: fid ? '' : 'คลิปจากเรื่อง' } }); ST.itemId = x.id; toast('บันทึกเรื่องลงโฟลเดอร์แล้ว'); }
    catch (e) { return toast(e.message); }
  }
  try { const x = await api(`api/sclip/${ST.itemId}`); SK = { id: ST.itemId, clip: x.clip, jobs: x.jobs, render: x.render, ask: {} }; if (!x.clip.at || !r.clip) { SK.dirty = true; await skSaveNow(); } }
  catch (e) { return toast(e.message); }
  drawSkclip(); skPoll();
}
function skPoll() {
  clearTimeout(SK?.poll); if (!SK || !skBusy()) return;
  SK.poll = setTimeout(async () => {
    if (!SK || !document.getElementById('scw')) return;
    try {
      if (SK.render?.status === 'working') { const x = await api(`api/sclip/${SK.id}/render`); SK.render = x.render; if (x.out) SK.clip.out = x.out; if (x.render?.status === 'done') toast('ต่อคลิปเสร็จแล้ว'); }
      const ids = [...new Set(SK.clip.shots.flatMap((s) => [...(s.tries || []), s.clip]).filter(Boolean))];
      if (ids.length) { const x = await api(`api/comfy/jobs?ids=${ids.join(',')}`); for (const j of x.jobs || x.items || []) SK.jobs[j.id] = j; }
    } catch {}
    if (!document.querySelector('#scw textarea:focus, #scw input:focus, #scw select:focus')) drawSkclip();
    skPoll();
  }, 6000);
}
function skShotHtml(C, s, i) {
  const st = (j) => (!j ? '' : j.status === 'done' ? '✅' : j.status === 'error' ? `❌ ${esc((j.error || '').slice(0, 60))}` : j.status === 'waiting' ? '⏳ รอ pod' : j.status === 'running' ? '⚙️ กำลังทำ' : `⏳ คิว${j.queue ? ` ${j.queue}` : ''}`);
  const thumbs = (s.tries || []).map((id) => { const j = skJob(id); if (!j) return ''; if (j.status !== 'done') return `<span class="sc-wait">${st(j)}</span>`; return (j.outputs || []).filter((o) => o.kind === 'image').map((o) => `<button type="button" class="sc-th" data-scpick="${s.id}|${j.id}|${esc(o.f)}" aria-pressed="${s.pick?.job === j.id && s.pick?.f === o.f}" aria-label="เลือกภาพนี้"><img src="api/comfy/out/${j.id}/${encodeURIComponent(o.f)}" alt="" loading="lazy"></button>`).join(''); }).join('');
  const cj = skJob(s.clip); const cv = cj?.status === 'done' && (cj.outputs || []).find((o) => o.kind === 'video');
  const cast = [...new Set([...(ST.res?.input?.cast || []).map((c) => c.name), s.who].filter(Boolean))];
  const audOk = s.audio?.f; const stale = audOk && s.audio.text !== s.vo;
  return `<div class="card sc-shot" style="gap:8px;padding:12px;background:var(--s2)">
    <div class="row between" style="gap:6px;flex-wrap:wrap"><b>ช็อต ${i + 1}</b><span class="row" style="gap:4px"><input type="number" min="0.5" max="15" step="0.1" value="${s.sec}" data-scsec="${s.id}" aria-label="วินาทีช็อต ${i + 1}" style="width:72px"> วิ
      <button type="button" class="btn ghost sm" data-scmv="${s.id}|-1" aria-label="เลื่อนขึ้น" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn ghost sm" data-scmv="${s.id}|1" aria-label="เลื่อนลง" ${i < C.shots.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="btn ghost sm" data-scdel="${s.id}" aria-label="ลบช็อต">🗑</button></span></div>
    ${C.mode !== 'none' ? `<label class="f">${C.mode === 'talk' ? '🗣️ บทพูด (ไทย)' : '🎙️ คำบรรยาย (ไทย)'}${C.mode === 'talk' ? `<select data-scwho="${s.id}" aria-label="ผู้พูด"><option value="">— ไม่มีคนพูด —</option>${cast.map((n) => `<option${n === s.who ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}<textarea rows="2" maxlength="600" data-scvo="${s.id}">${esc(s.vo)}</textarea></label>` : ''}
    <label class="f">🖼️ พรอมต์ภาพ (EN · ส่งตามนี้ทุกตัวอักษร)<textarea rows="5" maxlength="8000" spellcheck="false" data-scimg="${s.id}" style="font-family:ui-monospace,monospace;font-size:12px">${esc(s.img)}</textarea></label>
    <label class="f">🎬 พรอมต์การเคลื่อนไหว (EN)<textarea rows="3" maxlength="3000" spellcheck="false" data-scmo="${s.id}" style="font-family:ui-monospace,monospace;font-size:12px">${esc(s.mo)}</textarea></label>
    <div class="row" style="gap:6px"><input type="text" maxlength="600" data-scask="${s.id}" value="${esc(SK.ask[s.id] || '')}" placeholder="บอก AI (ไทย) เช่น ให้ยิ้มมากขึ้น กล้องซูมเข้า" style="flex:1"><button type="button" class="btn ghost sm" data-scai="${s.id}">✨ AI ปรับ</button>${s.prev ? `<button type="button" class="btn ghost sm" data-scundo="${s.id}">↩️ ย้อน</button>` : ''}</div>
    ${thumbs ? `<div class="sc-ths">${thumbs}</div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap">
      <button type="button" class="btn ghost sm" data-scshot="${s.id}">🎨 สร้างภาพ${s.tries?.length ? 'เพิ่ม' : ''}</button>
      ${C.mode !== 'none' && s.vo ? `<button type="button" class="btn ghost sm" data-scvoice="${s.id}">🎙️ ${audOk ? (stale ? 'ทำเสียงใหม่ (บทเปลี่ยน)' : 'ทำเสียงใหม่') : 'ทำเสียง'}</button>${audOk ? `<audio controls preload="none" src="api/sclip/${SK.id}/audio/${s.audio.f}" style="height:32px;max-width:180px"></audio>` : ''}` : ''}
      <button type="button" class="btn ghost sm" data-scmotion="${s.id}" ${s.pick ? '' : 'disabled'}>🎬 ${C.mode === 'talk' && s.vo ? 'ทำคลิปพูด' : 'ทำภาพเคลื่อนไหว'}</button>
    </div>
    ${s.clip ? `<span class="muted" style="font-size:12px">คลิป: ${st(cj) || '—'} ${cv ? `<a href="api/comfy/out/${cj.id}/${encodeURIComponent(cv.f)}" target="_blank" rel="noopener">ดู</a>` : ''}</span>` : s.pick ? '<span class="muted" style="font-size:12px">ยังไม่ทำคลิป · ตอนต่อจะใช้ภาพที่เลือกซูมช้าแทน</span>' : ''}
  </div>`;
}
let SK_DRAW = false;
function drawSkclip() {
  const w = document.getElementById('scw'); if (!w || SK_DRAW) return;
  SK_DRAW = true; try { const a = document.activeElement; if (a && w.contains(a)) a.blur(); skDraw(w); } finally { SK_DRAW = false; }
}
function skDraw(w) {
  if (!SK || SK.id !== ST.itemId) { w.innerHTML = `<section class="card" style="gap:8px"><b>🎬 สร้างคลิปจากเรื่องนี้</b><span class="muted" style="font-size:13px">ทำภาพทีละช็อตบน pod → เลือกภาพ → ทำคลิป/เสียง → ต่อเป็นคลิปเดียว (เรื่องจะถูกบันทึกลงโฟลเดอร์ที่เลือกอยู่)</span><button type="button" class="btn" id="scstart">🎬 เริ่มทำคลิป</button></section>`; $('#scstart').onclick = skStart; return; }
  const C = SK.clip; const sum = skSum(C); const tot = sum + C.lead + C.tail; const R = SK.render; const O = C.out;
  const chip = (k, v, l, cur) => `<button type="button" class="chip" data-scset="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`;
  const vsel = (cur, attr) => `<select ${attr}><option value="">— เลือกเสียง —</option>${scVoiceList(cur).map((v) => `<option value="${v.id}"${v.id === cur ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>`;
  const cast = [...new Set([...(ST.res?.input?.cast || []).map((c) => c.name), ...C.shots.map((s) => s.who)].filter(Boolean))];
  const refOpts = [...Object.values(DM.chars || {}).map((ch) => { const p = ch.poses.find((x) => x.id === ch.main) || ch.poses[0]; return p && { t: 'pose', slug: ch.slug, id: p.id, name: ch.name || ch.slug, url: p.url, ic: '🧑' }; }),
    ...(DM.locs || []).map((m) => { const im = m.imgs.find((x) => x.id === m.main) || m.imgs[0]; return im && { t: 'loc', slug: m.slug, id: im.id, name: m.name || m.slug, url: im.url, ic: '🎬' }; }),
    ...(DM.props || []).map((p) => { const im = prMain(p); return im && { t: 'prop', slug: p.slug, id: im.id, name: p.title || p.slug, url: im.url, ic: '📦' }; })].filter(Boolean);
  const TSK = ST.res?.kind === 'tstory'; const N = C.shots.length;
  const firstImg = (s) => { for (const id of [...(s.tries || [])].reverse()) { const j = skJob(id); const o = j?.status === 'done' && (j.outputs || []).find((x) => x.kind === 'image'); if (o) return { job: j.id, f: o.f }; } return null; };
  const cnt = { img: C.shots.filter((s) => firstImg(s)).length, pick: C.shots.filter((s) => s.pick).length, voice: C.shots.filter((s) => s.audio?.f && s.audio.text === s.vo).length, clip: C.shots.filter((s) => s.clip && skJob(s.clip)?.status === 'done').length, wait: C.shots.filter((s) => (s.tries || []).some((id) => ['waiting', 'queued', 'running'].includes(skJob(id)?.status))).length };
  const qs = (n, t, sub, btn, done) => `<div class="row" style="gap:10px;align-items:center;padding:10px;border-radius:14px;background:${done ? '#e9f7ee' : 'var(--s2)'}"><b style="width:28px;height:28px;border-radius:50%;background:${done ? '#1a7f37' : 'var(--ink,#1F2A44)'};color:#fff;display:grid;place-items:center;flex:none">${done ? '✓' : n}</b><div style="flex:1;min-width:0"><b style="font-size:14px">${t}</b><div class="muted" style="font-size:12px">${sub}</div></div>${btn}</div>`;
  const quick = TSK ? `<section class="card" style="gap:8px" id="scquick"><b>⚡ ทำคลิปทีละขั้น (กดจากบนลงล่าง)</b>
    ${qs(1, '🎨 ทำภาพทุกช็อต', cnt.wait ? `กำลังทำ/รอ pod ${cnt.wait} ช็อต · เสร็จ ${cnt.img}/${N}` : `มีภาพแล้ว ${cnt.img}/${N} ช็อต`, C.shots.some((s) => !(s.tries || []).length) ? `<button type="button" class="btn sm" id="scshotall"${SK.sbusy ? ' disabled' : ''}>${SK.sbusy ? `กำลังส่ง ${SK.sbusy}` : 'ส่งทำ'}</button>` : '', cnt.img === N)}
    ${qs(2, '👆 เลือกภาพ', `เลือกแล้ว ${cnt.pick}/${N} · กดเพื่อใช้ภาพล่าสุดของทุกช็อตที่ยังไม่เลือก (เปลี่ยนเองได้ในรายช็อต)`, cnt.img > cnt.pick ? '<button type="button" class="btn sm" id="scautopick">ใช้ภาพล่าสุด</button>' : '', cnt.pick === N)}
    ${qs(3, '🎙️ เสียงพี่หลวง', `ทำแล้ว ${cnt.voice}/${N} ช็อต`, cnt.voice < N ? `<button type="button" class="btn sm" id="scvoiceall"${SK.vbusy ? ' disabled' : ''}>${SK.vbusy ? `กำลังทำ ${SK.vbusy}` : 'ทำเสียง'}</button>` : '', cnt.voice === N)}
    ${qs(4, '🎬 ให้ภาพขยับ <span class="muted" style="font-weight:400">(ไม่บังคับ)</span>', `ขยับแล้ว ${cnt.clip}/${N} · ไม่ทำ = ใช้ภาพนิ่งซูม`, cnt.pick > cnt.clip ? '<button type="button" class="btn ghost sm" data-scall="motion">ทำคลิป</button>' : '', cnt.clip === N)}
    ${qs(5, '📦 ต่อเป็นคลิป', R?.status === 'working' ? `กำลังต่อคลิป… ${esc(R.step || '')}` : O?.f ? 'ต่อแล้ว · ดูคลิปด้านล่าง' : 'ใส่ซับ ป้าย เสียงประกอบให้อัตโนมัติ', R?.status === 'working' ? '' : '<button type="button" class="btn sm" id="scrender2">ต่อคลิป</button>', !!O?.f && R?.status !== 'working')}
    <span class="muted" style="font-size:12px">ขั้น 1 และ 4 ใช้ pod · ส่งไว้ได้เลย ระบบจะเก็บเข้าคิวรอตอนเปิด pod</span></section>` : '';
  w.innerHTML = `${quick}<section class="card" style="gap:12px" id="scbox"><div class="row between"><b>🎬 ${TSK ? 'ตั้งค่าและแก้ทีละช็อต' : 'สร้างคลิปจากเรื่องนี้'}</b>${skBusy() ? '<span class="bd-tag">กำลังทำ</span>' : ''}</div>${TSK ? '<details id="scmore"><summary class="muted" style="font-size:13px">เปิดดู (ไม่ต้องแตะก็ได้ ถ้าใช้ตามขั้นด้านบน)</summary><div style="display:flex;flex-direction:column;gap:12px;margin-top:10px">' : ''}
    <div class="f"><b style="font-size:14px">วิธีเล่าเรื่อง</b><div class="chips">${SK_MODE.map(([v, l]) => chip('mode', v, l, C.mode)).join('')}</div></div>
    ${C.mode === 'nar' ? `<label class="f">เสียงผู้บรรยาย${vsel(C.voice, 'id="scvoice"')}</label>` : ''}
    ${C.mode === 'talk' ? `<div class="f"><b style="font-size:14px">เสียงตัวละคร</b>${cast.length ? cast.map((n) => `<label class="row" style="gap:6px"><span style="min-width:80px">${esc(n)}</span>${vsel(C.voices?.[n] || '', `data-scvc="${esc(n)}"`)}</label>`).join('') : '<span class="muted" style="font-size:13px">ยังไม่มีผู้พูด · เลือกผู้พูดในแต่ละช็อต</span>'}</div>` : ''}
    ${C.mode !== 'none' ? `<label class="f">ความเร็วเสียง <select id="scspeed">${[0.9, 1, 1.1, 1.2, 1.3].map((v) => `<option value="${v}"${Number(C.speed) === v ? ' selected' : ''}>${v}×</option>`).join('')}</select></label>` : ''}
    <div class="f"><b style="font-size:14px">ความยาวรวม <span class="muted" style="font-weight:400">(ตอนนี้ ${tot.toFixed(1)} วิ = ช็อต ${sum.toFixed(1)} + เข้า ${C.lead} + ออก ${C.tail})</span></b><div class="chips">${SK_TOT.map(([v, l]) => chip('total', v, l, C.total)).join('')}</div>${C.total && Math.abs(tot - C.total) > 1 ? `<span class="muted" style="font-size:12px">ยังไม่ตรง ${C.total} วิ · กด ✨ ให้ AI จัดทั้งเรื่อง หรือแก้วินาทีเอง</span>` : ''}</div>
    <div class="grid2"><label class="f">ช่วงเข้าคลิป (ค้างภาพ+เฟดเข้า)<select id="sclead">${SK_EDGE.map((v) => `<option value="${v}"${Number(C.lead) === v ? ' selected' : ''}>${v ? `${v} วิ` : 'ไม่มี'}</option>`).join('')}</select></label>
      <label class="f">ช่วงจบคลิป (ค้างภาพ+เฟดออก)<select id="sctail">${SK_EDGE.map((v) => `<option value="${v}"${Number(C.tail) === v ? ' selected' : ''}>${v ? `${v} วิ` : 'ไม่มี'}</option>`).join('')}</select></label></div>
    <label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="scfun"${C.fun ? ' checked' : ''}> <span>🎉 ลูกเล่นสายฮา <span class="muted" style="font-size:12px">ซับทีละคำตัวใหญ่ · ป้ายเหลือง · ซูมกระแทก · เสียงฟิ้ว/ป๊อป</span></span></label>
    <div class="f"><b style="font-size:14px">ต่อระหว่างช็อต</b><div class="chips">${chip('xf', 'cut', 'ตัดตรง', C.xf)}${chip('xf', 'dip', 'จางผ่านดำ', C.xf)}</div></div>
    <div class="f"><b style="font-size:14px">🎵 เสียงพื้นหลัง <span class="muted" style="font-weight:400">ไม่บังคับ · พิมพ์ไทยได้</span></b><div class="row" style="gap:6px"><input id="scbg" type="text" maxlength="300" value="${esc(C.bg?.text || '')}" placeholder="เช่น เพลงบรรเลงสดใส กีตาร์โปร่งเบาๆ" style="flex:1"><button type="button" class="btn ghost sm" id="scbgo">${C.bg?.f ? 'ทำใหม่' : 'สร้าง'}</button></div>
      <div class="row" style="gap:6px">${C.bg?.f ? `<audio controls preload="none" src="api/sclip/${SK.id}/audio/${C.bg.f}" style="height:32px;flex:1"></audio>` : ''}${C.mode !== 'none' ? `<select id="sclvl" aria-label="ความดัง">${[['low', 'เบา'], ['mid', 'กลาง'], ['high', 'ดัง']].map(([v, l]) => `<option value="${v}"${C.bg?.lvl === v ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div></div>
    <div class="f"><b style="font-size:14px">ภาพอ้างอิง <span class="muted" style="font-weight:400">ส่งไปทุกช็อต · สูงสุด 4 · ในพรอมต์เรียก image1, image2…</span></b>
      <div class="ig-sel">${C.refs.length ? C.refs.map((r, i) => `<div class="ig-ref"><img src="${esc(r.url)}" alt=""><span class="ig-n">image${i + 1}</span><button type="button" class="ig-x" data-scunref="${i}" aria-label="เอาออก">✕</button></div>`).join('') : '<span class="muted" style="font-size:13px">ยังไม่ได้เลือก (สร้างจากข้อความล้วน)</span>'}</div>
      ${refOpts.length ? `<details><summary class="muted" style="font-size:13px">+ เลือกจากคลัง (ตัวละคร ฉาก สินค้า ทุกเรื่อง)</summary><div class="chips" style="margin-top:6px">${refOpts.map((r, i) => `<button type="button" class="chip" data-scref="${i}" aria-pressed="${C.refs.some((x) => x.t === r.t && x.slug === r.slug)}">${r.ic} ${esc(String(r.name).slice(0, 24))}</button>`).join('')}</div></details>` : ''}</div>
    <div class="f"><b style="font-size:14px">✨ ให้ AI จัดทั้งเรื่อง</b><span class="muted" style="font-size:12px">จัดวินาทีให้พอดีความยาว เขียนบท${C.mode === 'nar' ? 'บรรยาย' : C.mode === 'talk' ? 'พูด' : ''}ไทย และอ้างภาพ image1… ให้ · แก้ต่อเองได้ทุกช่อง</span>
      <div class="row" style="gap:6px"><input id="scaskall" type="text" maxlength="600" value="${esc(SK.ask._all || '')}" placeholder="สั่งเพิ่ม (ไม่บังคับ) เช่น เปิดเรื่องให้ลุ้น จบด้วยโชว์สินค้า" style="flex:1"><button type="button" class="btn ghost sm" id="scaiall">✨ จัดให้</button>${C.prevAll ? '<button type="button" class="btn ghost sm" id="scundoall">↩️ ย้อน</button>' : ''}</div></div>
    ${C.shots.map((s, i) => skShotHtml(C, s, i)).join('')}
    <button type="button" class="btn ghost sm" id="scadd">+ เพิ่มช็อต</button>
    <div class="grid2"><button type="button" class="btn ghost" data-scall="shot">🎨 ภาพทุกช็อตที่ยังไม่มี</button>${C.mode !== 'none' ? '<button type="button" class="btn ghost" data-scall="voice">🎙️ เสียงทุกช็อต</button>' : ''}<button type="button" class="btn ghost" data-scall="motion">🎬 คลิปทุกช็อตที่เลือกภาพแล้ว</button></div>
    ${TSK ? '</div></details>' : ''}
    <button type="button" class="btn" id="scrender" ${R?.status === 'working' ? 'disabled' : ''}>${R?.status === 'working' ? `กำลังต่อคลิป… ${esc(R.step || '')}` : '📦 ต่อเป็นคลิป'}</button>
    ${R?.status === 'error' ? `<span style="color:var(--bad,#c00);font-size:13px">ต่อคลิปไม่สำเร็จ: ${esc(R.error)}</span>` : ''}
    ${O?.f ? `<div class="card" style="gap:8px;padding:12px"><b>คลิปล่าสุด · ${O.sec?.toFixed?.(1) || ''} วิ</b><video controls playsinline preload="metadata" src="api/sclip/${SK.id}/file/${O.f}" style="width:100%;max-height:70vh;background:#000;border-radius:10px"></video>
      <div class="grid2"><a class="btn dark" href="api/sclip/${SK.id}/file/${O.f}?dl=1">⬇️ ดาวน์โหลด MP4</a>${O.srt ? `<a class="btn ghost" href="api/sclip/${SK.id}/file/${O.srt}?dl=1">ซับ .srt</a>` : ''}</div>${fhdBox('sclip', SK.id)}
      ${O.warn?.length ? `<details><summary class="muted" style="font-size:13px">หมายเหตุ ${O.warn.length} ข้อ</summary><ul style="margin:4px 0;padding-left:18px;font-size:12px">${O.warn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}</div>` : ''}
  </section>`;
  const sh = (id) => C.shots.find((s) => s.id === id);
  w.querySelectorAll('[data-scset]').forEach((b) => b.onclick = () => { const k = b.dataset.scset; C[k] = k === 'total' ? Number(b.dataset.v) : b.dataset.v; skSave(); drawSkclip(); });
  const on = (sel, ev, fn) => w.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn));
  on('#scvoice', 'change', (e) => { C.voice = e.target.value; skSave(); });
  on('[data-scvc]', 'change', (e) => { C.voices = { ...(C.voices || {}), [e.target.dataset.scvc]: e.target.value }; skSave(); });
  on('#scspeed', 'change', (e) => { C.speed = Number(e.target.value); skSave(); });
  on('#sclead', 'change', (e) => { C.lead = Number(e.target.value); skSave(); drawSkclip(); });
  on('#scfun', 'change', (e) => { C.fun = e.target.checked; skSave(); });
  on('#sctail', 'change', (e) => { C.tail = Number(e.target.value); skSave(); drawSkclip(); });
  on('#scbg', 'input', (e) => { C.bg = { ...(C.bg || {}), text: e.target.value }; skSave(); });
  on('#sclvl', 'change', (e) => { C.bg = { ...(C.bg || {}), lvl: e.target.value }; skSave(); });
  on('[data-scsec]', 'change', (e) => { const s = sh(e.target.dataset.scsec); s.sec = Math.max(0.5, Math.min(15, Math.round((Number(e.target.value) || 4) * 10) / 10)); skSave(); drawSkclip(); });
  on('[data-scvo]', 'input', (e) => { sh(e.target.dataset.scvo).vo = e.target.value; skSave(); });
  on('[data-scwho]', 'change', (e) => { sh(e.target.dataset.scwho).who = e.target.value; skSave(); drawSkclip(); });
  on('[data-scimg]', 'input', (e) => { sh(e.target.dataset.scimg).img = e.target.value; skSave(); });
  on('[data-scmo]', 'input', (e) => { sh(e.target.dataset.scmo).mo = e.target.value; skSave(); });
  on('[data-scask]', 'input', (e) => { SK.ask[e.target.dataset.scask] = e.target.value; });
  on('#scaskall', 'input', (e) => { SK.ask._all = e.target.value; });
  w.querySelectorAll('[data-scmv]').forEach((b) => b.onclick = () => { const [id, d] = b.dataset.scmv.split('|'); const i = C.shots.findIndex((s) => s.id === id); const j = i + Number(d); if (j < 0 || j >= C.shots.length) return; [C.shots[i], C.shots[j]] = [C.shots[j], C.shots[i]]; skSave(); drawSkclip(); });
  w.querySelectorAll('[data-scdel]').forEach((b) => b.onclick = () => { if (!scSure(b, 'แตะอีกครั้งเพื่อลบ')) return; C.shots = C.shots.filter((s) => s.id !== b.dataset.scdel); skSave(); drawSkclip(); });
  $('#scadd').onclick = () => { C.shots.push({ id: Math.random().toString(36).slice(2, 10), img: '', mo: '', sec: 3, vo: '', who: '' }); skSave(); drawSkclip(); };
  w.querySelectorAll('[data-scref]').forEach((b) => b.onclick = () => { const r = refOpts[Number(b.dataset.scref)]; const k = C.refs.findIndex((x) => x.t === r.t && x.slug === r.slug); if (k >= 0) C.refs.splice(k, 1); else { if (C.refs.length >= 4) return toast('ภาพอ้างอิงเต็ม 4 ภาพแล้ว'); C.refs.push({ t: r.t, slug: r.slug, id: r.id, name: r.name, url: r.url }); } skSave(); drawSkclip(); });
  w.querySelectorAll('[data-scunref]').forEach((b) => b.onclick = () => { C.refs.splice(Number(b.dataset.scunref), 1); skSave(); drawSkclip(); });
  w.querySelector('#scautopick')?.addEventListener('click', async (e) => { e.currentTarget.disabled = true; let n = 0; for (const s of C.shots) { if (s.pick) continue; const p = firstImg(s); if (!p) continue; await skAct('/pick', { shotId: s.id, job: p.job, f: p.f }); n++; } toast(`เลือกภาพแล้ว ${n} ช็อต`); });
  // ทำเสียงทีละช็อต (คำขอสั้น ไม่โดนตัดการเชื่อมต่อ) · เรื่องจากเล่ากระแส = ผู้บรรยายเสียงพี่หลวงเสมอ
  // ส่งทำภาพทีละช็อต (ข้ามช็อตที่ส่งแล้ว · กันกดซ้ำ)
  w.querySelector('#scshotall')?.addEventListener('click', async () => {
    if (SK.sbusy) return; const todo = C.shots.filter((s) => !(s.tries || []).length); let i = 0, bad = 0;
    for (const s of todo) { SK.sbusy = `${++i}/${todo.length}`; drawSkclip(); try { const x = await api(`api/sclip/${SK.id}/shot`, { method: 'POST', body: { shotId: s.id } }); if (x.clip) { SK.clip = x.clip; SK.jobs = x.jobs; } } catch (e) { bad++; if (bad >= 2) { toast(e.message); break; } } }
    SK.sbusy = ''; drawSkclip(); skPoll(); toast(bad ? `ส่งไม่สำเร็จ ${bad} ช็อต ลองกดอีกครั้ง` : `ส่งทำภาพ ${i} ช็อตแล้ว`);
  });
  w.querySelector('#scvoiceall')?.addEventListener('click', async () => {
    if (C.mode !== 'nar' || !C.voice) { C.mode = 'nar'; C.voice = C.voice || SK_LUANG; SK.dirty = true; await skSaveNow(); }
    const todo = C.shots.filter((s) => s.vo && !(s.audio?.f && s.audio.text === s.vo)); let i = 0, bad = 0;
    for (const s of todo) { SK.vbusy = `${++i}/${todo.length}`; drawSkclip(); try { const x = await api(`api/sclip/${SK.id}/voice`, { method: 'POST', body: { shotId: s.id } }); SK.clip = x.clip; SK.jobs = x.jobs; } catch (e) { bad++; if (bad >= 2) { toast(e.message); break; } } }
    SK.vbusy = ''; drawSkclip(); toast(bad ? `ทำเสียงไม่สำเร็จ ${bad} ช็อต ลองกดอีกครั้ง` : 'ทำเสียงครบแล้ว');
  });
  w.querySelector('#scrender2')?.addEventListener('click', () => document.getElementById('scrender')?.click());
  const mo = w.querySelector('#scmore'); if (mo) { mo.open = !!SK.moreOpen; mo.addEventListener('toggle', () => { SK.moreOpen = mo.open; }); }
  w.querySelectorAll('[data-scpick]').forEach((b) => b.onclick = () => { const [id, job, f] = b.dataset.scpick.split('|'); const s = sh(id); const un = s.pick?.job === job && s.pick?.f === f; skAct('/pick', { shotId: id, job: un ? '' : job, f }); });
  w.querySelectorAll('[data-scai]').forEach((b) => b.onclick = async () => { b.disabled = true; b.textContent = 'AI กำลังปรับ…'; const x = await skAct('/ai', { shotId: b.dataset.scai, ask: SK.ask[b.dataset.scai] || '', clip: skUser(C) }, 'AI ปรับแล้ว · แก้ต่อได้ / ↩️ ย้อนได้'); if (x) SK.ask[b.dataset.scai] = ''; });
  w.querySelectorAll('[data-scundo]').forEach((b) => b.onclick = () => skAct('/undo', { shotId: b.dataset.scundo }, 'ย้อนแล้ว'));
  const aa = $('#scaiall'); if (aa) aa.onclick = async () => { aa.disabled = true; aa.textContent = 'AI กำลังจัด… (10–40 วิ)'; const x = await skAct('/ai', { ask: SK.ask._all || '', clip: skUser(C) }, 'AI จัดทั้งเรื่องแล้ว · แก้ต่อได้ / ↩️ ย้อนได้'); if (x) SK.ask._all = ''; };
  const ua = $('#scundoall'); if (ua) ua.onclick = () => skAct('/undo', {}, 'ย้อนแล้ว');
  w.querySelectorAll('[data-scshot]').forEach((b) => b.onclick = () => { if (!scSure(b, 'แตะอีกครั้ง: ส่งสร้าง 2 ภาพ')) return; skAct('/shot', { shotId: b.dataset.scshot }, 'ส่งสร้างภาพแล้ว'); });
  w.querySelectorAll('[data-scvoice]').forEach((b) => b.onclick = () => { if (!scSure(b, 'แตะอีกครั้ง: ทำเสียง (ใช้เครดิต)')) return; b.disabled = true; skAct('/voice', { shotId: b.dataset.scvoice }, 'ทำเสียงแล้ว'); });
  w.querySelectorAll('[data-scmotion]').forEach((b) => b.onclick = () => { if (!scSure(b, 'แตะอีกครั้ง: ส่งทำคลิป')) return; skAct('/motion', { shotId: b.dataset.scmotion }, 'ส่งทำคลิปแล้ว'); });
  w.querySelectorAll('[data-scall]').forEach((b) => b.onclick = () => { if (!scSure(b, 'แตะอีกครั้งเพื่อยืนยัน')) return; b.disabled = true; b.textContent = 'กำลังส่ง…'; skAct('/all', { step: b.dataset.scall }, 'ส่งแล้ว'); });
  const bg = $('#scbgo'); if (bg) bg.onclick = () => { if (!scSure(bg, 'แตะอีกครั้ง (ใช้เครดิต)')) return; bg.disabled = true; bg.textContent = 'กำลังสร้าง…'; skAct('/bg', { text: C.bg?.text || '' }, 'สร้างเสียงพื้นหลังแล้ว'); };
  $('#scrender').onclick = () => skAct('/render', {}, 'เริ่มต่อคลิป');
}
// ===== 🗂️ ผลงาน: เฉพาะงานที่เสร็จแล้ว (แยกจากหน้าสร้าง/ติดตาม) · เก็บถาวร + Drive McRich-Studio/ผลงาน/<ประเภท>/ =====
const DW = { d: null, type: '', hd: '', posted: '', q: '' };
const dwDur = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');
async function doneWorksView() {
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('works')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('works')}<section class="card"><span class="muted">กำลังรวมผลงาน…</span></section></main>${nav('profile')}`;
  try { DW.d = await api('api/works'); } catch (e) { DW.d = { items: [], types: {}, err: e.message }; }
  drawDoneWorks();
}
function dwCard(w) {
  const main = w.files.find((f) => f.k === w.main) || w.files[0]; const u = (f, dl) => `api/works/${w.id}/file/${f.k}${dl ? '?dl=1' : ''}`;
  const others = w.files.filter((f) => f !== main);
  return `<article class="card" style="padding:10px;gap:6px;background:var(--s2)">
    <div style="display:flex;gap:10px;align-items:flex-start">
      ${main?.here ? `<a href="${u(main)}" target="_blank" rel="noopener" style="flex:0 0 96px"><img src="api/works/${w.id}/thumb" alt="" loading="lazy" style="width:96px;height:128px;object-fit:cover;border-radius:8px;background:#000"></a>` : `<div style="flex:0 0 96px;height:128px;border-radius:8px;background:var(--s1, #222);display:flex;align-items:center;justify-content:center;font-size:12px;text-align:center;padding:4px" class="muted">ไฟล์อยู่ใน Drive</div>`}
      <div style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1">
        <b style="font-size:14px">${esc(w.title)}</b>
        <span style="display:flex;gap:4px;flex-wrap:wrap"><span class="bd-tag">${esc(w.typeLabel)}</span>${w.kind === 'video' ? `<span class="bd-tag">${w.hd ? '⬆️ 1080p' : 'ยังไม่ HD'}</span>` : w.hd ? '<span class="bd-tag">⬆️ HD</span>' : ''}${w.posted ? '<span class="bd-tag ok">✅ โพสต์แล้ว</span>' : ''}${w.dur ? `<span class="bd-tag">${dwDur(w.dur)}</span>` : ''}</span>
        <span class="muted" style="font-size:12px">${new Date(w.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        <span class="muted" style="font-size:12px">📁 ${w.inDrive ? `<a href="${w.driveDir || '#'}" target="_blank" rel="noopener">${esc(w.drivePath)}</a> ✅` : `${esc(w.drivePath)} (กำลังขึ้น Drive…)`}</span>
      </div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${main?.here ? `<a class="btn sm" href="${u(main, 1)}">⬇️ โหลด${main.hd ? ' HD' : ''}</a>` : main?.drive ? `<a class="btn sm" href="${main.drive}" target="_blank" rel="noopener">เปิดใน Drive</a>` : ''}
      ${w.caption ? `<button type="button" class="btn ghost sm" data-wkcap="${w.id}">📋 คัดลอกแคปชั่น</button>` : ''}
      <button type="button" class="btn ghost sm" data-wkpost="${w.id}">${w.posted ? '↩️ ยังไม่โพสต์' : '✅ โพสต์แล้ว'}</button>
      <a class="btn ghost sm" href="#plan?tab=ep">📅 วางแผนโพสต์</a>
      ${!w.hd && w.page ? `<a class="btn ghost sm" href="${esc(w.page)}">⬆️ ทำ HD (หน้างาน)</a>` : ''}
    </div>
    ${others.length ? `<details><summary class="muted" style="font-size:12px">ไฟล์อื่น ${others.length} ไฟล์</summary><div style="display:flex;flex-direction:column;gap:4px;margin-top:4px">${others.map((f) => `<span style="font-size:12px">${esc(f.label || f.name)} · ${f.here ? `<a href="${u(f, 1)}">⬇️ โหลด</a>` : ''}${f.drive ? ` <a href="${f.drive}" target="_blank" rel="noopener">Drive</a>` : ''}</span>`).join('')}</div></details>` : ''}
  </article>`;
}
function drawDoneWorks() {
  const d = DW.d || { items: [] }; const T = d.types || {};
  const q = DW.q.trim().toLowerCase();
  const list = d.items.filter((w) => (!DW.type || w.type === DW.type) && (!DW.hd || (DW.hd === 'y') === !!w.hd) && (!DW.posted || (DW.posted === 'y') === !!w.posted) && (!q || `${w.title} ${w.group}`.toLowerCase().includes(q)));
  const cnt = (t) => d.items.filter((w) => w.type === t).length;
  const chip = (k, v, l) => `<button type="button" class="chip" data-wkf="${k}|${v}" aria-pressed="${DW[k] === v}">${l}</button>`;
  // ละคร: จัดกลุ่มตามเรื่อง · อื่นๆ เรียงตามวันที่
  const groups = []; for (const w of list) { const g = w.type === 'drama' ? `🎞️ ${w.group}` : ''; let G = groups.find((x) => x.g === g); if (!G) groups.push(G = { g, items: [] }); G.items.push(w); }
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('works')}
    <p class="bd-hint">เฉพาะงานที่เสร็จแล้ว · งานที่กำลังทำดูที่ ⚙️ ComfyUI / หน้าสร้าง · ทุกผลงานขึ้น Drive อัตโนมัติ${d.drive ? ` <a href="${d.drive}" target="_blank" rel="noopener">เปิดโฟลเดอร์ผลงาน</a>` : ' (เชื่อม Google Drive ที่โปรไฟล์ก่อน)'} · ไฟล์บนเซิร์ฟเวอร์เก็บ 30 วัน ใน Drive เก็บถาวร</p>
    ${d.err ? `<section class="card"><span class="ig-warn">${esc(d.err)}</span></section>` : ''}
    <div class="chips" style="flex-wrap:wrap">${chip('type', '', `ทั้งหมด ${d.items.length}`)}${Object.entries(T).filter(([t]) => cnt(t)).map(([t, l]) => chip('type', t, `${l} ${cnt(t)}`)).join('')}</div>
    <div class="chips" style="flex-wrap:wrap">${chip('hd', '', 'ทุกความชัด')}${chip('hd', 'y', '⬆️ HD')}${chip('hd', 'n', 'ยังไม่ HD')}${chip('posted', '', 'ทุกสถานะ')}${chip('posted', 'n', 'ยังไม่โพสต์')}${chip('posted', 'y', 'โพสต์แล้ว')}</div>
    <input type="search" id="wkq" value="${esc(DW.q)}" placeholder="ค้นชื่อผลงาน / ชื่อเรื่อง" style="width:100%">
    ${list.length ? groups.map((G) => `${G.g ? `<h3 style="margin:8px 0 0;font-size:15px">${esc(G.g)}</h3>` : ''}<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px">${G.items.map(dwCard).join('')}</div>`).join('') : `<section class="card"><span class="muted">${d.items.length ? 'ไม่มีผลงานตามตัวกรองนี้' : 'ยังไม่มีผลงานที่เสร็จ · งานที่เสร็จจากหน้าสร้างจะขึ้นที่นี่เอง'}</span></section>`}
  </main>${nav('profile')}`;
  app.querySelectorAll('[data-wkf]').forEach((b) => b.onclick = () => { const [k, v] = b.dataset.wkf.split('|'); DW[k] = v; drawDoneWorks(); });
  const qi = $('#wkq'); if (qi) qi.oninput = () => { DW.q = qi.value; clearTimeout(DW.t); DW.t = setTimeout(() => { drawDoneWorks(); const n = $('#wkq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); };
  app.querySelectorAll('[data-wkcap]').forEach((b) => b.onclick = async () => { const w = d.items.find((x) => x.id === b.dataset.wkcap); try { await navigator.clipboard.writeText(w.caption); toast('คัดลอกแคปชั่นแล้ว'); } catch { toast('คัดลอกไม่ได้'); } });
  app.querySelectorAll('[data-wkpost]').forEach((b) => b.onclick = async () => { const w = d.items.find((x) => x.id === b.dataset.wkpost); try { const x = await api(`api/works/${w.id}/posted`, { method: 'POST', body: { posted: !w.posted } }); w.posted = x.posted; drawDoneWorks(); } catch (e) { toast(e.message); } });
}
// 🗂️ เก็บภาพจากคิว/หน้าสร้างภาพเป็นผลงาน
const wpinHtml = (j, o) => (o.kind === 'image' && j.status === 'done' ? `<button type="button" class="btn ghost sm" data-wpin="${j.id}|${esc(o.f)}">🗂️ เก็บเป็นผลงาน</button>` : '');
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-wpin]'); if (!b) return; const [job, f] = b.dataset.wpin.split('|'); b.disabled = true;
  try { await api('api/works/pin', { method: 'POST', body: { job, f } }); b.textContent = '✅ อยู่ในผลงานแล้ว'; toast('เก็บเป็นผลงานแล้ว · ดูที่ 🗂️ ผลงาน (ขึ้น Drive อัตโนมัติ)'); } catch (x) { b.disabled = false; toast(x.message); }
});
// ===== 🎬 สร้างวิดีโอ: ทางเข้าเดียวของงานวิดีโอทุกแบบ + คิวงาน (สั่งไว้ตอน pod ปิด → เปิด pod แล้วรันทีเดียว) =====
const VH_OPTS = [
  ['chat', '💬 ตัวละครคุยกัน', 'แนะนำตัว / สัมภาษณ์ก่อนเปิดเรื่อง / คุยกันป้ายยาสินค้า / เขียนเอง · ตัวละคร 1–2 ตัว เสียงประจำตัว ปากตรงเสียง'],
  ['promo', '🛍️ ตัวละครคู่สินค้า', 'ตัวละครพูดรีวิว / เต้นกับสินค้า / แทนคนในคลิปรีวิว · ได้คลิป 9:16 พร้อมซับ ป้ายชื่อสินค้า ราคา'],
  ['story', '🎬 เล่าเรื่องสั้นจากตัวละครไหนก็ได้', 'พิมพ์เรื่องไทย เลือกตัวละคร/ฉาก/สินค้าจากทุกโฟลเดอร์ → AI แบ่งช็อต → ภาพ → คลิป → เสียง → ต่อเป็นคลิปเดียว (ปุ่ม 🎬 ใต้ผลลัพธ์)'],
  ['trend', '🕺 เต้นตาม / แทนคนจากคลิปเทรนด์', 'อัปคลิปเทรนด์ เลือกตัวละคร → เต้นตามหรือแทนคน ยาวได้ถึง 60 วิ (ต่อช่วงให้เอง)'],
  ['board', '🎞️ ละครจากบท', 'บทละคร → ภาพช็อต → คลิปพูด → ต่อเป็นฉากย่อย / ทั้ง EP'],
  ['avatar', '🎥 รีวิวอวตาร', 'คลิปรีวิวจริง → แปลงเป็นอวตาร'],
];
// 🚀 อัปเดตระบบจากมือถือ (แอดมิน) · เซิร์ฟเวอร์เช็กคำสั่งทุก 1 นาที แล้วติดตั้งเอง ~3–5 นาที · ผลแจ้ง LINE
async function dplLoad() {
  const box = $('#dplbox'); if (!box) return; let d;
  try { d = await api('api/admin/deploy'); } catch (x) { box.innerHTML = `<b>🚀 อัปเดตระบบ</b><span class="muted">${esc(x.message)}</span>`; return; }
  if (!document.body.contains(box)) return;
  const t = (ms) => new Date(ms).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }); const L = d.last;
  box.innerHTML = `<b>🚀 อัปเดตระบบ</b>
    <span class="muted" style="font-size:13px">ติดตั้งโค้ดล่าสุดบนเซิร์ฟเวอร์ โดยไม่ต้องเปิดคอม · ใช้ ~3–5 นาที (ระหว่างนั้นแอปอาจสะดุดสั้นๆ) · เสร็จแล้วแจ้ง LINE</span>
    ${L ? `<span style="font-size:13px">ครั้งล่าสุด: ${L.ok ? '✅' : '❌'} ${t(L.done || L.at)} · ${esc(L.from)} → ${esc(L.to)} · สั่งจาก${L.by === 'app' ? 'แอป' : ' Claude'}${L.msg ? `<br><span class="muted">${esc(L.msg)}</span>` : ''}</span>` : '<span class="muted" style="font-size:13px">ยังไม่เคยอัปเดตผ่านปุ่มนี้</span>'}
    ${L && !L.ok && L.tail ? `<details><summary class="muted" style="font-size:12px">ดูข้อความผิดพลาด</summary><pre style="white-space:pre-wrap;font-size:11px">${esc(L.tail)}</pre></details>` : ''}
    ${d.pending ? `<span class="bd-tag">⏳ ส่งคำสั่งแล้ว ${t(d.pending.at)} · รอเซิร์ฟเวอร์เริ่ม (ภายใน 1 นาที)</span>` : '<button type="button" class="btn sm" id="dplgo">🚀 อัปเดตระบบตอนนี้</button>'}`;
  const b = $('#dplgo'); if (b) b.onclick = async () => { if (!confirm('อัปเดตระบบตอนนี้? (~3–5 นาที · งานที่กำลังประกอบคลิปบนเซิร์ฟเวอร์อาจต้องสั่งใหม่)')) return; b.disabled = true; try { await api('api/admin/deploy', { method: 'POST' }); toast('ส่งคำสั่งอัปเดตแล้ว · เสร็จจะแจ้งทาง LINE'); } catch (x) { toast(x.message); } dplLoad(); };
  clearTimeout(dplLoad.t); if (d.pending) dplLoad.t = setTimeout(() => { if (document.body.contains(box)) dplLoad(); }, 30000);
}
// 🟢🔴 สถานะ pod + ปุ่มเปิด/ปิด (ต้องมี Runpod API key)
async function vhPod() {
  const box = $('#vhpodbox'); if (!box) return;
  let p; try { p = await api('api/comfy/pod'); } catch (x) { box.innerHTML = `<span class="muted" style="font-size:13px">เช็กสถานะไม่ได้: ${esc(x.message)}</span>`; return; }
  if (!document.body.contains(box)) return;
  const st = p.info?.status; const run = st === 'RUNNING';
  const line = !p.pod ? '⚪ ยังไม่ได้ใส่ Pod ID (ช่อง Pod ID ว่าง = พักไว้ ไม่เปิดเอง)'
    : p.ready ? `🟢 pod พร้อมทำงาน${p.info?.gpu ? ` · ${esc(p.info.gpu)}` : ''}`
    : p.gate ? `🟡 กำลังเปิด/ตั้งค่า pod อัตโนมัติ (เริ่ม ${Math.round((Date.now() - p.gate.at) / 60000)} นาทีที่แล้ว · ปกติ 10–20 นาที · เกิน ${p.bootMax} นาทีปิดให้เอง)`
    : p.pendingStart ? '⏳ กำลังหาเครื่องเปิด pod (เครื่องเดิมไม่มี GPU ว่าง)'
    : run ? '🟡 pod เปิดอยู่ แต่ ComfyUI ยังไม่พร้อม' : st ? '🔴 pod ปิดอยู่ (ไม่เสียค่า GPU)' : '⚪ ยังไม่รู้สถานะ';
  box.innerHTML = `<b style="font-size:14px">${line}</b>
    ${run && p.upMin ? `<span style="font-size:13px">⏱️ เปิดมาแล้ว ${p.upMin >= 60 ? `${Math.floor(p.upMin / 60)} ชม. ${p.upMin % 60} นาที` : `${p.upMin} นาที`} · ประมาณ $${p.cost} (~${Math.round(p.cost * 35)} บาท) · $${p.rate}/ชม.</span>` : ''}
    ${p.gate ? `<span style="font-size:12px">${p.gate.bootSent ? '🤖 สั่ง boot.sh เองแล้ว · กำลังก๊อปโมเดล/ตั้งค่า' : '🤖 รอ Jupyter ของ pod ขึ้น แล้วระบบจะสั่ง boot.sh เอง (ลองทุก 1 นาที)'}</span>` : ''}
    ${p.round && (run || p.gate || p.pendingStart) ? `<span style="font-size:13px">💰 งบรอบนี้ ${p.round.capThb} บาท · ใช้ไป ~${Math.round(p.cost * 35)} บาท (${Math.min(100, Math.round((p.cost * 35 * 100) / p.round.capThb))}%) · ครบงบ: พักงานที่เหลือ + ปิด pod ให้เอง</span>` : ''}
    ${!run && !p.gate && !p.pendingStart && p.hasKey && p.pod ? `<span style="font-size:13px">🗂️ ${p.est?.jobs ? `งานรอ ${p.est.jobs} งาน · ประมาณ ${p.est.min} นาที (รวมตั้งค่า pod) ≈ ${p.est.thb} บาท` : 'ไม่มีงานรอ'}</span>
      <label class="f" for="vhbud" style="margin:0;font-size:13px">งบสูงสุดรอบนี้<select id="vhbud" style="width:auto;min-height:0;padding:6px 10px;font-size:14px"><option value="">อัตโนมัติ ${p.est?.autoThb || 40} บาท (เผื่อ 50%)</option>${[50, 100, 200, 300, 500].map((b) => `<option value="${b}">${b} บาท</option>`).join('')}</select></label>` : ''}
    ${p.info?.error ? `<span class="ig-warn" style="font-size:12px">${esc(p.info.error)}</span>` : ''}
    ${p.balance ? (p.balance.usd != null ? `<span style="font-size:13px"${p.balance.usd < 10 ? ' class="ig-warn"' : ''}>💳 เงินใน Runpod $${p.balance.usd.toFixed(2)} (~${Math.round(p.balance.usd * 35).toLocaleString('th-TH')} บาท) · เปิด pod ได้อีก ~${Math.floor(p.balance.usd / (p.rate || 1.4))} ชม. ที่ $${p.rate}/ชม.${p.balance.usd < 10 ? ' · ใกล้หมด ควรเติม' : ''}</span>` : `<span class="muted" style="font-size:12px">💳 ${esc(p.balance.error)}${p.balance.denied ? ' · Runpod → Settings → API Keys → แก้คีย์ที่ใช้กับ Mc Rich ให้มี Billing: Read (หรือสร้างคีย์ใหม่แล้วใส่ใน Mc Rich)' : ''}</span>`) : ''}
    ${p.noGpuSince ? `<span class="muted" style="font-size:12px">⏳ เครื่องเดิมไม่มี GPU ว่างตั้งแต่ ${new Date(p.noGpuSince).toLocaleTimeString('th-TH', { timeStyle: 'short' })}${p.autoNew ? ` · ครบ ${p.newAfter} นาทียังไม่ว่าง หา GPU ใหม่ให้เอง` : ''}</span>` : ''}
    ${p.startHold ? `<span class="muted" style="font-size:12px">พักการเปิดเองถึง ${new Date(p.startHold).toLocaleTimeString('th-TH', { timeStyle: 'short' })}</span>` : ''}
    ${p.hasKey && p.pod ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${run || p.gate || p.pendingStart ? '<button type="button" class="btn ghost sm" id="vhoff">🔴 ปิด pod</button>' : '<button type="button" class="btn sm" id="vhon">🟢 เปิด pod</button>'}${!run && !p.gate && !p.pendingStart && p.canNew ? '<button type="button" class="btn ghost sm" id="vhnew">🆕 สร้าง pod ใหม่</button>' : ''}<button type="button" class="btn ghost sm" id="vhref">🔄</button></div>` : ''}`;
  const on = $('#vhon'), off = $('#vhoff'), ref = $('#vhref');
  if (ref) ref.onclick = () => vhPod();
  if (on) on.onclick = async () => { on.disabled = true; try { const bud = $('#vhbud')?.value || ''; const r = await api('api/comfy/pod/start', { method: 'POST', body: bud ? { budget: Number(bud) } : {} }); toast(r.already ? 'pod เปิดอยู่แล้ว' : r.retrying ? r.msg : `สั่งเปิด pod แล้ว · งบ ${r.capThb} บาท · ตั้งค่าเอง ~10–20 นาที แล้วส่งงานที่รอให้เอง${r.switched ? ` · ใช้เครื่องเดิม ${r.switched} (เครื่องล่าสุดไม่มี GPU ว่าง)` : ''}`); } catch (x) { toast(/GPU ว่าง/.test(x.message) && p.canNew ? `${x.message} · กด 🆕 สร้าง pod ใหม่ได้` : x.message); } vhPod(); };
  const nw = $('#vhnew'); if (nw) nw.onclick = async () => { if (!confirm('สร้าง pod ใหม่? (template + Global volume เดิม · การ์ด 48GB ~$1.1–1.4/ชม. ถ้าไม่ว่างใช้ PRO 6000 เต็มใบ ~$2.7/ชม. · เริ่มเสียเงินทันที · pod เดิมไม่ลบ)')) return; nw.disabled = true; try { const bud = $('#vhbud')?.value || ''; const r = await api('api/comfy/pod/new', { method: 'POST', body: bud ? { budget: Number(bud) } : {} }); toast(`สร้าง pod ใหม่ ${r.id} (${r.gpu}${r.cost ? ` $${r.cost}/ชม.` : ''}) · รอตั้งค่า ~10 นาที`); } catch (x) { toast(x.message); } vhPod(); };
  if (off) off.onclick = async () => { if (!confirm('ปิด pod ตอนนี้? งานที่กำลังทำบน pod จะหยุด (งานที่ยังรอคิวไม่หาย)')) return; off.disabled = true; try { await api('api/comfy/pod/stop', { method: 'POST' }); toast('สั่งปิด pod แล้ว'); } catch (x) { toast(x.message); } vhPod(); };
  clearTimeout(vhPod.t); vhPod.t = setTimeout(() => { if (document.body.contains(box)) vhPod(); }, p.gate || run ? 30000 : 120000);
}
async function videoHub() {
  await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('video')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  const [c, j] = await Promise.all([api('api/comfy/config').catch(() => ({})), api('api/comfy/jobs').catch(() => ({ items: [] }))]);
  const items = j.items || []; const wait = items.filter((x) => x.status === 'waiting'); const run = items.filter((x) => ['queued', 'running'].includes(x.status));
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('video')}
    <p class="bd-hint">เลือกแบบวิดีโอ · ตัวละคร ฉาก และสินค้าดึงได้จากทุกโฟลเดอร์ · สั่งงานได้แม้ pod ปิด งานจะรอคิวไว้</p>
    <div class="list">${VH_OPTS.map(([k, t, d]) => `<a href="#prompts?tab=${k}"><span><b>${t}</b><br><span class="muted">${d}</span></span><span>›</span></a>`).join('')}</div>
    <section class="card" style="gap:8px"><b>🗂️ คิวงานบน pod</b>
      <span>${wait.length ? `<b>รอ pod ${wait.length} งาน</b>` : 'ไม่มีงานรอ pod'}${run.length ? ` · กำลังทำ/อยู่ในคิว ${run.length} งาน` : ''}</span>
      ${wait.length ? `<details><summary class="muted" style="font-size:13px">ดูรายการที่รอ</summary><ul style="margin:4px 0;padding-left:18px;font-size:13px">${wait.slice(0, 40).map((x) => `<li>${esc(x.label || x.wfName || x.id)}</li>`).join('')}</ul></details>` : ''}
      <span class="muted" style="font-size:12px">ประหยัด: สั่งงานไว้ทั้งวันตอน pod ปิด → กลางคืนเปิด pod ใส่ Pod ID แล้วกดปุ่มเดียว ระบบส่งงานที่รอทั้งหมดขึ้น pod ให้เอง · งานเสร็จครบแล้วอย่าลืมปิด pod</span>
      <label class="f" for="vhpod">Pod ID (จากหน้า Runpod)<input id="vhpod" type="text" maxlength="40" value="${esc(c.base || '')}" autocapitalize="off" spellcheck="false" placeholder="เช่น 73sm4ziazbof80"></label>
      <button type="button" class="btn" id="vhrun">▶️ เชื่อม pod แล้วรันคิวทั้งหมด${wait.length ? ` (${wait.length})` : ''}</button>
      <span id="vhst" class="muted" style="font-size:13px"></span>
      <div id="vhpodbox" class="card" style="gap:6px;background:var(--bg2,rgba(127,127,127,.08))"><span class="muted" style="font-size:13px">กำลังเช็กสถานะ pod…</span></div>
      <label class="lp-chk" style="font-size:14px"><input type="checkbox" id="vhstart" ${c.autoStart ? 'checked' : ''} ${c.hasRunpodKey ? '' : 'disabled'}> ▶️ เปิด pod เองเมื่อมีงานรอ (สั่งจากมือถือได้ทุกที่)</label>
      <label class="lp-chk" style="font-size:14px"><input type="checkbox" id="vhnewauto" ${c.autoNew !== false ? 'checked' : ''} ${c.hasRunpodKey ? '' : 'disabled'}> 🆕 GPU เดิมไม่ว่าง → รอ 5 นาทีลองใหม่ → ยังไม่ได้ หา GPU ใหม่สเปคเดียวกันหรือสูงกว่า (Global volume เดิม)</label>
      <label class="f" for="vhdelay" style="font-size:13px">รอรวมงานก่อนเปิด<select id="vhdelay" ${c.hasRunpodKey ? '' : 'disabled'}>${[[0, 'เปิดทันที'], [30, '30 นาที'], [60, '1 ชม.'], [120, '2 ชม.'], [240, '4 ชม.']].map(([v, t]) => `<option value="${v}" ${Number(c.startDelay || 0) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="lp-chk" style="font-size:14px"><input type="checkbox" id="vhauto" ${c.autoStop ? 'checked' : ''} ${c.hasRunpodKey ? '' : 'disabled'}> ⏹️ ปิด pod อัตโนมัติเมื่อคิวหมด (ว่าง ${c.idleMin || 15} นาที)</label>
      ${c.hasRunpodKey ? (c.stopped ? `<span class="muted" style="font-size:12px">ปิดอัตโนมัติล่าสุด: ${esc(c.stopped.pod)} · ${new Date(c.stopped.at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</span>` : '') : '<span class="muted" style="font-size:12px">ต้องใส่ Runpod API key ก่อน: สั่ง <code>cd /docker/aff-renderer && SET_MCRICH_RUNPOD=1 bash install.sh</code> แล้ววางคีย์เอง (ไม่แสดงบนจอ)</span>'}
      <a class="btn ghost sm" href="#prompts?tab=comfy" style="text-decoration:none;align-self:flex-start">ดูงานทั้งหมดในหน้า ComfyUI</a></section>
  </main>${nav('profile')}`;
  $('#vhauto').onchange = async (e) => { try { await api('api/comfy/config', { method: 'PUT', body: { autoStop: e.target.checked } }); toast(e.target.checked ? 'เปิดปิด pod อัตโนมัติแล้ว' : 'ปิดตัวเลือกแล้ว'); } catch (x) { toast(x.message); } };
  $('#vhstart').onchange = async (e) => { try { await api('api/comfy/config', { method: 'PUT', body: { autoStart: e.target.checked } }); if (e.target.checked) $('#vhauto').checked = true; toast(e.target.checked ? 'เปิด pod เองเมื่อมีงานรอ + ปิดเองเมื่อคิวหมด แล้ว' : 'ปิดการเปิด pod เองแล้ว'); } catch (x) { toast(x.message); } };
  $('#vhnewauto').onchange = async (e) => { try { await api('api/comfy/config', { method: 'PUT', body: { autoNew: e.target.checked } }); toast('บันทึกแล้ว'); } catch (x) { toast(x.message); } };
  $('#vhdelay').onchange = async (e) => { try { await api('api/comfy/config', { method: 'PUT', body: { startDelay: Number(e.target.value) } }); toast('บันทึกแล้ว'); } catch (x) { toast(x.message); } };
  vhPod();
  $('#vhrun').onclick = async (e) => {
    const b = e.currentTarget; const id = $('#vhpod').value.trim(); if (!id) return toast('ใส่ Pod ID ก่อน');
    b.disabled = true; const st = $('#vhst'); st.textContent = 'กำลังเชื่อม pod…';
    try {
      if (id !== (c.base || '')) await api('api/comfy/config', { method: 'PUT', body: { base: id } });
      const t = await api('api/comfy/test');
      st.textContent = t.ok ? `✅ เชื่อมแล้ว (${t.gpu || 'GPU'}) · ระบบกำลังส่งงานที่รอ${t.waiting ? ` ${t.waiting} งาน` : ''} ขึ้น pod (ภายใน ~1 นาที)` : `เชื่อมไม่ได้: ${t.error || 'pod ยังไม่พร้อม'}`;
    } catch (x) { st.textContent = `เชื่อมไม่ได้: ${x.message} · ถ้าเพิ่งเปิด pod รอ ComfyUI พร้อม (~5 นาที) แล้วกดใหม่`; }
    b.disabled = false;
  };
}
// ===== เขียนเรื่องจากบทละคร: EP → ฉาก → ฉากย่อย · สรุปเหตุการณ์ (ต้องอนุมัติ) → ใช้เขียนพรอมต์ช็อต =====
const stSubProps = (B) => [...new Set([...(B.lines || []).map((L) => L.prop?.slug), B.prop].filter(Boolean))];
const stPropName = (slug) => (ST_PROPS || []).find((p) => p.slug === slug)?.title || slug;
const onBoard = () => location.hash === '#prompts' || location.hash.startsWith('#prompts?tab=board');
// ===== 📋 บอร์ดผลิต (หน้าแรก Studio ของแอดมิน): เลือกละคร → ความพร้อมทุก EP/ฉากย่อย · คิว pod · ต่อคลิป =====
async function boardView() {
  await scVoiceInit(); if (!SCV?.admin) return go('prompts?tab=scene');
  await dmLoad(true);
  if (!ST_DRAMAS) { try { ST_DRAMAS = (await api('api/plib/items?kind=script')).items; } catch { ST_DRAMAS = []; } }
  if (!ST_PROPS) { try { ST_PROPS = (await api('api/drama/products')).items; } catch { ST_PROPS = []; } }
  // เปิดละครล่าสุดค้างไว้ · โหลดบทใหม่ทุกครั้งที่เข้าหน้า (สถานะเสียง/คลิปล่าสุด)
  let last = ST.drama?.id; try { last = last || localStorage.getItem('mr_board'); } catch {}
  if (!last && ST_DRAMAS.length === 1) last = ST_DRAMAS[0].id;
  if (last && ST_DRAMAS.some((x) => String(x.id) === String(last))) {
    try { const it = await api(`api/plib/items/${last}`); const same = String(ST.drama?.id) === String(it.id); ST.drama = { id: it.id, title: it.title, folderId: it.folder_id, data: it.data || {} }; if (!same) { ST.dEp = 0; ST.sub = null; ST_JOBS = {}; ST_ASM = { subs: {}, eps: {} }; } if (it.folder_id) ST.folderId = String(it.folder_id); } catch { ST.drama = null; }
  }
  boardDraw(); stPoll();
}
function boardPodHtml() {
  const js = Object.values(ST_JOBS); if (!ST.drama || !js.length) return '';
  const n = (st) => js.filter((j) => j.status === st).length; const w = n('waiting'), qd = n('queued'), run = n('running'), err = n('error'), hl = n('held');
  if (!w && !qd && !run && !err && !hl) return '';
  return `<a class="bd-pod" href="#prompts?tab=comfy">${run ? `<span>กำลังสร้าง ${run}</span>` : ''}${qd ? `<span>รอคิว ${qd}</span>` : ''}${w ? `<span class="bd-w">รอเปิด pod ${w}</span>` : ''}${hl ? `<span>พักไว้ ${hl}</span>` : ''}${err ? `<span class="bd-e">ไม่สำเร็จ ${err}</span>` : ''}<b>ComfyUI</b></a>`;
}
function boardDraw() {
  if (!onBoard()) return;
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('board')}${boardPodHtml()}${stDramaHtml()}</main>${nav('profile')}`;
  stDramaBind();
}
// ===== สถานะความพร้อมของแต่ละฉากย่อย (เช็กจากข้อมูลจริงทุกครั้ง) =====
const stTalk = (B) => (B.lines || []).filter((L) => L.c && L.c !== '_nar' && String(L.text || '').trim());
// โหมดเล่าเรื่อง (D.mode = narrate): บรรทัดบรรยายได้ภาพช็อต/ภาพเคลื่อนไหวด้วย · ปิดโหมด = แบบเดิม (เฉพาะบทพูดตัวละคร)
const stIsNar = (L) => !L.c || L.c === '_nar';
const stVis = (D, B) => (D?.mode === 'narrate' ? (B.lines || []).filter((L) => String(L.text || '').trim()) : stTalk(B));
// ภาพฉากมุมอื่นของคนพูดคนที่ 2+ (ฉากเดียวกัน): ภาพอื่นใน slug เดิมก่อน แล้วค่อยสถานที่ตระกูลเดียวกัน (เช่น uncle-pub-wide / -corner / -bar) · ต้องตรงกับเซิร์ฟเวอร์ (run-sub locAlt)
const ANG_ORDER = ['reverse', 'mid', 'wide', 'high'];
// มุมเดียวกันมีหลายภาพ (เช่น ย้อนมุมใหม่ที่เพิ่มทีหลัง) → ใช้ภาพที่เพิ่มล่าสุดก่อน · ต้องตรงกับ comfy.mjs angSort
const stAngSort = (imgs) => imgs.map((im, i) => [im, ANG_ORDER.includes(im.angle) ? ANG_ORDER.indexOf(im.angle) : 9, i]).sort((a, b) => a[1] - b[1] || (a[1] < 9 ? b[2] - a[2] : a[2] - b[2])).map((x) => x[0]);
// 📞 โทรคุย: ฉากของตัวละครคนนั้น (ตั้งใน 🎨 สไตล์ฉาก) · ต้องตรงกับเซิร์ฟเวอร์ (run-sub locAlt)
const stPhoneLoc = (B, cid) => { const pl = B.phone?.on && B.phone.locs?.[cid]; const m = pl && (DM.locs || []).find((x) => x.slug === pl.slug); const im = m?.imgs.find((x) => x.id === pl.id); return im ? { m, im, alt: true } : null; };
function stLocAlt(B, L) {
  const ph = !stIsNar(L) && stPhoneLoc(B, L?.c); if (ph) return ph;
  const base = stLocImg(B); if (!base || stIsNar(L)) return base;
  const order = [...new Set(stTalk(B).map((x) => x.c))]; const k = order.indexOf(L.c); if (k < 1) return base;
  const fam = (sl) => sl.replace(/-[a-z0-9]+$/, '');
  // 📐 มุมฉาก: คนพูดคนที่ 2 ได้ "ย้อนมุม" ก่อน แล้ว ระดับโต๊ะ/กว้าง/สูง · ต้องตรงกับเซิร์ฟเวอร์ (run-sub locAlt)
  const cand = [...stAngSort(base.m.imgs.filter((x) => x.id !== base.im.id)).map((im) => ({ m: base.m, im })),
    ...(DM.locs || []).filter((m) => m.slug !== base.m.slug && fam(m.slug) === fam(base.m.slug) && fam(m.slug) !== m.slug && fam(m.slug).includes('-')).sort((a, b) => (a.slug < b.slug ? -1 : 1)).map((m) => ({ m, im: m.imgs.find((x) => x.id === m.main) || m.imgs[0] })).filter((x) => x.im)];
  return cand.length ? { ...cand[(k - 1) % cand.length], alt: true } : base;
}
// เตือน (ไม่บล็อก): ฉากย่อยมีคนพูด 2+ แต่สถานที่มีภาพมุมเดียว → คนที่สองจะได้ฉากหลังเดิม
function stLocWarn(B) {
  const ids = [...new Set(stTalk(B).map((x) => x.c))]; if (ids.length < 2 || !stLocImg(B)) return '';
  const L2 = stTalk(B).find((x) => x.c === ids[1]); if (stLocAlt(B, L2)?.alt) return '';
  const sl = B.loc.slug;
  return `<span class="bd-hint" style="color:var(--warn)">⚠️ ฉาก ${esc(sl)} มีภาพมุมเดียว · คนพูดคนที่สองจะได้ฉากหลังเดิม → เพิ่มภาพมุมกลับอีก 1 ภาพในชื่อเดิม ${esc(sl)} (🏞️ ฉากจากบท: เพิ่มฉากเอง ใช้ชื่ออังกฤษเดิม)</span>`;
}
const stLocImg = (B) => { const m = B.loc && (DM.locs || []).find((x) => x.slug === B.loc.slug); const im = m?.imgs.find((x) => x.id === B.loc.id); return im ? { m, im } : null; };
const stProp = (slug) => (DM.props || ST_PROPS || []).find((p) => p.slug === slug);
const stPose = (D, cid) => { const slug = dmCast(D, cid); const ch = DM.chars?.[slug]; const P = ch?.poses || []; return { slug, pose: P.find((p) => p.id === ch?.main) || P.find((p) => p.view === 'front') || P[0] || null }; };
// ลำดับภาพอ้างอิงต้องตรงกับเซิร์ฟเวอร์: image1 ท่า · image2 ฉาก (ถ้ามี) · สินค้าที่ตัวละครใช้ · สินค้าในฉาก
// 🎭 เข้าเฟรมรวม: บรรทัดที่ติ๊ก + บรรทัดพูดถัดไปของอีกคน = ภาพ 2 คน 1 ภาพ → คลิปพูด 2 คน · ต้องตรงกับเซิร์ฟเวอร์ (stPair ใน comfy.mjs)
function stPair(B, L) {
  if (B.phone?.on || !L?.two || stIsNar(L)) return null; const ls = B.lines || []; const N = ls[ls.indexOf(L) + 1];
  return N && !stIsNar(N) && N.c !== L.c && String(N.text || '').trim() ? N : null;
}
// บรรทัดนี้รวมเฟรมกับบรรทัดถัดไปได้ไหม (คนละคน ติดกัน)
function stCanPair(B, L) { if (B.phone?.on) return false; const ls = B.lines || []; const N = ls[ls.indexOf(L) + 1]; return !stIsNar(L) && N && !stIsNar(N) && N.c && L.c && N.c !== L.c && String(N.text || '').trim() && String(L.text || '').trim(); }
// บรรทัดที่สองของคู่ (อยู่ในภาพของบรรทัดก่อนหน้า)
function stPairedBy(B, L) { const ls = B.lines || []; const P = ls[ls.indexOf(L) - 1]; return P && stPair(B, P) === L ? P : null; }
// พรอมต์ภาพ 2 คน (ไม่ใช้ AI): ท่าทางของแต่ละคนจากพรอมต์เดิม · คนพูดก่อน = ซ้าย · ภาพฉากหลัก = image3
function stTwoPrompt(D, B, L, N) {
  return stDress(D, B, L, stTwoRaw(D, B, L, N), N);
}
function stTwoRaw(D, B, L, N) {
  const act = (id) => String(B.shots?.lines?.[`${id}#solo`] ?? B.shots?.lines?.[id] ?? '').split('\n').map((x) => x.trim()).find((x) => x && !/^(The person|The .+ from image\d|Camera angle|Only one person|Draw the product|Two people|LEFT|RIGHT)/i.test(x) && !/image\d/.test(x)) || '';
  const nm = (c) => D.cast?.find((x) => x.id === c)?.name || '';
  const a = act(L.id).replace(/\b(the|a) (person|woman|man|girl|boy)\b/i, '').slice(0, 260), b = act(N.id).replace(/\b(the|a) (person|woman|man|girl|boy)\b/i, '').slice(0, 260);
  return [`Two people having a conversation inside the location from image3 (keep its decor, materials and lighting), seen in one medium two-shot at seated eye level.`,
    `LEFT half of the frame: the person from image1 (${nm(L.c)}), exact face, hair and outfit from image1, body turned toward the right, looking at the other person.${a ? ` ${a}` : ''}`,
    `RIGHT half of the frame: the person from image2 (${nm(N.c)}), exact face, hair and outfit from image2, body turned toward the left, looking back.${b ? ` ${b}` : ''}`,
    'Their eyes are at the same height, natural real-life proportions, both visible from the waist up, clear space between them in the middle of the frame, nobody overlapping. Exactly two people in the frame, no other people.',
    'Photorealistic cinematic still for a Thai drama, vertical 9:16, no text, no logos.', (B.style || '').trim()].filter(Boolean).join('\n');
}
// 👗 ตัวละครที่อยู่ในฉาก (พูด หรือ เห็นในภาพบรรยาย)
const stSceneCast = (D, S) => { const ids = []; for (const B of S.subs || []) for (const L of B.lines || []) { if (L.c && L.c !== '_nar' && String(L.text || '').trim()) ids.push(L.c); for (const c of L.see || []) ids.push(c); } return [...new Set(ids)].filter((c) => (D.cast || []).some((x) => x.id === c)); };
const stWearMiss = (D, S) => stSceneCast(D, S).filter((c) => !S.outfits?.[c]?.en);
function stWearHtml(D, S) {
  if (!SCV?.admin) return ''; const ids = stSceneCast(D, S); if (!ids.length) return '';
  const O = S.outfits || {}; const nSet = ids.filter((c) => O[c]?.en).length; const open = ST.sec?.[`wear|${S.id}`] ?? nSet < ids.length;
  return `<details class="st-shots bd-sec st-wear" data-stsec="wear|${S.id}"${open ? ' open' : ''}><summary class="bd-row"><b>👗 ชุดในฉากนี้</b><span class="bd-tag${nSet === ids.length ? ' ok' : ''}">${nSet}/${ids.length} ตัวละคร</span></summary>
    <div class="bd-acts"><button type="button" class="btn sm" data-wrai="${S.id}" ${ST.planBusy ? 'disabled' : ''}>🪄 ${nSet < ids.length ? `AI ตั้งชุดเริ่มต้นตามฉาก (${ids.length - nSet} ตัว)` : 'AI เลือกชุดใหม่ (ไม่ทับที่พี่แก้)'}</button></div>
    <span class="bd-hint">เปลี่ยนชุดเมื่อเข้าฉากใหม่ · แตะชุดในตู้ หรือพิมพ์พรอมต์อังกฤษเอง ระบบส่งตรงไป ComfyUI ไม่แก้คำ · ไม่ตั้ง = ใช้ชุดในภาพตัวละคร</span>
    ${ids.map((cid) => { const c = D.cast.find((x) => x.id === cid); const slug = dmCast(D, cid); const pf = dmProfile(slug) || {}; const o = O[cid]; const wr = pf.wardrobe || [];
      const chips = [...(pf.outfitEn ? [{ id: '_base', th: 'ชุดประจำตัว', en: pf.outfitEn }] : []), ...wr];
      const kept = o?.en && (wr.some((w) => w.en === o.en) || o.en === pf.outfitEn);
      return `<div class="wr-row"><div class="bd-row"><b>${esc(c?.name || slug)}</b>${o?.en ? (o.by === 'me' ? '<span class="bd-tag">พี่แก้เอง</span>' : '<span class="bd-tag ok">AI เลือก</span>') : '<span class="muted" style="font-size:12px">ยังไม่ตั้ง</span>'}${o?.th ? `<span class="muted" style="font-size:12px">${esc(o.th)}</span>` : ''}</div>
        ${chips.length ? `<div class="chips">${chips.map((w) => `<button type="button" class="chip" data-wrpick="${S.id}|${cid}|${w.id}" aria-pressed="${!!o?.en && o.en === w.en}">${esc(w.th || w.en.slice(0, 32))}</button>`).join('')}</div>` : ''}
        <div class="row" style="gap:6px;align-items:flex-end"><label class="f" style="flex:1;min-width:0"><span style="font-size:12px">พิมพ์ชุดภาษาไทย → AI แปลเป็นพรอมต์ EN ให้ครั้งเดียว</span><input type="text" maxlength="200" data-wrth="${S.id}|${cid}" value="${esc(o?.th || '')}" placeholder="เช่น เสื้อเชิ้ตขาวแขนสั้น กางเกงสแล็คดำ รองเท้าผ้าใบ"></label><button type="button" class="btn sm" data-wrtr="${S.id}|${cid}">แปล → EN</button></div>
        <label class="f"><span style="font-size:12px">พรอมต์ชุด EN · ส่งตรงไป ComfyUI (แก้เองได้ ไม่ผ่าน AI อีก)</span><textarea rows="2" class="wr-en${o?.by === 'me' ? ' me' : ''}" data-wren="${S.id}|${cid}" placeholder="เช่น white short-sleeved shirt, black slacks, sneakers">${esc(o?.en || '')}</textarea></label>
        ${o?.en ? `<div class="bd-acts">${kept ? '<span class="muted" style="font-size:12px">อยู่ในตู้เสื้อผ้าแล้ว</span>' : `<button type="button" class="btn ghost sm" data-wrkeep="${S.id}|${cid}">เก็บเข้าตู้เสื้อผ้า</button>`}<button type="button" class="btn ghost sm" data-wrclr="${S.id}|${cid}">ล้าง</button></div>` : ''}</div>`; }).join('')}
  </details>`;
}
function stShotRefs(D, B, L) {
  const loc = stLocImg(B);
  const N = stPair(B, L);
  if (N) { const a = stPose(D, L.c), b = stPose(D, N.c); return [a.pose && { t: 'pose', slug: a.slug, url: a.pose.url }, b.pose && { t: 'pose', slug: b.slug, url: b.pose.url }, loc && { t: 'loc', slug: loc.m.slug, url: loc.im.url }].filter(Boolean); }
  // บรรทัดบรรยาย: ตัวละครที่เห็นในภาพ (≤2) + ภาพฉาก · ลำดับต้องตรงกับเซิร์ฟเวอร์ (run-sub)
  if (stIsNar(L)) return [...(L.see || []).slice(0, 2).map((cid) => { const { slug, pose } = stPose(D, cid); return pose && { t: 'pose', slug, url: pose.url }; }), loc && { t: 'loc', slug: loc.m.slug, url: loc.im.url }].filter(Boolean).slice(0, 4);
  const { slug, pose } = stPose(D, L.c); const la = stLocAlt(B, L);
  const refs = [pose && { t: 'pose', slug, url: pose.url }, la && { t: 'loc', slug: la.m.slug, url: la.im.url }];
  const ps = [...new Set([L.prop?.slug, B.prop].filter(Boolean))].flatMap((x) => { const p = stProp(x); const m = prMain(p); if (!m) return [];
    const use = L.prop?.slug === x ? L.prop.use : 'place'; const hand = use !== 'place' ? p.imgs.find((im) => im.role === 'hand' && im.id !== m.id) : null;
    return [{ t: 'prop', slug: x, url: m.url, use, title: p.title, sz: prSize(p) }, ...(hand ? [{ t: 'prop', slug: x, id: hand.id, url: hand.url, hand: true, title: p.title }] : [])]; });
  return [...refs, ...ps].filter(Boolean).slice(0, 4);
}
// 🎥 มุมกล้องต่อตัวละคร (ยังเข้าฉากทีละคน): คนพูดคนแรกของฉากย่อย = มุม A ฝั่งซ้ายมองขวา · คนที่สอง = มุมกลับ (reverse) ฝั่งขวามองซ้าย เห็นอีกด้านของห้อง · คนที่สาม = มุมข้างจากหัวโต๊ะ
// ทุกบรรทัดของคนเดิมใช้มุมเดิม (ไม่สลับยืนจุดเดียวกัน) · ตรึงขนาดคนกับระดับสายตาให้เท่ากัน
function stAngle(B, L) {
  const order = [...new Set(stTalk(B).map((x) => x.c))]; const k = order.indexOf(L.c);
  if (k < 0 || order.length < 2) return null;
  const scale = 'Eye-level camera at seated head height, natural real-life body proportions relative to the table, chairs and room; the person is not standing in the same spot as the other speaker. Matching eyeline: the eyes look just past the lens at the partner\'s eye level (horizontal gaze, same height as in the partner\'s reverse shot), never up, down or into the lens. Relaxed natural posture with arms resting naturally, mid-gesture, not stiff.';
  if (k === 0) return { loc: 'Keep the same location, decor, materials and lighting as image2.', line: `Camera angle A (this character's fixed angle for the whole scene): the person is on the LEFT side of the shared table or space (sitting or standing as the action says), body turned three-quarters to the right, looking toward frame right at their conversation partner just off-camera; the camera is slightly to the right of the partner's position. ${scale}` };
  const alt = stLocAlt(B, L)?.alt; const same = 'Keep the same location, decor, materials and lighting as image2.';
  if (k === 1) return { loc: alt ? same : 'Use the same location as image2 seen from the opposite direction (reverse angle): same decor, materials and lighting, but showing the other side of the room behind this person.', line: `Camera angle B (reverse shot, this character's fixed angle for the whole scene): the person is on the RIGHT side of the shared table or space, opposite the first speaker (sitting or standing as the action says), body turned three-quarters to the left, looking toward frame left at their conversation partner just off-camera. ${scale}` };
  return { loc: alt ? same : 'Use the same location as image2 seen from the side, from the end of the table: same decor, materials and lighting.', line: `Camera angle ${String.fromCharCode(65 + Math.min(k, 6))} (side angle, this character's fixed angle for the whole scene): profile three-quarter view from the end of the table, the person looks toward the other people off-camera. ${scale}` };
}
// ใส่/เปลี่ยนมุมกล้องในพรอมต์เดิม (ไม่ต้องใช้ AI) · ลบบรรทัดมุมเดิมก่อน
// ภาพสินค้าจากร้านค้ามักมีเส้นบอกขนาด ตัวเลข โลโก้ร้าน → สั่งไม่ให้วาดลงฉาก (เพิ่มบรรทัดเดียว ไม่ซ้ำ)
const ST_NOTXT = 'Draw the product as a real physical object only: do not copy any text, numbers, measurement lines, arrows, watermarks or shop logos from the product photos.';
const stNoPropText = (ls) => (ls.some((x) => /from image\d/.test(x) && /\bproduct\b|The .+ from image[3-4]/.test(x)) && !ls.includes(ST_NOTXT) ? [...ls, ST_NOTXT] : ls);
function stApplyAngle(B, L, text) {
  if (stPair(B, L)) return text; // ภาพ 2 คนมีตำแหน่งซ้าย/ขวาของตัวเองแล้ว
  const a = stAngle(B, L); let ls = String(text || '').split('\n').filter((x) => !/^Camera angle [A-Z]\b/.test(x));
  ls = ls.map((x) => x.replace(' Keep the room, furniture and lighting exactly as in image2.', '').replace(/ Use the same location as image2 seen from[^.]*\./, '').replace(' Keep the same location, decor, materials and lighting as image2.', ''));
  if (!a) return stNoPropText(ls).join('\n');
  // ทิศซ้าย/ขวาที่ AI เขียนในท่าทาง ขัดกับมุมที่ตรึงไว้ → ให้มุมกล้องเป็นตัวกำหนดทิศเพียงที่เดียว
  ls = ls.map((x, n) => (n === 0 || /^(Only one person|The .+ from image\d)/.test(x) ? x : x
    .replace(/\b(off[- ]?(?:screen|camera))\s+(?:to the\s+)?(?:left|right)\b/gi, '$1')
    .replace(/\b(facing|turned|turning|looking|looks|glancing|glances|gazing|gazes)\s+(?:to(?:ward)?\s+)?(?:the\s+)?(?:frame\s+)?(?:left|right)\b/gi, '$1 toward the conversation partner')));
  const i = ls.findIndex((x) => /inside the location from image2/.test(x));
  if (i >= 0) ls[i] = `${ls[i]} ${a.loc}`;
  ls = stNoPropText(ls);
  const j = ls.findIndex((x) => /^Only one person in the frame/.test(x));
  ls.splice(j >= 0 ? j : Math.min(ls.length, 2), 0, a.line);
  return ls.join('\n');
}
// 👗 ชุดต่อฉาก: ฉากของฉากย่อย · พรอมต์ชุดอังกฤษของตัวละครในฉากนั้น (ผู้ใช้แก้เอง ส่งตรง ไม่กรอง)
function stSceneOf(D, B) { for (const E of D?.eps || []) for (const S of E.scenes || []) if ((S.subs || []).includes(B) || (S.subs || []).some((x) => x.id === B.id)) return S; return null; }
const stWearEn = (D, B, cid) => String(stSceneOf(D, B)?.outfits?.[cid]?.en || '').trim();
// ใส่บรรทัดชุดในพรอมต์ภาพช็อต (ใช้ทั้งตอนเขียนพรอมต์ใหม่ และตอนเปลี่ยนชุดของฉาก)
// มีชุดของฉาก → ล็อกแค่หน้า+ผมจากภาพตัวละคร แล้วสั่งชุดตามที่ตั้ง · ไม่มี → แบบเดิม (ชุดประจำตัว/ชุดในภาพ)
function stDress(D, B, L, text, N = stPair(B, L)) {
  const nar = stIsNar(L); const ids = N ? [L.c, N.c] : nar ? (L.see || []).slice(0, 2) : [L.c];
  const who = (i) => (N ? `The person from image${i + 1} (${i ? 'right' : 'left'})` : nar ? `Person ${i + 1}` : 'The person');
  let ls = String(text || '').split('\n').filter((x) => !/^(The person|Person \d+|The person from image\d \((?:left|right)\)) wears exactly: /.test(x));
  const W = ids.map((cid, i) => { const en = stWearEn(D, B, cid); if (en) return { i, scene: true, line: `${who(i)} wears exactly: ${en}. Keep this outfit identical, no other clothes.` }; const f = N ? '' : dmOutfit(stPose(D, cid).slug, who(i)); return { i, scene: false, line: f }; }); // ภาพ 2 คนเดิมไม่ใส่ชุดประจำตัว (คงแบบที่ใช้ได้ผลแล้ว)
  // คนที่ i ในพรอมต์ = วลี "face, hair ..." ตัวที่ i ตามลำดับ
  let k = 0; ls = ls.map((x) => x.replace(/exact face, hair and outfit|exact face and hair \(clothes as described below\)/g, () => (W[k++]?.scene ? 'exact face and hair (clothes as described below)' : 'exact face, hair and outfit')));
  const add = W.map((w) => w.line).filter(Boolean); if (!add.length) return ls.join('\n');
  const at = N ? ls.findIndex((x) => /^RIGHT half/.test(x)) + 1 || 1 : 1;
  ls.splice(Math.min(at, ls.length), 0, ...add);
  return ls.join('\n');
}
// 🎬 คำกำกับของพี่ (แปลอังกฤษแล้ว) ใส่เป็นบรรทัดแรกของพรอมต์ช็อต ให้ AI ทำตามก่อนอย่างอื่น · กดใหม่ = แทนบรรทัดเดิม
// คำกำกับ "แทน" ท่าทางเดิมที่ AI เขียน (บรรทัดท่าทางเดิมถูกถอดออก เก็บไว้ใน dir.act เพื่อคืนเมื่อลบคำกำกับ) · กันพรอมต์ขัดกัน เช่น สั่งนอนแต่บรรทัดเดิมบอกนั่ง
const ST_DIR = 'DIRECTOR NOTE (most important, follow exactly): ';
const ST_DIR_POSE = ' Body pose, position and framing follow this note exactly, not the pose in the reference images.';
const stIsAct = (x) => !!x && !x.startsWith(ST_DIR) && !/^(The person|Person \d|person \d|The .+ from image\d|Camera angle|Only one person|Draw the product|Two people|LEFT|RIGHT|Their eyes|Nobody is talking|No people unless|Cinematic, photorealistic|Photorealistic|Keep the room)/i.test(x) && !/image\d/.test(x);
const stDirAct = (txt) => String(txt || '').split('\n').map((x) => x.trim()).find(stIsAct) || '';
const stDirApply = (txt, en) => {
  let ls = String(txt || '').split('\n').filter((x) => !x.startsWith(ST_DIR));
  if (!en) return ls.join('\n');
  const a = ls.findIndex((x) => stIsAct(x.trim())); if (a >= 0 && !/^(Two people|LEFT|RIGHT)/.test(ls[0] || '')) ls.splice(a, 1); // ภาพคนเดียว: ถอดท่าทางเดิม · ภาพ 2 คนท่าทางอยู่ในบรรทัด LEFT/RIGHT ไม่ถอด
  return [`${ST_DIR}${en}${ST_DIR_POSE}`, ...ls].join('\n');
};
// ลบคำกำกับ → คืนบรรทัดท่าทางเดิม (ต่อจากบรรทัดตัวละคร/ฉาก)
const stDirRestore = (txt, act) => { const ls = String(txt || '').split('\n').filter((x) => !x.startsWith(ST_DIR)); if (act && !ls.includes(act)) { const i = ls.findIndex((x) => !/^(The person|Person \d|person \d|The location)/.test(x)); ls.splice(i < 0 ? ls.length : i, 0, act); } return ls.join('\n'); };
function stShotPrompt(D, B, L, action) {
  const refs = stShotRefs(D, B, L); const hasLoc = refs.some((r) => r.t === 'loc');
  if (stIsNar(L)) {
    const ppl = refs.filter((r) => r.t === 'pose'); const li = refs.findIndex((r) => r.t === 'loc') + 1;
    const base = ppl.length ? `${ppl.map((_, i) => `person ${i + 1} is the person from image${i + 1}, keeping the exact face, hair and outfit`).join('; ')}.${li ? ` Inside the location from image${li}, keeping the place and lighting exactly as in image${li}.` : ''}`
      : li ? `The location from image${li}, keeping the place, furniture and lighting exactly as in image${li}.` : '';
    return stDress(D, B, L, [base, (action || 'Atmospheric cinematic shot of the scene.').trim(), `${ppl.length ? 'Nobody is talking, mouths closed. ' : 'No people unless described. '}Cinematic, photorealistic, vertical 9:16, no text.`, (B.style || '').trim()].filter(Boolean).join('\n'));
  }
  const base = hasLoc ? 'The person from image1, keeping the exact face, hair and outfit from image1, inside the location from image2. Keep the room, furniture and lighting exactly as in image2.' : 'The person from image1, keeping the exact face, hair and outfit from image1.';
  const extra = refs.map((r, i) => (r.t !== 'prop' ? '' : r.hand ? `image${i + 1} shows the true size of the ${r.title} in a person's hand; keep exactly that scale.` : `${r.use === 'place' ? `The ${r.title} from image${i + 1} is ${prUseText('place', i + 1).replace(/^with the product from image\d+ /, '')}.` : `The person is ${/^with /.test(prUseText(r.use, i + 1)) ? "shown " : ""}${prUseText(r.use, i + 1)}.`}${r.sz ? ` ${r.sz}` : ''}`)).filter(Boolean);
  return stDress(D, B, L, stApplyAngle(B, L, [base, (action || 'Medium shot from the waist up, talking naturally to someone off-camera.').trim(), B.phone?.on ? 'The person is talking on a mobile phone, holding a smartphone to the ear, alone in this place.' : '', 'Only one person in the frame. Photorealistic, vertical 9:16.', ...extra, (B.style || '').trim()].filter(Boolean).join('\n')));
}
function stCheck(D, B) {
  const lines = (B.lines || []).filter((L) => String(L.text || '').trim()); const talk = stVis(D, B); const spk = stTalk(B); const tell = D?.mode === 'narrate'; const miss = [];
  const c = { ev: !!B.plan?.ok, line: [lines.filter((L) => L.ok).length, lines.length] };
  if (!c.ev) miss.push({ k: 'ev', t: B.plan ? 'เหตุการณ์ยังไม่อนุมัติ' : 'ยังไม่มีเหตุการณ์' });
  if (!lines.length) miss.push({ k: 'line', t: 'ยังไม่มีบทพูด' }); else if (c.line[0] < c.line[1]) miss.push({ k: 'line', t: `บทยังไม่อนุมัติ ${c.line[1] - c.line[0]} บรรทัด` });
  const cast = [...new Set([...spk.map((L) => L.c), ...talk.filter(stIsNar).flatMap((L) => L.see || [])])].map((id) => D.cast?.find((x) => x.id === id)).filter(Boolean);
  const noSlug = cast.filter((x) => !dmSlug(x.slug)), noImg = cast.filter((x) => dmSlug(x.slug) && !DM.chars?.[dmCast(D, x.id)]?.poses?.length);
  if (noSlug.length) miss.push({ k: 'char', t: `ยังไม่ตั้งชื่ออังกฤษ: ${noSlug.map((x) => x.name).join(', ')}` });
  if (noImg.length) miss.push({ k: 'char', t: `ไม่มีภาพตัวละคร: ${noImg.map((x) => x.name).join(', ')}` });
  c.char = (cast.length > 0 || tell) && !noSlug.length && !noImg.length;
  c.loc = !!stLocImg(B); if (!c.loc) miss.push({ k: 'loc', t: B.loc ? 'ภาพฉากที่เลือกหายจากคลัง' : 'ยังไม่เลือกภาพฉาก' });
  const used = stSubProps(B); const noP = used.filter((x) => !prMain(stProp(x)));
  c.prop = used.length ? !noP.length : null; if (noP.length) miss.push({ k: 'prop', t: `สินค้าไม่มีภาพ: ${noP.map(stPropName).join(', ')}` });
  const noVoice = cast.filter((x) => spk.some((L) => L.c === x.id) && !scCastVoice(x).voiceId); if (noVoice.length) miss.push({ k: 'voice', t: `ยังไม่เลือกเสียงให้: ${noVoice.map((x) => x.name).join(', ')}` });
  if (tell && lines.some(stIsNar) && !D.narrator?.voiceId) miss.push({ k: 'voice', t: 'ยังไม่เลือกเสียงผู้บรรยาย' });
  const aOk = lines.filter((L) => L.audio && !L.stale); const stale = lines.filter((L) => L.audio && L.stale).length;
  const wrong = lines.filter((L) => { const k = D.cast?.find((x) => x.id === L.c); const v = k && scCastVoice(k).voiceId; return L.audio?.v && v && L.audio.v !== v; }).length;
  c.voice = [aOk.length - wrong, lines.length];
  if (aOk.length < lines.length) miss.push({ k: 'voice', t: `ยังไม่มีเสียง ${lines.length - aOk.length} บรรทัด${stale ? ` (แก้บทหลังสร้าง ${stale})` : ''}` });
  if (wrong) miss.push({ k: 'voice', t: `เสียงไม่ตรงตัวละคร ${wrong} บรรทัด (เปลี่ยนเสียงหลังสร้าง)` });
  const sh = B.shots; const lack = talk.filter((L) => !String(sh?.lines?.[L.id] || '').trim()).length;
  c.shot = !!sh?.ok && !lack && talk.length > 0;
  if (!sh) miss.push({ k: 'shot', t: 'ยังไม่เขียนพรอมต์ช็อต' }); else if (lack) miss.push({ k: 'shot', t: `บทเปลี่ยนหลังเขียนพรอมต์ (${lack} บรรทัดไม่มีพรอมต์)` }); else if (!sh.ok) miss.push({ k: 'shot', t: 'พรอมต์ช็อตยังไม่อนุมัติ' });
  const clips = talk.filter((L) => L.clip).length;
  return { c, miss, ready: !miss.length, prep: miss.every((m) => m.k === 'shot'), talk, clips };
}
const ST_FIX = { ev: 'แก้ด้านล่าง', line: 'เปิดบท', char: 'ไปสร้างภาพ', loc: 'เลือกฉากในบท', prop: 'ไปคลังสินค้า', voice: 'เปิดบท', shot: 'เขียนด้านล่าง' };
let ST_JOBS = {}; let ST_POLL = 0; let ST_ARM = ''; let ST_ASM = { subs: {}, eps: {} };
function stDramaHtml() {
  const list = ST_DRAMAS || []; const D = ST.drama?.data;
  const head = `<label class="bd-pick" for="stdr"><span class="sr-only">เลือกละคร</span><select id="stdr"><option value="">เลือกละคร…</option>${list.map((it) => `<option value="${it.id}"${String(it.id) === String(ST.drama?.id) ? ' selected' : ''}>${esc(it.title)}${it.folder && it.folder !== it.title ? ` (${esc(it.folder)})` : ''}</option>`).join('')}</select></label>`;
  if (!D) return `${head}<section class="bd-empty">${list.length ? 'เลือกละครเพื่อดูว่าแต่ละฉากย่อยยังขาดอะไร และส่งผลิตบน pod' : 'ยังไม่มีบทละคร เริ่มที่ <a href="#prompts?tab=script">บทละคร</a>'}</section>`;
  const epSubs = (E) => (E.scenes || []).flatMap((S) => (S.subs || []).map((B) => stCheck(D, B)));
  const agg = new Map(); let all = 0, ready = 0;
  for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) { const r = stCheck(D, B); all++; if (r.ready) ready++; for (const m of r.miss) { const k = m.t.replace(/ \d+ บรรทัด.*$/, ''); agg.set(k, (agg.get(k) || 0) + 1); } }
  const E = D.eps?.[ST.dEp] || D.eps?.[0]; if (!E) return `${head}<section class="bd-empty">บทนี้ยังไม่มี EP · เพิ่มที่ <a href="#prompts?tab=script&id=${ST.drama.id}">บทละคร</a></section>`;
  const subs = (E.scenes || []).flatMap((S, si) => (S.subs || []).map((B, bi) => ({ S, B, si, bi })));
  const nPend = subs.filter((x) => x.B.plan && !x.B.plan.ok).length; const nNoPlan = subs.filter((x) => !x.B.plan?.ok).length;
  const pct = all ? Math.round((ready / all) * 100) : 0;
  const em = ST_ASM.eps?.[E.id]; const notReady = subs.filter((x) => !stCheck(D, x.B).ready).length; const code = String(D.code || '').toLowerCase();
  const toRun = stEpRunnable(D, subs); const nLines = toRun.reduce((a, x) => a + stCheck(D, x.B).talk.length, 0);
  const miss = [...agg].sort((a, b) => b[1] - a[1]);
  return `${head}
    <section class="bd-sum"><div class="bd-big"><b>${ready}</b><span>/${all} ฉากย่อยพร้อมผลิต</span></div><div class="st-bar"><i style="width:${pct}%"></i></div>
      ${miss.length ? `<details class="bd-misslist"${miss.length <= 3 ? ' open' : ''}><summary>ยังขาด ${miss.length} เรื่อง</summary><ul class="st-miss">${miss.slice(0, 10).map(([t, n]) => `<li>${esc(t)} <span class="muted">· ${n} ฉากย่อย</span></li>`).join('')}</ul></details>` : '<span class="bd-ok">ครบทุกฉากย่อยแล้ว</span>'}</section>
    ${(D.eps || []).length > 1 ? `<div class="bd-eps" role="tablist">${(D.eps || []).map((e, i) => { const r = epSubs(e); return `<button type="button" role="tab" data-step="${i}" aria-selected="${i === ST.dEp}">${esc(e.title || `EP ${i + 1}`)}<small>${r.filter((x) => x.ready).length}/${r.length}</small></button>`; }).join('')}</div>` : `<h2 class="bd-ep1">${esc(E.title || 'EP 1')}</h2>`}
    <section class="bd-epbox">
      <div class="bd-row"><b>คลิปทั้ง ${esc(E.title || `EP ${ST.dEp + 1}`)}</b>${stAsmLine(em, `ep-${E.id}`, `${code}-e${p2c(ST.dEp + 1)}-full`) || '<span class="muted">ยังไม่ได้ต่อ</span>'}</div>
      ${stCardHtml(D, E)}
      ${stShopHtml(D, E)}
      ${stTeaserHtml(E)}
      ${em?.warn?.length && !em.pending ? `<details class="bd-more"><summary>หมายเหตุ ${em.warn.length} ข้อ</summary><ul class="st-miss">${em.warn.slice(0, 8).map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}
      ${SCV?.admin ? (() => { const live = subs.filter((x) => !x.B.pass); const nPick = live.reduce((a, x) => a + stEpPicks(D, x.B).length, 0); const nPrep = live.filter((x) => !stCheck(D, x.B).miss.some((m) => ['line', 'char', 'loc', 'prop'].includes(m.k))).filter((x) => !x.B.plan?.ok || !x.B.shots?.ok || (stEpRunnable(D, [x]).length && !stRevJobs(x.B).length)).length;
        return `<div class="bd-auto"><b>🪄 ทำทั้ง EP แบบง่าย</b><span class="bd-hint">① กดเตรียม: AI สรุปเหตุการณ์ + เขียนพรอมต์ช็อต (อนุมัติให้เลย) แล้วส่งภาพช็อตเข้าคิว · pod ปิดอยู่ก็สั่งได้ ② ภาพเสร็จแล้ว เลือกภาพในการ์ดแต่ละฉาก (ไม่แตะ = ใช้ภาพล่าสุด) แล้วกดทำคลิป ③ ระบบต่อคลิปฉากย่อยให้เอง → ดูแล้วกด ✅ ผ่าน → 🎞️ ต่อเฉพาะฉากที่ผ่าน</span>
          <div class="bd-acts"><button type="button" class="btn sm" id="stauto" ${ST.planBusy || !nPrep ? 'disabled' : ''}>${ST.planBusy && ST.auto ? 'กำลังเตรียม…' : ST_ARM === `auto:${E.id}` ? `กดอีกครั้ง: เตรียม ${nPrep} ฉากย่อย + ส่งภาพช็อต` : `① เตรียม + ส่งภาพช็อตทั้ง EP${nPrep ? ` (${nPrep})` : ''}`}</button>
          <button type="button" class="btn ghost sm" id="stwearai" ${ST.planBusy ? 'disabled' : ''}>👗 AI เลือกชุดฉากที่ยังไม่ตั้ง (${(E.scenes || []).filter((S) => stWearMiss(D, S).length).length})</button>
          <button type="button" class="btn sm" id="stclipep" ${nPick ? '' : 'disabled'}>${ST_ARM === `clipep:${E.id}` ? `กดอีกครั้ง: ทำคลิป ${nPick} บรรทัด` : `② ทำคลิปทั้ง EP จากภาพที่เลือก (${nPick})`}</button></div>
          ${ST.auto ? `<span class="bd-hint" role="status">${esc(ST.auto)}</span>` : ''}</div>`; })() : ''}
      ${toRun.length ? `<button type="button" class="btn" id="strunep">${ST_ARM === `run:${E.id}` ? `กดอีกครั้งเพื่อยืนยัน · ${toRun.length} ฉากย่อย · ${nLines} ภาพ + ${nLines} คลิป` : `ส่งผลิตทุกฉากย่อยที่พร้อม (${toRun.length})`}</button>` : ''}
      ${(() => { const nP = subs.filter((x) => x.B.pass).length; const eo = ST_ASM.eps?.[`${E.id}-ok`]; return `<div class="bd-row" style="flex-wrap:wrap;gap:6px"><b>✅ ผ่านแล้ว ${nP}/${all} ฉากย่อย</b>${nP === all && all ? '<span class="bd-tag ok">ครบทั้ง EP · กด "ต่อคลิปทั้ง EP" ได้เลย</span>' : ''}</div>
      <div class="bd-row" style="flex-wrap:wrap;gap:6px"><button type="button" class="btn sm" id="stasmok" ${!nP || eo?.pending ? 'disabled' : ''}>🎞️ ต่อเฉพาะฉากที่ผ่าน (${nP})</button>${stAsmLine(eo, `ep-${E.id}-ok`, `${code}-e${p2c(ST.dEp + 1)}-passed`) || ''}</div>
      ${(() => { const ps = subs.filter((x) => x.B.pass && ST_ASM.subs?.[x.B.id]?.status === 'done'); const hs = (x) => (FHD[`sub|${ST.drama.id}|${x.B.id}`] || ST_ASM.subs?.[x.B.id]?.hd)?.status; const need = ps.filter((x) => !['done', 'waiting', 'queued', 'running', 'held'].includes(hs(x))); const nHd = ps.filter((x) => hs(x) === 'done').length;
        return ps.length ? `<div class="bd-row" style="flex-wrap:wrap;gap:6px"><b>⬆️ HD ${nHd}/${ps.length} ฉากที่ผ่าน</b>${need.length ? `<button type="button" class="btn ghost sm" data-fhdall="sub|${ST.drama.id}|${need.map((x) => x.B.id).join(',')}">⬆️ ทำ HD ฉากที่ผ่านแล้ว (${need.length})</button>` : ''}<span class="bd-hint">ทุกฉากที่ต่อเป็น HD ครบ → กด "ต่อเฉพาะฉากที่ผ่าน" อีกครั้ง จะได้คลิป EP 1080p</span></div>` : ''; })()}`; })()}
      <div class="bd-acts"><button type="button" class="btn ghost sm" id="stasmep" ${em?.pending ? 'disabled' : ''}>${ST_ARM === `ep:${E.id}` ? `ยังไม่พร้อม ${notReady} ฉากย่อย · กดอีกครั้งเพื่อต่อแบบร่าง` : 'ต่อคลิปทั้ง EP'}</button>
        <button type="button" class="btn ghost sm" id="stplanall" ${ST.planBusy || !nNoPlan ? 'disabled' : ''}>${ST.planBusy ? 'AI กำลังสรุป…' : 'สรุปเหตุการณ์ทั้ง EP'}</button>
        ${nPend ? `<button type="button" class="btn ghost sm" id="stokall">อนุมัติเหตุการณ์ (${nPend})</button>` : '<button type="button" id="stokall" hidden></button>'}</div>
    </section>
    ${(E.scenes || []).map((S, si) => `<section class="bd-scene"><h3>ฉาก ${si + 1}<span>${esc(S.title || '')}</span></h3>
      ${stWearHtml(D, S)}
      ${(S.subs || []).map((B, bi) => stSubHtml(D, S, B, si, bi, code)).join('') || '<span class="muted">ยังไม่มีฉากย่อย</span>'}</section>`).join('')}`;
}
// 🎬 ทีเซอร์ EP: AI เลือกจังหวะเด็ดจากคลิป EP ที่ต่อแล้ว → แก้ได้ → ทำคลิป 20–30 วิ (บนเซิร์ฟเวอร์ ไม่ใช้ pod)
let TZ = {};
function stTeaserHtml(E) {
  if (!SCV?.admin) return '';
  const k = `${ST.drama.id}|${E.id}`; const T = TZ[k];
  if (!T || !T.open) return `<button type="button" class="btn ghost sm" data-tzopen="${E.id}" style="align-self:flex-start">🎬 ทำทีเซอร์ EP นี้</button>`;
  const P = T.plan; const j = T.job; const sum = P ? 1.8 + P.clips.reduce((a, c) => a + (c.b - c.a), 0) + 2.4 : 0;
  return `<details class="st-shots bd-sec" open><summary class="bd-row"><b>🎬 ทีเซอร์ EP</b>${P ? `<span class="muted">${sum.toFixed(1)} วิ</span>` : ''}</summary>
    ${!T.src ? '<span class="muted" style="font-size:13px">ยังไม่มีคลิป EP ที่ต่อแล้ว · กด "ต่อคลิปทั้ง EP" หรือ "🎞️ ต่อเฉพาะฉากที่ผ่าน" ก่อน</span>' : `<span class="muted" style="font-size:12px">ตัดจาก: ${T.src.name.endsWith('-ok') ? 'คลิปเฉพาะฉากที่ผ่าน' : 'คลิปทั้ง EP'} (${Math.round(T.src.dur)} วิ)</span>
    <div class="row" style="gap:6px"><input type="text" maxlength="300" data-tzask value="${esc(T.ask || '')}" placeholder="บอก AI เพิ่ม (ไม่บังคับ) เช่น เน้นฉากทะเลาะ" style="flex:1"><button type="button" class="btn ghost sm" data-tzplan ${T.busy ? 'disabled' : ''}>${T.busy ? 'AI กำลังเลือก…' : P ? '✨ เลือกใหม่' : '✨ ให้ AI เลือกฉากเด็ด'}</button></div>
    ${P ? `<label class="f">ข้อความเปิด (ไม่สปอยล์)<input type="text" maxlength="60" data-tzf="hook" value="${esc(P.hook)}"></label>
      ${P.clips.map((c, i) => `<div class="card" style="gap:4px;padding:8px;background:var(--s2)"><div class="row" style="gap:6px;align-items:center"><b>${i + 1}</b><input type="number" step="0.1" min="0" data-tzc="${i}" data-k="a" value="${c.a}" style="width:80px" aria-label="เริ่มวินาที"> – <input type="number" step="0.1" min="0" data-tzc="${i}" data-k="b" value="${c.b}" style="width:80px" aria-label="ถึงวินาที"><span class="muted" style="font-size:12px">${(c.b - c.a).toFixed(1)} วิ</span><button type="button" class="btn ghost sm" data-tzmv="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">↑</button><button type="button" class="btn ghost sm" data-tzdel="${i}" aria-label="ลบ">🗑</button></div>
        <input type="text" maxlength="120" data-tzc="${i}" data-k="t" value="${esc(c.t)}" placeholder="ซับ (ว่างได้)"></div>`).join('')}
      <label class="f">ข้อความปิด (ค้างให้ลุ้น)<input type="text" maxlength="70" data-tzf="end" value="${esc(P.end)}"></label>
      <label class="f">ป้ายท้าย<input type="text" maxlength="60" data-tzf="cta" value="${esc(P.cta)}"></label>
      <label class="f">แคปชันโพสต์<textarea rows="2" maxlength="400" data-tzf="caption">${esc(P.caption)}</textarea></label>
      <label class="f">แฮชแท็ก (เว้นวรรค)<input type="text" maxlength="200" data-tzf="tags" value="${esc(P.tags.join(' '))}"></label>
      <button type="button" class="btn" data-tzgo ${j?.status === 'working' ? 'disabled' : ''}>${j?.status === 'working' ? 'กำลังทำทีเซอร์…' : '📦 ทำทีเซอร์'}</button>
      ${j?.status === 'error' ? `<span class="ig-warn">ทำไม่สำเร็จ: ${esc(j.error || '')}</span>` : ''}` : ''}
    ${T.out ? `<video controls playsinline preload="metadata" src="api/teaser/${ST.drama.id}/${E.id}/file/${T.out.f}" style="width:100%;max-height:70vh;background:#000;border-radius:10px"></video>
      <div class="grid2"><a class="btn dark sm" href="api/teaser/${ST.drama.id}/${E.id}/file/${T.out.f}?dl=1">⬇️ ดาวน์โหลด</a><button type="button" class="btn ghost sm" data-tzcopy>📋 คัดลอกแคปชัน</button></div>` : ''}`}
  </details>`;
}
// 🎬 การ์ดเปิดตอน: ชื่อเรื่อง · EP n/ทั้งหมด · ชื่อตอน บนภาพปกเดียวกันทุก EP (ใส่หน้าสุดของคลิปทั้ง EP ตอนต่อ)
function stCardShots(D) { const seen = new Set(); const out = [];
  for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) { const j = L.clip?.shot; if (j && !seen.has(j)) { seen.add(j); out.push(j); } }
  return out.slice(0, 40); }
function stCardHtml(D, E) {
  const S = D.series || {}; const ei = (D.eps || []).indexOf(E); const on = S.on !== false && !!String(S.title || '').trim();
  const name = S.eps?.[E.id] ?? E.title ?? ''; const shots = stCardShots(D); const P = S.poster || null; const v = ST.cardV || 0;
  return `<details class="bd-more" id="stcard"${ST.cardOpen ? ' open' : ''}><summary>🎬 การ์ดเปิดตอน ${on ? `· <b>${esc(S.title)}</b> EP ${ei + 1}/${S.total || (D.eps || []).length}` : '<span class="muted">· ยังไม่ตั้ง</span>'}</summary>
    <div style="display:grid;gap:8px;margin-top:8px">
      <span class="bd-hint">ขึ้น 3 วินาทีแรกของคลิปทั้ง EP · ภาพปกเดียวกันทุก EP · ตั้งแล้วกด "ต่อทั้ง EP" ใหม่</span>
      <label class="f">ชื่อเรื่อง<input id="stcdt" maxlength="80" value="${esc(S.title || '')}" placeholder="เช่น Secrets ความรักซ่อนเงื่อน"></label>
      <div class="row" style="gap:8px"><label class="f" style="flex:0 0 110px">จำนวน EP ทั้งหมด<input id="stcdn" type="number" min="1" max="99" inputmode="numeric" value="${S.total || (D.eps || []).length || 1}"></label>
        <label class="f" style="flex:1">ชื่อตอน (EP ${ei + 1})<input id="stcde" maxlength="80" value="${esc(name)}" placeholder="เช่น รักที่ต้องจัดฉาก"></label></div>
      <label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" id="stcdon" ${S.on !== false ? 'checked' : ''}> ใส่การ์ดเปิดตอนในคลิปทั้ง EP</label>
      <div><span class="bd-hint">ภาพปก (เลือกจากภาพช็อตของเรื่องนี้ · ใช้ซ้ำทุก EP)</span>
        <div style="display:flex;gap:6px;overflow-x:auto;padding:4px 0">${shots.length ? shots.map((j) => `<button type="button" data-stcdp="${j}" aria-pressed="${P?.job === j}" aria-label="เลือกภาพนี้เป็นปก" style="flex:0 0 auto;padding:0;border-radius:8px;border:3px solid ${P?.job === j ? 'var(--accent,#e11d48)' : 'transparent'};background:none"><img src="api/comfy/out/${j}/01.png" alt="" loading="lazy" style="height:110px;display:block;border-radius:5px"></button>`).join('') : '<span class="muted">ยังไม่มีภาพช็อต</span>'}</div></div>
      <div class="row" style="gap:8px;align-items:flex-start"><button type="button" class="btn sm" id="stcdsave">บันทึก</button>${on ? `<img src="api/assemble/card/${ST.drama.id}/${E.id}?v=${v}" alt="ตัวอย่างการ์ดเปิดตอน" style="width:140px;border-radius:8px">` : ''}</div>
    </div></details>`;
}
function stCardBind(D, E, redraw) {
  const box = $('#stcard'); if (!box) return; box.ontoggle = () => { ST.cardOpen = box.open; };
  let pick = D.series?.poster || null;
  box.querySelectorAll('[data-stcdp]').forEach((b) => b.onclick = () => { pick = { job: b.dataset.stcdp, f: '01.png' }; box.querySelectorAll('[data-stcdp]').forEach((x) => { const sel = x === b; x.setAttribute('aria-pressed', sel); x.style.borderColor = sel ? 'var(--accent,#e11d48)' : 'transparent'; }); });
  $('#stcdsave').onclick = async () => { const body = { itemId: ST.drama.id, title: $('#stcdt').value, total: Number($('#stcdn').value) || 0, on: $('#stcdon').checked, epId: E.id, epTitle: $('#stcde').value, ...(pick ? { poster: pick } : {}) };
    try { const r = await api('api/assemble/series', { method: 'PUT', body }); D.series = r.series; ST.cardV = Date.now(); ST.cardOpen = true; toast('บันทึกการ์ดเปิดตอนแล้ว · กด "ต่อทั้ง EP" ใหม่เพื่อใส่ในคลิป'); redraw(); } catch (e) { toast(e.message); } };
}
async function stTeaserBind(E, redraw) {
  const k = `${ST.drama.id}|${E.id}`; const url = `api/teaser/${ST.drama.id}/${E.id}`;
  const set = (x) => { TZ[k] = { ...(TZ[k] || {}), ...x, open: true }; };
  const poll = () => { clearTimeout(TZ[k]?.t); if (TZ[k]?.job?.status !== 'working') return; TZ[k].t = setTimeout(async () => { try { set(await api(url)); } catch {} if (TZ[k].job?.status === 'done') toast('ทีเซอร์เสร็จแล้ว'); redraw(); poll(); }, 4000); };
  const o = app.querySelector(`[data-tzopen="${E.id}"]`); if (o) o.onclick = async () => { try { set(await api(url)); } catch (e) { return toast(e.message); } redraw(); poll(); };
  const T = TZ[k]; if (!T?.open) return;
  const save = () => { clearTimeout(T.st); T.st = setTimeout(async () => { try { set(await api(`${url}/plan`, { method: 'PUT', body: { plan: T.plan } })); } catch (e) { toast(e.message); } }, 700); };
  const ask = app.querySelector('[data-tzask]'); if (ask) ask.oninput = () => { T.ask = ask.value; };
  const pl = app.querySelector('[data-tzplan]'); if (pl) pl.onclick = async () => { T.busy = true; redraw(); try { set(await api(`${url}/plan`, { method: 'POST', body: { ask: T.ask || '' } })); toast('AI เลือกฉากแล้ว · แก้ได้ทุกช่อง'); } catch (e) { toast(e.message); } T.busy = false; redraw(); };
  app.querySelectorAll('[data-tzf]').forEach((el) => el.oninput = () => { const f = el.dataset.tzf; T.plan[f] = f === 'tags' ? el.value.split(/\s+/).filter(Boolean) : el.value; save(); });
  app.querySelectorAll('[data-tzc]').forEach((el) => el.onchange = el.oninput = () => { const c = T.plan.clips[Number(el.dataset.tzc)]; const kk = el.dataset.k; c[kk] = kk === 't' ? el.value : Number(el.value) || 0; save(); });
  app.querySelectorAll('[data-tzdel]').forEach((b) => b.onclick = () => { T.plan.clips.splice(Number(b.dataset.tzdel), 1); save(); redraw(); });
  app.querySelectorAll('[data-tzmv]').forEach((b) => b.onclick = () => { const i = Number(b.dataset.tzmv); [T.plan.clips[i - 1], T.plan.clips[i]] = [T.plan.clips[i], T.plan.clips[i - 1]]; save(); redraw(); });
  const go = app.querySelector('[data-tzgo]'); if (go) go.onclick = async () => { clearTimeout(T.st); try { await api(`${url}/plan`, { method: 'PUT', body: { plan: T.plan } }); set(await api(`${url}/render`, { method: 'POST', body: {} })); toast('เริ่มทำทีเซอร์ (ประมาณ 1 นาที)'); } catch (e) { toast(e.message); } redraw(); poll(); };
  const cp = app.querySelector('[data-tzcopy]'); if (cp) cp.onclick = () => copyTxt(`${T.plan?.caption || ''}\n${(T.plan?.tags || []).join(' ')}`.trim());
  poll();
}
// 🛒 สินค้าที่ใช้ใน EP + ข้อความโพสต์ (แก้ได้ · มีป้ายโฆษณา/affiliate เสมอ)
function stShopText(D, E) {
  const used = [...new Set((E.scenes || []).flatMap((S) => (S.subs || []).flatMap((B) => stSubProps(B))))];
  const ps = used.map((slug) => stProp(slug)).filter(Boolean);
  if (!ps.length) return null;
  const lines = ps.map((p) => { const ls = PR_LINKS.filter(([k]) => p.links?.[k]).map(([k, l]) => `${l}: ${p.links[k]}`); return `• ${p.title}${p.pitch ? ` — ${p.pitch}` : ''}${ls.length ? `\n  ${ls.join('\n  ')}` : '\n  (ยังไม่ใส่ลิงก์)'}`; });
  return { ps, text: `${ST.drama.title} · ${E.title || `EP ${ST.dEp + 1}`}\n\n🛒 สินค้าในตอนนี้\n${lines.join('\n')}\n\n#โฆษณา โพสต์นี้มีลิงก์ affiliate เราได้ค่าคอมมิชชันเมื่อซื้อผ่านลิงก์ (ราคาเท่าเดิม)` };
}
function stShopHtml(D, E) {
  const x = stShopText(D, E); if (!x) return '';
  const noLink = x.ps.filter((p) => !PR_LINKS.some(([k]) => p.links?.[k])).length;
  return `<details class="bd-more"><summary>สินค้าใน EP นี้ ${x.ps.length} ชิ้น · ลิงก์ + ข้อความโพสต์${noLink ? ` · ไม่มีลิงก์ ${noLink}` : ''}</summary>
    <textarea id="stshop" rows="8" style="font-size:13px">${esc(ST.shop?.[E.id] ?? x.text)}</textarea>
    <span class="bd-hint">แก้ได้ก่อนคัดลอก · ป้าย #โฆษณา และข้อความ affiliate ควรคงไว้เมื่อโพสต์ลิงก์ขายของ</span>
    <div class="bd-acts"><button type="button" class="btn ghost sm" id="stshopcp">คัดลอกข้อความ</button><button type="button" class="btn ghost sm" id="stshopre">สร้างข้อความใหม่</button><a class="btn ghost sm" href="#prompts?tab=prop">แก้ลิงก์สินค้า</a></div></details>`;
}
// ฉากย่อยที่ส่งผลิตได้: พร้อมครบ · ยังผลิตไม่ครบ · ไม่มีงานค้างบน pod
const stEpRunnable = (D, subs) => subs.filter(({ B }) => { const r = stCheck(D, B); const busy = stRuns(B).some((x) => ['waiting', 'queued', 'running'].includes(x.st)); return r.ready && !busy && !(r.talk.length && r.clips >= r.talk.length); });
// แถบขั้นตอนของฉากย่อย (ลำดับการผลิต) + งานถัดไป 1 ปุ่ม · รายละเอียดพับเก็บ
const ST_STEPS = [['ev', 'เรื่อง'], ['line', 'บท'], ['voice', 'เสียง'], ['char', 'ตัวละคร'], ['loc', 'ฉาก'], ['prop', 'สินค้า'], ['shot', 'พรอมต์'], ['make', 'ผลิต']];
function stSubHtml(D, S, B, si, bi, code) {
  const P = B.plan; const r = stCheck(D, B); const c = r.c; const sel = ST.sub === B.id;
  const runs = stRuns(B); const busy = runs.some((x) => ['waiting', 'queued', 'running'].includes(x.st));
  const am = ST_ASM.subs?.[B.id]; const made = r.talk.length > 0 && r.clips >= r.talk.length;
  const ok = { ev: c.ev, line: c.line[1] > 0 && c.line[0] === c.line[1], voice: c.voice[1] > 0 && c.voice[0] === c.voice[1], char: c.char, loc: c.loc, prop: c.prop, shot: c.shot, make: made };
  const fix = `#prompts?tab=script&id=${ST.drama.id}&ep=${ST.dEp}&sc=${si}&sub=${bi}`;
  const first = (k) => r.miss.find((m) => m.k === k);
  // งานถัดไป (เรียงตามลำดับผลิต)
  let nx;
  const passBtn = SCV?.admin && (made || am?.status === 'done') ? `<button type="button" class="btn ghost sm" data-stpass="${B.id}">${B.pass ? (ST_ARM === `unpass:${B.id}` ? 'แตะอีกครั้ง: ปลดล็อกเพื่อแก้' : '🔓 ปลดล็อก') : '✅ ผ่านแล้ว (ล็อกฉากนี้)'}</button>` : '';
  if (B.pass) nx = `<span class="bd-tag ok">✅ ผ่านแล้ว · ล็อกไว้</span>${am?.status === 'done' && !am.pending ? ` <a class="btn sm" href="api/assemble/file/${ST.drama.id}/sub-${B.id}.mp4" target="_blank" rel="noopener">ดูคลิปฉากย่อย</a>` : ` <button type="button" class="btn sm" data-stasm="${B.id}" ${am?.pending ? 'disabled' : ''}>${am?.pending ? 'กำลังต่อคลิป…' : 'ต่อคลิปฉากย่อย'}</button>`} ${passBtn}`;
  else if (!P) nx = `<button type="button" class="btn sm" data-stre="${B.id}" ${ST.planBusy ? 'disabled' : ''}>สรุปเหตุการณ์ (AI)</button>`;
  else if (!P.ok) nx = `<button type="button" class="btn sm" data-stok="${B.id}">อนุมัติเหตุการณ์</button>`;
  else if (!ok.line || first('voice')) nx = `<a class="btn sm" href="${fix}">${!ok.line ? 'แก้บท' : 'สร้างเสียง'}</a>`;
  else if (!ok.char) nx = `<a class="btn sm" href="#prompts?tab=img">สร้างภาพตัวละคร</a>`;
  else if (!ok.loc) nx = `<a class="btn sm" href="${fix}">เลือกภาพฉาก</a>`;
  else if (c.prop === false) nx = `<a class="btn sm" href="#prompts?tab=prop">เพิ่มภาพสินค้า</a>`;
  else if (!B.shots || r.miss.some((m) => m.k === 'shot' && /ไม่มีพรอมต์|ยังไม่เขียน/.test(m.t))) nx = `<button type="button" class="btn sm" data-stwr="${B.id}" ${ST.planBusy ? 'disabled' : ''}>เขียนพรอมต์ช็อต (AI)</button>`;
  else if (!B.shots.ok) nx = `<button type="button" class="btn sm" data-stsok="${B.id}">อนุมัติพรอมต์</button>`;
  else if (busy) nx = '<button type="button" class="btn sm" disabled>กำลังผลิตบน pod…</button>';
  else if (!made && stRevJobs(B).length) nx = '';
  else if (!made) nx = `<button type="button" class="btn sm" data-strev="${B.id}">${ST_ARM === `rev:${B.id}` ? `กดอีกครั้ง: ทำภาพช็อต ${r.talk.length} ภาพ (ยังไม่ทำคลิป)` : `🎨 ทำภาพช็อตก่อน ตรวจแล้วค่อยทำคลิป (${r.talk.length} บรรทัด)`}</button>
    <button type="button" class="btn ghost sm" data-strun="${B.id}">${ST_ARM === B.id ? `กดอีกครั้ง · ${r.talk.length} ภาพ + ${r.talk.length} คลิป ไม่ตรวจ` : 'ทำทั้งภาพและคลิปเลย (ไม่ตรวจ)'}</button>`;
  else if (am?.status !== 'done' || am.pending) nx = `<button type="button" class="btn sm" data-stasm="${B.id}" ${am?.pending ? 'disabled' : ''}>${am?.pending ? 'กำลังต่อคลิป…' : 'ต่อคลิปฉากย่อย'}</button>`;
  else nx = `<a class="btn sm" href="api/assemble/file/${ST.drama.id}/sub-${B.id}.mp4" target="_blank" rel="noopener">ดูคลิปฉากย่อย</a> ${passBtn}`;
  if (!B.pass && passBtn && !nx.includes('data-stpass')) nx += ` ${passBtn}`;
  const state = B.pass ? ['done', '✅ ผ่านแล้ว'] : busy ? ['run', 'กำลังผลิต'] : made ? ['done', `ผลิตแล้ว ${r.clips}/${r.talk.length}`] : r.ready ? ['ready', 'พร้อมผลิต'] : ['miss', `ขาด ${r.miss.length}`];
  const open = ST.open?.[B.id] ?? (sel || (P && !P.ok) || (B.shots && !B.shots.ok));
  return `<article class="bd-sub${sel ? ' sel' : ''}">
    <header><span class="bd-no">${si + 1}.${bi + 1}</span><b>${esc(B.title || `ฉากย่อย ${bi + 1}`)}</b><span class="bd-state ${state[0]}">${state[1]}</span></header>
    <ol class="bd-strip" aria-label="ขั้นตอน">${ST_STEPS.filter(([k]) => !(k === 'prop' && ok.prop === null)).map(([k, l]) => `<li class="${ok[k] ? 'on' : ''}" title="${l}${ok[k] ? ' ✓' : ''}"><i></i><span>${l}</span></li>`).join('')}</ol>
    <div class="bd-next">${nx}</div>
    ${!B.pass && (!busy || stRevJobs(B).length) ? stRevHtml(D, B, r) : ''}
    ${!B.pass && stRevJobs(B, true).length > stRevJobs(B).length || ST.showOld?.[B.id] ? `<button type="button" class="linkbtn" data-rvold="${B.id}" style="align-self:flex-start">${ST.showOld?.[B.id] ? '🕘 ซ่อนภาพรอบก่อน' : `🕘 แสดงภาพรอบก่อน (${stRevJobs(B, true).length - stRevJobs(B).length} ภาพ)`}</button>` : ''}
    <details class="bd-more" data-stsh="${B.id}"${open ? ' open' : ''}><summary>รายละเอียด${r.miss.length ? ` · ขาด ${r.miss.length}` : ''}</summary>
      ${r.miss.length ? `<ul class="st-miss">${r.miss.map((m) => `<li>${esc(m.t)} ${['line', 'voice', 'loc'].includes(m.k) ? `<a href="${fix}">${ST_FIX[m.k]}</a>` : m.k === 'char' ? '<a href="#prompts?tab=img">ไปสร้างภาพ</a>' : m.k === 'prop' ? '<a href="#prompts?tab=prop">ไปคลังสินค้า</a>' : ''}</li>`).join('')}</ul>` : ''}
      <details class="st-shots bd-sec" data-stsec="${B.id}|ev"${stSecOpen(B, 'ev') || (P && !P.ok) ? ' open' : ''}><summary class="bd-row"><b>📝 เหตุการณ์</b>${P ? (P.ok ? '<span class="bd-tag ok">อนุมัติแล้ว</span>' : '<span class="bd-tag">รออนุมัติ</span>') : '<span class="muted">ยังไม่สรุป</span>'}</summary>
      ${P ? `<textarea rows="2" maxlength="400" class="bd-ta-s" data-stpl="${B.id}" aria-label="เหตุการณ์">${esc(P.text)}</textarea>` : ''}
      <div class="bd-acts"><button type="button" class="btn ghost sm" data-stre="${B.id}" ${ST.planBusy ? 'disabled' : ''}>${P ? 'สรุปเหตุการณ์ใหม่' : 'สรุปเหตุการณ์ (AI)'}</button>
        <button type="button" class="btn ghost sm" data-stuse="${B.id}" ${P?.ok ? '' : 'disabled title="อนุมัติเหตุการณ์ก่อน"'}>ส่งไปหน้าเขียนเรื่อง</button></div></details>
      ${stBridgeHtml(D, B)}
      ${stShotsHtml(D, B, r, true)}
      ${SCV?.admin && !B.pass && (B.shots || (B.lines || []).some((L) => L.clip)) ? `<button type="button" class="btn ghost sm" data-streset="${B.id}" style="align-self:flex-start">${ST_ARM === `reset:${B.id}` ? 'แตะอีกครั้ง: ล้างภาพ+คลิปของฉากย่อยนี้ (พรอมต์ยังอยู่)' : '🔄 เริ่มฉากย่อยนี้ใหม่ (ล้างภาพ+คลิป)'}</button>` : ''}
      ${stAmbHtml(D, B)}
      ${runs.length ? `<details class="st-shots bd-sec" data-stsec="${B.id}|runs"${stSecOpen(B, 'runs') ? ' open' : ''}><summary class="bd-row"><b>🖥️ งานบน pod (${runs.length})</b>${busy ? '<span class="bd-tag">กำลังทำ</span>' : ''}</summary><div class="st-runs">${runs.map((x) => `<div><span>${esc(x.who)}: ${esc(x.text.slice(0, 26))}</span> <span>ภาพ ${x.shot ? stSt(x.shot) : '—'}</span> <span>คลิป ${x.cover && x.clip ? '🎭 อยู่ในคลิปเดียวกับบรรทัดก่อน' : x.clip ? `${stSt(x.clip)}${x.clip.status === 'done' && x.clip.outputs?.[0] ? ` <a href="api/comfy/out/${x.clip.id}/${x.clip.outputs[0].f}" target="_blank" rel="noopener">ดู</a>` : ''}` : x.shot?.chainErr ? `ไม่สำเร็จ: ${esc(x.shot.chainErr)}` : '—'}</span></div>`).join('')}</div></details>` : ''}
      <div class="bd-row"><span>คลิปฉากย่อย</span>${stAsmLine(am, `sub-${B.id}`, `${code}-e${p2c(ST.dEp + 1)}-sc${p2c(si + 1)}-sub${p2c(bi + 1)}-full`) || '<span class="muted">ยังไม่ได้ต่อ</span>'}
        <button type="button" class="btn ghost sm" data-stasm="${B.id}" ${am?.pending ? 'disabled' : ''}>${am?.status === 'done' ? 'ต่อใหม่' : 'ต่อคลิป'}</button></div>
    </details></article>`;
}
const stAsmLine = (m, file, dl) => (!m ? '' : m.pending ? `<span>${m.pending === 'running' ? 'กำลังต่อคลิป…' : 'รอคิวต่อคลิป'}</span>`
  : m.status === 'error' ? `<span class="ig-warn">ต่อไม่สำเร็จ: ${esc(m.err || '')}</span>`
  : `<span>${Math.floor(m.dur / 60)}:${p2c(Math.round(m.dur % 60))} นาที${m.draft ? ' · <b>ร่าง</b>' : ''}${/^ep-/.test(file) ? (m.hd ? ' · <b>⬆️ 1080p</b>' : ' · 720p') : ''} · <a href="api/assemble/file/${ST.drama.id}/${file}.mp4" target="_blank" rel="noopener">ดู</a> · <a href="api/assemble/file/${ST.drama.id}/${file}.mp4?dl=${dl}.mp4" download>⬇️ โหลด</a> · <a href="api/assemble/file/${ST.drama.id}/${file}.srt?dl=${dl}.srt">ซับ .srt</a></span>${/^sub-/.test(file) ? fhdBox('sub', ST.drama.id, file.slice(4)) : ''}`);
const p2c = (n) => String(n).padStart(2, '0');
const stSt = (j) => (j ? `${cfStatus(j)}` : '—');
// งานของฉากย่อย: ภาพช็อต (จากคิว) + คลิปพูด (L.clip หรือที่ต่อจากภาพช็อต)
// ✅ ตรวจภาพช็อตก่อนทำคลิป: ภาพที่ทำแบบ "รอตรวจ" (chain = hold) ของฉากย่อย ที่ยังไม่ได้ส่งทำคลิป
const ST_PICK = {};
function stRevJobs(B, old = false) {
  const ids = new Set((B.lines || []).flatMap((L) => (Array.isArray(L.shotTry) ? L.shotTry : [])));
  // เฉพาะภาพรอบปัจจุบันของแต่ละบรรทัด: พรอมต์บรรทัดไหนเปลี่ยน ภาพเก่าของบรรทัดนั้นซ่อน บรรทัดอื่นอยู่ครบ (lat = เวลาพรอมต์บรรทัดเปลี่ยน)
  // 🕘 แสดงภาพรอบก่อน (ST.showOld) = แสดงทุกภาพของฉากย่อยนี้
  const all = Object.values(ST_JOBS).filter((j) => j.ref?.chain === 'hold' && (j.ref?.ctx?.subId === B.id || ids.has(j.id)));
  if (old || ST.showOld?.[B.id]) return all;
  const from = (j) => Math.max(B.shots?.at || 0, B.shots?.lat?.[j.ref?.ctx?.lineId] || 0);
  return all.filter((j) => (j.at || 0) >= from(j));
}
// ภาพที่จะใช้ทำคลิปของแต่ละบรรทัด: ที่แตะเลือกไว้ › ภาพเสร็จล่าสุด (ตรงกับที่การ์ดตรวจแสดงว่าเลือก)
function stEpPicks(D, B) {
  const js = stRevJobs(B);
  return stCheck(D, B).talk.map((L) => {
    const done = js.filter((j) => j.ref.ctx.lineId === L.id && j.status === 'done' && !j.chained && (j.outputs || []).some((o) => o.kind === 'image')).sort((a, b) => b.at - a.at);
    const j = done.find((v) => v.id === ST_PICK[L.id]) || done[0]; return j && { lineId: L.id, job: j.id };
  }).filter(Boolean);
}
function stRevHtml(D, B, r) {
  const js = stRevJobs(B); if (!js.length) return '';
  const act = (j) => ['waiting', 'queued', 'running'].includes(j.status);
  const rows = r.talk.filter((L) => !stPairedBy(B, L)).map((L) => {
    const PN = stPair(B, L);
    const mine = js.filter((j) => j.ref.ctx.lineId === L.id).sort((a, b) => b.at - a.at).slice(0, 4);
    const sent = mine.find((j) => j.chained); const done = mine.filter((j) => j.status === 'done' && !j.chained);
    const pick = done.find((j) => j.id === ST_PICK[L.id]) || done[0]; if (pick) ST_PICK[L.id] = pick.id;
    const n = (B.lines || []).indexOf(L) + 1; const who = stIsNar(L) ? '🎙️ บรรยาย' : D.cast?.find((c) => c.id === L.c)?.name || '';
    return { L, pick, sent, html: `<div class="rv-row"><span class="rv-t"><b>${n}. ${esc(who)}</b> ${esc((L.text || '').slice(0, 70))}${PN ? `<br><b>${n + 1}. ${esc(D.cast?.find((c) => c.id === PN.c)?.name || '')}</b> ${esc((PN.text || '').slice(0, 70))} <span class="bd-tag">🎭 2 คนในเฟรม</span>` : ''}</span>
      <div class="rv-imgs">${mine.map((j) => { const o = (j.outputs || []).find((x) => x.kind === 'image');
        return o ? `<button type="button" class="rv-im" data-rvpick="${L.id}|${j.id}" aria-pressed="${pick?.id === j.id}" ${j.chained ? 'disabled' : ''} aria-label="เลือกภาพนี้ทำคลิป"><img src="api/comfy/out/${j.id}/${o.f}" alt="" loading="lazy">${j.chained ? '<i>ส่งทำคลิปแล้ว</i>' : ''}</button>`
          : `<span class="rv-wait">${act(j) ? (j.status === 'running' ? 'กำลังทำ…' : 'รอคิว') : j.status === 'error' ? 'ไม่สำเร็จ' : '…'}</span>`; }).join('')}</div>
      <div class="rv-acts"><a href="api/comfy/out/${pick?.id || ''}/${(pick?.outputs || []).find((x) => x.kind === 'image')?.f || ''}" target="_blank" rel="noopener" class="btn ghost sm" ${pick ? '' : 'hidden'}>ดูภาพใหญ่</a>
        <button type="button" class="btn ghost sm" data-rvredo="${B.id}|${L.id}" ${mine.some(act) ? 'disabled' : ''}>🔁 ทำภาพใหม่</button>
        <div class="rv-dir" style="display:flex;gap:6px;width:100%;flex-wrap:wrap"><input type="text" maxlength="300" data-rvdir="${B.id}|${L.id}" value="${esc(ST.dirDraft?.[`${B.id}|${L.id}`] ?? B.shots?.dir?.[L.id]?.th ?? '')}" placeholder="🎬 กำกับภาพนี้ (ไทย) เช่น แนนนอนตายไร้วิญญาณ ตาเหลือก ตัวซีด" style="flex:1;min-width:200px">
          <button type="button" class="btn sm" data-rvdirgo="${B.id}|${L.id}" ${mine.some(act) ? 'disabled' : ''}>🎬 ทำภาพใหม่ตามที่กำกับ</button></div>
        ${sent && !pick ? `<button type="button" class="btn ghost sm" data-rvclip="${L.id}|${sent.id}">${ST_ARM === `rvclip:${L.id}` ? 'กดอีกครั้ง: ทำคลิปใหม่' : '🎙️ ทำคลิปใหม่ด้วยภาพเดิม (หลังแก้เสียง)'}</button>` : ''}</div></div>` };
  });
  const ready = rows.filter((x) => x.pick); const wait = js.some((j) => act(j)); const left = rows.filter((x) => !x.pick && !x.sent).length;
  return `<div class="st-rev"><div class="bd-row"><b>✅ ตรวจภาพช็อตก่อนทำคลิป</b>${wait ? '<span class="bd-tag">กำลังทำภาพ</span>' : ''}</div>
    <span class="bd-hint">ดูว่าหน้าตัวละคร ชุด สินค้า และฉาก ถูกต้องและเนียนไหม · แตะเลือกภาพที่ใช้ · ไม่ผ่านกด 🔁 (แก้พรอมต์ช็อตด้านล่างก่อนได้ ต้องอนุมัติใหม่)</span>
    ${rows.map((x) => x.html).join('')}
    <button type="button" class="btn sm" data-rvgo="${B.id}" ${ready.length ? '' : 'disabled'}>${ST_ARM === `rvgo:${B.id}` ? `กดอีกครั้ง: ทำคลิป ${ready.length} ช็อตจากภาพที่เลือก` : `🎬 อนุมัติภาพ ทำคลิปตามบท (${ready.length}/${rows.length})`}</button>
    ${left && !wait ? `<span class="bd-hint">ยังไม่มีภาพ ${left} บรรทัด · กด 🔁 ทำภาพใหม่ที่บรรทัดนั้น</span>` : ''}</div>`;
}
function stRuns(B) {
  const D = ST.drama?.data; if (!D) return [];
  const shots = Object.values(ST_JOBS).filter((j) => j.ref?.ctx?.subId === B.id).sort((a, b) => b.at - a.at);
  return stVis(D, B).map((L) => { const s = shots.find((j) => j.ref.ctx.lineId === L.id); let cid = (L.clip?.at || 0) > (s?.at || 0) ? L.clip.job : s?.chained || L.clip?.job; if (cid === '-') cid = '';
    return { cover: !!L.clip?.cover, who: stIsNar(L) ? 'บรรยาย' : D.cast?.find((c) => c.id === L.c)?.name || '', text: L.text || '', shot: s, clip: cid ? ST_JOBS[cid] || { id: cid, status: '' } : null, st: (s && !s.chained && s.status !== 'error' ? s.status : '') || (cid && ST_JOBS[cid]?.status) || '' }; }).filter((x) => x.shot || x.clip);
}
// 🌫️ เสียงบรรยากาศของฉากย่อย (ElevenLabs Sound Effects · วนใต้ทั้งฉากย่อยตอนต่อคลิป)
// หัวข้อย่อยในฉากย่อยพับเก็บได้ (เปิดเองทีละส่วน · จำสถานะไว้ตอนวาดใหม่)
const stSecOpen = (B, k) => !!ST.sec?.[`${B.id}|${k}`];
// 🚶 ช็อตเชื่อมฉาก (ต้นฉากย่อย · เงียบ 2–5 วิ): ให้เห็นการเคลื่อนที่ต่อเนื่องจากฉากย่อยก่อนหน้า เช่น ลุกจากโต๊ะเพื่อน เดินไปโต๊ะลูกค้า
function stPrevSub(D, B) { const subs = (D.eps || []).flatMap((E) => (E.scenes || []).flatMap((S) => (S.subs || []).map((x) => ({ E, S, B: x })))); const i = subs.findIndex((x) => x.B === B); return i > 0 && subs[i - 1].E === subs[i].E ? subs[i - 1] : null; }
function stBridgeHtml(D, B) {
  if (!SCV?.admin) return ''; const br = B.bridge; const prev = stPrevSub(D, B);
  const tries = (br?.tries || []).map((id) => ST_JOBS[id]).filter(Boolean);
  const clip = br?.clip ? ST_JOBS[br.clip] : null; const act = (j) => j && ['waiting', 'queued', 'running'].includes(j.status);
  const tag = !br ? '<span class="muted">ไม่มี</span>' : br.on === false ? '<span class="muted">ปิด</span>' : clip?.status === 'done' ? '<span class="bd-tag ok">มีภาพเคลื่อนไหว</span>' : br.shot ? '<span class="bd-tag ok">มีภาพ</span>' : '<span class="bd-tag">ยังไม่มีภาพ</span>';
  const nm = (c) => D.cast?.find((x) => x.id === c)?.name || '?';
  return `<details class="st-shots bd-sec" data-stsec="${B.id}|br"${stSecOpen(B, 'br') ? ' open' : ''}><summary class="bd-row"><b>🚶 ช็อตเชื่อมจากฉากก่อน</b>${tag}</summary>
    <span class="bd-hint">ช็อตเงียบ 2–5 วิ ต้นฉากย่อยนี้ ให้เห็นว่าตัวละครเคลื่อนจาก${prev ? ` "${esc(prev.B.title || 'ฉากย่อยก่อน')}"` : 'ฉากก่อน'} มาถึงตรงนี้อย่างไร (เช่น ลุกจากโต๊ะเพื่อน เดินไปโต๊ะลูกค้า) · มีแค่เสียงบรรยากาศ</span>
    ${!br ? `<div class="bd-acts"><button type="button" class="btn ghost sm" data-stbrai="${B.id}" ${ST.planBusy ? 'disabled' : ''}>✨ ให้ AI เสนอช็อตเชื่อม</button><button type="button" class="btn ghost sm" data-stbradd="${B.id}">+ เขียนเอง</button></div>`
    : `<label class="lp-chk"><input type="checkbox" data-stbron="${B.id}" ${br.on !== false ? 'checked' : ''}> ใช้ช็อตเชื่อมนี้ตอนต่อคลิป</label>
    <label class="f bd-f">ภาพรวม (ไทย)<input type="text" maxlength="300" data-stbr="${B.id}|th" value="${esc(br.th || '')}" placeholder="เช่น รินลุกจากเคาน์เตอร์ เดินถือแก้วไปโต๊ะลุงกฤต"></label>
    <span class="bd-hint">ในภาพ: ${(br.who || []).length ? br.who.map(nm).map(esc).join(' · ') : 'ไม่มีตัวละคร (ภาพฉาก)'} · ยาว <select data-stbr="${B.id}|sec">${[2, 3, 4, 5].map((v) => `<option value="${v}" ${Math.round(br.sec || 3) === v ? 'selected' : ''}>${v} วิ</option>`).join('')}</select></span>
    <details class="bd-sec"><summary class="bd-row"><b>พรอมต์อังกฤษ (ภาพ / การเคลื่อนไหว)</b></summary>
      <textarea rows="4" class="ig-ta bd-ta-s" data-stbr="${B.id}|img" maxlength="900" aria-label="พรอมต์ภาพเฟรมแรก">${esc(br.img || '')}</textarea>
      <textarea rows="3" class="ig-ta bd-ta-s" data-stbr="${B.id}|mo" maxlength="600" aria-label="พรอมต์การเคลื่อนไหว">${esc(br.mo || '')}</textarea></details>
    ${tries.length ? `<div class="rv-imgs">${tries.flatMap((j) => (j.outputs || []).filter((o) => o.kind === 'image').map((o) => `<button type="button" class="rv-im" data-stbrpick="${B.id}|${j.id}|${o.f}" aria-pressed="${br.shot?.job === j.id && br.shot?.f === o.f}" aria-label="ใช้ภาพนี้เป็นช็อตเชื่อม"><img src="api/comfy/out/${j.id}/${o.f}" alt="" loading="lazy"></button>`).concat(act(j) ? [`<span class="rv-wait">${j.status === 'running' ? 'กำลังทำ…' : 'รอคิว'}</span>`] : [])).join('')}</div>` : ''}
    ${clip ? `<span class="bd-hint">ภาพเคลื่อนไหว: ${clip.status === 'done' ? '✅ เสร็จ' : act(clip) ? '🕒 กำลังทำ/รอ pod' : clip.status === 'error' ? `❌ ${esc(clip.error || '')}` : esc(clip.status)}</span>` : ''}
    <div class="bd-acts"><button type="button" class="btn ghost sm" data-stbrshot="${B.id}" ${String(br.img || '').trim() && !tries.some(act) ? '' : 'disabled'}>🎨 ทำภาพช็อตเชื่อม (2 ภาพ)</button>
      ${br.shot ? `<button type="button" class="btn ghost sm" data-stbrgo="${B.id}" ${act(clip) ? 'disabled' : ''}>🎬 ทำภาพเคลื่อนไหว</button>` : ''}
      <button type="button" class="btn ghost sm" data-stbrai="${B.id}" ${ST.planBusy ? 'disabled' : ''}>✨ เสนอใหม่</button><button type="button" class="btn ghost sm" data-stbrdel="${B.id}">ลบ</button></div>
    <span class="bd-hint">ไม่ทำภาพเคลื่อนไหวก็ได้ · ตอนต่อคลิปจะใช้ภาพที่เลือกซูมช้าแทน</span>`}</details>`;
}
function stAmbHtml(D, B) {
  const a = B.amb || {}; const busy = ST.ambBusy === B.id;
  return `<details class="st-shots bd-sec" data-stsec="${B.id}|amb"${stSecOpen(B, 'amb') ? ' open' : ''}><summary class="bd-row"><b>🌫️ เสียงบรรยากาศ</b>${a.f ? '<span class="bd-tag ok">มีเสียงแล้ว</span>' : a.text ? '<span class="bd-tag">ยังไม่สร้างเสียง</span>' : '<span class="muted">ไม่มี</span>'}</summary>
    <textarea rows="2" class="ig-ta bd-ta-s" data-stamb="${B.id}" maxlength="300" placeholder="พิมพ์ไทยได้ เช่น ร้านเหล้ากลางคืน คนคุยกันเบาๆ มีเพลงไทยยุค 90 เบาๆ">${esc(a.text || '')}</textarea>
    ${a.en ? `<span class="bd-hint">ส่ง ElevenLabs เป็น: ${esc(a.en)}</span>` : ''}
    <div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:12px">ความดัง</span><div class="chips">${[['low', 'เบามาก'], ['mid', 'เบา'], ['high', 'กลาง']].map(([v, l]) => `<button type="button" class="chip" data-stamblv="${B.id}|${v}" aria-pressed="${(a.lvl || 'mid') === v}">${l}</button>`).join('')}</div></div>
    <div class="bd-acts"><button type="button" class="btn ghost sm" data-stambgo="${B.id}" ${busy || !String(a.text || '').trim() ? 'disabled' : ''}>${busy ? 'กำลังสร้าง… (10–30 วิ)' : a.f ? '🔁 สร้างเสียงใหม่' : '🔊 สร้างเสียงบรรยากาศ'}</button>${a.f ? `<button type="button" class="btn ghost sm" data-stambplay="${a.f}">▶ ฟัง</button>` : ''}</div>
    <span class="bd-hint">พิมพ์ไทยได้ ระบบแปลเป็นอังกฤษให้ (ชื่อเพลง/ศิลปินจริงใส่ไม่ได้ จะได้แนวเพลงคล้ายๆ) · ElevenLabs วนลื่น 30 วิ (ใช้เครดิต) · เบากว่าเสียงพูด และหรี่เองตอนมีคนพูด · แก้ข้อความแล้วต้องสร้างใหม่</span></details>`;
}
function stShotsHtml(D, B, r, open) {
  const sh = B.shots; const talk = r.talk; if (!talk.length) return '';
  const can = r.c.ev && r.c.char;
  return `<details class="st-shots bd-sec" data-stsec="${B.id}|shot"${stSecOpen(B, 'shot') || (sh && !sh.ok) ? ' open' : ''}><summary class="bd-row"><b>✍️ พรอมต์ช็อต${sh ? ` (${talk.length})` : ''}</b>${sh ? (sh.ok ? '<span class="bd-tag ok">อนุมัติแล้ว</span>' : '<span class="bd-tag">รออนุมัติ</span>') : '<span class="muted">ยังไม่เขียน</span>'}</summary>
    ${sh ? `<span class="bd-hint">บรรทัดละ 1 ภาพ แล้วทำเป็นคลิปพูด · ดูว่าฉาก แสง สี เข้ากันทุกบรรทัด · แก้ข้อความแล้วต้องอนุมัติใหม่</span>` : ''}
    ${sh ? talk.map((L) => { const refs = stShotRefs(D, B, L); const n = (B.lines || []).indexOf(L) + 1; const N = stPair(B, L);
      if (stPairedBy(B, L)) return '';
      const chip = SCV?.admin && stCanPair(B, L) ? `<button type="button" class="chip st-two" data-sttwo="${B.id}|${L.id}" aria-pressed="${!!N}">${N ? '🎭 เข้าเฟรมรวมกับบรรทัดถัดไปแล้ว · แตะเพื่อแยกมุม' : '🎭 เข้าเฟรมรวมกับบรรทัดถัดไป (2 คนในภาพเดียว)'}</button>` : '';
      return `<div class="st-shot${N ? ' st-pair' : ''}"><div class="st-refs">${refs.map((x, i) => `<figure><img src="${x.url}" alt="" loading="lazy"><figcaption>image${i + 1}</figcaption></figure>`).join('')}</div>
        <span style="font-size:13px"><b>${n}. ${esc(stIsNar(L) ? '🎙️ บรรยาย' : D.cast?.find((c) => c.id === L.c)?.name || '')}</b> ${esc(L.text || '')}</span>
        ${N ? `<span style="font-size:13px"><b>${n + 1}. ${esc(D.cast?.find((c) => c.id === N.c)?.name || '')}</b> ${esc(N.text || '')}</span><span class="bd-hint">🎭 2 บรรทัดนี้ = ภาพ 2 คน 1 ภาพ (คนพูดก่อนอยู่ซ้าย) → คลิปพูด 2 คนในเฟรมเดียว</span>` : ''}
        ${chip}
        <textarea rows="5" class="ig-ta" data-stsp="${B.id}|${L.id}" style="font-size:12px">${esc(sh.lines?.[L.id] || '')}</textarea>
        ${stIsNar(L) ? `<label class="f" style="font-size:12px">🔉 เสียงเฉพาะจุด (อังกฤษ · MMAudio ทำให้ตรงภาพ)<input type="text" maxlength="160" data-stsfx="${B.id}|${L.id}" value="${esc(L.sfx || '')}" placeholder="เช่น old wooden door creaks open slowly (เว้นว่าง = ไม่มี)"></label>` : ''}</div>`; }).join('') : ''}
    <div class="bd-acts"><button type="button" class="btn ghost sm" data-stwr="${B.id}" ${can && !ST.planBusy ? '' : `disabled title="${can ? '' : 'ต้องมีเหตุการณ์ที่อนุมัติและภาพตัวละครก่อน'}"`}>${sh ? 'เขียนพรอมต์ใหม่ (AI)' : 'เขียนพรอมต์ช็อต (AI)'}</button>${sh && !sh.ok ? `<button type="button" class="btn ghost sm" data-stsok="${B.id}">อนุมัติพรอมต์</button>` : ''}${sh?.ok && SCV?.admin ? `<button type="button" class="btn ghost sm" data-strev="${B.id}">${ST_ARM === `rev:${B.id}` ? `กดอีกครั้ง: ทำภาพช็อตใหม่ ${talk.length} ภาพ` : '🎨 ทำภาพช็อตใหม่ทั้งฉากย่อย (รอตรวจ)'}</button>` : ''}${sh && new Set(stTalk(B).map((x) => x.c)).size > 1 ? `<button type="button" class="btn ghost sm" data-stang="${B.id}">🎥 จัดมุมกล้องแยกตามตัวละคร</button>` : ''}</div>
    ${stLocWarn(B)}
    ${sh && new Set(stTalk(B).map((x) => x.c)).size > 1 ? '<span class="bd-hint">🎥 คนพูดคนแรก = ฝั่งซ้ายมองขวา · คนที่สอง = มุมกลับ ฝั่งขวามองซ้าย เห็นอีกด้านของห้อง · คนเดิมใช้มุมเดิมทุกบรรทัด · ไม่ใช้ AI · กดแล้วต้องอนุมัติใหม่</span>' : ''}</details>`;
}
function stDramaBind(keep = () => {}) {
  const redraw = () => { keep(); boardDraw(); };
  const sel = $('#stdr'); if (!sel) return;
  sel.onchange = async () => {
    keep(); if (!sel.value) { ST.drama = null; ST.sub = null; try { localStorage.removeItem('mr_board'); } catch {} return boardDraw(); }
    try { const it = await api(`api/plib/items/${sel.value}`); ST.drama = { id: it.id, title: it.title, folderId: it.folder_id, data: it.data || {} }; ST.dEp = 0; ST.sub = null; ST_JOBS = {}; ST_ASM = { subs: {}, eps: {} };
      if (it.folder_id) ST.folderId = String(it.folder_id); try { localStorage.setItem('mr_board', String(it.id)); } catch {} boardDraw(); stPoll(); } catch (e) { toast(e.message); }
  };
  if (!ST.drama) return;
  const D = ST.drama.data; const E = D.eps?.[ST.dEp] || D.eps?.[0];
  const all = (E?.scenes || []).flatMap((S, si) => (S.subs || []).map((B, bi) => ({ S, B, si, bi })));
  const find = (id) => all.find((x) => x.B.id === id);
  const who = (cid) => (cid === '_nar' ? 'บรรยาย' : D.cast?.find((c) => c.id === cid)?.name || '');
  const put = async (body) => api(`api/plib/items/${ST.drama.id}/plans`, { method: 'PUT', body });
  const save = async (plans) => { await put({ plans }); for (const [id, p] of Object.entries(plans)) { const x = find(id); if (x) { if (p) x.B.plan = p; else delete x.B.plan; } } };
  const saveShots = async (id, v) => { await put({ shots: { [id]: v } }); const x = find(id); if (x) { if (v) { const dir = v.dir || x.B.shots?.dir; x.B.shots = { ...v, ...(dir && Object.keys(dir).length ? { dir } : {}), at: Date.now() }; } else delete x.B.shots; } };
  const planBody = (list) => ({ title: ST.drama.title, cast: dmCastAI(D),
    subs: list.map(({ S, B }) => ({ key: B.id, title: B.title, scene: S.title, loc: stLocImg(B)?.m.name || B.loc?.slug || '', props: stSubProps(B).map(stPropName), lines: (B.lines || []).map((L) => ({ who: who(L.c), text: L.text })) })) });
  const gen = async (list) => {
    if (!list.length) return toast('ทุกฉากย่อยใน EP นี้อนุมัติแล้ว · กด 🔁 สรุปใหม่ ทีละฉากย่อยได้');
    ST.planBusy = true; redraw();
    try {
      const x = await api('api/prompts/story-plan', { method: 'POST', body: planBody(list) });
      await save(Object.fromEntries(x.plans.map((p) => [p.key, { text: p.plan, ok: false }])));
      toast(`สรุปแล้ว ${x.plans.length} ฉากย่อย · ตรวจ/แก้ แล้วกดอนุมัติ · วันนี้เหลือ ${x.left} ครั้ง`);
    } catch (e) { toast(e.message); }
    ST.planBusy = false; if (onBoard()) boardDraw();
  };
  app.querySelectorAll('[data-step]').forEach((b) => b.onclick = () => { ST.dEp = Number(b.dataset.step); ST.sub = null; redraw(); });
  $('#stplanall').onclick = () => gen(all.filter((x) => !x.B.plan?.ok));
  $('#stokall').onclick = async () => { const pend = all.filter((x) => x.B.plan && !x.B.plan.ok); try { await save(Object.fromEntries(pend.map((x) => [x.B.id, { text: x.B.plan.text, ok: true }]))); toast(`อนุมัติ ${pend.length} ฉากย่อยแล้ว`); } catch (e) { toast(e.message); } redraw(); };
  app.querySelectorAll('[data-stre]').forEach((b) => b.onclick = () => gen([find(b.dataset.stre)].filter(Boolean)));
  app.querySelectorAll('[data-stok]').forEach((b) => b.onclick = async () => { const x = find(b.dataset.stok); const ta = app.querySelector(`[data-stpl="${b.dataset.stok}"]`); try { await save({ [x.B.id]: { text: ta?.value || x.B.plan.text, ok: true } }); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stpl]').forEach((t) => t.onchange = async () => { const x = find(t.dataset.stpl); const v = t.value.trim();
    try { await save({ [x.B.id]: v ? { text: v, ok: false } : null }); toast(v ? 'บันทึกแล้ว · แก้แล้วต้องกดอนุมัติใหม่' : 'ลบเหตุการณ์แล้ว'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stsh]').forEach((d) => d.ontoggle = () => { ST.open = { ...(ST.open || {}), [d.dataset.stsh]: d.open }; });
  // ✍️ พรอมต์ช็อต: AI เขียนท่าทาง/การจัดภาพต่อบรรทัด → ประกอบเป็นพรอมต์เต็ม (ตัวละคร + ฉาก + สินค้า + แสงสีของฉากย่อย)
  // เขียนพรอมต์ช็อตของฉากย่อย (ใช้ทั้งปุ่มทีละฉาก และ 🪄 ทำทั้ง EP)
  const wrShots = async (x, ok = false) => {
    const { B } = x; const talk = stVis(D, B);
    const r = await api('api/prompts/sub-shots', { method: 'POST', body: { plan: B.plan?.text || '', loc: stLocImg(B)?.m.name || '', style: [B.style || '', B.phone?.on ? 'PHONE CALL: the characters are in different places talking on mobile phones; every shot shows only one person holding a smartphone to the ear.' : ''].filter(Boolean).join(' '),
        lines: talk.map((L) => ({ key: L.id, who: who(L.c), text: L.text, tone: L.tone || '', prop: L.prop?.slug ? `${prUseLabel(L.prop.use)} ${stPropName(L.prop.slug)}` : '', nar: stIsNar(L), see: (L.see || []).map(who) })) } });
      const act = Object.fromEntries(r.shots.map((s) => [s.key, s.action]));
      const lines = Object.fromEntries(talk.map((L) => [L.id, stShotPrompt(D, B, L, act[L.id])]));
      // 🎭 คู่เข้าเฟรมรวม: เก็บพรอมต์เดี่ยวไว้ แล้วใช้พรอมต์ภาพ 2 คน (ท่าทางจาก AI ของทั้งสองบรรทัด)
      for (const L of talk) { const N = stPair(B, L); if (!N) continue; lines[`${L.id}#solo`] = lines[L.id]; B.shots = { ...(B.shots || {}), lines }; lines[L.id] = stTwoPrompt(D, B, L, N); }
      const dir = { ...(B.shots?.dir || {}) };
      for (const [k, d] of Object.entries(dir)) if (lines[k] && d?.en) { dir[k] = { ...d, act: stDirAct(lines[k]) || d.act }; lines[k] = stDirApply(lines[k], d.en); } // คำกำกับของพี่ไม่หายเมื่อเขียนพรอมต์ใหม่ (แทนท่าทางใหม่ด้วย)
      await saveShots(B.id, { ok, lines, dir });
      return { n: talk.length, left: r.left };
  };
  app.querySelectorAll('[data-stwr]').forEach((b) => b.onclick = async () => {
    const x = find(b.dataset.stwr); if (!x) return;
    ST.planBusy = true; ST.open = { ...(ST.open || {}), [x.B.id]: true }; redraw();
    try { const w = await wrShots(x); toast(`เขียนพรอมต์ ${w.n} บรรทัดแล้ว · ตรวจแล้วกดอนุมัติ · วันนี้เหลือ ${w.left} ครั้ง`); } catch (e) { toast(e.message); }
    ST.planBusy = false; if (onBoard()) boardDraw();
  });
  app.querySelectorAll('[data-stsp]').forEach((t) => t.onchange = async () => { const [bid, lid] = t.dataset.stsp.split('|'); const x = find(bid); if (!x?.B.shots) return;
    const lines = { ...x.B.shots.lines, [lid]: t.value }; try { await saveShots(bid, { ok: false, lines }); toast('บันทึกพรอมต์แล้ว · ต้องกดอนุมัติใหม่'); } catch (e) { toast(e.message); } redraw(); });
  // 🔄 เริ่มฉากย่อยใหม่: ล้างคลิป/ภาพที่ลองทุกบรรทัด · พรอมต์กลับเป็นรออนุมัติ (แก้/รวมเฟรม/จัดมุม แล้วอนุมัติ → ทำภาพใหม่)
  // ✅ ผ่านแล้ว / 🔓 ปลดล็อก (ปลดต้องแตะ 2 ครั้ง)
  app.querySelectorAll('[data-stpass]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.stpass; const x = find(id); if (!x) return; const on = !x.B.pass;
    if (!on) { const k = `unpass:${id}`; if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; } ST_ARM = ''; }
    try { await put({ pass: { [id]: on } }); if (on) x.B.pass = { at: Date.now() }; else delete x.B.pass; toast(on ? 'ผ่านแล้ว · ล็อกฉากนี้ (ไม่ถูกสร้างทับ)' : 'ปลดล็อกแล้ว · แก้/ทำใหม่ได้'); } catch (e) { toast(e.message); } redraw(); });
  const aok = $('#stasmok'); if (aok) aok.onclick = async () => {
    aok.disabled = true; const E = (ST.drama.data.eps || [])[ST.dEp];
    try { await api('api/assemble/ep', { method: 'POST', body: { itemId: ST.drama.id, epId: E.id, onlyOk: true } }); ST_ASM.eps[`${E.id}-ok`] = { ...(ST_ASM.eps[`${E.id}-ok`] || {}), pending: 'queued' }; toast('เริ่มต่อเฉพาะฉากที่ผ่าน · เรียงตามลำดับเดิม'); } catch (e) { toast(e.message); }
    redraw(); stPoll(true); };
  app.querySelectorAll('[data-streset]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.streset; const k = `reset:${id}`; if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; try { await put({ reset: { [id]: true } }); const x = find(id); if (x) { for (const L of x.B.lines || []) { delete L.clip; delete L.shotTry; } if (x.B.shots) x.B.shots = { ...x.B.shots, ok: false, at: Date.now() }; if (x.B.bridge) { delete x.B.bridge.shot; delete x.B.bridge.clip; delete x.B.bridge.tries; } ST.sec = { ...(ST.sec || {}), [`${id}|shot`]: true }; }
      toast('ล้างแล้ว · ตรวจพรอมต์ (รวมเฟรม 🎭 / จัดมุม 🎥 ได้) แล้วกดอนุมัติ → 🎨 ทำภาพช็อต'); } catch (e) { toast(e.message); } redraw(); });
  // 🚶 ช็อตเชื่อมฉาก
  const saveBr = async (bid, v) => { await put({ bridge: { [bid]: v } }); const x = find(bid); if (!x) return; if (!v) { delete x.B.bridge; return; }
    const k = x.B.bridge || {}; const nb = { ...k, ...v }; if (v.img !== undefined && v.img !== k.img) { delete nb.shot; delete nb.clip; } if (v.mo !== undefined && v.mo !== k.mo) delete nb.clip; x.B.bridge = nb; };
  const brAi = async (bid) => {
    const x = find(bid); if (!x) return; const { B } = x; const prev = stPrevSub(D, B); const side = (Bx) => Bx && ({ title: Bx.title || '', plan: Bx.plan?.text || '', loc: stLocImg(Bx)?.m.name || Bx.loc?.slug || '', lines: (Bx.lines || []).filter((L) => String(L.text || '').trim()) });
    const p = side(prev?.B), c = side(B);
    ST.planBusy = true; ST.sec = { ...(ST.sec || {}), [`${bid}|br`]: true }; redraw();
    try {
      const r = await api('api/prompts/bridge', { method: 'POST', body: { cast: (D.cast || []).map((cc) => ({ id: cc.id, name: cc.name, detail: dmDetailOf(cc) })),
        prev: p && { ...p, lines: p.lines.slice(-4).map((L) => ({ who: who(L.c), text: L.text })) }, cur: { ...c, lines: c.lines.slice(0, 4).map((L) => ({ who: who(L.c), text: L.text })) } } });
      if (!r.need && !B.bridge) toast('AI ว่าฉากย่อยนี้ต่อเนื่องจากฉากก่อนอยู่แล้ว ไม่ต้องมีช็อตเชื่อม · กด + เขียนเอง ได้');
      else { await saveBr(bid, { on: r.need !== false, th: r.th, img: r.img, mo: r.mo, who: r.who, sec: r.sec }); toast(`เสนอช็อตเชื่อมแล้ว · ตรวจ แล้วกด 🎨 ทำภาพ · วันนี้เหลือ ${r.left} ครั้ง`); }
    } catch (e) { toast(e.message); }
    ST.planBusy = false; if (onBoard()) boardDraw();
  };
  app.querySelectorAll('[data-stbrai]').forEach((b) => b.onclick = () => brAi(b.dataset.stbrai));
  app.querySelectorAll('[data-stbradd]').forEach((b) => b.onclick = async () => { const bid = b.dataset.stbradd; try { await saveBr(bid, { on: true, th: '', img: '', mo: '', who: [], sec: 3 }); ST.sec = { ...(ST.sec || {}), [`${bid}|br`]: true }; } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stbron]').forEach((t) => t.onchange = async () => { try { await saveBr(t.dataset.stbron, { on: t.checked }); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stbr]').forEach((t) => t.onchange = async () => { const [bid, k] = t.dataset.stbr.split('|'); try { await saveBr(bid, { [k]: k === 'sec' ? Number(t.value) : t.value }); if (k === 'img') toast('แก้พรอมต์ภาพแล้ว · กด 🎨 ทำภาพใหม่'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stbrdel]').forEach((b) => b.onclick = async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้งเพื่อลบ'; return; } try { await saveBr(b.dataset.stbrdel, null); } catch (e) { toast(e.message); } redraw(); });
  const brPost = async (body) => api('api/comfy/bridge', { method: 'POST', body: { itemId: ST.drama.id, ...body } });
  app.querySelectorAll('[data-stbrshot]').forEach((b) => b.onclick = async () => { const bid = b.dataset.stbrshot; b.disabled = true;
    try { const r = await brPost({ subId: bid, step: 'shot', count: 2 }); ST_JOBS[r.job.id] = r.job; const x = find(bid); if (x?.B.bridge) x.B.bridge.tries = [...(x.B.bridge.tries || []), r.job.id].slice(-4); toast(r.job.status === 'waiting' ? 'เข้าคิวแล้ว · pod ปิดอยู่ จะทำเองเมื่อเปิด' : 'กำลังทำภาพช็อตเชื่อม 2 ภาพ'); } catch (e) { toast(e.message); } redraw(); stPoll(); });
  app.querySelectorAll('[data-stbrpick]').forEach((b) => b.onclick = async () => { const [bid, job, f] = b.dataset.stbrpick.split('|');
    try { await brPost({ subId: bid, step: 'pick', job, f }); const x = find(bid); if (x?.B.bridge) { x.B.bridge.shot = { job, f }; delete x.B.bridge.clip; } toast('เลือกภาพช็อตเชื่อมแล้ว · ตอนต่อคลิปจะใช้ภาพนี้ (หรือกด 🎬 ทำภาพเคลื่อนไหว)'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stbrgo]').forEach((b) => b.onclick = async () => { const bid = b.dataset.stbrgo; b.disabled = true;
    try { const r = await brPost({ subId: bid, step: 'motion' }); ST_JOBS[r.job.id] = r.job; const x = find(bid); if (x?.B.bridge) x.B.bridge.clip = r.job.id; toast('ส่งทำภาพเคลื่อนไหวแล้ว · เสร็จแล้วต่อคลิปฉากย่อยใหม่ให้เอง'); } catch (e) { toast(e.message); } redraw(); stPoll(); });
  // 🎭 เข้าเฟรมรวม/แยกมุม: เปิด = เก็บพรอมต์เดี่ยวไว้ที่ <id>#solo แล้วใช้พรอมต์ภาพ 2 คน · ปิด = คืนพรอมต์เดี่ยว · ต้องอนุมัติพรอมต์ใหม่
  app.querySelectorAll('[data-sttwo]').forEach((b) => b.onclick = async () => {
    const [bid, lid] = b.dataset.sttwo.split('|'); const x = find(bid); if (!x?.B.shots) return; const { B } = x; const L = (B.lines || []).find((l) => l.id === lid); if (!L) return;
    const on = !L.two; const N = (B.lines || [])[(B.lines || []).indexOf(L) + 1]; const lines = { ...(B.shots.lines || {}) };
    if (on) { if (!lines[`${lid}#solo`]) lines[`${lid}#solo`] = lines[lid] || ''; L.two = true; lines[lid] = stTwoPrompt(D, B, L, N); }
    else { lines[lid] = lines[`${lid}#solo`] || lines[lid]; delete lines[`${lid}#solo`]; delete L.two; }
    b.disabled = true;
    try { await put({ two: { [lid]: on } }); await saveShots(bid, { ok: false, lines }); ST.sec = { ...(ST.sec || {}), [`${bid}|shot`]: true };
      toast(on ? '🎭 รวมเฟรมแล้ว · ตรวจพรอมต์ภาพ 2 คน แล้วกดอนุมัติ' : 'แยกมุมแล้ว · กดอนุมัติพรอมต์อีกครั้ง'); }
    catch (e) { if (on) delete L.two; else L.two = true; toast(e.message); }
    redraw(); });
  app.querySelectorAll('[data-stang]').forEach((b) => b.onclick = async () => { const x = find(b.dataset.stang); if (!x?.B.shots) return;
    const lines = Object.fromEntries(Object.entries(x.B.shots.lines || {}).map(([lid, t]) => { const L = (x.B.lines || []).find((l) => l.id === lid); return [lid, L && !stIsNar(L) ? stApplyAngle(x.B, L, t) : t]; }));
    try { await saveShots(x.B.id, { ok: false, lines }); ST.sec = { ...(ST.sec || {}), [`${x.B.id}|shot`]: true }; toast('จัดมุมกล้องแล้ว · ตรวจพรอมต์แล้วกดอนุมัติ'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stsok]').forEach((b) => b.onclick = async () => { const x = find(b.dataset.stsok); if (!x?.B.shots) return;
    const lines = { ...x.B.shots.lines }; for (const t of app.querySelectorAll(`[data-stsp^="${x.B.id}|"]`)) lines[t.dataset.stsp.split('|')[1]] = t.value;
    try { await saveShots(x.B.id, { ok: true, lines }); toast('อนุมัติพรอมต์แล้ว'); } catch (e) { toast(e.message); } redraw(); });
  // 🔉 เสียงเฉพาะจุด / 🌫️ เสียงบรรยากาศ
  const findL = (bid, lid) => (find(bid)?.B.lines || []).find((L) => L.id === lid);
  app.querySelectorAll('[data-stsfx]').forEach((t) => t.onchange = async () => { const [bid, lid] = t.dataset.stsfx.split('|'); const v = t.value.trim();
    try { await put({ sfx: { [lid]: v } }); const L = findL(bid, lid); if (L) { if (v) L.sfx = v; else delete L.sfx; } toast(v ? 'บันทึกเสียงเฉพาะจุดแล้ว (ใช้ตอนผลิตรอบถัดไป)' : 'ลบเสียงเฉพาะจุดแล้ว'); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-stamb]').forEach((t) => t.onchange = async () => { const bid = t.dataset.stamb; const x = find(bid); if (!x) return; const v = t.value.trim();
    try { await put({ amb: { [bid]: v ? { text: v } : null } }); if (v) { const same = v === (x.B.amb?.text || ''); x.B.amb = { ...(same ? x.B.amb : {}), text: v, lvl: x.B.amb?.lvl || 'mid' }; if (!same) delete x.B.amb.f; } else delete x.B.amb; toast('บันทึกแล้ว'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stamblv]').forEach((b) => b.onclick = async () => { const [bid, lv] = b.dataset.stamblv.split('|'); const x = find(bid); if (!x) return;
    try { await put({ amb: { [bid]: { lvl: lv } } }); x.B.amb = { ...(x.B.amb || { text: '' }), lvl: lv }; toast('ตั้งความดังแล้ว · กดต่อคลิปใหม่เพื่อใช้'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-stambgo]').forEach((b) => b.onclick = async () => { const x = find(b.dataset.stambgo); if (!x) return; const ta = app.querySelector(`[data-stamb="${x.B.id}"]`);
    ST.ambBusy = x.B.id; redraw();
    try { const r = await api('api/script-voice/amb', { method: 'POST', body: { itemId: ST.drama.id, subId: x.B.id, text: ta?.value || x.B.amb?.text || '', lvl: x.B.amb?.lvl || 'mid' } }); x.B.amb = r.amb; toast('สร้างเสียงบรรยากาศแล้ว · กดต่อคลิปฉากย่อยใหม่เพื่อใส่เสียง'); } catch (e) { toast(e.message); }
    ST.ambBusy = ''; if (onBoard()) boardDraw(); });
  app.querySelectorAll('[data-stambplay]').forEach((b) => b.onclick = () => { try { ST.ambPlayer?.pause(); } catch {} ST.ambPlayer = new Audio(`api/script-voice/audio/${ST.drama.id}/${b.dataset.stambplay}`); ST.ambPlayer.play().catch(() => toast('เล่นเสียงไม่ได้')); });
  // 🎞️ ต่อคลิปฉากย่อย / ทั้ง EP (เซิร์ฟเวอร์ Mc Rich · ไม่ใช้ pod)
  app.querySelectorAll('[data-stasm]').forEach((b) => b.onclick = async () => { b.disabled = true;
    try { await api('api/assemble/sub', { method: 'POST', body: { itemId: ST.drama.id, subId: b.dataset.stasm } }); ST_ASM.subs[b.dataset.stasm] = { ...(ST_ASM.subs[b.dataset.stasm] || {}), pending: 'queued' }; toast('เริ่มต่อคลิปฉากย่อย · ไม่กี่วินาที–1 นาที'); } catch (e) { toast(e.message); }
    redraw(); stPoll(true); });
  const ae = $('#stasmep'); if (ae) ae.onclick = async () => {
    const notReady = all.filter((x) => !stCheck(D, x.B).ready).length; const k = `ep:${E.id}`;
    if (notReady && ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; ae.disabled = true;
    try { await api('api/assemble/ep', { method: 'POST', body: { itemId: ST.drama.id, epId: E.id } }); ST_ASM.eps[E.id] = { ...(ST_ASM.eps[E.id] || {}), pending: 'queued' }; toast('เริ่มต่อทั้ง EP · ฉากย่อยที่ยังไม่ได้ต่อจะต่อให้ก่อน'); } catch (e) { toast(e.message); }
    redraw(); stPoll(true); };
  stTeaserBind(E, redraw); stCardBind(D, E, redraw);
  const sh = $('#stshop'); if (sh) { sh.oninput = () => { ST.shop = { ...(ST.shop || {}), [E.id]: sh.value }; };
    $('#stshopcp').onclick = () => copyTxt(sh.value); $('#stshopre').onclick = () => { if (ST.shop) delete ST.shop[E.id]; boardDraw(); }; }
  // 🚀 ส่งผลิตทั้ง EP: ทุกฉากย่อยที่พร้อม (กด 2 ครั้ง)
  const re = $('#strunep'); if (re) re.onclick = async () => {
    const k = `run:${E.id}`; if (ST_ARM !== k) { ST_ARM = k; boardDraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; boardDraw(); } }, 6000); return; }
    ST_ARM = ''; re.disabled = true; re.textContent = 'กำลังส่ง…';
    let ok = 0, n = 0; const errs = []; let waiting = false;
    for (const { B, si, bi } of stEpRunnable(D, all)) {
      try { const r = await api('api/comfy/run-sub', { method: 'POST', body: { itemId: ST.drama.id, subId: B.id } }); for (const j of r.jobs) { ST_JOBS[j.id] = j; if (j.status === 'waiting') waiting = true; } ok++; n += r.jobs.length; }
      catch (e) { errs.push(`${si + 1}.${bi + 1}: ${e.message}`); }
    }
    toast(`ส่งแล้ว ${ok} ฉากย่อย · ${n} งาน${waiting ? ' · pod ปิดอยู่ จะส่งเองเมื่อเปิด' : ''}${errs.length ? ` · ไม่สำเร็จ ${errs.length}: ${errs[0]}` : ''}`);
    boardDraw(); stPoll();
  };
  // 🚀 ส่งเข้าคิว pod (กด 2 ครั้งเพื่อยืนยัน)
  app.querySelectorAll('[data-strun]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.strun; if (ST_ARM !== id) { ST_ARM = id; redraw(); setTimeout(() => { if (ST_ARM === id) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; b.disabled = true;
    try { const r = await api('api/comfy/run-sub', { method: 'POST', body: { itemId: ST.drama.id, subId: id } }); for (const j of r.jobs) ST_JOBS[j.id] = j;
      toast(r.jobs.some((j) => j.status === 'waiting') ? `เข้าคิวแล้ว ${r.jobs.length} งาน · pod ปิดอยู่ จะส่งเองเมื่อเปิด` : `ส่งเข้าคิว pod แล้ว ${r.jobs.length} งาน · ภาพเสร็จจะทำคลิปพูดต่อเอง`); }
    catch (e) { toast(e.message); }
    redraw(); stPoll();
  });
  app.querySelectorAll('[data-stsec]').forEach((d) => d.ontoggle = () => { ST.sec = { ...(ST.sec || {}), [d.dataset.stsec]: d.open }; });
  const runRev = async (subId, lineIds) => {
    const r = await api('api/comfy/run-sub', { method: 'POST', body: { itemId: ST.drama.id, subId, review: true, ...(lineIds ? { lineIds } : {}) } });
    for (const j of r.jobs) ST_JOBS[j.id] = j;
    const x = find(subId); if (x) for (const j of r.jobs) { const L = (x.B.lines || []).find((l) => l.id === j.ref?.ctx?.lineId); if (L) L.shotTry = [...(L.shotTry || []), j.id].slice(-4); }
    toast(r.jobs.some((j) => j.status === 'waiting') ? `เข้าคิว ${r.jobs.length} ภาพ · pod ปิดอยู่ จะทำเองเมื่อเปิด` : `กำลังทำภาพช็อต ${r.jobs.length} ภาพ · เสร็จแล้วตรวจได้ที่การ์ดนี้`);
  };
  app.querySelectorAll('[data-strev]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.strev; const k = `rev:${id}`; if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; b.disabled = true; try { await runRev(id); } catch (e) { toast(e.message); } redraw(); stPoll();
  });
  app.querySelectorAll('[data-rvdir]').forEach((t) => t.oninput = () => { ST.dirDraft = { ...(ST.dirDraft || {}), [t.dataset.rvdir]: t.value }; });
  // 🎬 กำกับ: ไทย → อังกฤษ (แปลอย่างเดียว) → ใส่บรรทัดแรกของพรอมต์ช็อต → ทำภาพใหม่ · ช่องว่าง = ลบคำกำกับ
  app.querySelectorAll('[data-rvdirgo]').forEach((b) => b.onclick = async () => { const [sid, lid] = b.dataset.rvdirgo.split('|'); const x = find(sid); if (!x?.B.shots) return toast('ยังไม่มีพรอมต์ช็อต');
    const th = (app.querySelector(`[data-rvdir="${sid}|${lid}"]`)?.value || '').trim(); const L = (x.B.lines || []).find((l) => l.id === lid); b.disabled = true; b.textContent = th ? 'กำลังแปล…' : 'กำลังลบคำกำกับ…';
    try {
      const N = L && stPair(x.B, L); const nm = (l) => D.cast?.find((c) => c.id === l?.c)?.name || '';
      const en = th ? (await api('api/prompts/direct-en', { method: 'POST', body: { text: th, who: L && !stIsNar(L) ? (N ? [{ name: nm(L), as: 'the person on the left' }, { name: nm(N), as: 'the person on the right' }] : [{ name: nm(L), as: 'the person' }]) : [] } })).text : '';
      const dir = { ...(x.B.shots.dir || {}) }; const prev = dir[lid]; const cur = x.B.shots.lines?.[lid];
      const act = prev?.act ?? stDirAct(cur); // ท่าทางเดิมที่ AI เขียน (เก็บไว้คืนเมื่อลบคำกำกับ)
      if (th) dir[lid] = { th, en, act }; else delete dir[lid];
      const lines = { ...x.B.shots.lines, [lid]: th ? stDirApply(cur, en) : stDirRestore(cur, prev?.act) };
      if (lines[`${lid}#solo`]) lines[`${lid}#solo`] = th ? stDirApply(lines[`${lid}#solo`], en) : stDirRestore(lines[`${lid}#solo`], prev?.act);
      await saveShots(sid, { ok: x.B.shots.ok, lines, dir }); if (ST.dirDraft) delete ST.dirDraft[`${sid}|${lid}`];
      if (x.B.shots.ok) { await runRev(sid, [lid]); } else toast('ใส่คำกำกับในพรอมต์ช็อตแล้ว · อนุมัติพรอมต์ก่อนแล้วกดทำภาพ');
    } catch (e) { toast(e.message); }
    redraw(); stPoll(); });
  app.querySelectorAll('[data-rvold]').forEach((b) => b.onclick = () => { ST.showOld = { ...(ST.showOld || {}), [b.dataset.rvold]: !ST.showOld?.[b.dataset.rvold] }; redraw(); });
  app.querySelectorAll('[data-rvredo]').forEach((b) => b.onclick = async () => { const [sid, lid] = b.dataset.rvredo.split('|'); b.disabled = true;
    try { await runRev(sid, [lid]); } catch (e) { toast(e.message); } redraw(); stPoll(); });
  // ทำคลิปพูดบรรทัดเดียวใหม่จากภาพที่ใช้ไปแล้ว (เช่น แก้เสียงพากย์แล้ว) · ไม่ต้องทำภาพใหม่
  app.querySelectorAll('[data-rvclip]').forEach((b) => b.onclick = async () => {
    const [lid, jid] = b.dataset.rvclip.split('|'); const k = `rvclip:${lid}`;
    if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; b.disabled = true;
    try { const r = await api('api/comfy/run-sub-clips', { method: 'POST', body: { itemId: ST.drama.id, picks: [{ lineId: lid, job: jid }] } });
      for (const j of r.jobs) ST_JOBS[j.id] = j; if (ST_JOBS[jid]) ST_JOBS[jid].chained = r.jobs[0]?.id || ST_JOBS[jid].chained;
      toast(r.jobs.length ? 'ส่งทำคลิปใหม่แล้ว · เสร็จแล้วระบบต่อคลิปฉากย่อยให้ใหม่' : `ไม่สำเร็จ: ${r.errors[0] || ''}`);
    } catch (e) { toast(e.message); } redraw(); stPoll(); });
  app.querySelectorAll('[data-rvpick]').forEach((b) => b.onclick = () => { const [lid, jid] = b.dataset.rvpick.split('|'); ST_PICK[lid] = jid; redraw(); });
  app.querySelectorAll('[data-rvgo]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.rvgo; const k = `rvgo:${id}`; if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; const x = find(id); if (!x) return; b.disabled = true;
    const js = stRevJobs(x.B); const picks = stCheck(D, x.B).talk.map((L) => { const j = js.find((v) => v.id === ST_PICK[L.id] && v.status === 'done' && !v.chained); return j && { lineId: L.id, job: j.id }; }).filter(Boolean);
    try { const r = await api('api/comfy/run-sub-clips', { method: 'POST', body: { itemId: ST.drama.id, picks } });
      for (const j of r.jobs) ST_JOBS[j.id] = j; for (const p of picks) if (ST_JOBS[p.job]) ST_JOBS[p.job].chained = r.jobs.find((t) => t.ref?.lineId === p.lineId)?.id || '-';
      toast(`ส่งทำคลิป ${r.jobs.length || picks.length - r.errors.length} บรรทัดแล้ว${r.errors.length ? ` · ไม่สำเร็จ ${r.errors.length}: ${r.errors[0]}` : ''}`);
      const fresh = await api(`api/plib/items/${ST.drama.id}`); ST.drama.data = fresh.data || ST.drama.data;
    } catch (e) { toast(e.message); }
    boardDraw(); stPoll();
  });
  // 👗 ชุดต่อฉาก: บันทึก → เขียนบรรทัดชุดในพรอมต์ช็อตเดิมของทุกฉากย่อยในฉากนั้นใหม่ (คงสถานะอนุมัติ)
  const sceneById = (sid) => (E?.scenes || []).find((S) => S.id === sid);
  const reDress = async (S) => {
    for (const B of S.subs || []) {
      if (B.pass || !B.shots?.lines) continue; const old = B.shots.lines; const lines = {};
      for (const [k, t] of Object.entries(old)) { const lid = k.split('#')[0]; const L = (B.lines || []).find((x) => x.id === lid); lines[k] = L ? stDress(D, B, L, t, k.includes('#solo') ? null : stPair(B, L)) : t; }
      if (JSON.stringify(lines) !== JSON.stringify(old)) await saveShots(B.id, { ok: !!B.shots.ok, lines });
    }
  };
  const saveWear = async (map) => { // { sceneId: { castId: {...}|null } }
    await put({ outfits: map });
    for (const [sid, m] of Object.entries(map)) { const S = sceneById(sid); if (!S) continue; const o = { ...(S.outfits || {}) };
      for (const [cid, f] of Object.entries(m || {})) { if (f?.en) o[cid] = { ...f, at: Date.now() }; else delete o[cid]; }
      if (Object.keys(o).length) S.outfits = o; else delete S.outfits; await reDress(S); }
  };
  const wearAI = async (scenes) => {
    const ids = [...new Set(scenes.flatMap((S) => stSceneCast(D, S)))];
    const r = await api('api/prompts/outfits', { method: 'POST', body: { title: ST.drama.title,
      scenes: scenes.map((S) => ({ key: S.id, title: S.title || '', loc: (S.subs || []).map((B) => stLocImg(B)?.m.name).find(Boolean) || '', who: stSceneCast(D, S).map((c) => D.cast.find((x) => x.id === c)?.name || c),
        lines: (S.subs || []).flatMap((B) => (B.lines || []).filter((L) => String(L.text || '').trim()).map((L) => ({ who: who(L.c), text: L.text }))).slice(0, 14) })),
      cast: ids.map((cid) => { const c = D.cast.find((x) => x.id === cid); const pf = dmProfile(dmCast(D, cid)) || {}; return { key: cid, name: c?.name || cid, detail: dmDetailOf(c || {}), base: pf.outfitEn || '', wardrobe: pf.wardrobe || [] }; }) } });
    // คงชุดที่พี่แก้เอง · AI เติมเฉพาะตัวที่ยังไม่ตั้ง/ที่ AI เคยเลือก
    const map = {}; for (const x of r.scenes) { const S = sceneById(x.key); if (!S) continue; map[x.key] = {};
      for (const f of x.outfits) { if (S.outfits?.[f.cast]?.by === 'me') continue; map[x.key][f.cast] = { en: f.en, th: f.th, wid: f.wid, by: 'ai' }; } }
    await saveWear(map); return r;
  };
  app.querySelectorAll('[data-wrpick]').forEach((b) => b.onclick = async () => { const [sid, cid, wid] = b.dataset.wrpick.split('|'); const pf = dmProfile(dmCast(D, cid)) || {};
    const w = wid === '_base' ? { id: '', th: 'ชุดประจำตัว', en: pf.outfitEn } : (pf.wardrobe || []).find((x) => x.id === wid); if (!w?.en) return;
    try { await saveWear({ [sid]: { [cid]: { en: w.en, th: w.th || '', wid: w.id || '', by: 'me' } } }); toast('เปลี่ยนชุดแล้ว · พรอมต์ภาพช็อตของฉากนี้อัปเดตตาม'); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-wren]').forEach((t) => t.onchange = async () => { const [sid, cid] = t.dataset.wren.split('|'); const en = t.value.trim(); const S = sceneById(sid); const o = S?.outfits?.[cid];
    if ((o?.en || '') === en) return;
    try { await saveWear({ [sid]: { [cid]: en ? { en, th: o?.th || '', wid: '', by: 'me' } : null } }); toast(en ? 'บันทึกชุดแล้ว (ส่งตรงตามที่พิมพ์)' : 'ล้างชุดแล้ว'); } catch (e) { toast(e.message); } redraw(); });
  // ไทย → EN: แปลครั้งเดียวตอนกดปุ่ม แล้วบันทึกเป็น 'พี่แก้เอง' · หลังจากนี้ EN ที่พี่แก้ส่งตรง ไม่มี AI แตะอีก
  app.querySelectorAll('[data-wrtr]').forEach((b) => b.onclick = async () => { const [sid, cid] = b.dataset.wrtr.split('|'); const th = app.querySelector(`[data-wrth="${sid}|${cid}"]`)?.value.trim();
    if (!th) return toast('พิมพ์ชุดภาษาไทยก่อน'); b.disabled = true; b.textContent = 'กำลังแปล…';
    try { const en = (await api('api/prompts/outfit-en', { method: 'POST', body: { text: th } })).text; await saveWear({ [sid]: { [cid]: { en, th, wid: '', by: 'me' } } }); toast('แปลแล้ว · แก้พรอมต์ EN ต่อเองได้ (ส่งตรง)'); } catch (e) { toast(e.message); }
    redraw(); });
  app.querySelectorAll('[data-wrth]').forEach((t) => t.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); app.querySelector(`[data-wrtr="${t.dataset.wrth}"]`)?.click(); } });
  app.querySelectorAll('[data-wrclr]').forEach((b) => b.onclick = async () => { const [sid, cid] = b.dataset.wrclr.split('|');
    try { await saveWear({ [sid]: { [cid]: null } }); } catch (e) { toast(e.message); } redraw(); });
  app.querySelectorAll('[data-wrkeep]').forEach((b) => b.onclick = async () => { const [sid, cid] = b.dataset.wrkeep.split('|'); const o = sceneById(sid)?.outfits?.[cid]; const slug = dmCast(D, cid); if (!o?.en) return;
    b.disabled = true; try { const r = await api(`api/drama/chars/${encodeURIComponent(slug)}/wardrobe`, { method: 'POST', body: { en: o.en, th: o.th || '' } }); DM.chars[slug] = r.char; toast('เก็บเข้าตู้เสื้อผ้าแล้ว · ใช้ซ้ำได้ทุกฉาก/ทุกเรื่อง'); } catch (e) { toast(e.message); } redraw(); });
  // 👗 ต่อฉาก: AI ตั้งชุดเริ่มต้นตามฉาก (สถานที่+บทพูด+ตู้เสื้อผ้า) · ไม่ทับชุดที่พี่แก้เอง
  const wearOne = async (S, auto) => { if (!S || ST.planBusy) return; ST.planBusy = true; ST.auto = `AI เลือกชุดฉาก ${S.title || ''}…`; redraw();
    try { const r = await wearAI([S]); ST.auto = ''; toast(`${auto ? 'ตั้งชุดเริ่มต้นให้แล้ว' : 'เลือกชุดแล้ว'} · แก้/พิมพ์เองได้ · วันนี้เหลือ ${r.left} ครั้ง`); } catch (e) { ST.auto = ''; toast(e.message); }
    ST.planBusy = false; redraw(); };
  app.querySelectorAll('[data-wrai]').forEach((b) => b.onclick = () => wearOne(sceneById(b.dataset.wrai), false));
  // เปิดฉากที่ยังไม่มีชุด → ตั้งชุดเริ่มต้นอัตโนมัติครั้งเดียวต่อฉาก (ต่อการเปิดหน้า)
  { ST.wearTried ||= {}; const S0 = [...app.querySelectorAll('[data-wrai]')].map((b) => sceneById(b.dataset.wrai)).find((S) => S && !ST.wearTried[S.id] && stWearMiss(D, S).length && !(S.subs || []).every((B) => B.pass));
    if (S0 && !ST.planBusy) { ST.wearTried[S0.id] = 1; setTimeout(() => wearOne(S0, true), 300); } }
  const wa = $('#stwearai'); if (wa) wa.onclick = async () => {
    const need = (E?.scenes || []).filter((S) => stWearMiss(D, S).length && !(S.subs || []).every((B) => B.pass)); if (!need.length) return toast('ทุกฉากตั้งชุดครบแล้ว · แก้ชุดได้ในแต่ละฉาก');
    ST.planBusy = true; ST.auto = `AI เลือกชุด ${need.length} ฉาก…`; redraw();
    try { const r = await wearAI(need); ST.auto = `เลือกชุดแล้ว ${r.scenes.length} ฉาก · ดู/แก้ได้ในกล่อง 👗 ของแต่ละฉาก · วันนี้เหลือ ${r.left} ครั้ง`; } catch (e) { ST.auto = e.message; }
    ST.planBusy = false; if (onBoard()) boardDraw();
  };
  // 🪄 ทำทั้ง EP แบบง่าย ① เตรียม (AI สรุปเหตุการณ์ + เขียนพรอมต์ช็อต อนุมัติให้เลย) แล้วส่งภาพช็อตทุกฉากย่อยที่พร้อมเข้าคิว
  const au = $('#stauto'); if (au) au.onclick = async () => {
    const k = `auto:${E.id}`; if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; ST.planBusy = true;
    const step = (m) => { ST.auto = m; if (onBoard()) boardDraw(); };
    const live = all.filter((x) => !x.B.pass); const errs = [];
    try {
      const noPlan = live.filter((x) => !x.B.plan?.text);
      if (noPlan.length) { step(`AI สรุปเหตุการณ์ ${noPlan.length} ฉากย่อย…`); const r = await api('api/prompts/story-plan', { method: 'POST', body: planBody(noPlan) }); await save(Object.fromEntries(r.plans.map((p) => [p.key, { text: p.plan, ok: true }]))); }
      const pend = live.filter((x) => x.B.plan && !x.B.plan.ok); if (pend.length) await save(Object.fromEntries(pend.map((x) => [x.B.id, { text: x.B.plan.text, ok: true }])));
      // 👗 ฉากที่ยังไม่ตั้งชุด → AI เลือกให้ก่อนเขียนพรอมต์ช็อต (พี่แก้ทีหลังได้ พรอมต์อัปเดตตาม)
      const needW = (E?.scenes || []).filter((S) => stWearMiss(D, S).length && !(S.subs || []).every((B) => B.pass));
      if (needW.length) { step(`AI เลือกชุด ${needW.length} ฉาก…`); try { await wearAI(needW); } catch (e) { errs.push(`ชุด: ${e.message}`); } }
      for (const x of live) {
        if (!x.B.plan?.ok || x.B.shots?.ok) continue;
        // พรอมต์ช็อตต้องรู้ตัวละคร/ฉาก/สินค้าก่อน · ขาดอย่างใดอย่างหนึ่ง ข้ามไว้ (แจ้งท้ายสุด)
        if (stCheck(D, x.B).miss.some((m) => ['line', 'char', 'loc', 'prop'].includes(m.k))) continue;
        try {
          if (!Object.keys(x.B.shots?.lines || {}).length) { step(`AI เขียนพรอมต์ช็อต ฉาก ${x.si + 1}.${x.bi + 1}…`); await wrShots(x, true); }
          else await saveShots(x.B.id, { ok: true, lines: x.B.shots.lines });
        } catch (e) { errs.push(`${x.si + 1}.${x.bi + 1}: ${e.message}`); }
      }
      const run = stEpRunnable(D, live).filter((x) => !stRevJobs(x.B).length); let n = 0;
      for (const x of run) { step(`ส่งภาพช็อต ฉาก ${x.si + 1}.${x.bi + 1}…`); try { await runRev(x.B.id); n += stCheck(D, x.B).talk.length; } catch (e) { errs.push(`${x.si + 1}.${x.bi + 1}: ${e.message}`); } }
      const blocked = live.filter((x) => !stCheck(D, x.B).ready).map((x) => `${x.si + 1}.${x.bi + 1} ${stCheck(D, x.B).miss[0]?.t || ''}`);
      ST.auto = `ส่งภาพช็อต ${run.length} ฉากย่อย (${n} ภาพ)${blocked.length ? ` · ยังขาดของ ${blocked.length} ฉากย่อย: ${blocked.slice(0, 3).join(' / ')}${blocked.length > 3 ? ' …' : ''}` : ''}${errs.length ? ` · ไม่สำเร็จ ${errs.length}: ${errs[0]}` : ''} · ภาพเสร็จแล้วเลือกในแต่ละฉาก แล้วกด ② ทำคลิปทั้ง EP`;
    } catch (e) { ST.auto = `หยุดกลางทาง: ${e.message}`; }
    ST.planBusy = false; if (onBoard()) boardDraw(); stPoll();
  };
  // ② ทำคลิปทั้ง EP จากภาพที่เลือก (ฉากไหนไม่ได้แตะเลือก ใช้ภาพล่าสุด) · คลิปครบแล้วระบบต่อฉากย่อยให้เอง
  const ce = $('#stclipep'); if (ce) ce.onclick = async () => {
    const k = `clipep:${E.id}`; if (ST_ARM !== k) { ST_ARM = k; redraw(); setTimeout(() => { if (ST_ARM === k) { ST_ARM = ''; if (onBoard()) redraw(); } }, 6000); return; }
    ST_ARM = ''; ce.disabled = true; let n = 0; const errs = [];
    for (const x of all) {
      if (x.B.pass) continue; const picks = stEpPicks(D, x.B); if (!picks.length) continue;
      try { const r = await api('api/comfy/run-sub-clips', { method: 'POST', body: { itemId: ST.drama.id, picks } });
        for (const j of r.jobs) ST_JOBS[j.id] = j; for (const p of picks) if (ST_JOBS[p.job]) ST_JOBS[p.job].chained = r.jobs.find((t) => t.ref?.lineId === p.lineId)?.id || '-';
        n += r.jobs.length; for (const e of r.errors || []) errs.push(`${x.si + 1}.${x.bi + 1}: ${e}`);
      } catch (e) { errs.push(`${x.si + 1}.${x.bi + 1}: ${e.message}`); }
    }
    try { const fresh = await api(`api/plib/items/${ST.drama.id}`); ST.drama.data = fresh.data || ST.drama.data; } catch {}
    ST.auto = `ส่งทำคลิป ${n} บรรทัด${errs.length ? ` · ไม่สำเร็จ ${errs.length}: ${errs[0]}` : ''} · เสร็จแล้วระบบต่อคลิปฉากย่อยให้เอง → ดูแล้วกด ✅ ผ่าน → 🎞️ ต่อเฉพาะฉากที่ผ่าน`;
    toast(ST.auto); boardDraw(); stPoll();
  };
  app.querySelectorAll('[data-stuse]').forEach((b) => b.onclick = () => {
    const x = find(b.dataset.stuse); if (!x?.B.plan?.ok) return; const { S, B, si, bi } = x; keep();
    // ตัวละครที่พูดในฉากย่อย → จับคู่กับตัวละครในคลัง (ชื่อตรง) · ไม่เจอใช้ข้อมูลนิสัยจากบทแทน
    const speakers = [...new Set((B.lines || []).map((L) => L.c).filter((c) => c && c !== '_nar'))].map((cid) => D.cast?.find((c) => c.id === cid)).filter(Boolean);
    for (const c of speakers) { if (ST.cast.length >= 8 || ST.cast.some((k) => k.name === c.name)) continue;
      const it = ST_LIB.chars.find((k) => k.title.includes(c.name) || (c.slug && k.title.toLowerCase().includes(String(c.slug).toLowerCase())));
      ST.cast.push(it ? { id: it.id, name: c.name } : { name: c.name, desc: c.detail || '' }); }
    for (const ps of stSubProps(B)) { if (ST.props.length >= 4 || ST.props.some((p) => p.slug === ps)) continue; const p = (ST_PROPS || []).find((v) => v.slug === ps); const L = (B.lines || []).find((l) => l.prop?.slug === ps);
      ST.props.push({ slug: ps, name: (p?.title || ps).slice(0, 60), desc: p?.pitch || '', use: L?.prop?.use || (B.prop === ps ? 'place' : '') }); }
    const loc = (DM.locs || []).find((m) => m.slug === B.loc?.slug)?.name || '';
    ST.sceneExtra = [loc && `สถานที่: ${loc}`, (B.style || '').trim()].filter(Boolean).join(' · ').slice(0, 600);
    const tags = [...ST.cast.filter((c) => speakers.some((sp) => sp.name === c.name)).map((c) => `@[${c.name}]`), ...ST.props.map((p) => `@[${p.name}]`)];
    ST.story = `${B.plan.text}${tags.length ? `\nในฉาก: ${tags.join(' ')}` : ''}\n\nบทพูด (${S.title || `ฉาก ${si + 1}`} › ${B.title || `ฉากย่อย ${bi + 1}`}):\n${(B.lines || []).map((L) => `${who(L.c) || '?'}: ${L.text || ''}`).join('\n')}`.slice(0, 3000);
    ST.sub = B.id; go('prompts?tab=story'); setTimeout(() => $('#sts')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 600);
    toast('ใส่เหตุการณ์ + บทพูด + ตัวละคร/สินค้าให้แล้ว · ตรวจแล้วกด สร้างพรอมต์');
  });
}
// ติดตามงานของละครที่เปิดอยู่ (ภาพช็อต + คลิปพูด) ทุก 8 วิ ขณะอยู่หน้าเขียนเรื่อง
async function stPoll(again) {
  clearTimeout(ST_POLL); if (!ST.drama || !SCV?.admin || !onBoard()) return;
  try {
    if (!again) { const x = await api('api/comfy/jobs'); for (const j of x.items) if (j.ref?.ctx?.itemId === String(ST.drama.id) || j.ref?.itemId === ST.drama.id) ST_JOBS[j.id] = j; }
    const D = ST.drama.data; const ids = new Set(); const act = (st) => ['waiting', 'queued', 'running'].includes(st);
    for (const j of Object.values(ST_JOBS)) { if (act(j.status) || (j.ref?.chain && j.status === 'done' && !j.chained && !j.chainErr)) ids.add(j.id); if (j.chained && (!ST_JOBS[j.chained]?.status || act(ST_JOBS[j.chained].status))) ids.add(j.chained); }
    for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const id of [...(B.bridge?.tries || []), B.bridge?.clip].filter(Boolean)) if (!ST_JOBS[id]?.status || act(ST_JOBS[id].status)) ids.add(id);
    for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) for (const id of Array.isArray(L.shotTry) ? L.shotTry : []) if (!ST_JOBS[id]?.status || act(ST_JOBS[id].status)) ids.add(id);
    for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) if (L.clip?.job && (!ST_JOBS[L.clip.job]?.status || act(ST_JOBS[L.clip.job].status))) ids.add(L.clip.job);
    const sig = () => JSON.stringify([[...ids].map((i) => [ST_JOBS[i]?.status, ST_JOBS[i]?.chained]), ST_ASM]);
    const before = sig();
    if (ids.size) { const x = await api(`api/comfy/jobs?ids=${[...ids].slice(0, 100).join(',')}`); for (const j of x.items) ST_JOBS[j.id] = j; }
    try { ST_ASM = await api(`api/assemble/status?itemId=${ST.drama.id}`); } catch {}
    const busy = ids.size || Object.values({ ...ST_ASM.subs, ...ST_ASM.eps }).some((m) => m.pending);
    if (!again || (sig() !== before && !document.activeElement?.matches?.('textarea,input'))) { if (onBoard()) boardDraw(); }
    if (busy) ST_POLL = setTimeout(() => stPoll(true), 8000);
  } catch {}
}
const stItems = (r) => [
  ...r.shots.map((x, i) => [`Shot ${x.shot ?? i + 1}${x.summary ? ` — ${x.summary}` : ''}`, `${x.prompt}${x.motion ? `\n\nMotion: ${x.motion}` : ''}`]),
  ...(r.negative ? [['Negative prompt', r.negative]] : []),
  ...(r.full_story_prompt ? [['Full story prompt', r.full_story_prompt]] : []),
];
// ---------- บทละคร (สำหรับพากย์ใน ElevenLabs): ตัวละคร+เสียง → EP → ฉาก → ฉากย่อย(ภาพ) → บทพูด ----------
const sid = () => Math.random().toString(36).slice(2, 9);
// ===== ละคร: รหัสไฟล์ร่วม (Mc Rich · ComfyUI · Google Drive) + คลังตัวละครกลาง (เฉพาะแอดมิน) =====
const dmSlug = (s, n = 20) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, n).replace(/-+$/, '');
const dmCode = (D) => dmSlug(D?.code, 16).replace(/-/g, '').slice(0, 10);
const dmSeason = (D) => Math.max(1, Math.min(99, Math.round(Number(D?.season) || 1)));
const dmP2 = (n) => String(n).padStart(2, '0');
const dmCast = (D, cid) => { if (cid === '_nar') return 'nar'; const i = (D.cast || []).findIndex((c) => c.id === cid); return i < 0 ? 'x' : dmSlug(D.cast[i].slug) || `c${i + 1}`; };
const dmLine = (D, ei, si, bi, li, cid) => `${dmCode(D)}-s${dmP2(dmSeason(D))}e${dmP2(ei + 1)}-sc${dmP2(si + 1)}-sub${dmP2(bi + 1)}-l${dmP2(li + 1)}-${dmCast(D, cid)}`;
const DM_VIEWS = [['front', 'มองตรง'], ['3q', 'เฉียง'], ['side-l', 'หันซ้าย'], ['side-r', 'หันขวา'], ['back', 'ด้านหลัง']];
const DM_FRAMES = [['full', 'ทั้งตัว'], ['half', 'ครึ่งตัว'], ['close', 'ใบหน้า'], ['sheet', '🗂️ แผ่นอ้างอิง']];
const DM_ACTS = [['stand', 'ยืน'], ['talk', 'พูด'], ['walk', 'เดิน'], ['run', 'วิ่ง'], ['sit', 'นั่ง'], ['point', 'ชี้']];
let DM = { chars: null, status: null, add: null };
// โปรไฟล์ตัวละครจากคลังกลาง (ชุดประจำตัว · ของติดตัว · นิสัย · วิธีพูด · เป้าหมาย)
const dmProfile = (slug) => DM.chars?.[dmSlug(slug)]?.profile || null;
// เสียงของตัวละครในบท: ถ้าผูกกับคลังตัวละคร → ใช้เสียงประจำตัวจากคลัง (ตั้งที่เดียว ใช้ทุกเรื่อง) · ไม่ผูก → เสียงที่ตั้งในบทนี้
const dmLinked = (c) => !!(c?.slug && DM.chars?.[dmSlug(c.slug)]);
const scCastVoice = (c) => { const pf = dmLinked(c) ? dmProfile(c.slug) : null; return pf?.voiceId ? { voiceId: pf.voiceId, voice: pf.voiceName || c.voice || '', lib: true } : { voiceId: c?.voiceId || '', voice: c?.voice || '', lib: false }; };
// รายละเอียดตัวละครที่ส่งให้ AI เขียนเรื่อง/บท = คำบรรยายในบท + โปรไฟล์จากคลัง
function dmDetailOf(c) {
  const role = String(c?.role || '').trim(); const pf = dmProfile(c?.slug); const base = [role && `รับบทเป็น: ${role}`, String(c?.detail || '').trim()].filter(Boolean).join(' · ');
  if (!pf) return base;
  const props = (pf.props || []).map((x) => (DM.props || []).find((p) => p.slug === x)?.title || x);
  return [base, pf.traits && `นิสัย: ${pf.traits}`, pf.speech && `วิธีพูด: ${pf.speech}`, pf.goal && `เป้าหมาย: ${pf.goal}`, pf.outfit && `ชุดประจำตัว: ${pf.outfit}`, props.length && `ของติดตัว: ${props.join(', ')}`].filter(Boolean).join(' · ').slice(0, 700);
}
const dmCastAI = (D) => (D.cast || []).map((c) => ({ name: c.name, detail: dmDetailOf(c) }));
// ประโยคล็อกชุดในพรอมต์ภาพ (ใช้ชุดภาษาอังกฤษ ถ้าไม่มีใช้ชุดไทย)
const dmOutfit = (slug, who) => { const pf = dmProfile(slug); const o = (pf?.outfitEn || pf?.outfit || '').trim(); return o ? `${who} wears exactly: ${o}. Keep this outfit identical, no other clothes.` : ''; };
async function dmLoad(force) {
  if (!SCV?.admin || (DM.chars && !force)) return;
  try { const [c, s, l, pr] = await Promise.all([api('api/drama/chars'), api('api/drama/status'), api('api/drama/locs').catch(() => ({ items: [] })), api('api/drama/products').catch(() => ({ items: [] }))]); DM.chars = Object.fromEntries(c.items.map((x) => [x.slug, x])); DM.status = s; DM.locs = l.items; DM.props = pr.items; }
  catch (e) { DM.chars = DM.chars || {}; DM.status = DM.status || { err: e.message }; }
}
// การ์ดรหัสเรื่อง + สถานะ Drive (หน้าแรกของบท)
function dmCard() {
  if (!SCV?.admin) return '';
  const D = SC.data, s = DM.status, d = s?.drive;
  return `<section class="card" style="gap:8px"><b>🏷️ รหัสไฟล์ & Google Drive</b>
    <div class="grid2"><label class="f" style="font-size:13px">รหัสเรื่อง (อังกฤษ สั้นๆ)<input id="dmcode" type="text" maxlength="10" value="${esc(D.code || '')}" placeholder="เช่น rig" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
      <label class="f" style="font-size:13px">Season<select id="dmseason">${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}"${dmSeason(D) === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label></div>
    <span class="muted" style="font-size:12px;font-family:ui-monospace,monospace;word-break:break-all">${dmCode(D) ? `ตัวอย่าง: series/${esc(dmCode(D))}/s${dmP2(dmSeason(D))}/e01/sc01/sub01/${esc(dmLine(D, 0, 0, 0, 0, D.cast[0]?.id || '_nar'))}.mp3` : 'ใส่รหัสเรื่องก่อน ระบบจึงตั้งชื่อไฟล์ ส่งเข้า Drive และจัดโฟลเดอร์ใน ComfyUI ให้ · Season ใหม่ = สร้างบทใหม่ ใช้รหัสเดิม'}</span>
    <span style="font-size:13px">${!s ? 'กำลังโหลดสถานะ Drive…' : s.err ? `⚠️ ${esc(s.err)}` : !d?.ready ? '⚠️ เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า Google Drive' : !d.connected ? '⚠️ ยังไม่ได้เชื่อม Google Drive · <a href="#profile">เชื่อมที่หน้าโปรไฟล์</a>' : `📁 Drive: <b>${esc(d.email || 'เชื่อมแล้ว')}</b>`}</span>
    ${s?.sync ? `<span class="muted" style="font-size:12px">${s.sync.ok ? '✓' : '⚠️'} ซิงก์ล่าสุด ${new Date(s.sync.at).toLocaleTimeString('th-TH', { timeStyle: 'short' })}${s.sync.ok ? ` · ส่งใหม่ ${s.sync.up || 0} · ย้าย/เปลี่ยนชื่อ ${s.sync.moved || 0} · ในคลัง ${s.sync.files || 0} ไฟล์` : ''}${s.sync.err ? ` · ${esc(s.sync.err)}` : ''}</span>` : ''}
    ${s?.pending ? '<span class="muted" style="font-size:12px">⏳ รอซิงก์…</span>' : ''}
    <button type="button" class="btn ghost sm" id="dmpod">📥 ดึงท่าตัวละครจาก pod (input/char)</button>
    <div class="grid2"><button type="button" class="btn ghost sm" id="dmsync" ${d?.connected ? '' : 'disabled'}>🔄 ซิงก์ตอนนี้</button>${s?.folder ? `<a class="btn ghost sm" href="${esc(s.folder)}" target="_blank" rel="noopener" style="text-decoration:none">📂 เปิด ${esc(s.root || 'Drive')}</a>` : ''}</div>
    <span class="muted" style="font-size:12px">ส่งเข้า Drive อัตโนมัติเมื่อบท เสียง ท่าตัวละคร หรือคลิป ComfyUI เปลี่ยน (รอ ~15 วิ) · ไฟล์ที่ลบออกจากบทจะถูกย้ายไปโฟลเดอร์ _ลบแล้ว ไม่ลบทิ้ง</span></section>`;
}
function dmBindCard(D, ch, redraw) {
  const dc = $('#dmcode'); if (dc) { dc.oninput = () => { D.code = dc.value; ch(); }; dc.onchange = () => { D.code = dmCode({ code: dc.value }); ch(); redraw(); }; }
  const ds = $('#dmseason'); if (ds) ds.onchange = () => { D.season = Number(ds.value); ch(); redraw(); };
  const dp = $('#dmpod'); if (dp) dp.onclick = async () => {
    dp.disabled = true; dp.textContent = '⏳ กำลังดึงจาก pod…';
    try { const r = await api('api/comfy/import-poses', { method: 'POST' }); toast(`นำเข้า ${r.ok || 0} ท่า · มีแล้ว ${r.dup || 0}${r.skip ? ` · ชื่อไม่ตรงแบบ ${r.skip}` : ''}${r.err ? ` · พลาด ${r.err}` : ''}`); await dmLoad(true); redraw(); }
    catch (e) { toast(e.message); dp.disabled = false; dp.textContent = '📥 ดึงท่าตัวละครจาก pod (input/char)'; }
  };
  const dy = $('#dmsync'); if (dy) dy.onclick = async () => {
    dy.disabled = true; try { await scSave(true); await api('api/drama/sync', { method: 'POST' }); toast('เริ่มซิงก์แล้ว'); } catch (e) { toast(e.message); }
    const me = SC; setTimeout(async () => { await dmLoad(true); if (SC === me && !location.hash.includes('&ep=') && location.hash.includes(`id=${me.id}`)) drawScriptHome(); }, 6000);
  };
}
// ท่าตัวละครในการ์ดตัวละคร
function dmPoses(c, i) {
  const slug = dmSlug(c.slug); const P = (slug && DM.chars?.[slug]?.poses) || []; const A = DM.add;
  return `<label class="f" style="font-size:13px">ชื่ออังกฤษ (ตั้งชื่อไฟล์ · ใช้ร่วมทุกเรื่อง)<input type="text" maxlength="20" data-ccslug="${i}" value="${esc(c.slug || '')}" placeholder="เช่น somchai" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
    ${!slug ? '<span class="muted" style="font-size:12px">ใส่ชื่ออังกฤษก่อน จึงเพิ่มท่าตัวละครได้ (ชื่อเดียวกันในบทอื่น = ตัวละครเดียวกัน)</span>' : `<b style="font-size:13px">🧍 ท่าตัวละคร ${P.length} ท่า · char/${esc(slug)}</b>
    ${P.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${P.map((p) => `<div style="display:flex;flex-direction:column;gap:3px"><img src="${p.url}" alt="" loading="lazy" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;background:#8882"><span style="font-size:10px;font-family:ui-monospace,monospace;word-break:break-all">${esc(p.file)}</span><button type="button" class="btn ghost sm" data-pse="${esc(slug)}|${p.id}">แก้ป้าย</button><button type="button" class="btn ${DM.chars[slug].main === p.id ? '' : 'ghost'} sm" data-pmain="${esc(slug)}|${p.id}" title="ภาพต้นแบบ ใช้เป็น image1 ตอนสร้างภาพช็อต">${DM.chars[slug].main === p.id ? '⭐ ต้นแบบ' : '☆ ตั้งต้นแบบ'}</button></div>`).join('')}</div>` : ''}
    ${A && A.where === `cast:${c.id}` ? dmForm(A) : `<div class="grid2"><label class="btn ghost sm" style="cursor:pointer">📱 อัปจากเครื่อง<input type="file" accept="image/png,image/jpeg,image/webp" data-psup="${i}" hidden></label><button type="button" class="btn ghost sm" data-psav="${i}">🧑 จากอวตาร</button></div>
    ${c.imgAt ? `<button type="button" class="btn ghost sm" data-psleg="${i}">↪ ใช้ภาพเดิมของบทเป็นท่าในคลัง</button>` : ''}
    <span class="muted" style="font-size:12px">ภาพจาก ComfyUI: ไปที่แท็บ ComfyUI → งานล่าสุด → กด "🧍 ตั้งเป็นท่าตัวละคร"</span>`}`}
    ${slug ? clProfileLink(slug) : ''}`;
}
// ฟอร์มป้ายท่า (ใช้ทั้งหน้าบทและหน้า ComfyUI)
function dmForm(A) {
  const chars = Object.values(DM.chars || {});
  return `<div class="card" style="padding:8px;gap:6px;border:1px dashed var(--line, #8886)">
    ${A.pick === 'avatar' ? `<b style="font-size:13px">เลือกอวตาร</b>${AVS.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${AVS.map((a) => `<button type="button" class="btn ghost" data-pfav="${a.id}" style="padding:4px;display:flex;flex-direction:column;gap:2px"><img src="${a.img}" alt="" loading="lazy" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:6px"><span style="font-size:11px">${esc(a.name || '')}</span></button>`).join('')}</div>` : '<span class="muted" style="font-size:12px">ยังไม่มีอวตาร</span>'}<button type="button" class="btn ghost sm" id="pfx">ยกเลิก</button></div>` : `
    ${A.preview ? `<img src="${esc(A.preview)}" alt="" style="width:110px;aspect-ratio:3/4;object-fit:cover;border-radius:8px;background:#8882">` : ''}
    ${A.askSlug ? `<label class="f" style="font-size:12px">ตัวละคร (ชื่ออังกฤษ)<input type="text" id="pfslug" list="pfslugs" maxlength="20" value="${esc(A.slug || '')}" placeholder="เช่น somchai" autocapitalize="off" autocomplete="off" spellcheck="false"><datalist id="pfslugs">${chars.map((x) => `<option value="${esc(x.slug)}">${esc(x.name || '')}</option>`).join('')}</datalist></label>` : ''}
    <span style="font-size:12px">มุมกล้อง</span><div class="chips">${DM_VIEWS.map(([v, l]) => `<button type="button" class="chip" data-pfv="${v}" aria-pressed="${A.view === v}">${l}</button>`).join('')}</div>
    <span style="font-size:12px">กรอบภาพ</span><div class="chips">${DM_FRAMES.map(([v, l]) => `<button type="button" class="chip" data-pff="${v}" aria-pressed="${A.frame === v}">${l}</button>`).join('')}</div>
    <span style="font-size:12px">ท่าทาง</span><div class="chips">${DM_ACTS.map(([v, l]) => `<button type="button" class="chip" data-pfa="${v}" aria-pressed="${A.act === v}">${l}</button>`).join('')}</div>
    <div class="grid2"><input type="text" id="pfact" maxlength="16" value="${esc(DM_ACTS.some(([v]) => v === A.act) ? '' : A.act)}" placeholder="ท่าอื่น (อังกฤษ) เช่น cry" autocapitalize="off" spellcheck="false"><input type="text" id="pfmood" maxlength="12" value="${esc(A.mood || '')}" placeholder="อารมณ์ เช่น angry" autocapitalize="off" spellcheck="false"></div>
    <span class="muted" style="font-size:11px;font-family:ui-monospace,monospace" id="pfname"></span>
    <div class="grid2"><button type="button" class="btn sm" id="pfok">${A.poseId ? 'บันทึกป้าย' : 'บันทึกท่า'}</button><button type="button" class="btn ghost sm" id="pfx">ยกเลิก</button></div>
    ${A.poseId ? '<button type="button" class="btn ghost sm" id="pfdel">ลบท่านี้</button>' : ''}</div>`}`;
}
const dmAct = (v) => dmSlug(v, 16).replace(/-/g, '').replace(/^[0-9]+/, '');
function dmBindForm(redraw) {
  const A = DM.add; if (!A) return;
  const name = () => { const el = $('#pfname'); if (el) el.textContent = `→ ${dmSlug(A.slug) || '???'}_${A.view}_${A.frame}_${dmAct(A.act) || 'stand'}${dmSlug(A.mood, 12) ? `-${dmSlug(A.mood, 12)}` : ''}_nn`; };
  const keep = () => { const s = $('#pfslug'); if (s) A.slug = s.value; const a = $('#pfact'); if (a && a.value.trim()) A.act = a.value; const m = $('#pfmood'); if (m) A.mood = m.value; };
  app.querySelectorAll('[data-pfv]').forEach((b) => b.onclick = () => { keep(); A.view = b.dataset.pfv; redraw(); });
  app.querySelectorAll('[data-pff]').forEach((b) => b.onclick = () => { keep(); A.frame = b.dataset.pff; redraw(); });
  app.querySelectorAll('[data-pfa]').forEach((b) => b.onclick = () => { keep(); A.act = b.dataset.pfa; const a = $('#pfact'); if (a) a.value = ''; redraw(); });
  ['#pfslug', '#pfact', '#pfmood'].forEach((id) => { const el = $(id); if (el) el.oninput = () => { if (id === '#pfslug') A.slug = el.value; else if (id === '#pfact') A.act = el.value || 'stand'; else A.mood = el.value; name(); }; });
  app.querySelectorAll('[data-pfav]').forEach((b) => b.onclick = () => { const a = AVS.find((x) => String(x.id) === b.dataset.pfav); A.pick = null; A.src = { avatarId: a.id }; A.preview = a.img; redraw(); });
  const x = $('#pfx'); if (x) x.onclick = () => { if (A.preview?.startsWith('blob:')) URL.revokeObjectURL(A.preview); DM.add = null; redraw(); };
  const del = $('#pfdel'); if (del) del.onclick = async () => { if (!scSure(del, 'แตะอีกครั้ง: ลบท่านี้')) return; try { const r = await api(`api/drama/chars/${A.slug}/poses/${A.poseId}`, { method: 'DELETE' }); DM.chars[r.char.slug] = r.char; DM.add = null; toast('ลบท่าแล้ว'); } catch (e) { toast(e.message); } redraw(); };
  const ok = $('#pfok'); if (ok) ok.onclick = async () => {
    keep(); const slug = dmSlug(A.slug); if (!slug) return toast('ใส่ชื่ออังกฤษของตัวละคร');
    const lab = { view: A.view, frame: A.frame, act: dmAct(A.act) || 'stand', mood: dmSlug(A.mood, 12) };
    ok.disabled = true; ok.textContent = 'กำลังบันทึก…';
    try {
      let r;
      if (A.poseId) r = await api(`api/drama/chars/${slug}/poses/${A.poseId}`, { method: 'PATCH', body: lab });
      else if (A.file) { const fd = new FormData(); fd.append('img', A.file); for (const [k, v] of Object.entries({ ...lab, name: A.name || '' })) fd.append(k, v); r = await api(`api/drama/chars/${slug}/poses`, { method: 'POST', body: fd }); }
      else r = await api(`api/drama/chars/${slug}/poses`, { method: 'POST', body: { ...lab, name: A.name || '', ...A.src } });
      DM.chars = DM.chars || {}; DM.chars[r.char.slug] = r.char; if (A.preview?.startsWith('blob:')) URL.revokeObjectURL(A.preview); DM.add = null; toast(A.poseId ? 'บันทึกป้ายแล้ว' : `เพิ่มท่าเข้าคลัง char/${slug} แล้ว`);
    } catch (e) { toast(e.message); }
    redraw();
  };
  name();
}
const dmNew = (where, slug, extra) => ({ where, slug, view: 'front', frame: 'half', act: 'stand', mood: '', ...extra });
function dmBindPoses(D, redraw) {
  app.querySelectorAll('[data-pmain]').forEach((b) => b.onclick = async () => { const [slug, id] = b.dataset.pmain.split('|'); const cur = DM.chars?.[slug]?.main === id; try { const x = await api(`api/drama/chars/${slug}/main`, { method: 'PUT', body: { pose: cur ? '' : id } }); DM.chars[slug] = x.char; toast(cur ? 'ยกเลิกภาพต้นแบบแล้ว' : '⭐ ตั้งเป็นภาพต้นแบบแล้ว · ปุ่ม 🎨 ภาพช็อตจะใช้ภาพนี้เป็น image1'); redraw(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-ccslug]').forEach((e) => { e.oninput = () => { D.cast[Number(e.dataset.ccslug)].slug = e.value; scSave(); }; e.onchange = () => { D.cast[Number(e.dataset.ccslug)].slug = dmSlug(e.value); scSave(); redraw(); }; });
  app.querySelectorAll('[data-psup]').forEach((e) => e.onchange = () => { const f = e.files[0]; if (!f) return; const c = D.cast[Number(e.dataset.psup)]; DM.add = dmNew(`cast:${c.id}`, dmSlug(c.slug), { file: f, preview: URL.createObjectURL(f), name: c.name }); redraw(); });
  app.querySelectorAll('[data-psav]').forEach((b) => b.onclick = async () => { const c = D.cast[Number(b.dataset.psav)]; if (!AVS_LOADED) { try { await loadAvatars(); } catch (e) { return toast(e.message); } } DM.add = dmNew(`cast:${c.id}`, dmSlug(c.slug), { pick: 'avatar', name: c.name }); redraw(); });
  app.querySelectorAll('[data-psleg]').forEach((b) => b.onclick = () => { const c = D.cast[Number(b.dataset.psleg)]; DM.add = dmNew(`cast:${c.id}`, dmSlug(c.slug), { src: { itemId: SC.id, castId: c.id }, preview: `api/comfy/cast-image/${SC.id}/${c.id}?v=${c.imgAt}`, name: c.name }); redraw(); });
  app.querySelectorAll('[data-pse]').forEach((b) => b.onclick = () => { const [slug, id] = b.dataset.pse.split('|'); const p = DM.chars[slug]?.poses.find((x) => x.id === id); const c = D.cast.find((x) => dmSlug(x.slug) === slug); if (!p || !c) return; DM.add = dmNew(`cast:${c.id}`, slug, { poseId: id, view: p.view, frame: p.frame, act: p.act, mood: p.mood || '', preview: p.url }); redraw(); });
  dmBindForm(redraw);
}
const scNewSub = (n) => ({ id: sid(), title: `ฉากย่อย ${n}`, note: '', lines: [] });
const scNewScene = (n) => ({ id: sid(), title: `ฉาก ${n}`, subs: [scNewSub(1)] });
const scNewEp = (n) => ({ id: sid(), title: `EP ${n}`, scenes: [scNewScene(1)] });
let SC = null; // { id, title, folderId, data, ep, filter, hideDone, t, status }
async function scriptList() {
  if (SC) { if (SC.status === 'saving') await scSave(true); SC = null; }
  let folders = [];
  try { folders = (await api('api/plib')).folders; } catch {}
  if (!ST.folderId && folders[0]) ST.folderId = String(folders[0].id);
  let items = [];
  if (ST.folderId) { try { items = (await api(`api/plib/folders/${encodeURIComponent(ST.folderId)}/items?kind=script`)).items; } catch {} }
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('script')}
    <section class="card"><b>🎙️ บทละคร (บทพูดสำหรับพากย์)</b><span class="muted">ตั้งตัวละคร + ชื่อเสียง ElevenLabs → เขียนบทแยกตาม EP / ฉาก / ฉากย่อย · มีปุ่มคัดลอกบท และติ๊ก "สร้างแล้ว" · บันทึกอัตโนมัติ · ฟรี</span></section>
    <label class="f" for="scf">โฟลเดอร์เรื่อง<select id="scf">${folders.length ? folders.map((f) => `<option value="${f.id}"${String(f.id) === String(ST.folderId) ? ' selected' : ''}>${esc(fLabel(f))}</option>`).join('') : '<option value="">ยังไม่มีโฟลเดอร์</option>'}</select></label>
    <div class="grid2"><button type="button" class="btn ghost sm" id="scnf">+ โฟลเดอร์ใหม่</button>${(folders.find((f) => String(f.id) === String(ST.folderId))?.depth || 9) < F_MAXD ? '<button type="button" class="btn ghost sm" id="scnsf">+ โฟลเดอร์ย่อยในนี้</button>' : '<span></span>'}</div>
    <div class="grid2"><input id="scn" type="text" maxlength="120" placeholder="ชื่อบท เช่น ละคร รักๆ ซีซั่น 1"><button type="button" class="btn" id="scnew">+ สร้างบทใหม่</button></div>
    <span class="muted" style="font-size:12px">ขั้นตอน: เลือกโฟลเดอร์ → สร้างบท → ① เลือกตัวละครจากคลัง (ทุกโฟลเดอร์) → ② Storyboard + EP</span>
    ${!folders.length ? '<span class="muted" style="font-size:13px">ยังไม่มีโฟลเดอร์ · พิมพ์ชื่อบทแล้วกดสร้าง ระบบสร้างโฟลเดอร์ชื่อเดียวกันให้</span>' : ''}
    ${items.length ? `<div class="list">${items.map((it) => `<a href="#prompts?tab=script&id=${it.id}"><span><b>🎙️ ${esc(it.title)}</b><br><span class="muted">${new Date(it.created_at).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</span></span><span aria-hidden="true">›</span></a>`).join('')}</div>` : (folders.length ? '<section class="card"><span class="muted">ยังไม่มีบทในโฟลเดอร์นี้</span></section>' : '')}
  </main>${nav('profile')}`;
  $('#scf').onchange = (e) => { ST.folderId = e.target.value; scriptList(); };
  const mkF = async (parentId) => { const n = (prompt(parentId ? 'ชื่อโฟลเดอร์ย่อย' : 'ชื่อโฟลเดอร์ใหม่') || '').trim(); if (!n) return; try { const f = await api('api/plib/folders', { method: 'POST', body: { name: n, parentId } }); ST.folderId = String(f.id); scriptList(); } catch (x) { toast(x.message); } };
  $('#scnf').onclick = () => mkF(null); const nsf = $('#scnsf'); if (nsf) nsf.onclick = () => mkF(ST.folderId);
  $('#scnew').onclick = async (e) => {
    const t = $('#scn').value.trim(); if (!t) return toast('ตั้งชื่อบทก่อน');
    e.currentTarget.disabled = true;
    try {
      const x = await api('api/plib/items', { method: 'POST', body: { kind: 'script', title: t, folderId: Number(ST.folderId) || 0, folderName: ST.folderId ? '' : t, data: { flow: 2, cast: [], eps: [scNewEp(1)] } } });
      ST.folderId = String(x.folderId); go(`prompts?tab=script&id=${x.id}`);
    } catch (x) { e.currentTarget.disabled = false; toast(x.message); }
  };
}
function scSave(now) {
  if (!SC) return; clearTimeout(SC.t); SC.status = 'saving'; scStatus(); const ub = $('#scundo'); if (ub) ub.disabled = false;
  const run = async () => { const me = SC; scCommit(); try { await api(`api/plib/items/${me.id}`, { method: 'PATCH', body: { title: me.title, data: me.data } }); if (SC === me) { SC.status = 'saved'; scStatus(); } } catch (e) { if (SC === me) { SC.status = 'error'; scStatus(); } toast(`บันทึกบทไม่สำเร็จ: ${e.message}`); } };
  if (now) return run(); SC.t = setTimeout(run, 700);
}
// ประวัติการแก้ไข (ย้อนกลับ/ทำซ้ำ) · เก็บย้อนหลัง 50 ขั้น
function scCommit() { if (!SC) return; const cur = JSON.stringify(SC.data); if (SC.base != null && cur !== SC.base) { SC.undo.push(SC.base); if (SC.undo.length > 50) SC.undo.shift(); SC.redo = []; } SC.base = cur; }
function scHist(dir) {
  if (!SC) return; if (SC.genBusy || SC.planBusy) return toast('รอให้สร้างเสียง/Storyboard เสร็จก่อน');
  clearTimeout(SC.t); scCommit();
  const from = dir < 0 ? SC.undo : SC.redo, to = dir < 0 ? SC.redo : SC.undo;
  if (!from.length) return toast(dir < 0 ? 'ไม่มีอะไรให้ย้อนแล้ว' : 'ไม่มีอะไรให้ทำซ้ำ');
  const before = (SC.data.plots || []).map((x) => x.text);
  to.push(SC.base); SC.base = from.pop(); SC.data = JSON.parse(SC.base);
  // ย้อนการสร้าง Storyboard: เอาข้อความพล็อตที่หายไปกลับมาใส่ช่องพล็อตใหม่ ไม่ต้องพิมพ์ซ้ำ
  const after = (SC.data.plots || []).map((x) => x.text);
  const gone = before.filter((t) => !after.includes(t)).pop();
  if (gone && !(SC.plot || '').trim()) { SC.plot = gone; SC.planOpen = true; scDraft(); }
  scSave(true); toast(dir < 0 ? '↩️ ย้อนกลับแล้ว' : '↪️ ทำซ้ำแล้ว');
  if (location.hash.includes('&ep=')) { if (SC.ep >= SC.data.eps.length) SC.ep = SC.data.eps.length - 1; drawScriptEp(); } else drawScriptHome();
}
// ร่างพล็อตที่ยังไม่กดสร้าง: จำไว้ในเครื่อง (ปิดแอป/รีเฟรชไม่หาย)
function scDraft() { try { if (SC) localStorage.setItem(`mr_plot_${SC.id}`, SC.plot || ''); } catch {} }
function scStatus() { const el = $('#scst'); if (el && SC) el.textContent = { saving: '⏳ กำลังบันทึก…', saved: '✓ บันทึกแล้ว', error: '⚠️ ยังไม่ได้บันทึก' }[SC.status] || ''; }
window.addEventListener('hashchange', () => { if (SC && SC.status === 'saving') scSave(true); });
// เสียง ElevenLabs (เฉพาะแอดมิน)
let SCV = null; // { enabled, voices:[{id,name}], sub }
async function scVoiceInit() {
  if (SCV) return SCV;
  try { SCV = await api('api/script-voice/status'); } catch { SCV = { enabled: false }; }
  if (SCV.enabled) { try { const v = await api('api/script-voice/voices'); SCV.voices = v.voices; SCV.sub = v.sub; } catch (e) { SCV.voices = []; SCV.err = e.message; } }
  return SCV;
}
// ดรอปดาวน์เสียง: เสียงภาษาไทยเท่านั้น (เซิร์ฟเวอร์กรองให้แล้ว) · แพ็กฟรีใช้ได้เฉพาะเสียงที่ออกแบบเอง/โคลนเอง
const scFree = () => (SCV?.sub?.tier || '') === 'free';
const scVoiceList = (cur) => (SCV?.voices || []).filter((v) => v.usable || v.id === cur);
const scVName = (v) => `${v.name}${v.category === 'cloned' ? ' (โคลน)' : v.category === 'generated' ? ' (ออกแบบเอง)' : v.category === 'premade' ? ' (ค่าเริ่มต้น)' : ''}`;
let SCD = { gender: 'female', age: 'young', desc: '', name: '', previews: null, busy: false, open: false };
let SCL = { gender: '', list: null, more: false, page: 0, busy: false, open: false };
// ความเร็วเสียง (ปรับในเซิร์ฟเวอร์เรา ไม่เสียเครดิต): บรรทัด > ตัวละคร > ทั้งเรื่อง
const SP_OPTS = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.5];
const scSpeed = (L) => { const D = SC.data; return Number(L?.speed || (L?.c === '_nar' ? D.narrator?.speed : D.cast.find((c) => c.id === L?.c)?.speed) || D.speed || 1); };
const spSel = (attr, cur, base) => `<select ${attr} style="font-size:13px"><option value="">${base}</option>${SP_OPTS.map((v) => `<option value="${v}"${Number(cur) === v ? ' selected' : ''}>${v === 1 ? 'ปกติ 1.0x' : `${v}x`}</option>`).join('')}</select>`;
const scAudioUrl = (L) => `api/script-voice/audio/${SC.id}/${encodeURIComponent(L.audio.f)}?v=${L.audio.at}&sp=${scSpeed(L)}`;
async function scZip(qs, label) {
  toast('กำลังเตรียมไฟล์ ZIP…');
  if (SC.status === 'saving' || SC.t) await scSave(true); // ให้ ZIP ได้ค่าล่าสุด (เช่น ความเร็วที่เพิ่งเปลี่ยน)
  try {
    const r = await fetch(`api/script-voice/zip/${SC.id}${qs}`, { credentials: 'same-origin' });
    if (!r.ok) { const j = await r.json().catch(() => ({})); return toast(j.error || `โหลดไม่สำเร็จ (${r.status})`); }
    const miss = Number(r.headers.get('x-missing') || 0);
    const blob = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `${(SC.title || 'script').replace(/[\\/:*?"<>|]+/g, '-')}${label}.zip`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(miss ? `ดาวน์โหลดแล้ว · ยังไม่มีเสียงอีก ${miss} บรรทัด` : 'ดาวน์โหลดแล้ว');
  } catch (e) { toast(e.message); }
}
// บรรทัดทั้งเรื่องที่ต้องสร้างเสียงใหม่: อนุมัติแล้ว + (เสียงไม่ตรงกับเสียงที่ตั้งตอนนี้ หรือแก้บทหลังสร้าง)
function scVoiceRedo(D) {
  const out = [];
  for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) {
    if (!L.ok || !L.audio || !String(L.text || '').trim()) continue;
    const v = L.c === '_nar' ? D.narrator?.voiceId : scCastVoice((D.cast || []).find((x) => x.id === L.c)).voiceId;
    if (L.stale || (v && L.audio.v && L.audio.v !== v)) out.push(L);
  }
  return out;
}
// เปลี่ยนเสียงตัวละคร → บรรทัดที่มีเสียงเก่าของตัวละครนี้: ตั้งเป็น "ต้องสร้างใหม่" + ยกเลิกติ๊กเสียงผ่าน (ไฟล์เก่ายังฟังได้จนกว่าจะสร้างใหม่)
function scVoiceChanged(D, cid, voiceId) {
  if (!voiceId) return;
  let n = 0;
  for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) {
    if (L.c === cid && L.audio && L.audio.v !== voiceId) { L.stale = true; L.done = false; n++; } // ไม่มี v = เสียงรุ่นแรก ไม่รู้ว่าเสียงไหน → ทำใหม่ด้วย
  }
  if (n) toast(`เปลี่ยนเสียงแล้ว · ${n} บรรทัดใช้เสียงเก่า → กดปุ่ม 🔁 สร้างเสียงใหม่ทั้งเรื่อง ด้านบน`);
}
// สร้างเสียงทีละบรรทัดตามลำดับ (เฉพาะที่อนุมัติแล้ว และยังไม่มีเสียง/บทถูกแก้หลังสร้าง)
async function scGen(lines, redraw) {
  const D = SC.data;
  const who = (L) => (L.c === '_nar' ? 'ผู้บรรยาย' : D.cast.find((x) => x.id === L.c)?.name || 'ไม่ระบุผู้พูด');
  const vc = (L) => { if (L.c === '_nar') return D.narrator; const c = D.cast.find((x) => x.id === L.c); return c ? { ...c, voiceId: scCastVoice(c).voiceId } : null; };
  // ทำใหม่ด้วย: บรรทัดที่เสียงเดิมไม่ตรงกับเสียงที่ตั้งให้ตัวละครตอนนี้ (เปลี่ยนเสียงหลังสร้าง)
  const todo = lines.filter((L) => L.ok && L.text && L.text.trim() && (!L.audio || L.stale || (L.audio.v && vc(L)?.voiceId && L.audio.v !== vc(L).voiceId)));
  if (!todo.length) return toast('ไม่มีบรรทัดที่อนุมัติแล้วและยังไม่มีเสียง');
  // บรรทัดที่ตัวละครยังไม่เลือกเสียง: ข้ามไป ทำบรรทัดอื่นต่อ แล้วบอกชื่อตัวละครที่ต้องตั้งเสียง
  const noVoice = todo.filter((L) => !vc(L)?.voiceId);
  noVoice.forEach((L) => { L.err = `${who(L)} ยังไม่ได้เลือกเสียง ElevenLabs (ตั้งที่หน้าแรกของบท)`; });
  const run = todo.filter((L) => vc(L)?.voiceId);
  if (!run.length) { redraw(); return toast(`ยังไม่ได้เลือกเสียงให้: ${[...new Set(noVoice.map(who))].join(', ')} (ตั้งที่หน้าแรกของบท)`); }
  const chars = run.reduce((a, L) => a + [...L.text].length, 0);
  if (SC.genBusy) return; SC.genBusy = true;
  let ok = 0;
  const fail = new Map();
  for (const [i, L] of run.entries()) {
    toast(`🔊 สร้างเสียง ${i + 1}/${run.length} · ${who(L)}…`);
    try {
      const x = await api('api/script-voice/tts', { method: 'POST', body: { itemId: SC.id, lineId: L.id, text: L.text, tone: L.tone, voiceId: vc(L).voiceId, oldFile: L.audio?.f } });
      L.audio = x.audio; L.stale = false; L.done = true; delete L.err; ok++; scSave(); redraw();
    } catch (e) { L.err = `${who(L)}: ${e.message}`; fail.set(who(L), e.message); redraw(); if (/เครดิต|401|403|503/.test(e.message)) break; }
  }
  SC.genBusy = false; await scSave(true); redraw();
  const miss = [...new Set(noVoice.map(who))];
  toast(`สร้างเสียงเสร็จ ${ok}/${todo.length} บรรทัด${fail.size ? ` · ไม่สำเร็จ: ${[...fail].map(([n, m]) => `${n} (${m})`).join(', ')}` : ''}${miss.length ? ` · ยังไม่ตั้งเสียง: ${miss.join(', ')}` : ''}`);
  api('api/script-voice/voices').then((v) => { if (SCV) SCV.sub = v.sub; }).catch(() => {});
}
// พล็อต → Storyboard: รวมเข้าบท (ตัวละครชื่อซ้ำใช้ของเดิม)
// เลข EP ให้เรียงตามตำแหน่งเสมอ (ชื่อที่ขึ้นต้น "EP n")
function scRenumber() { SC.data.eps.forEach((e, i) => { if (/^\s*EP\s*\d+/i.test(e.title || '')) e.title = e.title.replace(/^\s*EP\s*\d+/i, `EP ${i + 1}`); }); }
function scMergePlan(plan, plotText, at = null, replaceK = null) {
  const D = SC.data; D.plots = D.plots || [];
  const findC = (n) => D.cast.find((c) => (c.name || '').trim().toLowerCase() === String(n || '').trim().toLowerCase());
  for (const c of plan.cast || []) if (!findC(c.name)) D.cast.push({ id: sid(), name: c.name, voice: '', detail: c.detail || '' });
  const blank = D.eps.length === 1 && !D.eps[0].scenes.some((x) => x.subs.some((b) => b.lines.length));
  if (blank) D.eps = [];
  if (replaceK != null) { const old = new Set(D.plots[replaceK]?.eps || []); D.eps = D.eps.filter((e) => !old.has(e.id)); }
  let pos = at == null ? D.eps.length : Math.min(at, D.eps.length);
  const ids = [];
  for (const E of plan.eps) {
    const id = sid(); ids.push(id);
    const name = String(E.title || '').replace(/^\s*EP\s*\d+\s*[:：.\-–]?\s*/i, '').trim();
    D.eps.splice(pos++, 0, { id, title: `EP 0${name ? ` ${name}` : ''}`, scenes: E.scenes.map((S) => ({ id: sid(), title: S.title, subs: S.subs.map((B) => ({ id: sid(), title: B.title, note: B.note, ...(B.amb ? { amb: { text: B.amb } } : {}), lines: B.lines.map((L) => {
      let c = '';
      if (/^(บรรยาย|ผู้บรรยาย|narrator)$/i.test(L.speaker)) c = '_nar';
      else if (L.speaker) { let x = findC(L.speaker); if (!x) { x = { id: sid(), name: L.speaker, voice: '', detail: '' }; D.cast.push(x); } c = x.id; }
      const see = (L.see || []).map((n) => { let x = findC(n); if (!x) { x = { id: sid(), name: n, voice: '', detail: '' }; D.cast.push(x); } return x.id; });
      return { id: sid(), c, tone: L.tone, text: L.text, done: false, ok: false, ...(see.length ? { see } : {}), ...(L.sfx ? { sfx: L.sfx } : {}) };
    }) })) })) });
  }
  if (plan.mode === 'narrate') { D.mode = 'narrate'; D.pov = plan.pov || 'first'; }
  if (replaceK != null && D.plots[replaceK]) Object.assign(D.plots[replaceK], { text: plotText, eps: ids, at: Date.now() });
  else D.plots.push({ id: sid(), text: plotText, eps: ids, at: Date.now() });
  scRenumber();
  return plan.eps.length;
}
// สถานะคลิปพูดของบรรทัดในฉากย่อยที่เปิดอยู่ (เช็กทุก 6 วิ ขณะยังไม่เสร็จ)
function scClipPoll(B, redraw) {
  clearTimeout(SC.clipT);
  const ids = B.lines.map((l) => l.clip?.job).filter(Boolean);
  if (!ids.length || !SCV?.admin) return;
  SC.clips = SC.clips || {};
  const need = ids.filter((id) => !SC.clips[id] || ['waiting', 'queued', 'running'].includes(SC.clips[id].status));
  if (!need.length) return;
  SC.clipT = setTimeout(async () => {
    if (!location.hash.includes('&ep=')) return;
    try { const x = await api(`api/comfy/jobs?ids=${need.join(',')}`); let changed = false; for (const j of x.items) { const o = SC.clips[j.id]; if (!o || o.status !== j.status) changed = true; SC.clips[j.id] = j; }
      const busy = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || [...document.querySelectorAll('#app video, #app audio')].some((m) => !m.paused);
      if (changed && !busy) redraw(); else scClipPoll(B, redraw);
    } catch { scClipPoll(B, redraw); }
  }, SC.clips && need.every((id) => SC.clips[id]) ? 6000 : 300);
}
async function scriptEdit(id, ep, sc, sub) {
  await scVoiceInit(); await dmLoad();
  if (!SC || String(SC.id) !== String(id)) {
    const it = await api(`api/plib/items/${encodeURIComponent(id)}`);
    const d = it.data || {};
    SC = { id: it.id, title: it.title, folderId: it.folder_id, data: { ...d, cast: Array.isArray(d.cast) ? d.cast : [], eps: Array.isArray(d.eps) && d.eps.length ? d.eps : [scNewEp(1)], plots: Array.isArray(d.plots) ? d.plots : [] }, undo: [], redo: [], base: null, ep: 0, sc: 0, sub: 0, filter: '', hideDone: false, status: 'saved', open: {} };
    SC.base = JSON.stringify(SC.data); DM.add = null;
    try { SC.plot = localStorage.getItem(`mr_plot_${SC.id}`) || ''; } catch {}
  }
  if (ep != null && ep !== '') { const n = Number(ep); if (SC.ep !== n) { SC.sc = 0; SC.sub = 0; } SC.ep = Math.max(0, Math.min(SC.data.eps.length - 1, n)); if (sc != null && sc !== '') { const E = SC.data.eps[SC.ep]; SC.sc = Math.max(0, Math.min((E.scenes || []).length - 1, Number(sc) || 0)); SC.sub = Math.max(0, Math.min((E.scenes?.[SC.sc]?.subs || []).length - 1, Number(sub) || 0)); } return drawScriptEp(); }
  drawScriptHome();
}
const scMove = (arr, i) => { if (i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; };
const scSure = (b, msg) => { if (b.dataset.sure === '1') return true; b.dataset.orig = b.textContent; b.dataset.sure = '1'; b.textContent = msg || 'ยืนยัน?'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = b.dataset.orig; } }, 3000); return false; };
const scHead = (back, label) => `${topbar('🎙️ บทละคร', back)}<main>${PS_TABS('script')}
  <a class="btn ghost sm" href="#${back}" style="align-self:flex-start;text-decoration:none">← ${label}</a>
  <div style="display:flex;gap:6px;align-items:center"><input id="sctt" type="text" maxlength="120" value="${esc(SC.title)}" style="flex:1;font-weight:700"><button type="button" class="btn sm" id="scsave">💾 บันทึก</button></div>
  <div class="row between" style="gap:6px"><div style="display:flex;gap:6px"><button type="button" class="btn ghost sm" id="scundo" ${SC.undo.length || JSON.stringify(SC.data) !== SC.base ? '' : 'disabled'}>↩️ ย้อนกลับ</button><button type="button" class="btn ghost sm" id="scredo" ${SC.redo.length ? '' : 'disabled'}>↪️ ทำซ้ำ</button></div><span id="scst" class="muted" style="font-size:12px"></span></div>`;
function scBindHead() {
  $('#sctt').oninput = (e) => { SC.title = e.target.value; scSave(); };
  $('#scundo').onclick = () => scHist(-1); $('#scredo').onclick = () => scHist(1);
  $('#scsave').onclick = async () => { await scSave(true); if (SC.status === 'saved') toast('บันทึกแล้ว'); };
  scStatus();
}
// ===== 🏞️ ฉากจากบท: AI อ่านบท → เสนอสถานที่/มุมที่ต้องมีภาพฉาก → ตรวจ/แก้ → อนุมัติ = ส่งเข้า ComfyUI + เก็บเข้าคลังฉากเอง =====
// ฉากย่อยได้ "แนะนำ" (locWant) ไว้ · พี่ยังเลือกภาพฉากอื่นในคลังได้เสมอ (ช่องภาพฉากใน 🎨 สไตล์ฉาก)
const LP = { busy: false, open: false, count: 2, jobs: {} };
const LP_STYLE = 'Empty location plate, absolutely no people anywhere (no blurred or background people, no silhouettes), no text, no logos. Photorealistic cinematic still for a Thai drama, vertical 9:16, natural lens, realistic materials, subtle film grain.';
function lpSubs(D) { const out = []; (D.eps || []).forEach((e, ei) => (e.scenes || []).forEach((sc, si) => (sc.subs || []).forEach((b, bi) => out.push({ b, sc, label: `EP${ei + 1} · ${sc.title || `ฉาก ${si + 1}`} · ${b.title || `ฉากย่อย ${bi + 1}`}` })))); return out; }
const lpLib = (slug) => (DM.locs || []).find((m) => m.slug === slug);
function lpHtml(D) {
  const P = D.locPlan; const subs = lpSubs(D); const byId = Object.fromEntries(subs.map((x) => [x.b.id, x]));
  const noLoc = subs.filter((x) => !x.b.loc).length;
  const sum = P ? `${P.items.length} ฉาก · ฉากย่อยที่ยังไม่มีภาพฉาก ${noLoc}/${subs.length}` : 'AI อ่านบทแล้วเสนอฉากที่ต้องสร้าง';
  let body;
  if (!P) body = `<span class="muted" style="font-size:13px">AI อ่านทุก EP แล้วรวมสถานที่ที่ใช้ซ้ำ แยกมุมเมื่อในที่เดียวกันมีหลายจุด เขียนพรอมต์ภาพฉากเปล่า (ไม่มีคน) ให้ตรวจแก้ก่อน · ใช้ฉากในคลังเดิมได้ · ใช้ Gemini ~0.3 บาท/ครั้ง</span>
    <button type="button" class="btn" id="lpgo" ${LP.busy ? 'disabled' : ''}>${LP.busy ? 'AI กำลังอ่านบท… (10–30 วิ)' : '✨ ให้ AI แนะนำฉากจากบท'}</button>`;
  else {
    const on = P.items.filter((x) => x.on && !x.reuse && x.prompt.trim());
    const miss = subs.filter((x) => !P.items.some((it) => it.uses.includes(x.b.id)));
    body = `${miss.length ? `<span style="font-size:13px;color:var(--warn)">ฉากย่อยที่ยังไม่มีฉากในแผน ${miss.length}: ${miss.slice(0, 4).map((x) => esc(x.label)).join(' · ')}${miss.length > 4 ? ' …' : ''}</span>` : ''}
      ${P.items.map((it, i) => { const lib = lpLib(it.slug); const jobs = (it.jobs || []).map((id) => LP.jobs[id]).filter(Boolean);
        const run = jobs.filter((j) => ['waiting', 'queued', 'running'].includes(j.status)).length;
        return `<div class="lp-it${it.on ? '' : ' off'}">
        <div class="row between" style="gap:8px"><label class="lp-chk"><input type="checkbox" data-lpon="${i}" ${it.on ? 'checked' : ''} ${it.reuse ? 'disabled' : ''}> <b>${esc(it.name || it.slug)}</b></label><button type="button" class="btn ghost sm" data-lpdel="${i}" aria-label="ลบฉาก ${esc(it.name)}">ลบ</button></div>
        <div class="grid2"><label class="f">ชื่อ<input type="text" maxlength="60" data-lpn="${i}" value="${esc(it.name)}"></label><label class="f">ชื่ออังกฤษ (คลังฉาก)<input type="text" maxlength="20" data-lps="${i}" value="${esc(it.slug)}" autocapitalize="off" spellcheck="false" ${it.reuse ? 'disabled' : ''}></label></div>
        <span class="muted lp-uses">${it.uses.length ? `ใช้กับ ${it.uses.length} ฉากย่อย: ${it.uses.map((k) => esc(byId[k]?.label || k)).slice(0, 3).join(' · ')}${it.uses.length > 3 ? ' …' : ''}` : 'ยังไม่ผูกกับฉากย่อย'}</span>
        ${it.reuse ? '<span class="muted" style="font-size:13px">ใช้ฉากที่มีอยู่ในคลัง ไม่ต้องสร้างใหม่</span>' : `<textarea class="ig-ta" rows="4" maxlength="800" data-lpp="${i}" aria-label="พรอมต์ภาพฉาก ${esc(it.name)}">${esc(it.prompt)}</textarea>`}
        ${run ? `<span class="muted" style="font-size:13px">กำลังสร้าง ${run} งาน…</span>` : ''}
        ${lib?.imgs.length ? `<span class="muted" style="font-size:12px">ภาพในคลัง (แตะภาพ = ใช้กับฉากย่อยที่แนะนำทั้งหมด)</span><div class="lp-th">${lib.imgs.map((im) => { const used = it.uses.length && it.uses.every((k) => byId[k]?.b.loc?.slug === it.slug && byId[k]?.b.loc?.id === im.id); return `<button type="button" data-lpuse="${i}|${im.id}" aria-pressed="${used}" aria-label="ใช้ภาพนี้กับ ${it.uses.length} ฉากย่อย"><img src="${im.url}" alt="" loading="lazy"></button>`; }).join('')}</div>` : ''}
        ${!lib?.imgs.length && jobs.some((j) => j.outputs?.length) ? `<span class="muted" style="font-size:12px">ผลที่สร้างแล้ว (กด ⭐ เพื่อเก็บเข้าคลัง)</span><div class="lp-th">${jobs.flatMap((j) => j.outputs.filter((o) => o.kind === 'image').map((o) => `<span class="lp-k"><img src="api/comfy/out/${j.id}/${o.f}" alt="" loading="lazy"><button type="button" class="btn sm" data-lpkeep="${i}|${j.id}|${o.f}">⭐</button></span>`)).join('')}</div>` : ''}
      </div>`; }).join('')}
      <div class="lp-foot"><span class="muted" style="font-size:13px">ภาพต่อฉาก</span><div class="chips">${[1, 2, 3, 4].map((n) => `<button type="button" class="chip" data-lpc="${n}" aria-pressed="${LP.count === n}">${n}</button>`).join('')}</div></div>
      <button type="button" class="btn" id="lpsend" ${on.length ? '' : 'disabled'}>อนุมัติ ส่งสร้าง ${on.length * LP.count} ภาพ (${on.length} ฉาก)</button>
      <div class="grid2"><button type="button" class="btn ghost sm" id="lpadd">+ เพิ่มฉากเอง</button><button type="button" class="btn ghost sm" id="lpref">🔄 เช็กผล</button></div>
      <button type="button" class="btn ghost sm" id="lpgo" ${LP.busy ? 'disabled' : ''}>${LP.busy ? 'AI กำลังอ่านบท…' : '✨ ให้ AI แนะนำใหม่ (แทนแผนนี้)'}</button>
      <span class="muted" style="font-size:12px">ส่งพรอมต์ตามที่แก้ทุกตัวอักษร + ต่อท้ายสไตล์ภาพฉาก · ภาพที่ได้เข้าคลังฉากเอง · เลือกภาพฉากอื่นได้ที่ 🎨 สไตล์ฉาก ของแต่ละฉากย่อย</span>`;
  }
  return `<details class="card lp" id="lpbox" ${LP.open || !P ? '' : ''}${LP.open ? ' open' : ''}><summary><b>🏞️ ฉากจากบท</b> <span class="muted">${sum}</span></summary>${body}</details>`;
}
async function lpJobs(D) {
  const ids = (D.locPlan?.items || []).flatMap((it) => it.jobs || []).filter((id) => /^[\w-]{4,40}$/.test(id));
  if (!ids.length) return; try { for (let i = 0; i < ids.length; i += 90) { const r = await api(`api/comfy/jobs?ids=${ids.slice(i, i + 90).join(',')}`); for (const j of r.items || []) LP.jobs[j.id] = j; } } catch {}
}
function lpBind(D, ch, redraw) {
  const box = $('#lpbox'); if (!box) return;
  // toggle ยิงทุกครั้งที่วาดกล่องแบบเปิด → ทำงานเฉพาะตอนสถานะเปลี่ยนจริง (กันวาดซ้ำวนไม่จบ)
  box.ontoggle = () => { if (box.open === LP.open) return; LP.open = box.open; if (box.open && D.locPlan?.items.some((x) => x.jobs?.length)) lpJobs(D).then(() => { if (LP.open && $('#lpbox')) redraw(); }); };
  const P = D.locPlan; const it = (i) => P.items[Number(i)];
  $('#lpgo')?.addEventListener('click', async (e) => {
    const b = e.currentTarget; if (P && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้ง: ให้ AI วางแผนใหม่ (แผนเดิมหาย)'; return; }
    LP.busy = true; LP.open = true; redraw();
    try {
      await dmLoad(true);
      const body = { code: D.code || '', title: SC.title, plot: (D.plots || []).map((x) => x.text).join('\n').slice(0, 1500), existing: (DM.locs || []).map((m) => ({ slug: m.slug, name: m.name })),
        eps: (D.eps || []).map((e2) => ({ title: e2.title, scenes: (e2.scenes || []).map((sc) => ({ title: sc.title, subs: (sc.subs || []).map((x) => ({ key: x.id, title: x.title, plan: x.plan?.text || '', lines: (x.lines || []).slice(0, 6).map((l) => l.text) })) })) })) };
      const r = await api('api/prompts/loc-plan', { method: 'POST', body });
      D.locPlan = { at: Date.now(), style: r.style || LP_STYLE, items: r.items.map((x) => ({ ...x, on: !x.reuse, jobs: [] })) }; ch();
      toast(`AI เสนอ ${r.items.length} ฉาก${r.missing?.length ? ` · ยังขาด ${r.missing.length} ฉากย่อย` : ''} · ตรวจแก้แล้วกดอนุมัติ`);
    } catch (er) { toast(er.message); }
    LP.busy = false; redraw();
  });
  if (!P) return;
  app.querySelectorAll('[data-lpon]').forEach((x) => x.onchange = () => { it(x.dataset.lpon).on = x.checked; ch(); redraw(); });
  app.querySelectorAll('[data-lpn]').forEach((x) => x.oninput = () => { it(x.dataset.lpn).name = x.value; ch(); });
  app.querySelectorAll('[data-lps]').forEach((x) => x.onchange = () => { const v = x.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '').slice(0, 20); if (!/^[a-z0-9]/.test(v)) { x.value = it(x.dataset.lps).slug; return toast('ชื่ออังกฤษใช้ a-z 0-9 และ - เช่น uncle-pub'); } x.value = v; it(x.dataset.lps).slug = v; ch(); });
  app.querySelectorAll('[data-lpp]').forEach((x) => x.oninput = () => { it(x.dataset.lpp).prompt = x.value; ch(); });
  app.querySelectorAll('[data-lpc]').forEach((x) => x.onclick = () => { LP.count = Number(x.dataset.lpc); redraw(); });
  app.querySelectorAll('[data-lpdel]').forEach((x) => x.onclick = () => { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'ยืนยันลบ'; return; } P.items.splice(Number(x.dataset.lpdel), 1); ch(); redraw(); });
  $('#lpadd').onclick = () => { P.items.push({ slug: `${(D.code || 'loc').slice(0, 10)}-new${P.items.length + 1}`.slice(0, 20), name: 'ฉากใหม่', uses: [], reuse: false, prompt: '', on: true, jobs: [] }); ch(); redraw(); };
  $('#lpref').onclick = async () => { await Promise.all([dmLoad(true), lpJobs(D)]); redraw(); };
  app.querySelectorAll('[data-lpuse]').forEach((x) => x.onclick = () => {
    const [i, id] = x.dataset.lpuse.split('|'); const p = it(i); if (!p.uses.length) return toast('ฉากนี้ยังไม่ผูกกับฉากย่อย');
    const subs = lpSubs(D).filter((s2) => p.uses.includes(s2.b.id)); subs.forEach((s2) => { s2.b.loc = { slug: p.slug, id }; s2.b.locWant = p.slug; });
    ch(); redraw(); toast(`ใช้ภาพนี้กับ ${subs.length} ฉากย่อยแล้ว · เปลี่ยนรายฉากย่อยได้ที่ 🎨 สไตล์ฉาก`);
  });
  app.querySelectorAll('[data-lpkeep]').forEach((x) => x.onclick = async () => {
    const [i, jid, f] = x.dataset.lpkeep.split('|'); const p = it(i); x.disabled = true;
    try { await api(`api/drama/locs/${p.slug}/imgs`, { method: 'POST', body: { job: jid, f, name: p.name } }); await dmLoad(true); toast(`เก็บเข้าคลังฉาก ${p.slug} แล้ว`); redraw(); } catch (er) { x.disabled = false; toast(er.message); }
  });
  $('#lpsend').onclick = async (e) => {
    const b = e.currentTarget; const list = P.items.filter((x) => x.on && !x.reuse && x.prompt.trim());
    if (!list.length) return;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `แตะอีกครั้ง: ส่ง ${list.length} ฉาก × ${LP.count} ภาพ เข้า ComfyUI`; return; }
    b.disabled = true; let ok = 0;
    for (const p of list) {
      if (!/^[a-z0-9][a-z0-9-]{0,19}$/.test(p.slug)) { toast(`ชื่ออังกฤษของ "${p.name}" ไม่ถูกต้อง`); continue; }
      try {
        const fd = new FormData();
        fd.append('data', JSON.stringify({ prompts: [{ text: `${p.prompt.trim()}\n${P.style || LP_STYLE}`, label: `${SC.title} · ${p.name}`.slice(0, 80), hint: p.slug }], ratio: '9:16', count: LP.count, keep: { t: 'loc', slug: p.slug, name: p.name } }));
        const r = await api('api/comfy/imagine', { method: 'POST', body: fd });
        p.jobs = [...(p.jobs || []), ...(r.jobs || []).map((j) => j.id)]; p.on = false; ok++;
        lpSubs(D).filter((s2) => p.uses.includes(s2.b.id)).forEach((s2) => { s2.b.locWant = p.slug; });
      } catch (er) { toast(er.message); }
    }
    ch(); await lpJobs(D); redraw(); if (ok) toast(`ส่ง ${ok} ฉากเข้า ComfyUI แล้ว · เสร็จแล้วภาพเข้าคลังฉากเอง กด 🔄 เช็กผล`);
  };
}
// 🧭 ขั้นที่ 1 ของบทละคร: ตัวละครต้องมาจากคลัง (มีภาพแล้ว) ครบก่อนไปเขียน Storyboard/EP · โหมดเล่าเรื่องข้ามได้
const scCastGate = (D) => {
  if (!SCV?.admin || D.mode === 'narrate') return { ok: true, bad: [], strict: false };
  const bad = D.cast.filter((c) => !(dmLinked(c) && (DM.chars[dmSlug(c.slug)].poses || []).length));
  // บทที่สร้างก่อนปรับระบบ (ไม่มี flow: 2) แค่เตือน ไม่ล็อก จะได้ทำงานเดิมต่อได้
  const strict = D.flow === 2;
  return { ok: !strict || (D.cast.length > 0 && !bad.length), bad, strict };
};
function scPickHtml(D) {
  const have = new Set(D.cast.map((c) => dmSlug(c.slug)).filter(Boolean));
  const L = Object.values(DM.chars || {}).filter((ch) => (ch.poses || []).length).sort((a, b) => String(a.name || a.slug).localeCompare(String(b.name || b.slug), 'th'));
  return `<div class="card" style="gap:8px;padding:10px;background:var(--s2)"><div class="row between"><b>เลือกตัวละครจากคลัง (ทุกโฟลเดอร์ · ${L.length} ตัว)</b><button type="button" class="btn ghost sm" id="ccpickx">ปิด</button></div>
    ${L.length ? `<div class="tr-chars">${L.map((ch) => { const im = ch.poses.find((x) => x.id === ch.main) || ch.poses[0]; const on = have.has(ch.slug); return `<button type="button" class="tr-ch" data-ccpick="${esc(ch.slug)}" aria-pressed="${on}" ${on ? 'disabled' : ''}><img src="${im.url}" alt="" loading="lazy"><span>${esc(ch.name || ch.slug)}</span>${on ? '<small>อยู่ในบทแล้ว</small>' : ''}</button>`; }).join('')}</div>` : '<span class="muted" style="font-size:13px">คลังยังไม่มีตัวละครที่มีภาพ</span>'}
    <span class="muted" style="font-size:12px">ไม่มีตัวที่ต้องการ? สร้างในคลังก่อน (ออกแบบหน้าตา → สร้างภาพ → ⭐ เก็บเข้าคลัง) แล้วกลับมาเลือก</span>
    <a class="btn ghost sm" href="#prompts?tab=char" style="text-decoration:none;align-self:flex-start">+ ไปสร้างตัวละครในคลัง</a></div>`;
}
function drawScriptHome() {
  const D = SC.data; const y = window.scrollY; const gate = scCastGate(D);
  const cnt = (e) => { const ls = e.scenes.flatMap((s) => s.subs.flatMap((b) => b.lines)); return [ls.length, ls.filter((l) => l.done).length]; };
  app.innerHTML = `${scHead('prompts?tab=script', 'กลับรายการบท')}
    ${SCV?.admin ? `<ol class="bd-strip sb-steps" aria-label="ขั้นตอนบทละคร"><li class="on"><i></i><span>① ตัวละคร (${D.cast.length})</span></li><li class="${gate.ok && !gate.bad.length && D.cast.length ? 'on' : ''}"><i></i><span>② Storyboard + EP${gate.ok ? '' : ' 🔒'}</span></li></ol>` : ''}
    ${dmCard()}
    <section class="card" style="gap:8px"><div class="row between"><b>🧑 ตัวละคร & เสียงพากย์ (${D.cast.length})</b><button type="button" class="btn dark sm" id="ccadd">${SCV?.admin ? '+ เพิ่มจากคลัง' : '+ เพิ่ม'}</button></div>
      ${SCV?.admin && SC.pick ? scPickHtml(D) : ''}
      ${SCV?.admin && gate.bad.length ? `<span style="font-size:13px;color:var(--warn)">ยังไม่ได้ผูกกับตัวละครในคลัง (หรือยังไม่มีภาพ): ${gate.bad.map((c) => esc(c.name || 'ไม่มีชื่อ')).join(', ')} · เปิดการ์ดแล้วใส่ชื่ออังกฤษให้ตรงคลัง หรือลบแล้วเลือกจากคลัง</span>` : ''}
      ${D.cast.length ? '' : '<span class="muted" style="font-size:13px">เพิ่มตัวละครก่อน แล้วใส่ชื่อเสียง ElevenLabs กับนิสัย (AI ใช้นิสัยนี้ช่วยเขียนบท)</span>'}
      ${D.cast.map((c, i) => `<details class="card" data-cco="${c.id}" ${SC.open[c.id] ? 'open' : ''} style="padding:10px;gap:6px;background:var(--s2)">
        <summary style="cursor:pointer;display:flex;justify-content:space-between;gap:6px"><span><b data-ccn="${i}">${esc(c.name || 'ตัวละครใหม่')}</b>${c.role ? ` <span class="muted" style="font-size:12px" data-ccr="${i}">· ${esc(c.role)}</span>` : `<span data-ccr="${i}"></span>`} <span class="muted" style="font-size:12px" data-ccv="${i}">🎙️ ${esc(scCastVoice(c).voice || 'ยังไม่ใส่เสียง')}${scCastVoice(c).lib ? ' · คลัง' : ''}</span></span><span aria-hidden="true">▾</span></summary>
        ${dmLinked(c) ? `<span class="muted" style="font-size:12px">👤 ตัวละครในคลัง: ${esc(DM.chars[dmSlug(c.slug)].name || c.slug)} (${esc(dmSlug(c.slug))}) · ชื่อและบทบาทด้านล่างใช้เฉพาะเรื่องนี้</span>` : ''}
        <label class="f" style="font-size:13px">ชื่อในเรื่องนี้<input type="text" maxlength="40" data-cc="${i}" data-k="name" value="${esc(c.name)}" placeholder="ชื่อที่ใช้ในบท เช่น ต้น"></label>
        <label class="f" style="font-size:13px">รับบทเป็น<input type="text" maxlength="60" data-cc="${i}" data-k="role" value="${esc(c.role || '')}" placeholder="เช่น แฟนของริน, พระเอก, ลูกน้องจ่าพาก"></label>
        ${SCV?.enabled && SCV.voices?.length ? `<div style="display:flex;gap:6px"><select data-ccvs="${i}" style="flex:1;min-width:0"><option value="">— เลือกเสียง —</option>${scVoiceList(scCastVoice(c).voiceId).map((v) => `<option value="${v.id}"${scCastVoice(c).voiceId === v.id ? ' selected' : ''}>${esc(scVName(v))}</option>`).join('')}</select></div>
        <span class="muted" style="font-size:12px">${dmLinked(c) ? `🔗 เสียงประจำตัวละคร "${esc(DM.chars[dmSlug(c.slug)].name || c.slug)}" ในคลัง · เปลี่ยนที่นี่ = เปลี่ยนทุกบท ทุกเรื่อง` : 'ตัวละครนี้ยังไม่ผูกคลังตัวละคร · เสียงใช้เฉพาะบทนี้'}</span>
        ${scCastVoice(c).voiceId ? `<button type="button" class="btn ghost sm" data-vrc="${i}">🔁 ทำเสียง ${esc(c.name || 'ตัวละครนี้')} ใหม่ทุกบรรทัดในเรื่องนี้</button>` : ''}
        <div class="grid2"><button type="button" class="btn ghost sm" data-vpre="${i}">▶ ฟังตัวอย่าง</button><button type="button" class="btn ghost sm" data-vth="${i}">▶ ลองเสียงไทย</button></div>` : `<input type="text" maxlength="80" data-cc="${i}" data-k="voice" value="${esc(c.voice || '')}" placeholder="ชื่อเสียงใน ElevenLabs">`}
        ${SCV?.admin ? dmPoses(c, i) : ''}
        ${SCV?.enabled ? `<label class="f" style="font-size:13px">⏩ ความเร็วเสียง${spSel(`data-ccsp="${i}"`, c.speed, 'ตามทั้งเรื่อง')}</label>` : ''}
        <textarea rows="2" maxlength="300" data-cc="${i}" data-k="detail" placeholder="นิสัย/รายละเอียดในเรื่องนี้ เช่น อายุ 25 ใจดีแต่ปากแข็ง พูดสุภาพ">${esc(c.detail || '')}</textarea>
        <div class="grid2"><button type="button" class="btn ghost sm" data-ccup="${i}" ${i ? '' : 'disabled'}>⬆ เลื่อนขึ้น</button><button type="button" class="btn ghost sm" data-ccdel="${i}">ลบตัวละคร</button></div></details>`).join('')}
    </section>
    ${SCV?.admin ? lpHtml(D) : ''}
    ${SCV?.enabled ? `<section class="card" style="gap:6px;padding:10px"><b>🔊 ElevenLabs (${esc(SCV.model || 'eleven_v3')})</b>
      ${SCV.err ? `<span class="muted" style="font-size:13px">ดึงรายชื่อเสียงไม่สำเร็จ: ${esc(SCV.err)}</span>` : ''}
      ${SCV.sub ? `<span class="muted" style="font-size:13px">เครดิตใช้ไป ${Number(SCV.sub.used).toLocaleString()} / ${Number(SCV.sub.limit).toLocaleString()} ตัวอักษร</span>` : ''}
      <div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:13px">⏩ ความเร็วเสียงทั้งเรื่อง</span><div class="chips">${SP_OPTS.map((v) => `<button type="button" class="chip" data-stsp="${v}" aria-pressed="${Number(D.speed || 1) === v}">${v}x</button>`).join('')}</div></div>
      <span class="muted" style="font-size:12px">ปรับความเร็วได้ไม่จำกัด ไม่เสียเครดิต · ตั้งแยกต่อตัวละคร/ต่อบรรทัดได้</span>
      ${SCV?.enabled && scVoiceRedo(D).length ? `<button type="button" class="btn" id="vredo">🔁 สร้างเสียงใหม่ทั้งเรื่อง ${scVoiceRedo(D).length} บรรทัด (เสียงเก่า/แก้บท · ~${scVoiceRedo(D).reduce((a, L) => a + [...L.text].length, 0)} เครดิต)</button>` : ''}
      <label class="f" for="narv" style="font-size:13px">เสียงผู้บรรยาย<select id="narv"><option value="">— ไม่มี —</option>${scVoiceList(D.narrator?.voiceId).map((v) => `<option value="${v.id}"${D.narrator?.voiceId === v.id ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      ${scFree() ? '<span style="font-size:13px;color:#c80">แพ็กเกจฟรี: ใช้ได้เฉพาะเสียงไทยที่ออกแบบเอง/โคลนเอง · ห้ามใช้เชิงพาณิชย์</span>'
        : (SCV.voices || []).length ? '' : '<span style="font-size:13px;color:#c80">ยังไม่มีเสียงไทยในบัญชี · เพิ่มจาก "คลังเสียงไทย" หรือออกแบบเองด้านล่าง</span>'}
      <details class="card" id="desdet" ${SCD.open ? 'open' : ''} style="padding:10px;gap:6px;background:var(--s2)"><summary style="cursor:pointer"><b>🎨 ออกแบบเสียงไทยเอง</b></summary>
        <div class="chips">${[['female', 'หญิง'], ['male', 'ชาย']].map(([v, l]) => `<button type="button" class="chip" data-dsg="${v}" aria-pressed="${SCD.gender === v}">${l}</button>`).join('')}</div>
        <div class="chips">${[['child', 'เด็ก'], ['young', 'วัยรุ่น/หนุ่มสาว'], ['adult', 'วัยทำงาน'], ['old', 'สูงอายุ']].map(([v, l]) => `<button type="button" class="chip" data-dsa="${v}" aria-pressed="${SCD.age === v}">${l}</button>`).join('')}</div>
        <input type="text" id="dsdesc" maxlength="400" value="${esc(SCD.desc)}" placeholder="ลักษณะเสียง เช่น เสียงนุ่ม พูดช้า อบอุ่น / ห้าว กวนๆ (ไม่บังคับ)">
        <button type="button" class="btn sm" id="dsgo" ${SCD.busy ? 'disabled' : ''}>${SCD.busy ? 'กำลังสร้างตัวอย่าง… (10–40 วิ)' : '✨ สร้างตัวอย่างเสียง'}</button>
        ${SCD.previews ? `${SCD.previews.map((pv, i) => `<div style="display:flex;gap:6px;align-items:center"><span style="flex:1;font-size:14px">ตัวอย่าง ${i + 1}</span><button type="button" class="btn ghost sm" data-dsp="${i}">▶ ฟัง</button><button type="button" class="btn sm" data-dss="${i}">ใช้เสียงนี้</button></div>`).join('')}
        <input type="text" id="dsname" maxlength="60" value="${esc(SCD.name)}" placeholder="ตั้งชื่อเสียง เช่น บอย-ห้าว (ใช้ตอนบันทึก)">` : ''}
        <span class="muted" style="font-size:12px">ได้ตัวอย่าง 2–3 เสียง พูดไทยให้ฟัง · กด "ใช้เสียงนี้" แล้วเสียงจะขึ้นในดรอปดาวน์ตัวละคร · ใช้เครดิตเล็กน้อยต่อครั้ง</span></details>
      ${scFree() ? '' : `<details class="card" id="libdet" ${SCL.open ? 'open' : ''} style="padding:10px;gap:6px;background:var(--s2)"><summary style="cursor:pointer"><b>🔎 คลังเสียงไทย (Voice Library)</b></summary>
        <div class="chips">${[['', 'ทั้งหมด'], ['female', 'หญิง'], ['male', 'ชาย']].map(([v, l]) => `<button type="button" class="chip" data-lbg="${v}" aria-pressed="${SCL.gender === v}">${l}</button>`).join('')}</div>
        ${SCL.busy ? '<span class="muted" style="font-size:13px">กำลังโหลด…</span>' : SCL.list ? (SCL.list.length ? SCL.list.map((v, i) => `<div style="display:flex;gap:6px;align-items:center;border-top:1px solid var(--line, #8883);padding-top:6px"><div style="flex:1;min-width:0"><b style="font-size:14px">${esc(v.name)}</b> <span class="muted" style="font-size:12px">${esc([{ male: 'ชาย', female: 'หญิง' }[v.gender] || v.gender, v.age, v.accent].filter(Boolean).join(' · '))}</span>${v.desc ? `<br><span class="muted" style="font-size:12px">${esc(v.desc)}</span>` : ''}</div><button type="button" class="btn ghost sm" data-lbp="${i}" aria-label="ฟัง">▶</button><button type="button" class="btn sm" data-lba="${i}" ${SCV.voices?.some((x) => x.id === v.id) ? 'disabled' : ''}>${SCV.voices?.some((x) => x.id === v.id) ? 'มีแล้ว' : '+ เพิ่ม'}</button></div>`).join('') + (SCL.more ? '<button type="button" class="btn ghost sm" id="lbmore">โหลดเพิ่ม</button>' : '') : '<span class="muted" style="font-size:13px">ไม่พบเสียงไทย</span>') : ''}
        <span class="muted" style="font-size:12px">กด ▶ ฟังตัวอย่าง (ฟรี) · "+ เพิ่ม" แล้วเสียงจะขึ้นในดรอปดาวน์ของตัวละคร · เสียงจากคลังใช้ผ่าน API ได้เมื่อเป็นแพ็กเกจ Starter ขึ้นไป</span></details>`}
      <button type="button" class="chip" id="narmode" aria-pressed="${D.mode === 'narrate'}" style="align-self:flex-start">🕯️ โหมดเล่าเรื่อง: ทำภาพประกอบทุกบรรทัดบรรยาย</button>
      ${D.mode === 'narrate' ? '<span class="muted" style="font-size:12px">บรรทัดบรรยายจะมีพรอมต์ช็อต + ภาพ (+ ภาพเคลื่อนไหวถ้าตั้ง workflow) ในแท็บเขียนเรื่อง · ปิด = แบบเดิม (ภาพฉากซูมช้า)</span>' : ''}
      ${D.narrator?.voiceId ? `<label class="f" style="font-size:13px">ความเร็วผู้บรรยาย${spSel('id="narsp"', D.narrator.speed, 'ตามทั้งเรื่อง')}</label>` : ''}
      <button type="button" class="btn dark sm" id="zipall">⬇️ ดาวน์โหลดเสียงทั้งเรื่อง (ZIP)</button>
      <span class="muted" style="font-size:12px">ไฟล์เสียงเก็บ ${SCV.keepDays || 30} วันแล้วลบเอง</span></section>` : ''}
    ${!gate.ok ? `<section class="card" style="gap:6px"><b>🔒 ② Storyboard + EP</b><span class="muted" style="font-size:13px">${D.cast.length ? 'ผูกตัวละครทุกตัวกับคลัง (มีภาพแล้ว) ให้ครบก่อน' : 'เพิ่มตัวละครจากคลังอย่างน้อย 1 ตัวก่อน'} แล้วจึงเขียน Storyboard / แก้ EP ได้ · โหมดเล่าเรื่อง (ผู้บรรยายอย่างเดียว) ข้ามขั้นนี้ได้</span></section>` : ''}
    ${!gate.ok ? '' : (() => { const P = D.plots || []; const epNo = (id) => D.eps.findIndex((e) => e.id === id) + 1; const hasStory = D.eps.some((e) => e.scenes.some((x) => x.subs.some((b) => b.lines.length)));
      return `<details class="card" id="pldet" ${SC.planOpen ? 'open' : ''} style="gap:8px"><summary style="cursor:pointer"><b>📚 พล็อตเรื่อง → Storyboard (AI)${P.length ? ` · ${P.length} พล็อต` : ''}</b></summary>
      ${P.map((x, k) => { const ns = x.eps.map(epNo).filter((n) => n > 0); return `<details class="card" data-plopen="${k}" ${SC.plOpenK?.[k] ? 'open' : ''} style="padding:10px;gap:6px;background:var(--s2)"><summary style="cursor:pointer"><b>พล็อต ${k + 1}</b> <span class="muted" style="font-size:12px">${ns.length ? `EP ${Math.min(...ns)}${ns.length > 1 ? `–${Math.max(...ns)}` : ''}` : 'EP ถูกลบแล้ว'}</span></summary><textarea rows="5" maxlength="4000" data-plx="${k}">${esc(x.text || '')}</textarea><span class="muted" style="font-size:12px">แก้ข้อความแล้วกดสร้างใหม่ได้ · AI ใช้พล็อตนี้เป็นความจำตอนเขียนพล็อตถัดไป</span>
        <button type="button" class="btn sm" data-plre="${k}">✨ สร้าง Storyboard ใหม่จากพล็อตนี้ (แทน EP เดิม)</button>
        <div class="grid2"><button type="button" class="btn ghost sm" data-pldel="${k}">ลบพล็อต (เก็บ EP)</button><button type="button" class="btn ghost sm" data-pldelall="${k}">ลบพล็อต + EP</button></div></details>`; }).join('')}
      <b style="font-size:14px">${P.length || hasStory ? `+ พล็อต ${P.length + 1} (ต่อเนื่องจากเรื่องเดิม · เริ่ม EP ${D.eps.length + (hasStory ? 1 : 0) || 1})` : 'พล็อตแรก'}</b>
      <textarea id="plplot" rows="6" maxlength="4000" placeholder="${P.length || hasStory ? 'เล่าว่าเรื่องจะไปต่ออย่างไร เช่น Ann เริ่มสงสัยว่า Tom ปิดบังอะไรบางอย่าง…' : 'เล่าพล็อตย่อ เช่น Ann พนักงานออฟฟิศกลับดึก เจอ Tom รุ่นพี่ที่แอบชอบ…'}">${esc(SC.plot || '')}</textarea>
      <span class="muted" style="font-size:12px">${P.length || hasStory ? 'AI จะอ่านพล็อตเดิม + EP ที่ทำไปแล้ว + บทท้ายสุด เพื่อให้ต่อเนื่อง ตัวละครและนิสัยเดิม' : 'ใช้ตัวละครและนิสัยด้านบน (ไม่มีก็ได้ AI สร้างให้)'}</span>
      <div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:13px">จำนวน EP</span><div class="chips">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="chip" data-ple="${n}" aria-pressed="${(SC.pl?.eps || 1) === n}">${n}</button>`).join('')}</div></div>
      <div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:13px">ฉากต่อ EP</span><div class="chips">${[[0, 'AI เลือก'], [2, '2'], [3, '3'], [4, '4'], [6, '6']].map(([n, l]) => `<button type="button" class="chip" data-pls="${n}" aria-pressed="${(SC.pl?.scenes || 0) === n}">${l}</button>`).join('')}</div></div>
      <div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:13px">ความยาวบท</span><div class="chips">${[['short', 'สั้น'], ['medium', 'กลาง'], ['long', 'ยาว']].map(([v, l]) => `<button type="button" class="chip" data-pll="${v}" aria-pressed="${(SC.pl?.len || 'medium') === v}">${l}</button>`).join('')}</div></div>
      <div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:13px">แบบเรื่อง</span><div class="chips">${[['drama', 'ละครมีบทพูด'], ['narrate', 'เล่าเรื่อง (ไม่มีบทพูด)']].map(([v, l]) => `<button type="button" class="chip" data-plm="${v}" aria-pressed="${(SC.pl?.mode || 'drama') === v}">${l}</button>`).join('')}</div></div>
      ${SC.pl?.mode === 'narrate' ? `<div class="row between" style="gap:6px;flex-wrap:wrap"><span style="font-size:13px">มุมเล่า</span><div class="chips">${[['first', 'ผมเล่าเอง'], ['third', 'คนนอกเล่า']].map(([v, l]) => `<button type="button" class="chip" data-plp="${v}" aria-pressed="${(SC.pl?.pov || 'first') === v}">${l}</button>`).join('')}</div></div>
      <span class="muted" style="font-size:12px">ทุกบรรทัดเป็นเสียงผู้บรรยาย (เลือก "เสียงผู้บรรยาย" ด้านบน) · AI ใส่ภาพประกอบ เสียงบรรยากาศของฉาก และเสียงเฉพาะจุดให้</span>`
      : '<button type="button" class="chip" id="plnar" aria-pressed="${!!SC.pl?.narrator}">มีผู้บรรยาย</button>'.replace('${!!SC.pl?.narrator}', String(!!SC.pl?.narrator))}
      <button type="button" class="btn" id="plgo">${SC.planBusy ? 'AI กำลังเขียน Storyboard… (30–90 วิ)' : (P.length || hasStory ? 'สร้าง EP ต่อ' : 'สร้าง Storyboard')}</button>
      <span class="muted" style="font-size:12px">ผลจะถูกเพิ่มเป็น EP ใหม่ต่อท้าย บททุกบรรทัดเป็น "ร่าง" รอพี่ตรวจและกดอนุมัติ</span></details>`; })()}
    ${gate.ok ? `
    <div class="row between"><h2>ตอน (EP)</h2><button type="button" class="btn dark sm" id="epadd">+ EP</button></div>
    <div class="list">${D.eps.map((e, i) => { const [n, d] = cnt(e); return `<div style="display:flex;gap:6px;align-items:center"><a href="#prompts?tab=script&id=${SC.id}&ep=${i}" style="flex:1"><span><b>${esc(e.title)}</b><br><span class="muted">${e.scenes.length} ฉาก · บท ${n} · สร้างเสียงแล้ว ${d}</span></span><span aria-hidden="true">›</span></a><button type="button" class="btn ghost sm" data-epup="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">⬆</button><button type="button" class="btn ghost sm" data-epdel="${i}" aria-label="ลบ">✕</button></div>`; }).join('')}</div>` : ''}
  </main>${nav('profile')}`;
  window.scrollTo(0, y); scBindHead();
  const redraw = () => drawScriptHome(); const ch = () => scSave();
  // ทำเสียงตัวละครนี้ใหม่ทั้งเรื่อง (ใช้เมื่อเสียงเก่าตรวจไม่เจอ เช่น เสียงที่สร้างก่อนระบบจำชื่อเสียง)
  app.querySelectorAll('[data-vrc]').forEach((b) => b.onclick = () => {
    const c = D.cast[Number(b.dataset.vrc)]; const ids = new Set(D.cast.filter((x) => x.id === c.id || (c.slug && x.slug && dmSlug(x.slug) === dmSlug(c.slug))).map((x) => x.id));
    const ls = []; for (const E of D.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) if (ids.has(L.c) && L.ok && String(L.text || '').trim()) ls.push(L);
    if (!ls.length) return toast('ตัวละครนี้ยังไม่มีบรรทัดที่อนุมัติแล้ว');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `แตะอีกครั้ง: ทำใหม่ ${ls.length} บรรทัด (~${ls.reduce((a, L) => a + [...L.text].length, 0)} เครดิต)`; return; }
    b.disabled = true; ls.forEach((L) => { if (L.audio) L.stale = true; L.done = false; }); scGen(ls, redraw);
  });
  const vr = $('#vredo'); if (vr) vr.onclick = () => { if (vr.dataset.sure !== '1') { vr.dataset.sure = '1'; vr.textContent = 'แตะอีกครั้งเพื่อยืนยัน (ใช้เครดิต ElevenLabs)'; return; } vr.disabled = true; scGen(scVoiceRedo(D), redraw); };
  dmBindCard(D, ch, redraw); dmBindPoses(D, redraw); if (SCV?.admin) lpBind(D, ch, redraw);
  app.querySelectorAll('[data-cco]').forEach((d) => d.ontoggle = () => { SC.open[d.dataset.cco] = d.open; });
  app.querySelectorAll('[data-cc]').forEach((e) => e.oninput = () => { const i = e.dataset.cc; D.cast[Number(i)][e.dataset.k] = e.value; ch();
    if (e.dataset.k === 'name') { const t = app.querySelector(`[data-ccn="${i}"]`); if (t) t.textContent = e.value || 'ตัวละครใหม่'; }
    if (e.dataset.k === 'role') { const t = app.querySelector(`[data-ccr="${i}"]`); if (t) { t.className = 'muted'; t.style.fontSize = '12px'; t.textContent = e.value ? ` · ${e.value}` : ''; } }
    if (e.dataset.k === 'voice') { const t = app.querySelector(`[data-ccv="${i}"]`); if (t) t.textContent = `🎙️ ${e.value || 'ยังไม่ใส่เสียง'}`; } });
  if (SCV?.admin) {
    $('#ccadd').onclick = () => { SC.pick = !SC.pick; redraw(); };
    const px = $('#ccpickx'); if (px) px.onclick = () => { SC.pick = false; redraw(); };
    app.querySelectorAll('[data-ccpick]').forEach((b) => b.onclick = () => { const lc = DM.chars[b.dataset.ccpick]; if (!lc) return; const pf = lc.profile || {};
      D.cast.push({ id: sid(), name: lc.name || lc.slug, slug: lc.slug, voice: '', detail: [pf.traits, pf.speech].filter(Boolean).join(' · ').slice(0, 300) }); ch(); redraw(); toast(`เพิ่ม ${lc.name || lc.slug} แล้ว`); });
  } else $('#ccadd').onclick = () => { const c = { id: sid(), name: '', voice: '', detail: '' }; D.cast.push(c); SC.open[c.id] = true; ch(); redraw(); setTimeout(() => app.querySelector(`[data-cc="${D.cast.length - 1}"][data-k="name"]`)?.focus(), 30); };
  app.querySelectorAll('[data-ccup]').forEach((b) => b.onclick = () => { scMove(D.cast, Number(b.dataset.ccup)); ch(); redraw(); });
  app.querySelectorAll('[data-ccdel]').forEach((b) => b.onclick = () => { const c = D.cast[Number(b.dataset.ccdel)]; const used = D.eps.some((e) => e.scenes.some((s) => s.subs.some((x) => x.lines.some((l) => l.c === c.id)))); if (!scSure(b, used ? 'มีบทใช้อยู่ แตะอีกครั้ง' : 'แตะอีกครั้งเพื่อลบ')) return; D.cast.splice(Number(b.dataset.ccdel), 1); if (SC.filter === c.id) SC.filter = ''; ch(); redraw(); });
  const epa = $('#epadd'); if (epa) epa.onclick = () => { D.eps.push(scNewEp(D.eps.length + 1)); ch(); go(`prompts?tab=script&id=${SC.id}&ep=${D.eps.length - 1}`); };
  app.querySelectorAll('[data-ccvs]').forEach((e) => e.onchange = async () => { const c = D.cast[Number(e.dataset.ccvs)];
    const nm = e.value ? e.selectedOptions[0].textContent.replace(/ \((โคลน|ออกแบบเอง|ค่าเริ่มต้น)\)$/, '') : '';
    if (dmLinked(c)) { // ตั้งที่คลังตัวละคร: ทุกบทที่ใช้ตัวละครนี้เปลี่ยนตาม
      const sl = dmSlug(c.slug);
      try { const r = await api(`api/drama/chars/${sl}/profile`, { method: 'PUT', body: { voiceId: e.value, voiceName: nm } }); DM.chars[sl] = r.char; } catch (er) { return toast(er.message); }
      for (const x of D.cast) if (x.slug && dmSlug(x.slug) === sl) { x.voiceId = e.value; x.voice = nm; scVoiceChanged(D, x.id, e.value); }
      if (e.value) toast(`บันทึกเป็นเสียงประจำตัวละคร ${DM.chars[sl].name || sl} แล้ว · ใช้กับทุกเรื่อง`);
    }
    c.voiceId = e.value; scVoiceChanged(D, c.id, e.value); c.voice = e.value ? e.selectedOptions[0].textContent.replace(/ \((โคลน|ออกแบบเอง|ค่าเริ่มต้น)\)$/, '') : ''; ch(); const t = app.querySelector(`[data-ccv="${e.dataset.ccvs}"]`); if (t) t.textContent = `🎙️ ${c.voice || 'ยังไม่ใส่เสียง'}`; });
  // ฟังตัวอย่างเสียง: เสียงตัวอย่างของ ElevenLabs (ฟรี) / ประโยคไทยสั้นๆ (สร้างครั้งเดียวต่อเสียง)
  const play = (u) => { try { SC.player?.pause(); } catch {} SC.player = new Audio(u); SC.player.play().catch(() => toast('เล่นเสียงไม่ได้')); };
  const vOf = (i) => scCastVoice(D.cast[Number(i)]).voiceId;
  app.querySelectorAll('[data-vpre]').forEach((b) => b.onclick = () => { const id = vOf(b.dataset.vpre); if (!id) return toast('เลือกเสียงในดรอปดาวน์ก่อน'); const v = SCV.voices.find((x) => x.id === id); if (!v?.preview) return toast('เสียงนี้ไม่มีตัวอย่าง ลองกด "ลองเสียงไทย"'); play(v.preview); });
  app.querySelectorAll('[data-vth]').forEach((b) => b.onclick = async () => { const id = vOf(b.dataset.vth); if (!id) return toast('เลือกเสียงในดรอปดาวน์ก่อน'); b.disabled = true; const t = b.textContent; b.textContent = '…';
    try { const x = await api('api/script-voice/sample', { method: 'POST', body: { voiceId: id } }); play(x.url); } catch (e) { toast(e.message); } b.disabled = false; b.textContent = t; });
  const dd = $('#desdet'); if (dd) dd.ontoggle = () => { SCD.open = dd.open; };
  app.querySelectorAll('[data-dsg]').forEach((b) => b.onclick = () => { SCD.gender = b.dataset.dsg; redraw(); });
  app.querySelectorAll('[data-dsa]').forEach((b) => b.onclick = () => { SCD.age = b.dataset.dsa; redraw(); });
  const dsd = $('#dsdesc'); if (dsd) dsd.oninput = () => { SCD.desc = dsd.value; };
  const dsn = $('#dsname'); if (dsn) dsn.oninput = () => { SCD.name = dsn.value; };
  const dsg = $('#dsgo'); if (dsg) dsg.onclick = async () => { SCD.busy = true; redraw();
    try { const x = await api('api/script-voice/design', { method: 'POST', body: { gender: SCD.gender, age: SCD.age, desc: SCD.desc } }); SCD.previews = x.previews; SCD.fullDesc = x.desc; } catch (e) { toast(e.message); }
    SCD.busy = false; redraw(); };
  app.querySelectorAll('[data-dsp]').forEach((b) => b.onclick = () => play(SCD.previews[Number(b.dataset.dsp)].url));
  app.querySelectorAll('[data-dss]').forEach((b) => b.onclick = async () => { const pv = SCD.previews[Number(b.dataset.dss)];
    const name = (SCD.name || '').trim() || `ไทย-${{ female: 'หญิง', male: 'ชาย' }[SCD.gender]}-${{ child: 'เด็ก', young: 'วัยรุ่น', adult: 'ผู้ใหญ่', old: 'สูงอายุ' }[SCD.age]}-${Date.now().toString(36).slice(-3)}`;
    b.disabled = true; b.textContent = '…';
    try { await api('api/script-voice/design/save', { method: 'POST', body: { gid: pv.gid, name, desc: SCD.fullDesc } }); SCD.previews = null; SCD.name = ''; SCV = null; await scVoiceInit(); toast(`บันทึกเสียง "${name}" แล้ว · เลือกได้ในดรอปดาวน์ตัวละคร`); redraw(); }
    catch (e) { toast(e.message); b.disabled = false; b.textContent = 'ใช้เสียงนี้'; } });
  const loadLib = async (more) => { SCL.busy = !more; if (!more) { SCL.list = null; SCL.page = 0; } redraw();
    try { const x = await api(`api/script-voice/library?gender=${SCL.gender}&page=${SCL.page}`); SCL.list = [...(more ? SCL.list || [] : []), ...x.voices]; SCL.more = x.more; } catch (e) { toast(e.message); SCL.list = SCL.list || []; }
    SCL.busy = false; redraw(); };
  const ld = $('#libdet'); if (ld) ld.ontoggle = () => { SCL.open = ld.open; if (ld.open && !SCL.list && !SCL.busy) loadLib(); };
  app.querySelectorAll('[data-lbg]').forEach((b) => b.onclick = () => { SCL.gender = b.dataset.lbg; loadLib(); });
  const lm = $('#lbmore'); if (lm) lm.onclick = () => { SCL.page++; loadLib(true); };
  app.querySelectorAll('[data-lbp]').forEach((b) => b.onclick = () => { const v = SCL.list[Number(b.dataset.lbp)]; if (!v?.preview) return toast('เสียงนี้ไม่มีตัวอย่าง'); play(v.preview); });
  app.querySelectorAll('[data-lba]').forEach((b) => b.onclick = async () => { const v = SCL.list[Number(b.dataset.lba)]; b.disabled = true; b.textContent = '…';
    try { await api('api/script-voice/library/add', { method: 'POST', body: { owner: v.owner, id: v.id, name: v.name } }); SCV = null; await scVoiceInit(); toast(`เพิ่มเสียง ${v.name} แล้ว · เลือกได้ในดรอปดาวน์ตัวละคร`); redraw(); }
    catch (e) { toast(e.message); b.disabled = false; b.textContent = '+ เพิ่ม'; } });
  app.querySelectorAll('[data-ccimg]').forEach((e) => e.onchange = async () => { const f = e.files[0]; if (!f) return; const c = D.cast[Number(e.dataset.ccimg)];
    const fd = new FormData(); fd.append('img', f); fd.append('itemId', SC.id); fd.append('castId', c.id);
    try { const x = await api('api/comfy/cast-image', { method: 'POST', body: fd }); c.imgAt = x.at; ch(); redraw(); toast('ใส่ภาพตัวละครแล้ว'); } catch (x) { toast(x.message); } });
  app.querySelectorAll('[data-stsp]').forEach((b) => b.onclick = () => { D.speed = Number(b.dataset.stsp); ch(); redraw(); });
  app.querySelectorAll('[data-ccsp]').forEach((e) => e.onchange = () => { D.cast[Number(e.dataset.ccsp)].speed = e.value ? Number(e.value) : undefined; ch(); });
  const nm = $('#narmode'); if (nm) nm.onclick = () => { if (D.mode === 'narrate') delete D.mode; else D.mode = 'narrate'; ch(); redraw(); };
  const nsp = $('#narsp'); if (nsp) nsp.onchange = () => { D.narrator.speed = nsp.value ? Number(nsp.value) : undefined; ch(); };
  const nv = $('#narv'); if (nv) nv.onchange = () => { D.narrator = nv.value ? { voiceId: nv.value, voice: nv.selectedOptions[0].textContent, speed: D.narrator?.speed } : null; scVoiceChanged(D, '_nar', nv.value); ch(); redraw(); };
  const za = $('#zipall'); if (za) za.onclick = () => scZip('', '');
  SC.pl = SC.pl || { eps: 1, scenes: 0, len: 'medium', narrator: false, mode: D.mode === 'narrate' ? 'narrate' : 'drama', pov: D.pov || 'first' };
  const pld = $('#pldet'); if (pld) pld.ontoggle = (e) => { SC.planOpen = e.target.open; };
  const plp = $('#plplot'); if (plp) plp.oninput = (e) => { SC.plot = e.target.value; scDraft(); };
  app.querySelectorAll('[data-plx]').forEach((e) => e.oninput = () => { D.plots[Number(e.dataset.plx)].text = e.value; ch(); });
  app.querySelectorAll('[data-ple]').forEach((b) => b.onclick = () => { SC.pl.eps = Number(b.dataset.ple); redraw(); });
  app.querySelectorAll('[data-pls]').forEach((b) => b.onclick = () => { SC.pl.scenes = Number(b.dataset.pls); redraw(); });
  app.querySelectorAll('[data-pll]').forEach((b) => b.onclick = () => { SC.pl.len = b.dataset.pll; redraw(); });
  const pn = $('#plnar'); if (pn) pn.onclick = () => { SC.pl.narrator = !SC.pl.narrator; redraw(); };
  app.querySelectorAll('[data-plm]').forEach((b) => b.onclick = () => { SC.pl.mode = b.dataset.plm; redraw(); });
  app.querySelectorAll('[data-plp]').forEach((b) => b.onclick = () => { SC.pl.pov = b.dataset.plp; redraw(); });
  // สร้าง Storyboard: พล็อตใหม่ต่อท้าย (k = null) หรือสร้างใหม่แทน EP เดิมของพล็อต k
  const genPlan = async (btn, text, k = null) => {
    if (SC.planBusy) return; if ((text || '').trim().length < 20) return toast('เขียนพล็อตอย่างน้อย 2–3 ประโยค');
    const P = D.plots || []; const me = SC;
    const oldIdx = k != null ? (P[k].eps || []).map((id) => D.eps.findIndex((e) => e.id === id)).filter((i) => i >= 0) : [];
    const blank = D.eps.length === 1 && !D.eps[0].scenes.some((x) => x.subs.some((b) => b.lines.length));
    const at = k != null ? (oldIdx.length ? Math.min(...oldIdx) : D.eps.length) : blank ? 0 : D.eps.length;
    const before = D.eps.slice(0, at).filter((e) => !oldIdx.includes(D.eps.indexOf(e)));
    const lastE = [...before].reverse().find((e) => e.scenes.some((y) => y.subs.some((b) => b.lines.length)));
    const nm = (c) => (c === '_nar' ? 'บรรยาย' : D.cast.find((y) => y.id === c)?.name || '?');
    const prevPlots = (k != null ? P.slice(0, k) : P).map((y) => y.text);
    const prev = before.length || prevPlots.length ? { plots: prevPlots, eps: before.map((e) => ({ title: e.title, scenes: e.scenes.map((y) => y.title) })),
      lastLines: lastE ? lastE.scenes.flatMap((y) => y.subs.flatMap((b) => b.lines)).filter((l) => l.text).slice(-20).map((l) => ({ who: nm(l.c), text: l.text })) : [], startEp: before.length + 1 } : null;
    SC.planBusy = true; btn.disabled = true; btn.textContent = 'AI กำลังเขียน Storyboard… (30–90 วิ)';
    try {
      const opt = { ...SC.pl, ...(k != null && oldIdx.length ? { eps: Math.min(5, oldIdx.length) } : {}) };
      const x = await api('api/prompts/script-plan', { method: 'POST', body: { plot: text, cast: dmCastAI(D), ...opt, prev } });
      if (SC !== me) return;
      const n = scMergePlan(x.plan, text, at, k);
      if (k == null) { SC.plot = ''; scDraft(); }
      await scSave(true);
      toast(k != null ? `สร้าง ${n} EP ใหม่แทนของพล็อต ${k + 1} แล้ว (กด ↩️ ย้อนกลับได้)` : `เพิ่ม ${n} EP แล้ว · เปิดแต่ละ EP เพื่อตรวจและกดอนุมัติ`);
    } catch (x) { toast(x.message); }
    me.planBusy = false; if (SC === me && location.hash.includes(`id=${me.id}`) && !location.hash.includes('&ep=')) drawScriptHome();
  };
  const plg = $('#plgo'); if (plg) plg.onclick = (e) => genPlan(e.currentTarget, SC.plot);
  app.querySelectorAll('[data-plopen]').forEach((d) => d.ontoggle = () => { SC.plOpenK = SC.plOpenK || {}; SC.plOpenK[d.dataset.plopen] = d.open; });
  app.querySelectorAll('[data-plre]').forEach((b) => b.onclick = () => { const k = Number(b.dataset.plre); if (!scSure(b, 'แตะอีกครั้ง: EP เดิมของพล็อตนี้จะถูกแทนที่')) return; genPlan(b, D.plots[k].text, k); });
  app.querySelectorAll('[data-pldel]').forEach((b) => b.onclick = () => { const k = Number(b.dataset.pldel); if (!scSure(b, 'แตะอีกครั้งเพื่อลบพล็อต')) return; D.plots.splice(k, 1); ch(); redraw(); toast('ลบพล็อตแล้ว (EP ยังอยู่)'); });
  app.querySelectorAll('[data-pldelall]').forEach((b) => b.onclick = () => { const k = Number(b.dataset.pldelall); if (!scSure(b, 'แตะอีกครั้ง: ลบพล็อต + EP ทั้งหมดของพล็อตนี้')) return; const ids = new Set(D.plots[k].eps || []); D.eps = D.eps.filter((e) => !ids.has(e.id)); if (!D.eps.length) D.eps.push(scNewEp(1)); D.plots.splice(k, 1); scRenumber(); ch(); redraw(); toast('ลบพล็อตและ EP แล้ว (กด ↩️ ย้อนกลับได้)'); });
  app.querySelectorAll('[data-epup]').forEach((b) => b.onclick = () => { scMove(D.eps, Number(b.dataset.epup)); scRenumber(); ch(); redraw(); });
  app.querySelectorAll('[data-epdel]').forEach((b) => b.onclick = () => { if (D.eps.length === 1) return toast('ต้องมีอย่างน้อย 1 EP'); if (!scSure(b, 'ลบ?')) return; D.eps.splice(Number(b.dataset.epdel), 1); scRenumber(); ch(); redraw(); });
}
function drawScriptEp() {
  if (!scCastGate(SC.data).ok) { toast('ขั้นที่ 1: เลือกตัวละครจากคลังให้ครบก่อน'); history.replaceState(null, '', `#prompts?tab=script&id=${SC.id}`); return drawScriptHome(); }
  const D = SC.data; const E = D.eps[SC.ep];
  if (!E.scenes.length) E.scenes.push(scNewScene(1));
  if (SC.sc >= E.scenes.length) SC.sc = E.scenes.length - 1;
  const S = E.scenes[SC.sc]; if (!S.subs.length) S.subs.push(scNewSub(1));
  if (SC.sub >= S.subs.length) SC.sub = S.subs.length - 1;
  const B = S.subs[SC.sub]; const y = window.scrollY;
  const castName = (c) => (c === '_nar' ? 'บรรยาย' : D.cast.find((x) => x.id === c)?.name || '?');
  const allE = E.scenes.flatMap((s) => s.subs.flatMap((b) => b.lines));
  const show = (l) => (!SC.filter || l.c === SC.filter) && !(SC.hideDone && l.done);
  const code = (li) => (dmCode(D) ? dmLine(D, SC.ep, SC.sc, SC.sub, li, B.lines[li].c) : `${SC.ep + 1}-${SC.sc + 1}-${SC.sub + 1}-${String(li + 1).padStart(2, '0')}`);
  const poseSel = (L, li) => { if (!SCV?.admin || !L.c || L.c === '_nar') return ''; const P = DM.chars?.[dmCast(D, L.c)]?.poses || []; if (!P.length) return '';
    return `<label class="f" style="font-size:12px">🧍 ท่าที่ใช้ทำคลิปพูด<select data-lpose="${li}"><option value="">อัตโนมัติ (มองตรง/ท่าแรก)</option>${P.map((p) => `<option value="${p.id}"${L.pose === p.id ? ' selected' : ''}>${esc(p.file)}</option>`).join('')}</select></label>`; };
  const nSub = (s) => s.subs.reduce((a, b) => a + b.lines.length, 0);
  app.innerHTML = `${scHead(`prompts?tab=script&id=${SC.id}`, 'กลับหน้าบท (รายการ EP)')}
    <div style="display:flex;gap:6px;align-items:center"><input type="text" maxlength="60" id="eptt" value="${esc(E.title)}" style="flex:1;font-weight:700"><span class="muted" style="font-size:12px;white-space:nowrap">เสียงแล้ว ${allE.filter((l) => l.done).length}/${allE.length}</span></div>
    <section class="card" style="gap:8px"><b>ฉาก</b>
      <div class="chips">${E.scenes.map((x, i) => `<button type="button" class="chip" data-scs="${i}" aria-pressed="${i === SC.sc}">${esc(x.title)}${nSub(x) ? ` (${nSub(x)})` : ''}</button>`).join('')}<button type="button" class="chip" id="sadd">+ ฉาก</button></div>
      <div style="display:flex;gap:6px;align-items:center"><input type="text" maxlength="80" id="stt" value="${esc(S.title)}" style="flex:1"><button type="button" class="btn ghost sm" id="sup" ${SC.sc ? '' : 'disabled'} aria-label="เลื่อนขึ้น">⬆</button><button type="button" class="btn ghost sm" id="sdel">ลบฉาก</button></div>
    </section>
    <section class="card" style="gap:8px"><b>ฉากย่อย</b>
      <div class="chips">${S.subs.map((x, i) => `<button type="button" class="chip" data-sbs="${i}" aria-pressed="${i === SC.sub}">${esc(x.title)}${x.lines.length ? ` (${x.lines.length})` : ''}</button>`).join('')}<button type="button" class="chip" id="badd">+ ฉากย่อย</button></div>
      <div style="display:flex;gap:6px;align-items:center"><input type="text" maxlength="60" id="btt" value="${esc(B.title)}" style="flex:1"><button type="button" class="btn ghost sm" id="bup" ${SC.sub ? '' : 'disabled'} aria-label="เลื่อนขึ้น">⬆</button><button type="button" class="btn ghost sm" id="bdel">ลบฉากย่อย</button></div>
      ${B.plan ? `<span class="bd-hint">เหตุการณ์${B.plan.ok ? '' : ' (รออนุมัติ)'}: ${esc(B.plan.text)} · <a href="#prompts?tab=board">แก้ที่บอร์ดผลิต</a></span>` : ''}
      ${SCV?.admin ? scStyleHtml(S, B) : ''}
    </section>
    <div class="row between" style="flex-wrap:wrap;gap:6px"><div class="chips"><button type="button" class="chip" data-flt="" aria-pressed="${!SC.filter}">ทุกคน</button>${D.cast.map((c) => `<button type="button" class="chip" data-flt="${c.id}" aria-pressed="${SC.filter === c.id}">${esc(c.name || '—')}</button>`).join('')}</div><button type="button" class="chip" id="schide" aria-pressed="${SC.hideDone}">ซ่อนที่สร้างแล้ว</button></div>
    ${SC.filter ? `<button type="button" class="btn dark sm" id="sccpc">📋 คัดลอกบททั้งหมดของ ${esc(castName(SC.filter))} ใน ${esc(E.title)}</button>` : ''}
    <details class="sc-bulk"><summary><b>ทำทีละหลายบรรทัด</b><span>อนุมัติ ${allE.filter((l) => l.ok).length}/${allE.length} · เสียง ${allE.filter((l) => l.audio && !l.stale).length}/${allE.length}</span></summary>
      <span class="ig-cap">อนุมัติบท</span>
      <div class="bd-acts"><button type="button" class="btn ghost sm" id="okb">ทั้งฉากย่อยนี้</button><button type="button" class="btn ghost sm" id="oks">ทั้งฉากนี้</button></div>
      ${SCV?.enabled ? `<span class="ig-cap">สร้างเสียง (เฉพาะบรรทัดที่อนุมัติ)</span>
      <div class="bd-acts"><button type="button" class="btn ghost sm" data-gen="b">ฉากย่อยนี้</button><button type="button" class="btn ghost sm" data-gen="s">ฉากนี้</button><button type="button" class="btn ghost sm" data-gen="e">ทั้ง EP</button></div>
      <span class="ig-cap">ดาวน์โหลดเสียง</span>
      <div class="bd-acts"><button type="button" class="btn ghost sm" id="zips">ZIP ฉากนี้</button><button type="button" class="btn ghost sm" id="zipe">ZIP ทั้ง EP</button></div>` : ''}
    </details>
    <section style="display:flex;flex-direction:column;gap:10px">
    ${B.lines.map((L, li) => { if (!show(L)) return '';
      const talk = L.c && L.c !== '_nar'; const hasA = L.audio && !L.stale; const cj = L.clip ? SC.clips?.[L.clip.job] : null;
      const canShot = SCV?.admin && talk && DM.chars?.[dmCast(D, L.c)]?.poses?.length; const canClip = SCV?.admin && L.audio && talk;
      // ปุ่มหลัก 1 ปุ่มตามสถานะ: อนุมัติ → สร้างเสียง → ทำคลิปพูด
      const pri = !L.ok ? `<button type="button" class="btn sm" data-lok="${li}">อนุมัติบท</button>`
        : SCV?.enabled && !hasA ? `<button type="button" class="btn sm" data-lgen="${li}">${L.audio ? 'สร้างเสียงใหม่' : 'สร้างเสียง'}</button>`
        : canClip && !L.clip ? `<button type="button" class="btn sm" data-lclip="${li}">ทำคลิปพูด</button>` : '';
      const badge = (cls, t) => `<span class="ln-b ${cls}">${t}</span>`;
      return `<article class="ln${L.done ? ' done' : ''}">
      <header><span class="ln-no">${String(li + 1).padStart(2, '0')}</span>
        <select data-lc="${li}" aria-label="ผู้พูด"><option value="">ผู้พูด</option><option value="_nar"${L.c === '_nar' ? ' selected' : ''}>บรรยาย</option>${D.cast.map((c) => `<option value="${c.id}"${L.c === c.id ? ' selected' : ''}>${esc(c.name || '—')}</option>`).join('')}</select>
        <span class="ln-bs">${L.ok ? badge('ok', 'อนุมัติ') : badge('', 'ร่าง')}${L.stale ? badge('warn', 'แก้หลังสร้างเสียง') : hasA ? badge('ok', 'เสียง') : ''}${cj ? badge(cj.status === 'done' ? 'ok' : cj.status === 'error' ? 'bad' : 'warn', cj.status === 'done' ? 'คลิป' : cj.status === 'error' ? 'คลิปพัง' : 'คลิปกำลังทำ') : ''}${L.prop?.slug ? badge('', 'สินค้า') : ''}${L.ins?.slug ? badge('', 'แทรกช็อตสินค้า') : ''}</span></header>
      <div class="ln-text"><textarea rows="2" maxlength="2000" data-lx="${li}" placeholder="พิมพ์บทพูด">${esc(L.text || '')}</textarea><button type="button" class="ln-ai" data-lai="${li}" title="ให้ AI เขียนบทตอบ">AI</button></div>
      ${L.tone || SC.showTone ? `<input type="text" maxlength="60" data-ltn="${li}" value="${esc(L.tone || '')}" placeholder="อารมณ์ เช่น กระซิบ โกรธ ตกใจ (หรือแท็ก [whispers])" style="font-size:13px">` : ''}
      ${L.err && !hasA ? `<span class="ln-err">${esc(L.err)}</span>` : ''}
      ${L.audio ? `<div class="ln-audio"><audio controls preload="none" src="${scAudioUrl(L)}"></audio>${spSel(`data-lsp="${li}"`, L.speed, `${scSpeed({ ...L, speed: 0 })}x`)}</div>` : ''}
      ${L.clip ? (cj ? `<div class="ln-clip"><span>คลิปพูด: ${cfStatus(cj)}${cj.error ? ` · <span class="ln-err">${esc(cj.error)}</span>` : ''}</span>${cj.status === 'done' ? cfMedia(cj) : ''}</div>` : '<span class="muted" style="font-size:12px">คลิปพูด: กำลังโหลดสถานะ…</span>') : ''}
      <div class="ln-foot">${pri}
        <details class="ln-more"><summary aria-label="ตัวเลือกเพิ่ม">⋯</summary><div class="ln-menu">
          <span class="ln-code">${code(li)}</span>
          ${poseSel(L, li)}${prLineSel(L, li)}${prInsSel(L, li)}
          <div class="bd-acts">${canShot ? `<button type="button" class="btn ghost sm" data-lshot="${li}">ภาพช็อต</button>` : ''}${canClip && (L.clip || pri.indexOf('data-lclip') < 0) ? `<button type="button" class="btn ghost sm" data-lclip="${li}">${L.clip ? 'ทำคลิปใหม่' : 'ทำคลิปพูด'}</button>` : ''}
            ${SCV?.enabled && L.ok && hasA ? `<button type="button" class="btn ghost sm" data-lgen="${li}">สร้างเสียงใหม่</button>` : ''}${L.ok ? `<button type="button" class="btn ghost sm" data-lok="${li}">ยกเลิกอนุมัติ</button>` : ''}
            <button type="button" class="btn ghost sm" data-lcp="${li}">คัดลอก</button><button type="button" class="btn ghost sm" data-ldone="${li}">${L.done ? 'ทำเครื่องหมาย: ยังไม่สร้าง' : 'ทำเครื่องหมาย: สร้างแล้ว'}</button>
            <button type="button" class="btn ghost sm" data-lup="${li}" ${li ? '' : 'disabled'}>เลื่อนขึ้น</button><button type="button" class="btn ghost sm ln-del" data-ldel="${li}">ลบบรรทัด</button></div></div></details></div>
    </article>`; }).join('')}
    </section>
    <div class="grid2"><button type="button" class="btn" id="ladd">+ บทพูด</button><button type="button" class="btn ghost" id="bcp">คัดลอกทั้งฉากย่อย</button></div>
    <button type="button" class="chip" id="tonet" aria-pressed="${!!SC.showTone}">แสดงช่องอารมณ์ทุกบรรทัด</button>
  </main>${nav('profile')}`;
  window.scrollTo(0, y); scBindHead();
  const redraw = () => drawScriptEp(); const ch = () => scSave();
  $('#eptt').oninput = (e) => { E.title = e.target.value; ch(); };
  app.querySelectorAll('[data-scs]').forEach((b) => b.onclick = () => { SC.sc = Number(b.dataset.scs); SC.sub = 0; redraw(); });
  $('#sadd').onclick = () => { E.scenes.push(scNewScene(E.scenes.length + 1)); SC.sc = E.scenes.length - 1; SC.sub = 0; ch(); redraw(); };
  $('#stt').oninput = (e) => { S.title = e.target.value; ch(); const c = app.querySelector(`[data-scs="${SC.sc}"]`); if (c) c.textContent = e.target.value; };
  $('#sup').onclick = () => { scMove(E.scenes, SC.sc); SC.sc--; ch(); redraw(); };
  $('#sdel').onclick = (e) => { if (E.scenes.length === 1 && !nSub(S)) return toast('ต้องมีอย่างน้อย 1 ฉาก'); if (!scSure(e.currentTarget, 'แตะอีกครั้ง: ลบฉากนี้')) return; E.scenes.splice(SC.sc, 1); SC.sc = Math.max(0, SC.sc - 1); SC.sub = 0; ch(); redraw(); };
  app.querySelectorAll('[data-sbs]').forEach((b) => b.onclick = () => { SC.sub = Number(b.dataset.sbs); redraw(); });
  $('#badd').onclick = () => { S.subs.push(scNewSub(S.subs.length + 1)); SC.sub = S.subs.length - 1; ch(); redraw(); };
  $('#btt').oninput = (e) => { B.title = e.target.value; ch(); const c = app.querySelector(`[data-sbs="${SC.sub}"]`); if (c) c.textContent = e.target.value; };
  $('#bup').onclick = () => { scMove(S.subs, SC.sub); SC.sub--; ch(); redraw(); };
  $('#bdel').onclick = (e) => { if (!scSure(e.currentTarget, 'แตะอีกครั้ง: ลบฉากย่อยนี้')) return; S.subs.splice(SC.sub, 1); SC.sub = Math.max(0, SC.sub - 1); ch(); redraw(); };
  app.querySelectorAll('[data-flt]').forEach((b) => b.onclick = () => { SC.filter = b.dataset.flt; redraw(); });
  $('#schide').onclick = () => { SC.hideDone = !SC.hideDone; redraw(); };
  const cpc = $('#sccpc'); if (cpc) cpc.onclick = () => copyTxt(E.scenes.flatMap((s, si) => s.subs.flatMap((b, bi) => b.lines.map((l, li) => (l.c === SC.filter && l.text ? `[${SC.ep + 1}-${si + 1}-${bi + 1}-${String(li + 1).padStart(2, '0')}] ${l.text}` : '')))).filter(Boolean).join('\n\n'));
  $('#ladd').onclick = () => { const prev = B.lines[B.lines.length - 1]; const other = prev && D.cast.find((x) => x.id !== prev.c); B.lines.push({ id: sid(), c: SC.filter || (prev ? (other?.id || prev.c) : ''), tone: '', text: '', done: false }); ch(); redraw(); setTimeout(() => app.querySelector(`[data-lx="${B.lines.length - 1}"]`)?.focus(), 30); };
  $('#bcp').onclick = () => copyTxt(B.lines.filter((l) => l.text).map((l) => `${castName(l.c)}: ${l.text}`).join('\n'));
  app.querySelectorAll('[data-lc]').forEach((e) => e.onchange = () => { const L = B.lines[Number(e.dataset.lc)]; L.c = e.value; delete L.pose; ch(); redraw(); });
  scStyleBind(S, B, ch);
  app.querySelectorAll('[data-lshot]').forEach((b) => b.onclick = async () => { const li = Number(b.dataset.lshot); await scSave(true); igFromLine(D, B, B.lines[li], li, code(li)); });
  app.querySelectorAll('[data-lins]').forEach((e) => e.onchange = () => { const L = B.lines[Number(e.dataset.lins)]; const [slug, sec] = e.value.split('|'); if (slug) L.ins = { slug, sec: Number(sec) || 2.5 }; else delete L.ins; ch(); });
  app.querySelectorAll('[data-lprop]').forEach((e) => e.onchange = () => { const L = B.lines[Number(e.dataset.lprop)]; const [slug, use] = e.value.split('|'); if (slug) L.prop = { slug, use }; else delete L.prop; ch(); });
  app.querySelectorAll('[data-lpose]').forEach((e) => e.onchange = () => { const L = B.lines[Number(e.dataset.lpose)]; if (e.value) L.pose = e.value; else delete L.pose; ch(); });
  app.querySelectorAll('[data-lx]').forEach((e) => e.oninput = () => { const L = B.lines[Number(e.dataset.lx)]; L.text = e.value; if (L.audio) L.stale = true; ch(); });
  app.querySelectorAll('[data-ltn]').forEach((e) => e.oninput = () => { const L = B.lines[Number(e.dataset.ltn)]; L.tone = e.value; if (L.audio) L.stale = true; ch(); });
  app.querySelectorAll('[data-lclip]').forEach((b) => b.onclick = async () => { const L = B.lines[Number(b.dataset.lclip)];
    b.disabled = true; b.textContent = 'กำลังส่งงาน…';
    try { await scSave(true); const x = await api('api/comfy/run-line', { method: 'POST', body: { itemId: SC.id, lineId: L.id } }); L.clip = { job: x.job.id, at: Date.now() }; SC.clips = SC.clips || {}; SC.clips[x.job.id] = x.job; ch(); toast(x.job.status === 'waiting' ? '🕒 pod ยังไม่เปิด · เก็บเข้าคิวแล้ว จะส่งเองเมื่อ pod เปิด' : 'ส่งงานเข้า ComfyUI แล้ว · คลิปจะขึ้นที่บรรทัดนี้เมื่อเสร็จ'); }
    catch (e) { toast(e.message); }
    redraw(); });
  scClipPoll(B, redraw);
  app.querySelectorAll('[data-lsp]').forEach((e) => e.onchange = () => { const L = B.lines[Number(e.dataset.lsp)]; L.speed = e.value ? Number(e.value) : undefined; ch(); redraw(); });
  app.querySelectorAll('[data-lok]').forEach((b) => b.onclick = () => { const L = B.lines[Number(b.dataset.lok)]; if (!L.ok && !L.c) return toast('เลือกตัวละครก่อนอนุมัติ'); L.ok = !L.ok; ch(); redraw(); });
  app.querySelectorAll('[data-lgen]').forEach((b) => b.onclick = () => { const L = B.lines[Number(b.dataset.lgen)]; if (L.audio) L.stale = true; scGen([L], redraw); });
  $('#okb').onclick = () => { const n = B.lines.filter((l) => l.text && l.c && !l.ok).length; B.lines.forEach((l) => { if (l.text && l.c) l.ok = true; }); ch(); redraw(); toast(`อนุมัติเพิ่ม ${n} บรรทัด`); };
  $('#oks').onclick = () => { let n = 0; S.subs.forEach((x) => x.lines.forEach((l) => { if (l.text && l.c && !l.ok) { l.ok = true; n++; } })); ch(); redraw(); toast(`อนุมัติเพิ่ม ${n} บรรทัด`); };
  app.querySelectorAll('[data-gen]').forEach((b) => b.onclick = () => { const k = b.dataset.gen; const ls = k === 'b' ? B.lines : k === 's' ? S.subs.flatMap((x) => x.lines) : allE; scGen(ls, redraw); });
  const zs = $('#zips'); if (zs) zs.onclick = () => scZip(`?ep=${SC.ep}&sc=${SC.sc}`, `_EP${String(SC.ep + 1).padStart(2, '0')}_ฉาก${String(SC.sc + 1).padStart(2, '0')}`);
  const ze = $('#zipe'); if (ze) ze.onclick = () => scZip(`?ep=${SC.ep}`, `_EP${String(SC.ep + 1).padStart(2, '0')}`);
  $('#tonet').onclick = () => { SC.showTone = !SC.showTone; redraw(); };
  app.querySelectorAll('[data-lcp]').forEach((b) => b.onclick = () => { const t = B.lines[Number(b.dataset.lcp)].text || ''; if (!t.trim()) return toast('ยังไม่มีบทพูด'); copyTxt(t); });
  app.querySelectorAll('[data-ldone]').forEach((b) => b.onclick = () => { const L = B.lines[Number(b.dataset.ldone)]; L.done = !L.done; ch(); redraw(); });
  app.querySelectorAll('[data-lup]').forEach((b) => b.onclick = () => { scMove(B.lines, Number(b.dataset.lup)); ch(); redraw(); });
  app.querySelectorAll('[data-ldel]').forEach((b) => b.onclick = () => { const L = B.lines[Number(b.dataset.ldel)]; if (L.text && !scSure(b, 'ลบ?')) return; B.lines.splice(Number(b.dataset.ldel), 1); ch(); redraw(); });
  app.querySelectorAll('[data-lai]').forEach((b) => b.onclick = async () => {
    const li = Number(b.dataset.lai); const L = B.lines[li];
    if (!L.c) return toast('เลือกตัวละครในช่องแรกก่อน');
    const who = L.c === '_nar' ? { name: 'ผู้บรรยาย', detail: 'เสียงบรรยายเรื่อง เล่าเหตุการณ์สั้นๆ' } : D.cast.find((x) => x.id === L.c) || {};
    if (!who.name) return toast('ตัวละครนี้ยังไม่มีชื่อ');
    // บทก่อนหน้า: ทุกภาพก่อนหน้าในฉากนี้ + บรรทัดก่อนหน้าในภาพนี้
    const prev = [...S.subs.slice(0, SC.sub).flatMap((x) => x.lines), ...B.lines.slice(0, li)].filter((l) => l.text).map((l) => ({ who: castName(l.c), text: l.text }));
    b.disabled = true; b.textContent = '…';
    try {
      const x = await api('api/prompts/script-line', { method: 'POST', body: { speaker: { name: who.name, detail: dmDetailOf(who) }, cast: dmCastAI(D), prev, scene: [S.title, B.title].filter(Boolean).join(' · '), draft: L.text } });
      L.text = x.text; ch();
      const ta = app.querySelector(`[data-lx="${li}"]`); if (ta) ta.value = x.text;
    } catch (e) { toast(e.message); }
    b.disabled = false; b.textContent = '✨AI';
  });
}
// ---------- ComfyUI บน RunPod (แอดมิน) ----------
let CF = { sel: '', jobs: [], test: null, t: 0 };
// ช่องหน้าที่ของ workflow (ตั้งครั้งเดียว ระบบหยิบไปใช้เองตามงานที่สั่ง)
const CF_SLOTS = [
  { k: 'lipsync', i: '⭐', l: 'คลิปพูด', m: 'InfiniteTalk', use: 'ตัวละครพูด · ลิปซิงก์คลิปเทรนด์', need: (x) => cfHas(x, 'image') && cfHas(x, 'audio') },
  { k: 'lipsync2', i: '🎭', l: 'คลิปพูด 2 คน', m: 'InfiniteTalk two_speakers', use: 'บรรทัดคู่ที่ติ๊ก 🎭 เข้าเฟรมรวม', need: (x) => cfHas(x, 'image') && x.inputs.filter((i) => i.kind === 'audio').length >= 2 },
  { k: 'motion', i: '🌫️', l: 'ภาพเคลื่อนไหวบรรยาย', m: 'Wan 2.2 i2v', use: 'บรรทัดบรรยาย (เล่าเรื่อง) · ช็อตเชื่อมฉาก 🚶', need: (x) => cfHas(x, 'image') && cfHas(x, 'text') },
  { k: 'sfx', i: '🔉', l: 'เสียงเฉพาะจุด', m: 'MMAudio', use: 'บรรทัดที่ใส่ 🔉', need: (x) => cfHas(x, 'video') },
  { k: 'tdance', i: '🕺', l: 'เต้นตาม', m: 'Wan Animate 2', use: 'คลิปเทรนด์ · เต้นตาม', need: (x) => cfHas(x, 'image') && cfHas(x, 'video') },
  { k: 'treplace', i: '🔁', l: 'แทนคนในคลิป', m: 'Wan 2.2 Animate Mix', use: 'คลิปเทรนด์ · แทนคน', need: (x) => cfHas(x, 'image') && cfHas(x, 'video') },
  { k: 'tmusic', i: '💃', l: 'เต้นจากเพลง', m: 'Wan Dancer', use: 'คลิปเทรนด์ · เต้นจากเพลง', need: (x) => cfHas(x, 'image') && cfHas(x, 'audio') },
];
const cfHas = (x, k) => x.inputs.some((i) => i.kind === k || (k === 'video' && i.kind === 'file'));
// ตรงหน้าที่ไหม: รู้จักตระกูลโมเดล (fits) → ต้องอยู่ในรายการ + ช่องครบ · ไม่รู้จัก → ดูแค่ช่อง
const cfFits = (x, S) => S.need(x) && (!x.fits || x.fits.includes(S.k));
const cfFitWarn = (x, c) => { const bad = CF_SLOTS.filter((S) => c[S.k] === x.id && !cfFits(x, S)); return bad.length ? `<span class="cal-warn" style="font-size:12px">⚠️ ตั้งผิดช่อง: ${bad.map((S) => S.l).join(', ')} (workflow นี้ไม่ใช่ ${bad.map((S) => S.m).join(' / ')}) · กดปุ่ม ⚠️ ด้านล่างเพื่อเอาออก</span>` : ''; };
function cfSlotPanel(c) {
  const ok = CF_SLOTS.filter((S) => CF.wfs.some((w) => w.id === c[S.k])).length;
  return `<div class="cf-slots"><div class="row between" style="gap:8px"><b style="font-size:14px;white-space:nowrap">ช่องหน้าที่</b><span class="muted" style="font-size:12px">ตั้งแล้ว ${ok}/${CF_SLOTS.length} · ตั้งครั้งเดียว ระบบเลือกใช้เองตามงาน</span></div>
    ${CF_SLOTS.map((S) => { const w = CF.wfs.find((x) => x.id === c[S.k]); const bad = w && !cfFits(w, S);
      return `<div class="cf-slot${w ? (bad ? ' bad' : ' on') : ''}"><span class="cf-si">${S.i}</span><div style="flex:1;min-width:0"><b>${S.l}</b><span class="muted">${esc(S.use)}</span></div><span class="cf-sv">${w ? `${bad ? '⚠️ ' : ''}${esc(w.name)}` : `ว่าง · ใช้ ${S.m}`}</span></div>`; }).join('')}</div>`;
}
const cfKind = { image: '🖼️ ภาพ', audio: '🔊 เสียง', video: '🎞️ วิดีโอ', text: '✏️ ข้อความ', seed: '🎲 seed', number: '🔢 ตัวเลข' };
const cfOut = (j, o) => `api/comfy/out/${j.id}/${o.f}`;
// ⬆️ HD ของทุกงาน (ภาพ/วิดีโอ) · ผล HD เป็นไฟล์ใหม่ในงานเดิม ไฟล์เดิมยังอยู่
const JHD_BUSY = ['waiting', 'queued', 'running'];
const jhdBusy = (j) => Object.values(j?.hd || {}).some((h) => JHD_BUSY.includes(h.status));
function jhdHtml(j, o) {
  if (j.status !== 'done' || j.wf === 'hd' || o.hdOf || !['image', 'video'].includes(o.kind) || /\.gif$/i.test(o.f)) return o.hdOf ? '<span class="bd-tag" style="align-self:flex-start">⬆️ HD</span>' : '';
  const h = j.hd?.[o.f]; const vid = o.kind === 'video';
  if (h?.status === 'held') return `<span class="muted" style="font-size:12px">⏸️ อยู่ในคิว HD · กด ▶️ เริ่มรอบ HD ที่หน้า ComfyUI</span>`;
  if (h && JHD_BUSY.includes(h.status)) return `<span class="muted" style="font-size:12px">⬆️ กำลังทำ HD${h.status === 'waiting' ? ' (รอ pod เปิด)' : '…'}${vid ? ' · วิดีโอใช้เวลา ~40 เท่าของความยาวคลิป' : ''}</span>`;
  if (h?.status === 'done') return `<span class="muted" style="font-size:12px">✅ มีไฟล์ HD แล้ว (${esc(h.f || '')})</span>`;
  return `${h?.status === 'error' ? `<span style="font-size:12px;color:#c33">HD ไม่สำเร็จ: ${esc(h.err || '')}</span>` : ''}<button type="button" class="btn ghost sm" data-jhd="${j.id}|${esc(o.f)}">⬆️ ทำ HD ${vid ? '(1080p)' : '(ขยาย 2 เท่า)'}</button>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-jhd]'); if (!b) return;
  const [id, f] = b.dataset.jhd.split('|'); b.disabled = true; b.textContent = 'กำลังส่ง…';
  try {
    const x = await api(`api/comfy/jobs/${id}/hd`, { method: 'POST', body: { f } });
    for (const L of [CF.jobs, IG.jobs]) { const j = (L || []).find((y) => y.id === id); if (j) j.hd = x.hd; }
    toast(x.hd?.[f]?.status === 'held' ? 'เข้าคิว HD แล้ว · กด ▶️ เริ่มรอบ HD ที่หน้า ComfyUI เมื่อพร้อม' : 'ส่งทำ HD แล้ว · ไฟล์ HD จะขึ้นในงานเดิมเมื่อเสร็จ');
    if ($('#cfjobs')) { cfRenderJobs(); cfPoll(); } else if ($('#igjobs')) { $('#igjobs').innerHTML = igJobsHtml(); igBindJobs(); igPoll(); } else b.textContent = '⬆️ ส่งแล้ว';
  } catch (x) { b.disabled = false; b.textContent = '⬆️ ทำ HD'; toast(x.message); }
});
const cfStatus = (j) => ({ held: `⏸️ พักไว้${j.why ? ` · ${esc(j.why)}` : ''}`, waiting: '🕒 รอ pod เปิด (ส่งเองอัตโนมัติ)', queued: `⏳ รอคิว${j.queue ? ` (ลำดับ ${j.queue})` : ''}`, running: '⚙️ กำลังรัน', done: '✅ เสร็จ', error: '❌ ไม่สำเร็จ' }[j.status] || j.status);
// ⬆️ HD ไฟล์ผลงานสรุป (ฉากย่อยละคร · เล่าเรื่องสั้น · รีวิวอวตาร): ใส่ fhdBox() ไว้ในหน้า แล้วระบบเติมสถานะ/ปุ่มให้เอง
const FHD = {}; const FHD_BUSY = ['waiting', 'queued', 'running'];
const fhdBox = (kind, id, key = '-') => `<span class="fhd" data-fhdbox="${kind}|${id}|${esc(key)}" style="display:inline-flex;gap:6px;flex-wrap:wrap;align-items:center"></span>`;
const fhdUrl = (kind, id, key, dl) => `api/filehd/file?kind=${kind}&id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}${dl ? '&dl=1' : ''}`;
function fhdInner(kind, id, key) {
  const h = FHD[`${kind}|${id}|${key}`];
  if (h?.status === 'held') return `<span class="muted" style="font-size:12px">⏸️ อยู่ในคิว HD · กด ▶️ เริ่มรอบ HD ที่หน้า ComfyUI</span>`;
  if (h && FHD_BUSY.includes(h.status)) return `<span class="muted" style="font-size:12px">⬆️ กำลังทำ HD 1080p${h.status === 'waiting' ? ' (รอ pod เปิด)' : '…'}</span>`;
  if (h?.status === 'done') return `<span class="bd-tag ok">⬆️ HD 1080p</span><a class="btn ghost sm" href="${fhdUrl(kind, id, key)}" target="_blank" rel="noopener">▶️ ดู HD</a><a class="btn ghost sm" href="${fhdUrl(kind, id, key, 1)}">⬇️ โหลด HD</a>`;
  const note = h?.status === 'error' ? `<span style="font-size:12px;color:#c33">HD ไม่สำเร็จ: ${esc(h.err || '')}</span>` : h?.status === 'stale' ? '<span class="muted" style="font-size:12px">คลิปถูกต่อใหม่ HD เดิมใช้ไม่ได้แล้ว</span>' : '';
  return `${note}<button type="button" class="btn ghost sm" data-fhd="${kind}|${id}|${esc(key)}">⬆️ ทำ HD 1080p</button>`;
}
async function fhdFill(all) {
  const boxes = [...document.querySelectorAll(all ? '[data-fhdbox]' : '[data-fhdbox]:not([data-fhdok])')]; if (!boxes.length) return;
  const groups = {}; for (const b of boxes) { const [k, id, key] = b.dataset.fhdbox.split('|'); (groups[`${k}|${id}`] ||= new Set()).add(key); b.dataset.fhdok = '1'; }
  for (const [g, keys] of Object.entries(groups)) {
    const [k, id] = g.split('|');
    try { const x = await api(`api/filehd?kind=${k}&id=${encodeURIComponent(id)}&keys=${encodeURIComponent([...keys].join(','))}`); for (const key of keys) FHD[`${k}|${id}|${key}`] = x.hd?.[key] || null; } catch { continue; }
  }
  for (const b of document.querySelectorAll('[data-fhdbox]')) { const [k, id, key] = b.dataset.fhdbox.split('|'); if (`${k}|${id}|${key}` in FHD) b.innerHTML = fhdInner(k, id, key); }
}
setInterval(() => { fhdFill(false); }, 1500);
setInterval(() => { if ([...document.querySelectorAll('[data-fhdbox]')].some((b) => FHD_BUSY.includes(FHD[b.dataset.fhdbox]?.status))) fhdFill(true); }, 15000);
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-fhd],[data-fhdall]'); if (!b) return;
  const all = b.dataset.fhdall; const [kind, id, k] = (all || b.dataset.fhd).split('|'); const keys = all ? k.split(',').filter(Boolean) : [k];
  if (all && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `กดอีกครั้ง: ใส่คิว HD ${keys.length} ฉากย่อย (ใช้ pod ~40 เท่าของความยาวคลิป)`; return; }
  b.disabled = true; b.textContent = 'กำลังส่ง…';
  try {
    const x = await api('api/filehd', { method: 'POST', body: all ? { kind, id, keys } : { kind, id, key: k } });
    for (const [key, h] of Object.entries(x.hd || {})) FHD[`${kind}|${id}|${key}`] = h;
    toast(x.error ? `ส่งแล้วบางส่วน · ${x.error}` : Object.values(x.hd || {}).some((h) => h?.status === 'held') ? 'เข้าคิว HD แล้ว · กด ▶️ เริ่มรอบ HD ที่หน้า ComfyUI เมื่อพร้อม' : 'ส่งทำ HD แล้ว · เสร็จแล้วปุ่มจะเปลี่ยนเป็น "ดู HD"');
    fhdFill(true); if (all) { b.textContent = `⬆️ ส่งทำ HD แล้ว ${Object.keys(x.hd || {}).length} ฉาก`; }
  } catch (x) { b.disabled = false; b.textContent = '⬆️ ทำ HD 1080p'; toast(x.message); }
});
function cfMedia(j, poseBtn) {
  return (j.outputs || []).map((o) => `<div style="display:flex;flex-direction:column;gap:4px">${o.kind === 'video' ? (/\.gif$/i.test(o.f) ? `<img src="${cfOut(j, o)}" alt="" style="width:100%;border-radius:10px">` : `<video controls playsinline preload="metadata" src="${cfOut(j, o)}" style="width:100%;border-radius:10px;background:#000"></video>`) : o.kind === 'audio' ? `<audio controls preload="none" src="${cfOut(j, o)}" style="width:100%"></audio>` : `<img src="${cfOut(j, o)}" alt="" style="width:100%;border-radius:10px">`}<a class="btn ghost sm" href="${cfOut(j, o)}?dl=1" download="${esc(o.dl || o.src || o.f)}" style="text-decoration:none">⬇️ ดาวน์โหลด ${esc(o.dl || o.src || o.f)}</a>${jhdHtml(j, o)}${wpinHtml(j, o)}${poseBtn && o.kind === 'image' ? (DM.add?.where === `job:${j.id}|${o.f}` ? dmForm(DM.add) : `<button type="button" class="btn ghost sm" data-cfpose="${j.id}|${o.f}">🧍 ตั้งเป็นท่าตัวละคร</button>`) : ''}</div>`).join('');
}
async function comfyView() {
  await scVoiceInit(); DM.add = null; await dmLoad(true);
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('comfy')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  const [c, w, j] = await Promise.all([api('api/comfy/config'), api('api/comfy/workflows'), api('api/comfy/jobs')]);
  CF.cfg = c; CF.wfs = w.items; CF.jobs = j.items; if (!CF.wfs.some((x) => x.id === CF.sel)) CF.sel = CF.wfs[0]?.id || '';
  drawComfy();
}
function drawComfy() {
  const c = CF.cfg, W = CF.wfs.find((x) => x.id === CF.sel);
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('comfy')}
    ${(() => { const n = CF.jobs.filter((j) => j.status === 'waiting').length; return n ? `<section class="card" style="gap:4px;padding:12px;border:1px solid #c80"><b>🕒 มี ${n} งานรอ pod เปิด</b><span class="muted" style="font-size:13px">เปิด pod + รัน ComfyUI แล้วระบบส่งงานให้เองตามลำดับภายใน ~15 วิ (กด "ทดสอบการเชื่อมต่อ" เพื่อส่งทันที) · ปิดแอปได้ งานไม่หาย</span></section>` : ''; })()}
    <div id="cfhdround"></div>
    <details class="cf-fold"${c.base ? '' : ' open'}><summary><b>เชื่อมต่อ pod</b><span>${c.base ? esc(c.base).slice(0, 24) : 'ยังไม่ได้ตั้ง'}</span></summary><section class="card" style="gap:8px">
      <div style="display:flex;gap:6px"><input id="cfbase" type="text" maxlength="200" value="${esc(c.base)}" placeholder="Pod ID เช่น abc123xyz หรือ URL เต็ม" style="flex:1;min-width:0"><button type="button" class="btn sm" id="cfsave">บันทึก</button></div>
      <span class="muted" style="font-size:12px">${c.url ? `ที่อยู่: ${esc(c.url)}` : 'ใส่ Pod ID จากหน้า My Pods (เปลี่ยนเครื่องก็แก้ตรงนี้)'} · รหัสผ่าน: ${c.hasPass ? 'ตั้งไว้แล้ว' : 'ไม่มี'}</span>
      <button type="button" class="btn dark sm" id="cftest">ทดสอบการเชื่อมต่อ</button>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><label for="cftail" style="font-size:13px;flex:1;min-width:180px">⏱ ช่วงค้างท้ายคลิปพูด (วินาที)<br><span class="muted" style="font-size:12px">เติมความเงียบหลังพูดจบ ตัวละครนิ่งค้างก่อนตัด · 0–1.5</span></label><input id="cftail" type="number" min="0" max="1.5" step="0.1" value="${c.tail ?? 0.6}" style="width:80px"><button type="button" class="btn ghost sm" id="cftails">บันทึก</button></div>
      <div class="card" style="gap:6px;padding:10px;background:var(--s2)"><b style="font-size:13px">⬆️ ตั้งค่า HD (SeedVR2)</b>
        <label style="font-size:13px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="cfhdhold"${c.hdHold === true ? ' checked' : ''}> กด HD แล้วเก็บไว้ในคิว HD ก่อน (ทำรวดเดียวเป็นรอบ) · ไม่ติ๊ก = ส่งเข้าคิว pod ทันที</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:13px"><label>ขนาดชิ้นถอดภาพ <select id="cfhdtile">${[1024, 1536, 2048].map((v) => `<option value="${v}"${Number(c.hdTile || 1024) === v ? ' selected' : ''}>${v}${v === 1024 ? ' (ทดสอบแล้ว)' : ' (ทดลอง · เร็วกว่า ใช้ VRAM มากกว่า)'}</option>`).join('')}</select></label>
        <label>วิ/วิดีโอ 1 วิ <input type="number" id="cfhdrate" min="5" max="300" step="1" value="${c.hdRate || 43}" style="width:70px"></label><label>ค่า pod $/ชม. <input type="number" id="cfpodrate" min="0.1" max="20" step="0.01" value="${c.podRate || 1.41}" style="width:80px"></label><button type="button" class="btn ghost sm" id="cfhdsave">บันทึก</button></div>
        <span class="muted" style="font-size:12px">ใช้ประมาณเวลา/ค่าใช้จ่ายของรอบ HD · วัดจริงแล้วแก้ตัวเลขได้ (22 ธ.ค. การ์ดครึ่งใบ ~43 วิ ต่อวิดีโอ 1 วิ)</span></div>
      <label class="f" for="cftwo" style="font-size:13px">🎭 ปรับคลิปพูด 2 คน (ทดสอบก่อนใช้จริง)<select id="cftwo"><option value=""${!c.two ? ' selected' : ''}>แบบเดิม</option><option value="face"${c.two === 'face' ? ' selected' : ''}>B: หน้ากากเฉพาะหัว-ไหล่ (ลดปากคนฟังขยับ)</option><option value="face_more"${c.two === 'face_more' ? ' selected' : ''}>C: B + ขยับท่าทางมากขึ้น (ช้ากว่า)</option></select></label>
      ${CF.test ? `<span style="font-size:13px;${CF.test.ok ? '' : 'color:#c33'}">${CF.test.ok ? `✅ ต่อได้ · ${esc(CF.test.gpu || 'GPU')}${CF.test.vram ? ` ${CF.test.vram}GB (ว่าง ${CF.test.vramFree}GB)` : ''} · ComfyUI ${esc(CF.test.version || '')}${CF.test.queue ? ` · คิว: รัน ${CF.test.queue.running} รอ ${CF.test.queue.pending}` : ''}` : `❌ ${esc(CF.test.error)}`}</span>` : ''}
    </section></details>
    <details class="cf-fold" id="cfwfold"${!CF.wfs.length || CF.wfOpen ? ' open' : ''}><summary><b>Workflow</b><span>${CF.wfs.length} ตัว · ช่องหน้าที่ ${CF_SLOTS.filter((S) => CF.wfs.some((w) => w.id === c[S.k])).length}/${CF_SLOTS.length}${CF_SLOTS.some((S) => { const w = CF.wfs.find((x) => x.id === c[S.k]); return w && !cfFits(w, S); }) ? ' · ⚠️ ตั้งผิดช่อง' : ''}</span></summary><section class="card" style="gap:8px">
      ${cfSlotPanel(c)}
      <span class="muted" style="font-size:12px">ใน ComfyUI เปิด workflow ที่รันได้แล้ว → เมนู Workflow → <b>Export (API)</b> → อัปโหลดไฟล์ .json ที่นี่ ระบบหาช่องใส่ภาพ/เสียง/ข้อความให้เอง</span>
      <div style="display:flex;gap:6px"><input id="cfwn" type="text" maxlength="60" placeholder="ชื่อ เช่น InfiniteTalk พูดคนเดียว" style="flex:1;min-width:0"><label class="btn sm" for="cfwf" style="cursor:pointer">📁 เลือกไฟล์</label><input id="cfwf" type="file" accept=".json,application/json" hidden></div>
      ${CF.wfs.map((x) => `<div class="card" style="padding:10px;gap:6px;background:var(--s2)${x.id === CF.sel ? ';outline:2px solid var(--accent, #c8f031)' : ''}">
        <div class="row between" style="gap:6px"><b style="font-size:14px">${esc(x.name)} ${CF_SLOTS.filter((S) => c[S.k] === x.id).map((S) => S.i).join('')}</b><span class="muted" style="font-size:12px">${x.inputs.length} ช่อง</span></div>
        <span class="muted" style="font-size:12px">${[...new Set(x.inputs.map((i) => cfKind[i.kind]))].join(' · ') || 'ไม่มีช่องให้กรอก (รันตามไฟล์)'}</span>
        ${cfFitWarn(x, c)}<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn sm" data-cfsel="${x.id}">▶ ใช้ส่งงาน</button>${CF_SLOTS.filter((S) => c[S.k] === x.id || cfFits(x, S)).map((S) => { const on = c[S.k] === x.id; const bad = on && !cfFits(x, S); return `<button type="button" class="btn ${on ? (bad ? 'ghost cf-bad' : 'ghost cf-on') : 'ghost'} sm" data-cfrole="${S.k}|${x.id}">${on ? (bad ? `⚠️ ${S.i} ${S.l} · กดเอาออก` : `${S.i} ${S.l} ✓`) : `ตั้งเป็น ${S.i} ${S.l}`}</button>`; }).join('')}<button type="button" class="btn ghost sm" data-cfdel="${x.id}">ลบ</button></div></div>`).join('')}
    </section></details>
    ${W ? `<details class="cf-fold"><summary><b>ส่งงานเองจาก workflow</b><span>${esc(W.name)}</span></summary><section class="card" style="gap:8px" id="cfform">
      ${W.inputs.map((i, k) => `<label class="f" style="font-size:13px">${cfKind[i.kind]} · ${esc(i.title)} <span class="muted">(${esc(i.input)})</span>
        ${['image', 'audio', 'video'].includes(i.kind) ? `<input type="file" data-cfi="${k}" accept="${i.kind}/*"><span class="muted" style="font-size:11px">ไม่เลือก = ใช้ไฟล์เดิมใน workflow (${esc(String(i.def))})</span>`
          : i.kind === 'text' ? `<textarea rows="3" data-cfi="${k}">${esc(i.def)}</textarea>`
          : i.kind === 'seed' ? `<input type="text" data-cfi="${k}" value="random" placeholder="random หรือเลข">`
          : `<input type="number" step="any" data-cfi="${k}" value="${esc(i.def)}">`}</label>`).join('')}
      <input type="text" id="cflab" maxlength="80" placeholder="ชื่องาน (ไม่บังคับ)">
      <button type="button" class="btn" id="cfrun">ส่งงานเข้า ComfyUI</button></section></details>` : ''}
    <section class="card" style="gap:8px" id="cfjobs">${cfJobsHtml()}</section>
  </main>${nav('profile')}`;
  cfBindJobs(); cfHdRound();
  const sure = (b, m) => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = m; return false; };
  $('#cfsave').onclick = async () => { try { const x = await api('api/comfy/config', { method: 'PUT', body: { base: $('#cfbase').value } }); CF.cfg.base = $('#cfbase').value.trim(); CF.cfg.url = x.url; toast('บันทึกแล้ว'); CF.test = null; drawComfy(); } catch (e) { toast(e.message); } };
  CF_REST(W, c, sure);
}
// ⬆️ รอบ HD + งานที่พักไว้: สรุปเวลา/ค่า pod แล้วกดส่งทีเดียว
async function cfHdRound() {
  const box = $('#cfhdround'); if (!box) return;
  const held = CF.jobs.filter((j) => j.status === 'held'); const other = held.filter((j) => j.wf !== 'hd').length;
  let r = null; try { r = await api('api/comfy/hdround'); } catch {}
  if (!held.length && !r?.n) { box.innerHTML = ''; return; }
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)} ชม. ${m % 60} นาที` : `${m} นาที`);
  box.innerHTML = `<section class="card" style="gap:6px;padding:12px;border:1px solid var(--accent, #c8f031)">
    ${r?.n ? `<b>⬆️ คิว HD: ${r.n} งาน</b><span class="muted" style="font-size:13px">วิดีโอรวม ${Math.round(r.videoSecs / 60 * 10) / 10} นาที${r.unknown ? ` (+${r.unknown} คลิปไม่รู้ความยาว คิด 30 วิ)` : ''}${r.images ? ` · ภาพ ${r.images}` : ''} · ประมาณ <b>${hm(r.estMin)}</b> · ค่า pod ~<b>$${r.estCost}</b> (คิดที่ ${r.rate} วิ ต่อวิดีโอ 1 วิ · $${r.podRate}/ชม.)</span>
    <span class="muted" style="font-size:12px">💡 แนะนำทำรวดเดียวเป็นรอบ HD: เปิด pod ตั้งค่าเสร็จแล้วกดเริ่ม · เสร็จแล้วปิด pod ทันที · ถ้าวัดแล้วการ์ดแรงกว่าคุ้มกว่า ให้เปิดการ์ดนั้นสำหรับรอบ HD</span>
    <button type="button" class="btn sm" data-cfround="hd" style="align-self:flex-start">▶️ เริ่มรอบ HD (${r.n} งาน)</button>` : ''}
    ${other ? `<b style="margin-top:4px">⏸️ งานอื่นที่พักไว้: ${other} งาน</b><button type="button" class="btn ghost sm" data-cfround="other" style="align-self:flex-start">▶️ ส่งต่องานที่พักทั้งหมด (${other})</button>` : ''}</section>`;
  box.querySelectorAll('[data-cfround]').forEach((b) => b.onclick = async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้งเพื่อยืนยัน (ส่งเข้า pod ทันทีถ้าเปิดอยู่)'; return; }
    b.disabled = true; const hd = b.dataset.cfround === 'hd';
    try { const ids = hd ? null : held.filter((j) => j.wf !== 'hd').map((j) => j.id); const x = await api('api/comfy/resume', { method: 'POST', body: hd ? { hd: true } : { ids } }); toast(`ส่งต่อแล้ว ${x.resumed.length} งาน · ระบบส่งเข้า pod เองเมื่อออนไลน์`); cfPoll(true); } catch (e) { b.disabled = false; toast(e.message); }
  });
}
function cfJobsHtml() {
  return `<div class="row between"><b>📦 งานล่าสุด</b><button type="button" class="btn ghost sm" id="cfref">รีเฟรช</button></div>
      ${CF.jobs.length ? CF.jobs.map((j) => `<div class="card" style="padding:10px;gap:6px;background:var(--s2)"><div class="row between" style="gap:6px;flex-wrap:wrap"><b style="font-size:14px">${esc(j.label || j.wfName)}</b><span style="font-size:12px">${cfStatus(j)}</span></div>
        <span class="muted" style="font-size:12px">${esc(j.wfName)} · ${new Date(j.at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}${j.done ? ` · ใช้ ${Math.max(1, Math.round((j.done - j.at) / 1000))} วิ` : ''}</span>
        ${j.error ? `<span style="font-size:12px;color:#c33">${esc(j.error)}</span>` : ''}${cfMedia(j, true)}
        <div class="row" style="gap:6px;justify-content:flex-end;flex-wrap:wrap">${['waiting', 'queued'].includes(j.status) ? `<button type="button" class="btn ghost sm" data-cfhold="${j.id}" title="ถอนออกจากคิว เก็บไว้ส่งรอบหน้า (ไม่กระทบงานที่กำลังรัน)">⏸️ พักไว้รอบหน้า</button>` : ''}${j.status === 'held' ? `<button type="button" class="btn sm" data-cfresume="${j.id}">▶️ ส่งต่อ</button>` : ''}<button type="button" class="btn ghost sm" data-cfjdel="${j.id}">${['waiting', 'queued', 'running', 'held'].includes(j.status) ? 'ยกเลิก' : 'ลบ'}</button></div></div>`).join('') : '<span class="muted" style="font-size:13px">ยังไม่มีงาน</span>'}`;
}
function cfBindJobs() {
  const sure = (b, m) => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = m; return false; };
  $('#cfref').onclick = () => cfPoll(true);
  app.querySelectorAll('[data-cfpose]').forEach((b) => b.onclick = () => { const [job, f] = b.dataset.cfpose.split('|'); DM.add = dmNew(`job:${job}|${f}`, '', { askSlug: true, src: { job, f }, preview: `api/comfy/out/${job}/${f}` }); cfRenderJobs(); });
  dmBindForm(cfRenderJobs);
  app.querySelectorAll('[data-cfhold],[data-cfresume]').forEach((b) => b.onclick = async () => { const hold = !!b.dataset.cfhold; const id = b.dataset.cfhold || b.dataset.cfresume; b.disabled = true;
    try { const x = await api(`api/comfy/jobs/${id}/${hold ? 'hold' : 'resume'}`, { method: 'POST', body: {} }); const i = CF.jobs.findIndex((j) => j.id === id); if (i >= 0) CF.jobs[i] = x.job; toast(hold ? 'พักไว้แล้ว · กด ▶️ ส่งต่อ เมื่อพร้อม' : 'ส่งต่อแล้ว · ระบบส่งเข้า pod เองเมื่อออนไลน์'); cfPoll(true); } catch (e) { b.disabled = false; toast(e.message); } });
  app.querySelectorAll('[data-cfjdel]').forEach((b) => b.onclick = async () => { if (!sure(b, 'แตะอีกครั้ง')) return; try { await api(`api/comfy/jobs/${b.dataset.cfjdel}`, { method: 'DELETE' }); CF.jobs = CF.jobs.filter((j) => j.id !== b.dataset.cfjdel); cfRenderJobs(); } catch (e) { toast(e.message); } });
  clearTimeout(CF.t); if (CF.jobs.some((j) => ['waiting', 'queued', 'running'].includes(j.status) || jhdBusy(j))) CF.t = setTimeout(() => cfPoll(), 5000);
}
function cfRenderJobs() { const el = $('#cfjobs'); if (!el) return; el.innerHTML = cfJobsHtml(); cfBindJobs(); }
function CF_REST(W, c, sure) {
  const hds = $('#cfhdsave'); if (hds) hds.onclick = async () => { const body = { hdHold: $('#cfhdhold').checked, hdTile: Number($('#cfhdtile').value), hdRate: Number($('#cfhdrate').value), podRate: Number($('#cfpodrate').value) }; try { await api('api/comfy/config', { method: 'PUT', body }); Object.assign(CF.cfg, body); toast('บันทึกตั้งค่า HD แล้ว'); cfHdRound(); } catch (e) { toast(e.message); } };
  const hdh = $('#cfhdhold'); if (hdh) hdh.onchange = async () => { try { await api('api/comfy/config', { method: 'PUT', body: { hdHold: hdh.checked } }); CF.cfg.hdHold = hdh.checked; toast(hdh.checked ? 'กด HD = เก็บในคิว HD ก่อน' : 'กด HD = ส่งเข้าคิว pod ทันที'); } catch (e) { toast(e.message); } };
  const ctw = $('#cftwo'); if (ctw) ctw.onchange = async () => { try { await api('api/comfy/config', { method: 'PUT', body: { two: ctw.value } }); CF.cfg.two = ctw.value; toast('ตั้งแล้ว · ใช้กับคลิป 🎭 ที่สั่งต่อจากนี้'); } catch (e) { toast(e.message); } };
  $('#cftails').onclick = async () => { try { const v = Number($('#cftail').value); await api('api/comfy/config', { method: 'PUT', body: { tail: v } }); CF.cfg.tail = Math.max(0, Math.min(1.5, Math.round(v * 10) / 10)); toast(`ช่วงค้างท้ายคลิป ${CF.cfg.tail} วิ · ใช้กับคลิปที่ทำต่อจากนี้`); drawComfy(); } catch (e) { toast(e.message); } };
  $('#cftest').onclick = async (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'กำลังทดสอบ…'; try { CF.test = await api('api/comfy/test'); } catch (x) { CF.test = { ok: false, error: x.message }; } drawComfy(); };
  $('#cfwf').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const fd = new FormData(); fd.append('file', f); fd.append('name', $('#cfwn').value || f.name.replace(/\.json$/i, ''));
    try { const x = await api('api/comfy/workflows', { method: 'POST', body: fd }); toast(`เพิ่ม workflow แล้ว · พบ ${x.inputs.length} ช่อง`); CF.sel = x.id; await comfyView(); } catch (x) { toast(x.message); } };
  const wfold = $('#cfwfold'); if (wfold) wfold.ontoggle = () => { CF.wfOpen = wfold.open; };
  app.querySelectorAll('[data-cfsel]').forEach((b) => b.onclick = () => { CF.sel = b.dataset.cfsel; drawComfy(); setTimeout(() => $('#cfform')?.scrollIntoView({ behavior: 'smooth' }), 50); });
  app.querySelectorAll('[data-cfrole]').forEach((b) => b.onclick = async () => { const [k, id0] = b.dataset.cfrole.split('|'); const id = c[k] === id0 ? '' : id0;
    try { await api('api/comfy/config', { method: 'PUT', body: { [k]: id } }); c[k] = id; drawComfy(); toast(id ? ({ lipsync: 'ตั้งเป็นคลิปพูดแล้ว (ใช้กับปุ่ม 🎬 และลิปซิงก์คลิปเทรนด์)', motion: 'ตั้งเป็นภาพเคลื่อนไหวของบรรทัดบรรยายแล้ว (โหมดเล่าเรื่อง)', sfx: 'ตั้งเป็นเสียงเฉพาะจุดแล้ว (ใช้กับบรรทัดที่ใส่ 🔉)', lipsync2: 'ตั้งเป็นคลิปพูด 2 คนแล้ว (ใช้กับบรรทัดคู่ที่ติ๊ก 🎭 เข้าเฟรมรวม)' }[k] || 'ตั้งแล้ว · ใช้ในแท็บ 🕺 คลิปเทรนด์') : 'ยกเลิกแล้ว'); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-cflip]').forEach((b) => b.onclick = async () => { const id = c.lipsync === b.dataset.cflip ? '' : b.dataset.cflip; try { await api('api/comfy/config', { method: 'PUT', body: { lipsync: id } }); c.lipsync = id; drawComfy(); toast(id ? 'ตั้งเป็น workflow คลิปพูดแล้ว (ใช้กับปุ่ม 🎬 ในบทละคร)' : 'ยกเลิกแล้ว'); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-cfdel]').forEach((b) => b.onclick = async () => { if (!sure(b, 'แตะอีกครั้งเพื่อลบ')) return; try { await api(`api/comfy/workflows/${b.dataset.cfdel}`, { method: 'DELETE' }); await comfyView(); } catch (e) { toast(e.message); } });
  const run = $('#cfrun'); if (run) run.onclick = async () => {
    const fd = new FormData(); fd.append('wf', W.id); fd.append('label', $('#cflab').value); const vals = {};
    app.querySelectorAll('[data-cfi]').forEach((el) => { const i = W.inputs[Number(el.dataset.cfi)]; if (el.type === 'file') { if (el.files[0]) fd.append(`f:${i.key}`, el.files[0]); } else vals[i.key] = el.value; });
    fd.append('values', JSON.stringify(vals)); run.disabled = true; run.textContent = 'กำลังส่งงาน… (อัปโหลดไฟล์)';
    try { const x = await api('api/comfy/run', { method: 'POST', body: fd }); CF.jobs.unshift(x.job); toast(x.job.status === 'waiting' ? '🕒 pod ยังไม่เปิด · เก็บงานเข้าคิวแล้ว ส่งเองเมื่อ pod เปิด' : 'ส่งงานแล้ว · รอผลด้านล่าง'); } catch (e) { toast(e.message); }
    run.disabled = false; run.textContent = 'ส่งงานเข้า ComfyUI'; cfRenderJobs();
  };
}
async function cfPoll(force) {
  if (!location.hash.startsWith('#prompts?tab=comfy')) return;
  if (!force && [...document.querySelectorAll('#cfjobs video, #cfjobs audio')].some((m) => !m.paused)) { CF.t = setTimeout(() => cfPoll(), 5000); return; }
  try { CF.jobs = (await api('api/comfy/jobs')).items; } catch {}
  cfRenderJobs(); cfHdRound();
}
async function plibView(q) {
  const fid = q.get('f'); const kind = PLIB_K.some(([k, , on]) => k === q.get('k') && on) ? q.get('k') : 'scene';
  if (!fid) {
    const { folders } = await api('api/plib');
    app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('lib')}
      <section class="card"><b>โฟลเดอร์ของฉัน</b><span class="muted">เก็บฉากและตัวละครแยกตามเรื่อง เปิดกลับมาใช้ซ้ำได้ทุกเมื่อ · บันทึกได้จากปุ่ม 📁 หลังสร้างพรอมต์</span></section>
      <div class="grid2"><input id="nfn" type="text" maxlength="60" placeholder="ชื่อโฟลเดอร์ เช่น ละคร รักๆ"><button type="button" class="btn" id="nfb">+ สร้างโฟลเดอร์</button></div>
      ${folders.length ? `<div class="list">${folders.filter((f) => (f.depth || 1) === 1).map((f) => { const c = f.counts || {}; return `<a href="#prompts?tab=lib&f=${f.id}"><span><b>📁 ${esc(f.name)}${f.kids ? ` <span class="muted" style="font-weight:400">· โฟลเดอร์ย่อย ${f.kids}</span>` : ''}</b><br><span class="muted">บท ${c.script || 0} · เรื่อง ${c.story || 0} · ฉาก ${c.scene || 0} · ตัวละคร ${c.char || 0}</span></span><span aria-hidden="true">›</span></a>`; }).join('')}</div>`
        : '<section class="card"><b>ยังไม่มีโฟลเดอร์</b><span class="muted">สร้างโฟลเดอร์แรกด้านบน หรือกดบันทึกหลังสร้างพรอมต์</span></section>'}
    </main>${nav('profile')}`;
    $('#nfb').onclick = async () => { const n = $('#nfn').value.trim(); if (!n) return toast('พิมพ์ชื่อโฟลเดอร์'); try { const f = await api('api/plib/folders', { method: 'POST', body: { name: n } }); go(`prompts?tab=lib&f=${f.id}`); } catch (e) { toast(e.message); } };
    return;
  }
  const [{ folder, items }, { folders: all }] = await Promise.all([api(`api/plib/folders/${encodeURIComponent(fid)}/items?kind=${kind}`), api('api/plib')]);
  const kl = PLIB_K.find(([k]) => k === kind)[1];
  for (const f of all) f.depth = f.depth || 1;
  const me = all.find((f) => String(f.id) === String(folder.id)) || { depth: 1, label: folder.name };
  const chain = []; for (let x = me; x; x = all.find((f) => String(f.id) === String(x.parent_id))) chain.unshift(x);
  const subs = all.filter((f) => String(f.parent_id) === String(folder.id));
  const under = (id) => { const ids = new Set([String(id)]); let grew = true; while (grew) { grew = false; for (const f of all) if (f.parent_id && ids.has(String(f.parent_id)) && !ids.has(String(f.id))) { ids.add(String(f.id)); grew = true; } } return ids; };
  const mine = under(folder.id); const hMe = Math.max(...[...mine].map((id) => (all.find((f) => String(f.id) === id)?.depth || 1) - me.depth + 1));
  const moveTo = all.filter((f) => !mine.has(String(f.id)) && f.depth + hMe <= F_MAXD);
  app.innerHTML = `${topbar(`📁 ${folder.name}`, 'prompts?tab=lib')}<main>${PS_TABS('lib')}
    <nav class="muted" aria-label="ตำแหน่งโฟลเดอร์" style="font-size:13px"><a href="#prompts?tab=lib">โฟลเดอร์</a>${chain.map((x) => ` › ${String(x.id) === String(folder.id) ? `<b>${esc(x.name)}</b>` : `<a href="#prompts?tab=lib&f=${x.id}">${esc(x.name)}</a>`}`).join('')}</nav>
    <section class="card" style="gap:8px"><b>📁 โฟลเดอร์ย่อย (${subs.length})</b>
      ${subs.length ? `<div class="list">${subs.map((f) => { const c = f.counts || {}; return `<a href="#prompts?tab=lib&f=${f.id}"><span><b>📁 ${esc(f.name)}${f.kids ? ` <span class="muted" style="font-weight:400">· ย่อย ${f.kids}</span>` : ''}</b><br><span class="muted">บท ${c.script || 0} · ฉาก ${c.scene || 0} · ตัวละคร ${c.char || 0} · สินค้า ${c.prop || 0}</span></span><span>›</span></a>`; }).join('')}</div>` : ''}
      ${me.depth < F_MAXD ? `<div class="grid2"><input id="nsf" type="text" maxlength="60" placeholder="ชื่อโฟลเดอร์ย่อย เช่น EP1"><button type="button" class="btn ghost" id="nsb">+ โฟลเดอร์ย่อย</button></div>` : `<span class="muted" style="font-size:13px">ชั้นที่ ${F_MAXD} แล้ว (ซ้อนได้ไม่เกิน ${F_MAXD} ชั้น)</span>`}
    </section>
    <div class="grid3" role="group" aria-label="หมวด">${PLIB_K.map(([k, l, on]) => (on ? `<a class="btn ${k === kind ? '' : 'dark'} sm" href="#prompts?tab=lib&f=${folder.id}&k=${k}" style="text-decoration:none">${l}</a>` : `<button type="button" class="btn ghost sm" data-soon="1" style="flex-direction:column;gap:0;white-space:normal;line-height:1.25;height:auto;padding:6px 4px;opacity:.75"><span>${l}</span><span class="muted" style="font-size:11px">เร็วๆ นี้</span></button>`)).join('')}</div>
    <div class="row between"><h2>${kl} (${items.length})</h2><a class="btn ghost sm" href="${kind === 'char' ? '#prompts?tab=char' : kind === 'prop' ? '#prompts?tab=prop&new=1' : '#prompts?tab=scene'}">+ สร้างใหม่</a></div>
    ${items.length ? `<div class="list">${items.map((it) => `<div style="display:flex;align-items:center;gap:8px"><button type="button" class="card" data-open="${it.id}" style="flex:1;text-align:left;padding:12px;gap:2px;cursor:pointer"><b style="font-size:15px">${esc(it.title)}</b><span class="muted" style="font-size:12px">${new Date(it.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} · แตะเพื่อเปิดใช้</span></button><button type="button" class="btn ghost sm" data-del="${it.id}" aria-label="ลบ">ลบ</button></div>`).join('')}</div>`
      : `<section class="card"><b>ยังไม่มี${kl.replace(/^\S+\s/, '')}ในโฟลเดอร์นี้</b><span class="muted">สร้างแล้วกด 📁 บันทึกลงโฟลเดอร์ เลือกโฟลเดอร์ "${esc(folder.name)}"</span></section>`}
    <label class="f" for="fmv">ย้ายโฟลเดอร์นี้ไปไว้ใน<select id="fmv"><option value="">— ชั้นบนสุด —</option>${moveTo.map((f) => `<option value="${f.id}"${String(f.id) === String(me.parent_id) ? ' selected' : ''}>${esc(fLabel(f))}</option>`).join('')}</select></label>
    <div class="grid2"><button type="button" class="btn dark" id="frn">เปลี่ยนชื่อโฟลเดอร์</button><button type="button" class="btn ghost" id="fdl">ลบโฟลเดอร์</button></div>
  </main>${nav('profile')}`;
  const nsb = $('#nsb'); if (nsb) nsb.onclick = async () => { const n = $('#nsf').value.trim(); if (!n) return toast('พิมพ์ชื่อโฟลเดอร์ย่อย'); try { const f = await api('api/plib/folders', { method: 'POST', body: { name: n, parentId: folder.id } }); go(`prompts?tab=lib&f=${f.id}`); } catch (e) { toast(e.message); } };
  $('#fmv').onchange = async (e) => { try { await api(`api/plib/folders/${folder.id}`, { method: 'PATCH', body: { parentId: e.target.value || null } }); toast('ย้ายแล้ว'); plibView(q); } catch (x) { toast(x.message); plibView(q); } };
  app.querySelectorAll('[data-soon]').forEach((b) => b.onclick = () => toast('หมวดนี้กำลังพัฒนา เร็วๆ นี้'));
  app.querySelectorAll('[data-open]').forEach((b) => b.onclick = async () => { try { plibOpen(await api(`api/plib/items/${b.dataset.open}`)); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'ยืนยันลบ'; return; } try { await api(`api/plib/items/${b.dataset.del}`, { method: 'DELETE' }); plibView(q); } catch (e) { toast(e.message); } });
  $('#frn').onclick = async () => { const n = prompt('ชื่อโฟลเดอร์ใหม่', folder.name); if (!n || !n.trim()) return; try { await api(`api/plib/folders/${folder.id}`, { method: 'PATCH', body: { name: n } }); plibView(q); } catch (e) { toast(e.message); } };
  $('#fdl').onclick = async (e) => { const b = e.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `แตะอีกครั้ง: ลบโฟลเดอร์${subs.length ? ` + โฟลเดอร์ย่อย ${subs.length}` : ''} และทุกรายการข้างใน`; return; } try { await api(`api/plib/folders/${folder.id}`, { method: 'DELETE' }); toast('ลบโฟลเดอร์แล้ว'); go('prompts?tab=lib'); } catch (x) { toast(x.message); } };
}
// ---------- 📦 สินค้า / วัตถุ: ภาพจริง + ลิงก์ขาย + จุดขาย + วิธีใช้กับตัวละคร · ใช้เป็นภาพอ้างอิงในภาพช็อต ----------
const PR_LINKS = [['shopee', 'Shopee'], ['tiktok', 'TikTok'], ['lazada', 'Lazada'], ['facebook', 'Facebook'], ['google', 'Google']];
// วิธีใช้สินค้าในภาพ → คำพรอมต์ (N = เลขภาพอ้างอิงของสินค้า)
const PR_USES = [
  ['hold', 'ถือ', (n) => `holding the product from image${n} in one hand, clearly visible`],
  ['wear', 'สวม/ใส่', (n) => `wearing the product from image${n}`],
  ['drape', 'พาดบ่า/คล้อง', (n) => `with the product from image${n} draped over the shoulder`],
  ['use', 'ใช้งาน', (n) => `using the product from image${n} naturally`],
  ['place', 'วางในฉาก', (n) => `with the product from image${n} placed naturally in the scene, clearly visible`],
];
// แทรกช็อตสินค้า (คลิปหมุนรอบ/คลิปจริง หรือภาพต้นแบบซูมช้า) ต่อจากบรรทัดนี้ตอนต่อคลิป
const prInsSel = (L, li) => {
  if (!SCV?.admin) return ''; const ps = (DM.props || []).filter((p) => p.imgs.length || p.assets?.spin); if (!ps.length) return '';
  const cur = L.ins ? `${L.ins.slug}|${L.ins.sec}` : '';
  return `<select data-lins="${li}" style="font-size:13px" aria-label="แทรกช็อตสินค้าหลังบรรทัดนี้"><option value="">แทรกช็อตสินค้าหลังบรรทัดนี้: ไม่แทรก</option>${ps.flatMap((p) => [1.5, 2.5, 4].map((sec) => [`${p.slug}|${sec}`, `แทรก ${p.title} ${sec} วิ${p.assets?.spin ? ' (คลิป)' : ' (ภาพซูม)'}`])).map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
};
// เลือกสินค้าที่ตัวละครใช้ในบรรทัดนี้ (ใช้กับปุ่ม 🎨 ภาพช็อต)
const prLineSel = (L, li) => {
  if (!SCV?.admin || !L.c || L.c === '_nar') return ''; const ps = (DM.props || []).filter((p) => p.imgs.length); if (!ps.length) return '';
  const cur = L.prop ? `${L.prop.slug}|${L.prop.use}` : '';
  const opts = ps.flatMap((p) => (p.uses?.length ? p.uses : ['hold']).filter((u) => u !== 'place').map((u) => [`${p.slug}|${u}`, `${p.title} · ${prUseLabel(u)}`]));
  return `<select data-lprop="${li}" style="font-size:13px" aria-label="ตัวละครใช้สินค้า"><option value="">📦 ไม่ใช้สินค้า</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>📦 ${esc(l)}</option>`).join('')}</select>`;
};
const prUseLabel = (u) => (PR_USES.find(([k]) => k === u) || [, u])[1];
const prUseText = (u, n) => `${(PR_USES.find(([k]) => k === u) || PR_USES[4])[2](n)}, keeping the exact shape, colors, pattern, logo and material of the product from image${n}`;
let PR = { items: [], folders: [], fid: '', edit: null, busy: false };
async function prLoad() { const [p, f] = await Promise.all([api('api/drama/products'), api('api/plib')]); PR.items = p.items; PR.folders = f.folders; DM.props = p.items; }
const prMain = (p) => p?.imgs?.find((x) => x.id === p.main) || p?.imgs?.[0];
async function propView(q) {
  await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('prop')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  await prLoad();
  const id = q?.get('id'); const isNew = q?.get('new') === '1';
  if (q?.get('imp') === '1') { PR.edit = null; return drawPropImport(); }
  if (id) { const p = PR.items.find((x) => String(x.itemId) === String(id)); const it = p ? null : await api(`api/plib/items/${encodeURIComponent(id)}`).catch(() => null);
    PR.edit = p ? prDraft(p) : it ? prDraft({ itemId: it.id, title: it.title, slug: it.data?.slug || '', links: it.data?.links || {}, pitch: it.data?.pitch || '', uses: it.data?.uses || [], folderId: it.folder_id, aff: it.data?.aff || null, imgs: [] }) : null; }
  else if (isNew) PR.edit = prDraft({});
  else PR.edit = null;
  PR.edit ? drawPropEdit() : drawPropList();
}
const prDraft = (p) => ({ itemId: p.itemId || null, title: p.title || '', slug: p.slug || '', links: { ...Object.fromEntries(PR_LINKS.map(([k]) => [k, ''])), ...(p.links || {}) }, pitch: p.pitch || '', uses: p.uses?.length ? [...p.uses] : ['hold'], folderId: p.folderId ? String(p.folderId) : String(PR.folders[0]?.id || ''), folderName: '', imgs: p.imgs || [], main: p.main || '', assets: p.assets || {}, size: { w: p.size?.w || '', h: p.size?.h || '', d: p.size?.d || '' }, src: p.src === 'online' ? 'online' : 'own', aff: p.aff || null, files: [] });
// ขนาดจริงของสินค้า → ประโยคบอก AI (ไม่มีขนาด = ไม่ใส่)
const prSize = (p) => { const z = p?.size || {}; const v = ['w', 'h', 'd'].map((k) => Number(z[k]) || 0); if (!v.some(Boolean)) return '';
  const parts = [['wide', v[0]], ['tall', v[1]], ['deep', v[2]]].filter(([, n]) => n).map(([l, n]) => `${n} cm ${l}`); return `Real size of the ${p.title || 'product'}: about ${parts.join(', ')}; keep this scale relative to people and furniture.`; };
const PR_ROLES = [['', 'ภาพนี้คือ…'], ['front', 'ด้านหน้า'], ['side', 'ด้านข้าง'], ['back', 'ด้านหลัง'], ['top', 'ด้านบน'], ['logo', 'โลโก้/ฉลาก'], ['hand', 'มือถือ (บอกขนาด)'], ['angle', 'มุมจาก 3D'], ['other', 'อื่นๆ']];
// ===== 📦 โมเดล 3D: อัป .glb → หมุนดูในเบราว์เซอร์ → เก็บ 6 มุม (รูปทรงตรงกันทุกมุม) + คลิปหมุนรอบ (ใช้แทรกตอนต่อคลิป) =====
let P3 = null; // { slug, r, scene, cam, ctl, model, raf }
function pr3dHtml(E) {
  const a = E.assets || {};
  return `<section class="ig-step"><h2><span class="ig-no">4</span>โมเดล 3D และคลิปสินค้า <span class="muted">ไม่บังคับ</span></h2>
    <span class="bd-hint">มีไฟล์ .glb แล้วจะได้ภาพทุกมุมที่รูปทรงตรงกันจริง และคลิปหมุนรอบสำหรับแทรกในละคร · ทำ .glb จากภาพสินค้าได้ที่เว็บ Hunyuan3D, Tripo หรือ Meshy · เหมาะกับของแข็ง (ขวด กล่อง ซอง) ผ้าใช้ภาพถ่ายจริงดีกว่า</span>
    ${a.glb ? `<div class="p3-view" id="p3box"><canvas id="p3c" aria-label="โมเดล 3D หมุนได้"></canvas><span class="p3-tip">ลากเพื่อหมุน · หมุนให้เห็นด้านหน้าก่อนกดเก็บมุม</span></div>
      <div class="bd-acts"><button type="button" class="btn sm" id="p3shots">เก็บ 6 มุมเข้าคลัง</button><button type="button" class="btn ghost sm" id="p3spin">อัดคลิปหมุนรอบ 6 วิ</button><button type="button" class="btn ghost sm" id="p3reset">ตั้งมุมกล้องใหม่</button></div>` : ''}
    <div class="bd-acts"><label class="btn ghost sm" for="p3glb">${a.glb ? 'เปลี่ยนไฟล์ 3D' : 'อัปไฟล์ 3D (.glb)'}</label><input id="p3glb" type="file" accept=".glb,model/gltf-binary" hidden>${a.glb ? '<button type="button" class="btn ghost sm" id="p3delglb">ลบ 3D</button>' : ''}</div>
    <span class="ig-cap">คลิปสินค้า (แทรกตอนต่อคลิปละคร)</span>
    ${a.spin ? `<video src="${a.spin.url}" controls playsinline muted loop style="width:100%;max-width:320px;border-radius:12px;background:#fff"></video>` : '<span class="muted" style="font-size:13px">ยังไม่มี · อัดจากโมเดล 3D หรืออัปคลิปถ่ายจริง</span>'}
    <div class="bd-acts"><label class="btn ghost sm" for="p3vid">${a.spin ? 'เปลี่ยนเป็นคลิปถ่ายจริง' : 'อัปคลิปถ่ายจริง (.mp4)'}</label><input id="p3vid" type="file" accept="video/mp4,video/webm" hidden>${a.spin ? '<button type="button" class="btn ghost sm" id="p3delspin">ลบคลิป</button>' : ''}</div>
  </section>`;
}
async function p3up(E, kind, blob, name) {
  const fd = new FormData(); fd.append('kind', kind); fd.append('file', blob, name);
  const x = await api(`api/drama/props/${E.slug}/asset`, { method: 'POST', body: fd }); E.assets = x.item.assets; E.imgs = x.item.imgs; return x;
}
function p3stop(only) { const st = only || P3; if (!st || st.dead) return; st.dead = true; cancelAnimationFrame(st.raf); st.ro?.disconnect(); st.r?.dispose(); if (P3 === st) P3 = null; }
async function pr3dBind(E, keep) {
  const re = () => { keep(); p3stop(); drawPropEdit(); };
  const pick = (id, kind) => { const inp = $(id); if (inp) inp.onchange = async () => { const f = inp.files[0]; if (!f) return; if (f.size > 120e6) return toast('ไฟล์ใหญ่เกิน 120MB'); toast('กำลังอัป…'); try { await p3up(E, kind, f, f.name); toast(kind === 'glb' ? 'อัปโมเดล 3D แล้ว · ขึ้น Drive อัตโนมัติ' : 'อัปคลิปแล้ว · ขึ้น Drive อัตโนมัติ'); } catch (e) { toast(e.message); } re(); }; };
  pick('#p3glb', 'glb'); pick('#p3vid', 'spin');
  for (const [id, kind] of [['#p3delglb', 'glb'], ['#p3delspin', 'spin']]) { const b = $(id); if (b) b.onclick = async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้งเพื่อลบ'; return; } try { const x = await api(`api/drama/props/${E.slug}/asset/${kind}`, { method: 'DELETE' }); E.assets = x.item.assets; } catch (e) { toast(e.message); } re(); }; }
  if (!E.assets?.glb || !$('#p3c')) return;
  p3stop();
  let T; try { T = await import('./vendor/three3d.js'); } catch { return toast('โหลดตัวแสดง 3D ไม่สำเร็จ'); }
  const { THREE, GLTFLoader, OrbitControls, RoomEnvironment } = T;
  const cv = $('#p3c'); if (!cv) return;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: false });
  r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#ffffff');
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(3, 5, 4); scene.add(key, new THREE.HemisphereLight('#ffffff', '#d8d8d8', 0.6));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100); const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.enablePan = false;
  const st = { slug: E.slug, r, scene, cam, ctl, raf: 0 }; P3 = st;
  const size = () => { const w = cv.parentElement.clientWidth; r.setSize(w, w, false); cv.style.width = `${w}px`; cv.style.height = `${w}px`; cam.aspect = 1; cam.updateProjectionMatrix(); };
  st.ro = new ResizeObserver(size); st.ro.observe(cv.parentElement); size();
  let fit = null;
  try {
    const g = await new GLTFLoader().loadAsync(E.assets.glb.url); const model = g.scene; scene.add(model);
    const box = new THREE.Box3().setFromObject(model); const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
    model.position.sub(c); const rad = sz.length() / 2 || 1; const dist = rad / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.05;
    fit = () => { cam.position.set(0, rad * 0.15, dist); ctl.target.set(0, 0, 0); cam.near = dist / 100; cam.far = dist * 10; cam.updateProjectionMatrix(); ctl.update(); };
    fit(); st.dist = dist; st.rad = rad;
  } catch (e) { toast('เปิดไฟล์ 3D ไม่ได้ (ไฟล์เสีย?)'); return; }
  const loop = () => { if (st.dead || !document.body.contains(cv)) return p3stop(st); if (!st.hold) { ctl.update(); r.render(scene, cam); } st.raf = requestAnimationFrame(loop); }; loop();
  $('#p3reset').onclick = () => fit();
  // มุมกล้องรอบวัตถุ เทียบกับมุมที่พี่หมุนไว้ (= ด้านหน้า)
  const orbit = (az, el) => { const o = cam.position.clone().sub(ctl.target); const sph = new THREE.Spherical().setFromVector3(o); sph.theta += THREE.MathUtils.degToRad(az); sph.phi = THREE.MathUtils.degToRad(90 - el); sph.radius = st.dist; cam.position.setFromSpherical(sph).add(ctl.target); cam.lookAt(ctl.target); };
  const shot = (w = 1024) => new Promise((ok) => { const ow = cv.width; r.setSize(w, w, false); r.render(scene, cam); cv.toBlob((b) => { r.setSize(ow, ow, false); ok(b); }, 'image/png'); });
  $('#p3shots').onclick = async (ev) => {
    const b = ev.currentTarget; if ((E.imgs.length + 6) > 60) return toast('คลังสินค้านี้ภาพเยอะเกิน ลบภาพที่ไม่ใช้ก่อน');
    b.disabled = true; ctl.enabled = false; st.hold = true; const home = cam.position.clone(); const views = [[0, 8, 'front'], [45, 12, 'angle'], [90, 8, 'side'], [180, 8, 'back'], [-45, 30, 'angle'], [0, 60, 'top']];
    try {
      for (const [i, [az, el, role]] of views.entries()) { b.textContent = `กำลังเก็บ ${i + 1}/6…`; cam.position.copy(home); orbit(az, el); const blob = await shot();
        const fd = new FormData(); fd.append('img', blob, `3d_${i + 1}.png`); fd.append('role', role === 'front' || role === 'side' || role === 'back' || role === 'top' ? role : 'angle');
        const x = await api(`api/drama/props/${E.slug}/imgs`, { method: 'POST', body: fd }); E.imgs = x.item.imgs; }
      toast('เก็บ 6 มุมแล้ว · ขึ้น Drive อัตโนมัติ');
    } catch (e) { toast(e.message); }
    cam.position.copy(home); ctl.enabled = true; re();
  };
  $('#p3spin').onclick = async (ev) => {
    const b = ev.currentTarget; const types = ['video/mp4;codecs=avc3', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mt = types.find((t) => window.MediaRecorder?.isTypeSupported?.(t)); if (!mt || !cv.captureStream) return toast('เบราว์เซอร์นี้อัดคลิปไม่ได้ ลองใน Chrome หรือ Safari รุ่นใหม่');
    b.disabled = true; ctl.enabled = false; st.hold = true; const home = cam.position.clone(); const ow = cv.width; r.setSize(1080, 1080, false); r.render(scene, cam);
    const chunks = []; const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mt, videoBitsPerSecond: 8e6 }); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((ok) => { rec.onstop = ok; }); rec.start(250);
    const t0 = performance.now(); const D = 6000;
    await new Promise((ok) => { const step = () => { const k = Math.min(1, (performance.now() - t0) / D); cam.position.copy(home); orbit(k * 360, 10); r.render(scene, cam); b.textContent = `กำลังอัด ${Math.ceil((1 - k) * 6)} วิ…`; k < 1 ? requestAnimationFrame(step) : ok(); }; step(); });
    rec.stop(); await done; r.setSize(ow, ow, false); cam.position.copy(home); ctl.enabled = true;
    try { const ext = mt.startsWith('video/mp4') ? 'mp4' : 'webm'; await p3up(E, 'spin', new Blob(chunks, { type: mt.split(';')[0] }), `spin.${ext}`); toast('เก็บคลิปหมุนรอบแล้ว · ใช้แทรกตอนต่อคลิปได้'); } catch (e) { toast(e.message); }
    re();
  };
}
// ราคา · ค่าคอม (สินค้า Affiliate)
const prAffLine = (p) => { const a = p?.aff; if (!a?.price) return ''; return `<span class="pr-price">฿${Number(a.price).toLocaleString()}${a.rate ? ` · คอม ${a.rate}% <b>≈฿${(Math.round(a.price * a.rate) / 100).toLocaleString()}</b>` : ''}</span>`; };
// ===== 📥 นำเข้าสินค้า Affiliate: ชุดพร้อมใช้ (กดครั้งเดียว) หรือวางแถวจาก Google Sheet =====
let PI = { packs: [], job: null, poll: 0, paste: '', folder: '' };
async function drawPropImport() {
  try { const x = await api('api/drama/products/packs'); PI.packs = x.packs; PI.job = x.job; } catch (e) { toast(e.message); }
  const J = PI.job; const run = J?.running;
  app.innerHTML = `${topbar('นำเข้าสินค้า Affiliate', 'prompts?tab=prop')}<main class="ig">${PS_TABS('prop')}
    <p class="bd-hint">ระบบโหลดภาพจากร้านให้เอง สร้างสินค้าในหมวด ตั้งภาพแรกเป็น ⭐ ใส่ลิงก์ Affiliate ราคา และค่าคอม แล้วขึ้น Drive <code>prop/</code> อัตโนมัติ · นำเข้าซ้ำได้ สินค้าเดิมแค่อัปเดตราคา/ค่าคอม ไม่สร้างซ้ำ</p>
    ${J ? `<section class="card" id="pijob"><b>${run ? 'กำลังนำเข้า…' : 'นำเข้าเสร็จแล้ว'} · 📁 ${esc(J.folder)}</b>
      <div class="pi-bar"><i style="width:${J.total ? Math.round(J.done / J.total * 100) : 0}%"></i></div>
      <span class="muted">${J.done}/${J.total} สินค้า · ใหม่ ${J.made} · อัปเดต ${J.updated} · ภาพ ${J.imgs}</span>
      ${J.fails?.length ? `<details><summary>ไม่สำเร็จ ${J.fails.length} รายการ</summary><ul>${J.fails.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></details>` : ''}
      ${!run ? '<a class="btn ghost sm" href="#prompts?tab=prop" style="text-decoration:none">ดูคลังสินค้า</a>' : ''}</section>` : ''}
    <section class="ig-step"><h2><span class="ig-no">1</span>ชุดสินค้าพร้อมนำเข้า</h2>
      ${PI.packs.length ? PI.packs.map((p) => `<article class="pi-pack"><div class="row between"><b>${esc(p.name)}</b><span class="muted">📁 ${esc(p.folder)}</span></div>
        ${p.note ? `<span class="muted" style="font-size:13px">${esc(p.note)}</span>` : ''}
        <div class="pi-items">${p.items.map((x) => `<span>${esc(x.title)} <b>฿${Number(x.price).toLocaleString()}</b>${x.rate ? ` · ${x.rate}%` : ''}</span>`).join('')}</div>
        <div class="row between"><span class="muted">${p.have ? `อยู่ในคลังแล้ว ${p.have}/${p.count}` : `${p.count} สินค้า`}</span><button type="button" class="btn sm" data-pipack="${esc(p.id)}" ${run ? 'disabled' : ''}>${p.have >= p.count ? '🔄 อัปเดตราคา/ภาพ' : p.have ? '📥 นำเข้าที่เหลือ' : '📥 นำเข้าทั้งชุด'}</button></div></article>`).join('')
        : '<span class="muted">ยังไม่มีชุดสินค้าพร้อมนำเข้า</span>'}</section>
    <section class="ig-step"><h2><span class="ig-no">2</span>วางจาก Google Sheet <span class="muted">ไม่บังคับ</span></h2>
      <span class="bd-hint">คัดลอกแถวจากชีตสินค้า (รวมแถวหัวตาราง) มาวาง · ต้องมีคอลัมน์ <b>สินค้า</b> และ <b>ลิงก์ Affiliate</b> · ใช้ได้ด้วย: ราคา, ค่าคอม, ชื่อเต็มบน Shopee, ลิงก์สินค้า, ภาพ 1–5</span>
      <label class="f" for="pifold">หมวด (โฟลเดอร์)<input id="pifold" type="text" maxlength="60" value="${esc(PI.folder)}" placeholder="เช่น ร้านเหล้า-บาร์"></label>
      <label class="f" for="pipaste">แถวจากชีต<textarea id="pipaste" class="ig-ta" rows="5" placeholder="วางตรงนี้">${esc(PI.paste)}</textarea></label>
      <span class="muted" id="piinfo"></span>
      <button type="button" class="btn" id="pigo" ${run ? 'disabled' : ''}>📥 นำเข้าจากที่วาง</button></section>
  </main>${nav('profile')}`;
  const start = async (body) => { try { const x = await api('api/drama/products/import', { method: 'POST', body }); LIBP = null; ST_PROPS = null; toast(`เริ่มนำเข้า ${x.total} สินค้า`); PI.job = { running: true }; drawPropImport(); } catch (e) { toast(e.message); } };
  app.querySelectorAll('[data-pipack]').forEach((b) => b.onclick = () => start({ pack: b.dataset.pipack }));
  const parse = () => { PI.paste = $('#pipaste').value; PI.folder = $('#pifold').value; return piParse(PI.paste); };
  const info = () => { const it = parse(); $('#piinfo').textContent = PI.paste.trim() ? (it.length ? `อ่านได้ ${it.length} สินค้า` : 'ยังอ่านไม่ได้: ต้องมีแถวหัวตาราง มีคอลัมน์ สินค้า และ ลิงก์ Affiliate') : ''; };
  $('#pipaste').oninput = info; $('#pifold').oninput = () => { PI.folder = $('#pifold').value; }; info();
  $('#pigo').onclick = () => { const it = parse(); if (!PI.folder.trim()) return toast('ตั้งชื่อหมวดก่อน'); if (!it.length) return toast('ยังไม่มีสินค้าที่อ่านได้'); start({ folder: PI.folder.trim(), items: it }); };
  clearTimeout(PI.poll);
  if (run) PI.poll = setTimeout(() => { if (location.hash.includes('imp=1')) drawPropImport(); }, 2500);
}
// แถวจากชีต (คั่นด้วย Tab) → รายการนำเข้า · หาคอลัมน์จากหัวตาราง
function piParse(text) {
  const rows = String(text || '').split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim())).filter((r) => r.some(Boolean));
  const hi = rows.findIndex((r) => r.some((c) => /ลิงก์\s*affiliate/i.test(c))); if (hi < 0) return [];
  const H = rows[hi]; const col = (re) => H.findIndex((c) => re.test(c));
  const c = { t: col(/^สินค้า$|^ชื่อสินค้า$/), full: col(/ชื่อเต็ม/), link: col(/ลิงก์\s*affiliate/i), url: col(/^ลิงก์สินค้า/), price: col(/^ราคา/), rate: col(/^ค่าคอม/), sold: col(/ขายแล้ว/), star: col(/^ดาว/), imgs: H.map((h, i) => (/^ภาพ\s*\d/.test(h) ? i : -1)).filter((i) => i >= 0) };
  const num = (v) => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
  return rows.slice(hi + 1).map((r) => { const url = r[c.url] || ''; const m = url.match(/product\/(\d+)\/(\d+)|i\.(\d+)\.(\d+)/);
    return { title: r[c.t] || r[c.full] || '', pitch: c.full >= 0 && c.t >= 0 ? r[c.full] : '', link: r[c.link] || '', url, price: num(r[c.price]), rate: num(r[c.rate]), sold: num(r[c.sold]), star: num(r[c.star]),
      shopId: m ? m[1] || m[3] : '', itemId: m ? m[2] || m[4] : '', imgs: c.imgs.map((i) => r[i]).filter((u) => /^https:\/\//.test(u || '')) }; })
    .filter((x) => x.title && /^https:\/\//.test(x.link));
}
function drawPropList() {
  const folders = [...new Set(PR.items.map((p) => p.folder).filter(Boolean))];
  const list = PR.items.filter((p) => !PR.fid || p.folder === PR.fid);
  app.innerHTML = `${topbar('Studio', 'home')}<main class="ig">${PS_TABS('prop')}
    <p class="bd-hint">ภาพจริงของสินค้าคือภาพต้นแบบ ลายและโลโก้จะตรงตามสินค้า · ใส่ให้ตัวละครใช้ได้ในบทละคร</p>
    <div class="grid2"><a class="btn" href="#prompts?tab=prop&new=1" style="text-decoration:none">+ เพิ่มสินค้า</a><a class="btn dark" href="#prompts?tab=prop&imp=1" style="text-decoration:none">📥 นำเข้าสินค้า Affiliate</a></div>
    ${folders.length > 1 ? `<div class="chips"><button type="button" class="chip" data-pf="" aria-pressed="${!PR.fid}">ทั้งหมด</button>${folders.map((f) => `<button type="button" class="chip" data-pf="${esc(f)}" aria-pressed="${PR.fid === f}">📁 ${esc(f)}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="pr-grid">${list.map((p) => { const m = prMain(p); return `<article class="pr-card"><a href="#prompts?tab=prop&id=${p.itemId}" class="pr-img" aria-label="แก้ไข ${esc(p.title)}">${m ? `<img src="${m.url}" alt="" loading="lazy">` : '<span>ยังไม่มีภาพ</span>'}</a>
        <b>${esc(p.title)}</b>${prAffLine(p)}<span class="muted" style="font-size:12px">prop/${esc(p.slug)} · ${p.imgs.length} ภาพ${p.folder ? ` · 📁 ${esc(p.folder)}` : ''}</span>
        <div class="pr-badges">${PR_LINKS.filter(([k]) => p.links[k]).map(([k, l]) => `<button type="button" class="pr-copy" data-prcopy="${p.itemId}|${k}" title="คัดลอกลิงก์ ${esc(l)}">📋 ${l}</button>`).join('') || '<span class="muted" style="background:none;padding:0">ยังไม่มีลิงก์</span>'}</div>
        <div class="grid2"><a class="btn ghost sm" href="#prompts?tab=prop&id=${p.itemId}" style="text-decoration:none">แก้ไข</a><button type="button" class="btn dark sm" data-prmulti="${p.itemId}" ${m ? '' : 'disabled'}>🎨 หลายมุม</button></div></article>`; }).join('')}</div>`
      : '<section class="card"><b>ยังไม่มีสินค้า</b><span class="muted">กด + เพิ่มสินค้า แล้วแนบภาพจริงของสินค้า 1–5 ภาพ</span></section>'}
  </main>${nav('profile')}`;
  app.querySelectorAll('[data-pf]').forEach((b) => b.onclick = () => { PR.fid = b.dataset.pf; drawPropList(); });
  app.querySelectorAll('[data-prmulti]').forEach((b) => b.onclick = () => igFromProp(PR.items.find((p) => String(p.itemId) === b.dataset.prmulti)));
  app.querySelectorAll('[data-prcopy]').forEach((b) => b.onclick = () => { const [id, k] = b.dataset.prcopy.split('|'); const p = PR.items.find((x) => String(x.itemId) === id); const u = p?.links?.[k]; if (!u) return;
    const done = () => { toast(`คัดลอกลิงก์ ${PR_LINKS.find(([x]) => x === k)?.[1] || ''} แล้ว`); b.textContent = '✅ คัดลอกแล้ว'; setTimeout(() => { b.textContent = `📋 ${PR_LINKS.find(([x]) => x === k)?.[1] || k}`; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(done).catch(() => { prompt('คัดลอกลิงก์', u); }); else prompt('คัดลอกลิงก์', u); });
}
function drawPropEdit() {
  const E = PR.edit; const saved = !!E.itemId;
  app.innerHTML = `${topbar(saved ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า', 'prompts?tab=prop')}<main class="ig">${PS_TABS('prop')}
    <section class="ig-step"><h2><span class="ig-no">1</span>ภาพจริงของสินค้า <span class="muted">⭐ = ภาพต้นแบบ</span></h2>
      <span class="bd-hint">ชุดที่เนียนที่สุด: หน้า · ข้าง · หลัง · โลโก้ชัดๆ · <b>มือคนถือสินค้า 1 ภาพ</b> (บอกขนาดจริง ใช้เป็นภาพอ้างอิงเพิ่มตอนตัวละครถือ)${saved ? ` · มีแล้ว: ${PR_ROLES.filter(([k]) => k && E.imgs.some((im) => im.role === k)).map(([, l]) => l).join(', ') || 'ยังไม่ได้ระบุ'}` : ''}</span>
      <div class="pr-photos">${E.imgs.map((im) => `<div class="pr-ph"><img src="${im.url}" alt=""><div class="row" style="gap:4px"><button type="button" class="btn ${E.main === im.id ? '' : 'ghost'} sm" data-prmain="${im.id}" aria-label="ตั้งเป็นภาพต้นแบบ">${E.main === im.id ? '⭐' : '☆'}</button><button type="button" class="btn ghost sm" data-prdel="${im.id}" aria-label="ลบภาพ">🗑</button></div>${saved ? `<select data-prrole="${im.id}" aria-label="ภาพนี้คือ">${PR_ROLES.map(([k, l]) => `<option value="${k}"${(im.role || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>`).join('')}
        ${E.files.map((f, i) => `<div class="pr-ph pending"><img src="${f.url}" alt=""><button type="button" class="btn ghost sm" data-prrm="${i}">เอาออก</button></div>`).join('')}
        <label class="pr-add" for="prup">＋<span>เพิ่มภาพ</span></label><input id="prup" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden></div>
      ${E.files.length ? `<span class="muted">${E.files.length} ภาพใหม่ จะอัปตอนกดบันทึก</span>` : ''}</section>
    <section class="ig-step"><h2><span class="ig-no">2</span>ข้อมูลสินค้า</h2>
      ${E.aff ? `<div class="pr-aff">${prAffLine(E)}${E.aff.url ? `<a href="${esc(E.aff.url)}" target="_blank" rel="noopener">เปิดหน้าสินค้า</a>` : ''}<span class="muted" style="font-size:12px">อัปเดตราคา/ค่าคอมได้ด้วยการนำเข้าชุดเดิมซ้ำ</span></div>` : ''}
      <label class="f" for="prt">ชื่อสินค้า<input id="prt" type="text" maxlength="120" value="${esc(E.title)}" placeholder="เช่น ผ้าขาวม้าทอมือ ลายตาราง"></label>
      <label class="f" for="prs">ชื่ออังกฤษ (ใช้ตั้งชื่อไฟล์ · a-z 0-9 -)${saved ? ' <span class="muted">· แก้ไม่ได้หลังบันทึก</span>' : ''}<input id="prs" type="text" maxlength="20" value="${esc(E.slug)}" placeholder="เช่น pakaoma" autocapitalize="off" autocomplete="off" spellcheck="false" ${saved ? 'readonly' : ''}></label>
      <label class="f" for="prp">จุดขายสั้นๆ (ใช้ตอนเขียนเรื่อง/แคปชัน)<textarea id="prp" class="ig-ta" rows="3" maxlength="400" placeholder="เช่น ผ้าฝ้ายทอมือ ซับน้ำดี ใช้ได้ทั้งเช็ดตัว คลุมไหล่ ปูนั่ง">${esc(E.pitch)}</textarea></label>
      <span class="ig-cap">ภาพสินค้ามาจาก</span>
      <div class="chips"><button type="button" class="chip" data-prsrc="own" aria-pressed="${E.src !== 'online'}">ถ่ายเอง (มีของจริง)</button><button type="button" class="chip" data-prsrc="online" aria-pressed="${E.src === 'online'}">ภาพจากร้านออนไลน์</button></div>
      ${E.src === 'online' ? '<span class="bd-hint">ภาพร้านมักมีตัวหนังสือ ป้ายราคา และมุมไม่ครบ · หลังบันทึก กด "ทำภาพหลายมุม" ระบบจะทำภาพสะอาด + มุมข้าง/หลัง/45° + ภาพมือถือให้ แล้ว ⭐ เก็บเข้าคลัง (ตั้งมุมให้อัตโนมัติ) · ใช้ภาพจากร้านที่ขายสินค้านั้นเอง ไม่ใช้ภาพของครีเอเตอร์คนอื่น</span>' : ''}
      <span class="ig-cap">ขนาดจริง (ซม.) <span class="muted" style="font-weight:400">ไม่บังคับ · ดูจากหน้าร้าน ช่วยให้ขนาดในมือ/ในฉากถูก</span></span>
      <div class="grid3">${[['w', 'กว้าง'], ['h', 'สูง'], ['d', 'ลึก']].map(([k, l]) => `<label class="f" for="prz_${k}">${l}<input id="prz_${k}" data-przs="${k}" type="number" inputmode="decimal" min="0" max="500" step="0.5" value="${esc(String(E.size[k] || ''))}" placeholder="ซม."></label>`).join('')}</div>
      <span class="ig-cap">วิธีใช้กับตัวละคร (เลือกได้หลายแบบ)</span>
      <div class="chips">${PR_USES.map(([k, l]) => `<button type="button" class="chip" data-pruse="${k}" aria-pressed="${E.uses.includes(k)}">${l}</button>`).join('')}</div>
      <label class="f" for="prf">โฟลเดอร์<select id="prf">${PR.folders.map((f) => `<option value="${f.id}"${String(f.id) === E.folderId ? ' selected' : ''}>${esc(fLabel(f))}</option>`).join('')}<option value=""${E.folderId ? '' : ' selected'}>+ โฟลเดอร์ใหม่</option></select></label>
      <label class="f" for="prfn" ${E.folderId ? 'hidden' : ''}>ชื่อโฟลเดอร์ใหม่<input id="prfn" type="text" maxlength="60" value="${esc(E.folderName)}" placeholder="เช่น สินค้าแทรกในละคร"></label></section>
    <section class="ig-step"><h2><span class="ig-no">3</span>ลิงก์ขาย <span class="muted">ไม่บังคับ · ใช้ตอนโพสต์</span></h2>
      ${PR_LINKS.map(([k, l]) => `<label class="f" for="prl_${k}">${l}<input id="prl_${k}" data-prlink="${k}" type="url" inputmode="url" maxlength="500" value="${esc(E.links[k] || '')}" placeholder="https://"></label>`).join('')}</section>
    ${saved ? pr3dHtml(E) : ''}
    <div class="ig-bar"><span><b>${saved ? 'บันทึกการแก้ไข' : 'บันทึกสินค้าใหม่'}</b><br><span class="muted">${E.imgs.length + E.files.length} ภาพ · ${PR_LINKS.filter(([k]) => E.links[k]).length} ลิงก์</span></span><button type="button" class="btn" id="prsave" ${PR.busy ? 'disabled' : ''}>${PR.busy ? 'กำลังบันทึก…' : 'บันทึก'}</button></div>
    ${saved ? `<div class="grid2"><button type="button" class="btn dark" id="prmulti" ${prMain(E) ? '' : 'disabled'}>🎨 ทำภาพหลายมุม</button><button type="button" class="btn ghost" id="prdel">ลบสินค้า</button></div>` : ''}
  </main>${nav('profile')}`;
  const v = (s) => $(s).value;
  const keep = () => { E.title = v('#prt'); if (!saved) E.slug = v('#prs'); E.pitch = v('#prp'); app.querySelectorAll('[data-przs]').forEach((x) => { E.size[x.dataset.przs] = x.value; }); E.folderId = v('#prf'); E.folderName = $('#prfn')?.value || ''; app.querySelectorAll('[data-prlink]').forEach((x) => { E.links[x.dataset.prlink] = x.value.trim(); }); };
  $('#prf').onchange = () => { keep(); $('#prfn').closest('label').hidden = !!E.folderId; };
  app.querySelectorAll('[data-prsrc]').forEach((b) => b.onclick = () => { keep(); E.src = b.dataset.prsrc; drawPropEdit(); });
  app.querySelectorAll('[data-pruse]').forEach((b) => b.onclick = () => { keep(); const k = b.dataset.pruse; E.uses = E.uses.includes(k) ? E.uses.filter((x) => x !== k) : [...E.uses, k]; drawPropEdit(); });
  $('#prup').onchange = (e) => { keep(); const room = 12 - E.imgs.length - E.files.length; const fs2 = [...e.target.files].filter((f) => f.size <= 20e6).slice(0, Math.max(0, room)); if (!fs2.length) return toast(room <= 0 ? 'ครบ 12 ภาพแล้ว' : 'ไฟล์ใหญ่เกิน 20MB'); E.files.push(...fs2.map((f) => ({ f, url: URL.createObjectURL(f) }))); drawPropEdit(); };
  app.querySelectorAll('[data-prrm]').forEach((b) => b.onclick = () => { keep(); const [x] = E.files.splice(Number(b.dataset.prrm), 1); URL.revokeObjectURL(x.url); drawPropEdit(); });
  app.querySelectorAll('[data-prrole]').forEach((sel) => sel.onchange = async () => { keep(); try { const x = await api(`api/drama/props/${E.slug}/imgs/${sel.dataset.prrole}`, { method: 'PUT', body: { role: sel.value } }); E.imgs = x.item.imgs; drawPropEdit(); toast('บันทึกแล้ว'); } catch (er) { toast(er.message); } });
  if (saved) pr3dBind(E, keep);
  app.querySelectorAll('[data-prmain]').forEach((b) => b.onclick = async () => { keep(); try { const x = await api(`api/drama/props/${E.slug}/main`, { method: 'PUT', body: { img: b.dataset.prmain } }); E.main = x.item.main; drawPropEdit(); toast('⭐ ตั้งเป็นภาพต้นแบบแล้ว'); } catch (er) { toast(er.message); } });
  app.querySelectorAll('[data-prdel]').forEach((b) => b.onclick = async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'ลบ?'; return; } keep(); try { const x = await api(`api/drama/props/${E.slug}/imgs/${b.dataset.prdel}`, { method: 'DELETE' }); E.imgs = x.item.imgs; E.main = x.item.main; drawPropEdit(); } catch (er) { toast(er.message); } });
  $('#prsave').onclick = async () => {
    keep(); const slug = E.slug.trim().toLowerCase();
    if (!E.title.trim()) return toast('ใส่ชื่อสินค้าก่อน');
    if (!/^[a-z0-9][a-z0-9-]{0,19}$/.test(slug)) return toast('ชื่ออังกฤษใช้ a-z 0-9 และ - เช่น pakaoma');
    if (!saved && PR.items.some((p) => p.slug === slug)) return toast(`ชื่ออังกฤษ ${slug} มีสินค้าอื่นใช้แล้ว`);
    if (!E.folderId && !E.folderName.trim()) return toast('เลือกโฟลเดอร์ หรือพิมพ์ชื่อโฟลเดอร์ใหม่');
    if (!E.imgs.length && !E.files.length) return toast('แนบภาพจริงของสินค้าอย่างน้อย 1 ภาพ');
    PR.busy = true; drawPropEdit();
    try {
      const data = { slug, links: E.links, pitch: E.pitch.trim(), uses: E.uses, src: E.src, size: Object.fromEntries(['w', 'h', 'd'].map((k) => [k, Math.max(0, Number(E.size[k]) || 0)])), ...(E.aff ? { aff: E.aff } : {}) };
      if (saved) await api(`api/plib/items/${E.itemId}`, { method: 'PATCH', body: { title: E.title.trim(), data } });
      else { const x = await api('api/plib/items', { method: 'POST', body: { kind: 'prop', title: E.title.trim(), data, ...(E.folderId ? { folderId: Number(E.folderId) } : { folderName: E.folderName.trim() }) } }); E.itemId = x.item?.id || x.id; E.slug = slug; }
      for (const [i, x] of E.files.entries()) { const fd = new FormData(); fd.append('img', x.f, x.f.name); if (i === 0 && !E.imgs.length) fd.append('main', '1'); const r = await api(`api/drama/props/${slug}/imgs`, { method: 'POST', body: fd }); E.imgs = r.item.imgs; E.main = r.item.main; URL.revokeObjectURL(x.url); }
      E.files = []; PR.busy = false; toast('บันทึกสินค้าแล้ว · ภาพส่งเข้า Drive อัตโนมัติ'); go('prompts?tab=prop');
    } catch (er) { PR.busy = false; toast(er.message); drawPropEdit(); }
  };
  $('#prmulti')?.addEventListener('click', () => { keep(); igFromProp({ ...E, title: E.title }); });
  $('#prdel')?.addEventListener('click', async (e) => { const b = e.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้งเพื่อลบ (ภาพในคลังยังอยู่)'; return; } try { await api(`api/plib/items/${E.itemId}`, { method: 'DELETE' }); toast('ลบสินค้าแล้ว'); go('prompts?tab=prop'); } catch (er) { toast(er.message); } });
}
// 📦 → 🎨: ภาพต้นแบบของสินค้าเป็น image1 + การ์ดพรอมต์สินค้า (มุมภาพเลือกในข้อ 5)
function igFromProp(p) {
  const m = prMain(p); if (!m) return toast('สินค้านี้ยังไม่มีภาพ');
  const text = `The product from image1: ${p.title}. Keep its exact shape, proportions, colors, pattern, material and any brand logo printed on the product itself from image1. Ignore measurement lines, numbers, arrows, captions, watermarks and shop logos drawn around the product in the photo: they are not part of the product. Photorealistic product photo, no text.${prSize(p) ? `\n${prSize(p)}` : ''}`;
  IG.cards = [{ id: igId(), on: true, label: `📦 ${p.title}`, hint: 'prop', text, orig: text, prop: p.slug }];
  IG.refs = [{ t: 'prop', slug: p.slug, id: m.id, url: m.url }];
  IG.angles = IG.angles.filter((a) => !a.startsWith('p_')); IG.angles.push(...(p.src === 'online' ? ['p_clean', 'p_side', 'p_back', 'p_45', 'p_hand'] : ['p_cut', 'p_front', 'p_45']));
  IG.ratio = '1:1'; IG.count = 1; IG.src = p.title; IG.focus = true;
  go('prompts?tab=img');
}
// ---------- 🎨 สไตล์ฉาก (ต่อฉากย่อย) + ปุ่มภาพช็อตรายบรรทัด: ทุกช็อตในฉากย่อยใช้ภาพฉากเดียวกัน (image2) + บรรทัดแสง/สีเดียวกัน ----------
function scStyleHtml(S, B) {
  const locs = DM.locs || []; const cur = B.loc ? `${B.loc.slug}|${B.loc.id}` : '';
  const opts = [...locs].sort((a, b) => (b.slug === B.locWant) - (a.slug === B.locWant)).flatMap((m) => m.imgs.map((im, i) => [`${m.slug}|${im.id}`, `${m.name || m.slug} · ${(LOC_ANG.find((x) => x[0] === im.angle) || [])[1] || i + 1}${m.slug === B.locWant ? ' · แนะนำจากบท' : ''}`, im.url]));
  const sel = opts.find((o) => o[0] === cur);
  return `<details class="sc-style"${B.style || B.loc || B.prop || B.phone?.on ? ' open' : ''}><summary><b>🎨 สไตล์ฉาก</b> <span class="muted">ภาพฉาก + แสง/สี ใช้กับปุ่ม 🎨 ภาพช็อต ทุกบรรทัดในฉากย่อยนี้</span></summary>
    <div class="sc-st-row">${sel ? `<img src="${sel[2]}" alt="" class="sc-st-img">` : '<div class="sc-st-img empty">ไม่มีภาพฉาก</div>'}<label class="f" for="bloc" style="flex:1;min-width:0">ภาพฉาก (เป็น image2)<select id="bloc"><option value="">— ไม่ใช้ภาพฉาก —</option>${((og) => [...(og.get('★') || []), ...locGroups(locs).flatMap((g) => (og.get(g) ? [`<optgroup label="${esc(g)}">${og.get(g).join('')}</optgroup>`] : []))].join(''))(opts.reduce((og, o) => { const m = locs.find((x) => x.slug === o[0].split('|')[0]); const k = m && m.slug === B.locWant ? '★' : locGrp(m); og.set(k, [...(og.get(k) || []), `<option value="${esc(o[0])}"${o[0] === cur ? ' selected' : ''}>${esc(o[1])}</option>`]); return og; }, new Map()))}</select></label></div>
    ${locs.length ? '' : '<span class="muted">คลังฉากยังว่าง · สร้างภาพฉากในแท็บ 🎨 สร้างภาพ แล้วกด ⭐ เก็บเข้าคลังฉาก</span>'}
    <label class="f" for="bsty">แสง / สี / เลนส์ (ต่อท้ายทุกพรอมต์ภาพช็อตของฉากย่อยนี้)<textarea id="bsty" class="ig-ta" rows="3" maxlength="600" placeholder="เช่น Warm late-afternoon light from the window on the left, soft shadows, slightly warm color grade, 35mm lens, shallow depth of field, same lighting as image2.">${esc(B.style || '')}</textarea></label>
    ${(DM.props || []).filter((p) => p.imgs.length).length ? `<label class="f" for="bprop">📦 ของในฉาก (วางในฉากทุกช็อตของฉากย่อยนี้)<select id="bprop"><option value="">— ไม่มี —</option>${(DM.props || []).filter((p) => p.imgs.length).map((p) => `<option value="${esc(p.slug)}"${B.prop === p.slug ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>` : ''}
    ${scPhoneHtml(S, B)}
    <button type="button" class="btn ghost sm" id="bstyall">ใช้สไตล์นี้กับทุกฉากย่อยในฉากนี้ (${S.subs.length})</button></details>`;
}
// 📞 โทรคุย: แต่ละคนอยู่คนละที่ · เลือกฉากของแต่ละคน (ไม่เลือก = ใช้ภาพฉากด้านบน) · ไม่รวมเฟรม 2 คน
function scPhoneHtml(S, B) {
  const D = SC?.data || ST.drama?.data; const ids = D ? [...new Set((B.lines || []).filter((L) => L.c && !stIsNar(L)).map((L) => L.c))] : []; const on = !!B.phone?.on;
  const opts = (DM.locs || []).flatMap((m) => m.imgs.map((im, i) => [`${m.slug}|${im.id}`, `${m.name || m.slug} · ${(LOC_ANG.find((x) => x[0] === im.angle) || [])[1] || i + 1}`]));
  return `<div class="sc-phone"><label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="bphone" ${on ? 'checked' : ''}> <b>📞 คุยโทรศัพท์ (อยู่คนละที่)</b></label>
    ${on ? `<span class="bd-hint">ทุกช็อตเป็นคนเดียวถือโทรศัพท์ · ไม่รวมเฟรม 2 คน · เลือกฉากของแต่ละคน</span>${ids.map((cid) => { const c = D.cast.find((x) => x.id === cid); const cur = B.phone.locs?.[cid] ? `${B.phone.locs[cid].slug}|${B.phone.locs[cid].id}` : '';
      return `<label class="f" style="font-size:13px">${esc(c?.name || cid)} อยู่ที่<select data-bpl="${esc(cid)}"><option value="">— ใช้ภาพฉากด้านบน —</option>${opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`; }).join('')}` : ''}</div>`;
}
function scStyleBind(S, B, ch) {
  const pb = $('#bphone'); if (pb) pb.onchange = () => { if (pb.checked) { B.phone = { on: true, locs: B.phone?.locs || {} }; for (const L of B.lines || []) delete L.two; } else if (B.phone) B.phone.on = false; ch(); const det = pb.closest('details'); const box = det?.querySelector('.sc-phone'); if (box) { box.outerHTML = scPhoneHtml(S, B); scStyleBind(S, B, ch); } };
  app.querySelectorAll('[data-bpl]').forEach((sel) => sel.onchange = () => { const [slug, id] = sel.value.split('|'); B.phone ||= { on: true, locs: {} }; B.phone.locs ||= {}; if (slug) B.phone.locs[sel.dataset.bpl] = { slug, id }; else delete B.phone.locs[sel.dataset.bpl]; ch(); toast('ตั้งฉากแล้ว · กด 🎨 ภาพช็อตใหม่เพื่อใช้ฉากนี้'); });
  const l = $('#bloc'); if (!l) return;
  l.onchange = () => {
    const [slug, id] = l.value.split('|'); if (slug) B.loc = { slug, id }; else delete B.loc; ch();
    const im = (DM.locs || []).find((x) => x.slug === slug)?.imgs.find((x) => x.id === id); const box = app.querySelector('.sc-st-img');
    if (box) box.outerHTML = im ? `<img src="${im.url}" alt="" class="sc-st-img">` : '<div class="sc-st-img empty">ไม่มีภาพฉาก</div>';
  };
  $('#bsty').oninput = (e) => { B.style = e.target.value; ch(); };
  const bp = $('#bprop'); if (bp) bp.onchange = () => { if (bp.value) B.prop = bp.value; else delete B.prop; ch(); };
  $('#bstyall').onclick = () => { for (const x of S.subs) { if (B.style) x.style = B.style; else delete x.style; if (B.loc) x.loc = { ...B.loc }; else delete x.loc; if (B.prop) x.prop = B.prop; else delete x.prop; } ch(); toast(`ใช้สไตล์เดียวกันกับ ${S.subs.length} ฉากย่อยแล้ว`); };
}
// บรรทัด → การ์ดภาพช็อตในแท็บ 🎨: image1 = ท่าคนพูด, image2 = ภาพฉากของฉากย่อย, พรอมต์ตั้งต้น + สไตล์ฉาก (แก้ได้ · ต้องยืนยันก่อนส่ง)
function igFromLine(D, B, L, li, code) {
  const slug = dmCast(D, L.c); const P = DM.chars?.[slug]?.poses || [];
  const main = DM.chars?.[slug]?.main; const pose = P.find((p) => p.id === main) || P.find((p) => p.id === L.pose) || P.find((p) => p.view === 'front') || P[0];
  if (!pose) return toast('ตัวละครนี้ยังไม่มีภาพในคลัง');
  const m = B.loc && (DM.locs || []).find((x) => x.slug === B.loc.slug); const im = m?.imgs.find((x) => x.id === B.loc.id);
  const who = D.cast.find((c) => c.id === L.c)?.name || slug;
  const base = im
    ? 'The person from image1, keeping the exact face, hair and outfit from image1, inside the location from image2. Medium shot from the waist up, talking naturally to someone off-camera. Keep the room, furniture and lighting exactly as in image2. Only one person in the frame. Photorealistic, vertical 9:16.'
    : 'The person from image1, keeping the exact face, hair and outfit from image1. Medium shot from the waist up, talking naturally to someone off-camera. Only one person in the frame. Photorealistic, vertical 9:16.';
  IG.refs = [{ t: 'pose', slug, id: pose.id, url: pose.url }, ...(im ? [{ t: 'loc', slug: m.slug, id: im.id, url: im.url }] : [])];
  // 📦 สินค้า: ตัวละครใช้ของ (บรรทัด) + ของในฉาก (ฉากย่อย) → ภาพจริงของสินค้าเป็นภาพอ้างอิงถัดไป + ประโยคการใช้
  const extra = []; const used = new Set();
  for (const [ps, use] of [[L.prop?.slug, L.prop?.use], [B.prop, 'place']]) {
    if (!ps || used.has(ps) || IG.refs.length >= 4) continue; const p = (DM.props || []).find((x) => x.slug === ps); const pm = prMain(p); if (!pm) continue;
    used.add(ps); IG.refs.push({ t: 'prop', slug: ps, id: pm.id, url: pm.url }); const n = IG.refs.length;
    extra.push(use === 'place' ? `The ${p.title} from image${n} is ${prUseText('place', n).replace(/^with the product from image\d+ /, '')}.` : `The person is ${/^with /.test(prUseText(use, n)) ? "shown " : ""}${prUseText(use, n)}.`);
    if (prSize(p)) extra.push(prSize(p));
    const hand = use !== 'place' ? p.imgs.find((im) => im.role === 'hand' && im.id !== pm.id) : null;
    if (hand && IG.refs.length < 4) { IG.refs.push({ t: 'prop', slug: ps, id: hand.id, url: hand.url }); extra.push(`image${IG.refs.length} shows the true size of the ${p.title} in a person's hand; keep exactly that scale.`); }
  }
  const text = [base, dmOutfit(slug, 'The person'), ...extra, (B.style || '').trim()].filter(Boolean).join('\n');
  IG.cards = [{ id: igId(), on: true, label: `${code} · ${who} · ภาพช็อต${used.size ? ' · 📦' : ''}`, hint: 'shot', text, orig: text, ctx: { itemId: String(SC.id), lineId: L.id, slug, mood: B.loc?.slug || '' } }];
  IG.ratio = '9:16'; IG.count = 2; IG.src = code; IG.focus = true; if (SC?.folderId) IG.fid = String(SC.folderId);
  if (!im) toast('ฉากย่อยนี้ยังไม่ได้เลือกภาพฉาก · สร้างได้ แต่ตัวละครจะไม่อยู่ในฉาก');
  go('prompts?tab=img');
}
// หาบรรทัดในบทที่เปิดอยู่ (ใช้ตั้งท่าให้บรรทัดหลังเก็บภาพช็อต)
const scFindLine = (lineId) => { for (const E of SC?.data?.eps || []) for (const S of E.scenes || []) for (const B of S.subs || []) for (const L of B.lines || []) if (L.id === lineId) return L; return null; };
// ---------- 🎨 สร้างภาพตัวละคร/ฉาก (Qwen Image 2.1 บน ComfyUI) · ส่งพรอมต์ตามที่แก้ทุกตัวอักษร · ต้องกดยืนยันก่อนส่ง ----------
const IG_RATIO = [['9:16', '9:16 แนวตั้ง'], ['16:9', '16:9 แนวนอน'], ['1:1', '1:1 จัตุรัส'], ['3:4', '3:4']];
// ข้อ 5 มุมภาพตัวละคร: 1 มุม = แยก 1 พรอมต์ (ใช้คำชุดเดียวกับหน้า 🧑 พรอมต์ตัวละคร)
const IG_ANG = [['sh_face', 'แผ่นรวมใบหน้าครบทุกมุม'], ['ub_f', 'ครึ่งตัวหน้าตรง'], ['fb_f', 'เต็มตัวยืนตรง']];
// มุมภาพสินค้า (การ์ด 📦): ต่อท้ายพรอมต์สินค้า 1 มุม = 1 พรอมต์
const IG_PANG = [
  ['p_clean', 'ภาพสะอาด (ลบตัวหนังสือร้าน)', "Clean photo of exactly the product from image1 alone: remove every added text, price tag, discount badge, sticker, watermark and shop graphic that is not printed on the product itself; keep the product's own printed label and logo unchanged; pure white background, centered, soft studio light."],
  ['p_cut', 'ตัดพื้นขาว', 'Studio packshot of the product alone, isolated on a pure white background, centered, soft even lighting, no people, no other objects.'],
  ['p_front', 'ด้านหน้า', 'Front view of the product alone, centered, plain light gray background, soft studio lighting.'],
  ['p_back', 'ด้านหลัง', 'Back view of the same product alone (rotate it 180 degrees), consistent shape and materials, plain light gray background, soft studio lighting.'],
  ['p_side', 'ด้านข้าง', 'Side view of the product alone, centered, plain light gray background, soft studio lighting.'],
  ['p_45', 'มุม 45°', 'Three-quarter 45-degree view of the product alone, centered, plain light gray background, soft studio lighting.'],
  ['p_hand', 'ในมือคน', "Close-up of a person's hand holding the product, the product in sharp focus, soft plain background."],
  ['p_use', 'คนใช้งานจริง', 'A person using or wearing the product naturally in an everyday setting, the product clearly visible and in focus.'],
];
const igAngLabel = (id) => (IG_ANG.find(([k]) => k === id) || IG_PANG.find(([k]) => k === id) || [, CPS[id] ? `${CPS[id].g.th} · ${CPS[id].th}` : id])[1];
const IG_ST = { waiting: ['รอ pod เปิด', 'warn'], queued: ['รอคิว', 'warn'], running: ['กำลังสร้าง', 'warn'], done: ['เสร็จ', 'ok'], error: ['ไม่สำเร็จ', 'bad'] };
let IG = { fid: '', folders: [], chars: [], scenes: [], cards: [], refs: [], ratio: '9:16', count: 1, pick: 'char', jobs: [], locs: [], busy: false, src: '', seedLock: false, seed: '', angles: [], angleX: [] };
let IG_POLL = 0;
const igId = () => Math.random().toString(36).slice(2, 9);
// ป้ายท่าจากชนิดภาพที่เลือกในพรอมต์ตัวละคร (เช่น cu_f = หน้าใกล้ หน้าตรง) ใช้เป็นค่าเริ่มต้นตอนเก็บเข้าคลัง
const igGuess = (hint) => {
  const h = String(hint || ''); if (h === 'shot') return { frame: 'half', view: 'front', act: 'talk' }; const g = h.split('_')[0]; const v = h.split('_')[1] || '';
  const frame = h.startsWith('sh_') ? 'sheet' : g === 'cu' || g === 'dt' ? 'close' : g === 'ub' ? 'half' : 'full';
  const view = { f: 'front', l: '3q', r: '3q', s: 'side-l', b: 'back' }[v] || 'front';
  const act = { run: 'run', pt: 'point', w: 'walk' }[v] || 'stand';
  return { frame, view, act };
};
async function imgView() {
  await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('img')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  DM.add = null;
  const [f, l, j, pr] = await Promise.all([api('api/plib'), api('api/drama/locs').catch(() => ({ items: [] })), api('api/comfy/jobs').catch(() => ({ items: [] })), api('api/drama/products').catch(() => ({ items: [] })), dmLoad(true)]);
  DM.props = pr.items;
  IG.folders = f.folders.filter((x) => x.counts?.char || x.counts?.scene || x.counts?.prop);
  if (IG.fid !== 'all' && !IG.folders.some((x) => String(x.id) === String(IG.fid))) IG.fid = 'all';
  IG.locs = l.items; IG.jobs = j.items.filter((x) => x.ref?.kind === 'imagine');
  await igLoadFolder();
  drawImg();
}
async function igLoadFolder() {
  if (!IG.fid) { IG.chars = []; IG.scenes = []; IG.props = []; return; }
  try { const [c, s, p] = await Promise.all(['char', 'scene', 'prop'].map((k) => api(IG.fid === 'all' ? `api/plib/items?kind=${k}` : `api/plib/folders/${encodeURIComponent(IG.fid)}/items?kind=${k}`))); IG.chars = c.items; IG.scenes = s.items; IG.props = p.items; }
  catch { IG.chars = []; IG.scenes = []; IG.props = []; }
}
// พรอมต์ที่บันทึกไว้ → การ์ดพรอมต์ (ตัวละคร: 1 การ์ดต่อชนิดภาพที่เลือก · ฉาก: ฉากเต็ม + ฉากเปล่า)
async function igOpenItem(id) { const it = await api(`api/plib/items/${encodeURIComponent(id)}`); igAddFrom(it.kind, it.title, it.data || {}); }
// การ์ดพรอมต์จากข้อมูลตัวละคร/ฉาก (จากโฟลเดอร์ หรือผลที่เพิ่งสร้างในหน้าสร้างตัวละคร/สร้างฉาก)
function igAddFrom(kind, title, d) {
  const it = { kind, title }; let cards = [];
  if (it.kind === 'char') {
    const base = d.base || ''; const picks = (Array.isArray(d.picks) ? d.picks : []).filter((p) => CPS[p]);
    cards = [{ label: it.title, hint: 'char', text: base, char: true }];
    for (const p of picks) { if (!IG_ANG.some(([k]) => k === p) && !IG.angleX.includes(p)) IG.angleX.push(p); if (!IG.angles.includes(p)) IG.angles.push(p); }
  } else {
    const pr = d.prompts || {}; const bgo = d.production?.background_only;
    if (pr.master_positive) cards.push({ label: `${it.title} · ฉากเต็ม`, hint: 'scene', text: pr.master_positive });
    if (bgo) cards.push({ label: `${it.title} · ฉากเปล่า (ไม่มีคน)`, hint: 'bg', text: bgo, off: !!pr.master_positive });
  }
  if (!cards.length) { toast('รายการนี้ยังไม่มีพรอมต์'); return false; }
  IG.cards.push(...cards.map((c) => ({ id: igId(), on: !c.off, orig: c.text, ...c })));
  IG.src = it.title; toast(`เพิ่ม ${cards.length} พรอมต์ · แก้ได้เลย`); return true;
}
const igOn = () => IG.cards.filter((c) => c.on && c.text.trim());
// พรอมต์ที่จะส่งจริง: การ์ดตัวละคร × มุมภาพที่เลือกในข้อ 5 (ไม่เลือก = ส่งตามการ์ด) · การ์ดอื่นส่งตามที่แก้
const igFinal = () => igOn().flatMap((c) => (c.prop && IG.angles.some((a) => a.startsWith('p_'))
  ? IG_PANG.filter(([k]) => IG.angles.includes(k)).map(([k, , en]) => ({ text: `${c.text}\n${en}`, label: `${c.label} · ${igAngLabel(k)}`.slice(0, 80), hint: k, ...(c.ctx ? { ctx: c.ctx } : {}) }))
  : c.char && IG.angles.some((a) => CPS[a])
  ? [...IG_ANG.map(([k]) => k), ...IG.angleX].filter((a) => IG.angles.includes(a) && CPS[a]).map((a) => ({ text: cpOut({ result: c.text, picks: [a] }), label: `${c.label} · ${igAngLabel(a)}`.slice(0, 80), hint: a, ...(c.ctx ? { ctx: c.ctx } : {}) }))
  : [{ text: c.text, label: c.label, hint: c.hint, ...(c.ctx ? { ctx: c.ctx } : {}) }]));
// 🧍 ท่าสำเร็จรูปจาก image1 (หน้าเดิม): แตะท่า = เพิ่มการ์ดพรอมต์ให้เอง (แก้ได้ · ยังต้องยืนยันก่อนส่ง)
const IG_POSES = [
  ['talk', 'คุยครึ่งตัว', 'medium shot from the waist up, talking naturally, slight hand gesture, looking slightly off-camera'],
  ['close', 'หน้าใกล้', 'close-up of the face, calm expression, looking at the camera'],
  ['front', 'เต็มตัวหน้าตรง', 'full body standing straight, facing the camera, arms relaxed'],
  ['q3', 'สามส่วนสี่', 'three-quarter view facing left, standing, relaxed posture'],
  ['side', 'ด้านข้าง', 'full body side profile facing right, standing'],
  ['back', 'ด้านหลัง', 'full body seen from behind, standing'],
  ['sit', 'นั่ง', 'sitting on a chair, hands resting on knees, looking forward'],
  ['walk', 'เดิน', 'full body walking toward the camera, mid-stride'],
  ['phone', 'คุยโทรศัพท์', 'medium shot, holding a phone to the ear, talking'],
  ['point', 'ชี้', 'medium shot, pointing forward with one hand, serious expression'],
  ['smile', 'ยิ้ม', 'medium shot, warm genuine smile, arms relaxed'],
  ['worry', 'กังวล', 'medium shot, worried expression, brows furrowed, hand on the back of the neck'],
  ['angry', 'โกรธ', 'medium shot, angry expression, jaw clenched'],
  ['sad', 'เศร้า', 'medium shot, sad expression, eyes looking down'],
  ['shock', 'ตกใจ', 'medium shot, shocked expression, eyes wide, mouth slightly open'],
  ['laugh', 'หัวเราะ', 'medium shot, laughing out loud, head tilted back slightly'],
];
const igPersonRef = () => { const r = IG.refs[0]; return r && ['pose', 'job', 'up'].includes(r.t) ? r : null; };
function igPoseText(k) {
  const p = IG_POSES.find(([x]) => x === k); const r = igPersonRef(); if (!p || !r) return '';
  const li = IG.refs.findIndex((x, i) => i > 0 && x.t === 'loc');
  const where = li > 0 ? `In the place from image${li + 1}, matching its lighting and perspective.` : 'Plain neutral background, soft studio lighting.';
  const outfit = r.t === 'pose' ? dmOutfit(r.slug, 'The person') : '';
  return [`The same person from image1, keeping the exact face, hair, skin tone and outfit from image1. Now ${p[2]}.`, outfit, where, 'Only one person in the frame. Photorealistic, vertical 9:16.'].filter(Boolean).join(' ');
}
function igPoseHtml() {
  const r = igPersonRef(); if (!r) return '';
  const who = r.t === 'pose' ? (DM.chars?.[r.slug]?.name || r.slug) : 'คนใน image1';
  const used = (k) => IG.cards.filter((c) => c.poseKey === k && c.poseRef === (r.url || '')).length;
  return `<div class="ig-poses"><span class="ig-cap">🧍 ท่าใหม่ของ ${esc(who)} (หน้าเดิมจาก image1) · แตะได้หลายท่า</span>
    <div class="chips">${IG_POSES.map(([k, l]) => { const n = used(k); return `<button type="button" class="chip" data-igpose="${k}" aria-pressed="${n > 0}">${l}${n > 1 ? ` ×${n}` : ''}</button>`; }).join('')}</div>
    <span class="muted" style="font-size:12px">แต่ละท่าได้ 1 การ์ดในข้อ 2 · แก้ข้อความได้ก่อนส่ง${r.t === 'job' || r.t === 'up' ? '' : ' · ใช้ภาพเต็มตัวหน้าตรงเป็น image1 หน้าจะนิ่งที่สุด'}</span></div>`;
}
function igRefsHtml() {
  const chars = Object.values(DM.chars || {}).filter((c) => c.poses.length);
  const has = (t, slug, id) => IG.refs.some((r) => r.t === t && r.slug === slug && r.id === id);
  const thumb = (t, slug, id, url, cap) => `<button type="button" class="ig-th" data-ref="${t}|${esc(slug)}|${esc(id)}" aria-pressed="${has(t, slug, id)}" title="${esc(cap)}"><img src="${url}" alt="${esc(cap)}" loading="lazy"><span>${esc(cap)}</span></button>`;
  let body = '';
  if (IG.pick === 'char') body = chars.length ? ((gs) => (gs.length > 1 ? `<div class="chips">${gs.map((g) => `<button type="button" class="chip" data-igcg="${esc(g)}" aria-pressed="${(IG.cg || gs[0]) === g}">${CL_ICON[g] || '📁'} ${esc(g)}</button>`).join('')}</div>` : ''))([...new Set(chars.map(clGroup))]) + chars.filter((c) => { const gs = [...new Set(chars.map(clGroup))]; return gs.length < 2 || clGroup(c) === (IG.cg && gs.includes(IG.cg) ? IG.cg : gs[0]); }).map((c) => `<div class="ig-grp"><b>${esc(c.name || c.slug)}</b><div class="ig-row">${[...c.poses].sort((a, b) => (b.id === c.main) - (a.id === c.main)).map((p) => thumb('pose', c.slug, p.id, p.url, `${p.id === c.main ? '⭐ ' : ''}${(DM_FRAMES.find(([k]) => k === p.frame) || [, p.frame])[1]} · ${(DM_VIEWS.find(([k]) => k === p.view) || [, p.view])[1]}`)).join('')}</div></div>`).join('') : '<span class="muted">คลังตัวละครยังว่าง · เพิ่มท่าที่หน้าแรกของบทละคร หรือเก็บจากผลงานด้านล่าง</span>';
  else if (IG.pick === 'prop') body = (DM.props || []).filter((p) => p.imgs.length).length ? (DM.props || []).filter((p) => p.imgs.length).map((p) => `<div class="ig-grp"><b>${esc(p.title)}</b><div class="ig-row">${[...p.imgs].sort((a, b) => (b.id === p.main) - (a.id === p.main)).map((im, i) => thumb('prop', p.slug, im.id, im.url, `${im.id === p.main ? '⭐ ' : ''}${p.slug} ${i + 1}`)).join('')}</div></div>`).join('') : '<span class="muted">คลังสินค้ายังว่าง · เพิ่มในแท็บ 📦 สินค้า</span>';
  else if (IG.pick === 'loc') body = IG.locs.length ? ((gs) => (gs.length > 1 ? `<div class="chips">${gs.map((g) => `<button type="button" class="chip" data-iglg="${esc(g)}" aria-pressed="${(IG.lg || gs[0]) === g}">📁 ${esc(g)}</button>`).join('')}</div>` : ''))(locGroups(IG.locs)) + IG.locs.filter((m) => { const gs = locGroups(IG.locs); return gs.length < 2 || (m.group || 'อื่นๆ') === (IG.lg || gs[0]); }).map((m) => `<div class="ig-grp"><b>${esc(m.name || m.slug)}</b><div class="ig-row">${m.imgs.map((im, i) => thumb('loc', m.slug, im.id, im.url, `${m.slug} ${i + 1}`)).join('')}</div></div>`).join('') : '<span class="muted">คลังฉากยังว่าง · สร้างภาพฉากแล้วกด ⭐ เก็บเข้าคลังฉาก หรืออัปจากเครื่อง</span>';
  else body = `<label class="btn dark" for="igup" style="cursor:pointer">📷 เลือกภาพจากเครื่อง</label><input id="igup" type="file" accept="image/*" hidden>`;
  return `<div class="ig-sel">${IG.refs.length ? IG.refs.map((r, i) => `<div class="ig-ref"><img src="${r.url}" alt=""><span class="ig-n">image${i + 1}</span><button type="button" class="ig-x" data-unref="${i}" aria-label="เอาออก">✕</button></div>`).join('') : '<span class="muted">ยังไม่ได้เลือก · ไม่ใส่ก็ได้ (สร้างจากข้อความล้วน)</span>'}</div>
    <div class="chips">${[['char', '🧑 คลังตัวละคร'], ['loc', '🏞️ คลังฉาก'], ['prop', '📦 คลังสินค้า'], ['up', '📷 อัปจากเครื่อง']].map(([k, l]) => `<button type="button" class="chip" data-pick="${k}" aria-pressed="${IG.pick === k}">${l}</button>`).join('')}</div>
    <div class="ig-lib">${body}</div>`;
}
function igJobsHtml() {
  if (!IG.jobs.length) return '<span class="muted">ยังไม่มีงาน · ผลจะขึ้นตรงนี้ (เปิดหน้านี้ค้างไว้ ระบบอัปเดตเอง)</span>';
  return IG.jobs.slice(0, 12).map((j) => { const [st, tone] = IG_ST[j.status] || [j.status, 'warn'];
    return `<div class="ig-job"><div class="row between" style="gap:8px"><b style="font-size:14px">${esc(j.label)}</b><span class="ig-pill ${tone}">${st}${j.status === 'queued' && j.queue ? ` #${j.queue}` : ''}</span></div>
      ${j.error ? `<span style="font-size:13px;color:var(--bad)">⚠️ ${esc(j.error)}</span>` : ''}
      ${j.outputs.length ? `<div class="ig-out">${j.outputs.filter((o) => o.kind === 'image').map((o) => `<div class="ig-img"><a href="api/comfy/out/${j.id}/${o.f}" target="_blank" rel="noopener"><img src="api/comfy/out/${j.id}/${o.f}" alt="ผลงาน" loading="lazy"></a><button type="button" class="btn ghost sm" data-keep="${j.id}|${o.f}">⭐ เก็บเข้าคลัง</button><button type="button" class="btn ghost sm" data-pose="${j.id}|${o.f}">ทำท่าใหม่</button>${jhdHtml(j, o)}${wpinHtml(j, o)}</div>`).join('')}</div>` : ''}
      <details><summary class="muted">พรอมต์ที่ส่ง${j.ref?.refs?.length ? ` · อ้างอิง ${j.ref.refs.length} ภาพ` : ''} · ${esc(j.ref?.ratio || '')}${j.ref?.seed !== undefined ? ` · seed ${j.ref.seed}` : ''}</summary><pre class="ig-pre">${esc(j.ref?.prompt || '')}</pre><div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-reuse="${j.id}">↻ ใช้พรอมต์นี้อีกครั้ง</button>${j.ref?.seed !== undefined ? `<button type="button" class="btn ghost sm" data-useseed="${j.ref.seed}">🔒 ใช้ seed นี้</button>` : ''}</div></details></div>`; }).join('');
}
function drawImg() {
  const on = igOn(); const fin = igFinal(); const n = fin.length * IG.count; const hasChar = IG.cards.some((c) => c.char); const hasProp = IG.cards.some((c) => c.prop);
  app.innerHTML = `${topbar('Studio', 'home')}<main class="ig">${PS_TABS('img')}
    <p class="bd-hint">ส่งพรอมต์ตามที่แก้ทุกตัวอักษร และต้องกดยืนยันก่อนส่งทุกครั้ง</p>
    <section class="ig-step"><h2><span class="ig-no">1</span>เลือกพรอมต์ที่เตรียมไว้</h2>
      ${IG.folders.length ? `<label class="f" for="igf">โฟลเดอร์ <span class="muted" style="font-weight:400">(สลับได้ ของที่เลือกไว้ไม่หาย)</span><select id="igf"><option value="all"${IG.fid === 'all' ? ' selected' : ''}>🌐 ทุกโฟลเดอร์</option>${IG.folders.map((f) => `<option value="${f.id}"${String(f.id) === String(IG.fid) ? ' selected' : ''}>${esc(fLabel(f))}</option>`).join('')}</select></label>
      ${IG.chars.length ? `<span class="ig-cap">🧑 ตัวละคร</span><div class="chips">${IG.chars.map((it) => `<button type="button" class="chip" data-item="${it.id}">${esc(it.title.slice(0, 30))}</button>`).join('')}</div>` : ''}
      ${IG.scenes.length ? `<span class="ig-cap">🎬 ฉาก</span><div class="chips">${IG.scenes.map((it) => `<button type="button" class="chip" data-item="${it.id}">${esc(it.title.slice(0, 30))}</button>`).join('')}</div>` : ''}
      ${IG.props?.length ? `<span class="ig-cap">📦 สินค้า</span><div class="chips">${IG.props.map((it) => `<button type="button" class="chip" data-pitem="${it.id}">${esc(it.title.slice(0, 30))}</button>`).join('')}</div>` : ''}` : '<span class="muted">ยังไม่มีพรอมต์ตัวละคร/ฉากที่บันทึกไว้ · สร้างในแท็บ 🧑 / 🎬 แล้วกด 📁 บันทึก</span>'}
      <button type="button" class="btn ghost sm" id="ignew">✏️ เขียนพรอมต์เอง</button></section>
    <section class="ig-step"><h2><span class="ig-no">2</span>ตรวจ / แก้พรอมต์ ${IG.cards.length ? `<span class="muted">(${on.length}/${IG.cards.length} จะส่ง)</span>` : ''}</h2>
      ${IG.cards.length ? IG.cards.map((c) => `<div class="ig-card${c.on ? '' : ' off'}"><div class="row between" style="gap:8px"><label class="ig-tog"><input type="checkbox" data-on="${c.id}"${c.on ? ' checked' : ''}> <b>${esc(c.label || 'พรอมต์')}</b></label><button type="button" class="ig-x" data-rm="${c.id}" aria-label="ลบการ์ดนี้">✕</button></div>
        <textarea class="ig-ta" data-ta="${c.id}" rows="7" maxlength="8000" spellcheck="false" aria-label="พรอมต์ ${esc(c.label)}">${esc(c.text)}</textarea>
        <div class="row between"><span class="muted" data-len="${c.id}">${c.text.length} ตัวอักษร${c.orig !== undefined && c.text !== c.orig ? ' · แก้แล้ว' : ''}</span>${c.char && IG.angles.some((a) => CPS[a]) ? `<span class="muted">+ มุมภาพตัวละคร (${IG.angles.filter((a) => CPS[a]).length})</span>` : c.prop && IG.angles.some((a) => a.startsWith('p_')) ? `<span class="muted">+ มุมภาพสินค้า (${IG.angles.filter((a) => a.startsWith('p_')).length})</span>` : ''}${c.orig !== undefined ? `<button type="button" class="btn ghost sm" data-undo="${c.id}">↺ คืนค่าเดิม</button>` : ''}</div></div>`).join('') : '<span class="muted">กดเลือกจากข้อ 1 หรือ ✏️ เขียนเอง</span>'}</section>
    <section class="ig-step"><h2><span class="ig-no">3</span>ภาพอ้างอิง <span class="muted">ไม่บังคับ · สูงสุด 4</span></h2>
      <span class="bd-hint">ในพรอมต์เรียกภาพตามลำดับ เช่น "the character from image1 in the room from image2"</span>
      ${igRefsHtml()}${igPoseHtml()}</section>
    <section class="ig-step"><h2><span class="ig-no">4</span>ขนาดและจำนวน</h2>
      <div class="chips">${IG_RATIO.map(([k, l]) => `<button type="button" class="chip" data-ratio="${k}" aria-pressed="${IG.ratio === k}">${l}</button>`).join('')}</div>
      <div class="chips">${[1, 2, 4].map((k) => `<button type="button" class="chip" data-count="${k}" aria-pressed="${IG.count === k}">${k} ภาพ/พรอมต์</button>`).join('')}</div>
      <div class="ig-seed"><div class="chips"><button type="button" class="chip" data-seed="0" aria-pressed="${!IG.seedLock}">🎲 seed สุ่ม</button><button type="button" class="chip" data-seed="1" aria-pressed="${IG.seedLock}">🔒 ล็อก seed</button></div>
        ${IG.seedLock ? `<input id="igseed" type="number" min="0" inputmode="numeric" value="${esc(IG.seed)}" placeholder="ใส่เลข seed หรือกด 🔒 ที่ผลงาน" aria-label="seed">` : ''}
        <span class="muted">ล็อก seed ใช้เทียบผลตอนแก้พรอมต์นิดเดียว · หน้าตัวละครให้คุมด้วยภาพอ้างอิง (image1) ไม่ใช่ seed</span></div></section>
    ${hasProp ? `<section class="ig-step"><h2><span class="ig-no">5</span>มุมภาพสินค้า <span class="muted">เลือกได้หลายแบบ</span></h2>
      <div class="chips">${IG_PANG.map(([k, l]) => `<button type="button" class="chip" data-ang="${k}" aria-pressed="${IG.angles.includes(k)}">${l}</button>`).join('')}</div>
      <span class="muted">แต่ละมุมสร้างแยกกัน 1 พรอมต์ · ใช้ภาพจริงของสินค้าเป็นภาพอ้างอิงเสมอ ลายและโลโก้จะได้ตรง · ${IG.angles.some((a) => a.startsWith('p_')) ? `สินค้า ${on.filter((c) => c.prop).length} ชิ้น × ${IG.angles.filter((a) => a.startsWith('p_')).length} มุม × ${IG.count} ภาพ` : 'ไม่เลือก = ส่งพรอมต์ตามการ์ด'}</span></section>` : ''}
    ${hasChar ? `<section class="ig-step"><h2><span class="ig-no">${hasProp ? '6' : '5'}</span>รูปแบบมุมภาพตัวละคร <span class="muted">เลือกได้หลายแบบ</span></h2>
      <div class="chips">${[...IG_ANG.map(([k]) => k), ...IG.angleX].map((k) => `<button type="button" class="chip" data-ang="${k}" aria-pressed="${IG.angles.includes(k)}">${esc(igAngLabel(k))}</button>`).join('')}</div>
      <span class="muted">แต่ละแบบสร้างแยกกัน 1 พรอมต์ (ใช้คำชุดเดียวกับหน้า 🧑 พรอมต์ตัวละคร ต่อท้ายพรอมต์ในการ์ด) · ${IG.angles.some((a) => CPS[a]) ? `ตัวละคร ${on.filter((c) => c.char).length} ตัว × ${IG.angles.filter((a) => CPS[a]).length} แบบ × ${IG.count} ภาพ = ${on.filter((c) => c.char).length * IG.angles.filter((a) => CPS[a]).length * IG.count} ภาพ` : 'ไม่เลือก = ส่งพรอมต์ตามการ์ด'}</span></section>` : ''}
    <div class="ig-bar"><span><b>${n ? `จะสร้าง ${n} ภาพ` : 'ยังไม่มีพรอมต์ที่จะส่ง'}</b>${n ? `<br><span class="muted">${fin.length} พรอมต์ · ${IG.refs.length ? `อ้างอิง ${IG.refs.length} ภาพ` : 'ไม่มีภาพอ้างอิง'} · ${IG.ratio}</span>` : ''}</span><button type="button" class="btn" id="iggo" ${n && !IG.busy ? '' : 'disabled'}>${IG.busy ? 'กำลังส่ง…' : 'ส่งสร้าง ▶'}</button></div>
    <section class="ig-step"><div class="row between"><h2><span class="ig-no">✓</span>ผลงานล่าสุด</h2><button type="button" class="btn ghost sm" id="igref">รีเฟรช</button></div><div id="igjobs">${igJobsHtml()}</div></section>
  </main>${nav('profile')}`;
  igBind();
  igPoll();
  if (IG.focus) { const last = IG.focus === 'last'; IG.focus = false; setTimeout(() => { const all = app.querySelectorAll('.ig-step .ig-card'); const el = last ? all[all.length - 1] : all[0]; if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' }); }, 120); }
}
function igBind() {
  const q = (s) => app.querySelectorAll(s);
  $('#igf')?.addEventListener('change', async (e) => { IG.fid = e.target.value; await igLoadFolder(); drawImg(); });
  q('[data-pitem]').forEach((b) => b.onclick = () => { const p = (DM.props || []).find((x) => String(x.itemId) === b.dataset.pitem); const m = prMain(p); if (!m) return toast('สินค้านี้ยังไม่มีภาพ · เพิ่มภาพในแท็บ 📦 สินค้า');
    const text = `The product from image${IG.refs.length + 1}: ${p.title}. Keep its exact shape, proportions, colors, pattern, logo, text and material from image${IG.refs.length + 1}. Photorealistic product photo.${prSize(p) ? `\n${prSize(p)}` : ''}`;
    if (!IG.refs.some((r) => r.t === 'prop' && r.slug === p.slug)) { if (IG.refs.length >= 4) return toast('ภาพอ้างอิงเต็ม 4 ภาพแล้ว'); IG.refs.push({ t: 'prop', slug: p.slug, id: m.id, url: m.url }); }
    IG.cards.push({ id: igId(), on: true, label: `📦 ${p.title}`, hint: 'prop', text, orig: text, prop: p.slug }); if (!IG.angles.some((a) => a.startsWith('p_'))) IG.angles.push('p_cut', 'p_front', 'p_45'); IG.src = p.title; drawImg(); toast('เพิ่มสินค้า + ภาพต้นแบบเป็นภาพอ้างอิงแล้ว'); });
  q('[data-item]').forEach((b) => b.onclick = async () => { b.disabled = true; try { await igOpenItem(b.dataset.item); drawImg(); } catch (e) { b.disabled = false; toast(e.message); } });
  $('#ignew').onclick = () => { IG.cards.push({ id: igId(), on: true, label: 'พรอมต์ที่เขียนเอง', hint: 'own', text: '' }); drawImg(); setTimeout(() => app.querySelector(`[data-ta="${IG.cards.at(-1).id}"]`)?.focus(), 30); };
  const card = (id) => IG.cards.find((c) => c.id === id);
  q('[data-ta]').forEach((t) => { const fit = () => { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, 520)}px`; }; fit();
    t.oninput = () => { const c = card(t.dataset.ta); c.text = t.value; fit(); const s = app.querySelector(`[data-len="${c.id}"]`); if (s) s.textContent = `${c.text.length} ตัวอักษร${c.orig !== undefined && c.text !== c.orig ? ' · แก้แล้ว' : ''}`; igBar(); }; });
  q('[data-on]').forEach((x) => x.onchange = () => { card(x.dataset.on).on = x.checked; drawImg(); });
  q('[data-rm]').forEach((x) => x.onclick = () => { IG.cards = IG.cards.filter((c) => c.id !== x.dataset.rm); drawImg(); });
  q('[data-undo]').forEach((x) => x.onclick = () => { const c = card(x.dataset.undo); c.text = c.orig; drawImg(); });
  q('[data-pick]').forEach((x) => x.onclick = () => { IG.pick = x.dataset.pick; drawImg(); });
  q('[data-iglg]').forEach((x) => x.onclick = () => { IG.lg = x.dataset.iglg; drawImg(); });
  q('[data-igcg]').forEach((x) => x.onclick = () => { IG.cg = x.dataset.igcg; drawImg(); });
  q('[data-ref]').forEach((x) => x.onclick = () => {
    const [t, slug, id] = x.dataset.ref.split('|'); const i = IG.refs.findIndex((r) => r.t === t && r.slug === slug && r.id === id);
    if (i >= 0) IG.refs.splice(i, 1); else { if (IG.refs.length >= 4) return toast('ภาพอ้างอิงได้สูงสุด 4 ภาพ'); IG.refs.push({ t, slug, id, url: x.querySelector('img').src }); }
    drawImg();
  });
  q('[data-igpose]').forEach((x) => x.onclick = () => {
    const k = x.dataset.igpose, r = igPersonRef(); const text = igPoseText(k); if (!text || !r) return;
    const l = IG_POSES.find(([y]) => y === k)[1]; const who = r.t === 'pose' ? (DM.chars?.[r.slug]?.name || r.slug) : 'image1';
    IG.cards.push({ id: igId(), on: true, label: `${who} · ท่า${l}`.slice(0, 80), hint: 'pose', text, orig: text, poseKey: k, poseRef: r.url || '' });
    IG.focus = 'last'; drawImg(); toast(`เพิ่มการ์ด "ท่า${l}" ในข้อ 2 แล้ว`);
  });
  q('[data-unref]').forEach((x) => x.onclick = () => { const r = IG.refs.splice(Number(x.dataset.unref), 1)[0]; if (r?.t === 'up') URL.revokeObjectURL(r.url); drawImg(); });
  $('#igup')?.addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; if (IG.refs.length >= 4) return toast('ภาพอ้างอิงได้สูงสุด 4 ภาพ'); if (f.size > 20e6) return toast('ไฟล์ใหญ่เกิน 20MB'); IG.refs.push({ t: 'up', key: igId(), file: f, url: URL.createObjectURL(f) }); drawImg(); });
  q('[data-ratio]').forEach((x) => x.onclick = () => { IG.ratio = x.dataset.ratio; drawImg(); });
  q('[data-count]').forEach((x) => x.onclick = () => { IG.count = Number(x.dataset.count); drawImg(); });
  q('[data-seed]').forEach((x) => x.onclick = () => { IG.seedLock = x.dataset.seed === '1'; drawImg(); });
  q('[data-ang]').forEach((x) => x.onclick = () => { const k = x.dataset.ang; IG.angles = IG.angles.includes(k) ? IG.angles.filter((a) => a !== k) : [...IG.angles, k]; drawImg(); });
  $('#igseed')?.addEventListener('input', (e) => { IG.seed = e.target.value.replace(/\D/g, '').slice(0, 15); });
  $('#iggo').onclick = igConfirm;
  $('#igref').onclick = () => igRefresh(true);
  igBindJobs();
}
function igBar() { const n = igFinal().length * IG.count; const b = $('#iggo'); if (b) b.disabled = !n || IG.busy; const s = app.querySelector('.ig-bar b'); if (s) s.textContent = n ? `จะสร้าง ${n} ภาพ` : 'ยังไม่มีพรอมต์ที่จะส่ง'; }
function igBindJobs() {
  app.querySelectorAll('[data-keep]').forEach((b) => b.onclick = () => { const [jid, f] = b.dataset.keep.split('|'); igKeep(IG.jobs.find((j) => j.id === jid), f); });
  app.querySelectorAll('[data-useseed]').forEach((b) => b.onclick = () => { IG.seedLock = true; IG.seed = b.dataset.useseed; drawImg(); toast(`🔒 ล็อก seed ${IG.seed} แล้ว (ข้อ 4)`); });
  app.querySelectorAll('[data-pose]').forEach((b) => b.onclick = () => {
    const [jid, f] = b.dataset.pose.split('|'); const j = IG.jobs.find((x) => x.id === jid); if (!j) return;
    // ภาพนี้เป็น image1 · เก็บภาพฉาก (ถ้ามี) ไว้ต่อท้าย · การ์ดเดิมปิดไว้ไม่ส่ง
    IG.refs = [{ t: 'job', job: jid, f, url: `api/comfy/out/${jid}/${f}` }, ...IG.refs.filter((r) => r.t === 'loc').slice(0, 3)];
    IG.cards.forEach((c) => { c.on = false; });
    drawImg(); setTimeout(() => app.querySelector('.ig-poses')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); toast('ตั้งภาพนี้เป็น image1 แล้ว · แตะท่าที่ต้องการในข้อ 3');
  });
  app.querySelectorAll('[data-reuse]').forEach((b) => b.onclick = () => { const j = IG.jobs.find((x) => x.id === b.dataset.reuse); if (!j?.ref?.prompt) return; IG.cards.push({ id: igId(), on: true, label: `${j.label} (อีกครั้ง)`, hint: j.ref.hint, text: j.ref.prompt, orig: j.ref.prompt }); drawImg(); toast('เพิ่มพรอมต์ในข้อ 2 แล้ว'); });
}
// หน้ายืนยัน: แสดงทุกอย่างที่จะส่งจริง · กดยืนยันถึงจะส่ง
function igConfirm() {
  const on = igFinal(); if (!on.length) return;
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="ยืนยันส่งสร้างภาพ"><span class="grab" aria-hidden="true"></span>
    <b style="font-size:18px">ยืนยันส่งสร้าง ${on.length * IG.count} ภาพ</b>
    <span class="muted">${on.length} พรอมต์ × ${IG.count} ภาพ · ${IG.ratio} · ${IG.seedLock && IG.seed !== '' ? `🔒 seed ${esc(IG.seed)}` : '🎲 seed สุ่ม'} · ส่งข้อความตามนี้ทุกตัวอักษร</span>
    ${on.some((c) => /\[describe/i.test(c.text)) ? '<span class="ig-warn">⚠️ ยังมีข้อความ [describe …] ที่ยังไม่ได้แก้ · กด "กลับไปแก้" แล้วใส่ท่าที่ต้องการ</span>' : ''}
    ${IG.refs.length ? `<div class="ig-sel">${IG.refs.map((r, i) => `<div class="ig-ref"><img src="${r.url}" alt=""><span class="ig-n">image${i + 1}</span></div>`).join('')}</div>` : '<span class="muted">ไม่มีภาพอ้างอิง</span>'}
    ${on.map((c, i) => `<div class="ig-card"><b style="font-size:14px">${i + 1}. ${esc(c.label)}</b><pre class="ig-pre">${esc(c.text)}</pre></div>`).join('')}
    <div class="ig-foot"><button type="button" class="btn ghost" id="igcl">กลับไปแก้</button><button type="button" class="btn" id="igok">✅ ยืนยันส่ง ${on.length * IG.count} ภาพ</button></div></div>`;
  document.body.appendChild(bg);
  const close = () => { bg.remove(); window.removeEventListener('hashchange', close); };
  window.addEventListener('hashchange', close);
  bg.onclick = (e) => { if (e.target === bg) close(); };
  bg.querySelector('#igcl').onclick = close;
  bg.querySelector('#igok').onclick = async (e) => {
    e.currentTarget.disabled = true; e.currentTarget.textContent = 'กำลังส่ง…'; IG.busy = true;
    const fd = new FormData();
    fd.append('data', JSON.stringify({ prompts: on, refs: IG.refs.map((r) => (r.t === 'up' ? { t: 'up', key: r.key } : r.t === 'job' ? { t: 'job', job: r.job, f: r.f } : { t: r.t, slug: r.slug, id: r.id })), ratio: IG.ratio, count: IG.count, src: IG.src, ...(IG.seedLock && IG.seed !== '' ? { seed: Number(IG.seed) } : {}) }));
    for (const r of IG.refs) if (r.t === 'up') fd.append(`ref_${r.key}`, r.file, r.file.name);
    try { const x = await api('api/comfy/imagine', { method: 'POST', body: fd }); IG.jobs.unshift(...x.jobs); close(); toast(x.jobs.some((j) => j.status === 'waiting') ? `🕒 pod ยังไม่เปิด · เก็บ ${x.jobs.length} งานเข้าคิว ส่งเองเมื่อ pod เปิด` : `ส่งแล้ว ${x.jobs.length} งาน · รอผลด้านล่าง`); IG.busy = false; drawImg(); setTimeout(() => $('#igjobs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); }
    catch (x) { IG.busy = false; close(); toast(x.message); drawImg(); }
  };
}
// ⭐ เก็บเข้าคลัง: ตัวละคร (ตั้งป้ายท่า) หรือ ฉาก → ตั้งชื่อไฟล์ตามระบบ + ส่งเข้า Drive
function igKeep(j, f) {
  if (!j) return;
  const chars = Object.values(DM.chars || {}); const g = igGuess(j.ref?.hint); if (/reference sheet|turnaround sheet|expression sheet|close-up sheet|views on one sheet/i.test(j.ref?.prompt || '')) g.frame = 'sheet'; const isScene = /^(scene|bg)$/.test(j.ref?.hint || ''); const isProp = /^(prop|p_)/.test(j.ref?.hint || ''); const props = DM.props || []; const cx = j.ref?.ctx || null; const moodDef = cx?.mood ? cx.mood.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 12).replace(/-+$/, '') : '';
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  const opt = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('');
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="เก็บเข้าคลัง"><span class="grab" aria-hidden="true"></span>
    <b style="font-size:18px">⭐ เก็บเข้าคลัง</b><img src="api/comfy/out/${j.id}/${f}" alt="" style="max-height:220px;object-fit:contain;border-radius:12px;background:var(--s2)">
    <div class="chips"><button type="button" class="chip" data-kk="char" aria-pressed="${!isScene && !isProp}">🧑 คลังตัวละคร</button><button type="button" class="chip" data-kk="loc" aria-pressed="${isScene}">🏞️ คลังฉาก</button>${props.length ? `<button type="button" class="chip" data-kk="prop" aria-pressed="${isProp}">📦 คลังสินค้า</button>` : ''}</div>
    <div id="kkprop" ${isProp ? '' : 'hidden'} style="display:flex;flex-direction:column;gap:10px"><label class="f" for="kps">สินค้า<select id="kps">${props.map((p) => `<option value="${esc(p.slug)}"${j.ref?.refs?.includes(p.slug) ? ' selected' : ''}>${esc(p.title)} (${esc(p.slug)})</option>`).join('')}</select></label><span class="muted">ภาพนี้จะเป็นภาพเพิ่มของสินค้า · ภาพต้นแบบยังเป็นภาพจริงเหมือนเดิม</span></div>
    <div id="kkchar" ${isScene || isProp ? 'hidden' : ''} style="display:flex;flex-direction:column;gap:10px">
      <label class="f" for="kks">ตัวละคร<select id="kks">${chars.map((c) => `<option value="${esc(c.slug)}"${cx?.slug === c.slug ? ' selected' : ''}>${esc(c.name || c.slug)} (${esc(c.slug)})</option>`).join('')}<option value="">+ ตัวละครใหม่</option></select></label>
      <label class="f" for="kkn" id="kknw" ${chars.length ? 'hidden' : ''}>ชื่ออังกฤษ (a-z 0-9 -)<input id="kkn" type="text" maxlength="20" placeholder="เช่น boy"></label>
      <div class="grid2"><label class="f" for="kkf">ระยะภาพ<select id="kkf">${opt(DM_FRAMES, g.frame)}</select></label><label class="f" for="kkv">มุม<select id="kkv">${opt(DM_VIEWS, g.view)}</select></label></div>
      <div class="grid2"><label class="f" for="kka">ท่า<select id="kka">${opt(DM_ACTS, g.act)}</select></label><label class="f" for="kkm">ชุด/อารมณ์ (ไม่บังคับ)<input id="kkm" type="text" maxlength="12" placeholder="เช่น suit" value="${esc(moodDef)}"></label></div>
      <label class="ig-tog"><input type="checkbox" id="kkmain"> ⭐ ตั้งเป็นภาพต้นแบบของตัวละครนี้ <span class="muted">(ใช้เป็น image1 ตอนกด 🎨 ภาพช็อต)</span></label></div>
    <div id="kkloc" ${isScene ? '' : 'hidden'} style="display:flex;flex-direction:column;gap:10px">
      <label class="f" for="kls">ฉาก<select id="kls">${IG.locs.map((m) => `<option value="${esc(m.slug)}">${esc(m.name || m.slug)} (${esc(m.slug)})</option>`).join('')}<option value="">+ ฉากใหม่</option></select></label>
      <div id="klnw" ${IG.locs.length ? 'hidden' : ''} class="grid2"><label class="f" for="kln">ชื่ออังกฤษ<input id="kln" type="text" maxlength="20" placeholder="เช่น boy-room"></label><label class="f" for="klt">ชื่อไทย<input id="klt" type="text" maxlength="40" placeholder="เช่น ห้องบอย"></label></div></div>
    <button type="button" class="btn" id="kkok">เก็บเข้าคลัง</button><button type="button" class="btn ghost" id="kkcl">ยกเลิก</button></div>`;
  document.body.appendChild(bg);
  const $b = (s) => bg.querySelector(s); let kind = isProp ? 'prop' : isScene ? 'loc' : 'char';
  const close = () => { bg.remove(); window.removeEventListener('hashchange', close); };
  window.addEventListener('hashchange', close);
  bg.onclick = (e) => { if (e.target === bg) close(); }; $b('#kkcl').onclick = close;
  bg.querySelectorAll('[data-kk]').forEach((x) => x.onclick = () => { kind = x.dataset.kk; bg.querySelectorAll('[data-kk]').forEach((y) => y.setAttribute('aria-pressed', y === x)); $b('#kkchar').hidden = kind !== 'char'; $b('#kkloc').hidden = kind !== 'loc'; $b('#kkprop').hidden = kind !== 'prop'; });
  $b('#kks').onchange = (e) => { $b('#kknw').hidden = !!e.target.value; };
  $b('#kls').onchange = (e) => { $b('#klnw').hidden = !!e.target.value; };
  $b('#kkok').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try {
      if (kind === 'char') {
        const slug = $b('#kks').value || $b('#kkn').value.trim().toLowerCase();
        if (!/^[a-z0-9][a-z0-9-]{0,19}$/.test(slug)) { b.disabled = false; return toast('ชื่ออังกฤษใช้ a-z 0-9 และ - เช่น boy'); }
        const x = await api(`api/drama/chars/${slug}/poses`, { method: 'POST', body: { job: j.id, f, frame: $b('#kkf').value, view: $b('#kkv').value, act: $b('#kka').value, mood: $b('#kkm').value.trim() } });
        if ($b('#kkmain').checked) await api(`api/drama/chars/${slug}/main`, { method: 'PUT', body: { pose: x.pose } });
        await dmLoad(true);
        // ภาพช็อตจากบรรทัด → ตั้งเป็นท่าของบรรทัดนั้นเลย (กด 🎬 ได้ทันที)
        const Lx = cx?.lineId && cx.slug === slug && SC && String(SC.id) === cx.itemId ? scFindLine(cx.lineId) : null;
        if (Lx) { Lx.pose = x.pose; await scSave(true); toast(`เก็บเข้าคลัง ${slug} แล้ว · ตั้งเป็นท่าของบรรทัดนี้แล้ว กด 🎬 ได้เลย`); }
        else toast(`เก็บเข้าคลังตัวละคร ${slug} แล้ว · ส่งเข้า Drive อัตโนมัติ`);
      } else if (kind === 'prop') {
        const slug = $b('#kps').value; const role = { p_clean: 'front', p_cut: 'front', p_front: 'front', p_side: 'side', p_back: 'back', p_45: 'angle', p_hand: 'hand', p_use: 'other' }[j.ref?.hint] || ''; const x = await api(`api/drama/props/${slug}/imgs`, { method: 'POST', body: { job: j.id, f, ...(role ? { role } : {}) } });
        DM.props = props.map((p) => (p.slug === slug ? { ...p, imgs: x.item.imgs, main: x.item.main } : p)); toast(`เก็บเข้าคลังสินค้า ${slug} แล้ว · ส่งเข้า Drive อัตโนมัติ`);
      } else {
        const slug = $b('#kls').value || $b('#kln').value.trim().toLowerCase();
        if (!/^[a-z0-9][a-z0-9-]{0,19}$/.test(slug)) { b.disabled = false; return toast('ชื่ออังกฤษใช้ a-z 0-9 และ - เช่น boy-room'); }
        const x = await api(`api/drama/locs/${slug}/imgs`, { method: 'POST', body: { job: j.id, f, name: $b('#klt')?.value.trim() || '' } });
        IG.locs = [...IG.locs.filter((m) => m.slug !== slug), x.loc]; toast(`เก็บเข้าคลังฉาก ${slug} แล้ว · ส่งเข้า Drive อัตโนมัติ`);
      }
      close(); if (location.hash.includes('tab=img')) drawImg();
    } catch (x) { b.disabled = false; toast(x.message); }
  };
}
async function igRefresh(force) {
  try { const j = await api('api/comfy/jobs'); IG.jobs = j.items.filter((x) => x.ref?.kind === 'imagine'); } catch (e) { if (force) toast(e.message); return; }
  const box = $('#igjobs'); if (!box) return;
  const busy = document.activeElement?.closest?.('details') || document.querySelector('.sheet-bg');
  if (!busy || force) { box.innerHTML = igJobsHtml(); igBindJobs(); }
}
function igPoll() {
  clearTimeout(IG_POLL);
  if (!IG.jobs.some((j) => ['waiting', 'queued', 'running'].includes(j.status) || jhdBusy(j))) return;
  IG_POLL = setTimeout(async () => { if (!location.hash.includes('tab=img')) return; await igRefresh(); igPoll(); }, 6000);
}
function psWriteForm() {
  const W = PS.W;
  const sel = (k) => { const [t, opts] = PSW[k]; const oth = PS.WO[k] || (W[k] && !opts.some(([v]) => v === W[k]));
    return `<label class="f" for="pws-${k}">${t}<select id="pws-${k}" data-wsel="${k}"><option value="">— ${k === 'place' ? 'เลือกสถานที่' : 'ไม่ระบุ'} —</option>${opts.map(([v, l]) => `<option value="${esc(v)}"${!oth && W[k] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}<option value="__o"${oth ? ' selected' : ''}>อื่นๆ (ระบุเอง)</option></select>${oth ? `<input id="pw-${k}" data-wtx="${k}" type="text" maxlength="120" value="${esc(W[k] || '')}" placeholder="พิมพ์เอง (ภาษาไทยได้)">` : ''}</label>`; };
  const ch = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button type="button" class="chip" data-wch="${k}" data-v="${v}" aria-pressed="${W[k] === v}">${l}</button>`).join('')}</div>`;
  const tx = (k, t, ph) => `<label class="f" for="pw-${k}">${t}<input id="pw-${k}" data-wtx="${k}" type="text" maxlength="400" value="${esc(W[k] || '')}" placeholder="${ph}"></label>`;
  return `<section class="card"><b>เขียนฉากเอง</b><span class="muted">เลือกเป็นข้อๆ AI ขยายเป็นฉากที่ถ่ายทำได้จริง พร้อมพรอมต์ครบชุด · ช่องที่ไม่เลือก AI เติมให้เข้ากับเรื่อง</span></section>
    ${sel('place')}
    <div class="grid2">${sel('weather')}${sel('time')}</div>
    <div class="grid2">${sel('mood')}${sel('light')}</div>
    <div class="grid2">${sel('camera')}${sel('era')}</div>
    ${tx('cast', 'ตัวละครในฉาก', 'เช่น หญิงสาว 1 คน ชุดนักเรียน ถือไฟฉาย')}
    ${tx('action', 'เกิดอะไรขึ้นในฉาก', 'เช่น เดินเข้าไปในทางเดินมืด ได้ยินเสียงฝีเท้า')}
    ${tx('detail', 'รายละเอียดฉากเพิ่มเติม', 'เช่น มีป้ายไฟเก่ากะพริบ ใบไม้ปลิว รถจอดทิ้งไว้')}
    <section style="display:flex;flex-direction:column;gap:8px"><h2>สไตล์ภาพ</h2>${ch('style', PSW_STYLE)}</section>
    <section style="display:flex;flex-direction:column;gap:8px"><h2>สัดส่วนภาพ</h2>${ch('ratio', [['9:16', '9:16 แนวตั้ง'], ['16:9', '16:9 แนวนอน'], ['1:1', '1:1 จัตุรัส']])}</section>`;
}
// ---------- 🧑‍🎤 รีวิวอวตาร: คลิปรีวิวที่ถ่ายเอง → อวตาร + ฉากใหม่ (Qwen Edit + Wan Animate บน pod) → ต่อคลิป + เสียง + ซับ → Drive ----------
const avSure = (b, m) => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = m; return false; };
const AVR = { d: null, avs: [], chars: [], pick: null, open: '', timer: 0 };
const AVR_STEP = { ref: '① รอเลือกรูปอวตาร', ready: '② พร้อมแปลงคลิป', animate: '② กำลังแปลงบน pod', finish: '③ กำลังต่อคลิป', done: '✅ เสร็จแล้ว', error: '⚠️ มีปัญหา' };
const AVR_JS = { done: '✅', queued: '⏳', running: '🔄', waiting: '🕒', error: '❌', lost: '❌', new: '·' };
async function avrView() {
  await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('avatar')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  const [d, a, c] = await Promise.all([api('api/avr'), api('api/avatars').catch(() => ({ items: [] })), api('api/drama/chars').catch(() => ({ items: [] }))]);
  AVR.d = d; AVR.avs = a.items || []; AVR.chars = c.items || [];
  if (!AVR.open && d.items[0]) AVR.open = d.items[0].id;
  drawAvr(); avrPoll();
}
function avrPoll() {
  clearTimeout(AVR.timer);
  const live = (AVR.d?.items || []).some((x) => ['animate', 'finish'].includes(x.step) || x.refs.some((r) => ['queued', 'running', 'waiting'].includes(r.status)));
  if (!live) return;
  AVR.timer = setTimeout(async () => {
    if (!location.hash.startsWith('#prompts?tab=avatar') || document.querySelector('#avr textarea:focus, #avr input:focus')) return avrPoll();
    try { const d = await api('api/avr'); AVR.d = d; drawAvr(); } catch {}
    avrPoll();
  }, 8000);
}
function avrCard(m) {
  const wfs = AVR.d.wfs.filter((w) => w.ok); const wfSel = wfs.find((w) => w.id === AVR.d.wf) ? AVR.d.wf : wfs[0]?.id || '';
  const busyRef = m.refs.some((r) => ['queued', 'running', 'waiting'].includes(r.status));
  const pr = m.progress; const open = AVR.open === m.id;
  const voices = [['', 'เสียงจริง (ไม่เปลี่ยน)'], ...AVR.d.voices.map((v) => [v.id, v.label])];
  return `<details class="cf-fold" data-avopen="${m.id}"${open ? ' open' : ''}><summary><b>${esc(m.title)}</b><span>${AVR_STEP[m.step] || ''}${m.step === 'animate' && pr.n ? ` ${pr.done}/${pr.n}` : ''}</span></summary><section class="card" style="gap:10px">
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:11px;text-align:center">
      <div><img src="${m.first}" alt="เฟรมแรก" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px;background:#8882">คลิปจริง</div>
      <div><img src="${m.avatarImg}" alt="อวตาร" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px;background:#8882">${esc(m.avatar?.name || 'อวตาร')}</div>
      <div>${m.refUrl ? `<img src="${m.refUrl}" alt="รูปที่เลือก" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px;outline:2px solid var(--accent,#c8f031)">รูปที่เลือก` : '<div style="width:100%;aspect-ratio:9/16;border-radius:8px;border:1px dashed #8886;display:grid;place-items:center">ยังไม่เลือก</div>'}</div>
    </div>
    <span class="muted" style="font-size:12px">${m.sec} วิ · ${m.voice ? 'เปลี่ยนเสียง' : 'เสียงจริง'} · ${m.subs ? 'มีซับ' : 'ไม่มีซับ'}${m.music ? ' · มีเพลง' : ''}</span>
    ${m.error ? `<span style="color:#c33;font-size:13px">⚠️ ${esc(m.error)}</span>` : ''}

    <b style="font-size:14px">① รูปอวตารในฉากใหม่ (Qwen Edit)</b>
    <span class="muted" style="font-size:12px">image1 = เฟรมแรกของคลิป · image2 = อวตาร · แก้พรอมต์ได้ ส่งตามที่พิมพ์ทุกตัวอักษร (บอกฉากเป็นภาษาอังกฤษ)</span>
    <textarea rows="6" data-avp="${m.id}">${esc(m.prompt)}</textarea>
    <div style="display:flex;gap:6px;align-items:center"><select data-avn="${m.id}" style="width:auto">${[1, 2, 3, 4].map((n) => `<option value="${n}"${n === 2 ? ' selected' : ''}>${n} รูป</option>`).join('')}</select><button type="button" class="btn sm" data-avgen="${m.id}"${busyRef ? ' disabled' : ''}>${busyRef ? 'กำลังสร้าง…' : '🎨 ส่งสร้างรูป'}</button></div>
    ${m.refs.map((r) => `<div style="display:flex;flex-direction:column;gap:4px"><span class="muted" style="font-size:12px">${AVR_JS[r.status] || ''} ${r.status === 'waiting' ? `รอ pod เปิด${r.why ? ` (${esc(r.why)})` : ''}` : r.status === 'error' ? esc(r.error) : r.status === 'done' ? 'แตะรูปเพื่อเลือก' : 'กำลังสร้าง'}</span>
      ${r.imgs.length ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${r.imgs.map((im) => `<button type="button" data-avref="${m.id}|${r.id}|${im.f}" style="padding:0;border:0;background:none;border-radius:8px;${m.ref?.job === r.id && m.ref?.f === im.f ? 'outline:3px solid var(--accent,#c8f031)' : ''}"><img src="${im.url}" alt="ตัวเลือก" loading="lazy" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px"></button>`).join('')}</div>` : ''}</div>`).join('')}

    <b style="font-size:14px">② แปลงคลิปเป็นอวตาร (Wan Animate)</b>
    ${wfs.length ? `<select data-avwf="${m.id}">${wfs.map((w) => `<option value="${w.id}"${w.id === wfSel ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select>` : '<span style="color:#c33;font-size:13px">ยังไม่มี workflow ที่มีช่อง Load Video + Load Image · อัป Wan 2.2 Animate (Export API) ที่แท็บ ComfyUI ก่อน</span>'}
    ${pr.n ? `<div style="display:flex;flex-wrap:wrap;gap:4px;font-size:12px">${m.chunks.map((c) => `<span class="chip" title="${esc(c.error)}">${AVR_JS[c.status] || ''} ${c.i}${c.status === 'queued' && c.queue ? ` (คิว ${c.queue})` : ''}</span>`).join('')}</div><span class="muted" style="font-size:12px">เสร็จ ${pr.done}/${pr.n} ท่อน${pr.bad ? ` · ล้ม ${pr.bad}` : ''} · ท่อนละ ${AVR.d.chunk} เฟรม (${(AVR.d.chunk / AVR.d.fps).toFixed(1)} วิ)</span>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap">${!pr.n || m.chunks.some((c) => ['new', 'error', 'lost'].includes(c.status)) ? `<button type="button" class="btn sm" data-avgo="${m.id}"${!m.ref || !wfs.length ? ' disabled' : ''}>${pr.n ? (pr.bad ? '🔁 ส่งท่อนที่ล้มใหม่' : '▶ ส่งท่อนที่เหลือ') : '▶ เริ่มแปลงคลิป'}</button>` : ''}${pr.n ? `<button type="button" class="btn ghost sm" data-avall="${m.id}">ทำใหม่ทุกท่อน</button>` : ''}</div>

    <b style="font-size:14px">③ เสียง ซับ และคลิปสุดท้าย</b>
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><select data-avv="${m.id}" style="flex:1;min-width:160px">${voices.map(([v, l]) => `<option value="${v}"${v === m.voice ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select><label style="font-size:13px;display:flex;gap:4px;align-items:center"><input type="checkbox" data-avs="${m.id}"${m.subs ? ' checked' : ''}> ซับไทย</label></div>
    ${m.final ? `<video src="${m.final.url}" controls playsinline style="width:100%;max-height:70vh;border-radius:10px;background:#000"></video>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><a class="btn sm" href="${m.final.url}&dl=1">⬇️ MP4</a>${m.final.srt ? `<a class="btn ghost sm" href="${m.final.srt}&dl=1">⬇️ ซับ .srt</a>` : ''}<span class="muted" style="font-size:12px;align-self:center">${m.final.sec} วิ · ขึ้น Drive: review/${esc(m.slug)}/</span></div>${fhdBox('avr', m.id)}` : ''}
    ${pr.n && pr.done === pr.n && m.step !== 'finish' ? `<button type="button" class="btn ${m.final ? 'ghost ' : ''}sm" data-avfin="${m.id}">${m.final ? '🎞️ ต่อคลิปใหม่ (หลังเปลี่ยนเสียง/ซับ)' : '🎞️ ต่อคลิป'}</button>` : ''}
    <button type="button" class="btn ghost sm" data-avdel="${m.id}" style="align-self:flex-start">ลบงานนี้</button>
  </section></details>`;
}
function drawAvr() {
  const d = AVR.d; if (!d) return;
  const thumb = (key, url, label) => `<button type="button" data-avpick="${esc(key)}" style="padding:0;border:0;background:none;display:flex;flex-direction:column;gap:2px;font-size:10px;align-items:center;${AVR.pick?.key === key ? 'outline:3px solid var(--accent,#c8f031);border-radius:8px' : ''}"><img src="${url}" alt="" loading="lazy" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;background:#8882"><span>${esc(label)}</span></button>`;
  const avs = [...AVR.avs.map((a) => thumb(`av|${a.id}`, a.img, a.name || `อวตาร ${a.id}`)), ...AVR.chars.flatMap((c) => c.poses.filter((p) => !c.main || p.id === c.main).slice(0, 1).map((p) => thumb(`pose|${c.slug}|${p.id}`, p.url, c.name || c.slug)))];
  const scroll = window.scrollY;
  app.innerHTML = `${topbar('Studio', 'home')}<main id="avr">${PS_TABS('avatar')}
    <details class="cf-fold" id="avnewbox"${d.items.length && !AVR.newOpen ? '' : ' open'}><summary><b>🧑‍🎤 งานรีวิวอวตารใหม่</b><span>อัปคลิปที่ถ่ายเอง</span></summary><section class="card" style="gap:10px">
      <span class="muted" style="font-size:12px">ถ่าย 9:16 ตั้งกล้องนิ่ง ไม่เกิน ${Math.round(d.maxSec / 60)} นาที · ความละเอียด 1080p (ไฟล์ไม่เกิน 200MB) · งานจะรอคิวถ้า pod ปิด</span>
      <label class="f" style="font-size:13px">คลิปรีวิว<input type="file" id="avfile" accept="video/*"></label>
      <input type="text" id="avtitle" maxlength="60" placeholder="ชื่องาน เช่น รีวิวกล้องติดรถ 70mai">
      <b style="font-size:13px">เลือกอวตาร</b>
      ${avs.length ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${avs.join('')}</div>` : '<span class="muted" style="font-size:13px">ยังไม่มีอวตาร · สร้างที่เมนู อวตาร ก่อน</span>'}
      <select id="avvoice">${[['', 'เสียงจริง (ไม่เปลี่ยน)'], ...d.voices.map((v) => [v.id, v.label])].map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
      ${d.voices.length ? '' : '<span class="muted" style="font-size:12px">ยังไม่มีคีย์ ElevenLabs · ใช้เสียงจริงได้อย่างเดียว</span>'}
      <label style="font-size:13px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="avsubs" checked> ใส่ซับไทยจากเสียงพูด</label>
      <label class="f" style="font-size:13px">เพลงประกอบเบาๆ (ไม่บังคับ .mp3)<input type="file" id="avmusic" accept="audio/*"></label>
      <button type="button" class="btn" id="avnew">⬆️ อัปคลิป</button>
    </section></details>
    ${d.items.map(avrCard).join('') || ''}
  </main>${nav('profile')}`;
  window.scrollTo(0, scroll);
  const one = (sel, fn) => app.querySelectorAll(sel).forEach(fn);
  const upd = (m) => { const i = AVR.d.items.findIndex((x) => x.id === m.id); if (i >= 0) AVR.d.items[i] = m; else AVR.d.items.unshift(m); };
  one('[data-avopen]', (el) => el.addEventListener('toggle', () => { if (el.open) AVR.open = el.dataset.avopen; }));
  // เลือกอวตาร: ไม่วาดหน้าใหม่ (ไฟล์คลิปที่เลือกไว้จะได้ไม่หาย)
  one('[data-avpick]', (b) => b.onclick = () => { const [t, x, y] = b.dataset.avpick.split('|'); AVR.pick = { key: b.dataset.avpick, ...(t === 'av' ? { t, id: x } : { t, slug: x, id: y }), name: b.textContent.trim() };
    one('[data-avpick]', (o) => { const on = o === b; o.style.outline = on ? '3px solid var(--accent,#c8f031)' : ''; o.style.borderRadius = on ? '8px' : ''; o.setAttribute('aria-pressed', String(on)); }); });
  $('#avnewbox')?.addEventListener('toggle', (e) => { AVR.newOpen = e.target.open; });
  $('#avnew').onclick = async (e) => {
    const f = $('#avfile').files[0]; if (!f) return toast('เลือกคลิปก่อน'); if (!AVR.pick) return toast('เลือกอวตารก่อน');
    if (f.size > 200 * 1024 * 1024) return toast('ไฟล์เกิน 200MB · ถ่ายที่ 1080p หรือตัดให้สั้นลง');
    const b = e.currentTarget; b.disabled = true; b.textContent = 'กำลังอัป…';
    const fd = new FormData(); fd.append('video', f); const mu = $('#avmusic').files[0]; if (mu) fd.append('music', mu);
    const { key, ...avatar } = AVR.pick;
    fd.append('data', JSON.stringify({ title: $('#avtitle').value, avatar, voice: $('#avvoice').value, subs: $('#avsubs').checked }));
    try { const x = await api('api/avr', { method: 'POST', body: fd }); upd(x.item); AVR.open = x.item.id; AVR.pick = null; AVR.newOpen = false; toast('อัปแล้ว · แก้พรอมต์ฉากแล้วกด 🎨 ส่งสร้างรูป'); drawAvr(); }
    catch (x) { toast(x.message); b.disabled = false; b.textContent = '⬆️ อัปคลิป'; }
  };
  one('[data-avgen]', (b) => b.onclick = async () => {
    const id = b.dataset.avgen; const prompt = app.querySelector(`[data-avp="${id}"]`).value;
    if (!avSure(b, 'แตะอีกครั้งเพื่อยืนยันส่ง')) return;
    b.disabled = true;
    try { const x = await api(`api/avr/${id}/refgen`, { method: 'POST', body: { prompt, count: Number(app.querySelector(`[data-avn="${id}"]`).value) } }); upd(x.item); toast(x.waiting ? '🕒 pod ยังไม่เปิด · เก็บเข้าคิว ส่งเองเมื่อ pod เปิด' : 'ส่งแล้ว · รูปจะขึ้นในการ์ดนี้'); drawAvr(); avrPoll(); }
    catch (x) { toast(x.message); b.disabled = false; }
  });
  one('[data-avref]', (b) => b.onclick = async () => { const [id, job, f] = b.dataset.avref.split('|'); try { const x = await api(`api/avr/${id}/ref`, { method: 'POST', body: { job, f } }); upd(x.item); drawAvr(); toast('เลือกรูปแล้ว · ต่อไปกด ▶ เริ่มแปลงคลิป'); } catch (x) { toast(x.message); } });
  const start = async (b, all) => {
    const id = b.dataset.avgo || b.dataset.avall; if (all && !avSure(b, 'แตะอีกครั้ง · ทำใหม่ทุกท่อน')) return;
    b.disabled = true;
    try { const x = await api(`api/avr/${id}/start`, { method: 'POST', body: { wf: app.querySelector(`[data-avwf="${id}"]`)?.value || '', all: !!all } }); upd(x.item); toast(x.sent ? (x.waiting ? `🕒 pod ยังไม่เปิด · เก็บ ${x.sent} ท่อนเข้าคิว` : `ส่ง ${x.sent} ท่อนแล้ว · ครบแล้วระบบต่อคลิปให้เอง`) : 'ไม่มีท่อนที่ต้องส่ง'); drawAvr(); avrPoll(); }
    catch (x) { toast(x.message); b.disabled = false; }
  };
  one('[data-avgo]', (b) => b.onclick = () => start(b, false));
  one('[data-avall]', (b) => b.onclick = () => start(b, true));
  one('[data-avv]', (s) => s.onchange = async () => { try { upd((await api(`api/avr/${s.dataset.avv}`, { method: 'PATCH', body: { voice: s.value } })).item); toast('บันทึกแล้ว · กด 🎞️ ต่อคลิปใหม่ เพื่อใช้เสียงนี้'); drawAvr(); } catch (x) { toast(x.message); } });
  one('[data-avs]', (s) => s.onchange = async () => { try { upd((await api(`api/avr/${s.dataset.avs}`, { method: 'PATCH', body: { subs: s.checked } })).item); drawAvr(); } catch (x) { toast(x.message); } });
  one('[data-avfin]', (b) => b.onclick = async () => { b.disabled = true; try { upd((await api(`api/avr/${b.dataset.avfin}/finish`, { method: 'POST' })).item); toast('กำลังต่อคลิป · ใช้เวลาสักครู่'); drawAvr(); avrPoll(); } catch (x) { toast(x.message); b.disabled = false; } });
  one('[data-avdel]', (b) => b.onclick = async () => { if (!avSure(b, 'แตะอีกครั้งเพื่อลบ')) return; try { await api(`api/avr/${b.dataset.avdel}`, { method: 'DELETE' }); AVR.d.items = AVR.d.items.filter((x) => x.id !== b.dataset.avdel); drawAvr(); } catch (x) { toast(x.message); } });
}
// ===== 🕺 คลิปเทรนด์: ตัวละครเต้นตามมีม / ลิปซิงก์เสียงเทรนด์ (โพสต์แยก) =====
// ---------- 🎭 เล่ากระแส + แทรกสินค้า: พี่เล่าเรื่อง + เลือกสินค้า → AI เขียนบท 90–120 วิ (เรื่อง 70% · สินค้าเนียนท้าย 30%) → ตัวละคร/ฉาก → สร้างเป็นคลิปในหน้าเขียนเรื่อง ----------
const TS = (() => { let d = null; try { d = JSON.parse(localStorage.getItem('mcrich.tstory') || 'null'); } catch {} return { story: '', link: '', len: 90, prod: '', note: '', narrator: '', draft: null, busy: false, setup: null, products: [], ...(d || {}), busy: false }; })();
const tsKeep = () => { try { const { setup, products, busy, ...k } = TS; localStorage.setItem('mcrich.tstory', JSON.stringify(k)); } catch {} };
const TS_SFX_L = { none: '—', thud: '💥 ตุ้บ', boing: '🌀 ดึ๋ง', wind: '🌬️ ลม', coins: '🪙 เหรียญ', sad: '😢 แป่ว' };
async function tstoryView() {
  await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('tstory')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('tstory')}${LOAD()}</main>${nav('profile')}`;
  const [s, p] = await Promise.all([api('api/tstory/setup'), api('api/drama/products').catch(() => ({ items: [] }))]);
  TS.setup = s; TS.products = p.items || []; if (!TS.narrator) TS.narrator = s.narrator || '';
  drawTstory();
}
function drawTstory() {
  const S = TS.setup || { chars: [], locs: [] }; const D = TS.draft; const P = TS.products.find((x) => x.slug === TS.prod);
  const charOpts = (cur) => `<option value="">— ยังไม่มีในคลัง —</option>${S.chars.map((c) => `<option value="${esc(c.slug)}"${c.slug === cur ? ' selected' : ''}${c.poses ? '' : ' disabled'}>${esc(c.name)} (${esc(c.slug)})${c.poses ? '' : ' · ยังไม่มีภาพ'}</option>`).join('')}`;
  const sum = D ? D.shots.reduce((a, s) => a + Number(s.sec || 0), 0) : 0; const prodSec = D ? D.shots.filter((s) => s.part === 'product').reduce((a, s) => a + Number(s.sec || 0), 0) : 0;
  const w = $('main'); w.innerHTML = `${PS_TABS('tstory')}
  <section class="card" style="gap:10px"><h2 style="margin:0">🎭 เล่ากระแส + แทรกสินค้า</h2>
    <span class="muted" style="font-size:13px">เล่าเรื่องแบบที่เล่าให้เพื่อนฟัง · AI เขียนบทพากย์เสียงพี่หลวง เล่าเรื่องก่อน ~70% แล้วสินค้าโผล่มาเนียนๆ ตอนท้าย · ตัวละครเป็นการ์ตูน 3D ตามบทบาท (ไม่ใช้ชื่อ/หน้าคนจริง)</span>
    <label class="f">เรื่องที่จะเล่า<textarea id="tsstory" rows="8" placeholder="เช่น ช่วงนี้มีข่าว… พี่หลวงพาคณะท่านไปเที่ยวดอย…">${esc(TS.story)}</textarea></label>
    <label class="f">ลิงก์ข่าว (ไม่ใส่ก็ได้)<input id="tslink" type="url" value="${esc(TS.link)}" placeholder="https://…"></label>
    <div class="f"><b style="font-size:14px">ความยาว</b><div class="chips">${[90, 120].map((v) => `<button type="button" class="chip" data-tslen="${v}" aria-pressed="${TS.len === v}">${v} วิ</button>`).join('')}</div></div>
    <label class="f">สินค้าที่จะแทรก<select id="tsprod"><option value="">— ไม่แทรกสินค้า —</option>${TS.products.map((x) => `<option value="${esc(x.slug)}"${x.slug === TS.prod ? ' selected' : ''}>${esc(x.title || x.slug)}</option>`).join('')}</select></label>
    ${P ? `<div class="row" style="gap:8px;align-items:center">${P.imgs?.[0] ? `<img src="${esc(P.imgs[0].url)}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px">` : ''}<span class="muted" style="font-size:12px">${esc((P.pitch || '').slice(0, 140))}${P.imgs?.length ? '' : ' · ⚠️ สินค้านี้ยังไม่มีภาพในคลัง (ภาพช็อตจะไม่ตรงของจริง)'}</span></div>` : ''}
    <label class="f">อยากเล่าอะไรเกี่ยวกับสินค้า<textarea id="tsnote" rows="3" placeholder="เช่น และนี่คือเสื้อหนาวที่ท่านใส่ กันลมดี ใส่ไปดอยไม่ต้องก่อไฟ">${esc(TS.note)}</textarea></label>
    <label class="f">ผู้เล่า (ตัวละครพี่หลวง)<select id="tsnarr">${charOpts(TS.narrator)}</select></label>
    <button type="button" class="btn" id="tswrite"${TS.busy ? ' disabled' : ''}>${TS.busy ? 'กำลังเขียนบท…' : D ? '✍️ เขียนบทใหม่' : '✍️ ให้ AI เขียนบท'}</button>
  </section>
  ${D ? `<section class="card" style="gap:10px" id="tsdraft"><h2 style="margin:0">${esc(D.title)}</h2><span class="muted">${esc(D.logline)}</span>
    ${(() => { const est = Math.round(D.shots.reduce((a, s) => a + [...String(s.vo || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, '')].length / 11, 0)); return est > TS.len * 1.1 ? `<div class="card" style="background:#fff3e0;padding:10px;gap:2px"><b style="font-size:13px">⏱️ บทพากย์ยาวเกิน: พูดจริงราว ${est} วิ (ตั้งไว้ ${TS.len} วิ)</b><span style="font-size:12px">ตัดคำในช่องบทพากย์ให้สั้นลง หรือกดเขียนบทใหม่</span></div>` : `<span class="muted" style="font-size:12px">⏱️ พูดจริงราว ${est} วิ</span>`; })()}
    <span style="font-size:13px">รวม <b>${sum.toFixed(0)} วิ</b> · เล่าเรื่อง ${(sum - prodSec).toFixed(0)} วิ · สินค้า ${prodSec.toFixed(0)} วิ (${sum ? Math.round(prodSec / sum * 100) : 0}%)</span>
    ${D.notes?.length ? `<div class="card" style="background:#fff8e1;padding:10px;gap:4px"><b style="font-size:13px">⚠️ AI ปรับบางจุดเพื่อกันโดนฟ้อง/โดนปิดตะกร้า</b>${D.notes.map((n) => `<span style="font-size:13px">• ${esc(n)}</span>`).join('')}</div>` : ''}
    <h3 style="margin:6px 0 0">ตัวละครในเรื่อง</h3>
    <div class="card" style="padding:10px;gap:4px"><b>พี่หลวง (ผู้เล่า)</b><span class="muted" style="font-size:12px">${TS.narrator ? `ใช้ ${esc(TS.narrator)} จากคลัง` : '⚠️ ยังไม่ได้เลือกตัวละครพี่หลวง'}</span></div>
    ${D.cast.map((c, i) => `<div class="card" style="padding:10px;gap:6px"><b>${esc(c.name)} <span class="muted" style="font-weight:400;font-size:12px">${c.group ? `กลุ่ม ${c.count} คน · ` : ''}อายุ ${esc(c.age || '-')}</span></b>
      <label class="f" style="font-size:12px">หน้าตา (อังกฤษ)<textarea data-tslook="${i}" rows="2">${esc(c.look)}</textarea></label>
      <div class="row" style="gap:6px;flex-wrap:wrap"><select data-tsuse="${i}" style="flex:1;min-width:160px">${charOpts(c.use)}</select>
      ${c.use ? '<span style="color:#1a7f37;font-size:13px">✓ ใช้จากคลัง</span>' : `<button type="button" class="btn ghost sm" data-tsmk="${i}">🎨 สร้างตัวละครนี้</button>`}</div></div>`).join('')}
    <h3 style="margin:6px 0 0">ฉาก</h3>
    <div class="card" style="padding:10px;gap:6px"><b>${esc(D.loc.name)}</b><label class="f" style="font-size:12px">หน้าตาฉาก (อังกฤษ)<textarea id="tsloclook" rows="2">${esc(D.loc.look)}</textarea></label>
      <div class="row" style="gap:6px;flex-wrap:wrap"><select id="tslocuse" style="flex:1;min-width:160px"><option value="">— ให้ AI วาดฉากตามคำบรรยาย —</option>${S.locs.filter((l) => l.imgs).map((l) => `<option value="${esc(l.slug)}"${l.slug === D.loc.use ? ' selected' : ''}>${esc(l.name)} (${esc(l.slug)})</option>`).join('')}</select>
      ${D.loc.use ? '' : '<button type="button" class="btn ghost sm" id="tslocmk">🎨 สร้างฉากนี้</button>'}</div></div>
    <button type="button" class="btn ghost sm" id="tsrefresh">🔄 โหลดคลังใหม่ (หลังสร้างตัวละคร/ฉากเสร็จ)</button>
    <h3 style="margin:6px 0 0">บท ${D.shots.length} ช็อต</h3>
    ${D.shots.map((s, i) => `${D.prep && s.beat && s.beat !== D.shots[i - 1]?.beat ? `<div class="row" style="gap:8px;margin-top:6px;align-items:flex-start"><div style="flex:1;min-width:0"><b style="font-size:13px">เหตุการณ์ ${s.beat}</b><div class="muted" style="font-size:12px">${esc(D.prep.beats?.[s.beat - 1]?.what || '')}</div></div><button type="button" class="btn ghost sm" data-tsrebeat="${s.beat}"${TS.busy ? ' disabled' : ''}>✍️ เขียนช่วงนี้ใหม่</button></div>` : ''}<div class="card" style="padding:10px;gap:6px;${s.part === 'product' ? 'border-color:#f5a623' : ''}"><div class="row" style="justify-content:space-between;gap:6px"><b style="font-size:13px">${i + 1}. ${s.part === 'product' ? '🛒 ' : ''}${esc(s.note || '')}</b>
      <label style="font-size:12px;white-space:nowrap"><input type="number" data-tssec="${i}" value="${s.sec}" min="2" max="12" step="0.5" style="width:58px"> วิ</label></div>
      <textarea data-tsvo="${i}" rows="2" aria-label="บทพากย์ช็อต ${i + 1}">${esc(s.vo)}</textarea>
      <div class="row" style="gap:6px;flex-wrap:wrap;font-size:12px"><input data-tslabel="${i}" value="${esc(s.label)}" placeholder="ป้ายบนจอ (ไม่ใส่ก็ได้)" maxlength="16" style="flex:1;min-width:120px">
      <select data-tssfx="${i}">${Object.entries(TS_SFX_L).map(([k, l]) => `<option value="${k}"${s.sfx === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <details><summary class="muted" style="font-size:12px">พรอมต์ภาพ/การเคลื่อนไหว</summary><textarea data-tsimg="${i}" rows="3" style="font-size:12px">${esc(s.img)}</textarea><textarea data-tsmo="${i}" rows="2" style="font-size:12px">${esc(s.mo)}</textarea></details></div>`).join('')}
    ${D.caption ? `<div class="card" style="padding:10px;gap:4px"><b style="font-size:13px">แคปชั่น</b><span style="font-size:13px;white-space:pre-wrap">${esc(D.caption)}\n${esc((D.tags || []).join(' '))}</span><button type="button" class="btn ghost sm" id="tscopy">📋 คัดลอกแคปชั่น</button></div>` : ''}
    <button type="button" class="btn dark" id="tsgo">🎬 สร้างเป็นคลิป (ไปหน้าทำภาพ/เสียง/ต่อคลิป)</button>
    <span class="muted" style="font-size:12px">กดแล้วจะได้เรื่องใหม่ในโฟลเดอร์ "เล่ากระแส" เปิดลูกเล่นสายฮาและเสียงพี่หลวงไว้ให้แล้ว · ต่อไปกด "ทำทุกช็อต" ภาพ → เลือกภาพ → เสียง → เคลื่อนไหว → ต่อคลิป (เปิด pod รอบเดียว: ภาพก่อน แล้วค่อยวิดีโอ)</span>
  </section>` : ''}`;
  const val = (sel) => w.querySelector(sel)?.value ?? '';
  const grab = () => { TS.story = val('#tsstory'); TS.link = val('#tslink').trim(); TS.prod = val('#tsprod'); TS.note = val('#tsnote'); TS.narrator = val('#tsnarr'); tsKeep(); };
  ['#tsstory', '#tslink', '#tsnote'].forEach((s) => w.querySelector(s)?.addEventListener('input', grab));
  w.querySelector('#tsprod').onchange = () => { grab(); drawTstory(); };
  w.querySelector('#tsnarr').onchange = () => { grab(); drawTstory(); };
  w.querySelectorAll('[data-tslen]').forEach((b) => b.onclick = () => { grab(); TS.len = Number(b.dataset.tslen); tsKeep(); drawTstory(); });
  w.querySelector('#tswrite').onclick = async () => {
    grab(); if (TS.story.trim().length < 20) return toast('เล่าเรื่องให้ยาวขึ้นอีกหน่อย');
    if (TS.draft && !confirm('เขียนบทใหม่ทับบทเดิม?')) return;
    TS.busy = true; drawTstory();
    try { const x = await api('api/tstory/write', { method: 'POST', body: { story: TS.story, link: TS.link, len: TS.len, narrator: TS.narrator, product: P ? { slug: P.slug, title: P.title, pitch: P.pitch, note: TS.note } : (TS.note ? { note: TS.note } : null) } }); TS.draft = x.draft; tsKeep(); toast('เขียนบทเสร็จแล้ว'); }
    catch (e) { toast(e.message); }
    TS.busy = false; drawTstory(); setTimeout(() => $('#tsdraft')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  if (!D) return;
  const ed = (attr, fn) => w.querySelectorAll(`[${attr}]`).forEach((el) => el.addEventListener('change', () => { fn(Number(el.getAttribute(attr)), el.value); tsKeep(); }));
  ed('data-tslook', (i, v) => { D.cast[i].look = v; });
  ed('data-tsuse', (i, v) => { D.cast[i].use = v; drawTstory(); });
  ed('data-tssec', (i, v) => { D.shots[i].sec = Math.max(2, Math.min(12, Number(v) || 5)); drawTstory(); });
  ed('data-tsvo', (i, v) => { D.shots[i].vo = v; });
  ed('data-tslabel', (i, v) => { D.shots[i].label = v.slice(0, 16); });
  ed('data-tssfx', (i, v) => { D.shots[i].sfx = v; });
  ed('data-tsimg', (i, v) => { D.shots[i].img = v; });
  ed('data-tsmo', (i, v) => { D.shots[i].mo = v; });
  w.querySelector('#tsloclook').onchange = (e) => { D.loc.look = e.target.value; tsKeep(); };
  w.querySelectorAll('[data-tsrebeat]').forEach((b) => b.onclick = async () => {
    const n = Number(b.dataset.tsrebeat); const note = prompt(`เขียนเหตุการณ์ ${n} ใหม่ · อยากให้ปรับอะไร (ไม่ใส่ก็ได้)`, ''); if (note === null) return;
    TS.busy = true; drawTstory();
    try {
      const P = TS.products.find((x) => x.slug === TS.prod);
      const x = await api('api/tstory/rebeat', { method: 'POST', body: { prep: D.prep, beat: n, note, draft: { story: D.story, news: D.news, shots: D.shots.map((q) => ({ beat: q.beat, vo: q.vo })) }, product: P ? { slug: P.slug, title: P.title, pitch: P.pitch, note: TS.note } : null } });
      const a = D.shots.findIndex((q) => q.beat === n); const cnt = D.shots.filter((q) => q.beat === n).length;
      if (a >= 0) D.shots.splice(a, cnt, ...x.shots); tsKeep(); toast(`เขียนเหตุการณ์ ${n} ใหม่แล้ว`);
    } catch (e) { toast(e.message); }
    TS.busy = false; drawTstory();
  });
  w.querySelector('#tslocuse').onchange = (e) => { D.loc.use = e.target.value; tsKeep(); drawTstory(); };
  w.querySelector('#tsrefresh').onclick = async () => { try { TS.setup = await api('api/tstory/setup'); drawTstory(); toast('โหลดคลังแล้ว'); } catch (e) { toast(e.message); } };
  const narrPose = () => { const c = S.chars.find((x) => x.slug === TS.narrator); return c?.main ? [{ t: 'pose', slug: c.slug, id: c.main }] : []; };
  const send = async (b, body, okMsg) => { b.disabled = true; const fd = new FormData(); fd.append('data', JSON.stringify(body)); try { const x = await api('api/comfy/imagine', { method: 'POST', body: fd }); toast(x.jobs?.some((j) => j.status === 'waiting') ? `🕒 เข้าคิวแล้ว · ${okMsg} (ทำตอนเปิด pod)` : okMsg); } catch (e) { b.disabled = false; toast(e.message); } };
  w.querySelectorAll('[data-tsmk]').forEach((b) => b.onclick = () => {
    const c = D.cast[Number(b.dataset.tsmk)]; const slug = (c.slug || c.key.toLowerCase()).replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'ts-char';
    const ref = narrPose(); const text = `${ref.length ? 'Same 3D chibi cartoon art style as the character in image1 (do NOT copy his face or outfit). ' : ''}${c.group ? `One representative member of a group: ${c.look}` : c.look}. Full body, standing, front view, neutral friendly expression, plain light grey studio background, 3D chibi cartoon render, big head small body, Pixar-like, no text.`;
    send(b, { prompts: [{ text, label: `🎭 ตัวละคร ${c.name}`, hint: 'tstory' }], ratio: '3:4', count: 2, refs: ref, keep: { t: 'char', slug, name: c.name, view: 'front', frame: 'full' } }, `สร้างตัวละคร ${c.name} → เก็บเข้าคลังเป็น ${slug}`);
  });
  w.querySelector('#tslocmk')?.addEventListener('click', (e) => {
    const slug = (D.loc.slug || 'ts-loc').replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'ts-loc';
    send(e.currentTarget, { prompts: [{ text: `${D.loc.look}. Wide establishing shot, no people, 3D chibi cartoon world, Pixar-like, soft daylight, vivid colors, no text, vertical 9:16.`, label: `🎭 ฉาก ${D.loc.name}`, hint: 'tstory' }], ratio: '9:16', count: 2, refs: [], keep: { t: 'loc', slug, name: D.loc.name, group: '📖 ฉากเฉพาะเรื่อง' } }, `สร้างฉาก ${D.loc.name} → เก็บเข้าคลังฉากเป็น ${slug}`);
  });
  w.querySelector('#tscopy')?.addEventListener('click', () => { navigator.clipboard?.writeText(`${D.caption}\n${(D.tags || []).join(' ')}`).then(() => toast('คัดลอกแล้ว'), () => toast('คัดลอกไม่ได้')); });
  w.querySelector('#tsgo').onclick = async (e) => {
    const miss = D.cast.filter((c) => !c.use).map((c) => c.name);
    if (!TS.narrator && !confirm('ยังไม่ได้เลือกตัวละครพี่หลวง · ภาพจะไม่ใช่พี่หลวงตัวเดิม ทำต่อไหม?')) return;
    if (miss.length && !confirm(`ยังไม่มีตัวละครในคลัง: ${miss.join(', ')}\nAI จะวาดตามคำบรรยายแทน (หน้าตาแต่ละช็อตอาจไม่เหมือนกัน) ทำต่อไหม?`)) return;
    const b = e.currentTarget; if (TS.creating) return; TS.creating = true; b.disabled = true;
    try {
      const x = await api('api/tstory/create', { method: 'POST', body: { draft: { ...D, narrator: TS.narrator, product: P ? { slug: P.slug, title: P.title, pitch: P.pitch, note: TS.note } : D.product } } });
      toast(`สร้างเรื่องแล้ว · ภาพอ้างอิง ${x.refs} ภาพ`);
      const it = await api(`api/plib/items/${x.id}`); plibOpen(it);
    } catch (er) { b.disabled = false; toast(er.message); }
    TS.creating = false;
  };
}
const TR = { src: null, mode: 'dance', chars: [], start: 0, end: 0, prompt: '', title: '', every: 4, cuts: '', busy: false, setup: null, items: [], poll: 0 };
const TR_ST = { waiting: 'รอเปิด pod', queued: 'รอคิว', running: 'กำลังทำ', making: 'กำลังประกอบคลิป', done: 'เสร็จแล้ว', error: 'ไม่สำเร็จ' };
async function trendView() {
  await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('trend')}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('trend')}${LOAD()}</main>${nav('profile')}`;
  const [s, l] = await Promise.all([api('api/trend/setup'), api('api/trend')]); TR.setup = s; TR.items = l.items;
  drawTrend(); trendPoll();
}
// ⬆️ ขยาย 1080p (SeedVR2 บน pod) · base = 'trend' | 'promo' · เสร็จแล้วมีปุ่มดาวน์โหลดไฟล์ _hd
const HD_LBL = { final: 'คลิป', silent: 'ไม่มีเพลง', audio: 'มีเสียงต้นฉบับ' };
const hdHtml = (base, it) => { const h = it.hd || {}; const act = ['waiting', 'queued', 'running', 'held'].includes(h.status);
  return `<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${h.status === 'done' ? (h.files || []).map((n) => `<a class="btn sm" href="api/${base}/${it.id}/file/${n}_hd.mp4?dl=1">⬇️ 1080p ${HD_LBL[n] || n}</a>`).join('')
    : `<button type="button" class="btn ghost sm" data-hd="${base}|${it.id}" ${act ? 'disabled' : ''}>${act ? (h.status === 'held' ? '⏸️ อยู่ในคิว HD (รอเริ่มรอบ HD)' : h.status === 'waiting' ? '⬆️ รอเปิด pod…' : '⬆️ กำลังขยาย 1080p…') : '⬆️ ขยาย 1080p (SeedVR2)'}</button>${h.status === 'error' ? `<span class="cal-warn" style="font-size:12px">ขยายไม่สำเร็จ: ${esc(h.err || '')}</span>` : '<span class="muted" style="font-size:12px">คลิป 30 วิ ≈ 20 นาทีบน pod</span>'}`}</div>`; };
const hdBind = (list, redraw, poll) => app.querySelectorAll('[data-hd]').forEach((b) => b.onclick = async () => { const [base, id] = b.dataset.hd.split('|'); b.disabled = true;
  try { const r = await api(`api/${base}/${id}/hd`, { method: 'POST', body: {} }); const it = list().find((x) => x.id === id); if (it) it.hd = r.hd; toast(r.hd.status === 'held' ? 'เข้าคิว HD แล้ว · กด ▶️ เริ่มรอบ HD ที่หน้า ComfyUI เมื่อพร้อม' : r.hd.status === 'waiting' ? 'เข้าคิวแล้ว · จะขยายเองเมื่อเปิด pod' : 'กำลังขยาย 1080p · เสร็จแล้วแจ้ง LINE'); } catch (e) { toast(e.message); }
  redraw(); poll(); });
const hdAct = (it) => ['waiting', 'queued', 'running'].includes(it.hd?.status);
function trendPoll() {
  clearTimeout(TR.poll);
  if (!TR.items.some((x) => !['done', 'error'].includes(x.status) || hdAct(x))) return;
  TR.poll = setTimeout(async () => { if (!location.hash.includes('tab=trend')) return; try { TR.items = (await api('api/trend')).items; drawTrend(true); } catch {} trendPoll(); }, 8000);
}
function drawTrend(keep = false) {
  if (!location.hash.includes('tab=trend')) return;
  const S = TR.setup; const r = S.roles[TR.mode]; const src = TR.src; const duo = TR.chars.length === 2;
  const cap = r?.cap || 10; const len = src ? Math.max(0, (TR.end || src.dur) - TR.start) : 0;
  const sec = (v) => `${Math.round(v * 10) / 10} วิ`;
  const form = `<section class="card" style="gap:10px"><b>1) คลิปต้นฉบับ</b>
      ${src ? `<div class="row" style="gap:10px;align-items:flex-start"><img src="${src.thumb}" alt="" style="width:84px;border-radius:10px"><div style="display:flex;flex-direction:column;gap:4px;font-size:14px"><span>ยาว ${sec(src.dur)}${src.audio ? ' · มีเสียง' : ' · ไม่มีเสียง'}</span><button type="button" class="linkbtn" id="trclr">เปลี่ยนคลิป</button></div></div>
        <video src="api/trend/src/${src.id}.mp4#t=0.1" poster="api/trend/src/${src.id}.jpg" preload="metadata" controls playsinline style="width:100%;max-height:320px;border-radius:12px;background:#000" id="trvid"></video>
        <div class="grid2"><label class="f">เริ่มวินาทีที่<input type="number" inputmode="decimal" step="0.1" min="0" id="trs" value="${TR.start}"></label><label class="f">ถึงวินาทีที่<input type="number" inputmode="decimal" step="0.1" min="0" id="tre" value="${TR.end || src.dur}"></label></div>
        <button type="button" class="linkbtn" id="trnow" style="align-self:flex-start">ใช้เวลาที่หยุดคลิปไว้เป็นจุดเริ่ม</button>`
      : `<label class="f">วางลิงก์ TikTok / IG / FB / YouTube<input type="url" id="trurl" placeholder="https://www.tiktok.com/@.../video/..."></label>
        <button type="button" class="btn dark sm" id="trlink" ${TR.busy ? 'disabled' : ''}>${TR.busy === 'link' ? 'กำลังดึงคลิป…' : 'ดึงคลิปจากลิงก์'}</button>${S.sc ? '' : '<span class="muted" style="font-size:12px">ยังไม่ได้ตั้งคีย์ ScrapeCreators · ใช้อัปไฟล์แทน</span>'}
        <label class="btn sm" style="text-align:center">${TR.busy === 'up' ? 'กำลังอัป…' : '📁 อัปไฟล์คลิป'}<input type="file" id="trfile" accept="video/*" hidden></label>`}</section>
    <section class="card" style="gap:10px"><b>2) แบบคลิป</b>
      <div class="chips">${Object.entries(S.modes).map(([k, l]) => `<button type="button" class="chip" data-trm="${k}" aria-pressed="${TR.mode === k}">${l}${S.roles[k] ? '' : ' ⚠️'}</button>`).join('')}</div>
      <span class="muted" style="font-size:12px">${{ dance: 'ตัวละครเต้นตามท่าในคลิป (Wan Animate 2) · 2 ตัว = เต้นคู่ซ้าย-ขวา', replace: 'เอาตัวละครไปแทนคนในคลิป ฉากหลังเดิม (Wan 2.2 Animate Mix) · ทีละ 1 ตัว', lipsync: 'ตัวละครร้อง/พูดตามเสียงในคลิป (InfiniteTalk) · 2 ตัว = สลับกันร้อง', music: 'ตัวละครเต้นตามจังหวะเพลงในคลิป ท่าใหม่ (Wan Dancer) · 2 ตัว = ซ้าย-ขวา' }[TR.mode]}</span>
      ${r ? `<span style="font-size:13px">workflow: <b>${esc(r.name)}</b> · ยาวสุด ${sec(cap)}${TR.mode === 'lipsync' && duo ? ' ต่อช่วง (รวมได้ถึง 60 วิ)' : ''}</span>` : `<span class="cal-warn">ยังไม่ได้ตั้ง workflow "${S.modes[TR.mode]}" · ไปตั้งที่แท็บ ComfyUI</span>`}
      ${src && len > (TR.mode === 'lipsync' && duo ? 60 : cap) + 0.05 ? `<span class="cal-warn">ช่วงที่เลือกยาว ${sec(len)} เกินที่ทำได้ · ระบบจะตัดเหลือ ${sec(TR.mode === 'lipsync' && duo ? 60 : cap)}</span>` : ''}</section>
    <section class="card" style="gap:10px"><b>3) ตัวละคร (เลือก 1–2 ตัว)</b>
      ${S.chars.length ? `<div class="tr-chars">${S.chars.map((c) => `<button type="button" class="tr-ch" data-trc="${c.slug}" aria-pressed="${TR.chars.includes(c.slug)}"><img src="${c.img}" alt="" loading="lazy"><span>${esc(c.name)}</span>${c.full ? '' : '<small>ไม่มีภาพเต็มตัว</small>'}</button>`).join('')}</div>` : '<span class="muted">ยังไม่มีตัวละครในคลัง · <a href="#prompts?tab=img">สร้างภาพตัวละคร</a></span>'}
      ${TR.chars.map((slug) => { const c = S.chars.find((x) => x.slug === slug); if (!c) return ''; const cur = TR.pose?.[slug] || '';
        return `<div class="f tr-wear"><span>👗 ชุดของ ${esc(c.name)} ในคลิปนี้</span>
          <div class="tr-chars" style="--n:6">${[{ id: '', label: 'อัตโนมัติ', img: c.img }, ...(c.outfits || [])].map((o) => `<button type="button" class="tr-ch" data-trpose="${slug}|${o.id}" aria-pressed="${cur === o.id}"><img src="${o.img}" alt="" loading="lazy"><span>${esc(o.label || 'ชุดเต็มตัว')}</span></button>`).join('')}</div>
          <div class="row" style="gap:6px;align-items:flex-end"><label class="f" style="flex:1;min-width:0"><span style="font-size:12px">➕ ชุดใหม่ (พิมพ์ไทย) → AI แปล → สร้างภาพเต็มตัวชุดนี้เก็บเข้าคลังตัวละคร (ใช้ pod ~30 วิ)</span><input type="text" maxlength="200" data-trwear="${slug}" value="${esc(TR.wearDraft?.[slug] || '')}" placeholder="เช่น ชุดกีฬาสีแดง รองเท้าผ้าใบ"></label>
            <button type="button" class="btn ghost sm" data-trwgo="${slug}">👗 สร้างภาพชุดนี้</button><button type="button" class="btn ghost sm" data-trwre="1" title="โหลดรายการชุดใหม่">🔄</button></div>
          <span class="muted" style="font-size:12px">ภาพชุดใหม่เสร็จแล้วกด 🔄 แล้วเลือกชุดนั้น · ภาพเต็มตัวพื้นเรียบเหมาะกับเต้นตาม/แทนคนที่สุด</span></div>`; }).join('')}
      ${TR.mode === 'lipsync' && duo ? `<div class="grid2"><label class="f">สลับคนร้องทุก (วิ)<input type="number" inputmode="decimal" step="0.5" min="1.5" id="trevery" value="${TR.every}"></label><label class="f">หรือระบุจุดสลับ (วิ)<input type="text" id="trcuts" value="${esc(TR.cuts)}" placeholder="เช่น 3.2, 6.8, 10"></label></div>
        <span class="muted" style="font-size:12px">ตัวแรกที่เลือกร้องก่อน แล้วสลับกันไปเรื่อยๆ</span>` : ''}</section>
    <section class="card" style="gap:10px"><b>4) รายละเอียด (ไม่บังคับ)</b>
      <label class="f">ชื่อคลิป<input type="text" id="trtitle" maxlength="80" value="${esc(TR.title)}" placeholder="เช่น Boy เต้นตามเพลงฮิต"></label>
      ${TR.mode === 'replace' ? `<label class="f" for="trwho">👤 คนที่จะแทน (แนะนำเมื่อคลิปมีหลายคน/ตัดกล้อง)<input id="trwho" type="text" maxlength="120" value="${esc(TR.who || '')}" placeholder="เช่น ผู้ชายผมทองใส่ชุดสีส้ม"><span class="muted" style="font-size:12px">พิมพ์ลักษณะที่เห็นในคลิป (เพศ ผม สีเสื้อผ้า) · ระบบตามคนนี้คนเดียวทุกช่วง คนอื่นอยู่เหมือนเดิม · เว้นว่าง = ใช้ตัวเลือกด้านล่าง</span></label>
      <div class="f"><span>ไม่พิมพ์ → แทนคนไหน</span><div class="chips">${[['', 'คนที่โผล่ก่อน'], ['L1', 'คนที่ 1 จากซ้าย'], ['L2', 'คนที่ 2'], ['L3', 'คนที่ 3']].map(([k, l]) => `<button type="button" class="chip" data-trtg="${k}" aria-pressed="${(TR.target || '') === k}">${l}</button>`).join('')}</div><span class="muted" style="font-size:12px">คลิปแนวนอน → ได้ผลแนวนอนเหมือนต้นฉบับ · คลิปที่ตัดกล้องบ่อย/โคลสอัปคนอื่น อาจมีแวบภาพตัวละครช่วงที่คนเป้าหมายไม่อยู่ในเฟรม</span></div>` : ''}
      ${TR.mode === 'replace' ? `<label class="row" style="gap:8px;align-items:flex-start;font-size:14px"><input type="checkbox" id="trmatch" ${TR.match ? 'checked' : ''} style="margin-top:3px"><span>🎯 จัดท่าภาพแบบให้ตรงคลิปต้นฉบับ <span class="muted" style="font-size:12px">(ทดลอง · ใช้เมื่อคนในคลิปนั่ง/อยู่ในรถ/ถูกบังครึ่งตัว แล้วตัวละครไม่เข้าไปแทนที่เดิม · เพิ่ม ~1–2 นาทีบน pod)</span></span></label>` : ''}
      ${TR.mode === 'dance' ? `<div class="f"><span>ภาพตัวละครที่ใช้ (ให้ตรงกับคนในคลิปต้นฉบับ)</span><div class="chips">${[['', 'อัตโนมัติ (เต็มตัว)'], ['full', 'เต็มตัว'], ['half', 'ครึ่งตัว'], ['close', 'ใกล้/หน้า']].map(([k, l]) => `<button type="button" class="chip" data-trfr="${k}" aria-pressed="${(TR.frame || '') === k}">${l}</button>`).join('')}</div><span class="muted" style="font-size:12px">คลิปถ่ายใกล้ เห็นแค่ครึ่งตัว → เลือก "ครึ่งตัว" · ใช้ภาพเต็มตัวกับคลิปใกล้ ตัวละครจะเล็ก ลอย ไม่เข้าแทนที่จริง</span></div>` : ''}
      ${TR.mode === 'lipsync' ? '' : `<label class="f">ฉาก/บรรยากาศ (อังกฤษ)<input type="text" id="trprompt" maxlength="600" value="${esc(TR.prompt)}" placeholder="เช่น dancing on a rooftop at sunset, city lights"></label>`}
      <button type="button" class="btn" id="trgo" ${src && TR.chars.length && r && !TR.busy ? '' : 'disabled'}>${TR.busy === 'go' ? 'กำลังส่ง…' : `🚀 ส่งทำบน pod${TR.chars.length ? ` (${TR.chars.length} ตัว)` : ''}`}</button>
      <span class="muted" style="font-size:12px">ได้ 2 ไฟล์: แบบไม่มีเพลง (ไว้โพสต์ แล้วกดใส่เสียงเทรนด์ในแอป TikTok/IG กันโดนเคลม) + แบบมีเสียงต้นฉบับ (ไว้ดูจังหวะ)</span></section>`;
  const list = TR.items.length ? TR.items.map((it) => `<article class="card" style="gap:8px"><div class="row" style="gap:10px;align-items:flex-start"><img src="${it.thumb}" alt="" style="width:64px;border-radius:8px">
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><b style="font-size:14px">${esc(it.title)}</b><span class="muted" style="font-size:12px">${esc(it.modeLabel)} · ${Math.round(it.dur * 10) / 10} วิ · ${it.chars.map((c) => esc(c.name)).join(' & ')}</span>
      <span class="badge ${it.status === 'done' ? 'b-ok' : it.status === 'error' ? 'b-warn' : 'b-lime'}" style="align-self:flex-start">${TR_ST[it.status] || it.status}${!['done', 'error'].includes(it.status) ? ` ${it.parts.filter((p) => p.status === 'done').length}/${it.chunks || it.parts.length}${it.chunks ? ' ช่วง' : ''}` : ''}</span></div>
      <button type="button" class="linkbtn" data-trdel="${it.id}" aria-label="ลบ ${esc(it.title)}">ลบ</button></div>
      ${it.err ? `<span class="cal-warn">${esc(it.err)}</span>` : ''}
      ${it.chunks && it.status !== 'done' ? `<button type="button" class="btn ghost sm" data-trres="${it.id}" style="align-self:flex-start">▶️ ทำต่อจากช่วงที่ค้าง (เสร็จแล้ว ${it.parts.filter((p) => p.status === 'done').length}/${it.chunks})</button>` : ''}
      ${it.status === 'done' ? `<video src="api/trend/${it.id}/file/${it.out?.audio ? 'audio' : 'silent'}.mp4" controls playsinline style="width:100%;max-height:420px;border-radius:12px;background:#000"></video>
        ${it.srcId || it.match?.ready ? `<details><summary class="muted" style="font-size:13px">🔍 เทียบกับต้นฉบับ</summary><div class="row" style="gap:6px;align-items:flex-start;margin-top:6px">${it.srcId ? `<video src="api/trend/src/${it.srcId}.mp4" controls playsinline preload="none" poster="api/trend/src/${it.srcId}.jpg" style="width:48%;max-height:320px;border-radius:10px;background:#000"></video>` : ''}${it.match?.ready ? `<figure style="margin:0;width:48%"><img src="api/trend/${it.id}/file/match.img" alt="ภาพแบบท่าตรงต้นฉบับ" style="width:100%;border-radius:10px"><figcaption class="muted" style="font-size:12px">🎯 ภาพแบบที่ใช้</figcaption></figure>` : ''}</div></details>` : ''}
        <div class="row" style="gap:6px;flex-wrap:wrap"><a class="btn sm" href="api/trend/${it.id}/file/silent.mp4?dl=1">⬇️ ไม่มีเพลง (โพสต์)</a>${it.out?.audio ? `<a class="btn dark sm" href="api/trend/${it.id}/file/audio.mp4?dl=1">⬇️ มีเสียงต้นฉบับ</a>` : ''}<button type="button" class="btn dark sm" data-trcp="${it.id}">📋 แคปชั่น</button></div>
        ${hdHtml('trend', it)}
        ${it.planned ? `<span class="muted" style="font-size:12px">✅ อยู่ในแผนโพสต์: ${esc(it.planned.series)} · ${esc(it.planned.ep)}</span>` : `<details class="card" style="padding:10px;background:var(--s2)"><summary><b>📅 ใส่แผนโพสต์</b></summary>
          <div class="chips" data-trpl="${it.id}">${[['tiktok', 'TikTok'], ['ig', 'IG Reels'], ['fb', 'FB Reels'], ['yts', 'YT Shorts'], ['fbgroup', 'FB กลุ่ม']].map(([k, l]) => `<button type="button" class="chip" data-p="${k}" aria-pressed="${['tiktok', 'ig'].includes(k)}">${l}</button>`).join('')}</div>
          <div class="grid2"><label class="f">วัน<input type="date" data-trd="${it.id}" value="${ppToday()}"></label><label class="f">เวลา<input type="time" data-trt="${it.id}" value="18:00"></label></div>
          <label class="f">ซีรีส์<input type="text" data-trse="${it.id}" value="${esc(it.chars.length ? 'Gen X or Z · เทรนด์' : 'คลิปเทรนด์')}"></label>
          <button type="button" class="btn sm" data-trplan="${it.id}">เพิ่มเข้าแผน</button></details>`}` : ''}</article>`).join('') : '<p class="muted">ยังไม่มีคลิปเทรนด์</p>';
  const y = keep ? window.scrollY : 0;
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('trend')}<h2>🕺 คลิปเทรนด์</h2>${form}<h2>งานของฉัน</h2>${list}</main>${nav('profile')}`;
  if (keep) window.scrollTo(0, y);
  const re = () => drawTrend(true);
  const sv = () => { const g = (id) => $(`#${id}`); if (g('trwho')) TR.who = g('trwho').value; if (g('trmatch')) TR.match = g('trmatch').checked; if (g('trs')) TR.start = Math.max(0, Number(g('trs').value) || 0); if (g('tre')) TR.end = Number(g('tre').value) || 0; if (g('trtitle')) TR.title = g('trtitle').value; if (g('trprompt')) TR.prompt = g('trprompt').value; if (g('trevery')) TR.every = Number(g('trevery').value) || 4; if (g('trcuts')) TR.cuts = g('trcuts').value; };
  app.querySelectorAll('input').forEach((i) => { if (!i.type || ['text', 'number', 'url'].includes(i.type)) i.addEventListener('change', sv); });
  const got = (s) => { TR.src = s; TR.start = 0; TR.end = Math.min(s.dur, (TR.setup.roles[TR.mode]?.cap || 10)); TR.busy = false; re(); };
  const fi = $('#trfile'); if (fi) fi.onchange = async () => { const f = fi.files[0]; if (!f) return; TR.busy = 'up'; re(); const fd = new FormData(); fd.append('file', f); try { got(await api('api/trend/source', { method: 'POST', body: fd })); } catch (e) { TR.busy = false; toast(e.message); re(); } };
  const lk = $('#trlink'); if (lk) lk.onclick = async () => { const u = $('#trurl').value.trim(); if (!u) return toast('วางลิงก์ก่อน'); TR.busy = 'link'; re(); try { got(await api('api/trend/source', { method: 'POST', body: { url: u } })); } catch (e) { TR.busy = false; toast(e.message); re(); } };
  const cl = $('#trclr'); if (cl) cl.onclick = () => { TR.src = null; re(); };
  const nw = $('#trnow'); if (nw) nw.onclick = () => { const v = $('#trvid'); if (!v) return; const len = Math.max(0.5, (TR.end || TR.src.dur) - TR.start); TR.start = Math.round(v.currentTime * 10) / 10; TR.end = Math.min(TR.src.dur, Math.round((TR.start + len) * 10) / 10); re(); };
  app.querySelectorAll('[data-trfr]').forEach((b) => b.onclick = () => { sv(); TR.frame = b.dataset.trfr; re(); });
  app.querySelectorAll('[data-trtg]').forEach((b) => b.onclick = () => { sv(); TR.target = b.dataset.trtg; re(); });
  app.querySelectorAll('[data-trm]').forEach((b) => b.onclick = () => { sv(); TR.mode = b.dataset.trm; if (TR.mode === 'replace' && TR.chars.length > 1) TR.chars = TR.chars.slice(0, 1); re(); });
  // 👗 ชุดในคลิปเทรนด์: เลือกภาพเต็มตัวในคลัง หรือสร้างชุดใหม่ (Qwen: หน้า/ผม/ตัวเดิม เปลี่ยนเฉพาะชุด → เก็บเป็นท่าในคลังตัวละคร)
  app.querySelectorAll('[data-trpose]').forEach((b) => b.onclick = () => { sv(); const [slug, id] = b.dataset.trpose.split('|'); TR.pose = { ...(TR.pose || {}), [slug]: id }; re(); });
  app.querySelectorAll('[data-trwear]').forEach((t) => t.oninput = () => { TR.wearDraft = { ...(TR.wearDraft || {}), [t.dataset.trwear]: t.value }; });
  app.querySelectorAll('[data-trwre]').forEach((b) => b.onclick = async () => { sv(); try { TR.setup = await api('api/trend/setup'); re(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-trwgo]').forEach((b) => b.onclick = async () => { sv(); const slug = b.dataset.trwgo; const c = TR.setup.chars.find((x) => x.slug === slug); const th = String(TR.wearDraft?.[slug] || '').trim();
    if (!th) return toast('พิมพ์ชุดที่ต้องการก่อน'); if (!c?.base) return toast('ตัวละครนี้ยังไม่มีภาพในคลัง'); b.disabled = true; b.textContent = 'กำลังแปล…';
    try {
      const en = (await api('api/prompts/outfit-en', { method: 'POST', body: { text: th } })).text;
      const text = `The person from image1: exact same face, hairstyle, skin tone and body shape from image1, now wearing ${en}. Standing straight, full body visible from head to feet with space above and below, arms relaxed at the sides, facing the camera, neutral expression. Plain light grey studio background, soft even light. Exactly 1 person, no props. Photorealistic, vertical 9:16, no text, no logos, no watermark.`;
      const tag = en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20).replace(/-+$/, '');
      const fd = new FormData(); fd.append('data', JSON.stringify({ prompts: [{ text, label: `👗 ${c.name} · ${th}`, hint: 'char' }], ratio: '9:16', count: 1, refs: [{ t: 'pose', slug, id: c.base }], keep: { t: 'char', slug, name: c.name, view: 'front', frame: 'full', act: 'stand', mood: tag } }));
      await api('api/comfy/imagine', { method: 'POST', body: fd }); TR.wearDraft = { ...(TR.wearDraft || {}), [slug]: '' };
      toast('ส่งสร้างภาพชุดใหม่แล้ว · เสร็จแล้วเข้าคลังตัวละครเอง กด 🔄 แล้วเลือกชุด (pod ปิด = รอคิว)');
    } catch (e) { toast(e.message); } re(); });
  app.querySelectorAll('[data-trc]').forEach((b) => b.onclick = () => { sv(); const s = b.dataset.trc; if (TR.chars.includes(s)) TR.chars = TR.chars.filter((x) => x !== s); else { if (TR.chars.length >= (TR.mode === 'replace' ? 1 : 2)) TR.chars.shift(); TR.chars.push(s); } re(); });
  const go1 = $('#trgo'); if (go1) go1.onclick = async () => { sv(); TR.busy = 'go'; re();
    // 👤 คนที่จะแทน: แปลเป็นวลีอังกฤษสั้นสำหรับตัวตามคน (SAM3)
    let who = null; const wt = TR.mode === 'replace' ? String(TR.who || '').trim() : '';
    if (wt) { try { const x = await api('api/prompts/direct-en', { method: 'POST', body: { text: wt, kind: 'track' } }); who = { th: wt, en: x.text }; } catch (e) { toast(`แปลคำบรรยายคนไม่สำเร็จ: ${e.message}`); TR.busy = false; re(); return; } }
    try { const r = await api('api/trend', { method: 'POST', body: { srcId: TR.src.id, mode: TR.mode, chars: TR.chars, frame: TR.mode === 'dance' ? TR.frame || '' : '', target: TR.mode === 'replace' ? TR.target || '' : '', who, poses: Object.fromEntries(TR.chars.map((c) => [c, TR.pose?.[c] || '']).filter(([, v]) => v)), start: TR.start, end: TR.end, title: TR.title, prompt: TR.prompt, every: TR.every, cuts: TR.cuts, ...(TR.mode === 'replace' && TR.match ? { match: true } : {}) } });
      TR.items = [r.item, ...TR.items]; TR.title = ''; toast(r.warn?.length ? r.warn.join(' · ') : 'ส่งทำบน pod แล้ว · เสร็จแล้วแจ้ง LINE'); trendPoll(); } catch (e) { toast(e.message); }
    TR.busy = false; re(); };
  app.querySelectorAll('[data-trres]').forEach((b) => b.onclick = async () => {
    const force = b.dataset.force === '1'; b.disabled = true;
    try { const x = await api(`api/trend/${b.dataset.trres}/resume`, { method: 'POST', body: { force } }); TR.items = TR.items.map((y) => (y.id === x.item.id ? x.item : y)); toast(x.msg || 'ส่งแล้ว'); re(); }
    catch (e) { toast(e.message); b.disabled = false; if (/กดอีกครั้ง/.test(e.message)) { b.dataset.force = '1'; b.textContent = '▶️ แตะอีกครั้ง: ส่งช่วงที่ค้างใหม่'; } }
  });
  app.querySelectorAll('[data-trdel]').forEach((b) => b.onclick = async () => { if (!confirm('ลบคลิปนี้?')) return; try { await api(`api/trend/${b.dataset.trdel}`, { method: 'DELETE' }); TR.items = TR.items.filter((x) => x.id !== b.dataset.trdel); re(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-trcp]').forEach((b) => b.onclick = () => { const it = TR.items.find((x) => x.id === b.dataset.trcp); copyTxt(`${it.caption}\n${it.tags.join(' ')}`); });
  app.querySelectorAll('[data-trpl] [data-p]').forEach((b) => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
  hdBind(() => TR.items, re, trendPoll);
  app.querySelectorAll('[data-trplan]').forEach((b) => b.onclick = async () => { const id = b.dataset.trplan;
    const body = { platforms: [...app.querySelectorAll(`[data-trpl="${id}"] [aria-pressed="true"]`)].map((x) => x.dataset.p), date: $(`[data-trd="${id}"]`).value, time: $(`[data-trt="${id}"]`).value, series: $(`[data-trse="${id}"]`).value };
    try { const r = await api(`api/trend/${id}/plan`, { method: 'POST', body }); const it = TR.items.find((x) => x.id === id); it.planned = { series: body.series, ep: it.title }; toast(`เพิ่มเข้าแผนโพสต์ ${r.n} รายการ`); re(); } catch (e) { toast(e.message); } });
}
// ===== 🛍️ ตัวละครขายของ: ตัวละคร 1–2 ตัว (เรื่องไหนก็ได้) + สินค้าจากคลัง + ฉาก → คลิปพร้อมโพสต์ · สั่งหลายสินค้าทิ้งไว้ได้ (pod ปิด = รอคิว) =====
// ✨ บทพูดคลิปขายของ: เวลาโดยประมาณ (~11 ตัวอักษร/วินาที เท่ากับที่ AI ใช้) · แปลงข้อความเป็นบรรทัดบท (ชื่อ: ข้อความ)
const pmEst = (t) => { const n = String(t || '').split('\n').filter((l) => !/^\s*(ถาม|Q|ภาพ|ช็อต)\s*[:：]/i.test(l)).map((l) => l.replace(/^[^:：\n]{1,20}[:：]\s*/, '').trim()).join('').length; return n ? `~${Math.round(n / 11)} วิ (${n} ตัวอักษร)` : 'ยังไม่ได้พิมพ์ · AI เขียนให้ทั้งหมดได้'; };
// บรรทัด "ถาม: ..." = คำถามผู้สัมภาษณ์ (ขึ้นจอ) แนบกับบรรทัดพูดถัดไป
const pmParse = (t, names) => { let w = 0; let q = ''; const out = []; for (const l of String(t || '').split('\n').map((x) => x.trim()).filter(Boolean)) { const qm = l.match(/^(ถาม|Q)\s*[:：]\s*(.+)$/i); if (qm) { q = qm[2].trim(); continue; } const sm = l.match(/^(ภาพ|ช็อต)\s*[:：]\s*(.+)$/); if (sm) { if (out.length) out[out.length - 1].shot = sm[2].trim().slice(0, 200); continue; } let o = { who: w, text: l }; const m = l.match(/^([^:：]{1,20})\s*[:：]\s*(.+)$/); if (m) { const i = names.findIndex((n) => n && n.trim() === m[1].trim()); if (i >= 0) { w = i; o = { who: i, text: m[2].trim() }; } } if (q) { o.q = q; q = ''; } out.push(o); } return out.slice(0, 40); };
// ข้อความบนคลิป: ป้ายบน / ข้อความท้ายคลิป / ซับจากเสียงพูด · ว่าง = ไม่แสดง
const pmTextHtml = (t, talk, k) => `<label class="f">ป้ายบนคลิป<input type="text" maxlength="40" data-${k}="tag" value="${esc(t?.tag || '')}" placeholder="เช่น แก้วคริสตัล ฿199"></label>
      <label class="f">ข้อความ 3 วิท้ายคลิป<input type="text" maxlength="60" data-${k}="cta" value="${esc(t?.cta || '')}" placeholder="เช่น กดตะกร้าเลย"></label>
      ${talk ? `<label class="row" style="gap:8px;font-size:14px;align-items:center"><input type="checkbox" data-${k}="sub" ${t?.sub ? 'checked' : ''}> ซับจากเสียงพูด</label>` : ''}`;
// 🎨 ปรับแต่งตัวละครที่เลือก: ชุด / อารมณ์ / ท่าทาง (ไทย) → AI แปลอังกฤษ (แปลอย่างเดียว) → แก้อังกฤษเองได้ → ส่งตามนั้น
const PM_CUST = [['wear', 'ชุด / เสื้อผ้า', 'เช่น เดรสสีแดงเกาะอก รองเท้าส้นสูง'], ['mood', 'อารมณ์ / สีหน้า', 'เช่น ยิ้มขี้เล่น ตาเป็นประกาย'], ['pose', 'ท่าทาง', 'เช่น เอียงตัว มือเท้าเอว ยกแก้วข้างแก้ม']];
const pmCustHtml = (slug, name) => { const c = PM.cust[slug] || {}; const n = PM_CUST.filter(([k]) => c[k]?.en).length;
  return `<details class="card" data-pmcd="${esc(slug)}" style="padding:10px;background:var(--s2)"${PM.custOpen?.[slug] ? ' open' : ''}><summary><b>🎨 ปรับแต่ง ${esc(name)}</b>${n ? ` <span class="bd-tag ok">ตั้งแล้ว ${n}</span>` : ' <span class="muted" style="font-size:12px">ชุด · อารมณ์ · ท่าทาง (ไม่บังคับ)</span>'}</summary>
    ${PM_CUST.map(([k, l, ph]) => `<div style="display:flex;flex-direction:column;gap:4px;margin-top:8px"><label class="f">${l} (ไทย)<input type="text" maxlength="200" data-pmcth="${esc(slug)}|${k}" value="${esc(c[k]?.th || '')}" placeholder="${ph}"></label>
      <label class="f" style="font-size:12px">อังกฤษ · ส่งตรงไป ComfyUI (แก้เองได้ ไม่ผ่าน AI อีก)<textarea rows="2" maxlength="400" data-pmcen="${esc(slug)}|${k}">${esc(c[k]?.en || '')}</textarea></label></div>`).join('')}
    <button type="button" class="btn dark sm" data-pmctr="${esc(slug)}" style="margin-top:8px">แปลไทย → EN</button></details>`; };
let PM = { cuts: 'off', kind: 'intro', story: '', cust: {}, text: { tag: '', cta: '', sub: false }, look: { th: '', en: '' }, move: { th: '', en: '' }, asis: false, added: [], setup: null, items: [], props: [], mode: 'talk', chars: [], picks: [], loc: '', len: 30, tone: 'fun', note: '', voices: {}, src: null, start: 0, end: 0, busy: false, pf: '', poll: 0 };
const PM_ST = { writing: 'เขียนบท/ทำเสียง', keys: 'ทำภาพหลัก', clips: 'ทำคลิป', making: 'ประกอบคลิป', done: 'พร้อมโพสต์', error: 'ไม่สำเร็จ' };
const PM_KHINT = { intro: 'ตัวละครออกมาแนะนำตัวกับคนดู: ชื่อ นิสัย สิ่งที่ชอบ ชวนติดตาม · ดึงจากโปรไฟล์ในคลังตัวละคร', interview: 'เหมือนสัมภาษณ์นักแสดงก่อนเปิดละครเรื่องใหม่ · คำถามขึ้นจอ ตัวละครตอบ · เลือกบทละครให้ AI ตั้งคำถามตามเรื่องจริงได้', product: 'ตัวละครคุยกันแบบละครสั้น แล้วค่อยๆ เข้าเรื่องสินค้า (ไม่ขายตรง) · มีลิงก์ Affiliate ในแคปชั่น', free: 'เขียนบทเองหรือสั่งเองอิสระ · เลือกสินค้าด้วยก็ได้ (ไม่บังคับ)' };
const PM_NOTE = { intro: 'เช่น สวัสดีค่ะ รินเองนะคะ ชอบกาแฟกับแมว… หรือแค่ อยากให้ดูเท่ ขี้เล่น', interview: 'เช่น ถาม: บทนี้ยากไหม / ริน: ยากมากค่ะ… หรือแค่หัวข้อที่อยากให้ถาม', product: 'เช่น กฤต: รินทำไมช่วงนี้หน้าใสจัง / ริน: ใช้ครีมตัวนี้อยู่ค่ะพี่…', free: 'พิมพ์บทหรือสิ่งที่อยากให้ตัวละครพูด' };
const PM_HINT = { chat: 'ตัวละคร 1–2 ตัวพูด/คุยกัน → เสียงประจำตัว → ภาพหลัก → คลิปพูด · เลือกแบบด้านล่าง', talk: 'AI เขียนบทรีวิวจากข้อมูลสินค้า → เสียงประจำตัวละคร → ภาพตัวละครถือสินค้าในฉาก → คลิปพูดหน้ากล้อง · 2 ตัว = คุยกัน ตัดสลับคนพูด', dance: 'ภาพตัวละครเต็มตัวถือสินค้าในฉาก + คลิปเต้นต้นแบบ → ตัวละครเต้นตามพร้อมสินค้า · 2 ตัว = ซ้าย-ขวา', replace: 'ภาพตัวละครถือสินค้า + คลิปต้นแบบ (คลิปรีวิวที่ถ่ายเอง/คลิปเทรนด์) → เปลี่ยนคนในคลิปเป็นตัวละคร ฉากหลังเดิม · ทีละ 1 ตัว' };
async function promoView(tab = 'promo') {
  await scVoiceInit(); PM.tab = tab;
  if (tab === 'chat') { if (PM.mode !== 'chat') { PM.mode = 'chat'; PM.len = 20; PM.tone = 'fun'; } } else if (PM.mode === 'chat') { PM.mode = 'talk'; PM.len = 30; PM.tone = 'fun'; }
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS(tab)}<section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS(tab)}${LOAD()}</main>${nav('profile')}`;
  const [s, l, p] = await Promise.all([api('api/promo/setup'), api('api/promo'), api('api/drama/products')]);
  PM.setup = s; PM.items = l.items; PM.props = p.items.filter((x) => x.imgs.length);
  drawPromo(); promoPoll();
}
function promoPoll() {
  clearTimeout(PM.poll);
  if (!PM.items.some((x) => !['done', 'error'].includes(x.status) || hdAct(x))) return;
  PM.poll = setTimeout(async () => { if (!/tab=(promo|chat)/.test(location.hash)) return; try { PM.items = (await api('api/promo')).items;
    // กำลังพิมพ์/พิมพ์ด้วยเสียงอยู่ในช่องไหนก็ตาม → ไม่วาดหน้าใหม่เลย (ไม่งั้นการพิมพ์เสียงขาดตอน) · รอพิมพ์เสร็จ (ออกจากช่อง) ค่อยอัปเดตสถานะงาน
    const fa = document.activeElement; if (fa && app.contains(fa) && /^(INPUT|TEXTAREA|SELECT)$/.test(fa.tagName)) PM.dirty = true; else drawPromo(true);
  } catch {} promoPoll(); }, 10000);
}
// ส่วนเลือกตัวละคร/สินค้า/ฉาก พับเก็บได้ (เลือกแล้วพับเอง · จำว่าเปิด/ปิดไว้) → เลื่อนลงไปดูงานที่กำลังสร้างได้เร็ว
const pmOpen = (k, def) => (PM.open && k in PM.open ? PM.open[k] : def);
function drawPromo(keep = false) {
  if (!/tab=(promo|chat)/.test(location.hash)) return;
  const S = PM.setup; const r = S.roles[PM.mode]; const chat = PM.mode === 'chat'; const talk = PM.mode === 'talk' || chat; const maxC = PM.mode === 'replace' ? 1 : 2;
  const needP = !chat || PM.kind === 'product'; const showP = !chat || ['product', 'free'].includes(PM.kind); const tones = chat ? (S.chatTones || {}) : S.tones; const lens = chat ? [15, 20, 30, 45, 60] : [15, 30, 45];
  const sec = (v) => `${Math.round(v * 10) / 10} วิ`;
  const folders = [...new Set(PM.props.map((p) => p.folder).filter(Boolean))]; if (PM.pf && !folders.includes(PM.pf)) PM.pf = '';
  const props = PM.props.filter((p) => !PM.pf || p.folder === PM.pf);
  const noVoice = talk ? PM.chars.map((sl) => S.chars.find((c) => c.slug === sl)).filter((c) => c && !c.voice) : [];
  const ready = r && PM.chars.length && (!needP || PM.picks.length) && (talk ? noVoice.every((c) => PM.voices[c.slug]) : !!PM.src) && !PM.busy;
  const src = PM.src;
  const form = `<section class="card" style="gap:10px"><b>1) แบบงาน</b>
      ${chat ? '' : `<div class="chips">${Object.entries(S.modes).filter(([k]) => k !== 'chat').map(([k, l]) => `<button type="button" class="chip" data-pmm="${k}" aria-pressed="${PM.mode === k}">${l}${S.roles[k] ? '' : ' ⚠️'}</button>`).join('')}</div>`}
      <span class="muted" style="font-size:12px">${PM_HINT[PM.mode]}</span>
      ${r ? `<span style="font-size:13px">workflow: <b>${esc(r.name)}</b>${r.cap ? ` · ยาวสุด ${sec(r.cap)}` : ''}</span>` : `<span class="cal-warn">ยังไม่ได้ตั้ง workflow "${talk ? 'คลิปพูด' : S.modes[PM.mode]}" · ไปตั้งที่แท็บ ComfyUI</span>`}
      ${chat ? `<b style="margin-top:4px">💬 แบบคลิป</b><div class="chips">${Object.entries(S.kinds || {}).map(([k, l]) => `<button type="button" class="chip" data-pmk="${k}" aria-pressed="${PM.kind === k}">${esc(l)}</button>`).join('')}</div>
        <span class="muted" style="font-size:12px">${PM_KHINT[PM.kind] || ''}</span>
        ${PM.kind === 'interview' ? `<label class="f">ละครเรื่องที่จะเปิด (ไม่บังคับ · AI ตั้งคำถามจากบทจริง)<select id="pmstory"><option value="">— ไม่เลือก —</option>${(S.stories || []).map((x) => `<option value="${x.id}"${String(PM.story) === String(x.id) ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>` : ''}` : ''}</section>
    <section class="card" style="gap:10px"><details class="pm-fold" data-pmfold="c"${pmOpen('c', false) ? ' open' : ''}><summary><b>2) ตัวละคร (เลือก ${maxC === 1 ? '1 ตัว' : '1–2 ตัว'})</b> <span class="muted" style="font-size:13px">${PM.chars.length ? `✓ ${esc(PM.chars.map((sl) => S.chars.find((c) => c.slug === sl)?.name || sl).join(' & '))}` : 'แตะเพื่อเลือก'}</span></summary>
      ${S.chars.length ? `<div class="tr-chars">${S.chars.map((c) => `<button type="button" class="tr-ch" data-pmc="${c.slug}" aria-pressed="${PM.chars.includes(c.slug)}"><img src="${c.img}" alt="" loading="lazy"><span>${esc(c.name)}</span>${talk ? (c.voice ? '<small>🎙️ มีเสียง</small>' : '<small>ยังไม่มีเสียง</small>') : (c.full ? '' : '<small>ไม่มีภาพเต็มตัว</small>')}</button>`).join('')}</div>` : '<span class="muted">ยังไม่มีตัวละครในคลัง</span>'}</details>
      ${noVoice.map((c) => `<label class="f">เสียงของ ${esc(c.name)}<select data-pmv="${c.slug}"><option value="">— เลือกเสียง —</option>${scVoiceList(PM.voices[c.slug]).map((v) => `<option value="${v.id}"${PM.voices[c.slug] === v.id ? ' selected' : ''}>${esc(scVName(v))}</option>`).join('')}</select></label>`).join('')}
      ${PM.chars.map((slug) => pmCustHtml(slug, S.chars.find((c) => c.slug === slug)?.name || slug)).join('')}
      ${talk && PM.chars.length === 2 ? '<span class="muted" style="font-size:12px">ตัวแรกที่เลือกพูดเปิดก่อน</span>' : ''}</section>
    ${showP ? `<section class="card" style="gap:10px"><details class="pm-fold" data-pmfold="p"${pmOpen('p', false) ? ' open' : ''}><summary><b>3) สินค้า${needP ? '' : ' (ไม่บังคับ)'}</b> <span class="muted" style="font-size:13px">${PM.picks.length ? `✓ เลือกแล้ว ${PM.picks.length} สินค้า${PM.picks.length === 1 ? ` · ${esc((PM.props.find((x) => x.slug === PM.picks[0])?.title || '').slice(0, 30))}` : ''}` : 'แตะเพื่อเลือก · หลายตัว = 1 คลิปต่อสินค้า'}</span></summary>
      ${folders.length > 1 ? `<div class="chips"><button type="button" class="chip" data-pmf="" aria-pressed="${!PM.pf}">ทั้งหมด</button>${folders.map((f) => `<button type="button" class="chip" data-pmf="${esc(f)}" aria-pressed="${PM.pf === f}">📁 ${esc(f)}</button>`).join('')}</div>` : ''}
      ${props.length ? `<div class="lp-grid">${props.map((p) => { const m = prMain(p); return `<button type="button" class="lp-it" data-pmp="${esc(p.slug)}" aria-pressed="${PM.picks.includes(p.slug)}"><img src="${m.url}" alt="" loading="lazy"><span>${esc(p.title)}</span>${prAffLine(p)}</button>`; }).join('')}</div>` : '<span class="muted">ยังไม่มีสินค้าที่มีภาพ · <a href="#prompts?tab=prop&imp=1">นำเข้าสินค้า Affiliate</a></span>'}
      </details>${PM.picks.length ? `<div class="row between"><span style="font-size:13px">เลือกแล้ว ${PM.picks.length} สินค้า</span><button type="button" class="linkbtn" id="pmclr">ล้าง</button></div>` : ''}</section>` : ''}
    <section class="card" style="gap:10px"><details class="pm-fold" data-pmfold="l"${pmOpen('l', false) ? ' open' : ''}><summary><b>${showP ? 4 : 3}) ฉาก</b> <span class="muted" style="font-size:13px">${PM.loc ? `✓ ${esc(S.locs.find((x) => x.slug === PM.loc)?.name || PM.loc)}` : '✨ AI เลือกให้ (แตะเพื่อเลือกเอง)'}</span></summary>
      ${(() => { const gs = locGroups(S.locs); return gs.length > 1 ? `<div class="chips">${gs.map((g) => `<button type="button" class="chip" data-pmlg="${esc(g)}" aria-pressed="${(PM.lg || gs[0]) === g}">📁 ${esc(g)}</button>`).join('')}</div>` : ''; })()}
      <div class="chips"><button type="button" class="chip" data-pml="" aria-pressed="${!PM.loc}">✨ ให้ AI เลือกฉาก${chat && !PM.picks.length ? '' : 'ที่เข้ากับสินค้า'}</button>${S.locs.filter((l) => { const gs = [...new Set(S.locs.map((x) => x.group || 'อื่นๆ'))]; return gs.length < 2 || (l.group || 'อื่นๆ') === (PM.lg || gs[0]); }).map((l) => `<button type="button" class="chip" data-pml="${esc(l.slug)}" aria-pressed="${PM.loc === l.slug}">🏞️ ${esc(l.name)}</button>`).join('')}</div>
      ${PM.loc ? (() => { const l = S.locs.find((x) => x.slug === PM.loc); return l ? `<img src="${l.img}" alt="" style="width:96px;border-radius:10px">` : ''; })() : ''}</details></section>
    ${talk ? `<section class="card" style="gap:10px"><b>${showP ? 5 : 4}) บทพูด</b>
      <div class="chips">${lens.map((n) => `<button type="button" class="chip" data-pmlen="${n}" aria-pressed="${PM.len === n}">${n} วิ</button>`).join('')}</div>
      <div class="chips">${Object.entries(tones).map(([k, l]) => `<button type="button" class="chip" data-pmt="${k}" aria-pressed="${PM.tone === k}">${esc(l)}</button>`).join('')}</div>
      <div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14px">🎞️ ช็อตเล่าเรื่อง</b><div class="chips" role="group" aria-label="ช็อตเล่าเรื่อง">${[['off', 'ไม่ใช้ (เห็นคนพูดตลอด)'], ['auto', '🎬 ผสม · AI เลือกช็อต'], ['all', '🎙️ พากย์ล้วน · ไม่เห็นตัวละคร']].map(([k, l]) => `<button type="button" class="chip" data-pmcut="${k}" aria-pressed="${PM.cuts === k}">${l}</button>`).join('')}</div>
        <span class="muted" style="font-size:12px">${PM.cuts === 'all' ? 'ได้ยินเสียงตัวละครพากย์ ภาพเป็นสินค้าทำงาน/ใช้งานจริง/ซูมรายละเอียด (เห็นแค่มือ) · ทำภาพเคลื่อนไหวด้วย Wan ไม่ต้องทำปาก' : PM.cuts === 'auto' ? 'AI แทรกช็อตเหตุการณ์ระหว่างคนพูด เช่น ลูกศรพุ่งผ่านท้องฟ้า มือกดปุ่มเครื่องทำงาน · ได้ยินเสียงพูดต่อเนื่อง' : 'คลิปพูดหน้ากล้องแบบเดิม'}${PM.cuts !== 'off' ? ' · กำหนดภาพเอง: พิมพ์บรรทัด "ภาพ: ..." ใต้ประโยคนั้น (ติ๊ก "ใช้บทนี้ตรงตามที่เขียน")' : ''}</span></div>
      <label class="f">บทพูด · พิมพ์คร่าวๆ ได้ หรือแค่สิ่งที่อยากเน้น (ไม่บังคับ)<textarea id="pmnote" rows="5" maxlength="3000" placeholder="${esc(chat ? PM_NOTE[PM.kind] || '' : 'เช่น สวัสดีค่ะพี่ๆ วันนี้มีของดีมาป้ายยา… หรือแค่ เน้นว่าทนมือ ใช้ได้ทุกวัน')}">${esc(PM.note)}</textarea></label>
      <div class="row between" style="gap:8px;flex-wrap:wrap"><span class="muted" style="font-size:12px" id="pmest">${pmEst(PM.note)}</span>
        <button type="button" class="btn dark sm" id="pmpol" ${PM.busy ? 'disabled' : ''}>${PM.busy === 'pol' ? 'AI กำลังเกลาบท…' : `✨ AI เกลาบทให้พอดี ${PM.len} วิ`}</button></div>
      ${PM.added?.length ? `<span class="muted" style="font-size:12px">AI เติมให้: ${PM.added.map(esc).join(' · ')}</span>` : ''}
      <label class="row" style="gap:8px;font-size:14px;align-items:center"><input type="checkbox" id="pmasis" ${PM.asis ? 'checked' : ''}> ใช้บทนี้ตรงตามที่เขียน (1 บรรทัด = 1 ประโยค · ไม่ให้ AI แก้อีก)</label>
      ${PM.asis && chat && PM.kind === 'interview' ? '<span class="muted" style="font-size:12px">คำถามที่ขึ้นจอ: พิมพ์บรรทัด "ถาม: ..." ไว้ก่อนคำตอบ</span>' : ''}
      ${PM.asis && PM.chars.length === 2 ? `<span class="muted" style="font-size:12px">2 ตัวละคร: ขึ้นต้นบรรทัดด้วยชื่อ เช่น "${esc(S.chars.find((c) => c.slug === PM.chars[1])?.name || 'B')}: ..." บรรทัดที่ไม่มีชื่อ = คนเดิมพูดต่อ</span>` : ''}
      ${PM.asis && PM.picks.length > 1 ? '<span class="cal-warn" style="font-size:12px">บทนี้จะใช้กับทุกสินค้าที่เลือก</span>' : ''}</section>`
    : `<section class="card" style="gap:10px"><b>5) คลิปต้นแบบ</b>
      ${src ? `<div class="row" style="gap:10px;align-items:flex-start"><img src="${src.thumb}" alt="" style="width:84px;border-radius:10px"><div style="display:flex;flex-direction:column;gap:4px;font-size:14px"><span>ยาว ${sec(src.dur)}${src.audio ? ' · มีเสียง' : ''}</span><button type="button" class="linkbtn" id="pmsclr">เปลี่ยนคลิป</button></div></div>
        <div class="grid2"><label class="f">เริ่มวินาทีที่<input type="number" inputmode="decimal" step="0.1" min="0" id="pms" value="${PM.start}"></label><label class="f">ถึงวินาทีที่<input type="number" inputmode="decimal" step="0.1" min="0" id="pme" value="${PM.end || src.dur}"></label></div>`
      : `<label class="f">วางลิงก์ TikTok / IG / FB / YouTube<input type="url" id="pmurl" placeholder="https://www.tiktok.com/@.../video/..."></label>
        <button type="button" class="btn dark sm" id="pmlink" ${PM.busy ? 'disabled' : ''}>${PM.busy === 'link' ? 'กำลังดึงคลิป…' : 'ดึงคลิปจากลิงก์'}</button>
        <label class="btn sm" style="text-align:center">${PM.busy === 'up' ? 'กำลังอัป…' : '📁 อัปไฟล์คลิป'}<input type="file" id="pmfile" accept="video/*" hidden></label>`}</section>`}
    <section class="card" style="gap:10px"><b>${showP ? 6 : 5}) 🎬 กำกับภาพและท่าทาง <span class="muted" style="font-weight:400;font-size:13px">ไม่บังคับ · พิมพ์คร่าวๆ หรือพิมพ์ด้วยเสียงได้</span></b>
      <label class="f">ภาพหลัก (ท่ายืน${chat && !PM.picks.length ? '' : ' ท่าถือสินค้า'} สีหน้า)<textarea id="pmlook" rows="2" maxlength="400" placeholder="${chat && !PM.picks.length ? 'เช่น นั่งไขว่ห้างบนโซฟา ยิ้มมั่นใจ' : 'เช่น ยืนเอียงตัว ยกแก้วขึ้นข้างแก้ม ยิ้มขี้เล่น'}">${esc(PM.look.th)}</textarea></label>
      ${talk ? `<label class="f">ท่าทางตอนพูด (ขยับยังไงตลอดคลิป)<textarea id="pmmove" rows="2" maxlength="400" placeholder="เช่น หมุนแก้วโชว์ ชี้ที่แก้ว พยักหน้า โน้มตัวเข้าหากล้องตอนบอกราคา">${esc(PM.move.th)}</textarea></label>` : ''}
      <button type="button" class="btn dark sm" id="pmdir" style="align-self:flex-end" ${PM.busy ? 'disabled' : ''}>${PM.busy === 'dir' ? 'AI กำลังเกลา…' : '✨ AI ช่วยเกลาการกำกับ'}</button>
      <span class="muted" style="font-size:12px">AI เก็บไอเดียพี่ไว้ แล้วเติมท่าให้มีชีวิต ไม่แข็ง · แก้ต่อได้ ส่งตามที่เห็นในช่อง</span></section>
    <section class="card" style="gap:10px"><b>${showP ? 7 : 6}) ข้อความบนคลิป <span class="muted" style="font-weight:400;font-size:13px">ไม่พิมพ์ = ไม่มีข้อความบนจอเลย</span></b>
      ${pmTextHtml(PM.text, talk, 'pmx')}</section>
    <section class="card" style="gap:8px"><button type="button" class="btn" id="pmgo" ${ready ? '' : 'disabled'}>${PM.busy === 'go' ? 'กำลังสั่งงาน…' : `🚀 สั่งทำ ${needP && PM.picks.length > 1 ? `${PM.picks.length} คลิป` : 'คลิป'}`}</button>
      <span class="muted" style="font-size:12px">pod ปิดอยู่ก็สั่งได้ งานจะรอคิว พอเปิด pod ระบบทำต่อเองจนเสร็จ แล้วแจ้ง LINE · ได้คลิป 9:16 พร้อมซับ ป้ายราคา ป้าย "สร้างด้วย AI" และแคปชั่นที่มีลิงก์ Affiliate</span></section>`;
  const badge = (it) => `<span class="badge ${it.status === 'done' ? 'b-ok' : it.status === 'error' ? 'b-warn' : 'b-lime'}" style="align-self:flex-start">${PM_ST[it.status] || it.status}${it.status === 'keys' ? ` ${it.keys.filter((k) => k.status === 'done').length}/${it.keys.length}` : it.status === 'clips' ? ` ${it.parts.filter((p) => p.status === 'done').length}/${it.parts.length}` : ''}${[...it.keys, ...it.parts].some((x) => x.status === 'waiting') ? ' · รอเปิด pod' : ''}</span>`;
  const shown = PM.items.filter((it) => (it.mode === 'chat') === chat);
  const list = shown.length ? shown.map((it) => `<article class="card" style="gap:8px"><div class="row" style="gap:10px;align-items:flex-start">${it.thumb ? `<img src="${it.thumb}" alt="" style="width:64px;border-radius:8px">` : ''}
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><b style="font-size:14px">${esc(it.title)}</b><span class="muted" style="font-size:12px">${esc(it.modeLabel)}${it.dur ? ` · ${Math.round(it.dur)} วิ` : ''} · ${it.chars.map((c) => esc(c.name)).join(' & ')}</span>${badge(it)}</div>
      <button type="button" class="linkbtn" data-pmdel="${it.id}" aria-label="ลบ ${esc(it.title)}">ลบ</button></div>
      ${it.err ? `<span class="cal-warn">${esc(it.err)}</span>` : ''}
      ${it.keys.some((k) => k.img) && it.status !== 'done' ? `<div class="row" style="gap:6px">${it.keys.filter((k) => k.img).map((k) => `<img src="${k.img}" alt="ภาพหลัก ${esc(k.char)}" style="width:72px;border-radius:8px">`).join('')}</div>` : ''}
      ${it.lines.length ? `<details><summary class="muted" style="font-size:13px">บทพูด ${it.lines.length} ประโยค</summary><ol style="margin:6px 0 0;padding-inline-start:20px;font-size:13px">${it.lines.map((l) => `<li>${l.q ? `<i class="muted">ถาม: ${esc(l.q)}</i><br>` : ''}${it.chars.length > 1 ? `<b>${esc(l.who)}:</b> ` : ''}${esc(l.text)}${l.cut ? `<br><span class="muted" style="font-size:12px">🎞️ ${esc(l.cut)}</span>` : ''}</li>`).join('')}</ol></details>` : ''}
      ${(it.ckeys || []).some((k) => k?.img) ? `<div class="cl-strip">${it.ckeys.filter((k) => k?.img).map((k) => `<a href="${k.img}" target="_blank" rel="noopener"><img src="${k.img}" alt="ภาพช็อตเล่าเรื่อง" loading="lazy"></a>`).join('')}</div>` : ''}
      ${it.status === 'done' ? `<video src="api/promo/${it.id}/file/${it.out?.final ? 'final' : it.out?.audio ? 'audio' : 'silent'}.mp4" controls playsinline style="width:100%;max-height:420px;border-radius:12px;background:#000"></video>
        <div class="row" style="gap:6px;flex-wrap:wrap">${it.out?.final ? `<a class="btn sm" href="api/promo/${it.id}/file/final.mp4?dl=1">⬇️ ดาวน์โหลดคลิป</a>` : `<a class="btn sm" href="api/promo/${it.id}/file/silent.mp4?dl=1">⬇️ ไม่มีเพลง (โพสต์)</a>${it.out?.audio ? `<a class="btn dark sm" href="api/promo/${it.id}/file/audio.mp4?dl=1">⬇️ มีเสียงต้นฉบับ</a>` : ''}`}<button type="button" class="btn dark sm" data-pmcp="${it.id}">📋 แคปชั่น + ลิงก์</button>${it.prop?.link ? `<button type="button" class="btn ghost sm" data-pmlk="${it.id}">🔗 คัดลอกลิงก์สินค้า</button>` : ''}</div>
        ${hdHtml('promo', it)}
        ${it.planned ? `<span class="muted" style="font-size:12px">✅ อยู่ในแผนโพสต์: ${esc(it.planned.series)} · ${esc(it.planned.ep)}</span>` : `<details class="card" style="padding:10px;background:var(--s2)"><summary><b>📅 ใส่แผนโพสต์</b></summary>
          <div class="chips" data-pmpl="${it.id}">${[['tiktok', 'TikTok'], ['shopee', 'Shopee Video'], ['ig', 'IG Reels'], ['fb', 'FB Reels'], ['fbgroup', 'FB กลุ่ม'], ['thaimart', 'Thaimart']].map(([k, l]) => `<button type="button" class="chip" data-p="${k}" aria-pressed="${['tiktok', 'shopee'].includes(k)}">${l}</button>`).join('')}</div>
          <div class="grid2"><label class="f">วัน<input type="date" data-pmd="${it.id}" value="${ppToday()}"></label><label class="f">เวลา<input type="time" data-pmtm="${it.id}" value="19:00"></label></div>
          <button type="button" class="btn sm" data-pmplan="${it.id}">เพิ่มเข้าแผน</button></details>`}` : ''}
      ${it.status === 'done' ? `<details class="card" data-pmrd="t${it.id}" style="padding:10px;background:var(--s2)"${PM.rdOpen?.[`t${it.id}`] ? ' open' : ''}><summary><b>✏️ แก้ข้อความบนคลิป (ไม่ต้องเปิด pod)</b></summary>
        <div data-pmtx="${it.id}" style="display:flex;flex-direction:column;gap:8px">${pmTextHtml(PM.tx?.[it.id] ?? it.text ?? {}, it.mode === 'talk' || it.mode === 'chat', 'pmxi')}</div>
        <button type="button" class="btn sm" data-pmtxgo="${it.id}" style="align-self:flex-start">✏️ ประกอบคลิปใหม่ตามนี้</button></details>` : ''}
      ${['done', 'error'].includes(it.status) ? `<details class="card" data-pmrd="${it.id}" style="padding:10px;background:var(--s2)"${PM.rdOpen?.[it.id] ? ' open' : ''}><summary><b>🎬 กำกับใหม่แล้วทำใหม่ (บทเดิม)</b></summary>
        <label class="f">ภาพหลัก<textarea rows="2" maxlength="400" data-pmrl="${it.id}" placeholder="ท่ายืน ท่าถือสินค้า สีหน้า">${esc(PM.rd?.[it.id]?.look?.th ?? it.look?.th ?? '')}</textarea></label>
        ${it.mode === 'talk' || it.mode === 'chat' ? `<label class="f">ท่าทางตอนพูด<textarea rows="2" maxlength="400" data-pmrm="${it.id}" placeholder="ขยับยังไงตลอดคลิป">${esc(PM.rd?.[it.id]?.move?.th ?? it.move?.th ?? '')}</textarea></label>` : ''}
        <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn dark sm" data-pmrai="${it.id}">✨ AI ช่วยเกลา</button><button type="button" class="btn sm" data-pmrgo="${it.id}">🎬 ทำภาพหลักและคลิปใหม่ตามนี้</button></div></details>` : ''}
      ${it.status === 'error' && it.parts?.length ? `<button type="button" class="btn sm" data-pmretry="${it.id}" style="align-self:flex-start">🔁 ทำเฉพาะช่วงที่พัง (ใช้ภาพหลักเดิม)</button>` : ''}
      ${['done', 'error'].includes(it.status) ? `<button type="button" class="linkbtn" data-pmredo="${it.id}" style="align-self:flex-start">🔄 ทำภาพหลักและคลิปใหม่ (บทเดิม)</button>` : ''}</article>`).join('') : '<p class="muted">ยังไม่มีงาน</p>';
  const y = keep ? window.scrollY : 0;
  // หน้าวาดใหม่ทุก 10 วิ (อัปเดตสถานะงาน) → จำช่องที่กำลังพิมพ์ + ตำแหน่งเคอร์เซอร์ แล้วคืนให้ ไม่งั้นพิมพ์อยู่แล้วเด้งออก
  const fa = document.activeElement; const fk = keep && fa && fa.id && app.contains(fa) && /^(INPUT|TEXTAREA)$/.test(fa.tagName) ? { id: fa.id, v: fa.value, a: fa.selectionStart, b: fa.selectionEnd, t: fa.scrollTop } : null;
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS(PM.tab || 'promo')}<h2>${PM.mode === 'chat' ? '💬 ตัวละครคุยกัน' : '🛍️ ตัวละครขายของ'}</h2>${form}<h2>งานของฉัน</h2>${list}</main>${nav('profile')}`;
  if (keep) window.scrollTo(0, y);
  if (fk) { const el = document.getElementById(fk.id); if (el) { el.value = fk.v; el.focus({ preventScroll: true }); try { el.setSelectionRange(fk.a, fk.b); } catch {} el.scrollTop = fk.t; } }
  const re = () => drawPromo(true);
  const sv = () => { const g = (id) => $(`#${id}`); if (g('pmnote')) PM.note = g('pmnote').value; if (g('pms')) PM.start = Math.max(0, Number(g('pms').value) || 0); if (g('pme')) PM.end = Number(g('pme').value) || 0; };
  app.querySelectorAll('[data-pmm]').forEach((b) => b.onclick = () => { sv(); PM.mode = b.dataset.pmm; if (PM.mode === 'replace') PM.chars = PM.chars.slice(0, 1);
    const tn = PM.mode === 'chat' ? PM.setup.chatTones || {} : PM.setup.tones; if (!tn[PM.tone]) PM.tone = 'fun'; const ls = PM.mode === 'chat' ? [15, 20, 30, 45, 60] : [15, 30, 45]; if (!ls.includes(PM.len)) PM.len = PM.mode === 'chat' ? 20 : 30; else if (PM.mode === 'chat' && PM.len === 30 && !PM.note) PM.len = 20; re(); });
  app.querySelectorAll('[data-pmk]').forEach((b) => b.onclick = () => { sv(); PM.kind = b.dataset.pmk; re(); });
  const st0 = $('#pmstory'); if (st0) st0.onchange = () => { PM.story = st0.value; };
  app.querySelectorAll('[data-pmc]').forEach((b) => b.onclick = () => { sv(); const s = b.dataset.pmc; if (PM.chars.includes(s)) PM.chars = PM.chars.filter((x) => x !== s); else { if (PM.chars.length >= maxC) PM.chars.shift(); PM.chars.push(s); } re(); });
  app.querySelectorAll('[data-pmv]').forEach((x) => x.onchange = () => { PM.voices[x.dataset.pmv] = x.value; re(); });
  app.querySelectorAll('[data-pmf]').forEach((b) => b.onclick = () => { sv(); PM.pf = b.dataset.pmf; re(); });
  app.querySelectorAll('[data-pmp]').forEach((b) => b.onclick = () => { sv(); const s = b.dataset.pmp; PM.picks = PM.picks.includes(s) ? PM.picks.filter((x) => x !== s) : [...PM.picks, s].slice(-10); re(); });
  const cl = $('#pmclr'); if (cl) cl.onclick = () => { PM.picks = []; re(); };
  app.querySelectorAll('[data-pml]').forEach((b) => b.onclick = () => { sv(); PM.loc = b.dataset.pml; re(); });
  app.querySelectorAll('[data-pmlg]').forEach((b) => b.onclick = () => { sv(); PM.lg = b.dataset.pmlg; re(); });
  app.querySelectorAll('[data-pmlen]').forEach((b) => b.onclick = () => { sv(); PM.len = Number(b.dataset.pmlen); re(); });
  app.querySelectorAll('[data-pmt]').forEach((b) => b.onclick = () => { sv(); PM.tone = b.dataset.pmt; re(); });
  app.querySelectorAll('[data-pmcut]').forEach((b) => b.onclick = () => { sv(); PM.cuts = b.dataset.pmcut; re(); });
  // 🎬 แก้ไทยเอง = ล้างอังกฤษเดิม (เซิร์ฟเวอร์แปลจากไทยใหม่ แปลอย่างเดียว)
  app.querySelectorAll('[data-pmx]').forEach((x) => { const k = x.dataset.pmx; x[k === 'sub' ? 'onchange' : 'oninput'] = () => { PM.text = { ...PM.text, [k]: k === 'sub' ? x.checked : x.value }; }; });
  app.querySelectorAll('[data-pmcd]').forEach((d) => d.ontoggle = () => { PM.custOpen = { ...(PM.custOpen || {}), [d.dataset.pmcd]: d.open }; });
  const cSet = (slug, k, v) => { PM.cust = { ...PM.cust, [slug]: { ...(PM.cust[slug] || {}), [k]: { ...(PM.cust[slug]?.[k] || {}), ...v } } }; };
  app.querySelectorAll('[data-pmcth]').forEach((x) => x.oninput = () => { const [slug, k] = x.dataset.pmcth.split('|'); cSet(slug, k, { th: x.value }); });
  app.querySelectorAll('[data-pmcen]').forEach((x) => x.oninput = () => { const [slug, k] = x.dataset.pmcen.split('|'); cSet(slug, k, { en: x.value }); });
  app.querySelectorAll('[data-pmctr]').forEach((b) => b.onclick = async () => { const slug = b.dataset.pmctr; const c = PM.cust[slug] || {}; const todo = PM_CUST.filter(([k]) => (c[k]?.th || '').trim());
    if (!todo.length) return toast('พิมพ์ภาษาไทยอย่างน้อย 1 ช่องก่อน'); b.disabled = true; b.textContent = 'กำลังแปล…';
    try { const r = await Promise.all(todo.map(([k]) => api('api/prompts/direct-en', { method: 'POST', body: { text: c[k].th.trim(), who: [] } }).then((x) => [k, x.text]))); for (const [k, en] of r) cSet(slug, k, { en }); toast('แปลแล้ว · แก้อังกฤษต่อได้'); } catch (e) { toast(e.message); }
    re(); });
  const lk0 = $('#pmlook'); if (lk0) lk0.oninput = () => { PM.look = { th: lk0.value, en: '' }; };
  const mv0 = $('#pmmove'); if (mv0) mv0.oninput = () => { PM.move = { th: mv0.value, en: '' }; };
  const dr = $('#pmdir'); if (dr) dr.onclick = async () => { sv(); if (needP && !PM.picks.length) return toast('เลือกสินค้าก่อน'); PM.busy = 'dir'; re();
    try { const x = await api('api/promo/direct', { method: 'POST', body: { mode: PM.mode, kind: PM.kind, chars: PM.chars, prop: PM.picks[0] || '', tone: PM.tone, script: PM.note, look: PM.look.th, move: PM.move.th } });
      PM.look = x.look; if (x.move) PM.move = x.move; toast('เกลาการกำกับแล้ว · แก้ต่อได้'); } catch (e) { toast(e.message); }
    PM.busy = false; re(); };
  const nt = $('#pmnote'); if (nt) nt.oninput = () => { PM.note = nt.value; const e = $('#pmest'); if (e) e.textContent = pmEst(nt.value); };
  app.querySelectorAll('main input, main textarea, main select').forEach((x) => x.addEventListener('blur', () => setTimeout(() => { if (!PM.dirty) return; const fa = document.activeElement; if (fa && app.contains(fa) && /^(INPUT|TEXTAREA|SELECT)$/.test(fa.tagName)) return; PM.dirty = false; sv(); re(); }, 300)));
  const ai0 = $('#pmasis'); if (ai0) ai0.onchange = () => { sv(); PM.asis = ai0.checked; re(); };
  const pol = $('#pmpol'); if (pol) pol.onclick = async () => { sv();
    if (!PM.chars.length) return toast('เลือกตัวละครก่อน'); if (needP && !PM.picks.length) return toast('เลือกสินค้าก่อน (AI เกลาบทตามสินค้าตัวแรก)');
    PM.busy = 'pol'; re();
    try { const x = await api('api/promo/polish', { method: 'POST', body: { mode: PM.mode, kind: PM.kind, story: PM.story, chars: PM.chars, prop: PM.picks[0] || '', len: PM.len, tone: PM.tone, draft: PM.note } });
      PM.note = x.lines.map((l) => `${l.q ? `ถาม: ${l.q}\n` : ''}${PM.chars.length === 2 ? `${x.names[l.who] || ''}: ${l.text}` : l.text}`).join('\n'); PM.added = x.added || []; PM.asis = true; toast('เกลาบทแล้ว · แก้ต่อได้เลย');
    } catch (e) { toast(e.message); }
    PM.busy = false; re(); };
  const got = (s) => { PM.src = s; PM.start = 0; PM.end = Math.min(s.dur, PM.setup.roles[PM.mode]?.cap || 10); PM.busy = false; re(); };
  const fi = $('#pmfile'); if (fi) fi.onchange = async () => { const f = fi.files[0]; if (!f) return; PM.busy = 'up'; re(); const fd = new FormData(); fd.append('file', f); try { got(await api('api/trend/source', { method: 'POST', body: fd })); } catch (e) { PM.busy = false; toast(e.message); re(); } };
  const lk = $('#pmlink'); if (lk) lk.onclick = async () => { const u = $('#pmurl').value.trim(); if (!u) return toast('วางลิงก์ก่อน'); PM.busy = 'link'; re(); try { got(await api('api/trend/source', { method: 'POST', body: { url: u } })); } catch (e) { PM.busy = false; toast(e.message); re(); } };
  const sc = $('#pmsclr'); if (sc) sc.onclick = () => { PM.src = null; re(); };
  const go1 = $('#pmgo'); if (go1) go1.onclick = async () => { sv(); PM.busy = 'go'; re(); let ok = 0; const errs = [];
    const targets = needP ? PM.picks : [PM.picks[0] || ''];
    for (const slug of targets) {
      try { const x = await api('api/promo', { method: 'POST', body: { mode: PM.mode, kind: PM.kind, story: PM.story, chars: PM.chars, prop: slug, loc: PM.loc, len: PM.len, tone: PM.tone, note: PM.asis ? '' : PM.note.slice(0, 300), text: PM.text, cust: Object.fromEntries(PM.chars.map((sl) => [sl, Object.fromEntries(PM_CUST.map(([k]) => [k, PM.cust[sl]?.[k] || {}]))])), look: PM.look, move: PM.move, cuts: talk ? PM.cuts : 'off', script: PM.asis && talk ? pmParse(PM.note, PM.chars.map((c) => S.chars.find((x) => x.slug === c)?.name || c)) : [], voices: PM.voices, srcId: PM.src?.id, start: PM.start, end: PM.end } }); PM.items = [x.item, ...PM.items]; ok++; }
      catch (e) { errs.push(`${(PM.props.find((p) => p.slug === slug)?.title || slug || 'คลิป').slice(0, 24)}: ${e.message}`); }
    }
    PM.busy = false; if (ok) PM.picks = [];
    toast(errs.length ? `สั่งได้ ${ok} · ไม่สำเร็จ ${errs.length}: ${errs[0]}` : `สั่งแล้ว ${ok} คลิป · เสร็จแล้วแจ้ง LINE`); re(); promoPoll(); };
  app.querySelectorAll('[data-pmdel]').forEach((b) => b.onclick = async () => { if (!confirm('ลบงานนี้?')) return; try { await api(`api/promo/${b.dataset.pmdel}`, { method: 'DELETE' }); PM.items = PM.items.filter((x) => x.id !== b.dataset.pmdel); re(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-pmrd]').forEach((d) => d.ontoggle = () => { PM.rdOpen = { ...(PM.rdOpen || {}), [d.dataset.pmrd]: d.open }; });
  app.querySelectorAll('[data-pmtx]').forEach((box) => box.querySelectorAll('[data-pmxi]').forEach((x) => { const id = box.dataset.pmtx; const k = x.dataset.pmxi; x[k === 'sub' ? 'onchange' : 'oninput'] = () => { const it = PM.items.find((i) => i.id === id) || {}; PM.tx = PM.tx || {}; PM.tx[id] = { ...(PM.tx[id] ?? it.text ?? {}), [k]: k === 'sub' ? x.checked : x.value }; }; }));
  app.querySelectorAll('[data-pmtxgo]').forEach((b) => b.onclick = async () => { const id = b.dataset.pmtxgo; const it = PM.items.find((i) => i.id === id) || {}; b.disabled = true;
    try { const x = await api(`api/promo/${id}/retext`, { method: 'POST', body: { text: PM.tx?.[id] ?? it.text ?? {} } }); PM.items = PM.items.map((i) => (i.id === id ? x.item : i)); if (PM.tx) delete PM.tx[id]; toast('กำลังประกอบคลิปใหม่ · ไม่กี่นาที'); promoPoll(); } catch (e) { toast(e.message); }
    re(); });
  const rdOf = (id) => { const it = PM.items.find((x) => x.id === id) || {}; PM.rd = PM.rd || {}; return (PM.rd[id] = PM.rd[id] || { look: { ...(it.look || { th: '', en: '' }) }, move: { ...(it.move || { th: '', en: '' }) } }); };
  app.querySelectorAll('[data-pmrl]').forEach((t) => t.oninput = () => { rdOf(t.dataset.pmrl).look = { th: t.value, en: '' }; });
  app.querySelectorAll('[data-pmrm]').forEach((t) => t.oninput = () => { rdOf(t.dataset.pmrm).move = { th: t.value, en: '' }; });
  app.querySelectorAll('[data-pmrai]').forEach((b) => b.onclick = async () => { const id = b.dataset.pmrai; const it = PM.items.find((x) => x.id === id); const r = rdOf(id); b.disabled = true; b.textContent = 'AI กำลังเกลา…';
    try { const x = await api('api/promo/direct', { method: 'POST', body: { mode: it.mode, kind: it.kind, chars: it.chars.map((c) => c.slug), prop: it.prop?.slug || '', tone: it.tone, script: (it.lines || []).map((l) => l.text).join('\n'), look: r.look.th, move: r.move.th } }); r.look = x.look; if (x.move) r.move = x.move; toast('เกลาแล้ว · แก้ต่อได้'); } catch (e) { toast(e.message); }
    re(); });
  app.querySelectorAll('[data-pmrgo]').forEach((b) => b.onclick = async () => { const id = b.dataset.pmrgo; const r = rdOf(id); b.disabled = true;
    try { const x = await api(`api/promo/${id}/redo`, { method: 'POST', body: { look: r.look, move: r.move } }); PM.items = PM.items.map((i) => (i.id === id ? x.item : i)); delete PM.rd[id]; toast('สั่งทำใหม่ตามที่กำกับแล้ว'); promoPoll(); } catch (e) { toast(e.message); }
    re(); });
  hdBind(() => PM.items, re, promoPoll);
  app.querySelectorAll('[data-pmretry]').forEach((b) => b.onclick = async () => { b.disabled = true; try { const x = await api(`api/promo/${b.dataset.pmretry}/retry`, { method: 'POST', body: {} }); PM.items = PM.items.map((i) => (i.id === x.item.id ? x.item : i)); toast(x.redo ? `ส่งทำใหม่ ${x.redo} ช่วง · ช่วงที่เสร็จแล้วใช้ของเดิม` : 'ช่วงครบแล้ว · กำลังประกอบคลิป'); re(); promoPoll(); } catch (e) { b.disabled = false; toast(e.message); } });
  app.querySelectorAll('[data-pmredo]').forEach((b) => b.onclick = async () => { try { const x = await api(`api/promo/${b.dataset.pmredo}/redo`, { method: 'POST', body: {} }); PM.items = PM.items.map((i) => (i.id === x.item.id ? x.item : i)); toast('สั่งทำใหม่แล้ว'); re(); promoPoll(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-pmcp]').forEach((b) => b.onclick = () => { const it = PM.items.find((x) => x.id === b.dataset.pmcp); copyTxt(`${it.caption}\n${it.tags.join(' ')}`); });
  app.querySelectorAll('[data-pmlk]').forEach((b) => b.onclick = () => { const it = PM.items.find((x) => x.id === b.dataset.pmlk); if (it?.prop?.link) copyTxt(it.prop.link); });
  app.querySelectorAll('[data-pmfold]').forEach((d) => d.ontoggle = () => { PM.open = { ...(PM.open || {}), [d.dataset.pmfold]: d.open }; });
  app.querySelectorAll('[data-pmpl] [data-p]').forEach((b) => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
  app.querySelectorAll('[data-pmplan]').forEach((b) => b.onclick = async () => { const id = b.dataset.pmplan;
    const body = { platforms: [...app.querySelectorAll(`[data-pmpl="${id}"] [aria-pressed="true"]`)].map((x) => x.dataset.p), date: $(`[data-pmd="${id}"]`).value, time: $(`[data-pmtm="${id}"]`).value };
    try { const r = await api(`api/promo/${id}/plan`, { method: 'POST', body }); const it = PM.items.find((x) => x.id === id); it.planned = { series: 'ตัวละครขายของ', ep: it.title }; toast(`เพิ่มเข้าแผนโพสต์ ${r.n} รายการ`); re(); } catch (e) { toast(e.message); } });
}
// ===== 🧑 คลังตัวละคร: รายชื่อตัวละครกลาง + โปรไฟล์ (ชุดประจำตัวแบบล็อก · ของติดตัว · นิสัย · วิธีพูด · เป้าหมาย) =====
const clFilled = (pf) => ({ outfit: !!(pf?.outfit || pf?.outfitEn), persona: !!(pf?.traits || pf?.speech || pf?.goal), props: !!pf?.props?.length });
function clProfileLink(slug) {
  const f = clFilled(dmProfile(slug)); const n = Object.values(f).filter(Boolean).length;
  return `<a class="cl-link" href="#prompts?tab=char&c=${encodeURIComponent(slug)}"><span><b>โปรไฟล์ตัวละคร</b><br><span class="muted">${n === 3 ? 'ครบแล้ว: ชุด · ของติดตัว · นิสัย' : `กรอกแล้ว ${n}/3 · ชุดประจำตัวจะถูกแนบในพรอมต์ภาพช็อตอัตโนมัติ`}</span></span>${ICON.chev}</a>`;
}
const clMain = (c) => c?.poses?.find((p) => p.id === c.main) || c?.poses?.find((p) => p.view === 'front') || c?.poses?.[0];
// 📐 มุมฉาก: แตกภาพฉากในคลังเป็นหลายมุม (สถานที่เดิม ของตกแต่งเดิม) ให้ภาพช็อตดูเป็นพื้นที่ 3 มิติ ไม่ใช่ฉากเดียวมุมเดียว
// Qwen Image Edit: image1 = ภาพหลักของฉาก + พรอมต์มุมกล้อง → เก็บเข้าคลังฉากอัตโนมัติพร้อมชื่อมุม (pod ปิด = รอคิว)
const LOC_ANG = [
  ['wide', 'มุมกว้าง', 'wide establishing view of the whole space taken from the entrance, showing the full layout, floor and ceiling'],
  ['reverse', 'ย้อนมุม', 'the camera stands right in front of the back wall seen in image1, with its back to that wall, looking toward the opposite side of the room. In the near foreground only the edge of the counter or furniture of image1 seen from behind. The background shows the side of the room that image1 never shows: the front entrance door, windows to the outside and the rest of the seating, all in the same design. The back wall, shelves and decor visible in image1 are behind the camera and must not appear in the picture'],
  ['mid', 'ระดับโต๊ะ', 'medium view at seated eye level beside a table or counter, foreground furniture slightly out of focus, background in depth'],
  ['high', 'มุมสูง', 'high angle view from an upper corner looking down across the whole space'],
];
// ย้อนมุม: ใช้ "สไตล์เดียวกัน" แทน "ตรงเป๊ะ" ไม่งั้น AI กลับซ้ายขวาภาพเดิมแทนการหันกล้อง (ทดสอบ 20 ธ.ค.: v3 เห็นประตู/หน้าต่างฝั่งตรงข้ามจริง)
// ฉากกลางแจ้ง (สวน ตลาด ถนน ชายหาด ฯลฯ): ย้อนมุมแบบในอาคาร ("หันหลังให้ผนัง") ทำให้ AI สร้างเป็นห้อง → ใช้พรอมต์หันกล้อง 180° ใต้ท้องฟ้าแทน
// ทายจากรหัส/ชื่อฉาก (ทดสอบ 20 ธ.ค.: สวนสาธารณะ/ตลาดนัดกลางคืน ออกมาเป็นห้องในอาคาร)
const LOC_OUT = /beach|garden|bus-stop|camp|market|-front|park|street|field|rooftop|farm|yard|alley|soi-|temple|ชายหาด|ริมทาง|ริมถนน|ลาน|ตลาด|^หน้า|สวน|ถนน|ทุ่ง|รูฟท็อป|สนาม|ซอย|วัด|ป่า|ทะเล|แม่น้ำ|ภูเขา/i;
const locIsOut = (m) => LOC_OUT.test(m?.slug || '') || LOC_OUT.test(m?.name || '');
const LOC_REV_OUT = 'the camera stays at the same spot but turns around 180 degrees and looks in the opposite direction from image1. The picture shows the part of this outdoor place that was behind the original camera: the other side of the path or street, the open sky, trees, buildings or scenery on the opposite side, in the same style. It is still outdoors under the open sky, with the same weather, season and time of day. This is NOT an indoor room: no walls, no ceiling, no roof overhead (unless image1 itself shows a roof). The main subject in the background of image1 is now behind the camera and must not appear';
const locAngPrompt = (en, k, out = false) => k === 'reverse' && out
  ? `Same outdoor place as image1: same kind of surroundings, ground, plants, building style, weather, time of day and lighting. New camera position: ${LOC_REV_OUT}. A real three-dimensional outdoor space with natural depth and perspective, photographed with a real 24mm lens, photorealistic, cinematic light. Empty location plate, absolutely no people anywhere, no text, no logos. Vertical 9:16.`
  : `${k === 'reverse' ? 'Same location as image1: same architecture style, furniture style, materials, colors and lighting.' : 'The exact same location as image1: same architecture, decor, furniture, materials, colors and lighting.'} New camera position: ${en}. A real three-dimensional space with natural depth and perspective, photographed with a real 24mm lens, photorealistic, cinematic light. Empty location plate, absolutely no people anywhere, no text, no logos. Vertical 9:16.`;
async function locAngQueue(m) {
  const main = m.imgs.find((x) => x.id === m.main) || m.imgs.find((x) => !x.angle) || m.imgs[0]; if (!main) return 0;
  const need = LOC_ANG.filter(([k]) => !m.imgs.some((x) => x.angle === k)); if (!need.length) return 0;
  let n = 0;
  for (const [k, th, en] of need) { // ทีละมุม: keep ระบุชื่อมุมของภาพที่ได้
    const fd = new FormData(); fd.append('data', JSON.stringify({ prompts: [{ text: locAngPrompt(en, k, locIsOut(m)), label: `${m.name || m.slug} · ${th}`.slice(0, 80), hint: 'locang' }], ratio: '9:16', count: 1, refs: [{ t: 'loc', slug: m.slug, id: main.id }], keep: { t: 'loc', slug: m.slug, name: m.name || '', angle: k } }));
    await api('api/comfy/imagine', { method: 'POST', body: fd }); n++;
  }
  return n;
}
// 🗂️ หมวดคลังฉาก (ลำดับเดียวกับเซิร์ฟเวอร์ LOC_CATS) · หมวดที่ตั้งเองต่อท้าย · ว่าง = อื่นๆ
const LOC_CATS = ['💼 ที่ทำงาน', '🏠 บ้าน-ที่พัก', '🛍️ ร้านค้า-ตลาด', '🍜 ร้านกิน-ที่เที่ยว', '🏙️ ถนน-เมือง', '🌳 ธรรมชาติ-ชนบท', '🎬 สตูดิโอ', '📖 ฉากเฉพาะเรื่อง'];
const locGrp = (m) => m?.group || 'อื่นๆ';
const locGroups = (L) => { const have = new Set(L.map(locGrp)); return [...LOC_CATS.filter((g) => have.has(g)), ...[...have].filter((g) => !LOC_CATS.includes(g)).sort((a, b) => (a === 'อื่นๆ') - (b === 'อื่นๆ') || a.localeCompare(b, 'th'))]; };
let LA_G = '', LA_Q = '';
async function locAngView() {
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('locang')}${LOAD()}</main>${nav('profile')}`;
  await dmLoad(true); const ALL = DM.locs || [];
  const GS = locGroups(ALL); if (LA_G && !GS.includes(LA_G)) LA_G = '';
  const q = LA_Q.trim().toLowerCase();
  const L = ALL.filter((m) => (!LA_G || locGrp(m) === LA_G) && (!q || `${m.name} ${m.slug} ${m.group}`.toLowerCase().includes(q)));
  const done = (m) => LOC_ANG.filter(([k]) => m.imgs.some((x) => x.angle === k)).length;
  const todo = L.filter((m) => m.imgs.length && done(m) < LOC_ANG.length);
  $('main').innerHTML = `${PS_TABS('locang')}
    <div class="cl-head"><div><h2>🎬 คลังฉาก</h2><span class="muted">${ALL.length} สถานที่ · ${GS.length} หมวด${LA_G || q ? ` · แสดง ${L.length}` : ''} · มุมครบ ${L.length - todo.length} · ขาด ${todo.length}</span></div></div>
    <div class="chips" role="group" aria-label="หมวดฉาก"><button type="button" class="chip" data-lag="" aria-pressed="${!LA_G}">ทั้งหมด (${ALL.length})</button>${GS.map((g) => `<button type="button" class="chip" data-lag="${esc(g)}" aria-pressed="${LA_G === g}">${esc(g)} (${ALL.filter((m) => locGrp(m) === g).length})</button>`).join('')}</div>
    <label class="f" for="laq">ค้นหาฉาก<input id="laq" type="search" value="${esc(LA_Q)}" placeholder="เช่น ครัว โรงเรียน ทะเล"></label>
    <p class="muted" style="margin:0">แต่ละสถานที่ได้ ${LOC_ANG.length} มุม (${LOC_ANG.map((a) => a[1]).join(' / ')}) จากภาพหลักเดิม ห้องเหมือนเดิมทุกมุม · เลือกมุมได้ตอนตั้งฉากของฉากย่อย · pod ปิดอยู่ก็สั่งได้ งานรอคิว</p>
    <button type="button" class="btn" id="laall" ${todo.length ? '' : 'disabled'}>${ST_ARM === 'laall' ? `กดอีกครั้ง: สั่ง ${todo.reduce((a, m) => a + LOC_ANG.length - done(m), 0)} ภาพ` : `📐 สร้างมุมให้ทุกสถานที่ที่ยังไม่ครบ (${todo.length})`}</button>
    <div class="la-list">${L.map((m) => { const main = m.imgs.find((x) => x.id === m.main) || m.imgs[0];
      return `<article class="card la-row">${main ? `<img src="${main.url}" alt="" loading="lazy">` : '<span class="cl-noimg">?</span>'}
        <div class="la-meta"><b>${esc(m.name || m.slug)}</b><span class="muted">${esc(m.slug)} · ${m.imgs.length} ภาพ</span>
          <label class="f" style="margin:0;font-size:13px">หมวด<select data-lagm="${esc(m.slug)}" style="width:auto;max-width:100%;min-height:0;padding:6px 10px;font-size:14px">${[...new Set([...LOC_CATS, ...GS.filter((g) => g !== 'อื่นๆ')])].map((g) => `<option value="${esc(g)}"${locGrp(m) === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}<option value=""${m.group ? '' : ' selected'}>อื่นๆ</option><option value="+">+ หมวดใหม่…</option></select></label>
          <div class="chips">${LOC_ANG.map(([k, th]) => { const im = m.imgs.find((x) => x.angle === k); return `<span class="bd-tag${im ? ' ok' : ''}">${im ? '✓' : '·'} ${th}</span>`; }).join('')}</div>
          ${done(m) < LOC_ANG.length && main ? `<button type="button" class="btn ghost sm" data-la="${esc(m.slug)}">สร้างมุมที่ขาด (${LOC_ANG.length - done(m)})</button>` : ''}</div></article>`; }).join('')}</div>`;
  app.querySelectorAll('[data-lag]').forEach((b) => b.onclick = () => { LA_G = b.dataset.lag; locAngView(); });
  { const qi = $('#laq'); let t; qi.oninput = () => { clearTimeout(t); t = setTimeout(() => { LA_Q = qi.value; const pos = qi.selectionStart; locAngView().then(() => { const n = $('#laq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); }, 350); }; }
  app.querySelectorAll('[data-lagm]').forEach((sel) => sel.onchange = async () => {
    let g = sel.value; if (g === '+') { g = (prompt('ชื่อหมวดใหม่ (เช่น 🏫 โรงเรียน)') || '').trim().slice(0, 30); if (!g) { locAngView(); return; } }
    sel.disabled = true;
    try { await api(`api/drama/locs/${sel.dataset.lagm}/group`, { method: 'PUT', body: { group: g } }); toast(`ย้ายไปหมวด ${g || 'อื่นๆ'} แล้ว`); locAngView(); } catch (e) { toast(e.message); sel.disabled = false; }
  });
  app.querySelectorAll('[data-la]').forEach((b) => b.onclick = async () => { const m = L.find((x) => x.slug === b.dataset.la); b.disabled = true;
    try { const n = await locAngQueue(m); toast(`สั่ง ${n} มุมแล้ว · ได้ภาพแล้วเก็บเข้าคลังเอง`); } catch (e) { toast(e.message); b.disabled = false; } });
  $('#laall').onclick = async (e) => { if (ST_ARM !== 'laall') { ST_ARM = 'laall'; locAngView(); setTimeout(() => { if (ST_ARM === 'laall') ST_ARM = ''; }, 6000); return; }
    ST_ARM = ''; const b = e.currentTarget; b.disabled = true; let n = 0; const errs = [];
    for (const m of todo) { b.textContent = `กำลังสั่ง ${m.name || m.slug}…`; try { n += await locAngQueue(m); } catch (er) { errs.push(`${m.slug}: ${er.message}`); } }
    toast(`สั่งมุมฉากแล้ว ${n} ภาพ${errs.length ? ` · ไม่สำเร็จ ${errs.length}: ${errs[0]}` : ''} · เปิด pod แล้วงานจะรันเอง`); locAngView(); };
}
let CL_KIND = 'all', CL_SP = '', CL_Q = '';
// 📚 หมวดในคลังตัวละคร: ตั้งเองในโปรไฟล์ (group) · ว่าง = ระบบจัดให้ (วรรณคดีไทย / เทพเจ้า ตามรายชื่อที่สร้างไว้ · สัตว์ · ทั่วไป)
const CL_LIT = new Set(['aphai', 'phisuea', 'ngueak', 'sudsakorn', 'nilmangkorn', 'lawaeng', 'sinsamut', 'rama', 'lak', 'sida', 'thotsakan', 'hanuman', 'benyakai', 'suphanmatcha', 'inthorachit', 'chalawan', 'kraithong', 'wimala', 'khunphaen', 'wanthong']);
const CL_GOD = new Set(['zeus', 'poseidon', 'ares', 'athena', 'aphrodite', 'shiva', 'vishnu', 'indra', 'lakshmi', 'durga']);
const CL_ICON = { 'วรรณคดีไทย': '📜', 'เทพเจ้า': '✨', 'สัตว์': '🐾', 'ทั่วไป': '🧑', 'อาชีพ': '💼', 'นักเรียน': '🎒' };
const clAutoGroup = (c) => (c.profile?.kind === 'animal' ? 'สัตว์' : CL_LIT.has(c.slug) ? 'วรรณคดีไทย' : CL_GOD.has(c.slug) ? 'เทพเจ้า' : 'ทั่วไป');
const clGroup = (c) => String(c.profile?.group || '').trim() || clAutoGroup(c);
// โฟลเดอร์สัตว์ตามชนิด (profile.species): หมา / แมว / อื่นๆ ตามที่ตั้ง
const clSpecies = (c) => String(c.profile?.species || '').trim() || 'อื่นๆ';
async function charLibView(q) {
  app.innerHTML = `${topbar('Studio', 'home')}<main>${PS_TABS('char')}${LOAD()}</main>${nav('profile')}`;
  await dmLoad(true);
  const slug = dmSlug(q.get('c') || '');
  if (slug) return clProfile(slug);
  const ALL = Object.values(DM.chars || {}).sort((a, b) => (a.name || a.slug).localeCompare(b.name || b.slug, 'th'));
  const isA = (c) => c.profile?.kind === 'animal'; const nA = ALL.filter(isA).length;
  const cnt = {}; for (const c of ALL) cnt[clGroup(c)] = (cnt[clGroup(c)] || 0) + 1;
  const ORDER = ['วรรณคดีไทย', 'เทพเจ้า', 'ทั่วไป', 'สัตว์']; const GR = [...ORDER.filter((g) => cnt[g]), ...Object.keys(cnt).filter((g) => !ORDER.includes(g)).sort((a, b) => a.localeCompare(b, 'th'))];
  if (CL_KIND !== 'all' && !cnt[CL_KIND]) CL_KIND = 'all';
  const inG = ALL.filter((c) => CL_KIND === 'all' || clGroup(c) === CL_KIND);
  const SP = [...new Set(inG.filter(isA).map(clSpecies))].sort((a, b) => inG.filter((c) => isA(c) && clSpecies(c) === b).length - inG.filter((c) => isA(c) && clSpecies(c) === a).length);
  if (CL_KIND !== 'สัตว์' || !SP.includes(CL_SP)) CL_SP = '';
  const qq = CL_Q.trim().toLowerCase();
  const L = (qq ? ALL : inG).filter((c) => (!CL_SP || clSpecies(c) === CL_SP) && (!qq || `${c.name || ''} ${c.slug} ${c.profile?.species || ''} ${clGroup(c)}`.toLowerCase().includes(qq)));
  $('main').innerHTML = `${PS_TABS('char')}
    <div class="cl-head"><div><h2>คลังตัวละคร</h2><span class="muted">${ALL.length} ตัว · คน ${ALL.length - nA} · 🐾 สัตว์ ${nA} · ใช้ร่วมทุกเรื่อง</span></div><a class="btn ghost sm" href="#avatars?from=prompts" id="clai">สร้างภาพด้วย AI</a></div>
    <label class="f" for="clq" style="margin:0"><span class="sr-only">ค้นหาตัวละคร</span><input id="clq" type="search" value="${esc(CL_Q)}" placeholder="🔎 ค้นหาชื่อ ไทย/อังกฤษ" autocomplete="off"></label>
    <div class="chips" role="group" aria-label="หมวด">${[['all', `ทั้งหมด (${ALL.length})`], ...GR.map((g) => [g, `${CL_ICON[g] || '📁'} ${g} (${cnt[g]})`])].map(([k, t]) => `<button type="button" class="chip" data-clk="${esc(k)}" aria-pressed="${!qq && CL_KIND === k}">${esc(t)}</button>`).join('')}</div>
    <span class="muted" id="clqn" style="font-size:13px"${qq ? '' : ' hidden'}>ผลค้นหา "${esc(CL_Q)}" ทุกหมวด: ${L.length} ตัว</span>
    ${!qq && CL_KIND === 'สัตว์' && SP.length > 1 ? `<div class="chips" role="group" aria-label="ชนิดสัตว์">${[['', `ทุกชนิด (${nA})`], ...SP.map((x) => [x, `📁 ${x} (${ALL.filter((c) => isA(c) && clSpecies(c) === x).length})`])].map(([k, t]) => `<button type="button" class="chip" data-clsp="${esc(k)}" aria-pressed="${CL_SP === k}">${esc(t)}</button>`).join('')}</div>` : ''}
    ${ALL.length ? `<div class="cl-grid">${ALL.map((c) => { const m = clMain(c), f = clFilled(c.profile);
      return `<a class="cl-card" href="#prompts?tab=char&c=${encodeURIComponent(c.slug)}" data-clq="${esc(`${c.name || ''} ${c.slug} ${c.profile?.species || ''} ${clGroup(c)}`.toLowerCase())}"${L.includes(c) ? '' : ' hidden'}>${m ? `<img src="${m.url}" alt="" loading="lazy">` : '<span class="cl-noimg" aria-hidden="true">?</span>'}
        <span class="cl-meta"><b>${isA(c) ? '🐾 ' : ''}${esc(c.name || c.slug)}</b><span class="muted">${esc(c.slug)} · ${c.poses.length} ภาพ${CL_KIND === 'all' || qq ? ` · ${CL_ICON[clGroup(c)] || '📁'} ${esc(clGroup(c))}` : ''}</span>
        <span class="cl-dots" aria-label="โปรไฟล์: ชุด ${f.outfit ? 'มี' : 'ยังไม่มี'} ของติดตัว ${f.props ? 'มี' : 'ยังไม่มี'} นิสัย ${f.persona ? 'มี' : 'ยังไม่มี'}"><i class="${f.outfit ? 'on' : ''}">ชุด</i><i class="${f.props ? 'on' : ''}">ของ</i><i class="${f.persona ? 'on' : ''}">นิสัย</i></span></span></a>`; }).join('')}</div>`
      : '<div class="soon card"><h2>ยังไม่มีตัวละครในคลัง</h2><p class="muted">เพิ่มตัวละครด้านล่าง หรือตั้งชื่ออังกฤษให้ตัวละครในบทละคร แล้วเพิ่มท่า</p></div>'}
    <details class="card"><summary><b>เพิ่มตัวละครใหม่</b></summary>
      <div class="grid2"><label class="f">ชื่อ<input id="clnm" type="text" maxlength="40" placeholder="เช่น คำรณ"></label>
      <label class="f">ชื่ออังกฤษ (ชื่อไฟล์)<input id="clsl" type="text" maxlength="20" placeholder="เช่น kamron" autocapitalize="off" autocomplete="off" spellcheck="false"></label></div>
      <button type="button" class="btn" id="cladd">เพิ่มตัวละคร</button></details>`;
  app.querySelectorAll('[data-clk]').forEach((b) => b.onclick = () => { CL_KIND = b.dataset.clk; CL_Q = ''; charLibView(q); });
  // 🔎 ค้นหา: กรองการ์ดในหน้าเลย (ไม่โหลดใหม่) · มีคำค้น = ค้นทุกหมวด · ลบคำค้น = กลับหมวดเดิม
  const qi = $('#clq'); if (qi) qi.oninput = () => { CL_Q = qi.value; const w = CL_Q.trim().toLowerCase(); let n = 0;
    app.querySelectorAll('.cl-card').forEach((a) => { const c = DM.chars?.[decodeURIComponent((a.getAttribute('href') || '').split('c=')[1] || '')];
      const ok = w ? (a.dataset.clq || '').includes(w) : !!c && (CL_KIND === 'all' || clGroup(c) === CL_KIND) && (!CL_SP || clSpecies(c) === CL_SP); a.hidden = !ok; if (ok) n++; });
    const lab = $('#clqn'); if (lab) { lab.hidden = !w; lab.textContent = `ผลค้นหา "${CL_Q}" ทุกหมวด: ${n} ตัว`; }
    app.querySelectorAll('[data-clk]').forEach((b) => b.setAttribute('aria-pressed', String(!w && CL_KIND === b.dataset.clk))); };
  app.querySelectorAll('[data-clsp]').forEach((b) => b.onclick = () => { CL_SP = b.dataset.clsp; charLibView(q); });
  $('#cladd').onclick = async () => { const sl = dmSlug($('#clsl').value), nm = $('#clnm').value.trim(); if (!sl) return toast('ใส่ชื่ออังกฤษ (a-z, 0-9) ก่อน'); if (DM.chars?.[sl]) return go(`prompts?tab=char&c=${sl}`);
    try { const r = await api(`api/drama/chars/${sl}/profile`, { method: 'PUT', body: { name: nm || sl } }); DM.chars[sl] = r.char; go(`prompts?tab=char&c=${sl}`); } catch (e) { toast(e.message); } };
}
let CLV = { gender: '', list: null, more: false, page: 0, busy: false, open: false }; // 🔎 คลังเสียงไทยในหน้าโปรไฟล์ตัวละคร
function clProfile(slug) {
  const c = DM.chars?.[slug] || { slug, name: '', poses: [], profile: {} }; const pf = { ...(c.profile || {}) }; pf.props = [...(pf.props || [])];
  const m = clMain(c); const props = DM.props || [];
  const draw = () => {
    $('main').innerHTML = `${PS_TABS('char')}
      <a class="cl-back" href="#prompts?tab=char">‹ คลังตัวละคร</a>
      <section class="cl-hero">${m ? `<img src="${m.url}" alt="">` : '<span class="cl-noimg" aria-hidden="true">?</span>'}
        <div><label class="f">ชื่อ<input id="cfnm" type="text" maxlength="40" value="${esc(c.name || '')}" placeholder="ชื่อตัวละคร"></label><span class="muted">char/${esc(slug)} · ${c.poses.length} ท่า</span></div></section>
      ${c.poses.length > 1 ? `<div class="cl-strip">${c.poses.map((p) => `<img src="${p.url}" alt="" loading="lazy"${p.id === c.main ? ' class="main"' : ''}>`).join('')}</div>` : ''}
      <section class="card cl-sec"><h3>ประเภท</h3>
        <div class="chips" role="group" aria-label="ประเภทตัวละคร"><button type="button" class="chip" data-cfk="person" aria-pressed="${pf.kind !== 'animal'}">🧑 คน</button><button type="button" class="chip" data-cfk="animal" aria-pressed="${pf.kind === 'animal'}">🐾 สัตว์ (ไม่พูด)</button></div>
        ${pf.kind === 'animal' ? `<div class="grid2"><label class="f">ชนิด<input id="cfspc" type="text" maxlength="60" value="${esc(pf.species || '')}" placeholder="เช่น สุนัข แมว ช้าง"></label><label class="f">สายพันธุ์<input id="cfbrd" type="text" maxlength="60" value="${esc(pf.breed || '')}" placeholder="เช่น ไทยหลังอาน"></label></div>
        <label class="f">ช่วงอายุ<input id="cfage" type="text" maxlength="30" value="${esc(pf.age || '')}" placeholder="เช่น ลูก / โต / แก่"></label><span class="muted">สัตว์ใช้ภาพอ้างอิงวาดภาพช็อต ไม่ทำคลิปพูด</span>` : ''}</section>
      <section class="card cl-sec"><h3>หมวดในคลัง</h3><span class="muted">ว่างไว้ = ระบบจัดเอง (ตอนนี้: ${esc(clAutoGroup({ slug, profile: pf }))}) · พิมพ์ชื่อหมวดใหม่ได้ เช่น ชื่อเรื่องละคร</span>
        <div class="chips" role="group" aria-label="เลือกหมวด">${[...new Set(['วรรณคดีไทย', 'เทพเจ้า', 'ทั่วไป', ...Object.values(DM.chars || {}).map((x) => String(x.profile?.group || '').trim()).filter(Boolean)])].map((g) => `<button type="button" class="chip" data-cfg="${esc(g)}" aria-pressed="${(pf.group || '') === g}">${CL_ICON[g] || '📁'} ${esc(g)}</button>`).join('')}<button type="button" class="chip" data-cfg="" aria-pressed="${!pf.group}">อัตโนมัติ</button></div>
        <label class="f">หรือพิมพ์หมวดเอง<input id="cfgrp" type="text" maxlength="40" value="${esc(pf.group || '')}" placeholder="เช่น Gen X or Z"></label></section>
      <section class="card cl-sec"><h3>ชุดประจำตัว</h3><span class="muted">ล็อกไว้ ระบบแนบประโยคนี้ในทุกพรอมต์ภาพช็อตของตัวละครนี้ ช่วยกันเสื้อผ้าเพี้ยนข้ามช็อต</span>
        <label class="f">ภาษาไทย<textarea id="cfout" rows="2" maxlength="200" placeholder="เช่น เสื้อแขนกุดสีน้ำเงินกรมท่า ผ้าคาดเอวสีน้ำตาล กางเกงสะดอสีดำ รองเท้าแตะหนัง">${esc(pf.outfit || '')}</textarea></label>
        <label class="f">ภาษาอังกฤษ (ใช้ในพรอมต์)<textarea id="cfen" rows="2" maxlength="300" placeholder="กดแปลอัตโนมัติ หรือพิมพ์เอง">${esc(pf.outfitEn || '')}</textarea></label>
        <button type="button" class="btn ghost sm" id="cftr">แปลเป็นอังกฤษ</button></section>
      <section class="card cl-sec"><h3>ของติดตัว</h3><span class="muted">เลือกได้สูงสุด 6 ชิ้นจากคลังสินค้า · AI เขียนเรื่องจะรู้ว่าตัวละครนี้มีของอะไร</span>
        ${props.length ? `<div class="chips">${props.map((p) => `<button type="button" class="chip" data-cfp="${esc(p.slug)}" aria-pressed="${pf.props.includes(p.slug)}">${esc(p.title || p.slug)}</button>`).join('')}</div>` : '<span class="muted">ยังไม่มีของในคลัง · <a href="#prompts?tab=prop">เพิ่มที่แท็บสินค้า</a></span>'}</section>
      <section class="card cl-sec"><h3>นิสัยและวิธีพูด</h3><span class="muted">ส่งให้ AI เขียนเรื่องและเขียนบททุกครั้ง ตัวละครจะพูดเป็นแบบเดิมทุกตอน</span>
        <label class="f">นิสัย<textarea id="cftr2" rows="2" maxlength="300" placeholder="เช่น แข็งแกร่ง อดทน รักลูก โกรธยากแต่เด็ดขาด">${esc(pf.traits || '')}</textarea></label>
        <label class="f">วิธีพูด<input id="cfsp" type="text" maxlength="200" value="${esc(pf.speech || '')}" placeholder="เช่น พูดสั้น ห้วน สำเนียงใต้ เรียกลูกว่า ไอ้หนู"></label>
        <label class="f">เป้าหมาย<input id="cfgo" type="text" maxlength="200" value="${esc(pf.goal || '')}" placeholder="เช่น ปกป้องลูกชายและหมู่บ้าน"></label></section>
      ${SCV?.enabled ? `<section class="card cl-sec"><h3>🎙️ เสียงประจำตัว</h3><span class="muted">ตั้งที่เดียว ใช้กับทุกบท ทุกเรื่องที่มีตัวละครนี้ · เปลี่ยนภายหลังได้ บรรทัดที่ใช้เสียงเก่าจะขึ้นให้สร้างใหม่ (กด 🔊 สร้างเสียง ทั้ง EP ทีเดียว)</span>
        <select id="cfvo"><option value="">— ยังไม่เลือกเสียง —</option>${pf.voiceId && !scVoiceList(pf.voiceId).some((v) => v.id === pf.voiceId) ? `<option value="${esc(pf.voiceId)}" selected>${esc(pf.voiceName || pf.voiceId)} (เสียงเดิม)</option>` : ''}${scVoiceList(pf.voiceId).map((v) => `<option value="${v.id}"${pf.voiceId === v.id ? ' selected' : ''}>${esc(scVName(v))}</option>`).join('')}</select>
        ${pf.voiceId && !(SCV.voices || []).some((v) => v.id === pf.voiceId) ? `<span style="font-size:13px;color:#c80">เสียงที่ตั้งไว้ (${esc(pf.voiceName || pf.voiceId)}) ไม่อยู่ในบัญชีแล้ว · ยังเก็บไว้ไม่ลบ · เลือกใหม่ถ้าต้องการ</span>` : ''}
        <button type="button" class="btn ghost sm" id="cfvt">▶ ลองเสียงไทย</button>
        ${scFree() ? '' : `<details class="pm-fold" id="cflib"${CLV.open ? ' open' : ''}><summary><b>🔎 เพิ่มเสียงจากคลังเสียงไทย (ElevenLabs)</b></summary>
          <div class="chips" style="margin:8px 0">${[['', 'ทั้งหมด'], ['female', 'หญิง'], ['male', 'ชาย']].map(([k, t]) => `<button type="button" class="chip" data-cflg="${k}" aria-pressed="${CLV.gender === k}">${t}</button>`).join('')}</div>
          ${CLV.busy ? '<span class="muted">กำลังโหลด…</span>' : (CLV.list || []).map((v, i) => { const has = (SCV.voices || []).some((x) => x.id === v.id); return `<div class="row between" style="gap:6px;padding:6px 0;border-top:1px solid var(--line)"><span style="font-size:13px;min-width:0"><b>${esc(v.name)}</b> <span class="muted">${v.gender === 'male' ? 'ชาย' : v.gender === 'female' ? 'หญิง' : ''}${v.age ? ` · ${{ young: 'หนุ่มสาว', middle_aged: 'วัยกลางคน', 'middle-aged': 'วัยกลางคน', old: 'สูงวัย' }[v.age] || v.age}` : ''}</span>${v.desc ? `<br><span class="muted">${esc(v.desc.slice(0, 90))}</span>` : ''}</span><span style="display:flex;gap:4px;flex-shrink:0"><button type="button" class="btn ghost sm" data-cflp="${i}">▶</button>${has ? '<span class="muted" style="font-size:12px;align-self:center">มีแล้ว</span>' : `<button type="button" class="btn ghost sm" data-cfla="${i}">+ เพิ่ม</button>`}</span></div>`; }).join('')}
          ${CLV.more && !CLV.busy ? '<button type="button" class="btn ghost sm" id="cflmore">ดูเพิ่ม</button>' : ''}
          <span class="muted" style="font-size:12px">เพิ่มแล้วเสียงจะเข้า "เสียงของฉัน" ในบัญชี · ยังไม่เปลี่ยนเสียงตัวละครจนกว่าจะเลือกแล้วกดบันทึกโปรไฟล์</span></details>`}</section>` : ''}
      <div class="cl-save"><button type="button" class="btn" id="cfsave">บันทึกโปรไฟล์</button></div>`;
    // จำค่าที่กรอกค้างไว้ก่อนวาดหน้าใหม่ (ยังไม่บันทึกลงเซิร์ฟเวอร์)
    const keep = () => { c.name = $('#cfnm').value; pf.group = $('#cfgrp')?.value ?? pf.group; Object.assign(pf, { outfit: $('#cfout').value, outfitEn: $('#cfen').value, traits: $('#cftr2').value, speech: $('#cfsp').value, goal: $('#cfgo').value });
      if (pf.kind === 'animal') Object.assign(pf, { species: $('#cfspc')?.value ?? pf.species, breed: $('#cfbrd')?.value ?? pf.breed, age: $('#cfage')?.value ?? pf.age });
      const vo = $('#cfvo'); if (vo) { pf.voiceId = vo.value; pf.voiceName = vo.value ? vo.selectedOptions[0].textContent.replace(/ \((โคลน|ออกแบบเอง|ค่าเริ่มต้น|เสียงเดิม)\)$/, '') : ''; } };
    app.querySelectorAll('[data-cfk]').forEach((b) => b.onclick = () => { keep(); pf.kind = b.dataset.cfk; draw(); });
    app.querySelectorAll('[data-cfg]').forEach((b) => b.onclick = () => { keep(); pf.group = b.dataset.cfg; draw(); });
    const loadL = async (more) => { keep(); CLV.busy = !more; if (!more) { CLV.list = null; CLV.page = 0; } draw();
      try { const x = await api(`api/script-voice/library?gender=${CLV.gender}&page=${CLV.page}`); CLV.list = [...(more ? CLV.list || [] : []), ...x.voices]; CLV.more = x.more; } catch (er) { toast(er.message); CLV.list = CLV.list || []; }
      CLV.busy = false; keep(); draw(); };
    const cl = $('#cflib'); if (cl) cl.ontoggle = () => { CLV.open = cl.open; if (cl.open && !CLV.list && !CLV.busy) loadL(); };
    app.querySelectorAll('[data-cflg]').forEach((b) => b.onclick = () => { CLV.gender = b.dataset.cflg; loadL(); });
    const clm = $('#cflmore'); if (clm) clm.onclick = () => { CLV.page++; loadL(true); };
    app.querySelectorAll('[data-cflp]').forEach((b) => b.onclick = () => { const v = CLV.list[Number(b.dataset.cflp)]; if (!v?.preview) return toast('เสียงนี้ไม่มีตัวอย่าง'); new Audio(v.preview).play().catch(() => toast('เล่นเสียงไม่ได้')); });
    app.querySelectorAll('[data-cfla]').forEach((b) => b.onclick = async () => { const v = CLV.list[Number(b.dataset.cfla)]; b.disabled = true; b.textContent = '…';
      try { await api('api/script-voice/library/add', { method: 'POST', body: { owner: v.owner, id: v.id, name: v.name } }); keep(); SCV = null; await scVoiceInit(); draw(); toast(`เพิ่มเสียง ${v.name} แล้ว · เลือกในรายการด้านบน แล้วกดบันทึกโปรไฟล์`); }
      catch (er) { toast(er.message); b.disabled = false; b.textContent = '+ เพิ่ม'; } });
    app.querySelectorAll('[data-cfp]').forEach((b) => b.onclick = () => { const k = b.dataset.cfp; const on = pf.props.includes(k);
      if (!on && pf.props.length >= 6) return toast('เลือกได้สูงสุด 6 ชิ้น'); pf.props = on ? pf.props.filter((x) => x !== k) : [...pf.props, k]; b.setAttribute('aria-pressed', String(!on)); });
    const vt = $('#cfvt'); if (vt) vt.onclick = async () => { const id = $('#cfvo').value; if (!id) return toast('เลือกเสียงก่อน'); vt.disabled = true; vt.textContent = '…';
      try { const x = await api('api/script-voice/sample', { method: 'POST', body: { voiceId: id } }); new Audio(x.url).play().catch(() => toast('เล่นเสียงไม่ได้')); } catch (er) { toast(er.message); } vt.disabled = false; vt.textContent = '▶ ลองเสียงไทย'; };
    $('#cftr').onclick = async (e) => { const b = e.currentTarget; const t = $('#cfout').value.trim(); if (!t) return toast('พิมพ์ชุดภาษาไทยก่อน');
      b.disabled = true; b.textContent = 'กำลังแปล…'; try { $('#cfen').value = (await api('api/prompts/outfit-en', { method: 'POST', body: { text: t } })).text; } catch (er) { toast(er.message); } b.disabled = false; b.textContent = 'แปลเป็นอังกฤษ'; };
    $('#cfsave').onclick = async (e) => { const b = e.currentTarget; b.disabled = true;
      const vo = $('#cfvo'); const vbody = vo ? { voiceId: vo.value, voiceName: vo.value ? vo.selectedOptions[0].textContent.replace(/ \((โคลน|ออกแบบเอง|ค่าเริ่มต้น|เสียงเดิม)\)$/, '') : '' } : {};
      const ani = pf.kind === 'animal' ? { species: $('#cfspc')?.value || '', breed: $('#cfbrd')?.value || '', age: $('#cfage')?.value || '' } : {};
      const body = { kind: pf.kind === 'animal' ? 'animal' : 'person', ...ani, group: ($('#cfgrp')?.value || '').trim(), name: $('#cfnm').value.trim(), outfit: $('#cfout').value, outfitEn: $('#cfen').value, props: pf.props, traits: $('#cftr2').value, speech: $('#cfsp').value, goal: $('#cfgo').value, ...vbody };
      try { const r = await api(`api/drama/chars/${slug}/profile`, { method: 'PUT', body }); DM.chars[slug] = r.char; toast('บันทึกโปรไฟล์แล้ว'); } catch (er) { toast(er.message); } b.disabled = false; };
  };
  draw();
}
function promptsView(qs) {
  // โหลดสิทธิ์แอดมินก่อน เพื่อให้แท็บ 🖥️ ComfyUI ขึ้นตั้งแต่เปิด Prompt Studio
  if (!SCV) return scVoiceInit().then(() => promptsView(qs));
  if (qs === '__home') qs = SCV?.admin ? 'tab=board' : ''; // หน้าแรก Studio: แอดมิน = บอร์ดผลิต
  const q = new URLSearchParams(qs || ''); PS.tab = q.get('tab') || 'scene';
  if (PS.tab === 'board') return boardView().catch((e) => toast(e.message));
  if (PS.tab === 'lib') return plibView(q).catch((e) => toast(e.message));
  if (PS.tab === 'story') return storyView().catch((e) => toast(e.message));
  if (PS.tab === 'comfy') return comfyView().catch((e) => toast(e.message));
  if (PS.tab === 'img') return imgView().catch((e) => toast(e.message));
  if (PS.tab === 'video') return videoHub().catch((e) => toast(e.message));
  if (PS.tab === 'works') return doneWorksView().catch((e) => toast(e.message));
  if (PS.tab === 'avatar') return avrView().catch((e) => toast(e.message));
  if (PS.tab === 'trend') return trendView().catch((e) => toast(e.message));
  if (PS.tab === 'tstory') return tstoryView().catch((e) => toast(e.message));
  if (PS.tab === 'promo' || PS.tab === 'chat') return promoView(PS.tab).catch((e) => toast(e.message));
  if (PS.tab === 'prop') return propView(q).catch((e) => toast(e.message));
  if (PS.tab === 'script') return (q.get('id') ? scriptEdit(q.get('id'), q.get('ep'), q.get('sc'), q.get('sub')) : scriptList()).catch((e) => toast(e.message));
  if (PS.tab === 'char' && SCV?.admin) return charLibView(q).catch((e) => toast(e.message));
  if (PS.tab === 'locang' && SCV?.admin) return locAngView().catch((e) => toast(e.message));
  if (PS.tab === 'char') { PS_TOCHAR = true; PS.tab = 'scene'; return go('avatars?from=prompts'); }
  const r = PS.res;
  const chips = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button type="button" class="chip" data-ps="${k}" data-v="${v}" aria-pressed="${PS[k] === v}">${l}</button>`).join('')}</div>`;
  const items = r ? psItems(r) : [];
  app.innerHTML = `${topbar('Studio', 'home')}<main>
    ${PS_TABS('scene')}
    <div class="grid2"><button type="button" class="card opt" data-mode="image" aria-pressed="${PS.mode === 'image'}"><b>🖼️ สร้างจากภาพอ้างอิง</b><span class="muted">อัปภาพฉาก AI แกะเป็นพรอมต์</span></button><button type="button" class="card opt" data-mode="write" aria-pressed="${PS.mode === 'write'}"><b>✍️ สร้างโดยเขียนเอง</b><span class="muted">เลือกสถานที่ บรรยากาศ แสง มุมกล้อง</span></button></div>
    ${PS.mode === 'write' ? psWriteForm() : `<label class="card refup" for="psf" style="flex-direction:row;align-items:center;gap:12px;cursor:pointer;border-style:dashed">
      ${PS.url ? `<img src="${PS.url}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:12px">` : '<span style="font-size:26px">🖼️</span>'}
      <span style="flex:1"><b>${PS.file ? esc(PS.file.name) : 'เลือกภาพฉาก'}</b><br><span class="muted" style="font-size:13px">jpg / png ไม่เกิน 15MB</span></span></label>
    <input id="psf" type="file" accept="image/*" hidden>
    <section style="display:flex;flex-direction:column;gap:8px"><h2>วัตถุประสงค์</h2>${chips('purpose', PS_PUR)}</section>
    ${PS.purpose === 'toon' ? `<section style="display:flex;flex-direction:column;gap:8px"><h2>แนวภาพปลายทาง</h2>${chips('target', PS_TGT)}</section>` : ''}`}
    <label class="f" for="psn">หมายเหตุถึง AI (ไม่บังคับ)<input id="psn" type="text" maxlength="300" value="${esc(PS.note)}" placeholder="${PS.mode === 'write' ? 'เช่น ให้มีเงาคนยืนอยู่ไกลๆ' : 'เช่น เน้นฉากกลางคืน ตัวละครหญิงคนซ้าย'}"></label>
    <button type="button" class="btn" id="psgo" ${PS.busy ? 'disabled' : ''}>${PS.busy ? (PS.mode === 'write' ? 'AI กำลังเขียนพรอมต์ฉาก… (5–15 วิ)' : 'AI กำลังแกะพรอมต์จากภาพ… (5–15 วิ)') : (PS.mode === 'write' ? 'สร้างพรอมต์ฉาก' : 'วิเคราะห์ภาพ')}</button>
    ${r ? `<section class="card" style="gap:10px">
      <div class="row between" style="flex-wrap:wrap;gap:6px"><b>${esc(r.scene_analysis.summary || 'ผลวิเคราะห์').slice(0, 90)}</b><span class="muted" style="font-size:12px">${esc(SCTYPE[r.scene_analysis.scene_type] || '')} · ${esc(r.technical.aspect_ratio)} · ${esc(r.scene_metadata.mode === 'write' ? 'เขียนเอง' : (PS_PUR.find(([v]) => v === r.scene_metadata.purpose) || [])[1] || '')}</span></div>
      <div class="chips">${[...(r.scene_analysis.environment ? [['analysis', 'Analysis']] : []), ['prompts', 'Prompts'], ...(r.production?.storyboard?.length ? [['production', 'Production']] : []), ['json', 'JSON']].map(([v, l]) => `<button type="button" class="chip" data-rt="${v}" aria-pressed="${PS.rtab === v}">${l}</button>`).join('')}</div>
      <div class="grid2"><button type="button" class="btn dark" id="pscall">📋 คัดลอกทั้งหมด</button><button type="button" class="btn dark" id="psjson">⬇️ ดาวน์โหลด JSON</button></div>
      <div class="grid2"><button type="button" class="btn ghost" id="pssave">📁 บันทึกลงโฟลเดอร์</button>${SCV?.admin ? '<button type="button" class="btn" id="psimg">สร้างภาพจากผลนี้</button>' : ''}</div>
      ${items.map(([l, v], i) => `<div class="card" style="padding:12px;gap:6px;background:var(--s2)"><div class="row between"><b style="font-size:14px">${esc(l)}</b>${PS.rtab === 'analysis' ? '' : `<button type="button" class="btn ghost sm" data-pc="${i}">คัดลอก</button>`}</div><div style="white-space:pre-wrap;font-size:13px;line-height:1.5;${PS.rtab === 'analysis' ? '' : 'font-family:ui-monospace,monospace;'}${PS.rtab === 'json' ? 'max-height:420px;overflow:auto;' : ''}">${esc(v)}</div></div>`).join('')}
    </section>` : ''}
  </main>${nav('profile')}`;
  app.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { PS.note = $('#psn').value; PS.mode = b.dataset.mode; promptsView(); });
  app.querySelectorAll('[data-wsel]').forEach((e) => e.onchange = () => { const k = e.dataset.wsel; PS.note = $('#psn').value; if (e.value === '__o') { PS.WO[k] = true; PS.W[k] = ''; } else { PS.WO[k] = false; PS.W[k] = e.value; } promptsView(); if (e.value === '__o') setTimeout(() => $(`#pw-${k}`)?.focus(), 30); });
  app.querySelectorAll('[data-wtx]').forEach((e) => e.oninput = () => { PS.W[e.dataset.wtx] = e.value; });
  app.querySelectorAll('[data-wch]').forEach((b) => b.onclick = () => { PS.note = $('#psn').value; PS.W[b.dataset.wch] = b.dataset.v; promptsView(); });
  const psf = $('#psf'); if (psf) psf.onchange = (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 15 * 1024 * 1024) return toast('ภาพใหญ่เกิน 15MB'); PS.file = f; if (PS.url) URL.revokeObjectURL(PS.url); PS.url = URL.createObjectURL(f); PS.note = $('#psn').value; promptsView(); };
  app.querySelectorAll('[data-ps]').forEach((b) => b.onclick = () => { PS.note = $('#psn').value; PS[b.dataset.ps] = b.dataset.v; promptsView(); });
  app.querySelectorAll('[data-rt]').forEach((b) => b.onclick = () => { PS.note = $('#psn').value; PS.rtab = b.dataset.rt; promptsView(); });
  app.querySelectorAll('[data-pc]').forEach((b) => b.onclick = () => copyTxt(items[Number(b.dataset.pc)][1]));
  const ca = $('#pscall'); if (ca) ca.onclick = () => copyTxt(items.map(([l, v]) => `## ${l}\n${v}`).join('\n\n'));
  const svb = $('#pssave'); if (svb) svb.onclick = () => plibSave('scene', (r.scene_analysis.summary || 'ฉาก').slice(0, 80), r);
  const pim = $('#psimg'); if (pim) pim.onclick = () => { if (igAddFrom('scene', (r.scene_analysis.summary || 'ฉาก').slice(0, 60), r)) { IG.ratio = IG_RATIO.some(([v]) => v === r.technical?.aspect_ratio) ? r.technical.aspect_ratio : IG.ratio; go('prompts?tab=img'); } };
  const dj = $('#psjson'); if (dj) dj.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' })); a.download = `scene-prompt-${Date.now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  $('#psgo').onclick = async () => {
    const wr = PS.mode === 'write';
    if (!wr && !PS.file) return toast('เลือกภาพฉากก่อน');
    if (wr && !PS.W.place) return toast('เลือกสถานที่ของฉากก่อน');
    PS.note = $('#psn').value; PS.busy = true; promptsView();
    try {
      const fd = new FormData();
      if (wr) { fd.append('mode', 'write'); fd.append('spec', JSON.stringify(PS.W)); } else { fd.append('src', PS.file); fd.append('purpose', PS.purpose); fd.append('target', PS.target); }
      fd.append('note', PS.note);
      const x = await api('api/prompts/scene', { method: 'POST', body: fd });
      PS.res = x.result; PS.rtab = 'prompts'; try { localStorage.setItem('mr_scene', JSON.stringify(x.result)); } catch {}
      toast(`${wr ? 'สร้างฉากเสร็จ' : 'วิเคราะห์เสร็จ'} · วันนี้เหลือ ${x.left} ครั้ง`);
    } catch (e) { toast(e.message); }
    PS.busy = false; if (location.hash.startsWith('#prompts')) promptsView();
  };
}
async function avatarsView(qs) { await loadAvatars(); drawAvatars(qs); }
// ฟอร์ม Prompt ตัวละคร (EN) — ค่าเก็บเป็นรหัส ระบบแปลงเป็นอังกฤษ
// รูปแบบภาพ: ข้อความตายตัว (ไม่ใช้ AI) ต่อท้ายพรอมต์หลัก
const CPG = [
  { id: 'sh', th: 'แผ่นรวมมุม', en: 'Reference sheet', subs: [
    ['sh_face', 'แผ่นรวมใบหน้าครบมุม (ตามตัวอย่าง)', 'FACE REFERENCE SHEET, ONE image, beauty close-up collage on a pure black background with thin white gutters. This is a face study: NO full-body shots, NO waist-up shots, every panel is tightly cropped on the head. Layout: left column of four small stacked panels, each a tight head-and-shoulders crop of the same face (front view, three-quarter view, side profile, back of the head showing the hair). Right: one LARGE main panel (about two thirds of the image) with an EXTREME CLOSE-UP of the face — the face fills the whole panel from the top of the forehead to the chin, eyes looking straight into the camera. Bottom row: four MACRO detail panels filling the frame — left eye, nose, lips, right eye. Identical face, hair, makeup and skin tone in every panel, soft beauty lighting, ultra-detailed realistic skin texture and pores, sharp focus, 85mm portrait lens look.'],
    ['sh_face9', 'แผ่นใบหน้าใกล้ล้วน 9 ช่อง', 'FACE CLOSE-UP SHEET, ONE image, a 3x3 grid on a pure black background with thin white gutters, every panel an EXTREME CLOSE-UP of the same face (face fills each panel, forehead to chin, no body): front, three-quarter left, three-quarter right, left profile, right profile, slight low angle, slight high angle, eyes closed, gentle smile. Identical face, hair, makeup and skin tone in every panel, soft beauty lighting, ultra-detailed realistic skin texture, sharp focus.'],
    ['sh_body', 'แผ่นรวมเต็มตัว 4 มุม + หน้าใกล้', 'Layout overrides the background: ONE image, a full-body character turnaround sheet on a plain light gray background: four full-body views side by side — front, three-quarter, side profile, back — plus one large face close-up panel. Same character, same outfit and proportions in every view, even studio lighting, clean panel borders.'],
    ['sh_expr', 'แผ่นรวมสีหน้า 6 แบบ', 'Layout overrides the background: ONE image, a facial expression sheet, 2 rows x 3 panels of head-and-shoulders close-ups of the same character on a plain background: neutral, big smile, laughing, sad, angry, surprised. Same face, hair and outfit in every panel, consistent lighting.'],
    ['dt_eye', 'ตาใกล้มาก (มาโคร)', 'Extreme macro close-up of one eye only: iris color and texture, eyelashes, eyeliner and eyebrow edge, ultra-detailed, shallow depth of field.'],
    ['dt_nose', 'จมูกใกล้มาก (มาโคร)', 'Extreme macro close-up of the nose only, natural skin texture and pores, soft beauty lighting.'],
    ['dt_lips', 'ปากใกล้มาก (มาโคร)', 'Extreme macro close-up of the lips only, lip color, gloss and texture, slightly parted, soft beauty lighting.'],
  ] },
  { id: 'cu', th: 'หน้าใกล้', en: 'Close-up', subs: [['cu_f', 'หน้าตรง', 'Close-up shot of the face, head and shoulders, facing the camera straight on, eye level.'], ['cu_l', 'เอียง 3/4 ซ้าย', 'Close-up shot of the face, head turned three-quarter to the left, eye level.'], ['cu_r', 'เอียง 3/4 ขวา', 'Close-up shot of the face, head turned three-quarter to the right, eye level.'], ['cu_s', 'ด้านข้าง', 'Close-up shot of the face in full side profile, eye level.'], ['cu_up', 'มุมเงยขึ้นเล็กน้อย', 'Close-up shot of the face, slightly low camera angle looking up at the character.'], ['cu_dn', 'มุมกดลงเล็กน้อย', 'Close-up shot of the face, slightly high camera angle looking down at the character.']] },
  { id: 'ub', th: 'ครึ่งตัว', en: 'Upper body', subs: [['ub_f', 'หน้าตรง', 'Upper-body shot from the waist up, facing the camera, eye level.'], ['ub_l', '3/4 ซ้าย', 'Upper-body shot from the waist up, body turned three-quarter to the left.'], ['ub_r', '3/4 ขวา', 'Upper-body shot from the waist up, body turned three-quarter to the right.'], ['ub_b', 'หันหลังเหลียวมอง', 'Upper-body shot, back turned to the camera, looking back over the shoulder at the camera.'], ['ub_sm', 'สีหน้า: ยิ้ม', 'Upper-body shot, facing the camera, big genuine smile.'], ['ub_sh', 'สีหน้า: ตกใจ', 'Upper-body shot, facing the camera, shocked expression, eyes wide, mouth open.'], ['ub_fe', 'สีหน้า: กลัว', 'Upper-body shot, facing the camera, frightened expression, tense shoulders.'], ['ub_an', 'สีหน้า: โกรธ', 'Upper-body shot, facing the camera, angry expression, furrowed brows.']] },
  { id: 'fb', th: 'เต็มตัว', en: 'Full body', subs: [['fb_f', 'ยืนหน้าตรง', 'Full-body shot from head to toe, standing, facing the camera.'], ['fb_s', 'ยืนด้านข้าง', 'Full-body shot from head to toe, standing in side profile.'], ['fb_b', 'หันหลัง', 'Full-body shot from head to toe, standing with the back to the camera.'], ['fb_w', 'เดิน', 'Full-body shot from head to toe, walking toward the camera, natural stride.'], ['fb_si', 'นั่ง', 'Full-body shot, sitting on a simple chair, whole body visible.']] },
  { id: 'ac', th: 'ท่าทาง/แอ็กชัน', en: 'Action', subs: [['ac_run', 'วิ่ง', 'Full-body action shot, running, dynamic pose, sense of motion.'], ['ac_pt', 'ชี้', 'Medium shot, pointing at something off-camera with one hand.'], ['ac_hold', 'ถือของ', 'Medium shot, holding a small object in both hands, looking at it.'], ['ac_duck', 'หมอบ/หลบ', 'Full-body shot, crouching low and taking cover, cautious pose.']] },
];
const CPS = Object.fromEntries(CPG.flatMap((g) => g.subs.map(([id, th, en]) => [id, { g, th, en }])));
const cpOut = (C) => {
  const base = C.result || ''; const ps = C.picks.filter((id) => CPS[id]);
  // แผ่นรวมมุม: ตัดคำ "ภาพเดี่ยว/พื้นหลังเรียบ" ของพรอมต์หลักออก ให้ข้อความเลย์เอาต์คุมแทน
  const b = (id) => {
    if (!id.startsWith('sh_')) return base;
    let t = base.replace(/single character, one image\.?\s*/i, 'single character. ').replace(/Plain neutral background, soft studio lighting, /i, '').replace(/same face and outfit in every image/i, 'same face and outfit in every panel');
    // แผ่นใบหน้า: ตัดส่วนสูง/รองเท้า/ชุดเต็มตัว ไม่ให้ AI วาดเต็มตัว เหลือแค่คอเสื้อ
    if (id.startsWith('sh_face')) t = t.replace(/,\s*(short|medium height|tall)\b/i, '').replace(/^Wearing:.*$/im, 'Clothing: only the neckline of a simple top is visible.');
    return t;
  };
  // แผ่นรวม: วางคำสั่งเลย์เอาต์ไว้ก่อนพรอมต์หลัก ให้โมเดลยึดการจัดช่อง/ระยะภาพก่อน
  const one = (id) => (id.startsWith('sh_') ? `${CPS[id].en}\n${b(id)}` : `${b(id)}\n${CPS[id].en}`);
  if (!ps.length) return base;
  if (ps.length === 1) return one(ps[0]);
  return ps.map((id, i) => `--- ภาพ ${i + 1}/${ps.length}: ${CPS[id].g.th} · ${CPS[id].th} ---\n${one(id)}`).join('\n\n');
};
let AVCP = { style: 'real', gender: 'woman', age: 30, eth: 'thai', body: 'fit', bust: 'auto', height: 'medium', skin: 'lighttan', vibe: 'calm', shot: 'sheet', views: ['front', 'left', 'right', 'back', 'closeup'], result: '', grp: 'sh', picks: ['sh_face'] };
function drawAvatars(qs) {
  const from = new URLSearchParams(qs || '').get('from');
  const r = AVOPT;
  AVD = AVD || { gender: 'female', age: '30', look: 'thai', hair: 'long', outfit: 'smart', body: 'normal', bg: 'studio', mood: 'smile', extra: '', cands: null, spec: null, tab: AVS.length ? 'list' : 'design' };
  if (PS_TOCHAR) { PS_TOCHAR = false; AVD.tab = 'cprompt'; }
  const back = from === 'prompts' ? 'prompts' : from === 'create' ? 'create' : from === 'film' ? 'film?new=1' : from === 'filmpart' && FPART ? (FPART.editN ? `film?id=${FPART.id}&editp=${FPART.editN}` : `film?id=${FPART.id}&addp=${FPART.E}`) : 'profile';
  const tabs = `<div class="chips"><button type="button" class="chip" data-tab="list" aria-pressed="${AVD.tab === 'list'}">อวตารของฉัน (${AVS.length})</button><button type="button" class="chip" data-tab="design" aria-pressed="${AVD.tab === 'design'}">ออกแบบใหม่</button><button type="button" class="chip" data-tab="upload" aria-pressed="${AVD.tab === 'upload'}">ใช้รูปตัวเอง</button><button type="button" class="chip" data-tab="cprompt" aria-pressed="${AVD.tab === 'cprompt'}">สร้าง Prompt ตัวละคร (EN)</button></div>`;
  let body = '';
  if (AVD.tab === 'list') {
    body = AVS.length ? `<div class="avgrid">${AVS.map((a) => `<div class="avcard"><img src="${a.img}" alt="" loading="lazy"><b>${esc(a.name)}</b>
        <span class="muted">${a.source === 'upload' ? 'รูปของฉัน' : 'ออกแบบ'} · ${esc(CAT0voice(a.voice))}</span>
        <div class="row" style="gap:6px"><button type="button" class="btn ghost sm" data-ren="${a.id}">แก้ชื่อ</button><button type="button" class="btn ghost sm" data-exp="${a.id}">ส่งออก</button><button type="button" class="btn ghost sm" data-del="${a.id}">ลบ</button></div></div>`).join('')}</div>
        ${from === 'create' ? '<a class="btn" href="#create">กลับไปสร้างวิดีโอ</a>' : '<a class="btn" href="#create?style=v_avatar">สร้างวิดีโออวตาร</a>'}`
      : '<section class="card"><b>ยังไม่มีอวตาร</b><span class="muted">กด "ออกแบบใหม่" หรือ "ใช้รูปตัวเอง"</span></section>';
  } else if (AVD.tab === 'cprompt') {
    const C = AVCP;
    const grp = (k, t, opts) => `<section style="display:flex;flex-direction:column;gap:8px"><h2>${t}</h2><div class="chips">${opts.map(([v, l]) => `<button type="button" class="chip" data-ck="${k}" data-v="${v}" aria-pressed="${C[k] === v}">${l}</button>`).join('')}</div></section>`;
    const inp = (k, t, ph) => `<label class="f" for="cp-${k}">${t}<input id="cp-${k}" data-cf="${k}" type="text" maxlength="120" value="${esc(C[k] || '')}" placeholder="${ph}"></label>`;
    // ดรอปดาวน์ + "อื่นๆ (พิมพ์เอง)"
    C.other = C.other || {};
    const sel = (k, t, opts, ph) => {
      const ids = opts.map(([v]) => v); const oth = C.other[k] || (C[k] && !ids.includes(C[k]));
      return `<label class="f" for="cs-${k}">${t}<select id="cs-${k}" data-cs="${k}"><option value="">— ไม่ระบุ —</option>${opts.map(([v, l]) => `<option value="${v}"${!oth && C[k] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}${ph ? `<option value="__o"${oth ? ' selected' : ''}>อื่นๆ (พิมพ์เอง)</option>` : ''}</select>${oth ? `<input id="cp-${k}" data-cf="${k}" type="text" maxlength="120" value="${esc(ids.includes(C[k]) ? '' : C[k] || '')}" placeholder="${ph}">` : ''}</label>`;
    };
    const X = r.cp || {};
    const VIBES = [['calm', 'นิ่ง สุขุม'], ['tough', 'ดุ แข็งแกร่ง'], ['mysterious', 'ลึกลับ'], ['cheerful', 'ร่าเริง'], ['warm', 'อบอุ่น ใจดี'], ['shy', 'ขี้อาย'], ['confident', 'มั่นใจ'], ['playful', 'ขี้เล่น'], ['cunning', 'เจ้าเล่ห์'], ['smart', 'ฉลาด ปัญญาชน'], ['cool', 'เท่ เก๋'], ['elegant', 'สง่า หรูหรา'], ['hyper', 'ไฮเปอร์'], ['cold', 'เย็นชา'], ['hot', 'ใจร้อน'], ['innocent', 'ใสซื่อ'], ['adventurous', 'ชอบผจญภัย'], ['nerdy', 'เนิร์ด']];
    body = `<section class="card"><b>สร้าง Prompt ตัวละคร (ภาษาอังกฤษ)</b><span class="muted">กรอกเป็นภาษาไทยได้ ระบบแปลเป็นอังกฤษให้ · ① สร้างพรอมต์หลัก (ลักษณะตัวละคร) ② เลือกมุมกล้อง/ท่าทาง ต่อท้ายทันที · ใช้กับ Google Flow / ทำชุดภาพเทรน LoRA หรือบันทึกเป็นตัวละคร</span></section>
      ${grp('style', 'สไตล์ภาพ', [['real', 'สมจริง'], ['cartoon3d', 'การ์ตูน 3D'], ['anime', 'อนิเมะ'], ['blocky', 'ตัวบล็อก'], ['y90', 'ปี 90'], ['game2d', 'เกม 2 มิติ']])}
      ${grp('gender', 'เพศ', [['man', 'ชาย'], ['woman', 'หญิง'], ['lgbtq', 'LGBTQ']])}
      <label class="f" for="cp-age">อายุ (ปี)<input id="cp-age" type="number" inputmode="numeric" min="1" max="90" value="${esc(String(C.age))}"></label>
      ${grp('eth', 'เชื้อชาติ', [['thai', 'ไทย'], ['chinese', 'จีน'], ['korean', 'เกาหลี'], ['indian', 'อินเดีย'], ['russian', 'รัสเซีย'], ['caucasian', 'ฝรั่ง'], ['monster', 'มอนสเตอร์']])}
      ${grp('body', 'รูปร่าง', [['slim', 'ผอม'], ['fit', 'สมส่วน'], ['muscular', 'ล่ำ'], ['chubby', 'ท้วม']])}
      ${C.gender === 'woman' && Number(C.age) >= 18 ? grp('bust', 'สัดส่วนหน้าอก', [['auto', 'ไม่ระบุ'], ['small', 'เล็ก'], ['medium', 'กลาง'], ['large', 'ใหญ่'], ['xl', 'ใหญ่มาก']]) : ''}
      ${grp('height', 'ส่วนสูง', [['short', 'เตี้ย'], ['medium', 'กลาง'], ['tall', 'สูง']])}
      ${grp('skin', 'สีผิว', [['fair', 'ขาว'], ['lighttan', 'สองสี'], ['tan', 'แทน'], ['dark', 'คล้ำ']])}
      <div class="grid2">${sel('hairStyle', 'ทรงผม', X.hairStyle || [], 'เช่น ผมสั้นรองทรง')}${sel('hairColor', 'สีผม', X.hairColor || [], 'เช่น ดำขลับ')}</div>
      <div class="grid2">${sel('face', 'หน้า', X.face || [], 'เช่น หน้ารูปไข่ คางเรียว')}${sel('eyes', 'ตา', X.eyes || [], 'เช่น ตาชั้นเดียว คม')}</div>
      <div class="grid2">${inp('brows', 'คิ้ว', 'เช่น คิ้วหนา')}${inp('mark', 'จุดเด่น', 'เช่น ไฝใต้ตาซ้าย')}</div>
      <div class="grid2">${inp('outfit', 'ชุด', 'เช่น เสื้อเชิ้ตขาว กางเกงสแล็ค')}${inp('colors', 'โทนสี', 'เช่น ขาว-กรมท่า')}</div>
      <div class="grid2">${inp('shoes', 'รองเท้า', 'เช่น รองเท้าหนังสีดำ')}${inp('accessories', 'ของติดตัว', 'เช่น นาฬิกา แว่นกรอบบาง')}</div>
      <div class="grid2">${sel('vibe', 'บุคลิก', VIBES, '')}${sel('expression', 'สีหน้า', X.expression || [], 'เช่น ยิ้มมุมปาก')}</div>
      <button type="button" class="btn" id="cpgo">${C.result ? 'สร้างพรอมต์หลักใหม่' : '① สร้างพรอมต์หลัก'}</button>
      ${C.result ? `<section class="card" style="gap:10px"><b>② เลือกรูปแบบภาพ (ต่อท้ายพรอมต์หลักทันที)</b>
        <div class="chips">${CPG.map((g) => { const n = g.subs.filter(([id]) => C.picks.includes(id)).length; return `<button type="button" class="chip" data-cg="${g.id}" aria-pressed="${C.grp === g.id}">${g.th}${n ? ` (${n})` : ''}</button>`; }).join('')}</div>
        ${(() => { const g = CPG.find((x) => x.id === C.grp) || CPG[0]; const all = g.subs.every(([id]) => C.picks.includes(id)); return `<div class="chips">${g.subs.map(([id, l]) => `<button type="button" class="chip" data-cp2="${id}" aria-pressed="${C.picks.includes(id)}">${l}</button>`).join('')}<button type="button" class="chip" data-cgall="${g.id}" aria-pressed="${all}">${all ? 'ไม่เลือกทั้งกลุ่ม' : 'เลือกทั้งกลุ่ม'}</button></div>`; })()}
        <div class="grid2"><button type="button" class="btn dark" id="cpset20">ชุดแนะนำ (ทุกมุม ${CPG.reduce((a, g) => a + g.subs.length, 0)} ภาพ)</button><button type="button" class="btn dark" id="cpclr">ล้างที่เลือก</button></div>
        <span class="muted" style="font-size:12px">เลือกแล้ว ${C.picks.length} ภาพ · 1 มุม = 1 พรอมต์ (พรอมต์หลัก + มุมกล้อง) ใช้สร้างภาพทีละภาพ</span></section>
      <section class="card" style="gap:8px"><b>Prompt ตัวละคร${C.picks.length > 1 ? ` (${C.picks.length} ภาพ)` : ''}</b><textarea id="cpout" rows="12" readonly style="font-family:ui-monospace,monospace;font-size:13px">${esc(cpOut(C))}</textarea>
        <div class="grid2"><button type="button" class="btn dark" id="cpcopy">📋 คัดลอก Prompt</button><button type="button" class="btn" id="cpsave">💾 บันทึกเป็นตัวละคร (${r.designPrice} ดาว)</button></div>
        <div class="grid2"><button type="button" class="btn dark" id="cpfold">📁 บันทึกพรอมต์ลงโฟลเดอร์ (ฟรี)</button>${SCV?.admin ? '<button type="button" class="btn" id="cpimg">สร้างภาพจากผลนี้</button>' : ''}</div>
        <span class="muted" style="font-size:12px">บันทึกเป็นตัวละคร = AI วาดภาพตัวละครจากพรอมต์นี้ 2 แบบให้เลือก แล้วเก็บไว้ใช้ซ้ำทุกฉาก/ทุกงาน</span></section>` : ''}`;
  } else if (AVD.tab === 'design' && AVD.cands) {
    body = `<h2>เลือก 1 แบบที่ชอบ</h2><div class="avgrid">${AVD.cands.map((c, i) => `<button type="button" class="avcard" data-pick="${i}" aria-pressed="${AVD.pick === i}"><img src="${c.url}" alt="ตัวเลือก ${i + 1}"></button>`).join('')}</div>
      <label class="f" for="avname">ตั้งชื่ออวตาร<input id="avname" type="text" maxlength="40" placeholder="เช่น น้องมิน พรีเซนเตอร์" value="${esc(AVD.name || '')}"></label>
      <div class="grid2"><button type="button" class="btn dark" id="redo">ออกแบบใหม่</button><button type="button" class="btn" id="save">บันทึกอวตาร</button></div>`;
  } else if (AVD.tab === 'design') {
    const minor = ['0', '3', '7', '15'].includes(AVD.age);
    if (minor && AVD.outfit === 'swim') AVD.outfit = 'casual';
    if (minor && ['fit', 'muscle', 'athletic'].includes(AVD.body)) AVD.body = 'normal';
    const ADULT = ['swim', 'bodycon', 'gown', 'crop', 'gymfit', 'satin'];
    if (minor && AVD.bg === 'bedroom') AVD.bg = 'studio';
    if (minor && ADULT.includes(AVD.outfit)) AVD.outfit = 'casual';
    if (minor) AVD.sexy = 'no';
    AVD.sexy = AVD.sexy || 'no';
    if (minor || AVD.gender !== 'female') AVD.bust = 'auto'; AVD.bust = AVD.bust || 'auto';
    const off = (k, v) => minor && ((k === 'outfit' && ADULT.includes(v)) || (k === 'bg' && v === 'bedroom') || k === 'sexy' && v === 'yes' || (k === 'body' && ['fit', 'muscle', 'athletic'].includes(v)));
    const grp = (k, t) => `<section style="display:flex;flex-direction:column;gap:8px"><h2>${t}</h2><div class="chips">${(r.options[k] || []).filter((v) => !off(k, v)).map((v) => `<button type="button" class="chip" data-ak="${k}" data-v="${v}" aria-pressed="${AVD[k] === v}">${esc(AV_LABEL[k]?.[v] || v)}</button>`).join('')}</div>${k === 'age' && minor ? '<span class="muted">อวตารเด็ก/วัยรุ่น: แต่งกายมิดชิดตามวัยเสมอ</span>' : ''}</section>`;
    body = `${r.ready ? '' : '<p class="muted">ระบบวิดีโออวตารกำลังตั้งค่า ออกแบบเก็บไว้ก่อนได้</p>'}
      <section style="display:flex;flex-direction:column;gap:8px"><h2>สไตล์ภาพ</h2><div class="chips">${[['real', 'เหมือนจริง'], ['anime', 'อนิเมะ'], ['3d', 'การ์ตูน 3D'], ['paint', 'ภาพวาด']].map(([k, l]) => `<button type="button" class="chip" data-ak="art" data-v="${k}" aria-pressed="${(AVD.art || 'real') === k}">${l}</button>`).join('')}</div>${/^film/.test(from || '') ? '<span class="muted">ตัวละครหนัง: เลือกสไตล์ให้ตรงกับสไตล์ภาพของเรื่อง · ใส่ชุด/ลักษณะเฉพาะในรายละเอียดเพิ่ม เช่น ชุดเจ้าสาว, ชุดนักธุรกิจหรู</span>' : ''}</section>
      ${grp('gender', 'เพศ')}${grp('age', 'ช่วงอายุ')}${grp('look', 'หน้าตา')}${grp('body', 'รูปร่าง')}${grp('hair', 'ทรงผม')}${grp('outfit', 'ชุด')}${minor || AVD.gender !== 'female' ? '' : grp('bust', 'สัดส่วนหน้าอก')}${minor ? '' : grp('sexy', 'ลุค')}${grp('bg', 'ฉากหลัง')}${grp('mood', 'สีหน้า')}
      <label class="f" for="extra">รายละเอียดเพิ่ม (ไม่บังคับ)<input id="extra" type="text" maxlength="200" placeholder="เช่น ใส่แว่นกรอบบาง ต่างหูมุก" value="${esc(AVD.extra)}"></label>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">ออกแบบ 1 ครั้ง ได้ 2 แบบให้เลือก</span><b class="num" style="font-size:22px">${ICON.star}${r.designPrice} ดาว</b></div>
        <span class="muted">ภาพคนเหมือนจริง (บุคคลสมมติ) · บันทึกแล้วใช้ได้ทุกงาน ไม่เสียดาวซ้ำ</span></section>
      <button type="button" class="btn" id="design">ออกแบบอวตาร</button>`;
  } else {
    const slot = (id, t, req) => `<label class="ref add" for="${id}" style="cursor:pointer;flex:1;min-width:0;height:auto;aspect-ratio:3/4;flex-direction:column;gap:4px;text-align:center;font-size:13px;background-size:cover;background-position:center" id="${id}l"><span class="sl-t">${t}<br><span class="muted">${req ? 'จำเป็น' : 'แนะนำ'}</span></span><input id="${id}" type="file" accept="image/*" hidden></label>`;
    body = `<section class="card"><b>ใช้รูปตัวเองเป็นอวตาร</b>
        <span class="muted">📸 ลงรูป 3 มุมได้อวตารคุณภาพดีที่สุด: <b>หน้าตรง</b> + <b>หันข้างซ้าย</b> + <b>หันข้างขวา</b> · เห็นหน้าชัด ไหล่ขึ้นไป แสงสว่าง ไม่ใส่แว่นดำ ไม่มีคนอื่นในรูป</span>
        <div class="row" style="gap:8px">${slot('upf', 'หน้าตรง', true)}${slot('upL', 'ข้างซ้าย', false)}${slot('upR', 'ข้างขวา', false)}</div>
        <span class="muted">หน้าตรงใช้ทำวิดีโอพูด · มุมข้างช่วยให้ AI จำหน้าได้แม่นเวลาเข้าฉากหนัง/คลิปมุมอื่น</span>
        <label class="f" for="upname">ชื่ออวตาร<input id="upname" type="text" maxlength="40" placeholder="เช่น พี่แม็ก"></label>
        <div class="chips"><button type="button" class="chip" data-ug="female" aria-pressed="${AVD.ug !== 'male'}">ผู้หญิง</button><button type="button" class="chip" data-ug="male" aria-pressed="${AVD.ug === 'male'}">ผู้ชาย</button></div>
                <label class="row" for="consent" style="gap:10px;align-items:flex-start"><input id="consent" type="checkbox"><span>ฉันยืนยันว่าเป็นรูปของฉันเอง หรือได้รับอนุญาตจากเจ้าของรูปให้ใช้สร้างวิดีโอ และจะไม่ใช้ปลอมเป็นผู้อื่น</span></label>
        <button type="button" class="btn" id="upgo">บันทึกอวตาร (ฟรี)</button></section>`;
  }
  app.innerHTML = from === 'prompts' && AVD.tab === 'cprompt' ? `${topbar('Prompt Studio', 'prompts')}<main>${PS_TABS('char')}${body}</main>${nav('profile')}` : `${topbar('อวตารของฉัน', back)}<main>${tabs}${body}</main>${nav('profile')}`;
  app.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { AVD.tab = b.dataset.tab; drawAvatars(qs); });
  // ฟอร์ม Prompt ตัวละคร
  const cpKeep = () => { app.querySelectorAll('[data-cf]').forEach((e) => { AVCP[e.dataset.cf] = e.value; }); const ag = $('#cp-age'); if (ag) AVCP.age = ag.value; };
  app.querySelectorAll('[data-cg]').forEach((b) => b.onclick = () => { AVCP.grp = b.dataset.cg; drawAvatars(qs); });
  app.querySelectorAll('[data-cp2]').forEach((b) => b.onclick = () => { const v = b.dataset.cp2; AVCP.picks = AVCP.picks.includes(v) ? AVCP.picks.filter((x) => x !== v) : [...AVCP.picks, v]; drawAvatars(qs); });
  app.querySelectorAll('[data-cgall]').forEach((b) => b.onclick = () => { const ids = CPG.find((g) => g.id === b.dataset.cgall).subs.map(([id]) => id); const all = ids.every((id) => AVCP.picks.includes(id)); AVCP.picks = all ? AVCP.picks.filter((x) => !ids.includes(x)) : [...AVCP.picks, ...ids.filter((id) => !AVCP.picks.includes(id))]; drawAvatars(qs); });
  const c20 = $('#cpset20'); if (c20) c20.onclick = () => { AVCP.picks = CPG.flatMap((g) => g.subs.map(([id]) => id)); drawAvatars(qs); };
  const ccl = $('#cpclr'); if (ccl) ccl.onclick = () => { AVCP.picks = []; drawAvatars(qs); };
  app.querySelectorAll('[data-cs]').forEach((e) => e.onchange = () => { cpKeep(); const k = e.dataset.cs; AVCP.other = AVCP.other || {}; if (e.value === '__o') { AVCP.other[k] = true; AVCP[k] = ''; } else { AVCP.other[k] = false; AVCP[k] = e.value || (k === 'vibe' ? 'calm' : ''); } AVCP.result = ''; drawAvatars(qs); if (e.value === '__o') setTimeout(() => $(`#cp-${k}`)?.focus(), 30); });
  app.querySelectorAll('[data-ck]').forEach((b) => b.onclick = () => { cpKeep(); AVCP[b.dataset.ck] = b.dataset.v; AVCP.result = ''; drawAvatars(qs); });
  app.querySelectorAll('[data-cv]').forEach((b) => b.onclick = () => { cpKeep(); const v = b.dataset.cv; AVCP.views = AVCP.views.includes(v) ? AVCP.views.filter((x) => x !== v) : [...AVCP.views, v]; if (!AVCP.views.length) AVCP.views = ['front']; AVCP.result = ''; drawAvatars(qs); });
  const ag0 = $('#cp-age'); if (ag0) ag0.onchange = () => { cpKeep(); drawAvatars(qs); };
  const cpFields = () => { const { result, other, ...f } = AVCP; return f; };
  const cpg = $('#cpgo'); if (cpg) cpg.onclick = async () => {
    cpKeep(); cpg.disabled = true; cpg.textContent = 'กำลังสร้าง Prompt… (แปลไทยเป็นอังกฤษ)';
    try { const x = await api('api/avatars/charprompt', { method: 'POST', body: { fields: cpFields() } }); AVCP.result = x.base || x.prompt; drawAvatars(qs); setTimeout(() => $('#cpout')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }
    catch (e) { toast(e.message); cpg.disabled = false; cpg.textContent = 'สร้าง Prompt'; }
  };
  const cpf = $('#cpfold'); if (cpf) cpf.onclick = () => { cpKeep(); const { result, other, ...fields } = AVCP;
    const gl = { man: 'ชาย', woman: 'หญิง', lgbtq: 'LGBTQ' }[fields.gender] || '';
    plibSave('char', `ตัวละคร ${gl} ${fields.age} ปี`, { fields, other, base: result, picks: AVCP.picks }); };
  // ส่งไปสร้างภาพ: บันทึกพรอมต์ลงโฟลเดอร์ "ตัวละคร" ให้อัตโนมัติ (ครั้งเดียวต่อผลลัพธ์) จะได้หาเจอทีหลังในทุกหน้า
  const cim = $('#cpimg'); if (cim) cim.onclick = async () => { cpKeep(); const gl = { man: 'ชาย', woman: 'หญิง', lgbtq: 'LGBTQ' }[AVCP.gender] || ''; const title = `ตัวละคร ${gl} ${AVCP.age || ''} ปี`.replace(/\s+/g, ' ');
    if (AVCP.plibFor !== AVCP.result) { try { await api('api/plib/items', { method: 'POST', body: { kind: 'char', title, data: { base: AVCP.result, picks: AVCP.picks }, folderName: 'คลังกลาง' } }); AVCP.plibFor = AVCP.result; toast('บันทึกพรอมต์ไว้ในโฟลเดอร์ "คลังกลาง" แล้ว'); } catch (e) { toast(`บันทึกพรอมต์ไม่สำเร็จ: ${e.message}`); } }
    if (igAddFrom('char', title, { base: AVCP.result, picks: AVCP.picks })) go('prompts?tab=img'); };
  const cpc = $('#cpcopy'); if (cpc) cpc.onclick = () => {
    const t = cpOut(AVCP);
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('คัดลอก Prompt แล้ว')).catch(() => { const o = $('#cpout'); o.select(); document.execCommand('copy'); toast('คัดลอก Prompt แล้ว'); });
    else { const o = $('#cpout'); o.select(); document.execCommand('copy'); toast('คัดลอก Prompt แล้ว'); }
  };
  const cps = $('#cpsave'); if (cps) cps.onclick = async () => {
    cpKeep(); cps.disabled = true; cps.textContent = 'AI กำลังวาดตัวละคร… (20–40 วิ)';
    try { const x = await api('api/avatars/design', { method: 'POST', body: { charFields: cpFields() } }); AVD.cands = x.cands; AVD.spec = x.spec; AVD.pick = 0; AVD.tab = 'design'; if (x.me) ME = x.me; CAT = null; drawAvatars(qs); }
    catch (e) { toast(e.message); cps.disabled = false; cps.textContent = 'บันทึกเป็นตัวละคร'; }
  };
  app.querySelectorAll('[data-ak]').forEach((b) => b.onclick = () => { const e = $('#extra'); if (e) AVD.extra = e.value; AVD[b.dataset.ak] = b.dataset.v; drawAvatars(qs); });
  app.querySelectorAll('[data-ug]').forEach((b) => b.onclick = () => { AVD.ug = b.dataset.ug; app.querySelectorAll('[data-ug]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
  app.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => { const n = $('#avname'); if (n) AVD.name = n.value; AVD.pick = Number(b.dataset.pick); drawAvatars(qs); });
  app.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้งเพื่อลบ'; return; }
    await api(`api/avatars/${b.dataset.del}`, { method: 'DELETE' }).catch((e) => toast(e.message)); avatarsView(qs);
  });
  // ส่งออกตัวละคร: ใส่บุคลิก/นิสัย แล้วดาวน์โหลด ZIP (ภาพทุกมุม + ตัวอย่างเสียง + สคริปต์ตัวละคร)
  app.querySelectorAll('[data-exp]').forEach((b) => b.onclick = () => {
    const a = AVS.find((x) => x.id === Number(b.dataset.exp)); const card = b.closest('.avcard');
    if (card.querySelector('.expbox')) return;
    const box = document.createElement('div'); box.className = 'expbox'; box.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:6px';
    box.innerHTML = `<label class="f" style="font-size:13px">บุคลิก / นิสัย (ใส่ในสคริปต์ตัวละคร)<textarea rows="3" maxlength="500" placeholder="เช่น ร่าเริง ขี้อาย พูดเร็ว จริงใจ">${esc(a.spec?.persona || '')}</textarea></label>
      <span class="muted" style="font-size:12px">ได้ไฟล์ ZIP: ภาพหน้าตรง + มุมข้าง + ตัวอย่างเสียง + สคริปต์ตัวละคร (ลักษณะ อายุ บุคลิก เสียง และพรอมต์ภาษาอังกฤษสำหรับ Google Flow)</span>
      <button type="button" class="btn sm" data-dl>⬇️ ดาวน์โหลดตัวละคร</button>
      <button type="button" class="btn ghost sm" data-cp>📋 คัดลอกสคริปต์ตัวละคร</button>`;
    card.appendChild(box);
    // โหลดสคริปต์ไว้ก่อน → กดคัดลอกได้ทันที (iPhone ต้องคัดลอกตอนแตะ ไม่งั้นถูกบล็อก)
    let cached = null; const ta = box.querySelector('textarea');
    api(`api/avatars/${a.id}/export?text=1`).then((r) => { cached = { text: r.text, persona: ta.value }; }).catch(() => {});
    box.querySelector('[data-cp]').onclick = async (e) => {
      if (cached && cached.persona === ta.value && navigator.clipboard) {
        navigator.clipboard.writeText(cached.text).then(() => toast('คัดลอกสคริปต์ตัวละครแล้ว')).catch(() => prompt('คัดลอกสคริปต์ตัวละคร', cached.text));
        return;
      }
      const bt = e.currentTarget; bt.disabled = true;
      try {
        await api(`api/avatars/${a.id}`, { method: 'PATCH', body: { name: a.name, persona: box.querySelector('textarea').value } });
        const { text } = await api(`api/avatars/${a.id}/export?text=1`); cached = { text, persona: ta.value };
        try { await navigator.clipboard.writeText(text); toast('คัดลอกสคริปต์ตัวละครแล้ว'); } catch { toast('บันทึกบุคลิกแล้ว แตะ "คัดลอก" อีกครั้ง'); }
      } catch (er) { toast(er.message); }
      bt.disabled = false;
    };
    box.querySelector('[data-dl]').onclick = async (e) => {
      const bt = e.currentTarget; bt.disabled = true; bt.textContent = 'กำลังเตรียมไฟล์… (ครั้งแรกสร้างตัวอย่างเสียง ~10 วิ)';
      try {
        await api(`api/avatars/${a.id}`, { method: 'PATCH', body: { name: a.name, persona: box.querySelector('textarea').value } });
        const r = await fetch(`api/avatars/${a.id}/export`, { credentials: 'same-origin' }); if (!r.ok) throw new Error('ส่งออกไม่สำเร็จ ลองใหม่');
        const blob = await r.blob(); const url = URL.createObjectURL(blob);
        const ln = document.createElement('a'); ln.href = url; ln.download = `${a.name || 'character'}.zip`; document.body.appendChild(ln); ln.click(); ln.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000); toast('ดาวน์โหลดตัวละครแล้ว');
      } catch (er) { toast(er.message); }
      bt.disabled = false; bt.textContent = '⬇️ ดาวน์โหลดตัวละคร';
    };
  });
  app.querySelectorAll('[data-ren]').forEach((b) => b.onclick = () => {
    const a = AVS.find((x) => x.id === Number(b.dataset.ren)); const card = b.closest('.avcard');
    card.querySelector('b').outerHTML = `<input type="text" maxlength="40" value="${esc(a.name)}" aria-label="ชื่ออวตาร">`;
    b.textContent = 'บันทึก'; b.onclick = async () => { await api(`api/avatars/${a.id}`, { method: 'PATCH', body: { name: card.querySelector('input').value } }).catch((e) => toast(e.message)); avatarsView(qs); };
  });
  const dz = $('#design'); if (dz) dz.onclick = async () => {
    AVD.extra = $('#extra').value; dz.disabled = true; dz.textContent = 'AI กำลังออกแบบ… (ประมาณ 20–40 วิ)';
    try { const x = await api('api/avatars/design', { method: 'POST', body: AVD }); AVD.cands = x.cands; AVD.spec = x.spec; AVD.pick = 0; if (x.me) ME = x.me; CAT = null; drawAvatars(qs); }
    catch (e) { toast(e.message); dz.disabled = false; dz.textContent = 'ออกแบบอวตาร'; }
  };
  const rd = $('#redo'); if (rd) rd.onclick = () => { AVD.cands = null; drawAvatars(qs); };
  const sv = $('#save'); if (sv) sv.onclick = async () => {
    sv.disabled = true;
    try { const a = await api('api/avatars', { method: 'POST', body: { cand: AVD.cands[AVD.pick || 0].name, name: $('#avname').value, spec: AVD.spec } }); AVD.cands = null; AVD.tab = 'list'; AVD.name = ''; if (D && D.style === 'v_avatar') D.avatarId = a.id; toast('บันทึกอวตารแล้ว'); if (from === 'create') return go('create'); if (from === 'film') { if (FD && a?.id && FD.cast.length < 6) FD.cast.push({ avatarId: a.id, name: a.name, role: '', desc: '', voice: a.voice }); AVS_LOADED = false; return go('film?new=1'); } if (from === 'filmpart' && FPART) { if (a?.id && FPART.cast.length < 6) FPART.cast.push({ avatarId: a.id, name: a.name, role: '', desc: '', voice: a.voice }); AVS_LOADED = false; return go((FPART.editN ? `film?id=${FPART.id}&editp=${FPART.editN}` : `film?id=${FPART.id}&addp=${FPART.E}`)); } avatarsView(qs); }
    catch (e) { toast(e.message); sv.disabled = false; }
  };
  let UPF = null; const UPS = {};
  const prev = (id, f) => { const l = $(`#${id}l`); if (l && f) { l.style.backgroundImage = `url(${URL.createObjectURL(f)})`; l.style.justifyContent = 'flex-end'; const t = l.querySelector('.sl-t'); t.innerHTML = `✓ ${t.firstChild.textContent}`; t.style.cssText = 'background:rgba(0,0,0,.6);color:#fff;border-radius:999px;padding:2px 10px;margin-bottom:6px;font-weight:600'; } };
  const uf = $('#upf'); if (uf) uf.onchange = (e) => { UPF = e.target.files[0] || null; prev('upf', UPF); };
  ['upL', 'upR'].forEach((id) => { const x = $(`#${id}`); if (x) x.onchange = (e) => { UPS[id] = e.target.files[0] || null; prev(id, UPS[id]); }; });
  const ug = $('#upgo'); if (ug) ug.onclick = async () => {
    if (!UPF) return toast('เลือกรูปหน้าตรงก่อน'); if (!$('#consent').checked) return toast('ติ๊กยืนยันสิทธิ์ในรูปก่อน');
    const fd = new FormData(); fd.append('photo', UPF); fd.append('name', $('#upname').value); fd.append('gender', AVD.ug === 'male' ? 'male' : 'female'); fd.append('consent', 'yes');
    ['upL', 'upR'].forEach((id) => UPS[id] && fd.append('side', UPS[id]));
    ug.disabled = true;
    try { const a = await api('api/avatars/upload', { method: 'POST', body: fd }); AVD.tab = 'list'; if (D && D.style === 'v_avatar') D.avatarId = a.id; toast('บันทึกอวตารแล้ว'); if (from === 'create') return go('create'); if (from === 'film') { if (FD && a?.id && FD.cast.length < 6) FD.cast.push({ avatarId: a.id, name: a.name, role: '', desc: '', voice: a.voice }); AVS_LOADED = false; return go('film?new=1'); } if (from === 'filmpart' && FPART) { if (a?.id && FPART.cast.length < 6) FPART.cast.push({ avatarId: a.id, name: a.name, role: '', desc: '', voice: a.voice }); AVS_LOADED = false; return go((FPART.editN ? `film?id=${FPART.id}&editp=${FPART.editN}` : `film?id=${FPART.id}&addp=${FPART.E}`)); } avatarsView(qs); }
    catch (e) { toast(e.message); ug.disabled = false; }
  };
}
const CAT0voice = (id) => { const v = (CAT?.video?.voices || []).find((x) => x.id === id); return v ? v.label : 'เสียงตามเพศ'; };

function brandView() {
  const b = ME.brand || {};
  const FONTS = ['Anuphan', 'Kanit', 'Prompt', 'Mitr', 'Sarabun', 'Chakra Petch'];
  app.innerHTML = `${topbar('ชุดแบรนด์', 'profile')}<main>
    <p class="muted">ใส่ครั้งเดียว ทุกภาพและคลิปจะใช้โลโก้ สี และช่องทางสั่งซื้อนี้ให้อัตโนมัติ</p>
    <section class="card"><div class="row" style="gap:12px">
      ${b.logo ? `<img class="logo-prev" src="api/logo/${esc(b.logo)}" alt="โลโก้ร้าน">` : '<div class="logo-prev" aria-hidden="true"></div>'}
      <label class="btn dark sm" for="logo" style="cursor:pointer">${b.logo ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}<input id="logo" type="file" accept="image/*" hidden></label></div>
      <span class="muted">PNG พื้นใส สวยที่สุด · ไม่เกิน 5MB</span></section>
    <section class="card">
      <label class="f" for="shopName">ชื่อร้าน / แบรนด์<input id="shopName" type="text" maxlength="60" value="${esc(b.shopName)}"></label>
      <label class="f" for="tagline">สโลแกน (ไม่บังคับ)<input id="tagline" type="text" maxlength="80" value="${esc(b.tagline)}"></label>
      <div class="grid2"><label class="f" for="color">สีหลัก<input id="color" type="color" value="${esc(b.color || '#C8F94A')}"></label>
        <label class="f" for="accent">สีรอง<input id="accent" type="color" value="${esc(b.accent || '#0B0C0F')}"></label></div>
      <label class="f" for="font">ฟอนต์บนภาพ<select id="font">${FONTS.map((f) => `<option ${f === (b.font || 'Anuphan') ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
    </section>
    <section class="card"><h2 style="font-size:16px">ช่องทางสั่งซื้อ</h2>
      <label class="f" for="line">LINE ร้าน (เช่น @chocobansuan)<input id="line" type="text" maxlength="60" value="${esc(b.line)}"></label>
      <label class="f" for="phone">เบอร์โทร<input id="phone" type="tel" maxlength="20" value="${esc(b.phone)}"></label>
      <label class="f" for="shopLink">ลิงก์ร้านออนไลน์<input id="shopLink" type="url" placeholder="https://" value="${esc(b.shopLink)}"></label>
      <label class="f" for="mapLink">ลิงก์แผนที่ร้าน<input id="mapLink" type="url" placeholder="https://" value="${esc(b.mapLink)}"></label>
    </section>
    <button type="button" class="btn" id="save">บันทึกชุดแบรนด์</button>
  </main>${nav('profile')}`;
  $('#logo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fd = new FormData(); fd.append('logo', f);
    try { ME = await api('api/profile/logo', { method: 'POST', body: fd }); toast('อัปโหลดโลโก้แล้ว'); brandView(); } catch (er) { toast(er.message); }
  };
  $('#save').onclick = async () => {
    const body = {}; ['shopName', 'tagline', 'color', 'accent', 'font', 'line', 'phone', 'shopLink', 'mapLink'].forEach((k) => { body[k] = $('#' + k).value; });
    try { ME = await api('api/profile/brand', { method: 'PUT', body }); toast('บันทึกแล้ว'); go('profile'); } catch (e) { toast(e.message); }
  };
}

function tagsView() {
  let tags = [...(ME.hashtags || [])];
  const draw = () => {
    app.innerHTML = `${topbar('แฮชแท็กประจำ', 'profile')}<main>
      <p class="muted">แท็กที่ใช้บ่อย บันทึกไว้ ตอนสร้างผลงานติ๊กเลือกได้เลย ไม่ต้องพิมพ์ใหม่</p>
      <div class="row"><input type="text" id="nt" placeholder="#แท็กใหม่" aria-label="แฮชแท็กใหม่"><button type="button" class="btn sm" id="add">เพิ่ม</button></div>
      <div class="chips">${tags.map((t, i) => `<button type="button" class="chip" data-i="${i}" aria-label="ลบ ${esc(t)}">${esc(t)} ✕</button>`).join('') || '<p class="muted">ยังไม่มีแท็ก</p>'}</div>
      <button type="button" class="btn" id="save">บันทึก (${tags.length} แท็ก)</button>
    </main>${nav('profile')}`;
    const add = () => {
      if (!$('#nt').value.trim()) return draw();
      $('#nt').value.split(/[\s,]+/).map((x) => x.trim().replace(/^#*/, '#')).filter((x) => x.length > 1 && !tags.includes(x)).forEach((x) => tags.push(x));
      draw();
    };
    $('#add').onclick = add;
    $('#nt').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) add(); };
    app.querySelectorAll('.chip[data-i]').forEach((b) => b.onclick = () => { tags.splice(Number(b.dataset.i), 1); draw(); });
    $('#save').onclick = async () => { $('#nt').value.split(/[\s,]+/).map((x) => x.trim().replace(/^#*/, '#')).filter((x) => x.length > 1 && !tags.includes(x)).forEach((x) => tags.push(x)); try { ME = await api('api/profile/hashtags', { method: 'PUT', body: { hashtags: tags } }); tags = [...(ME.hashtags || [])]; draw(); toast(`บันทึกแล้ว ${tags.length} แท็ก`); } catch (e) { toast(e.message); } };
  };
  draw();
}

// ---------- เติมดาว ----------
async function topupView() {
  app.innerHTML = `${topbar('เติมดาว', 'profile')}<main>${LOAD()}</main>${nav('profile')}`;
  const info = await api('api/topup/packages');
  if (!info.ready) { $('main').innerHTML = '<div class="soon card"><span class="badge b-warn">ยังไม่เปิด</span><h2>ระบบเติมดาวกำลังตั้งค่า</h2></div>'; return; }
  $('main').innerHTML = `<p class="muted">1 ดาว = 1 บาท · ดาวไม่มีวันหมดอายุ · ได้ใบเสร็จทุกครั้ง</p>
    <div class="grid2">${info.packages.map((p) => `<button type="button" class="card pk" data-p="${p.id}" style="text-align:left;cursor:pointer;color:var(--fg);${p.id === 'p300' ? 'border:2px solid var(--lime)' : ''}">
      <b class="num" style="font-size:22px">${num(p.stars)} ดาว</b><span class="num">฿${num(p.amount)}</span>
      <span class="muted" style="color:${p.bonus ? 'var(--lime)' : 'var(--muted)'};font-weight:600">${p.bonus ? `แถม ${p.bonus} ดาว` : ''}${p.label ? (p.bonus ? ' · ' : '') + p.label : ''}</span></button>`).join('')}</div>
    <p class="muted">${info.autoCheck ? 'ระบบตรวจสลิปอัตโนมัติ ดาวเข้าภายใน 1 นาที' : 'แอดมินตรวจสลิปและเติมดาวให้ (ปกติภายในวัน)'}</p>
    <div id="recent"></div>`;
  app.querySelectorAll('.pk').forEach((b) => b.onclick = () => payView(b.dataset.p).catch((e) => toast(e.message)));
  const { items } = await api('api/topups');
  if (items.length) $('#recent').innerHTML = `<h2 style="margin:8px 0">รายการล่าสุด</h2><div class="list">${items.slice(0, 5).map(topRow).join('')}</div>`;
}
const STATUS = { paid: ['สำเร็จ', 'b-ok'], review: ['รอแอดมินตรวจ', 'b-warn'], rejected: ['ไม่ผ่าน', 'b-warn'], pending: ['รอโอน', 'b-lime'] };
const topRow = (t) => `<div><span><b class="num">฿${num(t.amount)} · ${num(t.stars)} ดาว</b><br><span class="muted">${new Date(t.createdAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}${t.reason && t.status !== 'paid' ? ' · ' + esc(t.reason) : ''}</span></span>
  ${t.status === 'paid' ? `<a href="receipt/${t.id}" target="_blank" rel="noopener" class="badge b-ok" style="text-decoration:none">ใบเสร็จ</a>` : `<span class="badge ${STATUS[t.status]?.[1] || ''}">${STATUS[t.status]?.[0] || t.status}</span>`}</div>`;

async function payView(pkg) {
  const t = await api('api/topup', { method: 'POST', body: { package: pkg } });
  let timer;
  const draw = (msg, kind) => {
    app.innerHTML = `${topbar('โอนเงิน', 'topup')}<main>
      <section class="card" style="flex-direction:row;justify-content:space-between"><span><span class="muted">แพ็ก</span><br><b class="num" style="font-size:20px">${num(t.stars)} ดาว</b></span>
        <span style="text-align:right"><span class="muted">ยอดโอน</span><br><b class="num" style="font-size:20px">฿${num(t.amount)}.00</b></span></section>
      <section class="card" style="align-items:center;background:#fff;color:#111">
        <b style="background:#0E3A6B;color:#fff;align-self:stretch;text-align:center;border-radius:10px;padding:8px">PromptPay · ฿${num(t.amount)}.00</b>
        <img src="${t.qr}" alt="QR PromptPay ยอด ${t.amount} บาท" width="240" height="240" style="image-rendering:pixelated">
        <span style="font-size:14px">ผู้รับ: <b>${esc(t.payee || 'Mc Rich')}</b></span>
        <span id="cd" style="font-size:13px;color:#B3261E;font-weight:600"></span>
        <span style="font-size:12px;color:#555">กดค้างที่ QR เพื่อบันทึกรูป แล้วสแกนในแอปธนาคาร</span>
      </section>
      ${msg ? `<p role="alert" class="card" style="background:${kind === 'ok' ? 'var(--ok-bg)' : kind === 'warn' ? 'var(--warn-bg)' : 'var(--bad-bg)'};color:${kind === 'ok' ? 'var(--ok)' : kind === 'warn' ? 'var(--warn)' : 'var(--bad)'}">${esc(msg)}</p>` : ''}
      <label class="btn" for="slip" style="cursor:pointer" id="slipBtn">โอนแล้ว · แนบสลิป<input id="slip" type="file" accept="image/*" hidden></label>
      <button type="button" class="btn ghost" id="review">ตรวจไม่ผ่าน? ส่งให้แอดมินตรวจ</button>
      <p class="muted">ยอดต้องตรงกับ QR · สลิป 1 ใบใช้ได้ครั้งเดียว · โอนจากบัญชีชื่ออะไรก็ได้</p>
    </main>${nav('profile')}`;
    const exp = new Date(t.expiresAt).getTime();
    const tick = () => {
      const s = Math.max(0, Math.round((exp - Date.now()) / 1000));
      const el = $('#cd'); if (!el) return clearInterval(timer);
      el.textContent = s ? `QR หมดอายุใน ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : 'QR หมดอายุ (ถ้าโอนแล้ว แนบสลิปได้ภายใน 24 ชม.)';
    };
    clearInterval(timer); timer = setInterval(tick, 1000); tick();
    $('#slip').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      $('#slipBtn').textContent = 'กำลังตรวจสลิป…';
      const fd = new FormData(); fd.append('slip', f);
      try {
        const r = await api(`api/topup/${t.id}/slip`, { method: 'POST', body: fd });
        if (r.result === 'paid') { clearInterval(timer); if (r.me) ME = r.me; else ME = await api('api/me'); successView(r); return; }
        if (r.result === 'review') return draw(r.reason || 'ส่งให้แอดมินตรวจแล้ว เติมดาวให้ภายในวัน แจ้งผลทาง LINE', 'warn');
        draw(r.message || r.reason || 'ตรวจสลิปไม่ผ่าน', 'bad');
      } catch (er) { draw(er.message, 'bad'); }
    };
    $('#review').onclick = async () => {
      try { await api(`api/topup/${t.id}/review`, { method: 'POST', body: {} }); draw('ส่งให้แอดมินตรวจแล้ว เติมดาวให้ภายในวัน', 'warn'); } catch (er) { toast(er.message); }
    };
  };
  draw();
}
function successView(r) {
  app.innerHTML = `${topbar('เติมดาวสำเร็จ', 'profile')}<main>
    <section class="hero" style="align-items:center;text-align:center;gap:12px">
      ${ICON.star.replace('width="17" height="17"', 'width="56" height="56"')}
      <h1>+${num(r.stars)} ดาว</h1><p class="muted">ยอดคงเหลือ ${num(ME.stars)} ดาว · ใบเสร็จ ${esc(r.receiptNo || '')}</p>
      <a class="btn" href="#create">ไปสร้างผลงาน</a>
      <a class="btn dark" href="receipt/${r.id}" target="_blank" rel="noopener">ดูใบเสร็จ</a>
    </section></main>${nav('profile')}`;
}

// ---------- แอดมิน ----------
// ---------- หลังบ้านแอดมิน ----------
const ADMIN_TABS = [['dash', 'ภาพรวม'], ['costs', 'ต้นทุน-กำไร'], ['topups', 'เติมดาว'], ['users', 'ผู้ใช้'], ['works', 'ผลงาน'], ['prices', 'ราคา'], ['viral', 'ไวรัล'], ['trends', 'แนวงานฮิต'], ['legal', 'ผู้ให้บริการ']];
async function adminView(qs) {
  const params = new URLSearchParams(qs || '');
  const tab = ADMIN_TABS.some(([k]) => k === params.get('t')) ? params.get('t') : 'dash';
  app.innerHTML = `${topbar('หลังบ้านแอดมิน', 'profile')}<div class="chips" style="padding:12px 16px 0;overflow-x:auto;flex-wrap:nowrap">${ADMIN_TABS.map(([k, l]) => `<a class="chip" href="#admin?t=${k}" aria-pressed="${k === tab}" style="white-space:nowrap;text-decoration:none">${l}</a>`).join('')}</div>
    <main>${LOAD()}</main>${nav('profile')}`;
  if (tab === 'topups') return adminTopups();
  if (tab === 'users') return params.get('u') ? adminUser(params.get('u')) : adminUsers(params.get('q') || '', params.get('sort') || 'new');
  if (tab === 'works') return adminWorks(params.get('s') || 'failed');
  if (tab === 'prices') return adminPrices();
  if (tab === 'costs') return adminCosts(Number(params.get('d')) || 30);
  if (tab === 'trends') return adminTrends();
  if (tab === 'legal') return adminLegal();
  if (tab === 'viral') return adminViral();
  return adminDash();
}
const kpi = (label, val, sub = '') => `<div class="card" style="padding:12px;gap:2px"><span class="muted" style="font-size:12px">${label}</span><b class="num" style="font-size:22px">${val}</b>${sub ? `<span class="muted" style="font-size:12px">${sub}</span>` : ''}</div>`;
async function adminDash() {
  const d = await api('api/admin/stats');
  const max = Math.max(1, ...d.days.map((x) => x.baht));
  $('main').innerHTML = `
    ${d.works.ai_broke ? `<div class="card" style="border-color:var(--bad);background:var(--bad-bg)"><b style="color:var(--bad)">⛔ เครดิต Gemini หมด — ลูกค้าสร้างงานไม่ได้ (${d.works.ai_broke} งานใน 6 ชม.)</b><span>เติมเงินที่ ai.studio/projects โปรเจกต์ mc-rich-515413 แล้วตั้งเติมอัตโนมัติ</span></div>` : ''}
    ${d.works.stuck ? `<div class="card" style="border-color:var(--warn)"><b>⚠️ งานค้างเกิน 30 นาที ${d.works.stuck} ชิ้น</b><a href="#admin?t=works&s=working">ดูรายการ ›</a></div>` : ''}
    ${d.money.review ? `<a class="card" href="#admin?t=topups" style="text-decoration:none;color:inherit;border-color:var(--lime-text)"><b>สลิปรอตรวจ ${d.money.review} รายการ ›</b></a>` : ''}
    <h2>รายได้ (เติมดาว)</h2>
    <div class="grid2">${kpi('วันนี้', '฿' + num(d.money.today))}${kpi('เดือนนี้', '฿' + num(d.money.month))}${kpi('ทั้งหมด', '฿' + num(d.money.total), `ลูกค้าจ่ายเงิน ${num(d.money.payers)} คน`)}${kpi('ดาวค้างในระบบ', num(d.stars.outstanding), 'ดาวที่ลูกค้ายังไม่ได้ใช้')}</div>
    <section class="card"><b>14 วันล่าสุด</b>
      <div style="display:flex;align-items:flex-end;gap:4px;height:120px" role="img" aria-label="กราฟรายได้ 14 วัน">${d.days.map((x) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end" title="${x.d}: ฿${num(x.baht)} · ${x.works} งาน">
        <div style="width:100%;background:var(--lime);border-radius:4px 4px 0 0;height:${Math.max(2, Math.round(x.baht / max * 100))}%"></div></div>`).join('')}</div>
      <div class="row between muted" style="font-size:11px"><span>${d.days[0].d}</span><span>วันนี้</span></div></section>
    <h2>ดาว</h2>
    <div class="grid2">${kpi('ใช้วันนี้', num(d.stars.spent_today))}${kpi('ใช้เดือนนี้', num(d.stars.spent_month))}${kpi('แจกเดือนนี้', num(d.stars.given_month), 'สมัคร/ชวนเพื่อน/แอดมิน')}${kpi('แผนอัตโนมัติเปิดอยู่', num(d.extra.auto_on || 0), `คิวโพสต์ ${num(d.extra.sched || 0)}`)}</div>
    <h2>ผู้ใช้</h2>
    <div class="grid2">${kpi('ทั้งหมด', num(d.users.total), `ระงับ ${num(d.users.banned)}`)}${kpi('ใหม่วันนี้', num(d.users.today), `7 วัน ${num(d.users.week)}`)}${kpi('เข้าใช้ 7 วัน', num(d.users.active7))}${kpi('แชทน้องริชวันนี้', num(d.extra.chats_today || 0))}</div>
    <h2>ผลงาน</h2>
    <div class="grid2">${kpi('สร้างวันนี้', num(d.works.today), `คลิป ${num(d.works.video_today)}`)}${kpi('คิว / กำลังทำ', `${num(d.works.queued)} / ${num(d.works.working)}`, `รอตรวจซับ ${num(d.works.review)}`)}${kpi('สำเร็จ 24 ชม.', num(d.works.done24))}${kpi('ล้มเหลว 24 ชม.', num(d.works.failed24), '<a href="#admin?t=works">ดูสาเหตุ ›</a>')}</div>
    <h2>แนวยอดนิยม 30 วัน</h2>
    <div class="list">${d.styles.map((x) => `<div><span><b>${esc(x.style)}</b> <span class="muted">${x.kind === 'video' ? '🎬' : '🖼️'}</span><br><span class="muted">${num(x.n)} งาน · ${num(x.stars)} ดาว${x.failed ? ` · ล้มเหลว ${x.failed}` : ''}</span></span></div>`).join('') || '<div class="muted">ยังไม่มีข้อมูล</div>'}</div>`;
}
async function adminUsers(qv, sort) {
  const d = await api(`api/admin/users?q=${encodeURIComponent(qv)}&sort=${sort}`);
  $('main').innerHTML = `<form id="us" class="row" style="gap:8px"><input type="text" id="uq" value="${esc(qv)}" placeholder="ค้นหา รหัส MR… / ชื่อ / อีเมล" aria-label="ค้นหาผู้ใช้"><button class="btn sm" type="submit">ค้นหา</button></form>
    <div class="chips">${[['new', 'ใหม่สุด'], ['active', 'เข้าใช้ล่าสุด'], ['paid', 'จ่ายเยอะสุด'], ['stars', 'ดาวเยอะสุด']].map(([k, l]) => `<a class="chip" href="#admin?t=users&sort=${k}&q=${encodeURIComponent(qv)}" aria-pressed="${k === sort}" style="text-decoration:none">${l}</a>`).join('')}</div>
    <div class="list">${d.items.map((u) => `<a href="#admin?t=users&u=${u.id}" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit">
      ${u.avatar ? `<img src="${esc(u.avatar)}" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover">` : '<span style="width:40px;height:40px;border-radius:50%;background:var(--s2);display:inline-block"></span>'}
      <span style="flex:1;min-width:0"><b>${esc(u.name || '-')}</b> <span class="muted">${esc(u.id)}</span>${u.admin ? ' <span class="badge b-lime">แอดมิน</span>' : ''}${u.banned ? ' <span class="badge b-warn">ระงับ</span>' : ''}<br>
      <span class="muted">⭐${num(u.stars)} · ${num(u.works)} งาน · จ่าย ฿${num(u.paid)} · ${esc(u.providers)}</span></span><span aria-hidden="true">›</span></a>`).join('') || '<div class="muted">ไม่พบ</div>'}</div>`;
  $('#us').onsubmit = (e) => { e.preventDefault(); go(`admin?t=users&sort=${sort}&q=${encodeURIComponent($('#uq').value.trim())}`); };
}
async function adminUser(pid) {
  const d = await api('api/admin/users/' + encodeURIComponent(pid));
  const u = d.user;
  $('main').innerHTML = `<a href="#admin?t=users" style="font-size:14px">‹ รายชื่อผู้ใช้</a>
    <section class="card"><div class="row" style="gap:12px">${u.avatar ? `<img src="${esc(u.avatar)}" alt="" style="width:56px;height:56px;border-radius:50%;object-fit:cover">` : ''}
      <span><b style="font-size:18px">${esc(u.name || '-')}</b><br><span class="muted">${esc(u.id)} · ${esc(u.email || '')} · ${esc(u.providers)}</span></span></div>
      <span class="muted">สมัคร ${new Date(u.createdAt).toLocaleDateString('th-TH')} · เข้าล่าสุด ${new Date(u.lastLogin).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span>
      <div class="grid2">${kpi('ดาวคงเหลือ', num(u.stars))}${kpi('จ่ายแล้ว', '฿' + num(u.paid), `${num(u.works)} งาน`)}</div></section>
    <section class="card"><b>เพิ่ม / หักดาว</b>
      <div class="grid2"><label class="f" for="sd">จำนวน (ติดลบ = หัก)<input id="sd" type="number" step="1" placeholder="เช่น 50 หรือ -20"></label>
      <label class="f" for="sn">เหตุผล<input id="sn" type="text" maxlength="120" placeholder="ชดเชยงานเสีย / โปรโมชัน"></label></div>
      <button type="button" class="btn" id="sgo">บันทึก</button></section>
    ${u.admin ? '' : `<button type="button" class="btn ${u.banned ? '' : 'ghost'}" id="ban" style="width:100%">${u.banned ? 'ยกเลิกระงับบัญชี' : 'ระงับบัญชีนี้'}</button>`}
    <h2>ประวัติดาว</h2><div class="list">${d.ledger.map((x) => `<div><span><b>${esc(x.note || x.kind)}</b><br><span class="muted">${esc(x.kind)} · ${new Date(x.created_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</span></span>
      <b class="num" style="color:${x.delta >= 0 ? 'var(--ok)' : 'var(--bad)'}">${x.delta >= 0 ? '+' : '−'}${num(Math.abs(x.delta))}</b></div>`).join('') || '<div class="muted">ไม่มี</div>'}</div>
    <h2>ผลงานล่าสุด</h2><div class="list">${d.works.map((w) => `<div><span><b>${esc(w.title || w.style)}</b><br><span class="muted">#${w.id} · ${esc(w.style)} · ${w.cost} ดาว · ${new Date(w.created_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</span>${w.error ? `<br><span class="muted" style="color:var(--bad)">${esc(w.error)}</span>` : ''}</span>
      <span class="badge ${w.status === 'done' ? 'b-ok' : w.status === 'failed' ? 'b-warn' : 'b-lime'}">${esc(w.status)}</span></div>`).join('') || '<div class="muted">ไม่มี</div>'}</div>`;
  $('#sgo').onclick = async () => {
    const delta = Number($('#sd').value); const note = $('#sn').value.trim();
    if (!delta || !note) return toast('ใส่จำนวนและเหตุผล');
    if (!confirm(`${delta > 0 ? 'เพิ่ม' : 'หัก'} ${Math.abs(delta)} ดาว ให้ ${u.name}?`)) return;
    try { const r = await api(`api/admin/users/${u.id}/stars`, { method: 'POST', body: { delta, note } }); toast(`บันทึกแล้ว คงเหลือ ${num(r.stars)} ดาว`); adminUser(pid); } catch (e) { toast(e.message); }
  };
  const bb = $('#ban'); if (bb) bb.onclick = async () => {
    if (!confirm(u.banned ? 'ยกเลิกการระงับ?' : 'ระงับบัญชีนี้? ผู้ใช้จะใช้งานไม่ได้และแผนอัตโนมัติจะหยุด')) return;
    try { await api(`api/admin/users/${u.id}/ban`, { method: 'POST', body: { banned: !u.banned } }); toast('บันทึกแล้ว'); adminUser(pid); } catch (e) { toast(e.message); }
  };
}
async function adminWorks(st) {
  const d = await api('api/admin/works?status=' + st);
  $('main').innerHTML = `<div class="chips">${[['failed', 'ล้มเหลว'], ['working', 'กำลังทำ'], ['queued', 'รอคิว'], ['review', 'รอตรวจซับ'], ['done', 'สำเร็จ']].map(([k, l]) => `<a class="chip" href="#admin?t=works&s=${k}" aria-pressed="${k === st}" style="text-decoration:none">${l}</a>`).join('')}</div>
    ${st === 'failed' && d.errors.length ? `<section class="card"><b>สาเหตุที่พบบ่อย 7 วัน</b>${d.errors.map((x) => `<span class="muted">${num(x.n)}× ${esc(x.e || '(ไม่ระบุ)')}</span>`).join('')}</section>` : ''}
    <div class="list">${d.items.map((w) => `<a href="#admin?t=users&u=${esc(w.public_id)}" style="text-decoration:none;color:inherit;display:block"><b>#${w.id} ${esc(w.title || w.style)}</b><br>
      <span class="muted">${esc(w.name)} (${esc(w.public_id)}) · ${esc(w.style)} · ${w.cost} ดาว${w.status === 'failed' ? (w.refunded ? ' · คืนดาวแล้ว ✓' : w.cost ? ' · ยังไม่คืนดาว' : '') : ''}</span><br>
      <span class="muted">${new Date(w.created_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}${w.done_at ? ' → ' + new Date(w.done_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
      ${w.error ? `<br><span style="color:var(--bad);font-size:14px;overflow-wrap:anywhere">${esc(w.error)}</span>` : ''}${w.fail_detail ? `<br><span class="muted" style="font-size:12px;overflow-wrap:anywhere">สาเหตุจากระบบ: ${esc(w.fail_detail)}</span>` : ''}${w.cost_usd ? `<br><span class="muted" style="font-size:12px">ต้นทุน AI โดยประมาณ $${esc(w.cost_usd)} (~${Math.round(Number(w.cost_usd) * 35)} บาท)</span>` : ''}</a>`).join('') || '<div class="muted">ไม่มีรายการ</div>'}</div>`;
}
const thb = (n, d = 0) => `฿${Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
const tbl = (head, rows) => `<div style="overflow-x:auto"><table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">ยังไม่มีข้อมูล</td></tr>`}</tbody></table></div>`;
async function adminCosts(days) {
  const d = await api(`api/admin/costs?days=${days}`);
  if (!CAT) CAT = await api('api/create/catalog').catch(() => null);
  const T = { gemini: 'Gemini', fal: 'fal', heygen: 'HeyGen', elevenlabs: 'ElevenLabs', hostinger: 'Hostinger', domain: 'โดเมน', other: 'อื่นๆ' };
  const mx = Math.max(1, ...d.daily.map((x) => Math.max(x.stars * d.thbPerStar, x.usd * d.fx)));
  const aiTot = Math.max(1e-9, d.cost.aiThb);
  $('main').innerHTML = `
    <div class="chips">${[7, 30, 90].map((n) => `<a class="chip" href="#admin?t=costs&d=${n}" aria-pressed="${n === days}">${n} วัน</a>`).join('')}</div>
    <span class="muted" style="font-size:13px">${d.meterSince ? `เริ่มวัดต้นทุนจริงทุกครั้งที่เรียก AI ตั้งแต่ ${new Date(d.meterSince).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'ยังไม่มีการเรียก AI ที่วัดได้ — ตัวเลขต้นทุนจะเริ่มขึ้นหลังอัปเดตนี้'} · 1 ดาว ≈ ${thb(d.thbPerStar, 2)} (ราคาขายเฉลี่ยรวมโบนัส) · $1 = ${d.fx} บาท</span>
    <div class="grid2">
      ${kpi('รายได้ (มูลค่าดาวที่ลูกค้าใช้)', thb(d.revenue.earned), `${num(d.revenue.starsSpent)} ดาว`)}
      ${kpi('ต้นทุน AI ที่วัดได้', thb(d.cost.aiThb, 2), `${num(d.cost.calls)} ครั้ง`)}
      ${kpi('กำไรขั้นต้น', thb(d.revenue.earned - d.cost.aiThb), `อัตรากำไร ${pct(d.profit.margin)}`)}
      ${kpi('ค่าใช้จ่ายประจำ (VPS ฯลฯ)', thb(d.cost.fixedThb), 'จากที่บันทึกด้านล่าง')}
      ${kpi('กำไรสุทธิ', thb(d.profit.earned), 'รายได้ − AI − ค่าประจำ')}
      ${kpi('เงินเข้า (เติมดาว)', thb(d.revenue.cashIn), `${num(d.revenue.topups)} ครั้ง · ${num(d.revenue.starsSold)} ดาว`)}
      ${kpi('ดาวแจกฟรี', num(d.revenue.starsGiven), 'โบนัส/แนะนำเพื่อน/แอดมิน')}
      ${kpi('ดาวค้างในบัญชีลูกค้า', num(d.revenue.starsOutstanding), `≈ ${thb(d.revenue.starsOutstanding * d.thbPerStar)} ที่ต้องให้บริการ`)}
    </div>
    ${d.cost.failedWorks ? `<div class="card" style="padding:10px 12px"><b>งานล้มที่เสียค่า AI ไปแล้ว: ${thb(d.cost.failedThb, 2)}</b><span class="muted" style="font-size:13px">${d.cost.failedWorks} งาน (คืนดาวลูกค้าแล้ว แต่ผู้ให้บริการคิดเงินเรา)</span></div>` : ''}
    <h2>รายวัน (เขียว = รายได้ · แดง = ต้นทุน AI)</h2>
    <div class="card" style="padding:10px;gap:4px">${d.daily.slice(-31).map((x) => `<div style="display:grid;grid-template-columns:44px 1fr 92px;gap:6px;align-items:center;font-size:12px"><span class="muted">${x.d}</span>
      <span style="display:grid;gap:2px"><i style="display:block;height:6px;border-radius:3px;background:var(--ok,#5cb85c);width:${(x.stars * d.thbPerStar / mx) * 100}%"></i><i style="display:block;height:6px;border-radius:3px;background:var(--bad);width:${(x.usd * d.fx / mx) * 100}%"></i></span>
      <span class="num" style="text-align:right">${thb(x.stars * d.thbPerStar)} / ${thb(x.usd * d.fx, 1)}</span></div>`).join('')}</div>
    <h2>ต้นทุนแยกเครื่องมือ</h2>
    ${tbl(['เครื่องมือ', 'ต้นทุน', 'สัดส่วน', 'ครั้ง'], d.byProvider.map((r) => `<tr><td>${esc(r.label)}</td><td class="num">${thb(r.thb, 2)}</td><td>${pct(r.thb / aiTot)}</td><td class="num">${num(r.n)}</td></tr>`))}
    <h2>ต้นทุนแยกที่มา</h2>
    ${tbl(['ที่มา', 'ต้นทุน', 'สัดส่วน'], d.bySrc.map((r) => `<tr><td>${esc(r.cat)}</td><td class="num">${thb(r.thb, 2)}</td><td>${pct(r.thb / aiTot)}</td></tr>`))}
    <h2>โมเดลที่ใช้เงินมากสุด</h2>
    ${tbl(['โมเดล', 'ใช้', 'ต้นทุน'], d.byModel.map((r) => `<tr><td>${esc(r.model)}<br><span class="muted" style="font-size:11px">${esc(r.provider)} · ${esc(r.op)}</span></td><td class="num">${num(Math.round(r.units))} ${esc(r.unit)}</td><td class="num">${thb(r.thb, 2)}</td></tr>`))}
    <h2>ต่อแนวงาน: ดาวที่เก็บ vs ต้นทุนจริง vs ประมาณการเดิม</h2>
    ${tbl(['แนวงาน', 'งาน', 'ดาวเฉลี่ย', 'ต้นทุนจริง/งาน', 'ประมาณการเดิม', 'กำไร'], d.styles.map((r) => `<tr><td>${esc(styleName(r.style) || r.style)}<br><span class="muted" style="font-size:11px">${esc(r.kind)} · ${esc(r.tier || '')}</span></td><td class="num">${r.n}${r.measured < r.n ? `<br><span class="muted" style="font-size:11px">วัดแล้ว ${r.measured}</span>` : ''}</td><td class="num">${r.avgStars.toFixed(0)}</td><td class="num">${r.avgThb == null ? '–' : thb(r.avgThb, 2)}</td><td class="num">${r.estThb == null ? '–' : thb(r.estThb, 2)}</td><td style="color:${r.margin != null && r.margin < 0.3 ? 'var(--bad)' : 'inherit'}">${pct(r.margin)}</td></tr>`))}
    <h2>เงินที่จ่ายจริง vs ที่ระบบวัดได้ (ทั้งหมด)</h2>
    <span class="muted" style="font-size:13px">ส่วนต่าง = ค่าใช้จ่ายก่อนเริ่มวัด หรือราคาในตารางไม่ตรงบิล (ปรับได้ที่ "ตารางราคา") · Gemini บัญชีบิลเดียวกันใช้ร่วมกับ n8n</span>
    ${tbl(['เครื่องมือ', 'จ่ายจริง', 'วัดได้', `ใน ${days} วัน`], d.tools.filter((t) => t.paidAll || t.meterAll).map((t) => `<tr><td>${esc(t.label)}</td><td class="num">${thb(t.paidAll)}</td><td class="num">${t.meterAll == null ? '–' : thb(t.meterAll, 2)}</td><td class="num">${thb(t.paidRange)}</td></tr>`))}
    <h2>บันทึกเงินที่จ่ายให้เครื่องมือ</h2>
    <form id="payf" class="card" style="gap:8px">
      <div class="grid2"><label>วันที่<input type="date" name="paidOn" value="${new Date().toISOString().slice(0, 10)}"></label>
      <label>เครื่องมือ<select name="tool">${Object.entries(T).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      <label>จำนวน<input name="amount" inputmode="decimal" placeholder="600"></label>
      <label>สกุล<select name="currency"><option>THB</option><option>USD</option></select></label></div>
      <label>ประเภท<select name="kind"><option value="credit">เติมเครดิต (จ่ายตามใช้)</option><option value="fixed">ค่าบริการประจำ (VPS/แพ็กเกจรายเดือน)</option></select></label>
      <label>หมายเหตุ<input name="note" maxlength="120" placeholder="เช่น เติม AI Studio"></label>
      <button class="btn">บันทึก</button></form>
    <div class="list">${d.payments.map((p) => `<div><span><b>${esc(T[p.tool] || p.tool)} · ${p.currency === 'USD' ? `$${p.amount}` : thb(p.amount, 2)}</b><br><span class="muted">${new Date(p.paid_on).toLocaleDateString('th-TH')} · ${p.kind === 'fixed' ? 'ค่าประจำ' : 'เติมเครดิต'}${p.note ? ` · ${esc(p.note)}` : ''}</span></span><button type="button" class="btn ghost sm" data-pdel="${p.id}">ลบ</button></div>`).join('')}</div>
    <h2>ตารางราคา (USD) ที่ใช้คำนวณ</h2>
    <span class="muted" style="font-size:13px">ปรับให้ตรงบิลจริงได้ · ข้อความ: ต่อ 1 ล้าน token · ภาพ: ต่อภาพ · fal: ต่อวินาที · omniClip: ต่อคลิป</span>
    <textarea id="prj" rows="10" style="font-family:monospace;font-size:12px">${esc(JSON.stringify((await api('api/admin/costs/prices')).prices, null, 1))}</textarea>
    <div class="grid2"><button type="button" class="btn dark" id="prsave">บันทึกราคา</button><button type="button" class="btn ghost" id="prreset">คืนค่าเริ่มต้น</button></div>`;
  $('#payf').onsubmit = async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { await api('api/admin/costs/payments', { method: 'POST', body: f }); toast('บันทึกแล้ว'); adminCosts(days); } catch (x) { toast(x.message); } };
  app.querySelectorAll('[data-pdel]').forEach((b) => b.onclick = async () => { await api(`api/admin/costs/payments/${b.dataset.pdel}`, { method: 'DELETE' }); adminCosts(days); });
  $('#prsave').onclick = async () => { let o; try { o = JSON.parse($('#prj').value); } catch { return toast('รูปแบบไม่ถูกต้อง'); } try { await api('api/admin/costs/prices', { method: 'PUT', body: o }); toast('บันทึกราคาแล้ว'); } catch (x) { toast(x.message); } };
  $('#prreset').onclick = async () => { const { defaults } = await api('api/admin/costs/prices'); $('#prj').value = JSON.stringify(defaults, null, 1); toast('กด "บันทึกราคา" เพื่อยืนยัน'); };
}
async function adminPrices() {
  const d = await api('api/admin/prices');
  const p = d.prices, df = d.defaults;
  const inp = (id, v, def, label) => `<label class="f" for="${id}">${label}<input id="${id}" type="number" min="1" max="500" step="1" value="${v}"><span class="muted" style="font-size:12px">ค่าเดิม ${def}</span></label>`;
  $('main').innerHTML = `<section class="card"><b>ราคาภาพ (ดาว/ภาพ)</b><div class="grid2">${Object.keys(p.tiers).map((k) => inp('t_' + k, p.tiers[k], df.tiers[k], esc(d.labels.tiers[k] || k))).join('')}</div></section>
    <section class="card"><b>คลิปทั่วไป (ดาว/คลิป)</b><div class="grid2">${Object.keys(p.video).map((k) => inp('v_' + k, p.video[k], df.video[k], `${k} วินาที`)).join('')}${inp('pv', p.premiumVoice, df.premiumVoice, 'บวกเสียงพรีเมียม')}</div></section>
    <section class="card"><b>ละครสั้น (ดาว/เรื่อง)</b><div class="grid2">${Object.keys(p.drama).map((k) => inp('d_' + k, p.drama[k], df.drama[k], `${k} ฉาก`)).join('')}</div></section>
    ${p.series ? `<section class="card"><b>ซีรีส์แนวตั้ง (ดาว/ตอน)</b><div class="grid2">${Object.keys(p.series).map((k) => inp('sr_' + k, p.series[k], df.series[k], `${k} ฉาก`)).join('')}</div></section>` : ''}
    ${p.filmStd ? `<section class="card"><b>หนังสั้นแนวตั้ง (ดาว/ตอน)</b><span class="muted" style="font-size:12px">ต้นทุนต่อตอน 30 วิ (ประมาณ): มาตรฐาน ~$1.6 ≈ 56 บาท · คุณภาพสูง ~$3.8 ≈ 135 บาท · หนังโรง Seedance ~$5 ≈ 175 บาท (ผ่าน OpenRouter Flash · ผ่าน fal ~$13) (60 วิ และ 90 วิ คูณ 2 และ 3)</span><div class="grid2">${Object.keys(p.filmStd).map((k) => inp('fs_' + k, p.filmStd[k], df.filmStd[k], `มาตรฐาน ${k} วิ`)).join('')}${Object.keys(p.filmPro).map((k) => inp('fp_' + k, p.filmPro[k], df.filmPro[k], `คุณภาพสูง ${k} วิ`)).join('')}${Object.keys(p.filmCine || {}).map((k) => inp('fc_' + k, p.filmCine[k], df.filmCine?.[k] ?? p.filmCine[k], `หนังโรง ${k} วิ`)).join('')}</div></section>` : ''}
    ${p.avatar ? `<section class="card"><b>วิดีโออวตาร (ดาว/คลิป)</b><span class="muted" style="font-size:12px">ต้นทุน: มาตรฐาน (Kling) ~$0.84/นาที ≈ 30 บาท + ท่าทางฐาน ~15 บาท/อวตาร (ครั้งเดียว) · พรีเมียม (HeyGen) ~$3/นาที ≈ 105 บาท · ออกแบบภาพ ~2 บาท/ครั้ง</span><div class="grid2">${Object.keys(p.avatar).map((k) => inp('av_' + k, p.avatar[k], df.avatar[k], `มาตรฐาน ${k} วิ`)).join('')}${Object.keys(p.avatarPro || {}).map((k) => inp('avp_' + k, p.avatarPro[k], df.avatarPro[k], `พรีเมียม ${k} วิ`)).join('')}${inp('avd_std', p.avatarDesign.std, df.avatarDesign.std, 'ออกแบบอวตาร/ครั้ง')}</div></section>` : ''}
    ${p.motion ? `<section class="card"><b>คลิป AI ภาพเคลื่อนไหวจริง (ดาว/คลิป)</b><span class="muted" style="font-size:12px">ต้นทุน Omni Flash ราว $0.10/วิ (720p) ≈ 35 บาท/คลิป 10 วิ</span><div class="grid2">${inp('mo_std', p.motion.std, df.motion.std, '~10 วิ 720p')}</div></section>` : ''}
    <p class="muted" style="font-size:13px">มีผลทันทีกับงานใหม่ งานที่สั่งไปแล้วไม่เปลี่ยน · ราคาต้นทุน+80% คำนวณไว้แล้วในค่าเดิม</p>
    <div class="grid2"><button type="button" class="btn ghost" id="preset">คืนค่าเดิม</button><button type="button" class="btn" id="psave">บันทึกราคา</button></div>`;
  const val = (id) => Number($('#' + id).value);
  $('#psave').onclick = async () => {
    const body = { tiers: Object.fromEntries(Object.keys(p.tiers).map((k) => [k, val('t_' + k)])), video: Object.fromEntries(Object.keys(p.video).map((k) => [k, val('v_' + k)])),
      drama: Object.fromEntries(Object.keys(p.drama).map((k) => [k, val('d_' + k)])), premiumVoice: val('pv'),
      ...(p.series ? { series: Object.fromEntries(Object.keys(p.series).map((k) => [k, val('sr_' + k)])) } : {}), ...(p.motion ? { motion: { std: val('mo_std') } } : {}), ...(p.avatar ? { avatar: Object.fromEntries(Object.keys(p.avatar).map((k) => [k, val('av_' + k)])), avatarPro: Object.fromEntries(Object.keys(p.avatarPro || {}).map((k) => [k, val('avp_' + k)])), avatarDesign: { std: val('avd_std') } } : {}), ...(p.filmStd ? { filmStd: Object.fromEntries(Object.keys(p.filmStd).map((k) => [k, val('fs_' + k)])), filmPro: Object.fromEntries(Object.keys(p.filmPro).map((k) => [k, val('fp_' + k)])), ...(p.filmCine ? { filmCine: Object.fromEntries(Object.keys(p.filmCine).map((k) => [k, val('fc_' + k)])) } : {}) } : {}) };
    try { await api('api/admin/prices', { method: 'PUT', body }); CAT = null; toast('บันทึกราคาแล้ว'); adminPrices(); } catch (e) { toast(e.message); }
  };
  $('#preset').onclick = async () => { if (!confirm('คืนราคาทั้งหมดเป็นค่าเดิม?')) return; await api('api/admin/prices', { method: 'PUT', body: { reset: true } }); CAT = null; toast('คืนค่าแล้ว'); adminPrices(); };
}
async function adminTrends() {
  const d = await api('api/admin/trends');
  const row = (t) => `<section class="card" data-id="${t ? t.id : 'new'}">
    <div class="grid2"><label class="f">ชื่อ<input type="text" name="title" maxlength="60" value="${esc(t?.title || '')}"></label>
    <label class="f">รหัสแนว<input type="text" name="style" maxlength="40" value="${esc(t?.style || '')}" placeholder="v_mystery"></label>
    <label class="f">ประเภท<select name="kind"><option value="video" ${t?.kind !== 'image' ? 'selected' : ''}>คลิป</option><option value="image" ${t?.kind === 'image' ? 'selected' : ''}>ภาพ</option></select></label>
    <label class="f">ป้ายราคา<input type="text" name="price" maxlength="30" value="${esc(t?.price || '')}" placeholder="เริ่ม 12 ดาว"></label>
    <label class="f">ป้ายมุม<input type="text" name="badge" maxlength="20" value="${esc(t?.badge || '')}" placeholder="ฮิต"></label>
    <label class="f">ลำดับ<input type="number" name="sort" step="1" value="${t?.sort ?? 0}"></label></div>
    <label class="f">แท็กจับคู่ความสนใจ (คั่นด้วย ,)<input type="text" name="tags" value="${esc((t?.tags || []).join(', '))}"></label>
    <div class="row" style="gap:8px;flex-wrap:wrap">${t ? `<label class="row" style="gap:6px"><input type="checkbox" class="sw-in" name="active" ${t.active ? 'checked' : ''}>แสดง</label>` : ''}
      <input type="color" name="color" value="${esc(t?.color || '#333333')}" aria-label="สี" style="width:44px;height:36px;padding:0;border:0;background:none">
      <button type="button" class="btn sm" data-save>${t ? 'บันทึก' : '+ เพิ่ม'}</button>${t ? '<button type="button" class="btn ghost sm" data-del>ลบ</button>' : ''}</div>
    ${t ? `<div class="row" style="gap:10px;align-items:center">${t.sample?.poster ? `<img src="${t.sample.poster}" alt="" style="width:48px;height:64px;object-fit:cover;border-radius:8px">` : ''}
      <span class="muted" style="flex:1;font-size:13px">ตัวอย่าง: ${({ done: '✓ พร้อมแล้ว', queued: 'รอคิวสร้าง', photo: 'กำลังสร้างรูปสินค้า…', render: 'กำลังสร้างตัวอย่าง…', failed: `✗ ไม่สำเร็จ ${esc(t.sample?.error || '')}` })[t.sample?.status] || 'ยังไม่มี (ระบบจะสร้างให้อัตโนมัติ)'}</span>
      <button type="button" class="btn dark sm" data-smp>${t.sample?.has ? 'สร้างใหม่' : 'สร้างตัวอย่าง'}</button></div>` : ''}</section>`;
  const ss = await api('api/admin/style-samples').catch(() => ({ items: [] }));
  const ST = { done: '✓', render: 'กำลังสร้าง…', photo: 'สร้างรูปสินค้า…', queued: 'รอคิว', failed: '✗ ไม่สำเร็จ', none: 'รอสร้างอัตโนมัติ', trend: 'ใช้ตัวอย่างจากการ์ดแนวงานฮิต', manual: 'รออัปโหลด / เลือกจากผลงาน' };
  $('main').innerHTML = `<p class="muted">การ์ดเทรนด์หน้าแรก เรียงตามลำดับ แสดงตามความสนใจของลูกค้า</p>${row(null)}${d.items.map(row).join('')}
    <h2>ตัวอย่างทุกแนวงาน (ขั้นเลือกแนวงาน)</h2>
    <label class="card" style="flex-direction:row;align-items:center;gap:10px;padding:10px 12px"><input type="checkbox" id="ssauto" ${ss.auto ? 'checked' : ''} style="width:22px;height:22px"><span><b>สร้างตัวอย่างอัตโนมัติ</b><br><span class="muted" style="font-size:12px">ปิดไว้ = ไม่ใช้เครดิต AI เพิ่ม · ยังกด "สร้างใหม่" ทีละแนวได้</span></span></label><span class="muted" style="font-size:13px">ระบบสร้างให้อัตโนมัติทีละแบบ ไม่ตัดดาว · หนังสั้น/อวตาร/ใส่ซับคลิป ใช้ของจริง: อัปโหลดคลิป หรือใส่เลขผลงานที่ทำได้ดี</span>
    ${[['image', 'แนวงานภาพ'], ['video', 'แนวคลิป']].map(([k, t]) => `<h2 style="font-size:16px">${t}</h2><div class="grid3">${ss.items.filter((x) => x.kind === k).map((x) => `<div class="card" style="padding:8px;gap:6px">${x.src ? `<img src="${x.src}" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px">` : x.play ? `<video src="${x.play}#t=0.6" muted playsinline preload="metadata" style="width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px;background:#000"></video>` : '<div style="aspect-ratio:4/5;border-radius:10px;background:var(--s2)"></div>'}
      <span style="font-size:12px">${esc(x.label || x.style)}</span><span class="muted" style="font-size:11px">${ST[x.status] || x.status}${x.error ? ` ${esc(x.error)}` : ''}</span>
      ${x.manual ? '' : `<button type="button" class="btn dark sm" data-ssr="${esc(x.style)}" style="min-height:32px">สร้างใหม่</button>`}
      <label class="btn ghost sm" style="min-height:32px">อัปโหลด<input type="file" accept="${k === 'video' ? 'video/*' : 'image/*'}" data-ssu="${esc(x.style)}" hidden></label>
      <button type="button" class="btn ghost sm" data-ssw="${esc(x.style)}" style="min-height:32px">จากผลงาน #</button></div>`).join('')}</div>`).join('')}`;
  app.querySelectorAll('[data-ssr]').forEach((b) => b.onclick = async () => { try { await api(`api/admin/style-samples/${b.dataset.ssr}`, { method: 'POST', body: {} }); toast('เข้าคิวแล้ว'); adminTrends(); } catch (e) { toast(e.message); } });
  if ($('#ssauto')) $('#ssauto').onchange = (e) => api('api/admin/style-samples/auto', { method: 'PUT', body: { on: e.target.checked } }).then(() => toast(e.target.checked ? 'เปิดสร้างอัตโนมัติ' : 'ปิดสร้างอัตโนมัติแล้ว')).catch((x) => toast(x.message));
  app.querySelectorAll('[data-ssu]').forEach((i) => i.onchange = async () => { const f = i.files[0]; if (!f) return; const fd = new FormData(); fd.append('file', f); toast('กำลังอัปโหลด…'); try { await api(`api/admin/style-samples/${i.dataset.ssu}/upload`, { method: 'POST', body: fd }); toast('ตั้งเป็นตัวอย่างแล้ว'); adminTrends(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-ssw]').forEach((b) => b.onclick = async () => { const id = prompt('เลขผลงาน (ดูได้จากลิงก์ #work?id=...)'); if (!id) return; try { await api(`api/admin/style-samples/${b.dataset.ssw}/from-work`, { method: 'POST', body: { workId: Number(id) } }); toast('ตั้งเป็นตัวอย่างแล้ว'); adminTrends(); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-id]').forEach((card) => {
    const get = () => { const o = {}; card.querySelectorAll('[name]').forEach((i) => { o[i.name] = i.type === 'checkbox' ? i.checked : i.value; }); return o; };
    const id = card.dataset.id;
    card.querySelector('[data-save]').onclick = async () => {
      try { await api(id === 'new' ? 'api/admin/trends' : `api/admin/trends/${id}`, { method: id === 'new' ? 'POST' : 'PATCH', body: get() }); toast('บันทึกแล้ว'); adminTrends(); } catch (e) { toast(e.message); }
    };
    const del = card.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!confirm('ลบเทรนด์นี้?')) return; await api(`api/admin/trends/${id}`, { method: 'DELETE' }); adminTrends(); };
    const smp = card.querySelector('[data-smp]'); if (smp) smp.onclick = async () => { try { await api(`api/admin/trends/${id}/sample`, { method: 'POST', body: {} }); toast('เข้าคิวสร้างตัวอย่างแล้ว (คลิปใช้เวลา 3–10 นาที)'); adminTrends(); } catch (e) { toast(e.message); } };
  });
}
async function adminTopups(status = 'review') {
  $('main').innerHTML = `
    <div class="chips">${[['review', 'รอตรวจ'], ['paid', 'สำเร็จ'], ['rejected', 'ไม่ผ่าน']].map(([k, l]) => `<button type="button" class="chip" data-s="${k}" aria-pressed="${k === status}">${l}</button>`).join('')}</div>
    <div id="sum" class="muted"></div><div id="list" style="display:flex;flex-direction:column;gap:12px">${LOAD()}</div>`;
  app.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => adminTopups(b.dataset.s));
  const d = await api('api/admin/topups?status=' + status);
  $('#sum').textContent = `เดือนนี้เติมสำเร็จ ${num(d.month.n)} รายการ · ฿${num(d.month.total)}`;
  $('#list').innerHTML = d.items.map((t) => `<section class="card">
    <div class="row between"><b class="num">฿${num(t.amount)} · ${num(t.stars)} ดาว</b><span class="muted">${esc(t.user)} · ${esc(t.userId)}</span></div>
    <span class="muted">${new Date(t.createdAt).toLocaleString('th-TH')} · ${esc(t.reason || '')}${t.note ? ' · หมายเหตุ: ' + esc(t.note) : ''}</span>
    ${t.slipData?.amount ? `<span class="muted">สลิป: ฿${esc(t.slipData.amount)} · ผู้รับ ${esc(t.slipData.receiver)} · ผู้โอน ${esc(t.slipData.sender)} · ${esc(t.slipData.transRef || '')}</span>` : ''}
    ${t.slip ? `<a href="${t.slip}" target="_blank" rel="noopener"><img src="${t.slip}" alt="สลิป" style="max-width:100%;max-height:360px;border-radius:10px"></a>` : '<span class="muted">ไม่มีสลิป</span>'}
    ${status === 'review' ? `<div class="grid2"><button type="button" class="btn" data-ok="${t.id}">อนุมัติ เติมดาว</button><button type="button" class="btn ghost" data-no="${t.id}">ไม่ผ่าน</button></div>` : ''}
  </section>`).join('') || '<p class="muted">ไม่มีรายการ</p>';
  app.querySelectorAll('[data-ok]').forEach((b) => b.onclick = async () => { try { await api(`api/admin/topups/${b.dataset.ok}/approve`, { method: 'POST', body: {} }); toast('เติมดาวแล้ว'); adminTopups(status); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-no]').forEach((b) => b.onclick = async () => { try { await api(`api/admin/topups/${b.dataset.no}/reject`, { method: 'POST', body: {} }); toast('ปฏิเสธแล้ว'); adminTopups(status); } catch (e) { toast(e.message); } });
}

async function starsView() {
  app.innerHTML = `${topbar('ประวัติดาว', 'profile')}<main><div class="list" id="h">${LOAD()}</div></main>${nav('profile')}`;
  const { items } = await api('api/stars/history');
  $('#h').innerHTML = items.map((x) => `<div><span><b>${esc(x.note || x.kind)}</b><br><span class="muted">${new Date(x.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span></span>
    <b class="num" style="color:${x.delta >= 0 ? 'var(--ok)' : 'var(--bad)'}">${x.delta >= 0 ? '+' : '−'}${num(Math.abs(x.delta))}</b></div>`).join('') || '<div class="muted">ยังไม่มีรายการ</div>';
}

// ---------- สร้างผลงาน (ภาพ) ----------
let CAT = null;
const themeNow = () => { try { const t = localStorage.getItem('mr_theme'); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } };
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { if (t === 'auto') localStorage.removeItem('mr_theme'); else localStorage.setItem('mr_theme', t); } catch {}
  const light = t === 'light' || (t === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#F3F4F6' : '#15161B');
}
applyTheme(themeNow());
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => applyTheme(themeNow()));
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-theme-set]'); if (!b) return;
  applyTheme(b.dataset.themeSet);
  document.querySelectorAll('[data-theme-set]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
});
let D = null;        // ร่างงานที่กำลังสร้าง
let REFS = [];       // ไฟล์ภาพอ้างอิง (อยู่ในหน่วยความจำ)
let REVS = [];       // แคปรีวิว (คลิป)
let VFILE = null;
let VFILES = []; // v_self หลายคลิป [{f, sec}] (VFILE = คลิปแรก)
let VOICEB = null; // เสียงที่ลูกค้าอัด (แกะคลิป)
let REC = { on: false, t: 0 };    // คลิปที่ถ่ายเอง
let ITEMF = [];      // รูปสินค้าแต่ละอันดับ (Top N)
// แนวข้อความตามประเภทงาน: [ข้อความหลัก, ข้อความรอง]
const TEXT_PRESETS = {
  model_show: [['ลุคนี้ต้องมี'], ['ใส่แล้วปัง', 'มั่นใจทุกลุค'], ['คอลเลกชันใหม่'], ['ใส่สบาย สวยทุกวัน']],
  agent_plan: [['คุ้มครองครบ จบในแผนเดียว'], ['ป่วยเมื่อไร ไม่ต้องกังวลค่ารักษา'], ['วางแผนวันนี้ อุ่นใจวันหน้า'], ['ปรึกษาฟรี', 'ไม่มีค่าใช้จ่าย']],
  agent_listing: [['ขายด่วน! บ้านพร้อมอยู่'], ['ให้เช่า พร้อมเข้าอยู่'], ['ทำเลดี ใกล้ทุกอย่าง'], ['ราคาดี ต่อรองได้']],
  agent_tips: [['รู้ก่อนทำประกัน'], ['4 เรื่องต้องรู้'], ['เช็กลิสต์ก่อนซื้อบ้าน'], ['เข้าใจง่ายใน 1 นาที']],
  agent_case: [['เคลมจริง จ่ายจริง'], ['เคสลูกค้าจริง'], ['ส่งมอบบ้านเรียบร้อย', 'ขอบคุณที่ไว้วางใจ'], ['ปิดดีลสำเร็จ']],
  agent_profile: [['ปรึกษาฟรี ไม่มีค่าใช้จ่าย'], ['ดูแลตลอดสัญญา'], ['ยินดีให้คำปรึกษา'], ['ตัวแทนที่คุณไว้ใจได้']],
  agent_compare: [['เช่า หรือ ซื้อ คุ้มกว่า?'], ['แผน A vs แผน B'], ['ซื้อสด หรือ ผ่อน?'], ['เลือกแบบไหนดี?']],
  poster_menu: [['เมนูใหม่! อร่อยต้องลอง'], ['เมนูแนะนำประจำร้าน'], ['จัดเต็ม คุ้มทุกจาน'], ['ร้อนๆ พร้อมเสิร์ฟ']],
  sale_banner: [['ลดแรง 50%', 'วันนี้วันเดียว'], ['ซื้อ 1 แถม 1'], ['ลดล้างสต๊อก', 'หมดแล้วหมดเลย'], ['ส่งฟรีทั่วไทย']],
  aff_cover: [['ของมันต้องมี!'], ['ใช้ดีบอกต่อ'], ['ราคานี้หายากแล้ว'], ['ป้ายยาด่วน!']],
  before_after: [['เห็นผลจริง'], ['ก่อน-หลังใช้'], ['เปลี่ยนไปเยอะมาก']],
  shop_news: [['เปิดใหม่!', 'ลดพิเศษสัปดาห์แรก'], ['เปิดสาขาใหม่'], ['ร้านหยุด 1 วัน', 'ขออภัยในความไม่สะดวก'], ['ย้ายร้านใหม่']],
  knowledge: [['รู้หรือไม่?'], ['5 เคล็ดลับ'], ['วิธีเลือกให้ดี'], ['ข้อควรรู้ก่อนซื้อ']],
  pr_announce: [['ประกาศ', 'แจ้งเพื่อทราบโดยทั่วกัน'], ['ประกาศหยุดทำการ', 'ขออภัยในความไม่สะดวก'], ['ขอเชิญประชุม', 'ขอเชิญผู้เกี่ยวข้องเข้าร่วมโดยพร้อมเพรียงกัน'], ['แจ้งเปลี่ยนแปลงเวลาทำการ']],
  pr_event: [['ขอเชิญร่วมงาน', 'เข้าร่วมฟรี ไม่มีค่าใช้จ่าย'], ['ขอเชิญร่วมกิจกรรม'], ['ขอเชิญเข้าร่วมโครงการ', 'ลงทะเบียนได้ตั้งแต่วันนี้'], ['ขอเชิญร่วมทำบุญ', 'ร่วมเป็นเจ้าภาพได้ที่']],
  pr_news: [['ข่าวประชาสัมพันธ์'], ['ภาพกิจกรรม'], ['ข่าวสารองค์กร'], ['บรรยากาศกิจกรรม']],
  pr_congrats: [['ขอแสดงความยินดี', 'ด้วยความยินดียิ่ง'], ['ขอแสดงความยินดีกับความสำเร็จ'], ['ขอบคุณที่ไว้วางใจ', 'ด้วยความขอบคุณอย่างสูง'], ['ยินดีต้อนรับ']],
  pr_hiring: [['รับสมัครงาน', 'หลายอัตรา'], ['เปิดรับสมัครด่วน'], ['ร่วมเป็นส่วนหนึ่งกับเรา'], ['รับสมัครพนักงาน', 'สวัสดิการดี']],
  pr_festival: [['สวัสดีปีใหม่', 'ขอให้มีความสุขตลอดปี'], ['สุขสันต์วันสงกรานต์'], ['สุขสันต์วันลอยกระทง'], ['สุขสันต์วันแม่'], ['เมอร์รี่คริสต์มาส']],
  pr_condolence: [['ขอแสดงความเสียใจอย่างสุดซึ้ง', 'ด้วยความอาลัยยิ่ง'], ['ขอน้อมไว้อาลัย', 'ขอให้ดวงวิญญาณสู่สุคติในสัมปรายภพ'], ['ขอร่วมแสดงความเสียใจกับครอบครัว', 'ด้วยความเคารพอย่างสูง'], ['ด้วยความอาลัยและระลึกถึง']],
};
let SAMPLES = null; // ภาพตัวอย่างของแต่ละแนวงาน
const STEPS = ['เป้าหมาย', 'แนวงาน', 'รายละเอียด', 'แคปชั่น', 'คุณภาพ', 'ทบทวน'];
const newDraft = () => ({ step: 0, goal: (ME.interests?.goals || []).includes('Affiliate') ? 'aff' : 'sell', link: '', kind: 'image', style: '', product: '', price: '', headline: '', details: '', concepts: [], ratio: '', useLogo: !!ME.brand?.logo, showShop: true, tone: '', hashtags: [...(ME.hashtags || [])], extraTags: '', tier: 'std', versions: 1, fromWork: 0, length: 30, voice: '', premiumVoice: false, formula: '', variant: 'random', music: 'auto', selfMode: 'subs', videoSec: 0, captionStyle: 'pop', hookText: '', keepAudio: true, genre: 'inlaw', art: 'cartoon3d', scenes: 4, plot: '', seriesFrom: 0, seriesInfo: null, preset: 'spin', modelWho: 'female', modelLook: 'clean', avatarId: 0, quality: 'std', lang: 'th', scriptMode: 'ai', script: '', subs: true, info: {}, count: 3, items: [{ name: '', price: '', note: '', link: '' }, { name: '', price: '', note: '', link: '' }, { name: '', price: '', note: '', link: '' }] });
const saveDraft = () => { try { sessionStorage.setItem('mr_draft', JSON.stringify(D)); } catch {} };
function loadDraft() { try { const d = JSON.parse(sessionStorage.getItem('mr_draft') || 'null'); if (d && typeof d === 'object') return { ...newDraft(), ...d }; } catch {} return null; }

async function createView(qs) {
  const params = new URLSearchParams(qs || '');
  if (!CAT) {
    app.innerHTML = `${topbar('สร้างผลงาน', 'home')}<main>${LOAD()}</main>${nav('create')}`;
    CAT = await api('api/create/catalog');
  }
  if (params.get('new') || !D) { D = loadDraft() && !params.get('new') ? loadDraft() : newDraft(); REFS = []; }
  if (params.get('new')) history.replaceState(null, '', '#create');
  if (params.get('style')) {
    const TV = { gift_box: 'v_gift', blind_box: 'v_mystery', before_after: 'v_sell' };
    const st = params.get('style');
    const s = params.get('kind') !== 'video' && CAT.styles.find((x) => x.id === st);
    REFS = []; REVS = [];
    const vs = CAT.video?.styles?.find((x) => x.id === (TV[st] || st));
    if (s) D = { ...newDraft(), style: s.id, ratio: s.ratio, step: 0 };
    else if (vs) D = { ...newDraft(), kind: 'video', style: vs.id, step: 0 };
    else { D = { ...newDraft(), kind: 'video' }; toast('คลิปละครสั้นจะเปิดเร็วๆ นี้ ลองแนวเปิดกล่องก่อนได้เลย'); }
    history.replaceState(null, '', '#create');
  }
  drawStep();
}

let LINKBUSY = false;
let REFBUSY = false;
let LINKIMG = null; // รูปจากลิงก์ (data URL) — ไม่เก็บลง draft เพราะใหญ่
const linkCard = () => {
  const L = D.linkInfo;
  if (LINKBUSY) return '<section class="card"><span class="muted">⏳ กำลังอ่านข้อมูลสินค้าจากลิงก์…</span></section>';
  if (!L || L.for !== D.link) return D.link && /^https?:\/\/\S+$/i.test(D.link) && ['aff', 'sell'].includes(D.goal) ? '<button type="button" class="btn dark sm" id="lkread">อ่านข้อมูลสินค้าจากลิงก์</button>' : '';
  if (L.error) return `<section class="card"><span class="muted">⚠️ ${esc(L.error)}</span><button type="button" class="btn dark sm" id="lkread">ลองอ่านอีกครั้ง</button></section>`;
  return `<section class="card" style="background:var(--acc-card);border-color:var(--acc-line)">
    <b>✅ อ่านข้อมูลจากลิงก์แล้ว${L.platform && L.platform !== 'web' ? ` (${esc(L.platform)})` : ''} · แก้ไขได้</b>
    <div class="row" style="gap:12px;align-items:flex-start">
      ${LINKIMG ? `<img src="${LINKIMG}" alt="รูปสินค้าจากลิงก์" style="width:84px;height:84px;object-fit:cover;border-radius:12px;flex:none;background:#fff">` : ''}
      <div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0">
        <label class="f" for="lkname">ชื่อสินค้า<input id="lkname" type="text" maxlength="120" value="${esc(D.product)}"></label>
        ${L.price ? `<label class="f" for="lkprice">ราคา / โปร<input id="lkprice" type="text" maxlength="40" value="${esc(D.price)}"></label>` : ''}
      </div></div>
    ${L.details ? `<label class="f" for="lkdet">จุดเด่น (AI ใช้ต่อ)<textarea id="lkdet" rows="2" maxlength="600">${esc(D.details)}</textarea></label>` : ''}
    ${LINKIMG ? `<label class="row between" for="lkimg"><span>ใช้รูปนี้เป็นรูปสินค้า</span><input id="lkimg" type="checkbox" class="sw-in" ${D.useLinkImg !== false ? 'checked' : ''}></label>` : ''}
  </section>`;
};
// 📦 เลือกสินค้าจากคลัง (แอดมิน): ใส่ลิงก์ Affiliate ชื่อ ราคา จุดเด่น + ภาพสินค้าในคลังเป็นรูปสินค้า โดยไม่ต้องหา/โหลดเอง
let LIBP = null, LIBF = '';
async function libPickDraw() {
  const box = $('#lkpick'); if (!box) return;
  if (!LIBP) { try { LIBP = (await api('api/drama/products')).items.filter((p) => p.imgs.length && Object.values(p.links || {}).some(Boolean)); } catch { LIBP = []; } }
  if (!$('#lkpick') || !LIBP.length) return;
  const folders = [...new Set(LIBP.map((p) => p.folder).filter(Boolean))]; if (LIBF && !folders.includes(LIBF)) LIBF = '';
  const list = LIBP.filter((p) => !LIBF || p.folder === LIBF);
  $('#lkpick').innerHTML = `<details class="card lp" ${D.libProp ? '' : 'open'}><summary><b>📦 เลือกจากคลังสินค้า</b> <span class="muted">${LIBP.length} สินค้า${D.libProp ? ' · เลือกแล้ว' : ''}</span></summary>
    ${folders.length > 1 ? `<div class="chips"><button type="button" class="chip" data-lpf="" aria-pressed="${!LIBF}">ทั้งหมด</button>${folders.map((f) => `<button type="button" class="chip" data-lpf="${esc(f)}" aria-pressed="${LIBF === f}">📁 ${esc(f)}</button>`).join('')}</div>` : ''}
    <div class="lp-grid">${list.map((p) => { const m = prMain(p); return `<button type="button" class="lp-it" data-lp="${esc(p.slug)}" aria-pressed="${D.libProp === p.slug}"><img src="${m.url}" alt="" loading="lazy"><span>${esc(p.title)}</span>${prAffLine(p)}</button>`; }).join('')}</div></details>`;
  app.querySelectorAll('[data-lpf]').forEach((b) => b.onclick = () => { LIBF = b.dataset.lpf; libPickDraw(); });
  app.querySelectorAll('[data-lp]').forEach((b) => b.onclick = () => libPick(LIBP.find((p) => p.slug === b.dataset.lp)));
}
async function libPick(p) {
  if (!p) return; readInputs(['link']);
  const link = p.links.shopee || PR_LINKS.map(([k]) => p.links[k]).find(Boolean) || '';
  D.link = link; D.libLink = link; D.libProp = p.slug; D.product = p.title; D.details = p.pitch || D.details || '';
  if (p.aff?.price) D.price = `฿${Number(p.aff.price).toLocaleString()}`;
  D.linkInfo = { for: link, platform: 'คลังสินค้า', price: true, details: true }; LINKIMG = null; D.useLinkImg = false;
  toast('กำลังใส่ภาพสินค้าจากคลัง…');
  const ims = [...p.imgs].sort((a, b) => (b.id === p.main) - (a.id === p.main)).slice(0, 5);
  const files = (await Promise.all(ims.map(async (im, i) => { try { const r = await fetch(im.url, { credentials: 'same-origin' }); if (!r.ok) return null; const bl = await r.blob(); return new File([bl], `lib-${p.slug}-${i + 1}${(im.ext || '.jpg')}`, { type: bl.type || 'image/jpeg' }); } catch { return null; } }))).filter(Boolean);
  REFS = [...files, ...REFS.filter((f) => !f.name.startsWith('lib-') && f.name !== 'link-product.jpg')].slice(0, 8);
  toast(files.length ? `ใส่ ${p.title.slice(0, 30)} แล้ว · ภาพสินค้า ${files.length} ภาพ` : 'ใส่ลิงก์แล้ว แต่โหลดภาพจากคลังไม่ได้');
  drawStep();
}
function keepLinkCard() {
  const n = $('#lkname'); if (n) D.product = n.value.trim();
  const pr = $('#lkprice'); if (pr) D.price = pr.value.trim();
  const dt = $('#lkdet'); if (dt) D.details = dt.value.trim();
  const im = $('#lkimg'); if (im) D.useLinkImg = im.checked;
  // ใส่รูปจากลิงก์เป็นรูปสินค้า (ครั้งเดียว)
  if (LINKIMG && D.useLinkImg !== false && !REFS.some((f) => f.name === 'link-product.jpg')) {
    try { const b = atob(LINKIMG.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); REFS = [new File([u], 'link-product.jpg', { type: 'image/jpeg' }), ...REFS].slice(0, 8); } catch { /* */ }
  } else if (D.useLinkImg === false) REFS = REFS.filter((f) => f.name !== 'link-product.jpg');
}
// แชร์จากแอป Shopee/Lazada/TikTok มักได้ "ชื่อสินค้า + ข้อความ + ลิงก์" → แยกเอาลิงก์ (และชื่อสินค้าไว้สำรอง)
function splitShare(text) {
  const t = String(text || '').trim();
  const m = t.match(/https?:\/\/[^\s"'<>]+/i);
  if (!m) return { url: '', hint: '' };
  const url = m[0].replace(/[),.。!]+$/, '');
  const hint = t.replace(m[0], ' ').replace(/(ดูสินค้า|ซื้อเลย|ช้อปเลย|ลดราคา|check out|buy now|shopee|lazada|tiktok)[^\n]*?[:：]?/gi, ' ').replace(/[\s|·•\-–:：]+/g, ' ').trim().slice(0, 120);
  return { url, hint: hint.length >= 4 ? hint : '' };
}
async function readLink(force) {
  const link = D.link;
  if (!/^https?:\/\/\S+$/i.test(link || '') || LINKBUSY) return;
  if (!force && D.linkInfo?.for === link) return;
  LINKBUSY = true; const box = $('#lkbox'); if (box) box.innerHTML = linkCard();
  try {
    const r = await api('api/link/read', { method: 'POST', body: { url: link } });
    if (D.link !== link) return;
    LINKIMG = r.image || null;
    REFS = REFS.filter((f) => f.name !== 'link-product.jpg');
    if (r.product) D.product = r.product;
    if (r.price && !D.price) D.price = r.price;
    if (r.details && !D.details) D.details = r.details;
    D.linkInfo = { for: link, platform: r.platform, price: !!r.price, details: !!r.details };
  } catch (e) { D.linkInfo = { for: link, error: e.message }; LINKIMG = null; }
  finally { LINKBUSY = false; }
  if (D.step === 0 && location.hash.startsWith('#create')) { const b2 = $('#lkbox'); if (b2) { b2.innerHTML = linkCard(); bindLink(true); } }
}
function bindLink(onlyCard) {
  const take = () => {
    const el = $('#link'); const raw = el?.value.trim() || '';
    const { url, hint } = splitShare(raw);
    if (url && url !== raw) { el.value = url; if (hint && !D.product) D.product = hint; } // เหลือแค่ลิงก์ในช่อง (ลิงก์ Affiliate เดิม ไม่ถูกเปลี่ยน)
    D.link = url || raw;
    return D.link;
  };
  const go = () => { take(); if (['aff', 'sell'].includes(D.goal) && /^https?:\/\/\S+$/i.test(D.link)) readLink(); };
  const li = $('#link');
  if (li && !onlyCard) { li.addEventListener('change', go); li.addEventListener('paste', () => setTimeout(go, 50)); }
  const b = $('#lkread'); if (b) b.onclick = () => { take(); readLink(true); };
}
function stepShell(inner, { next = 'ถัดไป', nextId = 'next', disabled = false } = {}) {
  const s = D.step;
  app.innerHTML = `${topbar('สร้างผลงาน', 'home')}<main>
    <div class="row between"><span class="muted" style="font-weight:600">ขั้น ${s + 1}/${STEPS.length} · ${STEPS[s]}</span>
      <button type="button" class="chip" id="reset" style="min-height:34px;padding:4px 12px">เริ่มใหม่</button></div>
    <div class="steps" aria-hidden="true">${STEPS.map((_, i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</div>
    ${inner}
    <div class="grid2 stepnav">${s ? '<button type="button" class="btn dark" id="prev">ย้อนกลับ</button>' : '<span></span>'}
      <button type="button" class="btn" id="${nextId}" ${disabled ? 'disabled' : ''}>${next}</button></div>
  </main>${nav('create')}`;
  if (s) { const b = app.querySelector('header .back'); if (b) b.onclick = (e) => { e.preventDefault(); back(); }; }
  const back = () => { D.step = D.style === 'v_remix' && D.step === 5 ? 2 : D.step - 1; drawStep(); };
  const p = $('#prev'); if (p) p.onclick = back;
  $('#reset').onclick = () => { D = newDraft(); REFS = []; REVS = []; VFILE = null; VFILES = []; VOICEB = null; ITEMF = []; saveDraft(); drawStep(); };
}
// แนวงานที่ตรงกับเป้าหมาย (ไม่ปนหมวด) — ดูทั้งหมดได้จากปุ่ม "ดูแนวอื่นทั้งหมด"
function goalStyles(list) {
  const vid = D.kind === 'video';
  if (D.goal === 'agent') return ['ตัวแทน / นายหน้า', [...list.filter((x) => x.agent), ...list.filter((x) => x.id === 'v_avatar')]];
  if (D.goal === 'pr') return ['ประชาสัมพันธ์องค์กร', list.filter((x) => x.pr)];
  // คลิปลุ้นเปิดของ (ระเบิดกล่อง/กล่องสุ่ม/ไข่/กาชา/หีบ/ขูดบัตร/ตู้คีบ/จรวด) = สาย Affiliate · เป้าหมายอื่นเห็นเมื่อกด "ดูแนวอื่นเพิ่มเติม"
  const AFF_ONLY = ['v_gift', 'v_mystery', 'v_egg', 'v_gacha', 'v_chest', 'v_scratch', 'v_claw', 'v_rocket'];
  let biz = list.filter((x) => !x.pr && !x.agent && (D.goal === 'aff' || !AFF_ONLY.includes(x.id)));
  if (D.goal === 'aff') biz = [...biz.filter((x) => AFF_ONLY.includes(x.id)), ...biz.filter((x) => !AFF_ONLY.includes(x.id))];
  const label = { sell: 'โปรโมตสินค้า', aff: 'Affiliate', promo: 'โปรโมตร้าน', content: 'ทำคอนเทนต์' }[D.goal] || 'ขายของ / คอนเทนต์';
  return [`${vid ? 'คลิป' : 'ภาพ'}สำหรับ${label}`, biz];
}
const chipRow = (items, sel, key, multi) => `<div class="chips">${items.map((v) => {
  const id = typeof v === 'object' ? v.id : v; const label = typeof v === 'object' ? v.label : v;
  const on = multi ? sel.includes(id) : sel === id;
  return `<button type="button" class="chip" data-k="${key}" data-v="${esc(id)}" aria-pressed="${on}">${esc(label)}</button>`;
}).join('')}</div>`;
function bindChips(multi, onChange) {
  app.querySelectorAll('.chip[data-k]').forEach((b) => b.onclick = () => {
    const k = b.dataset.k, v = b.dataset.v;
    if (multi.includes(k)) { const a = D[k]; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); b.setAttribute('aria-pressed', String(i < 0)); }
    else { D[k] = v; app.querySelectorAll(`.chip[data-k="${k}"]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    saveDraft(); onChange?.(k);
  });
}
const readInputs = (ids) => ids.forEach((k) => { const el = $('#' + k); if (el) D[k] = el.type === 'checkbox' ? el.checked : el.value; });

let LASTSTEP = -1;
function drawStep() {
  // เปลี่ยนขั้น → ขึ้นบนสุด · วาดขั้นเดิมซ้ำ (เลือกแนว/ชิป) → คงตำแหน่งเดิม
  const keepY = LASTSTEP === D.step && location.hash.startsWith('#create') ? window.scrollY : 0;
  LASTSTEP = D.step;
  saveDraft();
  requestAnimationFrame(() => window.scrollTo(0, keepY));
  if (!CAT.ready) {
    app.innerHTML = `${topbar('สร้างผลงาน', 'home')}<main><div class="soon card"><span class="badge b-warn">กำลังตั้งค่า</span><h2>ระบบสร้างภาพกำลังเปิด</h2><p class="muted">ระหว่างนี้ตั้งค่าชุดแบรนด์และแฮชแท็กรอไว้ได้เลย</p><a class="btn" href="#brand">ตั้งค่าชุดแบรนด์</a></div></main>${nav('create')}`;
    return;
  }
  const s = D.step;
  if (s === 0) {
    stepShell(`<h1 style="font-size:22px">ผลงานเพื่อ?</h1>
      <div class="grid2">${CAT.goals.map((g) => `<button type="button" class="card opt" data-goal="${g.id}" aria-pressed="${D.goal === g.id}"><b>${esc(g.label)}</b><span class="muted">${esc(g.hint)}</span></button>`).join('')}</div>
      ${D.goal === 'agent' ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>สายงานของคุณ</h2>${chipRow(CAT.agentTypes, D.agentType || 'insurance', 'agentType', false)}
        <span class="muted">AI จะเขียนตามกติกาโฆษณาของสายนี้ และใส่ข้อความกำกับท้ายแคปชั่นให้ (เช่น ประกันภัย)</span></section>` : ''}
      <label class="f" for="link">${D.goal === 'aff' ? 'ลิงก์ Affiliate (Shopee / Lazada / TikTok)' : D.goal === 'agent' ? 'ลิงก์ติดต่อ / LINE / เพจ (ไม่บังคับ)' : 'ลิงก์สินค้าหรือร้าน (ไม่บังคับ)'}
        <input id="link" type="url" inputmode="url" placeholder="https://" value="${esc(D.link || (D.goal !== 'aff' ? ME.brand?.shopLink || '' : ''))}"></label>
      <div id="lkbox">${linkCard()}</div>
      ${ME.admin && ['aff', 'sell'].includes(D.goal) ? '<div id="lkpick"></div>' : ''}
      <span class="muted">ลิงก์จะใส่ในแคปชั่นให้อัตโนมัติ${D.goal === 'aff' || D.goal === 'sell' ? ' · วางลิงก์สินค้าแล้ว ระบบอ่านชื่อสินค้าให้' : ''}</span>`);
    app.querySelectorAll('[data-goal]').forEach((b) => b.onclick = () => { readInputs(['link']); D.goal = b.dataset.goal; if (D.goal === 'agent' && !D.agentType) D.agentType = 'insurance'; D.showAllStyles = false; drawStep(); });
    bindChips([], () => readInputs(['link']));
    bindLink();
    libPickDraw();
    $('#next').onclick = () => {
      readInputs(['link']); keepLinkCard();
      if (D.libProp && D.link !== D.libLink) { D.libProp = ''; REFS = REFS.filter((f) => !f.name.startsWith('lib-')); } // เปลี่ยนไปใช้ลิงก์อื่น → ไม่ใช้ภาพจากคลัง
      if (D.link && !/^https?:\/\/\S+$/i.test(D.link)) return toast('ลิงก์ต้องขึ้นต้นด้วย https://');
      if (D.goal === 'aff' && !D.link) return toast('ใส่ลิงก์ Affiliate ก่อน');
      D.step = 1; drawStep();
    };
  } else if (s === 1) {
    if (!SAMPLES) { SAMPLES = {}; api('api/style-samples').then((r) => { SAMPLES = r; if (D.step === 1 && location.hash.startsWith('#create')) drawStep(); }).catch(() => {}); }
    const vid = D.kind === 'video';
    const list = vid ? CAT.video.styles : CAT.styles;
    stepShell(`<div class="grid2" role="group" aria-label="ประเภทผลงาน">
        <button type="button" class="card opt" data-kind="image" aria-pressed="${!vid}"><b>ภาพ</b><span class="muted">โปสเตอร์ ภาพสินค้า ป้ายโปร</span></button>
        <button type="button" class="card opt" data-kind="video" aria-pressed="${vid}"><b>คลิปวิดีโอ</b><span class="muted">เปิดกล่อง ลุ้นของ พากย์เสียง</span></button></div>
      <label class="card refup" for="refwork" style="flex-direction:row;align-items:center;gap:12px;cursor:pointer;border-style:dashed">
        <span style="font-size:26px">📎</span><span style="flex:1"><b>มีงานตัวอย่างอยู่แล้ว?</b><br><span class="muted" style="font-size:13px">${vid ? 'อัปโหลดภาพหรือคลิปที่อยากได้แบบนี้ · คลิป = แกะพรอมต์/เปลี่ยนเสียง/ใส่อวตาร' : 'อัปโหลดภาพที่อยากได้แบบนี้ AI อ่านแนวงาน ขนาด ชื่อสินค้า ราคาให้ แล้วข้ามไปกรอกรายละเอียด'}</span></span>
        <span class="btn dark sm" id="refbusy">${REFBUSY ? 'กำลังอ่าน…' : 'อัปโหลด'}</span><input id="refwork" type="file" accept="${vid ? 'image/*,video/*' : 'image/*'}" hidden></label>
      ${(() => {
        const card = (x) => { const im = (vid ? SAMPLES?.video : SAMPLES?.image)?.[x.id]; const pl = vid ? SAMPLES?.play?.[x.id] : im; return `<button type="button" class="stylecard has-img" data-style="${x.id}" aria-pressed="${(D.alias || D.style) === x.id}">
          ${im ? `<span class="sx"><img src="${im}" alt="ตัวอย่าง ${esc(x.label)}" loading="lazy">${pl ? `<i data-play="${x.id}">${vid ? '▶ ดูตัวอย่าง' : '🔍 ดูภาพ'}</i>` : ''}</span>`
            : pl ? `<span class="sx"><video src="${pl}#t=0.6" muted playsinline preload="metadata"></video><i data-play="${x.id}">▶ ดูตัวอย่าง</i></span>` : `<span class="sx sxe" style="background:${esc(x.color)}">${x.emoji}</span>`}<b>${esc(x.label)}</b><span class="muted">${vid ? styleNote(x) : `${x.text ? 'มีข้อความบนภาพ' : 'ภาพล้วน'} · ${esc(x.ratio)}`}</span></button>`; };
        const AFFX = ['v_gift', 'v_mystery', 'v_egg', 'v_gacha', 'v_chest', 'v_scratch', 'v_claw', 'v_rocket'];
        const STORY = ['v_series', 'v_law', 'v_horror', 'v_pixel', 'v_stick', 'v_film', 'v_drama'];
        const story = vid ? STORY.map((id) => list.find((x) => x.id === id)).filter(Boolean) : [];
        const gS = story.length ? `<h2>วิดีโอเล่าเรื่อง</h2><div class="grid2">${story.map(card).join('')}</div>` : '';
        const biz = list.filter((x) => !x.pr && !x.agent && !AFFX.includes(x.id) && !STORY.includes(x.id)), affx = list.filter((x) => AFFX.includes(x.id)), pr = list.filter((x) => x.pr), ag = list.filter((x) => x.agent);
        const g0 = affx.length ? `<h2>สาย Affiliate: ลุ้นเปิดของ</h2><div class="grid2">${affx.map(card).join('')}</div>` : '';
        const g1b = `<h2>${vid ? 'คลิปขายของ / คอนเทนต์' : 'ภาพขายของ / คอนเทนต์'}</h2><div class="grid2">${biz.map(card).join('')}</div>`;
        const g1 = (D.goal === 'content' ? gS + g1b : g1b + gS) + (D.goal === 'aff' ? '' : g0);
        const g2 = pr.length ? `<h2>ประชาสัมพันธ์องค์กร</h2><div class="grid2">${pr.map(card).join('')}</div>` : '';
        const g3 = ag.length ? `<h2>ตัวแทน / นายหน้า (ประกัน อสังหา รถ สินเชื่อ)</h2><div class="grid2">${ag.map(card).join('')}</div>` : '';
        if (!D.showAllStyles) {
          const [title, mine] = goalStyles(list);
          const sM = mine.filter((x) => STORY.includes(x.id)), oM = mine.filter((x) => !STORY.includes(x.id));
          const a = oM.length ? `<h2>${title}</h2><div class="grid2">${oM.map(card).join('')}</div>` : '';
          const b2 = sM.length ? `<h2>วิดีโอเล่าเรื่อง</h2><div class="grid2">${sM.map(card).join('')}</div>` : '';
          return `${D.goal === 'content' ? b2 + a : a + b2}<button type="button" class="btn ghost sm" id="showAll">ดูแนวอื่นทั้งหมด</button>`;
        }
        return D.goal === 'pr' ? g2 + g1 + g3 : D.goal === 'agent' ? g3 + g1 + g2 : D.goal === 'aff' ? g0 + g1 + g3 + g2 : g1 + g3 + g2;
      })()}`, { disabled: !D.style || !(D.showAllStyles ? list : goalStyles(list)[1]).some((x) => x.id === D.style) });
    app.querySelectorAll('[data-kind]').forEach((b) => b.onclick = () => { if (D.kind !== b.dataset.kind) { D.kind = b.dataset.kind; D.style = ''; } drawStep(); });
    const sa = $('#showAll'); if (sa) sa.onclick = () => { D.showAllStyles = true; drawStep(); };
    $('#refwork').onchange = async (e) => {
      const f = e.target.files[0]; if (!f || REFBUSY) return;
      if (/^video\//.test(f.type)) { // คลิปตัวอย่าง → แนวแกะคลิป
        if (!CAT.video.styles.some((x) => x.id === 'v_remix')) return toast('แนวแกะคลิปยังไม่เปิด');
        const v = document.createElement('video'); v.preload = 'metadata';
        const goRx = (sec) => { VFILE = f; D.kind = 'video'; D.style = 'v_remix'; D.showAllStyles = true; D.videoSec = sec; D.step = 2; drawStep(); };
        v.onloadedmetadata = () => (v.duration > CAT.video.remix.maxSec + 1 ? toast(`คลิปยาว ${Math.round(v.duration)} วิ เกิน ${CAT.video.remix.maxSec / 60} นาที`) : goRx(v.duration));
        v.onerror = () => goRx(60);
        v.src = URL.createObjectURL(f); return;
      }
      REFBUSY = true; $('#refbusy').textContent = 'กำลังอ่าน…';
      try {
        const fd = new FormData(); fd.append('src', f); fd.append('kind', D.kind);
        const r = await api('api/create/reference', { method: 'POST', body: fd });
        D.style = r.style; D.showAllStyles = true;
        if (r.ratio) D.ratio = r.ratio;
        if (r.product) D.product = r.product;
        if (r.price) D.price = r.price;
        if (r.headline) D.headline = r.headline;
        if (r.details) D.details = [D.details, r.details].filter(Boolean).join('\n').slice(0, 600);
        D.info = D.info || {}; for (const [k, v] of Object.entries(r.info || {})) if (v && !D.info[k]) D.info[k] = v;
        toast(`AI อ่านแล้ว: ${r.styleLabel}${r.ratio ? ` · ${r.ratio}` : ''} · ตรวจทาน/แก้ได้`);
        REFBUSY = false; D.step = 2; drawStep();
      } catch (x) { REFBUSY = false; toast(x.message); const b = $('#refbusy'); if (b) b.textContent = 'อัปโหลด'; }
    };
    app.querySelectorAll('[data-style]').forEach((b) => b.onclick = (e) => {
      const pl = e.target.closest('[data-play]');
      if (pl) { const x = list.find((y) => y.id === pl.dataset.play); sampleSheet(vid ? SAMPLES?.play?.[x.id] : SAMPLES?.image?.[x.id], vid ? 'video' : 'image', x.label); }
      D.style = b.dataset.style; D.alias = '';
      // การ์ดลัด (เช่น เล่าเรื่องพิกเซล) = ซีรีส์แนวตั้งที่ตั้งค่าไว้ให้
      const al = vid && CAT.video.styles.find((x) => x.id === D.style && x.as); if (al) { D.alias = al.id; D.style = al.as; Object.assign(D, al.preset || {}); }
      if (!vid) D.ratio = CAT.styles.find((x) => x.id === D.style).ratio;
      if (D.style === 'v_series') { D.goal = 'content'; if (!CAT.video.seriesGenres.some((g) => g.id === D.genre)) D.genre = al?.preset?.genre || 'magic'; if (!CAT.video.seriesPrices[D.scenes]) D.scenes = 4; }
      else if (D.style === 'v_drama' && !CAT.video.genres.some((g) => g.id === D.genre)) { D.genre = 'inlaw'; if (D.scenes === 8) D.scenes = 6; }
      drawStep();
    });
    $('#next').onclick = () => { if (D.style === 'v_film') return go('film'); D.step = 2; drawStep(); };
  } else if (s === 2 && INFO_IDS.includes(D.style)) {
    const id = D.style;
    const cs = CAT.video.captionStyles;
    const maxP = id === 'v_tips' || id === 'v_agent_tips' || id === 'v_agent_plan' ? 1 : id === 'v_pr_announce' ? 4 : 8;
    const isAg = id.startsWith('v_agent'), counted = ['v_tips', 'v_agent_tips', 'v_agent_plan'].includes(id);
    const photoTitle = { v_tips: 'รูปประกอบ (ไม่บังคับ 1 รูป)', v_shop: 'รูปร้าน 3–8 รูป (หน้าร้าน เมนู บรรยากาศ)', v_pr_announce: 'รูปประกอบ (ไม่บังคับ ถ้าไม่มี AI วาดพื้นหลังให้ +5 ดาว)', v_pr_recap: 'รูปกิจกรรม 3–8 รูป (AI ดูรูปแล้วเล่าให้)', v_agent_plan: 'รูปตัวคุณ (ไม่บังคับ ขึ้นต้นและท้ายคลิป)', v_agent_tips: 'รูปตัวคุณ (ไม่บังคับ ขึ้นต้นและท้ายคลิป)', v_agent_listing: 'รูปทรัพย์ 3–8 รูป เรียงตามลำดับพาชม (หน้าบ้าน → ภายใน)' }[id];
    const nameLabel = { v_tips: 'หัวข้อความรู้', v_shop: 'ชื่อร้าน', v_pr_announce: 'เรื่องที่ประกาศ', v_pr_recap: 'ชื่อกิจกรรม / ข่าว', v_agent_plan: 'ชื่อแผน / ข้อเสนอ', v_agent_tips: 'หัวข้อความรู้', v_agent_listing: 'ชื่อทรัพย์' }[id];
    const ph = { v_tips: 'เช่น เก็บเต้าหู้ให้สดนานขึ้น', v_shop: 'เช่น บ้านพรุค้าส่ง', v_pr_announce: 'เช่น ขอเชิญร่วมงานวันเด็ก', v_pr_recap: 'เช่น กิจกรรมปลูกป่าชายเลน', v_agent_plan: 'เช่น ประกันสุขภาพเหมาจ่าย', v_agent_tips: 'เช่น ทำประกันสุขภาพตอนอายุเท่าไรดี', v_agent_listing: 'เช่น บ้านเดี่ยว 2 ชั้น 3 นอน ใกล้ ม.อ.' }[id];
    const keys = { v_tips: [], v_shop: ['place', 'hours', 'contact'], v_pr_announce: ['org', 'date', 'place', 'contact'], v_pr_recap: ['org', 'date', 'place'], v_agent_plan: ['org', 'contact', 'license'], v_agent_tips: ['contact', 'license'], v_agent_listing: ['place', 'contact', 'license'] }[id];
    stepShell(`<p class="muted">แนว: <b style="color:var(--fg)">${esc(CAT.video.styles.find((x) => x.id === id).label)}</b></p>
      <section class="card">
        ${isAg ? digestCard() : ''}
        <label class="f" for="product">${nameLabel}<input id="product" type="text" maxlength="120" placeholder="${ph}" value="${esc(D.product)}"></label>
        ${id === 'v_agent_listing' || id === 'v_agent_plan' ? `<label class="f" for="price">${id === 'v_agent_listing' ? 'ราคา (ไม่บังคับ)' : 'ข้อเสนอเด่น / เบี้ยเริ่มต้น (ไม่บังคับ)'}<input id="price" type="text" maxlength="40" placeholder="${id === 'v_agent_listing' ? 'เช่น 2.59 ล้าน / เช่า 8,500/เดือน' : 'ตามเอกสารจริงเท่านั้น'}" value="${esc(D.price)}"></label>` : ''}
        ${id === 'v_shop' ? `<label class="f" for="price">โปรตอนนี้ (ไม่บังคับ)<input id="price" type="text" maxlength="40" placeholder="เช่น ซื้อครบ 500 ส่งฟรี" value="${esc(D.price)}"></label>` : ''}
        <label class="f" for="details">${id === 'v_tips' || id === 'v_agent_tips' ? 'อยากเล่ามุมไหน (ไม่บังคับ)' : id === 'v_agent_listing' ? 'รายละเอียดทรัพย์ (ขนาด ห้อง จุดเด่น)' : 'รายละเอียด'}<textarea id="details" rows="${isAg ? 5 : 3}" maxlength="600">${esc(D.details)}</textarea></label>
        ${infoFields(keys)}
      </section>
      ${counted ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>${id === 'v_agent_plan' ? 'จำนวนจุดเด่น' : 'จำนวนทิป'}</h2>${chipRow([{ id: '3', label: `3 ทิป ~30 วิ · ${CAT.video.prices[30]} ดาว` }, { id: '5', label: `5 ทิป ~45 วิ · ${CAT.video.prices[45]} ดาว` }], String(D.count || 3), 'count', false)}</section>` : ''}
      <section class="card"><b>${photoTitle}</b>
        <div class="refs">${REFS.map((f, i) => `<button type="button" class="ref" data-rm="${i}" aria-label="ลบรูป"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
        ${REFS.length < maxP ? '<label class="ref add" for="refin" style="cursor:pointer">+ เพิ่มรูป<input id="refin" type="file" accept="image/*" multiple hidden></label>' : ''}</div></section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ซับ</h2>
        <div class="grid2">${cs.map((c) => `<button type="button" class="card opt" data-cs="${c.id}" aria-pressed="${D.captionStyle === c.id}" style="align-items:center">
          <span class="capdemo cap-${c.id}">ซับตัวอย่าง</span><span class="muted">${esc(c.label)}</span></button>`).join('')}</div></section>
      <section class="card"><label class="row between" for="useLogo"><span><b>ใส่โลโก้${id.startsWith('v_pr') ? 'หน่วยงาน' : 'ร้าน'}</b><br><span class="muted">${ME.brand?.logo ? 'มุมขวาบน + ฉากปิด' : 'ยังไม่มีโลโก้ในชุดแบรนด์'}</span></span>
        <input id="useLogo" type="checkbox" class="sw-in" ${D.useLogo && ME.brand?.logo ? 'checked' : ''} ${ME.brand?.logo ? '' : 'disabled'}></label></section>`);
    const fields = ['product', 'price', 'details', 'useLogo'];
    bindChips([], (k) => { if (k === 'count') D.count = Number(D.count); });
    bindDigest(fields);
    app.querySelectorAll('[data-cs]').forEach((b) => b.onclick = () => { readInputs(fields); readInfo(); D.captionStyle = b.dataset.cs; drawStep(); });
    const ri = $('#refin'); if (ri) ri.onchange = (e) => { readInputs(fields); readInfo(); REFS = [...REFS, ...[...e.target.files].filter((f) => f.type.startsWith('image/'))].slice(0, maxP); drawStep(); };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); readInfo(); REFS.splice(Number(b.dataset.rm), 1); drawStep(); });
    $('#next').onclick = () => {
      readInputs(fields); readInfo(); D.count = Number(D.count) || 3;
      if (!D.product.trim()) return toast(`ใส่${nameLabel}ก่อน`);
      if ((id === 'v_shop' || id === 'v_pr_recap' || id === 'v_agent_listing') && !REFS.length && !D.fromWork) return toast('ใส่รูปอย่างน้อย 1 รูป (แนะนำ 3 รูปขึ้นไป)');
      D.step = 3; drawStep();
    };
  } else if (s === 2 && D.style === 'v_avatar') {
    const A = CAT.video.avatar;
    if (!AVS_LOADED) { loadAvatars().then(drawStep).catch((e) => toast(e.message)); app.innerHTML = `${topbar('สร้างผลงาน', 'home')}<main>${LOAD('กำลังโหลดอวตาร…')}</main>`; return; }
    if (!A.ready) { stepShell('<div class="soon card"><span class="badge b-warn">กำลังตั้งค่า</span><h2>ระบบอวตารกำลังเปิด</h2><p class="muted">ออกแบบอวตารเก็บไว้ก่อนได้เลย พร้อมเมื่อไรใช้ได้ทันที</p><a class="btn" href="#avatars">ออกแบบอวตาร</a></div>', { disabled: true }); return; }
    const av = AVS.find((a) => a.id === D.avatarId) || null;
    // นับความยาวตามภาษาที่พิมพ์ (พิมพ์คนละภาษากับที่เลือก ระบบแปลให้)
    const detL = (t) => { const th = (t.match(/[\u0E00-\u0E7F]/g) || []).length, zh = (t.match(/[\u4E00-\u9FFF]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length; return th >= zh && th >= la && th ? 'th' : zh >= la && zh ? 'zh' : /\b(dan|yang|untuk|anda|kami|ini|dengan|tidak|boleh|harga)\b/i.test(t) ? 'ms' : la ? 'en' : D.lang; };
    const maxFor = (t) => { const sl = t.trim() ? detL(t) : D.lang; return { sl, max: Math.round((A.langs.find((l) => l.id === sl)?.cps || 9) * D.length * 1.1 * (sl === D.lang ? 1.15 : 1.6)) }; };
    const max = maxFor(D.script || '').max;
    const trNote = (t) => { const sl = t.trim() ? detL(t) : D.lang; return sl !== D.lang ? `พิมพ์เป็น${A.langs.find((l) => l.id === sl)?.label || sl} · ระบบจะแปลเป็น${A.langs.find((l) => l.id === D.lang)?.label}ให้อัตโนมัติ` : ''; };
    const vs = CAT.video.voices.filter((v) => !av || v.gender === av.gender);
    if (![15, 30, 60].includes(Number(D.length))) D.length = 30;
    if (D.quality === 'pro' && !A.pro) D.quality = 'std';
    if (D.quality !== 'pro' && !A.std) D.quality = 'pro';
    const PR = D.quality === 'pro' ? A.proPrices : A.prices;
    stepShell(`<h1 style="font-size:22px">วิดีโออวตารพูดได้</h1>
      <p class="muted">อวตารหน้าเหมือนคนจริง ขยับปากตรงเสียง พูดได้ 4 ภาษา เก็บอวตารไว้ใช้ซ้ำได้ทุกงาน</p>
      <div class="row between"><h2>เลือกอวตาร</h2><a class="btn ghost sm" href="#avatars?from=create">+ ออกแบบใหม่</a></div>
      ${AVS.length ? `<div class="avgrid">${AVS.map((a) => `<button type="button" class="avcard" data-av="${a.id}" aria-pressed="${D.avatarId === a.id}"><img src="${a.img}" alt="" loading="lazy"><b>${esc(a.name)}</b></button>`).join('')}</div>`
        : '<section class="card"><b>ยังไม่มีอวตาร</b><span class="muted">ออกแบบหน้าตาเอง หรือใช้รูปตัวเอง ใช้เวลาไม่ถึงนาที</span><a class="btn" href="#avatars?from=create">ออกแบบอวตารตัวแรก</a></section>'}
      <section style="display:flex;flex-direction:column;gap:10px"><h2>ภาษาที่พูด</h2>${chipRow(A.langs, D.lang, 'lang', false)}</section>
      ${A.std && A.pro ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>คุณภาพ</h2>${chipRow([{ id: 'std', label: `มาตรฐาน · เริ่ม ${A.prices[15]} ดาว` }, { id: 'pro', label: `พรีเมียม · เริ่ม ${A.proPrices[15]} ดาว` }], D.quality, 'quality', false)}
        <span class="muted">${D.quality === 'pro' ? 'พรีเมียม: ขยับหัว หน้า มือตามจังหวะพูดทั้งคลิป เป็นธรรมชาติที่สุด' : 'มาตรฐาน: ขยับปากตรงเสียง ท่าทางเบาๆ คุ้มค่า เหมาะคลิป 15–30 วิ'}</span></section>` : ''}
      <section style="display:flex;flex-direction:column;gap:10px"><h2>ความยาว</h2>${chipRow([15, 30, 60].map((n) => ({ id: String(n), label: `${n} วิ · ${PR[n]} ดาว` })), String(D.length), 'length', false)}</section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>บทพูด</h2>${chipRow([{ id: 'ai', label: 'ให้ AI เขียนบท' }, { id: 'own', label: 'ใช้บทของฉัน' }], D.scriptMode, 'scriptMode', false)}</section>
      <section class="card">${D.scriptMode === 'own'
        ? `<label class="f" for="script">บทพูด (${A.langs.find((l) => l.id === D.lang)?.label}) <span class="muted" id="cnt">${[...D.script].length}/${max}</span><textarea id="script" rows="6" maxlength="2000" placeholder="พิมพ์ทีละประโยค ขึ้นบรรทัดใหม่ได้ (พิมพ์ภาษาไหนก็ได้ ระบบพูดเป็นภาษาที่เลือก)">${esc(D.script)}</textarea></label><span class="muted" id="trn">${esc(trNote(D.script || ''))}</span>`
        : `<label class="f" for="product">หัวข้อ / สินค้า<input id="product" type="text" maxlength="120" placeholder="เช่น รีวิวเซรั่มวิตซี, แนะนำคอร์สเรียนภาษา" value="${esc(D.product)}"></label>
           <label class="f" for="details">ประเด็นที่อยากให้พูด (ไม่บังคับ)<textarea id="details" rows="3" maxlength="600" placeholder="เช่น ลดราคาถึงสิ้นเดือน ส่งฟรี">${esc(D.details)}</textarea></label>
           <label class="f" for="price">ราคา / โปร (ไม่บังคับ)<input id="price" type="text" maxlength="60" value="${esc(D.price)}"></label>
           <span class="muted">AI เขียนบทและแคปชั่นเป็นภาษาที่เลือก</span>`}</section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>เสียง</h2>${chipRow([{ id: '', label: 'ตามอวตาร' }, ...vs.map((v) => ({ id: v.id, label: (v.gender === 'female' ? '👩 ' : '👨 ') + v.label }))], D.voice, 'voice', false)}</section>
      <section class="card"><label class="row between" for="subs"><b>ใส่ซับบนจอ</b><input id="subs" type="checkbox" class="sw-in" ${D.subs ? 'checked' : ''}></label>
        ${D.subs ? chipRow(CAT.video.captionStyles, D.captionStyle, 'captionStyle', false) : ''}</section>
      <span class="muted">ภาษาจีนและมลายูเสียงอาจสำเนียงไม่เป๊ะ 100% ลองสั้นๆ 15 วิ ก่อนได้</span>`);
    const fields = ['product', 'details', 'price', 'script', 'subs'];
    bindChips([], (k) => { readInputs(fields); if (k === 'length') D.length = Number(D.length); if (['lang', 'length', 'scriptMode', 'quality'].includes(k)) drawStep(); });
    app.querySelectorAll('[data-av]').forEach((b) => b.onclick = () => { readInputs(fields); D.avatarId = Number(b.dataset.av); const a = AVS.find((x) => x.id === D.avatarId); if (a && D.voice && !CAT.video.voices.some((v) => v.id === D.voice && v.gender === a.gender)) D.voice = ''; drawStep(); });
    const sb = $('#subs'); if (sb) sb.onchange = () => { readInputs(fields); drawStep(); };
    const sc = $('#script'); if (sc) sc.oninput = () => { const n = [...sc.value].length, m = maxFor(sc.value).max; const c = $('#cnt'); c.textContent = `${n}/${m}`; c.style.color = n > m ? 'var(--bad)' : ''; $('#trn').textContent = trNote(sc.value); };
    $('#next').onclick = () => {
      readInputs(fields);
      if (!D.avatarId || !av) return toast('เลือกอวตารก่อน');
      if (D.scriptMode === 'own') { if (!D.script.trim()) return toast('พิมพ์บทพูดก่อน'); if ([...D.script.replace(/\s+/g, '')].length > maxFor(D.script).max) return toast(`บทยาวเกิน ${D.length} วิ · เลือกความยาวมากขึ้นหรือตัดบท`); }
      else if (!D.product.trim()) return toast('ใส่หัวข้อหรือสินค้าก่อน');
      D.step = 3; drawStep();
    };
  } else if (s === 2 && D.style === 'v_motion') {
    const V2 = CAT.video;
    stepShell(`<h1 style="font-size:22px">คลิป AI ภาพเคลื่อนไหวจริง</h1>
      <p class="muted">AI สร้างวิดีโอเคลื่อนไหวจริงทั้งคลิป (ไม่ใช่ภาพนิ่งตัดต่อ) ยาวราว 10 วินาที มีดนตรีและเสียงเอฟเฟกต์ในตัว</p>
      <h2>แนวช็อต</h2>
      <div class="grid2">${V2.motionPresets.map((m) => `<button type="button" class="card opt" data-preset="${m.id}" aria-pressed="${D.preset === m.id}"><b>${esc(m.label)}</b><span class="muted">${esc(m.desc)}</span></button>`).join('')}</div>
      <section class="card"><b>รูปสินค้า (ไม่บังคับ แต่แนะนำ)</b><span class="muted">ใส่ 1 รูป AI จะใช้สินค้าจริงของคุณในวิดีโอ</span>
        <div class="refs">${REFS.slice(0, 1).map((f, i) => `<button type="button" class="ref" data-rm="${i}" aria-label="ลบรูป"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
        ${REFS.length < 1 ? '<label class="ref add" for="refin" style="cursor:pointer">+ เพิ่มรูป<input id="refin" type="file" accept="image/*" hidden></label>' : ''}</div></section>
      <section class="card">
        <label class="f" for="product">ชื่อสินค้า / เรื่อง<input id="product" type="text" maxlength="120" placeholder="เช่น ชาไทยเย็น, เซรั่มวิตซี" value="${esc(D.product)}"></label>
        <label class="f" for="details">จุดเด่น (ไม่บังคับ)<textarea id="details" rows="2" maxlength="600">${esc(D.details)}</textarea></label>
        <label class="f" for="plot">${D.preset === 'scene' ? 'บรรยายฉากที่อยากได้' : 'ไอเดียเพิ่มเติม (ไม่บังคับ)'}<textarea id="plot" rows="3" maxlength="500" placeholder="เช่น แก้วชาไทยบนโต๊ะไม้ริมหน้าต่าง ฝนตกด้านนอก น้ำแข็งค่อยๆ ละลาย">${esc(D.plot)}</textarea></label>
      </section>
      <span class="muted">ไม่มีเสียงพูดภาษาไทยในคลิป (โมเดลยังพูดไทยได้ไม่ดี) · ไม่มีตัวหนังสือบนจอ ใส่แคปชั่นตอนโพสต์ได้</span>`);
    const fields = ['product', 'details', 'plot'];
    app.querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => { readInputs(fields); D.preset = b.dataset.preset; drawStep(); });
    const ri = $('#refin'); if (ri) ri.onchange = (e) => { readInputs(fields); REFS = [...e.target.files].filter((f) => f.type.startsWith('image/')).slice(0, 1); drawStep(); };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); REFS = []; drawStep(); });
    $('#next').onclick = () => {
      readInputs(fields);
      if (!D.product.trim() && !D.plot.trim()) return toast('ใส่ชื่อสินค้าหรือไอเดียก่อน');
      if (D.preset === 'scene' && !D.plot.trim()) return toast('บรรยายฉากที่อยากได้ก่อน');
      D.step = 3; drawStep();
    };
  } else if (s === 2 && D.style === 'v_series') {
    const V2 = CAT.video;
    const cont = D.seriesInfo;
    stepShell(`<h1 style="font-size:22px">${cont ? `ตอนต่อไป · ${esc(cont.title)} EP.${(cont.ep || 1) + 1}` : D.genre === 'law' ? 'เล่าคดี / ฎีกา' : D.genre === 'horror' && D.alias === 'v_horror' ? 'เล่าเรื่องสยองขวัญ' : 'ซีรีส์แนวตั้ง'}</h1>
      ${cont ? `<section class="card"><b>เรื่องย่อที่ผ่านมา</b><span class="muted">${esc(cont.summary || '')}</span>${cont.cliff ? `<span class="muted">ตอนที่แล้วค้างไว้ที่: ${esc(cont.cliff)}</span>` : ''}
          <span class="muted">ตัวละครเดิม: ${(cont.chars || []).map((c) => esc(c.name)).join(', ')} · หน้าตา เสียง และลายเส้นเดิมทุกตอน</span>
          <button type="button" class="btn ghost sm" id="newSeries">เริ่มเรื่องใหม่แทน</button></section>
        <label class="f" for="plot">อยากให้ตอนนี้เกิดอะไร (ไม่บังคับ)<textarea id="plot" rows="6" maxlength="5000" placeholder="เช่น พระเอกค้นพบว่าคาถาใช้ได้แค่ตอนเที่ยงคืน">${esc(D.plot)}</textarea></label>`
      : `<div id="mySeries"></div>
        <h2>แนวเรื่อง</h2>
        <div class="grid2">${V2.seriesGenres.map((g) => `<button type="button" class="card opt" data-sgenre="${g.id}" aria-pressed="${D.genre === g.id}"><b>${esc(g.label)}</b><span class="muted">${esc(g.desc)}</span></button>`).join('')}</div>
        <section class="card"><label class="f" for="product">ชื่อเรื่อง / แนวคิด${D.genre === 'free' ? '' : ' (ไม่บังคับ)'}<input id="product" type="text" maxlength="120" placeholder="เช่น เด็กส่งของที่ได้พลังเวทมนตร์" value="${esc(D.product)}"></label>
          <label class="f" for="plot">${D.genre === 'law' ? 'สรุปคำพิพากษา (แนะนำให้ใส่)' : `เรื่องย่อ${D.genre === 'free' ? '' : ' (ไม่บังคับ ให้ AI คิดเองได้)'}`}<textarea id="plot" rows="6" maxlength="5000" placeholder="${D.genre === 'law' ? 'วางสรุปฎีกา: เลขฎีกา ข้อเท็จจริง ศาลแต่ละชั้นตัดสินว่าอะไร บทมาตรา และหลักกฎหมาย — AI จะเล่าตามนี้เท่านั้น ไม่แต่งเพิ่ม' : 'เช่น พนักงานออฟฟิศหลับไปตื่นมาอยู่ในวังสมัยอยุธยา ต้องเอาตัวรอดด้วยความรู้ยุคใหม่'}">${esc(D.plot)}</textarea></label></section>
        <section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ภาพ</h2>${chipRow(V2.art, D.art, 'art', false)}</section>`}
      <section style="display:flex;flex-direction:column;gap:10px"><h2>ความยาวตอนนี้</h2>${chipRow(Object.keys(V2.seriesPrices).map((n) => ({ id: n, label: `${n} ฉาก ~${V2.seriesLen[n]} วิ · ${V2.seriesPrices[n]} ดาว` })), String(D.scenes), 'scenes', false)}</section>
      ${V2.seriesMotion ? `<label class="card" for="smot" style="flex-direction:row;align-items:center;gap:12px;cursor:pointer"><span style="flex:1"><b>🎬 ให้ตัวละครขยับจริงในฉากเด่น</b> <span class="muted">+${V2.seriesMotion[D.scenes]?.price || V2.seriesMotion[4].price} ดาว</span><br><span class="muted" style="font-size:13px">${V2.seriesMotion[D.scenes]?.n || 2} ฉาก (ฉากเปิด ฉากจบ ฉากกลางเรื่อง) ตัวละครขยับ ทำงาน แสดงสีหน้า · ฉากอื่นเป็นภาพกล้องเคลื่อน</span></span><input id="smot" type="checkbox" class="sw-in" ${D.motion ? 'checked' : ''}></label>` : ''}
      <span class="muted">AI เขียนบท วาดทุกฉาก พากย์หลายเสียงตามตัวละคร จบแบบค้างคาให้ทำตอนต่อไปได้ · ไม่ต้องใช้รูปสินค้า</span>`);
    const fields = ['product', 'plot'];
    bindChips([], (k) => { if (k === 'scenes') D.scenes = Number(D.scenes); });
    app.querySelectorAll('[data-sgenre]').forEach((b) => b.onclick = () => { readInputs(fields); D.genre = b.dataset.sgenre; drawStep(); });
    const sm = $('#smot'); if (sm) sm.onchange = (e) => { readInputs(fields); D.motion = e.target.checked; drawStep(); };
    const ns = $('#newSeries'); if (ns) ns.onclick = () => { D.seriesFrom = 0; D.seriesInfo = null; D.plot = ''; drawStep(); };
    if (!cont) {
      api('api/works').then((r) => {
        const el = $('#mySeries'); if (!el) return;
        const latest = {}; // ตอนล่าสุดของแต่ละเรื่อง
        for (const w of r.items.filter((x) => x.style === 'v_series' && x.status === 'done' && x.params?.series)) { const k = w.params.series.root || w.id; if (!latest[k] || w.params.series.ep > latest[k].params.series.ep) latest[k] = w; }
        const list = Object.values(latest);
        if (!list.length) return;
        el.innerHTML = `<section class="card"><b>ทำตอนต่อจากเรื่องเดิม</b>${list.map((w) => `<div class="row between" style="gap:8px"><span style="min-width:0"><b style="font-size:14px">${esc(w.params.series.title)}</b><br><span class="muted" style="font-size:12px">จบที่ EP.${w.params.series.ep}${w.params.series.arc?.[w.params.series.ep] ? ` · ตอนต่อไปตามแผน: ${esc(w.params.series.arc[w.params.series.ep].slice(0, 80))}` : (w.params.series.arc?.length && w.params.series.ep >= w.params.series.arc.length ? ' · เล่าครบตามเรื่องย่อแล้ว' : '')}</span></span>
          <button type="button" class="btn sm" data-cont="${w.id}">ทำ EP.${w.params.series.ep + 1}</button></div>`).join('')}</section>`;
        el.querySelectorAll('[data-cont]').forEach((b) => b.onclick = () => { const w = list.find((x) => String(x.id) === b.dataset.cont); Object.assign(D, { seriesFrom: w.id, seriesInfo: w.params.series, genre: w.params.series.genre, art: w.params.series.art, product: w.params.series.title, plot: '' }); drawStep(); });
      }).catch(() => {});
    }
    $('#next').onclick = () => {
      readInputs(fields); D.scenes = Number(D.scenes) || 4;
      if (!D.seriesFrom && D.genre === 'free' && !D.plot.trim()) return toast('พิมพ์เรื่องย่อก่อน');
      D.step = 3; drawStep();
    };
  } else if (s === 2 && D.style === 'v_drama') {
    const V2 = CAT.video;
    stepShell(`<h1 style="font-size:22px">ละครแนวไหน?</h1>
      <div class="grid2">${V2.genres.map((g) => `<button type="button" class="card opt" data-genre="${g.id}" aria-pressed="${D.genre === g.id}"><b>${esc(g.label)}</b><span class="muted">${esc(g.desc)}</span></button>`).join('')}</div>
      ${D.genre === 'free' ? `<label class="f" for="plot">พล็อตเรื่อง<textarea id="plot" rows="6" maxlength="5000" placeholder="เช่น ยายไปตลาดเจอขนมแปลกใหม่ หลานไม่เชื่อว่าอร่อย">${esc(D.plot)}</textarea></label>` : ''}
      <section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ภาพ</h2>${chipRow(V2.art, D.art, 'art', false)}</section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>จำนวนฉาก</h2>${chipRow([{ id: '4', label: `4 ฉาก ~30 วิ · ${V2.dramaPrices[4]} ดาว` }, { id: '6', label: `6 ฉาก ~45 วิ · ${V2.dramaPrices[6]} ดาว` }], String(D.scenes), 'scenes', false)}</section>
      <section class="card"><b>รูปสินค้า (1 รูป)</b><span class="muted">AI จะวาดสินค้านี้ลงในฉาก และใช้ปิดท้ายคลิปพร้อมราคา</span>
        <div class="refs">${REFS.slice(0, 1).map((f, i) => `<button type="button" class="ref" data-rm="${i}" aria-label="ลบรูป"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
        ${REFS.length < 1 ? '<label class="ref add" for="refin" style="cursor:pointer">+ เพิ่มรูป<input id="refin" type="file" accept="image/*" hidden></label>' : ''}</div></section>
      <section class="card">
        <label class="f" for="product">ชื่อสินค้า<input id="product" type="text" maxlength="120" value="${esc(D.product)}"></label>
        <label class="f" for="price">ราคา / โปร<input id="price" type="text" maxlength="40" placeholder="เช่น ฿99" value="${esc(D.price)}"></label>
        <label class="f" for="details">จุดเด่น<textarea id="details" rows="2" maxlength="600">${esc(D.details)}</textarea></label>
      </section>
      <span class="muted">ตัวละครและเสียง (ชาย หญิง เด็ก คนแก่) AI เลือกให้ตามบท</span>`);
    const fields = ['product', 'price', 'details', 'plot'];
    bindChips([], (k) => { if (k === 'scenes') D.scenes = Number(D.scenes); });
    app.querySelectorAll('[data-genre]').forEach((b) => b.onclick = () => { readInputs(fields); D.genre = b.dataset.genre; drawStep(); });
    const ri = $('#refin'); if (ri) ri.onchange = (e) => { readInputs(fields); REFS = [...e.target.files].filter((f) => f.type.startsWith('image/')).slice(0, 1); drawStep(); };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); REFS = []; drawStep(); });
    $('#next').onclick = () => {
      readInputs(fields); D.scenes = Number(D.scenes) || 4;
      if (!REFS.length && !D.fromWork) return toast('ใส่รูปสินค้า 1 รูป');
      if (!D.product.trim()) return toast('ใส่ชื่อสินค้าก่อน');
      if (D.genre === 'free' && !D.plot.trim()) return toast('พิมพ์พล็อตเรื่องก่อน');
      D.step = 3; drawStep();
    };
  } else if (s === 2 && (D.style === 'v_show' || D.style === 'v_top')) {
    const st = CAT.video.styles.find((x) => x.id === D.style);
    const top = D.style === 'v_top';
    const cs = CAT.video.captionStyles;
    const common = `<section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ตัดต่อ</h2>
        ${chipRow([{ id: 'random', label: '🎲 สุ่มให้' }, ...st.variants], D.variant || 'random', 'variant', false)}</section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ซับ</h2>
        <div class="grid2">${cs.map((c) => `<button type="button" class="card opt" data-cs="${c.id}" aria-pressed="${D.captionStyle === c.id}" style="align-items:center">
          <span class="capdemo cap-${c.id}">ซับตัวอย่าง</span><span class="muted">${esc(c.label)}</span></button>`).join('')}</div></section>
      <section class="card"><label class="row between" for="useLogo"><span><b>ใส่โลโก้ร้าน</b><br><span class="muted">${ME.brand?.logo ? 'มุมขวาบน' : 'ยังไม่มีโลโก้ในชุดแบรนด์'}</span></span>
        <input id="useLogo" type="checkbox" class="sw-in" ${D.useLogo && ME.brand?.logo ? 'checked' : ''} ${ME.brand?.logo ? '' : 'disabled'}></label></section>`;
    if (!top) {
      stepShell(`<p class="muted">แนว: <b style="color:var(--fg)">${esc(st.label)}</b></p>
        <section class="card"><b>รูปสินค้า 2–8 รูป</b><span class="muted">หลายมุม ใกล้-ไกล ตอนใช้งานจริง ยิ่งหลากหลายคลิปยิ่งน่าดู</span>
          <div class="refs">${REFS.map((f, i) => `<button type="button" class="ref" data-rm="${i}" aria-label="ลบรูป"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
          ${REFS.length < 8 ? '<label class="ref add" for="refin" style="cursor:pointer">+ เพิ่มรูป<input id="refin" type="file" accept="image/*" multiple hidden></label>' : ''}</div></section>
        <section class="card">
          <label class="f" for="product">ชื่อสินค้า<input id="product" type="text" maxlength="120" value="${esc(D.product)}"></label>
          <label class="f" for="price">ราคา / โปร<input id="price" type="text" maxlength="40" placeholder="เช่น ฿199" value="${esc(D.price)}"></label>
          <label class="f" for="details">จุดเด่นที่อยากให้พูด<textarea id="details" rows="3" maxlength="600">${esc(D.details)}</textarea></label>
        </section>${common}`);
    } else {
      stepShell(`<p class="muted">ใส่สินค้า 2–5 ชิ้น เรียงจากอันดับ 1 (ดีที่สุด) · คลิปจะนับถอยหลังไปหาอันดับ 1</p>
        ${D.items.map((it, i) => `<section class="card" style="gap:8px"><div class="row between"><b style="font-size:20px">#${i + 1}</b>
            ${D.items.length > 2 ? `<button type="button" class="chip" data-rmitem="${i}" style="min-height:32px;padding:2px 10px;font-size:12px">ลบ</button>` : ''}</div>
          <div class="row" style="gap:10px;align-items:flex-start">
            <label class="ref ${ITEMF[i] ? '' : 'add'}" for="itf${i}" style="cursor:pointer;flex:none">${ITEMF[i] ? `<img src="${URL.createObjectURL(ITEMF[i])}" alt="">` : '+ รูป'}<input id="itf${i}" data-itf="${i}" type="file" accept="image/*" hidden></label>
            <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0">
              <input type="text" data-it="${i}:name" maxlength="40" placeholder="ชื่อสินค้า" value="${esc(it.name)}" aria-label="ชื่อสินค้าอันดับ ${i + 1}">
              <input type="text" data-it="${i}:price" maxlength="20" placeholder="ราคา เช่น ฿99" value="${esc(it.price)}" aria-label="ราคาอันดับ ${i + 1}">
            </div></div>
          <input type="text" data-it="${i}:note" maxlength="120" placeholder="ทำไมถึงชอบ (สั้นๆ)" value="${esc(it.note)}" aria-label="เหตุผลอันดับ ${i + 1}">
          <input type="url" inputmode="url" data-it="${i}:link" maxlength="300" placeholder="ลิงก์ Affiliate ของชิ้นนี้ (ไม่บังคับ)" value="${esc(it.link)}" aria-label="ลิงก์อันดับ ${i + 1}">
        </section>`).join('')}
        ${D.items.length < 5 ? '<button type="button" class="btn dark" id="additem">+ เพิ่มสินค้า</button>' : ''}
        <section class="card"><label class="f" for="product">หัวข้อคลิป (ไม่บังคับ)<input id="product" type="text" maxlength="120" placeholder="เช่น ของกินเล่นใต้ 100 บาท" value="${esc(D.product)}"></label></section>
        ${common}`);
    }
    const fields = ['product', 'price', 'details', 'useLogo'];
    const readItems = () => app.querySelectorAll('[data-it]').forEach((el) => { const [i, k] = el.dataset.it.split(':'); D.items[Number(i)][k] = el.value; });
    bindChips([]);
    app.querySelectorAll('[data-cs]').forEach((b) => b.onclick = () => { readInputs(fields); readItems(); D.captionStyle = b.dataset.cs; drawStep(); });
    const ri = $('#refin'); if (ri) ri.onchange = (e) => { readInputs(fields); REFS = [...REFS, ...[...e.target.files].filter((f) => f.type.startsWith('image/'))].slice(0, 8); drawStep(); };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); REFS.splice(Number(b.dataset.rm), 1); drawStep(); });
    app.querySelectorAll('[data-itf]').forEach((el) => el.onchange = (e) => { readInputs(fields); readItems(); const f = e.target.files[0]; if (f) ITEMF[Number(el.dataset.itf)] = f; drawStep(); });
    app.querySelectorAll('[data-rmitem]').forEach((b) => b.onclick = () => { readInputs(fields); readItems(); const i = Number(b.dataset.rmitem); D.items.splice(i, 1); ITEMF.splice(i, 1); drawStep(); });
    const ai = $('#additem'); if (ai) ai.onclick = () => { readInputs(fields); readItems(); D.items.push({ name: '', price: '', note: '', link: '' }); drawStep(); };
    $('#next').onclick = () => {
      readInputs(fields); readItems();
      if (!top) {
        if (REFS.length < 1 && !D.fromWork) return toast('ใส่รูปสินค้าอย่างน้อย 1 รูป (แนะนำ 3 รูปขึ้นไป)');
        if (!D.product.trim()) return toast('ใส่ชื่อสินค้าก่อน');
      } else {
        if (D.items.some((it) => !it.name.trim())) return toast('ใส่ชื่อสินค้าให้ครบทุกอันดับ');
        if (!D.fromWork && D.items.some((_, i) => !ITEMF[i])) return toast('ใส่รูปให้ครบทุกอันดับ');
        if (D.items.some((it) => it.link && !/^https?:\/\/\S+$/i.test(it.link.trim()))) return toast('ลิงก์ต้องขึ้นต้นด้วย https://');
      }
      D.step = 3; drawStep();
    };
  } else if (s === 2 && D.style === 'v_remix') {
    const R = CAT.video.remix;
    if (D.remixAvatar && !AVS_LOADED) { loadAvatars().then(drawStep).catch((e) => toast(e.message)); }
    const price = () => (R.prices.base.find(([x]) => (D.videoSec || 30) <= x + 0.5) || R.prices.base.at(-1))[1] + (D.remixVoice ? R.prices.voice : 0) + (D.remixAvatar ? R.prices.avatar : 0);
    const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
    stepShell(`<section class="card"><b>คลิปตัวอย่าง (ไม่เกิน ${R.maxSec / 60} นาที)</b>
        ${VFILE ? `<video id="rxv" src="${URL.createObjectURL(VFILE)}" controls playsinline style="width:100%;max-height:380px;border-radius:12px;background:#000"></video>
          <div class="row between"><span class="muted">${esc(VFILE.name)} · ${fmt(D.videoSec || 0)}</span><label class="chip" for="vin" style="cursor:pointer">เปลี่ยนคลิป</label></div>`
          : '<label class="ref add" for="vin" style="width:100%;height:120px;cursor:pointer">+ เลือกคลิปจากเครื่อง (TikTok/Reels ที่ดาวน์โหลดมา หรือคลิปของคุณ)</label>'}
        <input id="vin" type="file" accept="video/*" hidden>
        <label class="f" for="product">จะเอาไปทำเรื่อง/สินค้าอะไร (ไม่บังคับ)<input id="product" type="text" maxlength="120" placeholder="เช่น เต้าหู้ไข่บ้านพรุ — ให้พรอมต์เปลี่ยนเป็นสินค้านี้" value="${esc(D.product)}"></label></section>
      <section class="card" style="gap:6px"><b>🧩 แกะพรอมต์ทีละฉาก <span class="badge b-lime">รวมในราคา</span></b>
        <span class="muted" style="font-size:13px">AI ดูทั้งคลิป แยกฉาก เขียนพรอมต์ภาษาอังกฤษพร้อมวางใน Google Flow + ภาพแต่ละฉาก + เคล็ดลับว่าทำไมคลิปนี้ปัง · ราคาตามความยาว: ${R.prices.base.map(([x, p]) => `≤${x < 60 ? `${x} วิ` : `${x / 60} นาที`} ${p}⭐`).join(' · ')}</span></section>
      <section class="card" style="gap:10px">
        <label class="row between" for="rxa"><span><b>🧑‍🎤 ใส่อวตาร/ตัวละครของฉัน</b> <span class="muted">+${R.prices.avatar} ดาว</span><br><span class="muted" style="font-size:13px">ได้พรอมต์ฉบับมีตัวละครคุณ + วิธีทำใน Flow</span></span><input id="rxa" type="checkbox" class="sw-in" ${D.remixAvatar ? 'checked' : ''}></label>
        ${D.remixAvatar ? (!AVS_LOADED ? LOAD('กำลังโหลดอวตาร…', true) : AVS.length ? `<div class="avgrid">${AVS.map((a) => `<button type="button" class="avcard" data-av="${a.id}" aria-pressed="${D.avatarId === a.id}"><img src="${a.img}" alt="" loading="lazy"><b>${esc(a.name)}</b></button>`).join('')}</div>
            <div class="grid2">${R.modes.map((m) => `<button type="button" class="card opt" data-amode="${m.id}" aria-pressed="${(D.avatarMode || 'replace') === m.id}"><b>${esc(m.label)}</b><span class="muted">${esc(m.hint)}</span></button>`).join('')}</div>
            ${(D.avatarMode || 'replace') === 'custom' ? `<label class="f" for="avatarNote">อยากให้อยู่ตรงไหน ทำอะไร<textarea id="avatarNote" rows="2" maxlength="200" placeholder="เช่น ยืนรีวิวสินค้าในฉากสุดท้าย">${esc(D.avatarNote || '')}</textarea></label>` : ''}`
          : '<a class="btn dark sm" href="#avatars?from=create">ยังไม่มีอวตาร · สร้างอวตารก่อน</a>') : ''}
      </section>
      <section class="card" style="gap:10px">
        <label class="row between" for="rxv2"><span><b>🎙️ เปลี่ยนเสียงเป็นเสียงของคุณ</b> <span class="muted">+${R.prices.voice} ดาว</span><br><span class="muted" style="font-size:13px">อัดเสียงพูดทับ ได้คลิปใหม่ที่เป็นเสียงคุณ</span></span><input id="rxv2" type="checkbox" class="sw-in" ${D.remixVoice ? 'checked' : ''}></label>
        ${D.remixVoice ? `<div class="grid2"><button type="button" class="btn ${REC.on ? '' : 'dark'}" id="recbtn">${REC.on ? `⏹ หยุดอัด ${REC.t}s` : VOICEB ? '🎙️ อัดใหม่' : '🎙️ เริ่มอัด (คลิปเล่นพร้อมกัน)'}</button>
            <label class="btn ghost" for="vofile" style="cursor:pointer">แนบไฟล์เสียง<input id="vofile" type="file" accept="audio/*" hidden></label></div>
          ${VOICEB ? `<audio src="${URL.createObjectURL(VOICEB)}" controls style="width:100%"></audio>` : '<span class="muted" style="font-size:13px">กดอัดแล้วพูดตามจังหวะคลิปที่เล่นอยู่ (คลิปปิดเสียงให้) · ยาวได้ไม่เกินคลิป</span>'}
          <span class="muted">เสียงเดิมในคลิป</span>${chipRow([{ id: 'off', label: 'ปิดเสียงเดิม' }, { id: 'low', label: 'เบาๆ (เก็บบรรยากาศ)' }, { id: 'mid', label: 'ปานกลาง' }], D.bg || 'low', 'bg', false)}` : ''}
      </section>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">ราคา</span><b class="num" style="font-size:24px">${price()} ดาว</b></div>
        <span class="muted">ทำคลิปจริงต่อใน <a href="${R.flow}" target="_blank" rel="noopener">Google Flow</a> ด้วยบัญชี Google ของคุณเอง (ใช้เครดิต Flow ของคุณ)</span></section>`, { disabled: !VFILE || REC.on });
    const keep = () => readInputs(['product', 'avatarNote']);
    $('#vin').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 400 * 1024 * 1024) return toast('ไฟล์ใหญ่เกิน 400MB');
      keep();
      const v = document.createElement('video'); v.preload = 'metadata';
      v.onloadedmetadata = () => { if (v.duration > R.maxSec + 1) return toast(`คลิปยาว ${Math.round(v.duration)} วิ เกิน ${R.maxSec / 60} นาที`); VFILE = f; D.videoSec = v.duration; drawStep(); };
      v.onerror = () => { VFILE = f; D.videoSec = 60; drawStep(); };
      v.src = URL.createObjectURL(f);
    };
    $('#rxa').onchange = (e) => { keep(); D.remixAvatar = e.target.checked; drawStep(); };
    $('#rxv2').onchange = (e) => { keep(); D.remixVoice = e.target.checked; drawStep(); };
    app.querySelectorAll('[data-av]').forEach((b) => b.onclick = () => { keep(); D.avatarId = Number(b.dataset.av); drawStep(); });
    app.querySelectorAll('[data-amode]').forEach((b) => b.onclick = () => { keep(); D.avatarMode = b.dataset.amode; drawStep(); });
    bindChips([], keep);
    const vo = $('#vofile'); if (vo) vo.onchange = (e) => { const f = e.target.files[0]; if (!f) return; keep(); VOICEB = f; drawStep(); };
    const rb = $('#recbtn'); if (rb) rb.onclick = async () => {
      keep();
      if (REC.on) return REC.stop();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
        const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); const chunks = [];
        const vid = $('#rxv'); if (vid) { vid.muted = true; vid.currentTime = 0; vid.play().catch(() => {}); }
        mr.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
        mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); clearInterval(REC.timer); REC.on = false; const type = mr.mimeType || 'audio/webm'; VOICEB = new File([new Blob(chunks, { type })], `voice.${/mp4/.test(type) ? 'm4a' : 'webm'}`, { type }); if (vid) vid.pause(); drawStep(); };
        REC = { on: true, t: 0, stop: () => mr.state !== 'inactive' && mr.stop() };
        REC.timer = setInterval(() => { REC.t++; const b = $('#recbtn'); if (b) b.textContent = `⏹ หยุดอัด ${REC.t}s`; if (REC.t >= Math.ceil(D.videoSec || 60)) REC.stop(); }, 1000);
        mr.start(); drawStep();
      } catch { toast('เปิดไมค์ไม่ได้ · อนุญาตไมโครโฟนในเบราว์เซอร์ หรือแนบไฟล์เสียงแทน'); }
    };
    $('#next').onclick = () => {
      keep();
      if (!VFILE) return toast('เลือกคลิปก่อน');
      if (D.remixAvatar && !D.avatarId) return toast('เลือกอวตารก่อน (หรือปิดตัวเลือกใส่อวตาร)');
      if (D.remixVoice && !VOICEB) return toast('อัดเสียงหรือแนบไฟล์เสียงก่อน');
      D.step = 5; drawStep();
    };
  } else if (s === 2 && D.style === 'v_self') {
    const multi = VFILES.length > 1;
    if (multi) D.selfMode = 'voice';
    const voice = D.selfMode === 'voice';
    const cs = CAT.video.captionStyles;
    const total = VFILES.reduce((a, x) => a + x.sec, 0);
    const maxS = CAT.video.selfMaxSec;
    stepShell(`<section class="card"><b>คลิปของคุณ (รวมไม่เกิน ${maxS / 60} นาที · ต่อได้ถึง 8 คลิป)</b>
        <span class="muted">ถ่ายเอง หรือคลิปจาก Google Flow / AI ตัวอื่น — หลายคลิปจะต่อกันตามลำดับ แล้ว AI ดูภาพเขียนบทพากย์ไทยให้</span>
        ${VFILE && !multi ? `<video src="${URL.createObjectURL(VFILE)}" controls playsinline muted style="width:100%;max-height:420px;border-radius:12px;background:#000"></video>` : ''}
        ${VFILES.length ? `<div style="display:flex;flex-direction:column;gap:6px">${VFILES.map((x, i) => `<div class="row between" style="gap:6px"><span class="muted" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${i + 1}. ${esc(x.f.name)} · ${Math.round(x.sec)} วิ</span>
            ${multi ? `<button type="button" class="chip" data-up="${i}" ${i ? '' : 'disabled'} aria-label="เลื่อนขึ้น">↑</button><button type="button" class="chip" data-dn="${i}" ${i < VFILES.length - 1 ? '' : 'disabled'} aria-label="เลื่อนลง">↓</button>` : ''}
            <button type="button" class="chip" data-rm="${i}" aria-label="ลบคลิป">✕</button></div>`).join('')}</div>
          <div class="row between"><b>รวม ${Math.round(total)} วิ</b>${VFILES.length < 8 ? '<label class="chip" for="vin" style="cursor:pointer">+ เพิ่มคลิป</label>' : ''}</div>`
          : `<label class="ref add" for="vin" style="width:100%;height:120px;cursor:pointer">+ เลือกคลิปจากเครื่อง (เลือกได้หลายคลิป)</label>${D.fromWork ? '<span class="muted">หรือใช้คลิปจากงานเดิม</span>' : ''}`}
        <input id="vin" type="file" accept="video/*" multiple hidden></section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>ทำอะไรกับเสียง</h2>
        ${multi ? '<span class="muted">หลายคลิป = AI ดูภาพแล้วพากย์ไทยทับทั้งเรื่อง</span>' : ''}
        <div class="grid2"><button type="button" class="card opt" data-mode="subs" aria-pressed="${!voice}" ${multi ? 'disabled' : ''}><b>ใส่ซับจากเสียงพูด</b><span class="muted">AI ฟังแล้วทำซับ แก้คำผิดได้ก่อนตัด</span></button>
        <button type="button" class="card opt" data-mode="voice" aria-pressed="${voice}"><b>AI ดูภาพ + พากย์ทับ</b><span class="muted">พูดตรงกับภาพในคลิป +${CAT.video.selfPrices.voiceExtra} ดาว</span></button></div></section>
      <section class="card">
        <label class="f" for="product">ชื่อสินค้า${voice ? '' : ' (ช่วยให้ซับสะกดถูก)'}<input id="product" type="text" maxlength="120" placeholder="เช่น เต้าหู้ไข่ ตราบ้านพรุ" value="${esc(D.product)}"></label>
        <label class="f" for="price">ราคา / โปร (ป้ายมุมจอ)<input id="price" type="text" maxlength="40" placeholder="เช่น ฿59" value="${esc(D.price)}"></label>
        <label class="f" for="hookText">ข้อความฮุค 3 วิแรก (ไม่บังคับ)<input id="hookText" type="text" maxlength="40" placeholder="เช่น ของดีหาดใหญ่ที่ต้องลอง!" value="${esc(D.hookText)}"></label>
        ${voice ? `<label class="f" for="details">จุดเด่นที่อยากให้ AI พูด<textarea id="details" rows="3" maxlength="600">${esc(D.details)}</textarea></label>` : ''}
      </section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ซับ</h2>
        <div class="grid2">${cs.map((c) => `<button type="button" class="card opt" data-cs="${c.id}" aria-pressed="${D.captionStyle === c.id}" style="align-items:center">
          <span class="capdemo cap-${c.id}">ซับตัวอย่าง</span><span class="muted">${esc(c.label)}</span></button>`).join('')}</div></section>
      <section class="card">
        <label class="row between" for="useLogo"><span><b>ใส่โลโก้ร้าน</b><br><span class="muted">${ME.brand?.logo ? 'มุมขวาบน' : 'ยังไม่มีโลโก้ในชุดแบรนด์'}</span></span>
          <input id="useLogo" type="checkbox" class="sw-in" ${D.useLogo && ME.brand?.logo ? 'checked' : ''} ${ME.brand?.logo ? '' : 'disabled'}></label>
        ${voice ? `<label class="row between" for="keepAudio"><span><b>เก็บเสียงต้นฉบับเบาๆ</b><br><span class="muted">เช่น เสียงทอด เสียงบรรยากาศ</span></span><input id="keepAudio" type="checkbox" class="sw-in" ${D.keepAudio ? 'checked' : ''}></label>` : ''}
      </section>`);
    const fields = ['product', 'price', 'hookText', 'details', 'useLogo', 'keepAudio'];
    const sync = () => { VFILE = VFILES[0]?.f || null; D.videoSec = VFILES.reduce((a, x) => a + x.sec, 0); drawStep(); };
    const dur = (f) => new Promise((ok) => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => ok(v.duration || 8); v.onerror = () => ok(8); v.src = URL.createObjectURL(f); });
    $('#vin').onchange = async (e) => {
      const fs = [...e.target.files]; if (!fs.length) return;
      readInputs(fields);
      for (const f of fs) {
        if (VFILES.length >= 8) { toast('ต่อได้สูงสุด 8 คลิป'); break; }
        if (f.size > 400 * 1024 * 1024) { toast(`${f.name} ใหญ่เกิน 400MB`); continue; }
        const sec = await dur(f);
        if (VFILES.reduce((a, x) => a + x.sec, 0) + sec > maxS + 1) { toast(`รวมเกิน ${maxS / 60} นาที — ข้าม ${f.name}`); continue; }
        VFILES.push({ f, sec });
      }
      sync();
    };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); VFILES.splice(+b.dataset.rm, 1); sync(); });
    app.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => { readInputs(fields); const i = +b.dataset.up; [VFILES[i - 1], VFILES[i]] = [VFILES[i], VFILES[i - 1]]; sync(); });
    app.querySelectorAll('[data-dn]').forEach((b) => b.onclick = () => { readInputs(fields); const i = +b.dataset.dn; [VFILES[i + 1], VFILES[i]] = [VFILES[i], VFILES[i + 1]]; sync(); });
    app.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { readInputs(fields); D.selfMode = b.dataset.mode; drawStep(); });
    app.querySelectorAll('[data-cs]').forEach((b) => b.onclick = () => { readInputs(fields); D.captionStyle = b.dataset.cs; drawStep(); });
    $('#next').onclick = () => {
      readInputs(fields);
      if (!VFILE && !D.fromWork) return toast('เลือกคลิปก่อน');
      if (voice && !D.product.trim()) return toast('ใส่ชื่อสินค้าก่อน');
      D.step = 3; drawStep();
    };
  } else if (s === 2 && D.kind === 'video') {
    const st = CAT.video.styles.find((x) => x.id === D.style);
    const thumbs = (arr, key, max, id) => `<div class="refs">${arr.map((f, i) => `<button type="button" class="ref" data-rm="${key}:${i}" aria-label="ลบรูป"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
      ${arr.length < max ? `<label class="ref add" for="${id}" style="cursor:pointer">+ เพิ่มรูป<input id="${id}" type="file" accept="image/*" multiple hidden></label>` : ''}</div>`;
    stepShell(`<p class="muted">แนว: <b style="color:var(--fg)">${esc(st.label)}</b></p>
      ${st.variants?.length ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>ลูกเล่นตอนเปิด</h2>
        ${chipRow([{ id: 'random', label: '🎲 สุ่มให้' }, ...st.variants], D.variant || 'random', 'variant', false)}
        <span class="muted">สุ่มให้ = ทุกคลิปไม่ซ้ำกัน ลงคลิปถี่ๆ คนดูไม่เบื่อ</span></section>` : ''}
      <section class="card"><b>รูปสินค้า (ต้องมีอย่างน้อย 1 รูป)</b><span class="muted">รูปแรกจะถูกตัดพื้นหลังแล้วพุ่งออกมาตอนเปิด ใส่ได้ 3 รูป หลายมุมยิ่งดี</span>
        ${thumbs(REFS, 'p', 3, 'refin')}${D.fromWork && !REFS.length ? '<span class="muted">ใช้รูปจากงานเดิม</span>' : ''}</section>
      <section class="card">
        <label class="f" for="product">ชื่อสินค้า<input id="product" type="text" maxlength="120" placeholder="เช่น เซรั่มวิตซี ขวดฟ้า" value="${esc(D.product)}"></label>
        <label class="f" for="price">ราคา / โปร (ขึ้นป้ายในคลิป)<input id="price" type="text" maxlength="40" placeholder="เช่น ฿199 หรือ ลด 50%" value="${esc(D.price)}"></label>
        <label class="f" for="details">จุดเด่นที่อยากให้พูด<textarea id="details" rows="3" maxlength="600" placeholder="เช่น ซึมไว ไม่เหนียว กลิ่นหอม ขายดีอันดับ 1 ในร้าน">${esc(D.details)}</textarea></label>
      </section>
      <section class="card"><b>แคปรีวิวลูกค้า (ไม่บังคับ)</b><span class="muted">ภาพหน้าจอรีวิวจาก Shopee / TikTok จะเด้งแปะในคลิป ใส่ได้ 3 รูป</span>${thumbs(REVS, 'r', 3, 'revin')}</section>`);
    const fields = ['product', 'price', 'details'];
    bindChips([]);
    const addFiles = (arr, e) => [...arr, ...[...e.target.files].filter((f) => f.type.startsWith('image/'))].slice(0, 3);
    const ri = $('#refin'); if (ri) ri.onchange = (e) => { readInputs(fields); REFS = addFiles(REFS, e); drawStep(); };
    const rv = $('#revin'); if (rv) rv.onchange = (e) => { readInputs(fields); REVS = addFiles(REVS, e); drawStep(); };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); const [k, i] = b.dataset.rm.split(':'); (k === 'p' ? REFS : REVS).splice(Number(i), 1); drawStep(); });
    $('#next').onclick = () => {
      readInputs(fields);
      if (!REFS.length && !D.fromWork) return toast('ใส่รูปสินค้าอย่างน้อย 1 รูป');
      if (!D.product.trim()) return toast('ใส่ชื่อสินค้าก่อน');
      D.step = 3; drawStep();
    };
  } else if (s === 2) {
    const st = CAT.styles.find((x) => x.id === D.style);
    const ag = st.agent;
    stepShell(`<p class="muted">แนว: <b style="color:var(--fg)">${esc(st.label)}</b></p>
      <section class="card">
        ${ag ? digestCard() : ''}
        <label class="f" for="product">${ag ? 'แผน / ทรัพย์ / หัวข้อ' : 'ชื่อสินค้า / เรื่อง'}<input id="product" type="text" maxlength="120" placeholder="${ag ? 'เช่น ประกันสุขภาพเหมาจ่าย, คอนโดใกล้ ม.อ.' : 'เช่น ข้าวมันไก่ต้ม, เซรั่มวิตซี'}" value="${esc(D.product)}"></label>
        ${st.text ? `<label class="f" for="headline">ข้อความหลักบนภาพ (สั้นๆ)<input id="headline" type="text" maxlength="60" placeholder="เช่น เปิดใหม่! อร่อยต้องลอง" value="${esc(D.headline)}"></label>
        ${TEXT_PRESETS[st.id] ? `<div style="display:flex;flex-direction:column;gap:6px"><span class="muted" style="font-size:13px">แนวข้อความสำหรับ${esc(st.label)} · แตะเพื่อใช้</span>
          <div class="chips">${TEXT_PRESETS[st.id].map(([h, sub], i) => `<button type="button" class="chip" data-preset="${i}" style="min-height:34px;padding:5px 12px;font-size:13px">${esc(h)}${sub ? ` · <span class="muted">${esc(sub)}</span>` : ''}</button>`).join('')}</div></div>` : ''}
        <label class="f" for="price">${st.pr ? 'ข้อความรอง (ไม่บังคับ)' : st.id === 'agent_listing' ? 'ราคา (ไม่บังคับ)' : ag ? 'ข้อความรอง / ข้อเสนอเด่น (ไม่บังคับ)' : 'ราคา / โปร (ไม่บังคับ)'}<input id="price" type="text" maxlength="40" placeholder="${st.pr ? 'เช่น ขอเชิญร่วมงาน' : st.id === 'agent_listing' ? 'เช่น 2.59 ล้าน / เช่า 8,500/เดือน' : ag ? 'เช่น ปรึกษาฟรี ไม่มีค่าใช้จ่าย' : 'เช่น 59.- หรือ ซื้อ 1 แถม 1'}" value="${esc(D.price)}"></label>` : ''}
        <label class="f" for="details">${ag ? 'ข้อมูล / จุดเด่น (AI ใช้เฉพาะที่ใส่ไว้)' : 'รายละเอียดเพิ่ม (ไม่บังคับ)'}<textarea id="details" rows="${ag ? 5 : 3}" maxlength="600" placeholder="${st.pr ? 'เนื้อหาประกาศ ผู้เข้าร่วม เงื่อนไข บรรยากาศที่อยากได้' : ag ? 'เช่น ค่าห้อง 5,000/คืน ผ่าตัดเหมาจ่าย · หรือ 3 นอน 2 น้ำ 52 ตร.ว.' : 'จุดเด่น วัตถุดิบ กลุ่มลูกค้า บรรยากาศที่อยากได้'}">${esc(D.details)}</textarea></label>
        <div id="warn"></div>
      </section>
      ${st.pr ? `<section class="card"><b>ข้อมูลบนภาพ</b>${infoFields(['org', 'date', 'place', 'contact'])}</section>` : ''}
      ${st.ad ? `<section class="card"><b>ข้อมูลบนโปสเตอร์</b><span class="muted">ใส่รูปสินค้าจริง/โปสเตอร์เดิมด้านล่าง AI จะทำให้ดูพรีเมียมขึ้น · สาขาและเบอร์โทรระบบพิมพ์เอง สะกดถูกแน่นอน</span>${infoFields(['sub', 'feats', 'place', 'contact'])}</section>` : ''}
      ${st.id === 'model_show' ? `<section class="card"><b>นางแบบ / นายแบบ</b>${chipRow(CAT.modelWho, D.modelWho, 'modelWho', false)}
        <b>ลุค</b>${chipRow(CAT.modelLooks, D.modelLook, 'modelLook', false)}
        <span class="muted">${D.modelLook === 'glam' ? 'เซ็กซี่ระดับแคตตาล็อกชุดว่ายน้ำ/ชุดชั้นใน ไม่โป๊ ไม่ส่อเพศ · TikTok/Facebook/Shopee อาจจำกัดการมองเห็นโพสต์ที่เซ็กซี่มาก ถ้าใช้ยิงแอด เลือก "สุภาพ" จะผ่านง่ายกว่า' : 'เหมาะทุกแพลตฟอร์ม และยิงแอดได้'} · นางแบบ/นายแบบเป็นบุคคลสมมติ (ผู้ใหญ่) สร้างโดย AI</span></section>` : ''}
      ${ag ? `<section class="card"><b>ข้อมูลตัวแทนบนภาพ (ไม่บังคับ)</b>${infoFields(st.id === 'agent_listing' ? ['place', 'contact', 'license'] : ['org', 'contact', 'license'])}</section>` : ''}
      <section class="card"><b>${st.pr ? 'รูปประกอบ (ไม่บังคับ)' : ag ? ({ agent_listing: 'รูปทรัพย์จริง (แนะนำ)', agent_profile: 'รูปตัวคุณ (แนะนำ)' }[st.id] || 'รูปประกอบ (ไม่บังคับ)') : 'ภาพสินค้าจริง (ไม่บังคับ แต่แนะนำ)'}</b><span class="muted">${st.pr ? 'เช่น รูปสถานที่ บุคคล โลโก้งาน ใส่ได้ 3 รูป' : ag ? 'รูปที่ใส่ตรงนี้ AI จะใช้เป็นของจริง (บ้าน รถ หน้าคุณ) ไม่แต่งใหม่ · โปสเตอร์ที่ให้ AI สรุป ใส่ในกล่องด้านบนแทน' : 'ใส่ได้ 3 รูป AI จะใช้สินค้าจริงของคุณ ไม่แต่งสินค้าใหม่'}</span>
        <div class="refs">${REFS.map((f, i) => `<button type="button" class="ref" data-rm="${i}" aria-label="ลบรูปที่ ${i + 1}"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
          ${REFS.length < 3 ? '<label class="ref add" for="refin" style="cursor:pointer">+ เพิ่มรูป<input id="refin" type="file" accept="image/*" multiple hidden></label>' : ''}</div>
        ${D.fromWork && !REFS.length ? '<span class="muted">ใช้รูปสินค้าจากงานเดิม</span>' : ''}</section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>คอนเซปต์ (เลือกได้ 5)</h2>${chipRow(CAT.concepts, D.concepts, 'concepts', true)}</section>
      <section style="display:flex;flex-direction:column;gap:10px"><h2>ขนาดภาพ</h2>${chipRow(CAT.ratios, D.ratio || st.ratio, 'ratio', false)}</section>
      <section class="card">
        <label class="row between" for="useLogo"><span><b>ใส่โลโก้ร้านมุมขวาบน</b><br><span class="muted">${ME.brand?.logo ? 'ใช้โลโก้จากชุดแบรนด์' : 'ยังไม่มีโลโก้ · ตั้งค่าในโปรไฟล์ > ชุดแบรนด์'}</span></span>
          <input id="useLogo" type="checkbox" class="sw-in" ${D.useLogo && ME.brand?.logo ? 'checked' : ''} ${ME.brand?.logo ? '' : 'disabled'}></label>
        ${st.text && ME.brand?.shopName ? `<label class="row between" for="showShop"><span><b>ใส่ชื่อร้านบนภาพ</b><br><span class="muted">${esc(ME.brand.shopName)}</span></span><input id="showShop" type="checkbox" class="sw-in" ${D.showShop ? 'checked' : ''}></label>` : ''}
      </section>`);
    bindChips(['concepts'], (k) => { if (k === 'concepts' && D.concepts.length > 5) { D.concepts.pop(); drawStep(); toast('เลือกได้สูงสุด 5'); } if (k === 'modelLook') { readInputs(['product', 'headline', 'price', 'details', 'useLogo', 'showShop']); drawStep(); } });
    const fields = ['product', 'headline', 'price', 'details', 'useLogo', 'showShop'];
    bindDigest(fields);
    app.querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => {
      const [h, sub] = TEXT_PRESETS[st.id][Number(b.dataset.preset)];
      $('#headline').value = h; if (sub && $('#price')) $('#price').value = sub;
      app.querySelectorAll('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    const ri = $('#refin'); if (ri) ri.onchange = (e) => { readInputs(fields); readInfo(); REFS = [...REFS, ...[...e.target.files].filter((f) => f.type.startsWith('image/'))].slice(0, 3); drawStep(); };
    app.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { readInputs(fields); readInfo(); REFS.splice(Number(b.dataset.rm), 1); drawStep(); });
    $('#next').onclick = () => {
      readInputs(fields); readInfo();
      if (!D.product.trim() && !D.headline?.trim() && !D.details.trim()) return toast('ใส่ชื่อสินค้าหรือรายละเอียดอย่างน้อย 1 อย่าง');
      D.step = 3; drawStep();
    };
  } else if (s === 3) {
    const saved = ME.hashtags || [];
    const vidAll = D.kind === 'video';
    const vid = vidAll && !(D.style === 'v_self' && D.selfMode !== 'voice') && D.style !== 'v_drama' && D.style !== 'v_series' && D.style !== 'v_motion' && D.style !== 'v_avatar'; // มีบทพากย์ (ละคร AI เลือกเสียงเอง)
    const fm = vid && !INFO_IDS.includes(D.style) ? CAT.video.formulas.filter((f) => !(D.style === 'v_top' && (f.dialogue || f.id === 'pas' || f.id === 'story'))) : [];
    if (vid && fm.length && (!D.formula || !fm.some((f) => f.id === D.formula))) D.formula = (fm.find((f) => f.rec.includes(D.goal)) || fm[0]).id;
    const dlg = vid && fm.find((f) => f.id === D.formula)?.dialogue;
    if (dlg) D.premiumVoice = false;
    stepShell(`${vid && fm.length ? `<h1 style="font-size:22px">เล่าเรื่องแบบไหน?</h1>
      <div class="grid2">${fm.map((f) => `<button type="button" class="card opt" data-formula="${f.id}" aria-pressed="${D.formula === f.id}">
        <b>${esc(f.label)}${f.rec.includes(D.goal) ? ' <span class="badge b-lime">แนะนำ</span>' : ''}</b><span class="muted">${esc(f.desc)}</span></button>`).join('')}</div>
      <h2>สไตล์การเขียน</h2>` : `<h1 style="font-size:22px">${D.style?.startsWith('v_pr') || D.goal === 'pr' ? 'โทนแคปชั่น (งานประชาสัมพันธ์ใช้ภาษาทางการให้อัตโนมัติ)' : 'แคปชั่นสไตล์ไหน?'}</h1>`}
      <p class="muted">AI เขียนแคปชั่นให้ 1 แบบ ใช้ได้ทุกแพลตฟอร์ม · เลือกสไตล์การเขียน${D.link ? ' · ใส่ลิงก์ให้' : ''}</p>
      ${chipRow(CAT.tones, D.tone || CAT.tones[0], 'tone', false)}
      <section style="display:flex;flex-direction:column;gap:10px"><h2>แฮชแท็กประจำ</h2>
        ${saved.length ? chipRow(saved, D.hashtags, 'hashtags', true) : '<p class="muted">ยังไม่มีแฮชแท็กประจำ</p>'}
        <div class="row" style="gap:8px"><input type="text" id="newTag" placeholder="#แท็กใหม่" aria-label="เพิ่มแฮชแท็กประจำ"><button type="button" class="btn sm dark" id="saveTag">บันทึกแท็ก</button></div></section>
      <label class="f" for="extraTags">แท็กเพิ่มเฉพาะงานนี้<input id="extraTags" type="text" placeholder="#โปรเดือนนี้ #ของมันต้องมี" value="${esc(D.extraTags)}"></label>
      <span class="muted">AI จะเติมแท็กที่เกี่ยวข้องให้อีก 5–8 แท็ก</span>
      ${vidAll ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>เพลงประกอบ</h2>
        ${chipRow(CAT.video.music, D.music || 'auto', 'music', false)}<span class="muted">เพลงแต่งเองของ Mc Rich ไม่ติดลิขสิทธิ์${vid ? '' : ' · เปิดเบาๆ ใต้เสียงพูด'}</span></section>` : ''}
      ${vid ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>${dlg ? 'เสียงคนที่ 1 (คนป้ายยา)' : 'เสียงพากย์'}</h2>
        ${dlg ? '<span class="muted">บทคุยกัน 2 คน · เสียงคนที่ 2 ระบบเลือกเพศตรงข้ามให้อัตโนมัติ</span>' : ''}
        ${CAT.video.premiumVoices.length && !dlg ? `<div class="grid2"><button type="button" class="card opt" data-prem="0" aria-pressed="${!D.premiumVoice}"><b>มาตรฐาน</b><span class="muted">รวมในราคา</span></button>
          <button type="button" class="card opt" data-prem="1" aria-pressed="${!!D.premiumVoice}"><b>พรีเมียม</b><span class="muted">เสียงเนียนขึ้น +${CAT.video.premiumExtra} ดาว</span></button></div>` : ''}
        ${chipRow((D.premiumVoice ? CAT.video.premiumVoices : CAT.video.voices).map((v) => ({ id: v.id, label: (v.gender === 'female' ? '👩 ' : '👨 ') + v.label.replace('พรีเมียม · ', '') })), D.voice, 'voice', false)}</section>` : ''}`);
    if (!D.tone) D.tone = CAT.tones[0];
    if (vid) {
      const vl = D.premiumVoice ? CAT.video.premiumVoices : CAT.video.voices;
      if (!vl.some((v) => v.id === D.voice)) { D.voice = vl[0].id; app.querySelector(`.chip[data-k="voice"][data-v="${D.voice}"]`)?.setAttribute('aria-pressed', 'true'); }
      app.querySelectorAll('[data-prem]').forEach((b) => b.onclick = () => { readInputs(['extraTags']); D.premiumVoice = b.dataset.prem === '1'; D.voice = ''; drawStep(); });
      app.querySelectorAll('[data-formula]').forEach((b) => b.onclick = () => { readInputs(['extraTags']); D.formula = b.dataset.formula; drawStep(); });
    }
    bindChips(['hashtags']);
    const saveTag = async () => {
      const add = $('#newTag').value.split(/[\s,]+/).map((x) => x.trim().replace(/^#*/, '#')).filter((x) => x.length > 1);
      if (!add.length) return toast('พิมพ์แท็กก่อน');
      readInputs(['extraTags']);
      try {
        ME = await api('api/profile/hashtags', { method: 'PUT', body: { hashtags: [...new Set([...(ME.hashtags || []), ...add])] } });
        D.hashtags = [...new Set([...D.hashtags, ...add.filter((t) => (ME.hashtags || []).includes(t))])];
        toast('บันทึกเป็นแท็กประจำแล้ว'); drawStep();
      } catch (e) { toast(e.message); }
    };
    $('#saveTag').onclick = saveTag;
    $('#newTag').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveTag(); } };
    $('#next').onclick = () => { readInputs(['extraTags']); D.step = 4; drawStep(); };
  } else if (s === 4 && D.style === 'v_tips') {
    D.length = D.count === 5 ? 45 : 30;
    const total = CAT.video.prices[D.length] + (D.premiumVoice ? CAT.video.premiumExtra : 0);
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">จำนวนทิป</span><span>${D.count} ทิป (~${D.length} วิ)</span></div></div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">การ์ดความรู้ขยับได้ทีละข้อ + เสียงบรรยาย + ซับ</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.style === 'v_avatar') {
    const A = CAT.video.avatar, PR = D.quality === 'pro' && A.pro ? A.proPrices : A.prices, total = PR[D.length] || PR[30];
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">อวตาร</span><span>${esc(AVS.find((a) => a.id === D.avatarId)?.name || '')}</span></div>
        <div><span class="muted">ภาษา</span><span>${esc(A.langs.find((l) => l.id === D.lang)?.label || '')}</span></div>
        <div><span class="muted">ความยาว</span><span>~${D.length} วิ · 9:16 · 1080p</span></div>
        ${A.std && A.pro ? `<div><span class="muted">คุณภาพ</span><span>${D.quality === 'pro' ? 'พรีเมียม' : 'มาตรฐาน'}</span></div>` : ''}</div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">อวตารขยับปากตามเสียงจริง ใช้เวลา 3–10 นาที (อวตารใหม่ครั้งแรกนานขึ้นอีกนิด) · ไม่สำเร็จคืนดาวอัตโนมัติ</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.style === 'v_motion') {
    const total = CAT.video.motionPrice;
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">แนวช็อต</span><span>${esc(CAT.video.motionPresets.find((m) => m.id === D.preset)?.label || '')}</span></div>
        <div><span class="muted">รูปสินค้า</span><span>${REFS.length || D.fromWork ? 'ใช้รูปจริง' : 'ไม่มี (AI วาดเอง)'}</span></div>
        <div><span class="muted">ความยาว</span><span>ประมาณ 10 วิ · 9:16 · 720p</span></div></div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">วิดีโอเคลื่อนไหวจริงจาก AI รุ่นใหม่ มีดนตรีและเสียงเอฟเฟกต์ ใช้เวลา 2–6 นาที · ถ้าสร้างไม่สำเร็จคืนดาวอัตโนมัติ</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.style === 'v_series') {
    const total = (CAT.video.seriesPrices[D.scenes] || CAT.video.seriesPrices[4]) + (D.motion && CAT.video.seriesMotion ? (CAT.video.seriesMotion[D.scenes] || CAT.video.seriesMotion[4]).price : 0);
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">เรื่อง</span><span>${esc(D.seriesInfo ? `${D.seriesInfo.title} EP.${(D.seriesInfo.ep || 1) + 1}` : (D.product || 'ให้ AI ตั้งชื่อ'))}</span></div>
        <div><span class="muted">แนว</span><span>${esc(CAT.video.seriesGenres.find((g) => g.id === D.genre)?.label || '')}</span></div>
        <div><span class="muted">สไตล์ภาพ</span><span>${esc(CAT.video.art.find((a) => a.id === D.art)?.label || '')}</span></div>${D.motion && CAT.video.seriesMotion ? `<div><span class="muted">ตัวละครขยับ</span><span>${(CAT.video.seriesMotion[D.scenes] || CAT.video.seriesMotion[4]).n} ฉากเด่น (+${(CAT.video.seriesMotion[D.scenes] || CAT.video.seriesMotion[4]).price} ดาว)</span></div>` : ''}
        <div><span class="muted">ความยาว</span><span>${D.scenes} ฉาก (~${CAT.video.seriesLen[D.scenes]} วิ)</span></div></div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">AI เขียนบท วาดทุกฉาก พากย์หลายเสียง ใส่ซับชื่อตัวละคร ใช้เวลา 4–10 นาที</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.style === 'v_drama') {
    const total = CAT.video.dramaPrices[D.scenes] || CAT.video.dramaPrices[4];
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">แนวเรื่อง</span><span>${esc(CAT.video.genres.find((g) => g.id === D.genre)?.label || '')}</span></div>
        <div><span class="muted">สไตล์ภาพ</span><span>${esc(CAT.video.art.find((a) => a.id === D.art)?.label || '')}</span></div>
        <div><span class="muted">ฉาก</span><span>${D.scenes} ฉาก (~${D.scenes === 6 ? 45 : 30} วิ)</span></div></div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">AI เขียนบท วาดทุกฉาก พากย์หลายเสียงตามตัวละคร ใส่ซับชื่อคน และปิดท้ายด้วยสินค้าจริง ใช้เวลา 4–8 นาที</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.style === 'v_top') {
    D.length = D.items.length <= 3 ? 30 : 45;
    const total = CAT.video.prices[D.length] + (D.premiumVoice ? CAT.video.premiumExtra : 0);
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">สินค้า</span><span>${D.items.length} ชิ้น</span></div><div><span class="muted">ความยาวคลิป</span><span>ประมาณ ${D.length} วิ</span></div></div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">แคปชั่นมีรายการสินค้าพร้อมลิงก์แต่ละชิ้น (นับคลิกแยกได้)</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.style === 'v_self') {
    const sp = CAT.video.selfPrices;
    const base = D.videoSec <= 60 ? sp.subs[0] : D.videoSec <= 120 ? sp.subs[1] : sp.subs[2];
    const total = base + (D.selfMode === 'voice' ? sp.voiceExtra : 0) + (D.premiumVoice && D.selfMode === 'voice' ? CAT.video.premiumExtra : 0);
    stepShell(`<h1 style="font-size:22px">ราคา</h1>
      <div class="list kv"><div><span class="muted">ความยาวคลิป</span><span>${Math.round(D.videoSec) || '-'} วินาที</span></div>
        <div><span class="muted">ไม่เกิน 1 นาที / 2 นาที / 3 นาที</span><span>${sp.subs.join(' / ')} ดาว</span></div>
        ${D.selfMode === 'voice' ? `<div><span class="muted">AI เขียนบท + พากย์</span><span>+${sp.voiceExtra} ดาว</span></div>` : ''}</div>
      <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">รวม</span><b class="num" style="font-size:28px">${ICON.star}${total} ดาว</b></div>
        <span class="muted">${D.selfMode === 'voice' ? 'ได้คลิปพร้อมเสียงพากย์ + ซับ + เพลง + ป้ายราคา' : 'AI ถอดเสียงให้ตรวจแก้คำผิดก่อน แล้วค่อยตัดต่อ · แก้ซับแล้วตัดใหม่ฟรี 1 ครั้ง'}</span></section>
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4 && D.kind === 'video') {
    const price = (l) => CAT.video.prices[l] + (D.premiumVoice ? CAT.video.premiumExtra : 0);
    stepShell(`<h1 style="font-size:22px">ความยาวคลิป</h1>
      <div style="display:flex;flex-direction:column;gap:10px">${CAT.video.lengths.map((l) => `<button type="button" class="card opt tier" data-len="${l.id}" aria-pressed="${Number(D.length) === l.id}">
        <span class="row between" style="width:100%"><b>${esc(l.label)}</b><b class="num" style="color:var(--lime-text)">${ICON.star}${price(l.id)} ดาว</b></span>
        <span class="muted">${{ 15: 'สั้น กระชับ เหมาะ Reels/TikTok ป้ายยาเร็ว', 30: 'ยอดนิยม เล่าจุดเด่นได้ครบ', 45: 'เล่าละเอียด เหมาะสินค้าราคาสูง' }[l.id] || ''}</span></button>`).join('')}</div>
      <p class="muted">คลิป 9:16 1080p พร้อมซับไทย ป้ายราคา และปุ่มชวนซื้อ · ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะยืนยัน</p>`);
    app.querySelectorAll('[data-len]').forEach((b) => b.onclick = () => { D.length = Number(b.dataset.len); drawStep(); });
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 4) {
    const free = CAT.free.today + CAT.free.welcome;
    const rec = CAT.styles.find((x) => x.id === D.style)?.rec || 'std';
    // เข้าหน้านี้ครั้งแรกของแต่ละแนว: เลือกให้ถูกที่สุดก่อน (ฟรีถ้ามีโควตา ไม่งั้นตามที่แนะนำ)
    if (D.tierFor !== D.style) { D.tierFor = D.style; D.tier = free ? 'free' : rec; if (D.tier === 'free') D.versions = 1; }
    if (D.tier === 'free' && !free) D.tier = rec;
    const cost = (t) => t.free ? 0 : t.stars * D.versions;
    stepShell(`<h1 style="font-size:22px">เลือกคุณภาพ</h1>
      <div style="display:flex;flex-direction:column;gap:10px">${CAT.tiers.map((t) => {
        const dis = t.free && !free;
        return `<button type="button" class="card opt tier" data-tier="${t.id}" aria-pressed="${D.tier === t.id}" ${dis ? 'disabled' : ''}>
          <span class="row between" style="width:100%"><b>${esc(t.label)} <span class="muted">${esc(t.size)}</span>${t.id === rec ? ' <span class="badge b-lime">แนะนำงานนี้</span>' : ''}</b>
          <b class="num" style="color:var(--lime-text)">${t.free ? `ฟรี · เหลือ ${free}` : `${ICON.star}${cost(t)} ดาว`}</b></span>
          <span class="muted">${esc(t.note)}${dis ? ' · ภาพฟรีหมดแล้ว (ได้ใหม่พรุ่งนี้ 1 ภาพ)' : ''}</span></button>`;
      }).join('')}</div>
      ${D.tier !== 'free' ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>จำนวนภาพ (ได้หลายแบบให้เลือก)</h2>
        <div class="chips">${[1, 2, 3, 4].map((n) => `<button type="button" class="chip" data-n="${n}" aria-pressed="${D.versions === n}">${n} แบบ</button>`).join('')}</div></section>` : ''}
      <p class="muted">ยอดดาวคุณ ${num(CAT.stars)} ดาว · ยังไม่ตัดดาวจนกว่าจะกดยืนยันหน้าถัดไป</p>`);
    app.querySelectorAll('[data-tier]').forEach((b) => b.onclick = () => { D.tier = b.dataset.tier; if (D.tier === 'free') D.versions = 1; drawStep(); });
    app.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { D.versions = Number(b.dataset.n); drawStep(); });
    $('#next').onclick = () => { D.step = 5; drawStep(); };
  } else if (s === 5) reviewStep().catch((e) => toast(e.message));
}

function uploadWithProgress(url, fd, onp) {
  return new Promise((ok, bad) => {
    const x = new XMLHttpRequest();
    x.open('POST', url); x.withCredentials = true;
    x.upload.onprogress = (e) => { if (e.lengthComputable) onp(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} if (x.status >= 200 && x.status < 300) ok(j); else bad(new Error(j.error || `อัปโหลดไม่สำเร็จ (${x.status})`)); };
    x.onerror = () => bad(new Error('อัปโหลดไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่'));
    x.send(fd);
  });
}
function styleNote(x) {
  const V2 = CAT.video;
  return { v_flow: `เริ่ม ${V2.selfPrices.subs[0] + V2.selfPrices.voiceExtra} ดาว · ต่อคลิป + AI พากย์ตามภาพ`, v_pixel: `เริ่ม ${V2.seriesPrices[4]} ดาว · ซีรีส์ภาพพิกเซล`, v_stick: `เริ่ม ${V2.seriesPrices[4]} ดาว · เรื่องเล่าชีวิต`, v_remix: `เริ่ม ${V2.remix?.prices?.base?.[0]?.[1] || 9} ดาว · พรอมต์ Flow ทีละฉาก`, v_self: `เริ่ม ${V2.selfPrices.subs[0]} ดาว · ซับอัตโนมัติ`, v_top: `เริ่ม ${V2.prices[30]} ดาว · 2–5 สินค้า`, v_drama: `เริ่ม ${V2.dramaPrices[4]} ดาว · AI วาดฉาก+หลายเสียง`, v_series: `เริ่ม ${V2.seriesPrices[4]} ดาว · ต่อเป็นตอนๆ ได้`, v_motion: `${V2.motionPrice} ดาว · ภาพเคลื่อนไหวจริง ~10 วิ`, v_avatar: `เริ่ม ${V2.avatar?.std === false ? V2.avatar?.proPrices?.[15] : V2.avatar?.prices?.[15]} ดาว · พูด ไทย/EN/中文/Melayu`,
    v_show: `เริ่ม ${V2.prices[15]} ดาว · 2–8 รูป`, v_tips: `เริ่ม ${V2.prices[30]} ดาว · 3 หรือ 5 ทิป`, v_shop: `เริ่ม ${V2.prices[15]} ดาว · รูปร้าน+ข้อมูล`,
    v_pr_announce: `เริ่ม ${V2.prices[15]} ดาว · เสียงทางการ`, v_pr_recap: `เริ่ม ${V2.prices[15]} ดาว · จากรูปกิจกรรม` }[x.id] || `เริ่ม ${V2.prices[15]} ดาว · 9:16`;
}
const INFO_IDS = ['v_tips', 'v_shop', 'v_pr_announce', 'v_pr_recap', 'v_agent_plan', 'v_agent_tips', 'v_agent_listing'];
const infoFields = (keys) => {
  const L = { org: ['ชื่อหน่วยงาน / ร้าน', ME.brand?.shopName || ''], date: ['วัน เวลา', 'เช่น 5 ธ.ค. 69 เวลา 09.00 น.'], place: ['สถานที่', 'เช่น หอประชุม อบต.บ้านพรุ'], contact: ['ติดต่อ', 'เช่น โทร 074-xxx-xxx / LINE @...'], hours: ['เวลาเปิด', 'เช่น ทุกวัน 07.00–19.00'], license: ['เลขที่ใบอนุญาตตัวแทน/นายหน้า', 'ใส่แล้วจะขึ้นท้ายแคปชั่น'] };
  if (D.goal === 'agent') { L.org = ['สังกัด / บริษัท / ทีม', 'ใส่เฉพาะที่ได้รับอนุญาตให้ใช้ชื่อ']; L.place = ['ทำเล / ที่ตั้ง', 'เช่น ใกล้ ม.อ. หาดใหญ่']; L.contact = ['ติดต่อ', 'เช่น โทร 08x-xxx-xxxx / LINE @...']; }
  L.sub = ['ข้อความรองใต้หัวข้อ', 'เช่น หอม เข้มข้น สะใจกว่าเดิม!']; L.feats = ['จุดเด่นข้างไอคอน (คั่นด้วย , ไม่เกิน 3)', 'เช่น หิ้วง่าย, ละลายช้า, พกสะดวก'];
  if (D.style === 'ad_poster') { L.place = ['สาขา / ที่อยู่ (ระบบพิมพ์ให้คมชัด)', 'เช่น สาขาท่าสะอ้าน']; L.contact = ['เบอร์โทร (ระบบพิมพ์ให้คมชัด)', 'เช่น 080-516-1462']; }
  D.info = D.info || {};
  if (keys.includes('contact') && D.style === 'ad_poster' && !D.info.contact && ME.brand?.phone) D.info.contact = ME.brand.phone;
  if (keys.includes('org') && !D.info.org && ME.brand?.shopName && D.goal !== 'agent') D.info.org = ME.brand.shopName;
  return keys.map((k) => `<label class="f" for="info_${k}">${L[k][0]}<input id="info_${k}" type="text" maxlength="100" placeholder="${esc(L[k][1])}" value="${esc(D.info[k] || '')}"></label>`).join('');
};
let SRCF = [];
const digestCard = () => `<div class="card" style="background:var(--acc-card);border-color:var(--acc-line);gap:8px">
  <b>✨ ให้ AI สรุปจากโปสเตอร์ / โบรชัวร์ / ข้อความ</b>
  <span class="muted">แนบภาพโปสเตอร์ แผ่นพับ ตารางผลประโยชน์ หรือวางข้อความ AI จะสรุปจุดเด่นมาใส่ช่องด้านล่างให้แก้ต่อ (ใช้เฉพาะข้อมูลในเอกสาร ไม่แต่งตัวเลขเพิ่ม)</span>
  <div class="refs">${SRCF.map((f, i) => `<button type="button" class="ref" data-srm="${i}" aria-label="ลบเอกสาร"><img src="${URL.createObjectURL(f)}" alt=""><span>✕</span></button>`).join('')}
    ${SRCF.length < 4 ? '<label class="ref add" for="srcin" style="cursor:pointer">+ โปสเตอร์<input id="srcin" type="file" accept="image/*" multiple hidden></label>' : ''}</div>
  <textarea id="srctext" rows="3" maxlength="6000" placeholder="หรือวางข้อความจากโบรชัวร์ / ประกาศขาย / ไลน์บริษัท ที่นี่">${esc(D.srcText || '')}</textarea>
  <button type="button" class="btn dark" id="digest">สรุปให้เลย (ฟรี)</button><div id="dgout"></div></div>`;
function bindDigest(fields) {
  const keep = () => { readInputs(fields); readInfo(); const t = $('#srctext'); if (t) D.srcText = t.value; };
  const si = $('#srcin'); if (si) si.onchange = (e) => { keep(); SRCF = [...SRCF, ...[...e.target.files].filter((f) => f.type.startsWith('image/'))].slice(0, 4); drawStep(); };
  app.querySelectorAll('[data-srm]').forEach((b) => b.onclick = () => { keep(); SRCF.splice(Number(b.dataset.srm), 1); drawStep(); });
  const bt = $('#digest'); if (!bt) return;
  bt.onclick = async () => {
    keep();
    if (!SRCF.length && !String(D.srcText || '').trim()) return toast('แนบโปสเตอร์หรือวางข้อความก่อน');
    const fd = new FormData(); SRCF.forEach((f) => fd.append('src', f)); fd.append('text', D.srcText || ''); fd.append('agentType', D.agentType || 'insurance'); fd.append('style', D.style || '');
    bt.disabled = true; bt.textContent = 'AI กำลังอ่านเอกสาร… (10–30 วิ)';
    try {
      const r = await api('api/agent/digest', { method: 'POST', body: fd });
      if (r.product) D.product = r.product;
      if (r.headline) D.headline = r.headline;
      if (r.sub) D.price = r.sub;
      if (r.details) D.details = r.details;
      D.info = D.info || {};
      for (const [k, v] of Object.entries(r.info || {})) if (v && !D.info[k]) D.info[k] = v;
      D.digestNote = r.unclear || '';
      drawStep();
      toast('สรุปแล้ว ตรวจและแก้ข้อมูลก่อนไปต่อ');
      const o = $('#dgout'); if (o && D.digestNote) o.innerHTML = `<span class="muted">⚠️ ข้อมูลที่อ่านไม่ชัด/ขาด: ${esc(D.digestNote)}</span>`;
    } catch (e) { toast(e.message); bt.disabled = false; bt.textContent = 'สรุปให้เลย (ฟรี)'; }
  };
}
const readInfo = () => { D.info = D.info || {}; app.querySelectorAll('[id^="info_"]').forEach((el) => { D.info[el.id.slice(5)] = el.value; }); };
const payload = () => ({ ...D, hasPhotos: REFS.length > 0, hasVoice: !!VOICEB, hashtags: [...D.hashtags, ...String(D.extraTags || '').split(/[\s,]+/).filter(Boolean)] });
async function reviewStep() {
  stepShell('<p class="muted">กำลังคำนวณ…</p>', { next: 'ยืนยัน', disabled: true });
  const qt = await api('api/works/quote', { method: 'POST', body: payload() });
  const vid = D.kind === 'video';
  const st = (vid ? CAT.video.styles : CAT.styles).find((x) => x.id === D.style);
  const tier = vid ? null : CAT.tiers.find((t) => t.id === D.tier);
  const goal = CAT.goals.find((g) => g.id === D.goal);
  const vname = vid ? (D.premiumVoice ? CAT.video.premiumVoices : CAT.video.voices).find((v) => v.id === D.voice)?.label : '';
  const row = (k, v) => v ? `<div><span class="muted">${k}</span><span style="text-align:right">${esc(v)}</span></div>` : '';
  const label = qt.blocked ? 'สร้างไม่ได้' : qt.free ? 'ยืนยัน สร้างภาพฟรี' : qt.enough ? `ยืนยัน สร้าง · ${qt.cost} ดาว` : 'ดาวไม่พอ · เติมดาว';
  stepShell(`<h1 style="font-size:22px">ทบทวนก่อนสร้าง</h1>
    ${qt.blocked ? `<p role="alert" class="card" style="background:var(--bad-bg);color:var(--bad)">${esc(qt.blocked)}</p>` : ''}
    ${qt.warnings.length ? `<p role="alert" class="card" style="background:var(--warn-bg);color:var(--warn)">ระวังผิดกฎ อย./โฆษณาเกินจริง: ${esc(qt.warnings.join(', '))} · AI จะเลี่ยงคำเหล่านี้ในแคปชั่น แนะนำแก้ข้อความบนภาพ</p>` : ''}
    <div class="list kv">
      ${row('เป้าหมาย', goal.label)}${D.style === 'model_show' ? row('นางแบบ/นายแบบ', `${CAT.modelWho.find((x) => x.id === D.modelWho)?.label} · ${CAT.modelLooks.find((x) => x.id === D.modelLook)?.label}`) : ''}${D.goal === 'agent' || st.agent ? row('สายงาน', CAT.agentTypes.find((x) => x.id === (D.agentType || 'insurance'))?.label) : ''}${row('ลิงก์', D.link)}${row(vid ? 'แนวคลิป' : 'แนวภาพ', (D.alias && CAT.video.styles.find((x) => x.id === D.alias)?.label) || st.label)}${row('สินค้า', D.product)}${row('ข้อความบนภาพ', D.headline)}${row('ราคา/โปร', D.price)}
      ${row('คอนเซปต์', D.concepts.join(', '))}${vid ? '' : row('ขนาด', D.ratio) + row('ภาพสินค้าจริง', REFS.length ? `${REFS.length} รูป` : D.fromWork ? 'จากงานเดิม' : '')}
      ${vid ? '' : row('โลโก้', D.useLogo && ME.brand?.logo ? 'ใส่มุมขวาบน' : '')}${row('สไตล์การเขียน', D.tone)}${row('แฮชแท็ก', payload().hashtags.join(' '))}
      ${INFO_IDS.includes(D.style) ? row('รูป', REFS.length ? `${REFS.length} รูป` : (D.style === 'v_pr_announce' ? 'AI วาดพื้นหลังให้ (+5 ดาว)' : '')) + (D.style === 'v_tips' ? row('จำนวนทิป', `${D.count} ทิป`) : '') + Object.entries(D.info || {}).filter(([, v]) => v).map(([k, v]) => row({ org: 'หน่วยงาน/ร้าน', date: 'วันเวลา', place: 'สถานที่', contact: 'ติดต่อ', hours: 'เวลาเปิด' }[k] || k, v)).join('') + row('เสียงพากย์', vname) + row('เพลง', CAT.video.music.find((m) => m.id === D.music)?.label) + (D.style === 'v_tips' ? '' : row('ความยาว', `${D.length} วินาที`)) : ''}
      ${(!vid && (st.pr || st.agent || st.ad)) || (vid && st.agent) ? Object.entries(D.info || {}).filter(([, v]) => v).map(([k, v]) => row({ org: st.agent ? 'สังกัด' : 'หน่วยงาน', date: 'วันเวลา', place: st.agent ? 'ทำเล' : 'สถานที่', contact: 'ติดต่อ', license: 'ใบอนุญาต', hours: 'เวลาเปิด', sub: 'ข้อความรอง', feats: 'จุดเด่น' }[k] || k, v)).join('') : ''}
      ${D.style === 'v_avatar' ? row('อวตาร', AVS.find((a) => a.id === D.avatarId)?.name) + row('ภาษา', CAT.video.avatar.langs.find((l) => l.id === D.lang)?.label) + row('บท', D.scriptMode === 'own' ? 'บทของฉัน' : `AI เขียนจาก: ${D.product}`) + row('ความยาว', `~${D.length} วิ`) + row('ซับ', D.subs ? CAT.video.captionStyles.find((c) => c.id === D.captionStyle)?.label : 'ไม่ใส่') : ''}
      ${D.style === 'v_remix' ? row('คลิปตัวอย่าง', VFILE ? `${VFILE.name} · ${Math.round(D.videoSec)} วิ` : '') + row('ได้รับ', 'พรอมต์ทีละฉาก + ภาพแต่ละฉาก + เคล็ดลับ') + row('ใส่อวตาร', D.remixAvatar ? `${AVS.find((a) => a.id === D.avatarId)?.name || ''} · ${CAT.video.remix.modes.find((m) => m.id === (D.avatarMode || 'replace'))?.label}` : '') + row('เปลี่ยนเสียง', D.remixVoice ? `เสียงของคุณ · เสียงเดิม${{ off: 'ปิด', low: 'เบาๆ', mid: 'ปานกลาง' }[D.bg || 'low']}` : '') + row('สำหรับ', D.product) : ''}
      ${D.style === 'v_motion' ? row('สินค้า / เรื่อง', D.product) + row('แนวช็อต', CAT.video.motionPresets.find((m) => m.id === D.preset)?.label) + row('ไอเดีย', D.plot) + row('รูปสินค้า', REFS.length ? '1 รูป' : '') : ''}
      ${D.style === 'v_series' ? row('เรื่อง', D.seriesInfo ? `${D.seriesInfo.title} EP.${(D.seriesInfo.ep || 1) + 1}` : D.product) + row('แนวเรื่อง', CAT.video.seriesGenres.find((g) => g.id === D.genre)?.label) + row('เรื่องย่อ', D.plot) + row('สไตล์ภาพ', CAT.video.art.find((a) => a.id === D.art)?.label) + row('ความยาว', `${D.scenes} ฉาก`) : ''}
      ${D.style === 'v_drama' ? row('แนวเรื่อง', CAT.video.genres.find((g) => g.id === D.genre)?.label) + row('พล็อต', D.genre === 'free' ? D.plot : '') + row('สไตล์ภาพ', CAT.video.art.find((a) => a.id === D.art)?.label) + row('จำนวนฉาก', `${D.scenes} ฉาก`) + row('เพลง', CAT.video.music.find((m) => m.id === D.music)?.label) : ''}
      ${D.style === 'v_top' ? D.items.map((it, i) => row(`#${i + 1}`, `${it.name}${it.price ? ` · ${it.price}` : ''}${it.link ? ' · มีลิงก์' : ''}`)).join('') + row('สไตล์ตัดต่อ', CAT.video.styles.find((x) => x.id === 'v_top').variants.find((v) => v.id === D.variant)?.label || 'สุ่มให้') + row('สูตรเล่าเรื่อง', CAT.video.formulas.find((f) => f.id === D.formula)?.label) + row('เสียงพากย์', vname) + row('เพลง', CAT.video.music.find((m) => m.id === D.music)?.label) + row('ความยาว', `~${D.length} วินาที`) : ''}
      ${D.style === 'v_show' ? row('รูปสินค้า', `${REFS.length} รูป`) + row('สไตล์ตัดต่อ', CAT.video.styles.find((x) => x.id === 'v_show').variants.find((v) => v.id === D.variant)?.label || 'สุ่มให้') + row('สูตรเล่าเรื่อง', CAT.video.formulas.find((f) => f.id === D.formula)?.label) + row('เสียงพากย์', vname) + row('เพลง', CAT.video.music.find((m) => m.id === D.music)?.label) + row('ความยาว', `${D.length} วินาที`) : ''}
      ${D.style === 'v_remix' || D.style === 'v_top' || D.style === 'v_show' || D.style === 'v_drama' || D.style === 'v_series' || D.style === 'v_motion' || D.style === 'v_avatar' || INFO_IDS.includes(D.style) ? '' : D.style === 'v_self' ? row('คลิป', VFILES.length > 1 ? `${VFILES.length} คลิปต่อกัน · ${Math.round(D.videoSec)} วิ` : VFILE ? `${VFILE.name} · ${Math.round(D.videoSec)} วิ` : 'จากงานเดิม') + row('เสียง', D.selfMode === 'voice' ? `AI พากย์ทับ (${vname || ''})` : 'ซับจากเสียงพูด') + row('สไตล์ซับ', CAT.video.captionStyles.find((c) => c.id === D.captionStyle)?.label) + row('ฮุค', D.hookText) + row('เพลง', CAT.video.music.find((m) => m.id === D.music)?.label)
        : vid ? row('รูปสินค้า', REFS.length ? `${REFS.length} รูป` : '') + row('แคปรีวิว', REVS.length ? `${REVS.length} รูป` : '') + row('ลูกเล่นตอนเปิด', st.variants?.length ? (st.variants.find((x) => x.id === D.variant)?.label || 'สุ่มให้') : '') + row('สูตรเล่าเรื่อง', CAT.video.formulas.find((f) => f.id === D.formula)?.label) + row('เสียงพากย์', vname + (CAT.video.formulas.find((f) => f.id === D.formula)?.dialogue ? ' + คู่สนทนา' : '')) + row('เพลง', CAT.video.music.find((m) => m.id === D.music)?.label) + row('ความยาว', `${D.length} วินาที`) : row('คุณภาพ', `${tier.label} ${tier.size} × ${qt.versions} แบบ`)}
    </div>
    <section class="hero"><div class="row between"><span class="muted" style="font-weight:600">${qt.free ? 'ใช้ภาพฟรี' : 'ดาวที่ใช้'}</span>
      <b class="num" style="font-size:28px">${qt.free ? 'ฟรี' : `${ICON.star.replace('17', '24').replace('17', '24')} ${qt.cost}`}</b></div>
      <span class="muted">${qt.free ? `ภาพฟรีเหลือ ${qt.freeLeft.today + qt.freeLeft.welcome} ภาพ · ไม่มีลายน้ำ` : `ยอดคงเหลือหลังสร้าง ${num(qt.stars - qt.cost)} ดาว`} · สร้างไม่สำเร็จคืนให้อัตโนมัติ</span></section>
    ${(D.style === 'v_self' || D.style === 'v_remix') && VFILE ? '<p class="muted">อัปโหลดคลิปขณะใช้เน็ตมือถืออาจใช้เวลาสักครู่ ห้ามปิดหน้านี้จนขึ้นว่าส่งงานแล้ว</p>' : ''}
    <p class="muted">ใช้เวลาประมาณ ${vid ? '2–5 นาที' : '20–60 วินาที'} · ไฟล์เก็บบนเซิร์ฟเวอร์ ${CAT.keepDays} วัน ดาวน์โหลดเก็บไว้ด้วย</p>`, { next: label, nextId: 'go', disabled: !!qt.blocked });
  $('#go').onclick = async () => {
    if (!qt.free && !qt.enough) return go('topup');
    const b = $('#go'); b.disabled = true; b.textContent = 'กำลังส่งงาน…';
    const fd = new FormData(); fd.append('data', JSON.stringify(payload())); REFS.forEach((f) => fd.append('refs', f)); if (D.kind === 'video') REVS.forEach((f) => fd.append('revs', f));
    if (D.style === 'v_self' && VFILES.length) VFILES.forEach((x) => fd.append('video', x.f));
    else if ((D.style === 'v_self' || D.style === 'v_remix') && VFILE) fd.append('video', VFILE);
    if (D.style === 'v_remix' && D.remixVoice && VOICEB) fd.append('voice', VOICEB, VOICEB.name || 'voice.webm');
    if (D.style === 'v_top') ITEMF.slice(0, D.items.length).forEach((f) => fd.append('refs', f));
    try {
      const r = (D.style === 'v_self' || D.style === 'v_remix') && VFILE ? await uploadWithProgress('api/works', fd, (pc) => { b.textContent = `กำลังอัปโหลดคลิป ${pc}%`; }) : await api('api/works', { method: 'POST', body: fd });
      ME = r.me; CAT = null; D = null; REFS = []; REVS = []; VFILE = null; VFILES = []; VOICEB = null; ITEMF = []; try { sessionStorage.removeItem('mr_draft'); } catch {}
      go(`work?id=${r.id}`);
    } catch (e) { toast(e.message); b.disabled = false; b.textContent = label; }
  };
}

// ---------- ผลงานของฉัน ----------
const PLAT = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['shopee', 'Shopee'], ['lazada', 'Lazada'], ['line', 'LINE']];
const daysLeft = (d) => Math.max(0, Math.ceil((new Date(d) - Date.now()) / 864e5));
const WSTAT = { queued: ['รอคิว', 'b-lime'], working: ['กำลังสร้าง', 'b-lime'], review: ['รอตรวจซับ', 'b-warn'], done: ['เสร็จแล้ว', 'b-ok'], failed: ['ไม่สำเร็จ', 'b-warn'] };
let WF = (() => { try { return { kind: 'all', old: false, ...JSON.parse(localStorage.getItem('mr_wf') || '{}') }; } catch { return { kind: 'all', old: false }; } })();
async function worksView() {
  app.innerHTML = `${topbar()}<main><div class="row between" style="flex-wrap:wrap;gap:10px"><h1 style="font-size:22px;white-space:nowrap">ผลงานของฉัน</h1><span class="row" style="gap:8px"><a class="btn dark sm" href="#plan">ปฏิทิน</a><a class="btn dark sm" href="#auto">อัตโนมัติ</a><a class="btn sm" href="#create?new=1">+ สร้าง</a></span></div>
    <div class="chips" id="wf" role="group" aria-label="กรองผลงาน" style="gap:6px">${[['all', 'ทั้งหมด'], ['image', '🖼️ ภาพ'], ['video', '🎬 วิดีโอ']].map(([k, l]) => `<button type="button" class="chip" data-wk="${k}" aria-pressed="${WF.kind === k}" style="min-height:32px;padding:4px 12px;font-size:13px">${l}</button>`).join('')}
      <button type="button" class="chip" id="wsort" style="min-height:32px;padding:4px 12px;font-size:13px;margin-left:auto">${WF.old ? '📅 เก่า → ใหม่' : '📅 ใหม่ → เก่า'}</button></div>
    <div id="wl" class="grid2">${LOAD()}</div></main>${nav('works')}`;
  app.querySelectorAll('[data-wk]').forEach((b) => b.onclick = () => { WF.kind = b.dataset.wk; try { localStorage.setItem('mr_wf', JSON.stringify(WF)); } catch {} worksView(); });
  $('#wsort').onclick = () => { WF.old = !WF.old; try { localStorage.setItem('mr_wf', JSON.stringify(WF)); } catch {} worksView(); };
  let { items } = await api('api/works');
  const total = items.length;
  if (WF.kind !== 'all') items = items.filter((w) => (WF.kind === 'video' ? w.kind === 'video' : w.kind !== 'video'));
  items.sort((a, b) => (WF.old ? 1 : -1) * (new Date(a.createdAt || 0) - new Date(b.createdAt || 0)) || (WF.old ? a.id - b.id : b.id - a.id));
  if (total && !items.length) { $('#wl').innerHTML = `<p class="muted">ยังไม่มีผลงาน${WF.kind === 'video' ? 'วิดีโอ' : 'ภาพ'}</p>`; return; }
  if (!items.length) { $('#wl').outerHTML = richState('create', 'ยังไม่มีผลงาน', `มีภาพฟรีให้ ${ME.freeImages.today + ME.freeImages.welcome} ภาพ ลองสร้างชิ้นแรกกับริชเลย`, '<a class="btn cta" href="#create?new=1">สร้างผลงานแรก</a>'); return; }
  $('#wl').innerHTML = items.map((w) => `<a class="wcard" href="#work?id=${w.id}">
    <div class="wthumb">${w.files[0] ? `<img src="${w.files[0].thumb}" alt="" loading="lazy">` : ['queued', 'working'].includes(w.status) ? `<span class="ld-logo">${RICH('head', 56)}</span>` : w.status === 'failed' ? '<span style="font-size:34px" aria-hidden="true">⚠️</span>' : `<span class="muted">${w.purged ? 'ไฟล์ถูกลบแล้ว' : WSTAT[w.status]?.[0] || ''}</span>`}
      ${w.kind === 'video' ? '<span class="cnt">▶ คลิป</span>' : w.files.length > 1 ? `<span class="cnt">${w.files.length}</span>` : ''}</div>
    <b style="font-size:14px;line-height:1.3">${esc(w.title)}</b>${w.status === 'failed' && w.error ? `<span class="muted" style="font-size:12px;line-height:1.35;color:var(--bad)">${esc(String(w.error).slice(0, 70))}</span>` : ''}
    <span class="row between"><span class="badge ${WSTAT[w.status]?.[1]}">${WSTAT[w.status]?.[0]}</span>
      <span class="muted">${w.purged ? 'หมดอายุ' : Object.keys(w.posted || {}).length ? `โพสต์ ${Object.keys(w.posted).length} ที่` : `เหลือ ${daysLeft(w.expiresAt)} วัน`}</span></span></a>`).join('');
  if (items.some((w) => ['queued', 'working'].includes(w.status))) setTimeout(() => { if (location.hash.startsWith('#works')) { const y = window.scrollY; worksView().then(() => window.scrollTo(0, y)).catch(() => {}); } }, 5000);
}

// ผลแกะคลิป: พรอมต์ทีละฉาก (ฉบับเดิม / ฉบับมีอวตาร) + ภาพฉาก + เคล็ดลับ + ปุ่มไป Google Flow
let RXV = 'orig';
function remixHtml(w) {
  const r = w.params.remix, hasAv = !!r.avatar && r.scenes.some((x) => x.avatarPrompt);
  const ver = hasAv ? RXV : 'orig';
  const pr = (x) => (ver === 'avatar' && x.avatarPrompt ? x.avatarPrompt : x.prompt) + (r.look ? `\nStyle: ${r.look}` : '');
  const t = (x) => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`;
  const fr = (x) => w.files.find((f) => f.name === x.frame);
  return `<section class="hero" style="gap:8px"><b style="font-size:17px">🧩 ${esc(r.title || 'แกะคลิป')}</b><span>${esc(r.summary || '')}</span>
      <span class="muted" style="font-size:13px">${r.scenes.length} ฉาก${r.difficulty ? ` · ความยาก${esc(r.difficulty)}` : ''}${r.music ? ` · เพลง: ${esc(r.music)}` : ''}</span>
      <div class="grid2"><a class="btn" href="${esc(r.flow)}" target="_blank" rel="noopener">เปิด Google Flow ↗</a><button type="button" class="btn dark" id="rxall">คัดลอกพรอมต์ทั้งหมด</button></div>
      <span class="muted" style="font-size:12px">ใช้บัญชี Google ของคุณเอง · วางพรอมต์ทีละฉากใน Flow (Text to Video) หรือแนบภาพฉากเป็นภาพเริ่ม (Frames to Video)</span></section>
    ${r.voiceError ? `<p class="card" style="background:var(--warn-bg);color:var(--warn)">${esc(r.voiceError)}</p>` : ''}
    ${hasAv ? `<section class="card" style="gap:8px"><b>🧑‍🎤 ใส่ ${esc(r.avatar.name)} ลงคลิป</b>
      <div class="chips"><button type="button" class="chip" data-rxv="orig" aria-pressed="${ver === 'orig'}">พรอมต์ต้นฉบับ</button><button type="button" class="chip" data-rxv="avatar" aria-pressed="${ver === 'avatar'}">ฉบับมีอวตาร</button></div>
      <div class="row" style="gap:10px;align-items:center"><img src="api/avatars/${r.avatar.id}/img" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:12px"><a class="btn dark sm" href="api/avatars/${r.avatar.id}/img" download="avatar.jpg" style="flex:1;min-width:0;white-space:normal">ดาวน์โหลดภาพอวตาร</a></div>
      <span class="muted" style="font-size:12px">แนบภาพนี้เป็น Ingredient ใน Flow ให้หน้าตาเหมือนเดิมทุกฉาก</span>
      ${(r.avatarPlan || []).length ? `<ul style="margin:0;padding-left:18px">${r.avatarPlan.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <span class="muted" style="font-size:12px">ในพรอมต์ [AVATAR] = ตัวละครของคุณ</span></section>` : ''}
    ${(r.characters || []).length ? `<details class="card"><summary style="font-weight:600;cursor:pointer">ตัวละครในคลิป (ใช้คำเดิมทุกฉากให้หน้าตาต่อเนื่อง)</summary>${r.characters.map((c) => `<p style="margin:6px 0"><b>${esc(c.name)}</b><br><span class="muted" style="font-size:13px">${esc(c.desc)}</span></p>`).join('')}</details>` : ''}
    <h2>พรอมต์ทีละฉาก</h2>
    ${r.scenes.map((x, i) => `<section class="card" style="gap:8px">
      <div class="row" style="gap:10px;align-items:flex-start">${fr(x) ? `<img src="${fr(x).thumb}" alt="ฉาก ${i + 1}" style="width:72px;aspect-ratio:9/16;object-fit:cover;border-radius:10px;flex:none;background:#000">` : ''}
        <span style="flex:1;min-width:0"><b>ฉาก ${i + 1}</b> <span class="muted" style="font-size:12px">${t(x.t0)}–${t(Math.max(x.t0, x.t1))}${x.camera ? ` · ${esc(x.camera)}` : ''}</span><br><span style="font-size:14px">${esc(x.th)}</span>
        ${x.audio ? `<br><span class="muted" style="font-size:12px">🔊 ${esc(x.audio)}</span>` : ''}</span></div>
      <textarea readonly rows="4" style="font-size:13px" aria-label="พรอมต์ฉาก ${i + 1}">${esc(pr(x))}</textarea>
      <div class="grid2"><button type="button" class="btn dark sm" data-rxc="${i}">คัดลอกพรอมต์</button>${fr(x) ? `<a class="btn ghost sm" href="${fr(x).url}?dl=1" download>ภาพฉาก (ภาพเริ่ม)</a>` : '<span></span>'}</div></section>`).join('')}
    ${(r.tips || []).length ? `<section class="card" style="gap:6px"><b>💡 ทำไมคลิปนี้ปัง / ทำตามยังไง</b><ul style="margin:0;padding-left:18px">${r.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}`;
}
function bindRemix(w) {
  const r = w.params.remix;
  const pr = (x) => ((RXV === 'avatar' && x.avatarPrompt ? x.avatarPrompt : x.prompt) + (r.look ? `\nStyle: ${r.look}` : ''));
  const cp = async (t) => { try { await navigator.clipboard.writeText(t); toast('คัดลอกแล้ว'); } catch { toast('คัดลอกไม่ได้ · กดค้างที่กล่องข้อความแล้วคัดลอกเอง'); } };
  app.querySelectorAll('[data-rxc]').forEach((b) => b.onclick = () => cp(pr(r.scenes[Number(b.dataset.rxc)])));
  const all = $('#rxall'); if (all) all.onclick = () => cp(r.scenes.map((x, i) => `[ฉาก ${i + 1}] ${pr(x)}`).join('\n\n'));
  app.querySelectorAll('[data-rxv]').forEach((b) => b.onclick = () => { RXV = b.dataset.rxv; workView(`id=${w.id}`); });
}
async function workView(qs) {
  const id = Number(new URLSearchParams(qs || '').get('id'));
  if (!id) return go('works');
  app.innerHTML = `${topbar('ผลงาน', 'works')}<main>${LOAD()}</main>${nav('works')}`;
  let w = await api(`api/works/${id}`);
  if (['queued', 'working'].includes(w.status)) {
    $('main').innerHTML = `<section class="hero" style="align-items:center;text-align:center;gap:14px;padding:32px 18px">
      ${RICH('think', 110)}<h2 id="pst">${w.status === 'queued' ? 'รอคิวสร้าง…' : w.kind === 'video' ? (w.progress?.stage || 'กำลังเริ่ม…') : 'AI กำลังสร้างภาพ…'}</h2>
      ${w.kind === 'video' ? `<div class="pbar" aria-hidden="true"><i id="pbar" style="width:${w.progress?.pct || 2}%"></i></div>` : ''}
      <p class="muted">${esc(w.styleLabel)} · ${w.kind === 'video' ? `คลิป ${w.params?.length || 30} วิ · ประมาณ 2–5 นาที` : `${w.versions} แบบ · ประมาณ 20–60 วินาที`}<br>ออกจากหน้านี้ได้ เสร็จแล้วดูที่เมนูผลงาน</p></section>`;
    const t0 = Date.now();
    const poll = async () => {
      if (location.hash !== `#work?id=${id}`) return;
      try { w = await api(`api/works/${id}`); } catch { return; }
      if (['queued', 'working'].includes(w.status)) {
        if (w.progress && $('#pst')) { $('#pst').textContent = w.progress.stage; const pb = $('#pbar'); if (pb) pb.style.width = `${w.progress.pct}%`; }
        return setTimeout(poll, Date.now() - t0 > 60000 ? 5000 : 2500);
      }
      ME = await api('api/me').catch(() => ME);
      // งานล้ม → กลับหน้า "ผลงาน" (ไม่พาไปหน้าอื่น) · กดการ์ดดูสาเหตุ/ลองใหม่ได้
      if (w.status === 'failed') { toast(`สร้างไม่สำเร็จ${w.refunded || w.cost ? ' · คืนดาวแล้ว' : ''} — แตะการ์ดเพื่อดูสาเหตุ`); return go('works'); }
      workView(qs);
    };
    setTimeout(poll, 2500);
    return;
  }
  if (w.status === 'review') return subsEditor(w, qs);
  if (w.status === 'failed') {
    $('main').innerHTML = `<section class="card" style="background:var(--bad-bg)"><b style="color:var(--bad)">สร้างไม่สำเร็จ</b><span>${esc(w.error)}</span>${ME?.admin && w.params?.failDetail ? `<span class="muted" style="font-size:13px;overflow-wrap:anywhere">[แอดมิน] ${esc(w.params.failDetail)}</span>` : ''}</section>
      <button type="button" class="btn" id="again">ลองใหม่ (แก้รายละเอียดได้)</button><button type="button" class="btn ghost" id="del">ลบรายการนี้</button>`;
  } else {
    let caps = PLAT.slice(0, 4).filter(([k]) => w.captions?.[k]);
    // แคปชั่นเดียวทุกแพลตฟอร์ม → แสดงกล่องเดียว (งานเก่าที่แยกแพลตฟอร์มยังเลือกแท็บได้)
    const oneCap = caps.length > 1 && caps.every(([k]) => String(w.captions[k]).replace(/https?:\/\/\S+/g, '') === String(w.captions[caps[0][0]]).replace(/https?:\/\/\S+/g, ''));
    if (oneCap) caps = caps.slice(0, 1);
    const tags = (w.hashtags || []).join(' ');
    // แยกลิงก์ออกจากแคปชั่น (ลิงก์สั้นแยกตามแพลตฟอร์ม)
    const URL_RE = /https?:\/\/[^\s)]+/g;
    const linkOf = (k) => w.params?.link || (String(w.captions?.[k] || '').match(URL_RE) || [])[0] || ''; // ลิงก์ Affiliate เดิมที่ลูกค้าวางก่อนเสมอ
    const hasLink = caps.some(([k]) => linkOf(k));
    const stripLink = (t) => String(t || '').replace(URL_RE, '').split('\n').filter((ln) => !/^[\s👉🛒🔗:：\-–>|]*(ลิงก์|link|สั่งซื้อ|กดเลย|คลิก)?[\s👉🛒🔗:：\-–>|]*$/i.test(ln) || !ln.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const capText = (k) => (hasLink ? stripLink(w.captions[k]) : w.captions[k]) + (tags ? '\n\n' + tags : '');
    $('main').innerHTML = `
      ${w.purged ? `<section class="card"><b>ไฟล์ถูกลบจากเซิร์ฟเวอร์แล้ว</b><span class="muted">ครบ ${CAT?.keepDays || 7} วัน · แคปชั่นยังคัดลอกได้ · กด "สร้างแบบนี้อีก" เพื่อทำใหม่</span></section>`
        : `<div class="gallery">${w.files.map((f, i) => w.params?.remix && f.type !== 'video' ? '' : `<figure>${f.type === 'video' ? `<video src="${f.url}" ${f.thumb ? `poster="${f.thumb}"` : ''} controls playsinline preload="metadata" style="width:100%;border-radius:14px;background:#000;aspect-ratio:9/16"></video>` : `<img src="${f.url}" alt="ภาพที่ ${i + 1}" width="${f.w}" height="${f.h}">`}
          <figcaption class="grid2"><a class="btn sm" href="${f.url}?dl=1" download data-dl="${i}">⬇ ดาวน์โหลด</a><button type="button" class="btn dark sm" data-share="${i}">↗ แชร์ผลงาน</button></figcaption></figure>`).join('')}</div>
        <p class="muted">ไฟล์อยู่บนเซิร์ฟเวอร์อีก ${daysLeft(w.expiresAt)} วัน · ${w.free ? 'ภาพฟรี' : `ใช้ ${w.cost} ดาว`}</p>
        ${w.params?.script?.length ? `<details class="card"><summary style="font-weight:600;cursor:pointer">บทพากย์${w.params.lang && w.params.lang !== 'th' ? ` (${({ en: 'อังกฤษ', zh: 'จีน', ms: 'มลายู' })[w.params.lang] || w.params.lang})` : ''}</summary><p class="muted" style="margin:0" lang="${esc(w.params.lang || 'th')}">${esc(w.params.script.join(' '))}</p>${w.params.scriptTh?.length ? `<b style="font-size:14px">คำแปลไทย</b><p class="muted" style="margin:0">${esc(w.params.scriptTh.join(' '))}</p>` : ''}</details>` : ''}`}
      ${w.params?.remix ? remixHtml(w) : ''}
      ${caps.length ? `<section style="display:flex;flex-direction:column;gap:10px"><h2>แคปชั่น</h2>
        ${caps.length < 2 ? '' : `<div class="chips" role="tablist">${caps.map(([k, l], i) => `<button type="button" class="chip" role="tab" data-cap="${k}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>`}
        <textarea id="cap" rows="7" aria-label="แคปชั่น">${esc(capText(caps[0][0]))}</textarea>
        ${hasLink ? `<div class="grid2"><button type="button" class="btn dark" id="copyCap">คัดลอกแคปชั่น</button><button type="button" class="btn" id="copyLink">คัดลอกลิงก์</button></div>
          <div class="row" style="gap:8px"><input id="capLink" type="text" readonly value="${esc(linkOf(caps[0][0]))}" aria-label="ลิงก์ Affiliate" style="flex:1;min-width:0"></div>
          <button type="button" class="btn ghost sm" id="copyAll">คัดลอกรวม (แคปชั่น + ลิงก์ + แฮชแท็ก)</button>
          <span class="muted">TikTok / IG ไม่ให้กดลิงก์ในแคปชั่น · คัดลอกลิงก์แยกไปวางในตะกร้า/ไบโอ/คอมเมนต์</span>`
          : '<button type="button" class="btn dark" id="copyCap">คัดลอกแคปชั่น + แฮชแท็ก</button>'}</section>` : ''}
      ${w.purged ? '' : `<section class="card" id="pubcard"><b>โพสต์ตรง</b>${LOAD('กำลังโหลด…', true)}</section>`}
      <section class="card"><b>โพสต์ไปที่ไหนแล้ว</b><span class="muted">ติ๊กไว้ จะได้รู้ว่างานไหนโพสต์แล้ว (โพสต์ตรงจะติ๊กให้อัตโนมัติ)</span>
        <div class="chips">${PLAT.map(([k, l]) => `<button type="button" class="chip" data-post="${k}" aria-pressed="${!!w.posted?.[k]}">${l}${w.posted?.[k] ? ' · ' + new Date(w.posted[k]).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : ''}</button>`).join('')}</div></section>
      <div id="wstats"></div>
      ${w.purged ? '' : '<button type="button" class="btn dark" id="toDrive">ส่งเข้า Google Drive</button>'}
      ${w.purged ? '' : `<section class="card" id="sched"><b>ตั้งเวลาโพสต์</b>${LOAD('กำลังโหลด…', true)}</section>`}
      <div class="list">${historyRows(w)}</div>
      ${w.style === 'v_self' && w.params?.selfMode === 'subs' && !w.purged && (w.params?.rerenders || 0) < 1 ? '<button type="button" class="btn dark" id="fixsubs">แก้ซับแล้วตัดใหม่ (ฟรี 1 ครั้ง)</button>' : ''}
      ${w.style === 'v_series' && w.params?.series ? `<button type="button" class="btn cta" id="nextEp">${ICON.plus}ทำตอนต่อไป (EP.${w.params.series.ep + 1})</button>` : ''}
      <button type="button" class="btn${w.style === 'v_series' ? ' dark' : ''}" id="again">สร้างแบบนี้อีก</button>
      <button type="button" class="btn ghost" id="del">ลบผลงานนี้</button>`;
    const fx = $('#fixsubs'); if (fx) fx.onclick = () => subsEditor(w, qs);
    schedCard(w, new URLSearchParams(qs || '').get('post')).catch(() => {});
    if (!w.purged) pubCard(w).catch(() => {});
    app.querySelectorAll('[data-cap]').forEach((b) => b.onclick = () => {
      app.querySelectorAll('[data-cap]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('#cap').value = capText(b.dataset.cap);
      const cl = $('#capLink'); if (cl) cl.value = linkOf(b.dataset.cap);
    });
    const curCap = () => app.querySelector('[data-cap][aria-pressed="true"]')?.dataset.cap;
    const cpy = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { prompt('คัดลอก', t); } api(`api/works/${w.id}/event`, { method: 'POST', body: { t: 'copy', p: curCap() } }).catch(() => {}); };
    const cL = $('#copyLink'); if (cL) cL.onclick = () => cpy($('#capLink').value, 'คัดลอกลิงก์แล้ว');
    const cA = $('#copyAll'); if (cA) cA.onclick = () => { const c = $('#cap').value; const [body, ...rest] = c.split(/\n\n(?=#)/); cpy(`${body.trim()}\n👉 ${$('#capLink').value}${rest.length ? '\n\n' + rest.join('\n\n') : ''}`, 'คัดลอกรวมแล้ว'); };
    const cc = $('#copyCap'); if (cc) cc.onclick = async () => {
      try { await navigator.clipboard.writeText($('#cap').value); toast('คัดลอกแล้ว'); } catch { $('#cap').select(); toast('กดค้างเพื่อคัดลอก'); }
      api(`api/works/${w.id}/event`, { method: 'POST', body: { t: 'copy', p: app.querySelector('[data-cap][aria-pressed="true"]')?.dataset.cap } }).catch(() => {});
    };
    app.querySelectorAll('[data-share]').forEach((b) => b.onclick = () => shareWork(w, Number(b.dataset.share), $('#cap')?.value || ''));
    app.querySelectorAll('[data-dl]').forEach((b) => b.addEventListener('click', () => api(`api/works/${w.id}/event`, { method: 'POST', body: { t: 'download', n: Number(b.dataset.dl) } }).catch(() => {})));
    if (w.params?.remix) bindRemix(w);
    const td = $('#toDrive'); if (td) td.onclick = async () => {
      td.disabled = true; td.textContent = 'กำลังส่งเข้า Drive…';
      try { const r = await api(`api/works/${w.id}/drive`, { method: 'POST', body: {} }); toast(`ส่ง ${r.files} ภาพ + แคปชั่นเข้า Drive แล้ว`); td.textContent = 'ส่งเข้า Drive แล้ว ✓'; }
      catch (e) { if (/ยังไม่ได้เชื่อม/.test(e.message)) { if (confirm('ยังไม่ได้เชื่อม Google Drive ไปเชื่อมตอนนี้?')) location.href = 'drive/connect'; } else toast(e.message); td.disabled = false; td.textContent = 'ส่งเข้า Google Drive'; }
    };
    if (w.params?.link) api(`api/stats/clicks?work=${w.id}`).then((st) => {
      const tot = st.byPlatform.reduce((a, b) => a + b.clicks, 0); const el = $('#wstats'); if (!el) return;
      el.innerHTML = `<section class="card"><div class="row between"><b>คลิกลิงก์จากผลงานนี้</b><b class="num" style="font-size:22px;color:var(--lime-text)">${num(tot)}</b></div>
        ${bars(st.days)}<div class="chips">${st.byPlatform.map((p) => `<span class="chip" style="cursor:default">${esc(p.label)} ${num(p.clicks)}</span>`).join('')}</div>
        <span class="muted">นับจากลิงก์สั้นในแคปชั่น แยกตามแพลตฟอร์ม</span></section>`;
    }).catch(() => {});
    app.querySelectorAll('[data-post]').forEach((b) => b.onclick = async () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      try { await api(`api/works/${w.id}/posted`, { method: 'POST', body: { platform: b.dataset.post, on } }); workView(qs); } catch (e) { toast(e.message); }
    });
  }
  $('#again').onclick = () => {
    const p = w.params || {};
    if (w.style === 'v_film' && p.filmId) return go(`film?id=${p.filmId}&ep=${p.ep || 1}`); // หนังสั้น: กลับไปหน้าถ่ายทำตอนเดิม
    VFILE = null; VFILES = []; ITEMF = [];
    D = { ...newDraft(), kind: w.kind, info: p.info || {}, count: p.count || 3, items: p.items || newDraft().items, genre: p.genre || 'inlaw', art: p.art || 'cartoon3d', scenes: p.scenes || 4, plot: p.plot || '', selfMode: p.selfMode || 'subs', videoSec: p.videoSec || 0, captionStyle: p.captionStyle || 'pop', hookText: p.hookText || '', keepAudio: p.keepAudio !== false, length: p.length || 30, voice: p.voice || '', premiumVoice: !!p.premium, formula: p.formula || '', variant: p.variant || 'random', music: p.music || 'auto', goal: p.goal, link: p.link, style: w.style, product: p.product, price: p.price, headline: p.headline, details: p.details, concepts: p.concepts || [], ratio: p.ratio, useLogo: p.useLogo, showShop: p.showShop, tone: p.tone, hashtags: p.hashtags || [], tier: w.tier, versions: w.versions, fromWork: w.id, step: 2 };
    REFS = []; REVS = []; saveDraft(); go('create');
  };
  const ne = $('#nextEp');
  if (ne) ne.onclick = async () => {
    if (!CAT) CAT = await api('api/create/catalog').catch(() => null);
    const sr = w.params.series;
    openDraft({ kind: 'video', style: 'v_series', goal: 'content', product: sr.title, genre: sr.genre, art: sr.art, seriesFrom: w.id, seriesInfo: sr });
  };
  $('#del').onclick = async () => {
    if (!confirm('ลบผลงานนี้? ไฟล์บนเซิร์ฟเวอร์จะหายทันที (ดาวไม่คืน)')) return;
    try { await api(`api/works/${w.id}`, { method: 'DELETE' }); toast('ลบแล้ว'); go('works'); } catch (e) { toast(e.message); }
  };
}
function historyRows(w) {
  const ev = [...(w.events || [])].reverse().slice(0, 8);
  const lab = { download: 'ดาวน์โหลด', share: 'แชร์', copy: 'คัดลอกแคปชั่น', drive: 'ส่งเข้า Drive' };
  const d = (x) => new Date(x).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
  return `<div><span class="muted">สร้างเมื่อ</span><span>${d(w.createdAt)}</span></div>` + ev.map((e) => `<div><span class="muted">${lab[e.t] || e.t}${e.t === 'drive' ? ` ${e.n} ภาพ` : e.t !== 'copy' ? ` ภาพที่ ${(e.n || 0) + 1}` : ''}</span><span>${d(e.at)}</span></div>`).join('');
}
// แชร์ผลงาน: เปิดหน้าแชร์ของเครื่อง (Facebook, LINE, Google Drive, IG, บันทึกลงคลังรูป ฯลฯ) + คัดลอกแคปชั่นให้วางต่อได้
async function shareWork(w, i, caption) {
  const f = w.files[i];
  if (caption) { try { await navigator.clipboard.writeText(caption); } catch {} }
  try {
    toast('กำลังเตรียมไฟล์…');
    const blob = await (await fetch(f.url, { credentials: 'same-origin' })).blob();
    const vid = f.type === 'video';
    const file = new File([blob], `mcrich-${w.id}-${i + 1}.${vid ? 'mp4' : 'jpg'}`, { type: vid ? 'video/mp4' : 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      if (caption) toast('คัดลอกแคปชั่นไว้แล้ว วางในโพสต์ได้เลย');
      api(`api/works/${w.id}/event`, { method: 'POST', body: { t: 'share', n: i } }).catch(() => {});
      return;
    }
  } catch (e) { if (e.name === 'AbortError') return; }
  // เครื่องที่แชร์ไฟล์ไม่ได้ (คอมบางรุ่น) → ให้เลือกส่งเข้า Drive หรือดาวน์โหลดไปโพสต์เอง
  if (confirm('เครื่องนี้แชร์ไฟล์ตรงไม่ได้\nกด OK = ส่งเข้า Google Drive · Cancel = ดาวน์โหลดไฟล์แล้วโพสต์เอง')) $('#toDrive')?.click();
  else location.href = `${f.url}?dl=1`;
}



// ---------- ตรวจ/แก้ซับ (คลิปถ่ายเอง) ----------
const fmtT = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}.${Math.floor((x * 10) % 10)}`;
function subsEditor(w, qs) {
  const segs = (w.params?.segments || []).map((g) => ({ ...g }));
  const again = w.status === 'done';
  $('main').innerHTML = `<h1 style="font-size:22px">${again ? 'แก้ซับแล้วตัดใหม่' : 'ตรวจซับก่อนตัดต่อ'}</h1>
    <p class="muted">${segs.length ? 'AI ถอดเสียงให้แล้ว แก้คำผิด ชื่อสินค้า ได้เลย ลบท่อนที่ไม่ต้องการได้' : 'AI ไม่ได้ยินเสียงพูดชัดๆ พิมพ์ซับเองได้ หรือกดตัดต่อเลยแบบไม่มีซับ'}</p>
    ${w.files?.[0] && w.files[0].type === 'video' ? '' : ''}
    <div id="segs" style="display:flex;flex-direction:column;gap:8px"></div>
    <button type="button" class="btn dark" id="addseg">+ เพิ่มท่อนซับ</button>
    <button type="button" class="btn" id="dorender">${again ? 'ตัดใหม่ (ฟรี)' : 'บันทึกแล้วตัดต่อ'}</button>
    ${again ? '<button type="button" class="btn ghost" id="cancel">ยกเลิก</button>' : ''}`;
  const draw = () => {
    $('#segs').innerHTML = segs.map((g, i) => `<div class="card" style="padding:10px;gap:6px"><div class="row between"><span class="muted num">${fmtT(g.start)} – ${fmtT(g.end)}</span>
      <button type="button" class="chip" data-del="${i}" style="min-height:30px;padding:2px 10px;font-size:12px">ลบ</button></div>
      <input type="text" data-i="${i}" value="${esc(g.text)}" maxlength="80" aria-label="ซับท่อนที่ ${i + 1}"></div>`).join('');
    app.querySelectorAll('[data-i]').forEach((el) => el.oninput = () => { segs[Number(el.dataset.i)].text = el.value; });
    app.querySelectorAll('[data-ladd]').forEach((b) => b.onclick = () => { keep(); const s = ep.script.shots[Number(b.dataset.ladd)]; const ls = s.lines?.length ? s.lines : [{ speaker: s.speaker, line: s.line }]; const other = names.find((nm) => nm !== ls.at(-1)?.speaker) || ''; s.lines = [...ls, { speaker: other, line: '' }]; draw(); });
    app.querySelectorAll('[data-lrm]').forEach((b) => b.onclick = () => { keep(); const [i, j] = b.dataset.lrm.split(':').map(Number); const s = ep.script.shots[i]; s.lines.splice(j, 1); if (s.lines.length < 2) { s.speaker = s.lines[0]?.speaker || ''; s.line = s.lines[0]?.line || ''; delete s.lines; } draw(); });
    app.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { segs.splice(Number(b.dataset.del), 1); draw(); });
  };
  draw();
  $('#addseg').onclick = () => { const last = segs.at(-1); const st = last ? last.end : 0; segs.push({ start: st, end: Math.min(st + 2.5, w.params?.videoSec || st + 2.5), text: '' }); draw(); app.querySelector(`[data-i="${segs.length - 1}"]`)?.focus(); };
  const c = $('#cancel'); if (c) c.onclick = () => workView(qs);
  $('#dorender').onclick = async () => {
    const b = $('#dorender'); b.disabled = true; b.textContent = 'กำลังส่ง…';
    try {
      await api(`api/works/${w.id}/segments`, { method: 'PUT', body: { segments: segs.filter((g) => g.text.trim()) } });
      await api(`api/works/${w.id}/render`, { method: 'POST', body: {} });
      workView(qs);
    } catch (e) { toast(e.message); b.disabled = false; b.textContent = again ? 'ตัดใหม่ (ฟรี)' : 'บันทึกแล้วตัดต่อ'; }
  };
}


// ---------- ตั้งเวลาโพสต์ ----------
const PLAT_S = [['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['line', 'LINE'], ['shopee', 'Shopee'], ['lazada', 'Lazada']];
const localDT = (d) => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60e3); return x.toISOString().slice(0, 16); };
const fmtWhen = (d) => new Date(d).toLocaleString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
// ---------- สตูดิโอหนังสั้นแนวตั้ง ----------
let FILMCAT = null, FD = null;
const fchips = (items, sel, key, multi) => `<div class="chips">${items.map((v) => { const id = String(typeof v === 'object' ? v.id : v); const on = multi ? (sel || []).map(String).includes(id) : String(sel) === id; return `<button type="button" class="chip" data-fk="${key}" data-v="${esc(id)}" aria-pressed="${on}">${esc(typeof v === 'object' ? v.label : v)}</button>`; }).join('')}</div>`;
function bindF(obj, redraw) {
  app.querySelectorAll('.chip[data-fk]').forEach((b) => b.onclick = () => { const k = b.dataset.fk; obj[k] = isNaN(Number(b.dataset.v)) || k === 'genre' || k === 'art' || k === 'lang' ? b.dataset.v : Number(b.dataset.v); redraw(); });
}
async function filmView(qs) {
  const sp = new URLSearchParams(qs || '');
  FILMCAT = FILMCAT || await api('api/films');
  if (sp.get('new')) return filmNew();
  if (sp.get('id') && sp.get('ep')) return filmEp(Number(sp.get('id')), Number(sp.get('ep')));
  if (sp.get('id') && sp.get('addp')) return filmPart(Number(sp.get('id')), Number(sp.get('addp')));
  if (sp.get('id') && sp.get('editp')) return filmPart(Number(sp.get('id')), 0, Number(sp.get('editp')));
  if (sp.get('id')) return filmProject(Number(sp.get('id')));
  const d = await api('api/films'); FILMCAT = d;
  app.innerHTML = `${topbar('สตูดิโอหนังสั้น', 'home')}<main>
    <section class="hero"><b style="font-size:20px">🎬 หนังสั้นแนวตั้ง เป็นตอน</b><span class="muted">สร้างเรื่อง เลือกนักแสดง ให้ AI เสนอพล็อตและบทพูด แล้วถ่ายทำทีละตอน ภาพเคลื่อนไหวจริง ปากขยับตามเสียง มีซับและดนตรี พร้อมลง TikTok / Reels</span>
      <a class="btn" href="#film?new=1">+ สร้างหนังเรื่องใหม่</a>${d.ready ? '' : '<span class="badge b-warn">ระบบถ่ายทำกำลังตั้งค่า (เขียนเรื่องได้แล้ว)</span>'}</section>
    ${d.items.length ? `<div class="list">${d.items.map((f) => `<a href="#film?id=${f.id}"><span><b>${esc(f.title)}</b><br><span class="muted">${esc(d.genres.find((g) => g.id === f.genre)?.label || '')} · ${new Set(f.episodes.map((e) => e.ep)).size} ตอน · ถ่ายแล้ว ${f.episodes.filter((e) => e.workId).length} คลิป</span></span><span aria-hidden="true">›</span></a>`).join('')}</div>` : '<p class="muted">ยังไม่มีเรื่อง เริ่มเรื่องแรกได้เลย</p>'}
  </main>${nav('create')}`;
}
async function filmNew() {
  const C = FILMCAT;
  if (!AVS_LOADED) await loadAvatars();
  FD = FD || { genre: 'revenge', art: 'cine', lang: 'th', episodes: 5, epLen: 30, cast: [], premise: '', ideas: null, pick: -1, title: '', logline: '' };
  const castRows = FD.cast.map((c, i) => { const a = AVS.find((x) => x.id === c.avatarId); return `<div class="card" style="gap:8px"><div class="row" style="gap:10px;align-items:center">
      <img src="${a?.img || ''}" alt="" style="width:56px;height:76px;object-fit:cover;border-radius:10px"><div style="flex:1;display:flex;flex-direction:column;gap:6px">
      <input type="text" data-cn="${i}" maxlength="30" value="${esc(c.name)}" placeholder="ชื่อตัวละคร" aria-label="ชื่อตัวละคร">
      <input type="text" data-cr="${i}" maxlength="40" value="${esc(c.role || '')}" placeholder="บทบาท เช่น นางเอก, ประธานบริษัท, ตัวร้าย" aria-label="บทบาท"></div>
      <button type="button" class="btn ghost sm" data-cx="${i}" aria-label="เอาออก">✕</button></div>
      <input type="text" data-cd="${i}" maxlength="200" value="${esc(c.desc || '')}" placeholder="นิสัย/ปมของตัวละคร (ไม่บังคับ)" aria-label="นิสัยตัวละคร">
      <label class="f">เสียงพากย์<select data-cv="${i}">${C.voices.filter((v) => !a || v.gender === a.gender).map((v) => `<option value="${v.id}" ${v.id === (c.voice || a?.voice) ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label></div>`; }).join('');
  const picks = AVS.filter((a) => !FD.cast.some((c) => c.avatarId === a.id));
  app.innerHTML = `${topbar('สร้างหนังเรื่องใหม่', 'film')}<main>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>1. แนวเรื่อง</h2>${fchips(C.genres, FD.genre, 'genre')}</section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>สไตล์ภาพ</h2>${fchips(C.arts, FD.art, 'art')}</section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>ภาษาที่ตัวละครพูด</h2>${fchips(C.langs, FD.lang, 'lang')}</section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>จำนวนตอน · ความยาวต่อตอน</h2>${fchips([1, 3, 5, 10, 20].map((n) => ({ id: n, label: `${n} ตอน` })), FD.episodes, 'episodes')}${fchips(C.lens.map((n) => ({ id: n, label: `${n} วิ · เริ่ม ${C.prices.std[n]} ดาว/ตอน` })), FD.epLen, 'epLen')}</section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>2. นักแสดง (${FD.cast.length}/6)</h2>
      <span class="muted">เลือกจากอวตารที่บันทึกไว้ (หน้าเหมือนเดิมทุกตอน) หรือสร้างตัวละครใหม่</span>
      ${castRows}
      ${picks.length && FD.cast.length < 6 ? `<div class="avgrid">${picks.map((a) => `<button type="button" class="avcard" data-addc="${a.id}"><img src="${a.img}" alt="" loading="lazy"><b>+ ${esc(a.name)}</b></button>`).join('')}</div>` : ''}
      <a class="btn dark" href="#avatars?from=film">+ สร้างตัวละครใหม่ (ออกแบบหน้าตา)</a></section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>3. พล็อต</h2>
      <label class="f" for="premise">ไอเดียเรื่อง (ไม่บังคับ)<textarea id="premise" rows="3" maxlength="1500" placeholder="เช่น สาวเสิร์ฟถูกแฟนทิ้งกลางงานแต่ง แต่จริงๆ เธอคือทายาทเศรษฐีพันล้าน">${esc(FD.premise)}</textarea></label>
      <button type="button" class="btn dark" id="ideas">✨ ให้ AI เสนอพล็อต 3 แบบ (ฟรี)</button>
      ${FD.ideas ? FD.ideas.map((x, i) => `<button type="button" class="card" data-idea="${i}" style="text-align:left;${FD.pick === i ? 'border-color:var(--lime-text);background:var(--acc-card)' : ''}"><b>${esc(x.title)}</b><span>${esc(x.logline)}</span><span class="muted">ฮุค: ${esc(x.hook)}</span><span class="muted">หักมุม: ${esc(x.twist)}</span></button>`).join('') : ''}
      <label class="f" for="ftitle">ชื่อเรื่อง<input id="ftitle" type="text" maxlength="60" value="${esc(FD.title)}"></label>
      <label class="f" for="flog">เรื่องย่อ<textarea id="flog" rows="6" maxlength="5000">${esc(FD.logline)}</textarea></label></section>
    <button type="button" class="btn" id="fcreate">สร้างโปรเจกต์ + ให้ AI วางโครงทุกตอน (ฟรี)</button>
    <p class="muted">เขียนเรื่องและสคริปต์ฟรี · เสียดาวตอนกด "ถ่ายทำ" แต่ละตอนเท่านั้น</p>
  </main>${nav('create')}`;
  const keep = () => {
    FD.premise = $('#premise').value; FD.title = $('#ftitle').value; FD.logline = $('#flog').value;
    app.querySelectorAll('[data-cn]').forEach((e) => { FD.cast[e.dataset.cn].name = e.value; });
    app.querySelectorAll('[data-cr]').forEach((e) => { FD.cast[e.dataset.cr].role = e.value; });
    app.querySelectorAll('[data-cd]').forEach((e) => { FD.cast[e.dataset.cd].desc = e.value; });
    app.querySelectorAll('[data-cv]').forEach((e) => { FD.cast[e.dataset.cv].voice = e.value; });
  };
  bindF(FD, () => { keep(); filmNew(); });
  app.querySelectorAll('[data-addc]').forEach((b) => b.onclick = () => { keep(); const a = AVS.find((x) => x.id === Number(b.dataset.addc)); FD.cast.push({ avatarId: a.id, name: a.name, role: '', desc: '', voice: a.voice }); filmNew(); });
  app.querySelectorAll('[data-cx]').forEach((b) => b.onclick = () => { keep(); FD.cast.splice(Number(b.dataset.cx), 1); filmNew(); });
  app.querySelectorAll('[data-idea]').forEach((b) => b.onclick = () => { keep(); const x = FD.ideas[Number(b.dataset.idea)]; FD.pick = Number(b.dataset.idea); FD.title = x.title; FD.logline = `${x.logline} ${x.twist ? `(หักมุม: ${x.twist})` : ''}`.trim(); filmNew(); });
  $('#ideas').onclick = async (e) => {
    keep(); const bt = e.currentTarget; bt.disabled = true; bt.textContent = 'AI กำลังคิดพล็อต… (10–30 วิ)';
    try { const r = await api('api/films/ideas', { method: 'POST', body: FD }); FD.ideas = r.ideas; FD.pick = -1; filmNew(); }
    catch (er) { toast(er.message); bt.disabled = false; bt.textContent = '✨ ให้ AI เสนอพล็อต 3 แบบ (ฟรี)'; }
  };
  $('#fcreate').onclick = async (e) => {
    keep();
    if (!FD.cast.length) return toast('เลือกนักแสดงอย่างน้อย 1 คน');
    if (!FD.title.trim() || !FD.logline.trim()) return toast('ใส่ชื่อเรื่องและเรื่องย่อ หรือกดให้ AI เสนอพล็อต');
    const bt = e.currentTarget; bt.disabled = true; bt.textContent = `AI กำลังวางโครง ${FD.episodes} ตอน… (20–60 วิ)`;
    try { const f = await api('api/films', { method: 'POST', body: FD }); FD = null; go(`film?id=${f.id}`); }
    catch (er) { toast(er.message); bt.disabled = false; bt.textContent = 'สร้างโปรเจกต์ + ให้ AI วางโครงทุกตอน (ฟรี)'; }
  };
}
async function filmProject(id) {
  const f = await api(`api/films/${id}`); const C = FILMCAT;
  // จัดกลุ่มตามตอน: EP เดียวมีได้หลายคลิปต่อเนื่อง
  const groups = [...f.episodes.reduce((m, e) => m.set(e.ep, [...(m.get(e.ep) || []), e]), new Map())].map(([E, ps]) => [E, ps.sort((a, b) => a.part - b.part)]);
  const price = (q) => C.prices[q][f.epLen];
  app.innerHTML = `${topbar(f.title, 'film')}<main>
    <section class="card"><b>${esc(f.title)}</b><span>${esc(f.logline)}</span><span class="muted">${esc(C.genres.find((g) => g.id === f.genre)?.label || '')} · ${esc(C.arts.find((a) => a.id === f.art)?.label || '')} · ${f.epLen} วิ/คลิป · ${groups.length} ตอน</span>
      <div class="row" style="gap:8px;flex-wrap:wrap">${f.cast.map((c) => `<span class="chip" aria-pressed="false">${esc(c.name)}${c.role ? ` · ${esc(c.role)}` : ''}</span>`).join('')}</div></section>
    <div class="list">${groups.map(([E, parts]) => { const h = parts[0]; return `<div style="flex-direction:column;align-items:stretch;gap:8px"><span><b>EP.${E} ${esc(h.title)}</b>${parts.length > 1 ? ` <span class="badge">${parts.length} คลิป</span>` : ''}<br><span class="muted">${esc(h.summary)}</span>${h.cliff ? `<br><span class="muted">ค้าง: ${esc(h.cliff)}</span>` : ''}</span>
      ${parts.map((e) => `<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;${parts.length > 1 ? 'border-left:3px solid var(--lime-text);padding-left:10px' : ''}">
        ${parts.length > 1 ? `<b style="font-size:14px;min-width:56px">คลิป ${e.part}</b>` : ''}
        ${e.workId ? `<a class="btn sm" href="#work?id=${e.workId}">▶ ดู</a>` : ''}
        <a class="btn ${e.hasScript ? 'dark' : ''} sm" href="#film?id=${f.id}&ep=${e.n}">${e.hasScript ? 'สคริปต์ / ถ่ายทำ' : 'เขียนสคริปต์ (ฟรี)'}</a>
        ${parts.length > 1 ? `<button type="button" class="btn ghost sm" data-delp="${e.n}" aria-label="ลบคลิป ${e.part}">ลบคลิป</button>` : ''}</div>`).join('')}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="btn ghost sm" data-addp="${E}">+ สร้างคลิปต่อในตอนนี้</button>
        ${groups.length > 1 ? `<button type="button" class="btn ghost sm" data-dele="${h.n}">ลบตอนนี้</button>` : ''}</div></div>`; }).join('')}</div>
    <button type="button" class="btn ghost" id="addep">+ เพิ่มตอนใหม่ (EP ถัดไป)</button>
    <section class="card" style="gap:8px"><b>ความยาวต่อตอน</b>${fchips(C.lens.map((x) => ({ id: x, label: `${x} วิ` })), f.epLen, 'len')}
      <span class="muted" style="font-size:13px">เปลี่ยนความยาว: ตอนที่ยังไม่ถ่ายต้องให้ AI เขียนสคริปต์ใหม่ (ฟรี) · ตอนที่ถ่ายแล้วไม่เปลี่ยน</span>
      <span class="muted">ราคาถ่ายทำต่อตอน ${f.epLen} วิ: มาตรฐาน ${price('std')} · คุณภาพสูง ${price('pro')}${C.prices.cine ? ` · หนังโรง ${price('cine')}` : ''} ดาว</span></section>
    <button type="button" class="btn ghost sm" id="delf">ลบเรื่องนี้</button>
  </main>${nav('create')}`;
  bindF({ set len(v) { if (Number(v) === f.epLen) return; api(`api/films/${id}`, { method: 'PATCH', body: { epLen: Number(v) } }).then(() => { toast(`เปลี่ยนเป็น ${v} วิ/ตอนแล้ว`); filmProject(id); }).catch((e) => toast(e.message)); } }, () => {});
  const sure = (b, msg) => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = msg; return false; };
  app.querySelectorAll('[data-addp]').forEach((b) => b.onclick = () => { FPART = null; go(`film?id=${id}&addp=${b.dataset.addp}`); });
  app.querySelectorAll('[data-delp]').forEach((b) => b.onclick = async () => { if (!sure(b, 'แตะอีกครั้งเพื่อลบ')) return; try { await api(`api/films/${id}/episodes/${b.dataset.delp}`, { method: 'DELETE' }); filmProject(id); } catch (e) { toast(e.message); } });
  app.querySelectorAll('[data-dele]').forEach((b) => b.onclick = async () => { if (!sure(b, 'แตะอีกครั้งเพื่อลบทั้งตอน (คลิปที่ถ่ายแล้วยังอยู่ในผลงาน)')) return; try { await api(`api/films/${id}/episodes/${b.dataset.dele}?all=1`, { method: 'DELETE' }); filmProject(id); } catch (e) { toast(e.message); } });
  $('#addep').onclick = async () => { try { await api(`api/films/${id}`, { method: 'PATCH', body: { addEpisode: { title: '' } } }); filmProject(id); } catch (e) { toast(e.message); } };
  $('#delf').onclick = async (e) => { const b = e.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้งเพื่อลบ (ตอนที่ถ่ายแล้วยังอยู่ในผลงาน)'; return; } await api(`api/films/${id}`, { method: 'DELETE' }); go('film'); };
}
// สร้างคลิปต่อในตอนเดิม: เลือกนักแสดง + เล่าว่าคลิปนี้เกิดอะไร ก่อนให้ AI เขียนสคริปต์
let FPART = null;
async function filmPart(id, E, editN = 0) {
  const f = await api(`api/films/${id}`); const C = FILMCAT;
  if (!AVS_LOADED) await loadAvatars();
  const cur = editN ? f.episodes.find((e) => e.n === editN) : null;
  if (editN && !cur) return go(`film?id=${id}`);
  if (cur) E = cur.ep;
  const parts = f.episodes.filter((e) => e.ep === E).sort((a, b) => a.part - b.part);
  if (!parts.length) return go(`film?id=${id}`);
  const lastP = cur || parts[parts.length - 1];
  const key = editN ? `e${editN}` : `a${E}`;
  if (!FPART || FPART.id !== id || FPART.key !== key) FPART = { id, E, key, editN, summary: cur ? cur.summary || '' : '', len: lastP.len || f.epLen, cast: JSON.parse(JSON.stringify(lastP.cast || f.cast)).map(({ avatarId, name, role, desc, voice }) => ({ avatarId, name, role, desc, voice })) };
  const P = FPART;
  const rows = P.cast.map((c, i) => { const a = AVS.find((x) => x.id === c.avatarId); return `<div class="card" style="gap:8px"><div class="row" style="gap:10px;align-items:center">
      <img src="${a?.img || ''}" alt="" style="width:56px;height:76px;object-fit:cover;border-radius:10px"><div style="flex:1;display:flex;flex-direction:column;gap:6px">
      <input type="text" data-pn="${i}" maxlength="30" value="${esc(c.name)}" placeholder="ชื่อตัวละคร" aria-label="ชื่อตัวละคร">
      <input type="text" data-pr="${i}" maxlength="40" value="${esc(c.role || '')}" placeholder="บทบาทในคลิปนี้" aria-label="บทบาท"></div>
      <button type="button" class="btn ghost sm" data-px="${i}" aria-label="เอาออก">✕</button></div>
      <input type="text" data-pd="${i}" maxlength="200" value="${esc(c.desc || '')}" placeholder="นิสัย/สถานะที่เปลี่ยนไป (ไม่บังคับ)" aria-label="นิสัยตัวละคร">
      <label class="f">เสียงพากย์<select data-pv="${i}">${C.voices.filter((v) => !a || v.gender === a.gender).map((v) => `<option value="${v.id}" ${v.id === (c.voice || a?.voice) ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label></div>`; }).join('');
  const picks = AVS.filter((a) => !P.cast.some((c) => c.avatarId === a.id));
  const pn = cur ? cur.part : lastP.part + 1;
  app.innerHTML = `${topbar(`EP.${E} · คลิป ${pn}`, cur ? `film?id=${id}&ep=${cur.n}` : `film?id=${id}`)}<main>
    <section class="card"><b>EP.${E} ${esc(parts[0].title)} · คลิปที่ ${pn}</b><span class="muted">${cur ? 'แก้นักแสดง/ความยาว/เหตุการณ์ แล้วให้ AI เขียนสคริปต์ใหม่' : `คลิปต่อเนื่องในตอนเดิม AI จะเล่าต่อจากคลิปที่ ${lastP.part} ทันที`}</span></section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>1. นักแสดงในคลิปนี้ (${P.cast.length}/6)</h2>
      <span class="muted">ตั้งต้นจากคลิปก่อนหน้า เพิ่ม/เอาออก/เปลี่ยนบทบาทได้</span>
      ${rows}
      ${picks.length && P.cast.length < 6 ? `<div class="avgrid">${picks.map((a) => `<button type="button" class="avcard" data-padd="${a.id}"><img src="${a.img}" alt="" loading="lazy"><b>+ ${esc(a.name)}</b></button>`).join('')}</div>` : ''}
      <a class="btn dark" href="#avatars?from=filmpart" data-keep="1">+ สร้างตัวละครใหม่ (ออกแบบหน้าตา)</a></section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>2. ความยาวคลิปนี้</h2>${fchips(C.lens.map((x) => ({ id: x, label: `${x} วิ · เริ่ม ${C.prices.std[x]} ดาว` })), P.len, 'plen')}</section>
    <section style="display:flex;flex-direction:column;gap:10px"><h2>3. คลิปนี้เกิดอะไรขึ้น</h2>
      <label class="f" for="psum">เล่าเหตุการณ์ของคลิปนี้ (ไม่บังคับ — เว้นว่าง AI เล่าต่อตามเรื่องย่อตอน)<textarea id="psum" rows="5" maxlength="1500" placeholder="เช่น แอนพาบอยไปกินข้าวกลางวัน เจ๊หลินแอบเห็นแล้วเรียกบอยเข้าห้อง">${esc(P.summary)}</textarea></label></section>
    <button type="button" class="btn" id="pgo">ไปต่อ: ให้ AI เขียนสคริปต์คลิปนี้ (ฟรี)</button>
  </main>${nav('create')}`;
  const keep = () => {
    P.summary = $('#psum').value;
    app.querySelectorAll('[data-pn]').forEach((e) => { P.cast[e.dataset.pn].name = e.value; });
    app.querySelectorAll('[data-pr]').forEach((e) => { P.cast[e.dataset.pr].role = e.value; });
    app.querySelectorAll('[data-pd]').forEach((e) => { P.cast[e.dataset.pd].desc = e.value; });
    app.querySelectorAll('[data-pv]').forEach((e) => { P.cast[e.dataset.pv].voice = e.value; });
  };
  app.querySelectorAll('[data-keep]').forEach((b) => b.addEventListener('click', keep));
  bindF({ set plen(v) { keep(); P.len = Number(v); filmPart(id, E, editN); } }, () => {});
  app.querySelectorAll('[data-padd]').forEach((b) => b.onclick = () => { keep(); const a = AVS.find((x) => x.id === Number(b.dataset.padd)); P.cast.push({ avatarId: a.id, name: a.name, role: '', desc: '', voice: a.voice }); filmPart(id, E, editN); });
  app.querySelectorAll('[data-px]').forEach((b) => b.onclick = () => { keep(); P.cast.splice(Number(b.dataset.px), 1); filmPart(id, E, editN); });
  $('#pgo').onclick = async (e) => {
    keep();
    if (!P.cast.length) return toast('เลือกนักแสดงอย่างน้อย 1 คน');
    const bt = e.currentTarget; bt.disabled = true; bt.textContent = 'กำลังสร้างคลิป + AI เขียนสคริปต์… (20–60 วิ)';
    try {
      const r = await api(`api/films/${id}`, { method: 'PATCH', body: cur ? { setPart: { n: cur.n, summary: P.summary, cast: P.cast, len: P.len } } : { addPart: { ep: E, summary: P.summary, cast: P.cast, len: P.len } } });
      const nw = cur || r.episodes.reduce((a, x) => (x.n > a.n ? x : a));
      FPART = null;
      await api(`api/films/${id}/episodes/${nw.n}/script`, { method: 'POST' }).catch((er) => toast(er.message));
      go(`film?id=${id}&ep=${nw.n}`);
    } catch (er) { toast(er.message); bt.disabled = false; bt.textContent = 'ไปต่อ: ให้ AI เขียนสคริปต์คลิปนี้ (ฟรี)'; }
  };
}
let FQ = 'std'; // เกรดที่เลือก (หนังโรงถูกปิด → กลับเป็นมาตรฐาน)
let FFINAL = false, FEPTXT = false, FFLOW = false;
// ภาพตัวอย่างก่อนถ่าย (ฟรี รวมในราคาถ่ายทำแล้ว)
let PV = null, PVSIG = '';
let FILMEP = null; // { ep } ของหน้าสคริปต์ที่เปิดอยู่ (ใช้ตรวจว่าภาพตัวอย่างยังตรงกับสคริปต์/เกรดปัจจุบัน)
const pvSig = () => (FILMEP ? JSON.stringify([FQ, FILMEP.script?.shots]) : '');
const pvReady = () => PV?.status === 'done' && PV.frames?.length && PV.q === (FQ === 'pro' ? 'pro' : 'std') && PVSIG === pvSig();
const pvHtml = () => {
  if (!PV || PV.status === 'none') return '';
  if (PV.status === 'running') return `<div class="row" style="gap:8px;align-items:center">${LOAD()}<span class="muted">กำลังวาดภาพตัวอย่าง… ${esc(PV.stage || '')}</span></div>`;
  if (PV.status === 'error') return `<span style="color:#ff8a8a">${esc(PV.error)}</span>`;
  return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${PV.frames.map((k) => `<label style="display:flex;flex-direction:column;gap:3px;font-size:12px">
    <img src="${k.url}?v=${encodeURIComponent(k.file)}" alt="ภาพตัวอย่างช็อต ${k.oi + 1}" loading="lazy" style="width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:8px">
    <span>ช็อต ${k.oi + 1}${k.speaker ? ` · ${esc(k.speaker)}` : ''}</span>
    <span style="display:flex;gap:4px;align-items:center"><input type="checkbox" data-pvr="${k.i}"> วาดใหม่</span></label>`).join('')}</div>`;
};
async function filmEp(id, n) {
  let f = await api(`api/films/${id}`); const C = FILMCAT; if (FQ === 'cine' && !C.prices?.cine) FQ = 'std';
  let ep = f.episodes.find((e) => e.n === n);
  if (!ep) return go(`film?id=${id}`);
  FFINAL = false; FEPTXT = false; PV = null; PVSIG = '';
  const castOfEp = () => (ep.cast?.length ? ep.cast : f.cast);
  let names = castOfEp().map((c) => c.name);
  const draw = () => {
    FILMEP = ep;
    const sc = ep.script;
    const lbl = `EP.${ep.ep}${ep.part > 1 ? ` · คลิป ${ep.part}` : ''}`;
    app.innerHTML = `${topbar(`${lbl} ${ep.title}`, `film?id=${id}`)}<main>
      <section class="card"><b>${lbl} ${esc(ep.title)}</b>${ep.part > 1 ? '<span class="badge">คลิปต่อเนื่องในตอนเดิม · AI เล่าต่อจากคลิปก่อนหน้า</span>' : ''}<span class="muted">${esc(ep.summary)}</span>
        <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">${castOfEp().map((c) => `<span class="chip" aria-pressed="false">${esc(c.name)}${c.role ? ` · ${esc(c.role)}` : ''}</span>`).join('')}
        <a class="btn ghost sm" href="#film?id=${id}&editp=${ep.n}" data-fpreset="1">แก้นักแสดง / ความยาว</a></div></section>
      ${!sc ? `<button type="button" class="btn" id="wscript">✨ ให้ AI เขียนสคริปต์ตอนนี้ (ฟรี)</button><p class="muted">AI จะแบ่งเป็นช็อตละ 5–15 วินาทีตามเนื้อหา พร้อมบทพูดและเสียงบรรยากาศของแต่ละฉาก แก้ได้ทุกช็อตก่อนถ่ายทำ</p>`
        : `${sc.look ? `<section class="card" style="gap:6px"><b>🎬 ความต่อเนื่องของตอน (ฉาก + เสื้อผ้า)</b><span class="muted" style="font-size:13px">ทุกช็อต/ทุกคลิปของตอนนี้ใช้ฉากและชุดเดียวกัน ภาพแรกของแต่ละฉากจะเป็นต้นแบบให้คลิปต่อไป</span>
          ${(sc.look.sets || []).map((x) => `<span style="font-size:13px"><b>📍 ${esc(x.id)}</b> · <span class="muted">${esc(x.desc)}</span></span>`).join('')}
          ${Object.entries(sc.look.outfits || {}).map(([k, v]) => `<span style="font-size:13px"><b>👕 ${esc(k)}</b> · <span class="muted">${esc(v)}</span></span>`).join('')}</section>` : ''}${sc.shots.map((s, i) => `<section class="card" style="gap:6px"><b>ช็อต ${i + 1} · ${s.sec || 5} วิ${s.set ? ` · 📍${esc(s.set)}` : ''} <span class="badge ${['motion', 'talk'].includes(ep.plan?.[FQ]?.[i]) ? 'b-lime' : ''}">${ep.plan?.[FQ]?.[i] === 'talk' ? '🗣️ ตัวละครพูด AI (ปากตรงเสียง)' : ep.plan?.[FQ]?.[i] === 'motion' ? (FQ === 'cine' ? '🎞️ หนังโรง Seedance' : '🎥 วิดีโอ AI') : s.speaker && s.line ? '🗣️ กล้องเคลื่อน + ปากขยับ' : '📷 กล้องเคลื่อน'}</span></b>
          <label class="f">ฉาก / สิ่งที่เกิดขึ้น (AI ใช้สร้างภาพ)<textarea data-sa="${i}" rows="2" maxlength="400">${esc(s.action)}</textarea></label>
          <label class="f">สถานที่ / แสง<input type="text" data-ss="${i}" maxlength="300" value="${esc(s.scene)}"></label>
          <div class="grid2"><label class="f">ความยาวช็อต (วินาที)<select data-sd="${i}">${[5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((x) => `<option value="${x}" ${Number(s.sec || 5) === x ? 'selected' : ''}>${x} วิ</option>`).join('')}</select></label>
          <label class="f">เสียงบรรยากาศ<input type="text" data-sx="${i}" maxlength="160" value="${esc(s.sfx || '')}" placeholder="เช่น market chatter, wok sizzling"></label></div>
          <span class="muted">ในภาพ (แตะเพื่อเลือก สูงสุด 4 คน):</span><div class="chips">${names.map((nm) => `<button type="button" class="chip" data-sc="${i}" data-v="${esc(nm)}" aria-pressed="${s.chars.includes(nm)}">${esc(nm)}</button>`).join('')}</div>
          ${(s.lines?.length ? s.lines : [{ speaker: s.speaker, line: s.line }]).map((l, j, arr) => `<div class="card" style="gap:6px;padding:10px;${arr.length > 1 ? 'border-left:3px solid var(--lime-text)' : ''}">
            <div class="row" style="gap:8px;align-items:end"><label class="f" style="flex:1">${arr.length > 1 ? `บทที่ ${j + 1} · ` : ''}คนพูด<select data-lsp="${i}:${j}"><option value="">(ไม่มีบทพูด)</option>${names.map((nm) => `<option ${l.speaker === nm ? 'selected' : ''}>${esc(nm)}</option>`).join('')}</select></label>
            ${arr.length > 1 ? `<button type="button" class="btn ghost sm" data-lrm="${i}:${j}" aria-label="ลบบทนี้">✕</button>` : ''}</div>
            <input type="text" data-lln="${i}:${j}" maxlength="200" value="${esc(l.line || '')}" placeholder="บทพูด" aria-label="บทพูด"></div>`).join('')}
          ${(s.lines?.length || 1) < 6 ? `<button type="button" class="btn ghost sm" data-ladd="${i}">+ เพิ่มบทโต้ตอบในช็อตนี้ (ถาม-ตอบ)</button>` : ''}
          ${s.lines?.length > 1 ? '<span class="muted" style="font-size:12px">ตอนถ่าย ระบบจะสลับกล้องไปที่คนพูดทีละบท (ฉากเดียวกัน ปากตรงเสียงทุกคน)</span>' : ''}
          <button type="button" class="btn ghost sm" data-del="${i}">ลบช็อตนี้</button></section>`).join('')}
        <p class="muted" style="margin:0">${sc.shots.length}/${ep.maxShots || sc.shots.length} ช็อต · ยาวประมาณ ${sc.shots.reduce((a, s) => a + Number(s.sec || 5), 0)} วิ (ตอนละ ${(ep.len || f.epLen)} วิ · ช็อตพูดยาวตามบทจริง)</p>
        ${sc.shots.length < (ep.maxShots || 99) ? '<button type="button" class="btn ghost" id="addshot">+ เพิ่มช็อต</button>' : ''}
        <div class="grid2"><button type="button" class="btn dark" id="rescript">เขียนใหม่ทั้งตอน</button><button type="button" class="btn dark" id="savescript">บันทึกสคริปต์</button></div>
        <section class="hero"><b>ถ่ายทำตอนนี้</b>${fchips([{ id: 'std', label: `มาตรฐาน · ${C.prices.std[(ep.len || f.epLen)]} ดาว` }, { id: 'pro', label: `คุณภาพสูง · ${C.prices.pro[(ep.len || f.epLen)]} ดาว` }, ...(C.prices.cine ? [{ id: 'cine', label: `🎞️ หนังโรง · ${C.prices.cine[(ep.len || f.epLen)]} ดาว` }] : [])], FQ, 'q')}
          <span class="muted">${FQ === 'cine' ? 'หนังโรง: Seedance 2.5 ทุกช็อต ฉากแอ็กชันลื่นระดับภาพยนตร์ มีเสียงประกอบฉากในตัว ภาพคม 720p · ใช้เวลาประมาณ 8–15 นาที' : FQ === 'pro' ? 'คุณภาพสูง: วิดีโอ AI เคลื่อนไหวจริงทุกช็อต ตัวละครพูดปากตรงเสียง มีเสียงบรรยากาศ ภาพคมระดับโปร · ใช้เวลาประมาณ 8–15 นาที' : 'มาตรฐาน: ช็อตบทพูดตัวละครพูดปากตรงเสียง · ช็อตแอ็กชันสำคัญเป็นวิดีโอ AI · มีเสียงบรรยากาศทุกฉาก · ใช้เวลาประมาณ 5–10 นาที'} · ไม่สำเร็จคืนดาวอัตโนมัติ</span>
          <div class="card" style="gap:8px"><b>👁 ภาพตัวอย่างก่อนถ่าย (ฟรี)</b><span class="muted" style="font-size:13px">ระบบวาดภาพทุกช็อตให้ตรวจฉากและตัวละครก่อน ภาพไหนไม่ตรง ติ๊ก "วาดใหม่" ได้ · ภาพที่ผ่านจะถูกใช้ตอนถ่ายจริง</span>
            <div id="pvbox">${pvHtml()}</div>
            ${pvReady() ? `<button type="button" class="btn ghost" id="pvgo">วาดใหม่เฉพาะภาพที่ติ๊ก (ฟรี · เหลือ ${PV.left ?? 0} รอบวันนี้)</button>` : ''}</div>
          <label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="feptxt" ${FEPTXT ? 'checked' : ''}> ขึ้นข้อความ EP (ชื่อตอนตอนเปิด + "ติดตาม EP ถัดไป" ตอนท้าย)</label>
          <p class="muted" style="margin:-4px 0 6px;font-size:13px">ไม่ติ๊ก = คลิปไม่มีข้อความ EP เหมาะกับการทำหลายคลิปต่อกันในตอนเดียว</p>
          <label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="ffinal" ${FFINAL ? 'checked' : ''}> ตอนนี้เป็นตอนจบ (ขึ้นการ์ด "จบบริบูรณ์")</label>
          ${ME?.admin ? `<div class="card" style="gap:6px;border:1px dashed var(--lime-text)"><label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="fflow" ${FFLOW ? 'checked' : ''}> <b>🎥 ถ่ายด้วย Google Flow ของพี่ (แอดมิน · ไม่หักดาว)</b></label>
            <span class="muted" style="font-size:12px">ช็อตไม่พูดทุกช็อตส่งไปสร้างบน Flow ผ่านส่วนขยาย Chrome บนโน้ตบุ๊ก (คลิปละไม่เกิน 8 วิ) · ช็อตพูดยังใช้อวตารพูดเหมือนเดิม · ถ้า Flow ติด captcha/เครดิตหมด ระบบหยุดรอแล้วแจ้ง LINE</span>
            <span id="flowst" class="muted" style="font-size:12px">กำลังเช็กสถานะโน้ตบุ๊ก…</span></div>` : ''}
          <button type="button" class="btn" id="shoot" ${C.ready && PV?.status !== 'running' ? '' : 'disabled'}>${pvReady() && FFLOW && ME?.admin ? `✅ ภาพผ่านแล้ว ถ่ายทำ ${lbl} ด้วย Google Flow · 0 ดาว` : pvReady() ? `✅ ภาพผ่านแล้ว ถ่ายทำ ${lbl} · ${C.prices[FQ][(ep.len || f.epLen)]} ดาว` : PV?.status === 'running' ? 'กำลังวาดภาพตัวอย่าง…' : `🎬 สร้าง ${lbl} (ดูภาพตัวอย่างก่อน · ${C.prices[FQ][(ep.len || f.epLen)]} ดาว)`}</button>${C.ready ? '' : '<span class="badge b-warn">ระบบถ่ายทำกำลังตั้งค่า</span>'}</section>`}
    </main>${nav('create')}`;
    const keep = () => { if (!ep.script) return; const fl = $('#fflow'); if (fl) FFLOW = fl.checked; const ff = $('#ffinal'); if (ff) FFINAL = ff.checked; const fe = $('#feptxt'); if (fe) FEPTXT = fe.checked; ep.script.shots.forEach((s, i) => { s.action = $(`[data-sa="${i}"]`).value; s.scene = $(`[data-ss="${i}"]`).value; const rows = [...app.querySelectorAll(`[data-lsp^="${i}:"]`)].map((el) => { const j = el.dataset.lsp.split(':')[1]; return { speaker: el.value, line: $(`[data-lln="${i}:${j}"]`).value }; }); if (rows.length > 1) s.lines = rows; else delete s.lines; s.speaker = rows[0]?.speaker || ''; s.line = rows[0]?.line || ''; for (const r of rows) if (r.speaker && !s.chars.includes(r.speaker)) s.chars = [r.speaker, ...s.chars].slice(0, 4); s.sec = Number($(`[data-sd="${i}"]`).value) || 5; s.sfx = $(`[data-sx="${i}"]`).value; if (s.speaker && !s.chars.includes(s.speaker)) s.chars = [s.speaker, ...s.chars].slice(0, 4); }); };
    const ws = $('#wscript'); if (ws) ws.onclick = async () => { ws.disabled = true; ws.textContent = 'AI กำลังเขียนสคริปต์… (20–60 วิ)'; try { f = await api(`api/films/${id}/episodes/${n}/script`, { method: 'POST' }); ep = f.episodes.find((e) => e.n === n); draw(); } catch (e) { toast(e.message); ws.disabled = false; ws.textContent = '✨ ให้ AI เขียนสคริปต์ตอนนี้ (ฟรี)'; } };
    if (!ep.script) return;
    bindF({ set q(v) { FQ = v; } }, () => { keep(); draw(); });
    if ($('#fflow')) {
      $('#fflow').onchange = () => { keep(); draw(); };
      api('api/flow/status').then((s) => { const el = $('#flowst'); if (!el) return; const qn = (s.counts?.queued || 0) + (s.counts?.working || 0);
        el.innerHTML = `${s.online ? '🟢 โน้ตบุ๊กออนไลน์' : '🔴 โน้ตบุ๊กไม่ได้ต่อ (เปิด Chrome + ส่วนขยาย)'}${s.paused ? ` · ⏸️ หยุดรอ: ${esc(s.reason)}` : ''}${qn ? ` · ค้างในคิว ${qn} ช็อต` : ''} <button type="button" class="btn ghost sm" id="flowtok">คัดลอกรหัสส่วนขยาย</button>`;
        $('#flowtok').onclick = () => navigator.clipboard.writeText(`${location.origin}${location.pathname.replace(/[^/]*$/, '')}|${s.token}`).then(() => toast('คัดลอกแล้ว วางในส่วนขยาย Mc Rich Flow')).catch(() => toast(s.token)); }).catch(() => {});
    }
    app.querySelectorAll('[data-sc]').forEach((b) => b.onclick = () => {
      keep(); const s = ep.script.shots[Number(b.dataset.sc)]; const nm = b.dataset.v;
      if (s.chars.includes(nm)) { if (nm === s.speaker) return toast('คนพูดต้องอยู่ในภาพ เปลี่ยนคนพูดก่อนถึงจะเอาออกได้'); s.chars = s.chars.filter((x) => x !== nm); }
      else { if (s.chars.length >= 4) return toast('ในภาพได้สูงสุด 4 คนต่อช็อต เอาคนอื่นออกก่อน'); s.chars = [...s.chars, nm]; }
      draw();
    });
    app.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { keep(); ep.script.shots.splice(Number(b.dataset.del), 1); draw(); });
    if ($('#addshot')) $('#addshot').onclick = () => { keep(); ep.script.shots.push({ sec: 5, set: ep.script.shots.at(-1)?.set || '', scene: ep.script.shots.at(-1)?.scene || '', action: '', camera: 'medium shot', chars: [], speaker: '', line: '', mood: 'tense', sfx: ep.script.shots.at(-1)?.sfx || '' }); draw(); };
    const save = async () => { keep(); f = await api(`api/films/${id}/episodes/${n}/script`, { method: 'PUT', body: { shots: ep.script.shots } }); ep = f.episodes.find((e) => e.n === n); FILMEP = ep; };
    $('#savescript').onclick = async () => { try { await save(); toast('บันทึกแล้ว'); draw(); } catch (e) { toast(e.message); } };
    $('#rescript').onclick = async (e) => { const b = e.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้ง (บทที่แก้ไว้จะหาย)'; return; } b.disabled = true; b.textContent = 'AI กำลังเขียน…'; try { f = await api(`api/films/${id}/episodes/${n}/script`, { method: 'POST' }); ep = f.episodes.find((x) => x.n === n); draw(); } catch (er) { toast(er.message); b.disabled = false; } };
    // ภาพตัวอย่าง: ส่งคำขอ → ถามสถานะทุก 3 วิ → แสดงภาพ · ติ๊กภาพที่ไม่ผ่านแล้ววาดใหม่ได้
    const pvPoll = async () => {
      try { PV = await api(`api/films/${id}/episodes/${ep.n}/preview`); } catch { return; }
      const box = $('#pvbox'); if (!box) return;
      box.innerHTML = pvHtml();
      if (PV.status === 'running') setTimeout(pvPoll, 3000); else draw();
    };
    const pvStart = async (redraw, btn) => {
      if (btn) btn.disabled = true;
      try { await save(); PV = await api(`api/films/${id}/episodes/${ep.n}/preview`, { method: 'POST', body: { quality: FQ, redraw } }); PVSIG = pvSig(); draw(); setTimeout(pvPoll, 3000); }
      catch (er) { toast(er.message); if (btn) btn.disabled = false; }
    };
    const pvBtn = $('#pvgo');
    if (pvBtn) pvBtn.onclick = () => {
      keep();
      const redraw = [...app.querySelectorAll('[data-pvr]:checked')].map((x) => Number(x.dataset.pvr));
      if (!redraw.length) return toast('ติ๊ก "วาดใหม่" ที่ภาพที่ไม่ผ่านก่อน');
      pvStart(redraw, pvBtn);
    };
    $('#shoot').onclick = async (e) => {
      const b = e.currentTarget;
      keep();
      // ยังไม่มีภาพตัวอย่าง (หรือแก้สคริปต์/เปลี่ยนเกรดหลังวาด) → วาดภาพตัวอย่างให้ตรวจก่อน ยังไม่เก็บดาว
      if (!pvReady()) return pvStart([], b);
      b.disabled = true;
      try {
        await save();
        const fd = new FormData(); fd.append('data', JSON.stringify({ kind: 'video', goal: 'content', style: 'v_film', filmId: id, ep: n, quality: FQ, epLen: (ep.len || f.epLen), final: FFINAL, epText: FEPTXT, flow: !!(FFLOW && ME?.admin) }));
        const r = await api('api/works', { method: 'POST', body: fd });
        if (r.me) ME = r.me; CAT = null;
        toast('เริ่มถ่ายทำแล้ว เสร็จแล้วแจ้งเตือน'); go(`work?id=${r.id}`);
      } catch (er) { toast(er.message); b.disabled = false; }
    };
  };
  draw();
}
// ---------- โพสต์ตรง ----------
const SOC_ICON = { youtube: '▶️', fbpage: '📘', igbiz: '📸' };
async function socialView(qs) {
  const r0 = new URLSearchParams(qs || '').get('r');
  const d = await api('api/social');
  const msg = { ok: '✅ เชื่อมบัญชีแล้ว', fail: 'เชื่อมไม่สำเร็จ ลองใหม่อีกครั้ง (ต้องกดยอมรับทุกสิทธิ์)', nochannel: 'บัญชี Google นี้ยังไม่มีช่อง YouTube สร้างช่องก่อนแล้วเชื่อมใหม่', nopage: 'ไม่พบเพจที่คุณเป็นแอดมิน (Instagram ต้องเป็นบัญชีธุรกิจที่ผูกกับเพจ)', notready: 'ระบบยังไม่ได้ตั้งค่า แจ้งแอดมิน' }[r0];
  const acc = d.accounts;
  app.innerHTML = `${topbar('โพสต์ตรงจากแอป', 'profile')}<main>
    ${msg ? `<section class="card"><b>${esc(msg)}</b></section>` : ''}
    <p class="muted">เชื่อมบัญชีครั้งเดียว แล้วกด "โพสต์ตรง" ในหน้าผลงานได้เลย หรือตั้งเวลาให้ระบบโพสต์เอง · แคปชั่น + แฮชแท็กใส่ให้อัตโนมัติ</p>
    <div class="list">${acc.length ? acc.map((a) => `<div><span>${SOC_ICON[a.kind] || ''} <b>${esc(a.name)}</b><br><span class="muted">${esc(a.label)}${a.broken ? ' · ⚠️ การเชื่อมต่อหมดอายุ เชื่อมใหม่' : ''}</span></span>
      <button type="button" class="btn ghost sm" data-unlink="${a.id}">ยกเลิก</button></div>`).join('') : '<div class="muted">ยังไม่ได้เชื่อมบัญชี</div>'}</div>
    <section class="card"><b>▶️ YouTube Shorts</b><span class="muted">โพสต์คลิปแนวตั้งเป็น Shorts ใส่ชื่อ คำอธิบาย แฮชแท็กให้</span>
      ${d.ready.youtube ? '<a class="btn" href="social/youtube/connect">เชื่อม YouTube</a>' : '<span class="badge b-warn">ระบบกำลังตั้งค่า</span>'}</section>
    <section class="card"><b>📘 Facebook Page + 📸 Instagram</b><span class="muted">โพสต์ลงเพจที่คุณเป็นแอดมิน (คลิป = Reels, ภาพ = โพสต์รูป) · Instagram ต้องเป็นบัญชีธุรกิจ/ครีเอเตอร์ที่ผูกกับเพจ</span>
      ${d.ready.meta ? '<a class="btn" href="social/meta/connect">เชื่อม Facebook / Instagram</a>' : '<span class="badge b-warn">ระบบกำลังตั้งค่า</span>'}</section>
    <p class="muted">TikTok: ยังโพสต์ตรงไม่ได้ (TikTok ต้องอนุมัติแอปก่อน) ใช้ปุ่มคัดลอกแคปชั่น + บันทึกคลิปไปก่อน</p>
  </main>${nav('profile')}`;
  app.querySelectorAll('[data-unlink]').forEach((b) => b.onclick = async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้ง'; return; }
    await api(`api/social/${b.dataset.unlink}`, { method: 'DELETE' }).catch((e) => toast(e.message)); socialView('');
  });
}
async function pubCard(w) {
  const el = $('#pubcard'); if (!el) return;
  const [d, h] = await Promise.all([api('api/social'), api(`api/works/${w.id}/publish`)]);
  const vid = w.kind === 'video';
  const accs = d.accounts.filter((a) => !a.broken && (vid || a.kind !== 'youtube'));
  const st = { scheduled: '⏳ รอโพสต์', posting: '🔄 กำลังโพสต์', posted: '✅ โพสต์แล้ว', failed: '⚠️ ไม่สำเร็จ', canceled: 'ยกเลิก' };
  const hist = h.items.length ? `<div class="list">${h.items.map((x) => `<div><span><b>${esc(x.name || x.platform)}</b> · ${st[x.status] || x.status}<br><span class="muted">${new Date(x.at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}${x.error ? ' · ' + esc(x.error) : ''}</span></span>
    ${x.result?.url ? `<a class="btn ghost sm" href="${esc(x.result.url)}" target="_blank" rel="noopener">เปิดดู</a>` : ''}</div>`).join('')}</div>` : '';
  if (!accs.length) {
    el.innerHTML = `<b>โพสต์ตรง</b><span class="muted">เชื่อม ${vid ? 'YouTube · ' : ''}Facebook Page · Instagram ครั้งเดียว แล้วโพสต์จากที่นี่ได้เลย</span><a class="btn dark" href="#social">เชื่อมบัญชี</a>${hist}`;
    return;
  }
  el.innerHTML = `<b>โพสต์ตรง</b><span class="muted">เลือกบัญชี · แคปชั่นตามแพลตฟอร์ม + แฮชแท็กใส่ให้เอง</span>
    <div class="chips">${accs.map((a) => `<button type="button" class="chip" data-tg="${a.id}" aria-pressed="false">${SOC_ICON[a.kind] || ''} ${esc(a.name)}</button>`).join('')}</div>
    ${accs.some((a) => a.kind === 'youtube') ? `<label class="f" for="ytp">YouTube: การมองเห็น<select id="ytp"><option value="public">สาธารณะ</option><option value="unlisted">ไม่เป็นสาธารณะ (มีลิงก์ดูได้)</option><option value="private">ส่วนตัว</option></select></label>` : ''}
    <label class="row between" for="pubLater"><span>ตั้งเวลาโพสต์</span><input id="pubLater" type="checkbox" class="sw-in"></label>
    <input id="pubAt" type="datetime-local" hidden>
    <button type="button" class="btn" id="pubGo">โพสต์เลย</button>${hist}`;
  const sel = new Set();
  el.querySelectorAll('[data-tg]').forEach((b) => b.onclick = () => { const id = Number(b.dataset.tg); if (sel.has(id)) sel.delete(id); else sel.add(id); b.setAttribute('aria-pressed', String(sel.has(id))); });
  const later = $('#pubLater'), at = $('#pubAt'), go = $('#pubGo');
  later.onchange = () => { at.hidden = !later.checked; go.textContent = later.checked ? 'ตั้งเวลาโพสต์' : 'โพสต์เลย'; if (later.checked && !at.value) { const t = new Date(Date.now() + 3600e3); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); at.value = t.toISOString().slice(0, 16); } };
  go.onclick = async () => {
    if (!sel.size) return toast('เลือกบัญชีที่จะโพสต์');
    let when;
    if (later.checked) { if (!at.value) return toast('เลือกเวลา'); when = new Date(at.value).toISOString(); }
    go.disabled = true;
    try {
      const r = await api(`api/works/${w.id}/publish`, { method: 'POST', body: { targets: [...sel], at: when, privacy: $('#ytp')?.value } });
      toast(when ? `ตั้งเวลาแล้ว ${r.n} บัญชี` : `กำลังโพสต์ ${r.n} บัญชี · เสร็จแล้วแจ้งเตือนทาง LINE`);
      setTimeout(() => pubCard(w).catch(() => {}), 1500);
      if (!when) { let n = 0; const iv = setInterval(() => { if (++n > 40 || !location.hash.startsWith('#work')) return clearInterval(iv); pubCard(w).then(() => {}).catch(() => {}); }, 8000); }
    } catch (e) { toast(e.message); go.disabled = false; }
  };
}
async function schedCard(w, postNow) {
  const el = $('#sched'); if (!el) return;
  const { items } = await api(`api/schedules?work=${w.id}`);
  const pend = items.filter((x) => x.status === 'scheduled' || x.status === 'due');
  const sel = new Set(['tiktok']);
  const next = new Date(Date.now() + 3600e3); next.setMinutes(0, 0, 0);
  const due = postNow ? items.find((x) => x.platform === postNow && x.status === 'due') : null;
  el.innerHTML = `
    ${due ? `<div class="card" style="background:var(--acc-card);border-color:var(--lime-line)"><b>📣 ถึงเวลาโพสต์ ${esc(due.platformLabel)}</b>
      <span class="muted">1) บันทึกคลิป/ภาพ 2) คัดลอกแคปชั่น 3) เปิดแอป ${esc(due.platformLabel)} แล้วโพสต์</span>
      <div class="grid2"><button type="button" class="btn sm" id="dueCopy">คัดลอกแคปชั่น</button><button type="button" class="btn dark sm" id="dueDone">โพสต์แล้ว ✓</button></div></div>` : ''}
    <div class="row between"><b>ตั้งเวลาโพสต์</b><a href="#plan" style="font-size:14px">ปฏิทินโพสต์</a></div>
    <span class="muted">ถึงเวลาจะแจ้งเตือนเข้ามือถือ แตะแล้วโพสต์ได้เลย (โพสต์อัตโนมัติจะเปิดเมื่อเชื่อมเพจได้)</span>
    <div class="chips">${PLAT_S.map(([k, l]) => `<button type="button" class="chip" data-sp="${k}" aria-pressed="${sel.has(k)}">${l}</button>`).join('')}</div>
    <input id="sat" type="datetime-local" value="${localDT(next)}" min="${localDT(new Date())}" aria-label="วันเวลาโพสต์">
    <div class="chips">${[['คืนนี้ 20:00', 20, 0], ['พรุ่งนี้ 12:00', 12, 1], ['พรุ่งนี้ 19:00', 19, 1]].map(([l, h, d]) => `<button type="button" class="chip" data-qt="${h}:${d}" style="min-height:34px;font-size:13px">${l}</button>`).join('')}</div>
    <button type="button" class="btn" id="sadd">ตั้งเวลา</button>
    ${pend.length ? `<div class="list">${pend.map((x) => `<div><span><b>${esc(x.platformLabel)}</b><br><span class="muted">${fmtWhen(x.at)}${x.status === 'due' ? ' · ถึงเวลาแล้ว' : ''}</span></span>
      <span class="row" style="gap:6px"><button type="button" class="chip" data-sdone="${x.id}" style="min-height:32px;font-size:12px">โพสต์แล้ว</button><button type="button" class="chip" data-sdel="${x.id}" style="min-height:32px;font-size:12px">ยกเลิก</button></span></div>`).join('')}</div>` : ''}`;
  el.querySelectorAll('[data-sp]').forEach((b) => b.onclick = () => { const k = b.dataset.sp; if (sel.has(k)) sel.delete(k); else sel.add(k); b.setAttribute('aria-pressed', String(sel.has(k))); });
  el.querySelectorAll('[data-qt]').forEach((b) => b.onclick = () => { const [h, d] = b.dataset.qt.split(':').map(Number); const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, 0, 0, 0); if (t < new Date()) t.setDate(t.getDate() + 1); $('#sat').value = localDT(t); });
  $('#sadd').onclick = async () => {
    try {
      const at = new Date($('#sat').value);
      await api('api/schedules', { method: 'POST', body: { workId: w.id, platforms: [...sel], at: at.toISOString() } });
      toast(`ตั้งเวลาแล้ว ${fmtWhen(at)}`);
      await ensurePush(true);
      schedCard(w);
    } catch (e) { toast(e.message); }
  };
  const mark = async (id, status) => { await api(`api/schedules/${id}`, { method: 'PATCH', body: { status } }); schedCard(w); };
  el.querySelectorAll('[data-sdone]').forEach((b) => b.onclick = () => mark(b.dataset.sdone, 'posted').then(() => toast('บันทึกว่าโพสต์แล้ว')));
  el.querySelectorAll('[data-sdel]').forEach((b) => b.onclick = () => mark(b.dataset.sdel, 'canceled'));
  if (due) {
    $('#dueCopy').onclick = async () => {
      const k = ['facebook', 'instagram', 'tiktok', 'shopee'].includes(due.platform) ? due.platform : 'facebook';
      const txt = (w.captions?.[k] || '') + (w.hashtags?.length ? '\n\n' + w.hashtags.join(' ') : '');
      try { await navigator.clipboard.writeText(txt); toast('คัดลอกแล้ว'); } catch { prompt('คัดลอกแคปชั่น', txt); }
    };
    $('#dueDone').onclick = () => mark(due.id, 'posted').then(() => toast('เยี่ยม! บันทึกว่าโพสต์แล้ว'));
  }
}
// แจ้งเตือนเข้ามือถือ (Web Push) — iPhone ต้อง "เพิ่มไปยังหน้าจอโฮม" ก่อน
async function ensurePush(ask) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  const reg = await navigator.serviceWorker.register('sw.js');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    if (!ask) return 'off';
    if (Notification.permission === 'denied') return 'denied';
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return 'denied';
    const { key } = await api('api/push/key');
    const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (key.length % 4)) % 4));
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
  }
  await api('api/push/subscribe', { method: 'POST', body: sub.toJSON() });
  return 'on';
}
let PP_HAS = null;
const PLAN_TABS = (cur) => `<nav class="ps-nav" aria-label="เมนูแผนโพสต์">${[['today', 'ปฏิทิน', '#plan?tab=today'], ['goal', 'เป้าหมาย', '#plan?tab=goal'], ['ep', 'แผน EP', '#plan?tab=ep'], ['mission', 'ภารกิจ', '#plan?tab=mission'], ['sched', 'ผลงานที่ตั้งเวลา', '#plan?tab=sched']]
  .map(([k, l, h]) => `<a href="${h}"${cur === k ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
// ===== 🎯 แผนโพสต์ › เป้าหมาย: แผน 12 สัปดาห์ · โพสต์จริงเทียบเป้า (นับจากแผน EP) · ตัวเลขรายสัปดาห์ · เส้นชัย · คำแนะนำ =====
let GR = null, GR_W = null;
const grNum = (n) => Number(n || 0).toLocaleString('en-US');
const grDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'UTC' });
async function growthView() {
  app.innerHTML = `${topbar('แผนโพสต์', 'works')}<main>${PLAN_TABS('goal')}${LOAD()}</main>${nav('works')}`;
  GR = await api('api/growth'); growthDraw();
}
function growthDraw() {
  if (!location.hash.startsWith('#plan?tab=goal') || !GR) return;
  const g = GR, P = g.platforms;
  const tgt = P.reduce((a, [k]) => a + (g.targets[k] || 0), 0), done = P.reduce((a, [k]) => a + Math.min(g.done[k] || 0, g.targets[k] || 0), 0);
  const head = g.week < 1
    ? `<b class="gr-big">อีก ${g.daysToStart} วันเริ่มโพสต์</b><span class="muted">เริ่ม ${grDate(g.start)} · ตอนนี้ทำคลิปสต๊อกไว้ก่อน แล้วจดตัวเลขเริ่มต้นใน "ก่อนเริ่ม"</span>`
    : `<b class="gr-big">สัปดาห์ที่ ${g.week} จาก ${g.totalWeeks}</b><span class="muted">ช่วงที่ ${g.phase.i}: ${esc(g.phase.name)} · วันนี้โพสต์แล้ว ${done} จาก ${tgt}</span>
       <div class="gr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${tgt}" aria-valuenow="${done}"><i style="width:${tgt ? Math.round(done / tgt * 100) : 0}%"></i></div>
       ${g.days.length > 1 ? `<div class="gr-days" aria-label="7 วันล่าสุด">${g.days.map((d) => `<span title="${grDate(d.d)} ${d.done}/${d.tgt}"><i style="height:${d.tgt ? Math.round(d.done / d.tgt * 100) : 0}%"></i><small>${grDate(d.d).split(' ')[0]}</small></span>`).join('')}</div>` : ''}`;
  const rows = P.map(([k, l]) => { const n = g.wk[k] || 0, t = (g.targets[k] || 0) * 7, td = g.done[k] || 0; return `<div class="gr-row${t && n >= t ? ' ok' : ''}"><span><b>${l}</b><br><span class="muted">วันนี้ ${td} / ${g.targets[k] || 0} · สัปดาห์นี้ ${n} / ${t}</span></span><div class="gr-bar gr-mini"><i style="width:${t ? Math.min(100, Math.round(n / t * 100)) : 0}%"></i></div></div>`; }).join('')
    + `<div class="gr-row${g.ep.have >= g.ep.need ? ' ok' : ''}"><span><b>ละครเต็มตอน (YouTube ยาว)</b><br><span class="muted">สัปดาห์นี้ ${g.ep.have} / ${g.ep.need} ตอน</span></span><div class="gr-bar gr-mini"><i style="width:${g.ep.need ? Math.min(100, Math.round(g.ep.have / g.ep.need * 100)) : 0}%"></i></div></div>`;
  const ms = g.milestones.map((m) => `<div class="gr-ms${m.done ? ' ok' : ''}"><b>${m.done ? '✓ ' : ''}${esc(m.name)}</b>${m.parts.map(([l, v]) => { const pc = Math.min(100, Math.round(v.have / v.need * 100)); return `<span class="muted">${esc(l)}: ${grNum(v.have)} / ${grNum(v.need)}</span><div class="gr-bar sm"><i style="width:${pc}%"></i></div>`; }).join('')}${m.note ? `<span class="muted gr-note">${esc(m.note)}</span>` : ''}</div>`).join('');
  const pn = (k) => (P.find(([x]) => x === k) || [k, k])[1];
  const adv = g.advice.length ? `<ul class="gr-adv">${g.advice.map((a) => `<li class="${a.ok === true ? 'ok' : a.ok === false ? 'bad' : 'mid'}"><b>${pn(a.p)}</b> ${esc(a.t)}</li>`).join('')}</ul>` : `<span class="muted">${g.week < 1 ? 'เริ่มแนะนำหลังจดตัวเลขสัปดาห์แรก' : 'จดตัวเลขสัปดาห์นี้ แล้วคำแนะนำจะขึ้นที่นี่'}</span>`;
  const maxW = Math.max(0, Math.min(g.totalWeeks, g.week));
  if (GR_W === null || GR_W > maxW) GR_W = maxW;
  const W = g.weekly[GR_W] || {};
  const form = Object.entries(g.fields).map(([k, fs]) => `<fieldset class="gr-fs"><legend>${pn(k)}</legend>${fs.map(([f, l]) => `<label class="f">${esc(l)}<input type="number" inputmode="numeric" min="0" data-grf="${k}.${f}" value="${W[k]?.[f] ?? ''}"></label>`).join('')}</fieldset>`).join('');
  const ph = g.phases.map((p, i) => `<fieldset class="gr-fs"><legend>ช่วงที่ ${i + 1}: ${esc(p.name)} (สัปดาห์ ${p.weeks[0]}–${p.weeks[1]})</legend><div class="gr-tg">${P.map(([k, l]) => `<label class="f">${l}<input type="number" inputmode="numeric" min="0" max="20" data-grt="${i}.${k}" value="${p.day[k] ?? 0}"></label>`).join('')}<label class="f">ละครเต็มตอน/สัปดาห์<input type="number" inputmode="numeric" min="0" max="7" data-grt="${i}.ep" value="${p.ep}"></label></div></fieldset>`).join('');
  app.innerHTML = `${topbar('แผนโพสต์', 'works')}<main>${PLAN_TABS('goal')}
    <section class="card gr-head">${head}</section>
    ${g.week >= 1 ? `<h2>โพสต์จริงเทียบเป้า</h2><section class="card gr-list">${rows}</section><span class="muted">นับจากรายการที่ติ๊ก "โพสต์แล้ว" ในแท็บวันนี้/แผน EP · <a href="#plan?tab=today">ไปติ๊กโพสต์</a></span>` : ''}
    <h2>เส้นชัย</h2><section class="card gr-mss">${ms}</section>
    <h2>ปรับแผน</h2><section class="card">${adv}</section>
    <details class="card gr-det"${g.week >= 1 && !g.weekly[g.week] && new Date().getDay() === 0 ? ' open' : ''}><summary><b>จดตัวเลขรายสัปดาห์</b> <span class="muted">ทุกวันอาทิตย์</span></summary>
      <label class="f">สัปดาห์<select id="grw">${Array.from({ length: maxW + 1 }, (_, i) => `<option value="${i}"${i === GR_W ? ' selected' : ''}>${i ? `สัปดาห์ที่ ${i}` : 'ก่อนเริ่ม (ตัวเลขตอนนี้)'}${g.weekly[i] ? ' ✓' : ''}</option>`).join('')}</select></label>
      ${form}<button type="button" class="btn" id="grsave">บันทึกตัวเลข</button></details>
    <details class="card gr-det"><summary><b>ตั้งค่าแผน</b> <span class="muted">วันเริ่ม · เป้าต่อวัน · เตือน LINE</span></summary>
      <label class="f">วันเริ่มโพสต์<input type="date" id="grstart" value="${g.start}"></label>
      ${ph}
      <label class="gr-chk"><input type="checkbox" id="grrem" ${g.remind ? 'checked' : ''}> เตือนทาง LINE ทุกวันอาทิตย์ 20:00 ให้จดตัวเลข</label>
      <button type="button" class="btn" id="grset">บันทึกการตั้งค่า</button><button type="button" class="btn ghost" id="grreset">คืนเป้าตามแผนเดิม</button></details>
  </main>${nav('works')}`;
  const put = async (url, body, msg) => { try { GR = await api(url, { method: 'PUT', body }); if (msg) toast(msg); growthDraw(); } catch (e) { toast(e.message); } };
  $('#grw').onchange = (e) => { GR_W = Number(e.target.value); growthDraw(); const d = app.querySelectorAll('.gr-det')[0]; if (d) d.open = true; };
  $('#grsave').onclick = () => { const data = {}; app.querySelectorAll('[data-grf]').forEach((i) => { const [k, f] = i.dataset.grf.split('.'); if (i.value !== '') (data[k] ||= {})[f] = Number(i.value); }); put('api/growth/weekly', { w: GR_W, data }, 'บันทึกตัวเลขแล้ว'); };
  $('#grset').onclick = () => { const phases = g.phases.map(() => ({ day: {} })); app.querySelectorAll('[data-grt]').forEach((i) => { const [n, k] = i.dataset.grt.split('.'); if (k === 'ep') phases[n].ep = Number(i.value); else phases[n].day[k] = Number(i.value); }); put('api/growth/settings', { start: $('#grstart').value, phases, remind: $('#grrem').checked }, 'บันทึกการตั้งค่าแล้ว'); };
  $('#grreset').onclick = (e) => { const b = e.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'แตะอีกครั้ง: คืนเป้าต่อวันตามแผนเดิม'; return; } put('api/growth/settings', { reset: true }, 'คืนเป้าตามแผนแล้ว'); };
}
async function planView(qs) {
  let tab = new URLSearchParams(qs || '').get('tab');
  if (!tab) { if (PP_HAS === null) PP_HAS = (await api('api/postplan/has').catch(() => ({ n: 0 }))).n > 0; tab = PP_HAS ? 'today' : 'sched'; }
  if (tab === 'today') return todayView();
  if (tab === 'ep') return ppView();
  if (tab === 'mission') return missionView();
  if (tab === 'goal') return growthView().catch((e) => toast(e.message));
  app.innerHTML = `${topbar('ปฏิทินโพสต์', 'works')}<main>${PLAN_TABS('sched')}${LOAD()}</main>${nav('works')}`;
  const { items } = await api('api/schedules');
  const st = await ensurePush(false).catch(() => 'off');
  const ios = /iphone|ipad/i.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;
  const groups = {};
  items.forEach((x) => { const d = new Date(x.at).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' }); (groups[d] = groups[d] || []).push(x); });
  const lab = { scheduled: ['รอโพสต์', 'b-lime'], due: ['ถึงเวลาแล้ว', 'b-warn'], posted: ['โพสต์แล้ว', 'b-ok'] };
  $('main').innerHTML = `${PLAN_TABS('sched')}
    <section class="card"><b>แจ้งเตือนเข้ามือถือ</b>
      ${st === 'on' ? '<span class="muted">เปิดอยู่ ✓ ถึงเวลาโพสต์จะเด้งเตือน</span><button type="button" class="btn dark sm" id="ptest">ทดสอบแจ้งเตือน</button>'
        : ios ? '<span class="muted">iPhone/iPad: กดปุ่มแชร์ของ Safari → "เพิ่มไปยังหน้าจอโฮม" แล้วเปิด Mc Rich จากไอคอน จากนั้นกลับมากดเปิดแจ้งเตือนที่นี่</span><button type="button" class="btn sm" id="pon">เปิดแจ้งเตือน</button>'
        : st === 'unsupported' ? '<span class="muted">เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน</span>' : '<button type="button" class="btn sm" id="pon">เปิดแจ้งเตือน</button>'}</section>
    ${Object.keys(groups).length ? Object.entries(groups).map(([d, xs]) => `<h2>${esc(d)}</h2><div class="list">${xs.map((x) => `<a href="#work?id=${x.workId}${x.status === 'due' ? `&post=${x.platform}` : ''}" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:inherit">
      ${x.thumb ? `<img src="${x.thumb}" alt="" style="width:48px;height:60px;object-fit:cover;border-radius:8px">` : ''}
      <span style="flex:1;min-width:0"><b>${new Date(x.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} · ${esc(x.platformLabel)}</b><br><span class="muted" style="overflow-wrap:anywhere">${esc(x.title || '')}</span></span>
      <span class="badge ${lab[x.status]?.[1] || ''}">${lab[x.status]?.[0] || x.status}</span></a>`).join('')}</div>`).join('')
      : '<div class="soon card"><h2>ยังไม่มีโพสต์ที่ตั้งเวลา</h2><p class="muted">เปิดผลงาน แล้วกด "ตั้งเวลาโพสต์"</p><a class="btn" href="#works">ไปที่ผลงาน</a></div>'}`;
  const on = $('#pon'); if (on) on.onclick = async () => { const r = await ensurePush(true).catch((e) => toast(e.message)); if (r === 'on') { toast('เปิดแจ้งเตือนแล้ว'); route(); } else if (r === 'denied') toast('ถูกปิดสิทธิ์แจ้งเตือน เปิดได้ที่การตั้งค่าเบราว์เซอร์'); };
  const t = $('#ptest'); if (t) t.onclick = () => api('api/push/test', { method: 'POST', body: {} }).then((r) => toast(r.sent ? 'ส่งแล้ว ดูที่แจ้งเตือน' : 'ยังไม่มีอุปกรณ์ที่เปิดแจ้งเตือน'));
}


// ---------- แผนโพสต์ราย EP × แพลตฟอร์ม ----------
const PP = { f: 'open', series: '' };
const ppDay = (d) => new Date(d).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' });
const ppTime = (d) => new Date(d).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
const ppLocal = (d) => { if (!d) return ''; const x = new Date(new Date(d).getTime() - new Date(d).getTimezoneOffset() * 60e3); return x.toISOString().slice(0, 16); };
const ppToday = () => { const x = new Date(Date.now() - new Date().getTimezoneOffset() * 60e3); return x.toISOString().slice(0, 10); };
function ppFlag(x) {
  if (x.status === 'posted') return ['✅', 'b-ok', 'โพสต์แล้ว'];
  if (x.status === 'skip') return ['—', '', 'ข้าม'];
  if (!x.planAt) return ['⚪', '', 'ยังไม่กำหนดวัน'];
  const t = new Date(x.planAt), now = new Date(), d0 = new Date(now); d0.setHours(0, 0, 0, 0); const d1 = new Date(d0.getTime() + 864e5);
  if (t < now && t < d0) return ['🔴', 'b-warn', 'เลยกำหนด'];
  if (t < d1) return [t < now ? '🔴' : '🟠', 'b-warn', t < now ? 'ถึงเวลาแล้ว' : 'วันนี้'];
  if (t < new Date(d0.getTime() + 3 * 864e5)) return ['🟡', 'b-lime', 'ใกล้ถึง'];
  return ['🟢', '', 'ตามแผน'];
}
const ppKey = (se, ep) => `${se}\u0000${ep}`;
const ppStageSel = (P, stages, label) => `<select data-stage="${esc(P.series)}" data-ep="${esc(P.ep)}" aria-label="ขั้นผลิต ${esc(label)}">${Object.entries(stages).map(([v, l]) => `<option value="${v}"${P.stage === v ? ' selected' : ''}>🎬 ${l}</option>`).join('')}</select>`;
const ppDueIn = (P, label) => `<input type="date" data-due="${esc(P.series)}" data-ep="${esc(P.ep)}" value="${P.due ? ppLocal(P.due).slice(0, 10) : ''}" aria-label="ผลิตเสร็จภายใน ${esc(label)}">`;
function ppBind(d, re) {
  const patch = (id, body, msg) => api(`api/postplan/${id}`, { method: 'PATCH', body }).then(() => { if (msg) toast(msg); re(); }).catch((e) => { toast(e.message); re(); });
  app.querySelectorAll('[data-st]').forEach((el) => el.onchange = () => {
    const body = { status: el.value };
    if (el.value === 'posted') { const u = prompt('วางลิงก์โพสต์ (ไม่บังคับ)', ''); if (u && u.trim()) body.url = u.trim(); }
    patch(el.dataset.st, body, el.value === 'posted' ? 'บันทึกว่าโพสต์แล้ว ✓' : 'บันทึกแล้ว');
  });
  app.querySelectorAll('[data-posted]').forEach((b) => b.onclick = () => { const u = prompt('วางลิงก์โพสต์ (ไม่บังคับ)', ''); if (u === null) return; patch(b.dataset.posted, { status: 'posted', ...(u.trim() ? { url: u.trim() } : {}) }, 'บันทึกว่าโพสต์แล้ว ✓'); });
  app.querySelectorAll('[data-at]').forEach((el) => el.onchange = () => patch(el.dataset.at, { planAt: el.value ? new Date(el.value).toISOString() : null }, 'ย้ายวันแล้ว'));
  const prod = (el, body, msg) => api('api/postprod', { method: 'PATCH', body: { series: el.dataset.stage ?? el.dataset.due, ep: el.dataset.ep, ...body } }).then(() => { toast(msg); re(); }).catch((e) => { toast(e.message); re(); });
  app.querySelectorAll('[data-stage]').forEach((el) => el.onchange = () => prod(el, { stage: el.value }, el.value === 'ready' ? 'พร้อมโพสต์ ✓' : 'บันทึกแล้ว'));
  app.querySelectorAll('[data-due]').forEach((el) => el.onchange = () => prod(el, { dueAt: el.value ? new Date(`${el.value}T23:59:00`).toISOString() : null }, 'ตั้งวันเสร็จแล้ว'));
  return patch;
}

// ---------- การ์ดเตือนบนหน้าแรก: ต้องโพสต์อะไร / ต้องเตรียมอะไร / ภารกิจขาดอีกเท่าไหร่ ----------
async function ppHomeCard(el) {
  if (!el) return;
  const [d, gr] = await Promise.all([api('api/postplan'), api('api/growth').catch(() => null)]);
  if (!el.isConnected) return;
  // เป้าหมายจากแท็บ "เป้าหมาย" (growth): โพสต์วันนี้ตามแผน + เส้นชัยที่ใกล้สุด
  const gTgt = gr?.phase ? Object.entries(gr.targets || {}).filter(([, n]) => n > 0) : [];
  const gLeft = gTgt.map(([k, n]) => [k, Math.max(0, n - (gr.done?.[k] || 0))]).filter(([, n]) => n > 0);
  const gName = Object.fromEntries(gr?.platforms || []);
  const gMs = (gr?.milestones || []).filter((m) => !m.done).slice(0, 3).map((m) => {
    const p = m.parts.filter(([, v]) => v.have < v.need).sort((a, b) => a[1].have / a[1].need - b[1].have / b[1].need)[0];
    return { name: m.name, gap: p ? `${p[0]} ขาด ${num(p[1].need - p[1].have)}` : '' };
  });
  const hasG = gTgt.length || gMs.length;
  if (!d.items.length && !d.missions.length && !hasG) {
    el.innerHTML = `<a class="promo" href="#plan?tab=ep">${RICH('think', 40)}<span><b>📋 แผนโพสต์ + ภารกิจ</b><small class="muted">วางแผน EP/คลิป ทุกแพลตฟอร์ม แล้วระบบเตือนว่าต้องโพสต์อะไร ภารกิจขาดอีกเท่าไหร่</small></span>${ICON.chev}</a>`;
    return;
  }
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const t1 = new Date(t0.getTime() + 864e5), t2 = new Date(t0.getTime() + 2 * 864e5);
  const open = (x) => !['posted', 'skip'].includes(x.status);
  const post = d.items.filter((x) => open(x) && x.planAt && new Date(x.planAt) < t1).sort((a, b) => new Date(a.planAt) - new Date(b.planAt));
  const late = post.filter((x) => new Date(x.planAt) < new Date()).length;
  const prep = (d.prod || []).filter((p) => p.stage !== 'ready' && p.open && p.due && new Date(p.due) < t2).sort((a, b) => new Date(a.due) - new Date(b.due));
  const ms = d.missions.filter((m) => !m.ok);
  const doneM = d.missions.length - ms.length;
  const row = (l, r, warn) => `<div class="row between" style="gap:8px;font-size:14px"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l}</span><span class="${warn ? '' : 'muted'}" style="flex:none${warn ? ';color:#e5484d;font-weight:600' : ''}">${r}</span></div>`;
  el.innerHTML = `<section class="card" style="gap:10px">
    <div class="row between"><b style="font-size:17px">📋 งานวันนี้</b><a href="#plan?tab=today" style="font-size:14px">ดูทั้งหมด ›</a></div>
    <div class="chips"><span class="badge ${late ? 'b-warn' : post.length ? 'b-lime' : 'b-ok'}">📣 ต้องโพสต์ ${post.length}${late ? ` (เลยเวลา ${late})` : ''}</span><span class="badge ${prep.length ? 'b-lime' : 'b-ok'}">🎬 ต้องเตรียม ${prep.length}</span><span class="badge ${ms.length ? 'b-lime' : 'b-ok'}">🎯 ภารกิจ ${doneM}/${d.missions.length}</span></div>
    ${post.length ? `<div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14px">📣 ต้องโพสต์</b>${post.slice(0, 4).map((x) => row(`${esc(x.series)} ${esc(x.ep)} → ${esc(x.platformLabel)}${x.channel ? ` · ${esc(x.channel)}` : ''}`, ppTime(x.planAt), new Date(x.planAt) < new Date())).join('')}${post.length > 4 ? `<span class="muted" style="font-size:13px">+ อีก ${post.length - 4} รายการ</span>` : ''}</div>` : ''}
    ${prep.length ? `<div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14px">🎬 ต้องเตรียม</b>${prep.slice(0, 3).map((p) => row(`${esc(p.series)} ${esc(p.ep)} · ตอนนี้: ${esc(p.stageLabel)}`, new Date(p.due) < t0 ? 'เลยกำหนด' : new Date(p.due) < t1 ? 'เสร็จวันนี้' : 'เสร็จพรุ่งนี้', new Date(p.due) < t0)).join('')}${prep.length > 3 ? `<span class="muted" style="font-size:13px">+ อีก ${prep.length - 3} EP</span>` : ''}</div>` : ''}
    ${ms.length ? `<div style="display:flex;flex-direction:column;gap:6px"><b style="font-size:14px">🎯 ภารกิจขาดอีก</b>${ms.slice(0, 3).map((m) => `<div style="display:flex;flex-direction:column;gap:3px">${row(esc(m.title), `ขาด ${num(m.left)} ${esc(m.unit)}`, m.kind === 'clips' && m.perDay > 2)}
      <div class="pp-bar" aria-hidden="true"><i style="width:${Math.min(100, (m.done / m.target) * 100)}%"></i></div><span class="muted" style="font-size:12px">${num(m.done)}/${num(m.target)} · ต้องทำ ~${m.perDay}/วัน · รางวัล ${num(m.reward)} บาท</span></div>`).join('')}${ms.length > 3 ? `<span class="muted" style="font-size:13px">+ อีก ${ms.length - 3} ภารกิจ</span>` : ''}</div>` : ''}
    ${gTgt.length ? `<div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14px">🏁 เป้าโพสต์วันนี้ (สัปดาห์ ${gr.week}/12 · ${esc(gr.phase.name)})</b>${gLeft.length ? `<span style="font-size:14px">ยังขาด: ${gLeft.map(([k, n]) => `${esc(gName[k] || k)} ${n}`).join(' · ')}</span>` : '<span class="muted" style="font-size:14px">โพสต์ครบเป้าวันนี้แล้ว ✅</span>'}</div>`
      : gr && gr.daysToStart > 0 ? `<span class="muted" style="font-size:14px">🏁 เริ่มแผน 12 สัปดาห์ในอีก ${gr.daysToStart} วัน (${ppDay(`${gr.start}T12:00:00`)})</span>` : ''}
    ${gMs.length ? `<div style="display:flex;flex-direction:column;gap:4px"><b style="font-size:14px">🏆 เส้นชัยถัดไป</b>${gMs.map((m) => row(esc(m.name), esc(m.gap))).join('')}</div>` : ''}
    ${!post.length && !prep.length && !ms.length ? '<span class="muted">วันนี้เคลียร์ครบแล้ว 🎉</span>' : ''}
    <div class="row" style="gap:8px"><a class="btn sm" href="#plan?tab=today" style="flex:1">✅ งานวันนี้</a><a class="btn dark sm" href="#plan?tab=goal" style="flex:1">🏁 เป้าหมาย</a><a class="btn dark sm" href="#plan?tab=mission" style="flex:1">🎯 ภารกิจ</a></div></section>`;
}

// ===== 📅 ปฏิทินงานโพสต์ (แท็บแรกของแผนโพสต์): รายวัน / รายสัปดาห์ / รายเดือน · แยกแพลตฟอร์ม · เป้าต่อวัน (+/−) พร้อมเตือนเมื่อต่ำกว่าเงื่อนไข =====
const CAL = { mode: 'day', sel: null };
const cYmd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const cAdd = (ymd, n) => { const x = new Date(`${ymd}T12:00:00`); x.setDate(x.getDate() + n); return cYmd(x); };
const cMon = (ymd) => { const x = new Date(`${ymd}T12:00:00`); const w = (x.getDay() + 6) % 7; return cAdd(ymd, -w); };
// แพลตฟอร์มของแผนโพสต์ → แพลตฟอร์มของแผนเป้าหมาย (growth)
const C_MAP = { shopee: 'shopee', tiktok: 'tiktok', yts: 'youtube', fb: 'facebook', ig: 'ig', thaimart: 'thaimart' };
const C_BACK = { shopee: 'shopee', tiktok: 'tiktok', youtube: 'yts', facebook: 'fb', ig: 'ig', thaimart: 'thaimart' };
// เงื่อนไขของแต่ละเจ้า: ขั้นต่ำต่อวันที่ไม่ควรต่ำกว่า + เหตุผล (เกณฑ์ ธ.ค. 2569)
const C_RULE = {
  shopee: { min: 1, why: 'Shopee Creator Level นับ "จำนวนวันที่โพสต์" ต่อเดือน (เลเวล 2 ต้อง ≥10 วัน) · เว้นวันจะไม่ถึงเลเวล', info: 'ภารกิจรายเดือนดูในแอป Shopee › Affiliate › ภารกิจ' },
  youtube: { min: 1, why: 'YouTube ต้องมีคลิปสาธารณะ ≥3 คลิปใน 90 วัน และวิว Shorts 90 วันมาจากการลงสม่ำเสมอ', info: 'ปักสินค้า: 500 ผู้ติดตาม + 3 ล้านวิว Shorts/90 วัน · โฆษณา: 1,000 + 10 ล้านวิว (1 ก.พ. 70 เป็น 20 ล้าน)' },
  tiktok: { min: 0, why: '', info: 'ปักตะกร้า: ผู้ติดตาม 1,000 (อายุ 18+) · Creator Rewards: 10,000 + 100,000 วิว/30 วัน (เช็กว่าเปิดในไทย)' },
  facebook: { min: 0, why: '', info: 'ดาว: ผู้ติดตาม 500 ต่อเนื่อง 30 วัน · โปรแกรมสร้างรายได้: แบบรับเชิญ' },
  ig: { min: 0, why: '', info: '' },
  thaimart: { min: 0, why: '', info: 'Affiliate ค่าคอมตามสินค้า · ภารกิจดูในแอป Thaimart' },
};
async function todayView() {
  PP_HAS = true;
  if (!CAL.sel) CAL.sel = cYmd(new Date());
  app.innerHTML = `${topbar('ปฏิทินงาน', 'works')}<main>${PLAN_TABS('today')}${LOAD()}</main>${nav('works')}`;
  const sel = CAL.sel, today = cYmd(new Date());
  const m0 = `${sel.slice(0, 8)}01`; const gridFrom = cMon(m0);
  const mEnd = cAdd(`${cAdd(m0, 32).slice(0, 8)}01`, -1); const gridTo = cAdd(cMon(mEnd), 6);
  const wFrom = cMon(sel), wTo = cAdd(wFrom, 6);
  const from = [gridFrom, wFrom, cAdd(today, -7)].sort()[0], to = [gridTo, wTo, today].sort().pop();
  const [d, gr, rg] = await Promise.all([api('api/postplan'), api('api/growth').catch(() => null), api(`api/postplan/range?from=${from}&to=${to}`)]);
  if (!location.hash.startsWith('#plan') || (new URLSearchParams(location.hash.split('?')[1] || '').get('tab') || 'today') !== 'today') return;
  const items = rg.items;
  const P = gr?.platforms || [['shopee', 'Shopee Video'], ['tiktok', 'TikTok'], ['youtube', 'YouTube Shorts'], ['facebook', 'Facebook Reels'], ['ig', 'IG Reels'], ['thaimart', 'Thaimart']];
  const pName = Object.fromEntries(P);
  // เป้าต่อวันของวันที่ ymd จากแผน 12 สัปดาห์
  const phaseOf = (ymd) => { if (!gr) return null; const w = Math.floor((new Date(`${ymd}T12:00:00`) - new Date(`${gr.start}T12:00:00`)) / (7 * 864e5)) + 1; if (w < 1) return null; return gr.phases.find((p) => w >= p.weeks[0] && w <= p.weeks[1]) || gr.phases[gr.phases.length - 1]; };
  const tgtOf = (ymd, k) => phaseOf(ymd)?.day?.[k] || 0;
  const dOf = (x) => cYmd(x);
  const done = {}, plan = {};
  for (const x of items) {
    const k = C_MAP[x.platform] || 'other';
    if (x.status === 'posted' && x.postedAt) { const y = dOf(x.postedAt); ((done[y] ||= {})[k] = (done[y][k] || 0) + 1); }
    if (x.planAt) { const y = dOf(x.planAt); ((plan[y] ||= {})[k] ||= []).push(x); }
  }
  const sumDay = (ymd) => { let t = 0, n = 0; for (const [k] of P) { const tg = tgtOf(ymd, k); t += tg; n += Math.min(done[ymd]?.[k] || 0, tg); } return { t, n }; };
  const stOf = (ymd) => { const { t, n } = sumDay(ymd); const pl = Object.values(plan[ymd] || {}).flat().filter((x) => !['posted', 'skip'].includes(x.status)).length;
    if (!t) return { c: pl ? 'plan' : 'none', t, n, pl };
    if (ymd > today) return { c: 'future', t, n, pl };
    if (n >= t) return { c: 'ok', t, n, pl };
    return { c: ymd === today ? 'now' : n ? 'part' : 'miss', t, n, pl }; };
  // เงื่อนไข: ภารกิจนับคลิปที่ยังไม่ครบ → ต้องลงต่อวันเท่าไหร่
  const need = (k) => { const r = C_RULE[k] || { min: 0, why: '' }; let min = r.min, why = r.why;
    for (const m of d.missions.filter((x) => !x.ok && x.kind === 'clips' && C_MAP[x.platform] === k)) { const n = Math.ceil(m.perDay); if (n > min) { min = n; why = `ภารกิจ "${m.title}" ต้อง ~${m.perDay}/วัน (เหลือ ${m.left} ใน ${m.daysLeft} วัน)`; } }
    return { min, why }; };
  // KPI
  const tToday = sumDay(today);
  const past = items.filter((x) => x.planAt && new Date(x.planAt) < new Date() && new Date(x.planAt) > new Date(Date.now() - 7 * 864e5) && x.status !== 'skip');
  const onTime = past.filter((x) => x.status === 'posted' && x.postedAt && new Date(x.postedAt) - new Date(x.planAt) <= 3 * 3600e3).length;
  const mOk = d.missions.filter((m) => m.ok).length;
  const kpi = `<div class="cal-kpi">
    <section class="card"><span class="muted">โพสต์วันนี้</span><b class="cal-big">${tToday.n}<small>/${tToday.t || '–'}</small></b><span class="badge ${tToday.t && tToday.n >= tToday.t ? 'b-ok' : 'b-lime'}">${tToday.t ? `${Math.round((tToday.n / tToday.t) * 100)}%` : gr && gr.daysToStart > 0 ? `เริ่มอีก ${gr.daysToStart} วัน` : 'ยังไม่มีเป้า'}</span></section>
    <section class="card"><span class="muted">ตรงเวลา 7 วัน</span><b class="cal-big">${past.length ? Math.round((onTime / past.length) * 100) : '–'}<small>${past.length ? '%' : ''}</small></b><span class="muted" style="font-size:12px">${onTime}/${past.length} โพสต์ภายใน 3 ชม.</span></section>
    <a class="card" href="#plan?tab=mission"><span class="muted">ภารกิจเดือนนี้</span><b class="cal-big">${mOk}<small>/${d.missions.length}</small></b><span class="muted" style="font-size:12px">ดูภารกิจ ›</span></a></div>`;
  // ตัวเลือกมุมมอง
  const label = CAL.mode === 'month' ? new Date(`${sel}T12:00:00`).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })
    : CAL.mode === 'week' ? `${new Date(`${wFrom}T12:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} – ${new Date(`${wTo}T12:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}`
    : new Date(`${sel}T12:00:00`).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' });
  const bar = `<section class="card cal-bar"><div class="chips" role="group" aria-label="มุมมอง">${[['day', 'วัน'], ['week', 'สัปดาห์'], ['month', 'เดือน']].map(([k, l]) => `<button type="button" class="chip" data-cm="${k}" aria-pressed="${CAL.mode === k}">${l}</button>`).join('')}</div>
    <div class="row between" style="gap:8px"><button type="button" class="btn dark sm" data-cnav="-1" aria-label="ก่อนหน้า">‹</button><b style="text-align:center">${label}</b><button type="button" class="btn dark sm" data-cnav="1" aria-label="ถัดไป">›</button></div>
    ${sel !== today ? '<button type="button" class="linkbtn" data-ctoday style="align-self:center">กลับไปวันนี้</button>' : ''}</section>`;
  const TH = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
  const icon = (s) => (s.c === 'ok' ? '✓' : s.c === 'miss' ? '✕' : s.c === 'part' || s.c === 'now' ? `${s.n}/${s.t}` : s.c === 'future' || s.c === 'plan' ? (s.pl || '') : '');
  let view = '';
  if (CAL.mode === 'month') {
    const cells = []; for (let y = gridFrom; y <= gridTo; y = cAdd(y, 1)) cells.push(y);
    view = `<section class="card"><div class="cal-grid">${TH.map((t) => `<span class="cal-h">${t}</span>`).join('')}${cells.map((y) => { const s = stOf(y); const out = y.slice(0, 7) !== sel.slice(0, 7);
      return `<button type="button" class="cal-d ${s.c}${y === sel ? ' sel' : ''}${y === today ? ' td' : ''}${out ? ' out' : ''}" data-cd="${y}" aria-label="${y} ${s.t ? `โพสต์ ${s.n} จาก ${s.t}` : ''}${s.pl ? ` นัดไว้ ${s.pl}` : ''}"><small>${Number(y.slice(8))}</small><i>${icon(s)}</i></button>`; }).join('')}</div>
      <div class="cal-leg"><span><i class="cal-dot ok"></i>ครบเป้า</span><span><i class="cal-dot part"></i>ยังไม่ครบ</span><span><i class="cal-dot miss"></i>ไม่ได้โพสต์</span><span><i class="cal-dot future"></i>ตัวเลข = นัดไว้</span></div></section>`;
  }
  if (CAL.mode === 'week') {
    const days = Array.from({ length: 7 }, (_, i) => cAdd(wFrom, i));
    view = `<section class="card cal-wk"><div class="cal-wrow cal-whead"><span></span>${days.map((y, i) => `<button type="button" data-cd="${y}" class="${y === sel ? 'sel' : ''}${y === today ? ' td' : ''}">${TH[i]}<br><b>${Number(y.slice(8))}</b></button>`).join('')}</div>
      ${P.map(([k, l]) => `<div class="cal-wrow"><span class="cal-wp">${esc(l.replace(' Video', '').replace(' Reels', '').replace(' Shorts', ''))}</span>${days.map((y) => { const t = tgtOf(y, k), n = done[y]?.[k] || 0, pl = (plan[y]?.[k] || []).filter((x) => !['posted', 'skip'].includes(x.status)).length;
        const c = !t ? (n ? 'ok' : '') : y > today ? 'future' : n >= t ? 'ok' : y === today ? 'now' : n ? 'part' : 'miss';
        return `<span class="cal-wc ${c}" title="${l} ${y}">${t ? `${n}/${t}` : n || (pl ? `·${pl}` : '')}</span>`; }).join('')}</div>`).join('')}
      <span class="muted" style="font-size:12px">ช่อง = โพสต์แล้ว/เป้า · ·n = นัดไว้ · แตะวันที่ด้านบนเพื่อดูรายละเอียด</span></section>`;
  }
  if (CAL.mode === 'day') {
    const days = Array.from({ length: 7 }, (_, i) => cAdd(wFrom, i));
    view = `<section class="card"><div class="cal-grid">${days.map((y, i) => { const s = stOf(y); return `<button type="button" class="cal-d ${s.c}${y === sel ? ' sel' : ''}${y === today ? ' td' : ''}" data-cd="${y}" aria-label="${y}"><small>${TH[i]} ${Number(y.slice(8))}</small><i>${icon(s)}</i></button>`; }).join('')}</div></section>`;
  }
  // รายละเอียดวันที่เลือก: แยกแพลตฟอร์ม
  const isPast = sel < today;
  const prep = (d.prod || []).filter((p) => p.stage !== 'ready' && p.open && p.due && (dOf(p.due) === sel || (sel === today && dOf(p.due) < today)));
  const card = ([k, l]) => {
    const t = tgtOf(sel, k), n = done[sel]?.[k] || 0, xs = plan[sel]?.[k] || [], nd = need(k), r = C_RULE[k] || {};
    const low = phaseOf(sel) && t < nd.min;
    const ms = (gr?.milestones || []).filter((m) => m.p === k && !m.done)[0];
    const msTxt = ms ? (() => { const p = ms.parts.filter(([, v]) => v.have < v.need)[0]; return `${ms.name}${p ? ` · ${p[0]} ${num(p[1].have)}/${num(p[1].need)}` : ''}`; })() : r.info;
    if (!t && !n && !xs.length && !low) return '';
    return `<section class="card cal-pf${low ? ' warn' : ''}">
      <div class="row between" style="gap:8px"><b>${esc(l)}</b>
        ${phaseOf(sel) && !isPast ? `<span class="cal-step"><button type="button" class="btn dark sm" data-ct="${k}" data-v="${t - 1}" aria-label="ลดเป้า ${esc(l)}"${t <= 0 ? ' disabled' : ''}>−</button><b>${n}/${t}</b><button type="button" class="btn dark sm" data-ct="${k}" data-v="${t + 1}" aria-label="เพิ่มเป้า ${esc(l)}">+</button></span>` : `<b>${n}${t ? `/${t}` : ''}</b>`}</div>
      ${t ? `<div class="pp-bar" aria-hidden="true"><i style="width:${Math.min(100, (n / t) * 100)}%"></i></div>` : ''}
      ${low ? `<span class="cal-warn">⚠️ เป้า ${t}/วัน ต่ำกว่าเงื่อนไข (ขั้นต่ำ ${nd.min}): ${esc(nd.why)}</span>` : nd.min && t ? `<span class="muted" style="font-size:12px">เงื่อนไข: ขั้นต่ำ ${nd.min}/วัน · ${esc(nd.why)}</span>` : ''}
      ${msTxt ? `<span class="muted" style="font-size:12px">🏆 ${esc(msTxt)}</span>` : ''}
      ${xs.map((x) => `<div class="cal-it"><span><b>${ppTime(x.planAt)}</b> ${esc(x.series)} ${esc(x.ep)}${x.channel ? ` · ${esc(x.channel)}` : ''}</span>
        ${x.status === 'posted' ? '<span class="badge b-ok">✅ โพสต์แล้ว</span>' : `<span class="row" style="gap:6px"><select data-st="${x.id}" aria-label="สถานะ ${esc(x.ep)}">${Object.entries(d.status).map(([v, lb]) => `<option value="${v}"${x.status === v ? ' selected' : ''}>${lb}</option>`).join('')}</select><button type="button" class="btn sm" data-posted="${x.id}" aria-label="โพสต์แล้ว ${esc(x.ep)}">✅</button></span>`}</div>`).join('')}
      ${t && xs.filter((x) => x.status !== 'skip').length < t && !isPast ? `<span class="muted" style="font-size:12px">ยังไม่ได้นัดคลิปอีก ${t - xs.filter((x) => x.status !== 'skip').length} ช่อง · <a href="#plan?tab=ep">เพิ่มในแผน EP</a></span>` : ''}</section>`;
  };
  const other = Object.entries(plan[sel] || {}).filter(([k]) => k === 'other').flatMap(([, xs]) => xs);
  const dayPanel = `<h2>${new Date(`${sel}T12:00:00`).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short' })}${sel === today ? ' · วันนี้' : ''}</h2>
    ${!phaseOf(sel) && gr ? `<p class="muted" style="font-size:13px">${sel < gr.start ? `ยังไม่เริ่มแผน 12 สัปดาห์ (เริ่ม ${grDate(gr.start)}) · วันนี้ไม่มีเป้าต่อวัน` : ''}</p>` : ''}
    ${prep.length ? `<section class="card"><b>🎬 ต้องเตรียม (${prep.length})</b>${prep.map((p) => `<div class="row between" style="gap:8px;font-size:14px"><span>${esc(p.series)} ${esc(p.ep)}</span><span class="muted">ตอนนี้: ${esc(p.stageLabel)}</span></div>`).join('')}</section>` : ''}
    ${P.map(card).join('') || ''}
    ${other.length ? `<section class="card"><b>อื่น ๆ</b>${other.map((x) => `<div class="cal-it"><span><b>${ppTime(x.planAt)}</b> ${esc(x.series)} ${esc(x.ep)} → ${esc(x.platformLabel)}${x.channel ? ` · ${esc(x.channel)}` : ''}</span>${x.status === 'posted' ? '<span class="badge b-ok">✅</span>' : `<button type="button" class="btn sm" data-posted="${x.id}">✅</button>`}</div>`).join('')}</section>` : ''}
    ${!P.some(([k]) => tgtOf(sel, k) || done[sel]?.[k] || plan[sel]?.[k]) && !other.length && !prep.length ? '<p class="muted">ไม่มีงานวันนี้</p>' : ''}`;
  $('main').innerHTML = `${PLAN_TABS('today')}${kpi}${bar}${view}${dayPanel}`;
  const re = () => todayView().catch((e) => toast(e.message));
  ppBind(d, re);
  app.querySelectorAll('[data-cm]').forEach((b) => b.onclick = () => { CAL.mode = b.dataset.cm; re(); });
  app.querySelectorAll('[data-cd]').forEach((b) => b.onclick = () => { CAL.sel = b.dataset.cd; re(); });
  app.querySelectorAll('[data-cnav]').forEach((b) => b.onclick = () => { const n = Number(b.dataset.cnav);
    if (CAL.mode === 'month') { const x = new Date(`${CAL.sel.slice(0, 8)}01T12:00:00`); x.setMonth(x.getMonth() + n); CAL.sel = cYmd(x); } else CAL.sel = cAdd(CAL.sel, CAL.mode === 'week' ? 7 * n : n); re(); });
  const bt = $('[data-ctoday]'); if (bt) bt.onclick = () => { CAL.sel = today; re(); };
  // ปรับเป้าต่อวัน (ช่วงของแผน 12 สัปดาห์ที่วันนั้นอยู่) · ต่ำกว่าเงื่อนไข → ถามยืนยัน
  app.querySelectorAll('[data-ct]').forEach((b) => b.onclick = async () => {
    const k = b.dataset.ct, v = Math.max(0, Math.min(20, Number(b.dataset.v))), nd = need(k), ph = phaseOf(sel); if (!ph) return;
    if (v < nd.min && !confirm(`⚠️ ลด ${pName[k]} เหลือ ${v}/วัน ต่ำกว่าเงื่อนไข (ขั้นต่ำ ${nd.min}/วัน)\n\n${nd.why}\n\nยืนยันจะลดไหม?`)) return;
    const i = gr.phases.indexOf(ph); const phases = gr.phases.map(() => ({ day: {} })); phases[i].day[k] = v;
    try { await api('api/growth/settings', { method: 'PUT', body: { phases } }); toast(`${pName[k]}: เป้า ${v}/วัน (ช่วง "${ph.name}" สัปดาห์ ${ph.weeks[0]}–${ph.weeks[1]})`); re(); } catch (e) { toast(e.message); }
  });
}

async function ppView() {
  PP_HAS = true;
  app.innerHTML = `${topbar('แผนโพสต์', 'works')}<main>${PLAN_TABS('ep')}${LOAD()}</main>${nav('works')}`;
  const d = await api('api/postplan'); PP.d = d;
  const [series, scripts] = [[...new Set(d.items.map((x) => x.series))], await api('api/plib/items?kind=script').then((r) => r.items.map((x) => x.title)).catch(() => [])];
  const flags = d.items.map(ppFlag);
  const cnt = (k) => flags.filter((f) => f[2] === k).length;
  const late = cnt('เลยกำหนด') + cnt('ถึงเวลาแล้ว'), today = cnt('วันนี้'), soon = cnt('ใกล้ถึง');
  const tot = d.items.filter((x) => x.status !== 'skip').length, done = d.items.filter((x) => x.status === 'posted').length;
  const show = d.items.filter((x, i) => (!PP.series || x.series === PP.series) && (PP.f === 'all' || (PP.f === 'open' && !['posted', 'skip'].includes(x.status)) || (PP.f === 'late' && ['เลยกำหนด', 'ถึงเวลาแล้ว', 'วันนี้'].includes(flags[i][2])) || (PP.f === 'done' && x.status === 'posted')));
  const groups = {}; show.forEach((x) => { const k = `${x.series}\u0000${x.ep}`; (groups[k] = groups[k] || []).push(x); });
  const epDone = (k) => { const xs = d.items.filter((x) => `${x.series}\u0000${x.ep}` === k && x.status !== 'skip'); return `${xs.filter((x) => x.status === 'posted').length}/${xs.length}`; };
  const pOpts = Object.entries(d.platforms);
  $('main').innerHTML = `${PLAN_TABS('ep')}
    <section class="card"><div class="row between" style="flex-wrap:wrap;gap:8px"><b>ภาพรวม</b><span class="muted">โพสต์แล้ว ${done}/${tot} (${tot ? Math.round((done / tot) * 100) : 0}%)</span></div>
      <div class="chips" style="margin-top:8px"><span class="badge b-warn">🔴 เลยกำหนด ${late}</span><span class="badge b-warn">🟠 วันนี้ ${today}</span><span class="badge b-lime">🟡 อีก 1–2 วัน ${soon}</span></div>
      <div class="pp-bar" aria-hidden="true"><i style="width:${tot ? (done / tot) * 100 : 0}%"></i></div></section>
    <div class="chips" role="group" aria-label="กรอง">${[['open', 'ค้าง'], ['late', 'ด่วน'], ['done', 'โพสต์แล้ว'], ['all', 'ทั้งหมด']].map(([k, l]) => `<button type="button" class="chip" data-f="${k}" aria-pressed="${PP.f === k}">${l}</button>`).join('')}</div>
    ${series.length > 1 ? `<select id="ppser" aria-label="ซีรีส์"><option value="">ทุกซีรีส์/งาน</option>${series.map((x) => `<option${PP.series === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}
    ${Object.keys(groups).length ? Object.entries(groups).map(([k, xs]) => { const [se, ep] = k.split('\u0000'); const P = d.prod.find((p) => ppKey(p.series, p.ep) === k) || { series: se, ep, stage: 'idea' }; return `<section class="card pp-ep"><div class="row between"><b>${esc(se)} · ${esc(ep)}</b><span class="muted">โพสต์ ${epDone(k)}</span></div>
      <div class="pp-ctl">${ppStageSel(P, d.stages, `${se} ${ep}`)}${ppDueIn(P, `${se} ${ep}`)}</div>
      ${P.stage !== 'ready' && P.due && new Date(P.due) < new Date() && P.open ? '<span class="badge b-warn" style="align-self:flex-start">🔴 ผลิตเลยกำหนด</span>' : ''}
      ${xs.map((x) => { const f = ppFlag(x); return `<div class="pp-row" data-id="${x.id}">
        <div class="row between" style="gap:8px"><span><b>${esc(x.platformLabel)}</b>${x.channel ? ` <span class="muted">· ${esc(x.channel)}</span>` : ''}</span><span class="badge ${f[1]}">${f[0]} ${f[2]}</span></div>
        <div class="pp-ctl"><select data-st="${x.id}" aria-label="สถานะ ${esc(x.platformLabel)} ${esc(ep)}">${Object.entries(d.status).map(([v, l]) => `<option value="${v}"${x.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
          <input type="datetime-local" data-at="${x.id}" value="${ppLocal(x.planAt)}" aria-label="วันเวลาโพสต์ ${esc(x.platformLabel)} ${esc(ep)}"></div>
        <div class="row" style="gap:10px;flex-wrap:wrap;font-size:13px">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">เปิดโพสต์ ›</a>` : ''}${x.note ? `<span class="muted">${esc(x.note)}</span>` : ''}
          <button type="button" class="linkbtn" data-url="${x.id}">${x.url ? 'แก้ลิงก์' : '+ ลิงก์โพสต์'}</button><button type="button" class="linkbtn" data-note="${x.id}">โน้ต</button><button type="button" class="linkbtn" data-del="${x.id}" aria-label="ลบ ${esc(x.platformLabel)} ${esc(ep)}">ลบ</button></div></div>`; }).join('')}</section>`; }).join('')
      : `<div class="soon card"><h2>${d.items.length ? 'ไม่มีรายการในตัวกรองนี้' : 'ยังไม่มีแผนโพสต์'}</h2><p class="muted">เพิ่มซีรีส์และ EP ด้านล่าง ระบบจะสร้างรายการให้ทุกแพลตฟอร์มที่เลือก</p></div>`}
    <details class="card" id="ppadd"${d.items.length ? '' : ' open'}><summary><b>+ เพิ่ม EP / คลิป</b></summary>
      <label class="f">ซีรีส์ / งาน<input type="text" id="pa_se" list="pa_sel" placeholder="เช่น Gen X or Z" value="${esc(PP.series || series[0] || '')}"><datalist id="pa_sel">${[...new Set([...series, ...scripts])].map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <label class="row" style="gap:8px;font-size:14px"><input type="checkbox" id="pa_one"> คลิปเดี่ยว (ไม่มีเลข EP เช่น คลิป Affiliate)</label>
      <div class="grid2" id="pa_eps"><label class="f">EP จาก<input type="number" id="pa_from" min="0" value="1" inputmode="numeric"></label><label class="f">ถึง<input type="number" id="pa_to" min="0" value="1" inputmode="numeric"></label></div>
      <label class="f" id="pa_lblw" hidden>ชื่อคลิป<input type="text" id="pa_lbl" placeholder="เช่น หม้อทอด 12/12"></label>
      <span class="muted" style="font-size:13px">แพลตฟอร์ม</span>
      <div class="chips" id="pa_pl">${pOpts.map(([k, l]) => `<button type="button" class="chip" data-p="${k}" aria-pressed="${['tiktok', 'fb', 'ig', 'yts'].includes(k)}">${l}</button>`).join('')}</div>
      <div class="grid2"><label class="f">วันโพสต์ EP แรก<input type="date" id="pa_start" value="${ppToday()}"></label><label class="f">เวลา<input type="time" id="pa_time" value="19:00"></label></div>
      <div class="grid2"><label class="f">EP ถัดไปห่างกัน (วัน)<input type="number" id="pa_every" min="0" value="1" inputmode="numeric"></label><label class="f">ช่อง/เพจ (ไม่บังคับ)<input type="text" id="pa_ch" placeholder="เช่น เพจละคร"></label></div>
      <label class="f" id="pa_gw" hidden>ชื่อกลุ่ม Facebook (คั่นด้วย , · ได้ 1 รายการต่อกลุ่ม)<input type="text" id="pa_g" placeholder="เช่น ของดีหาดใหญ่, รวมของถูก Shopee"></label>
      <button type="button" class="btn" id="pa_go" style="width:100%">เพิ่มเข้าแผน</button></details>
    <p class="muted" style="font-size:13px">ถึงเวลาโพสต์ระบบเตือนเข้ามือถือ + LINE · ทุกเช้า 08:00 สรุปงานค้างและภารกิจทาง LINE</p>`;
  const re = () => ppView().catch((e) => toast(e.message));
  const patch = ppBind(d, re);
  app.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { PP.f = b.dataset.f; re(); });
  const ser = $('#ppser'); if (ser) ser.onchange = () => { PP.series = ser.value; re(); };
  app.querySelectorAll('[data-url]').forEach((b) => b.onclick = () => { const x = d.items.find((i) => String(i.id) === b.dataset.url); const u = prompt('ลิงก์โพสต์', x?.url || ''); if (u !== null) patch(b.dataset.url, { url: u.trim() }, 'บันทึกลิงก์แล้ว'); });
  app.querySelectorAll('[data-note]').forEach((b) => b.onclick = () => { const x = d.items.find((i) => String(i.id) === b.dataset.note); const u = prompt('โน้ต', x?.note || ''); if (u !== null) patch(b.dataset.note, { note: u }, 'บันทึกแล้ว'); });
  app.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (!confirm('ลบรายการนี้?')) return; await api(`api/postplan/${b.dataset.del}`, { method: 'DELETE' }).catch((e) => toast(e.message)); re(); });
  const gSync = () => { $('#pa_gw').hidden = app.querySelector('#pa_pl [data-p="fbgroup"]')?.getAttribute('aria-pressed') !== 'true'; };
  app.querySelectorAll('#pa_pl [data-p]').forEach((b) => b.onclick = () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); gSync(); });
  $('#pa_one').onchange = (e) => { $('#pa_eps').hidden = e.target.checked; $('#pa_lblw').hidden = !e.target.checked; };
  $('#pa_go').onclick = async (e) => {
    const body = { series: $('#pa_se').value, single: $('#pa_one').checked, epLabel: $('#pa_lbl').value, epFrom: $('#pa_from').value, epTo: $('#pa_to').value,
      platforms: [...app.querySelectorAll('#pa_pl [aria-pressed="true"]')].map((b) => b.dataset.p), start: $('#pa_start').value, time: $('#pa_time').value, everyDays: $('#pa_every').value, channel: $('#pa_ch').value, groups: $('#pa_g').value };
    e.target.disabled = true;
    try { const r = await api('api/postplan/bulk', { method: 'POST', body }); toast(r.n ? `เพิ่ม ${r.n} รายการแล้ว` : 'มีรายการนี้อยู่แล้ว'); PP.f = 'open'; re(); }
    catch (x) { toast(x.message); e.target.disabled = false; }
  };
}

// ---------- ภารกิจรายเดือน (เช่น Shopee Affiliate) ----------
async function missionView() {
  app.innerHTML = `${topbar('ภารกิจ', 'works')}<main>${PLAN_TABS('mission')}${LOAD()}</main>${nav('works')}`;
  const d = await api('api/postplan');
  const ms = d.missions; const got = ms.filter((m) => m.ok).reduce((a, m) => a + m.reward, 0); const all = ms.reduce((a, m) => a + m.reward, 0);
  const mon = new Date(`${d.month}T00:00:00`).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const pOpts = Object.entries(d.platforms);
  const form = (m = {}) => `<label class="f">ชื่อภารกิจ<input type="text" id="mf_t" value="${esc(m.title || '')}" placeholder="เช่น โพสต์คลิป Shopee Video ครบ 20 คลิป"></label>
      <label class="f">นับยังไง<select id="mf_k"><option value="clips"${m.kind === 'clips' ? ' selected' : ''}>นับคลิปที่ "โพสต์แล้ว" ในแผน EP อัตโนมัติ</option><option value="manual"${m.kind === 'manual' ? ' selected' : ''}>กรอกยอดเอง (เช่น ออเดอร์)</option></select></label>
      <label class="f" id="mf_pw">นับเฉพาะแพลตฟอร์ม<select id="mf_p"><option value="">ทุกแพลตฟอร์ม</option>${pOpts.map(([k, l]) => `<option value="${k}"${m.platform === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="grid2"><label class="f">เป้า<input type="number" id="mf_g" min="1" value="${m.target || 10}" inputmode="numeric"></label><label class="f">หน่วย<input type="text" id="mf_u" value="${esc(m.unit || '')}" placeholder="คลิป / ออเดอร์"></label></div>
      <div class="grid2"><label class="f">รางวัล (บาท)<input type="number" id="mf_r" min="0" value="${m.reward ?? 0}" inputmode="numeric"></label><label class="f">หมดเขต (ไม่ใส่ = สิ้นเดือน)<input type="date" id="mf_d" value="${m.deadline || ''}"></label></div>
      <label class="f">หมายเหตุ<input type="text" id="mf_n" value="${esc(m.note || '')}"></label>`;
  const read = () => ({ title: $('#mf_t').value, kind: $('#mf_k').value, platform: $('#mf_p').value, target: $('#mf_g').value, unit: $('#mf_u').value, reward: $('#mf_r').value, deadline: $('#mf_d').value, note: $('#mf_n').value });
  $('main').innerHTML = `${PLAN_TABS('mission')}
    <section class="card"><div class="row between"><b>ภารกิจเดือน${esc(mon)}</b><span class="muted">ได้แล้ว ${num(got)}/${num(all)} บาท</span></div>
      ${ms.length ? `<label class="f">🚀 วันเริ่มลุย (นับ "ต้องทำ/วัน" และวางคิวเริ่มจากวันนี้)<input type="date" id="ms_so" value="${esc(ms[0].startOn || '')}"></label>` : ''}
      <span class="muted" style="font-size:13px">ตัวเลขเป้า/รางวัลให้แก้ตามหน้า Affiliate › ภารกิจ ในแอป Shopee (เปลี่ยนทุกเดือน และแต่ละบัญชีไม่เท่ากัน)</span></section>
    ${ms.length ? ms.map((m) => `<section class="card"><div class="row between" style="gap:8px"><b>${esc(m.title)}</b><span class="badge ${m.ok ? 'b-ok' : m.perDay > 2 && m.kind === 'clips' ? 'b-warn' : 'b-lime'}">${m.ok ? '✅ ได้แล้ว' : m.perDay > 2 && m.kind === 'clips' ? '🔴 ไม่ทันแล้ว' : '⏳ กำลังทำ'}</span></div>
      <div class="pp-bar" aria-hidden="true"><i style="width:${Math.min(100, (m.done / m.target) * 100)}%"></i></div>
      <span class="muted">${num(m.done)}/${num(m.target)} ${esc(m.unit)}${m.left ? ` · เหลือ ${num(m.left)} · ต้องทำ ~${m.perDay}/วัน (${m.daysLeft} วัน${m.startOn && new Date(`${m.startOn}T00:00:00`) > new Date() ? ` เริ่ม ${ppDay(`${m.startOn}T12:00:00`)}` : ''})` : ''} · รางวัล ${num(m.reward)} บาท${m.kind === 'clips' ? ` · นับจาก ${m.platformLabel ? esc(m.platformLabel) : 'ทุกแพลตฟอร์ม'} ในแผน EP` : ''}</span>
      ${m.note ? `<span class="muted" style="font-size:13px">${esc(m.note)}</span>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap">${m.kind === 'clips' && m.platform && !m.ok ? `<button type="button" class="btn sm" data-q="${m.id}" data-pd="${Math.max(1, Math.min(2, Math.ceil(m.perDay)))}">📅 วางคิวคลิปให้ทัน</button>` : ''}${m.kind === 'manual' ? `<button type="button" class="btn dark sm" data-inc="${m.id}" data-v="${m.done + 1}">+1</button><button type="button" class="btn dark sm" data-set="${m.id}" data-v="${m.done}">กรอกยอด</button>` : ''}
        <button type="button" class="btn dark sm" data-edit="${m.id}">แก้ไข</button><button type="button" class="btn dark sm" data-mdel="${m.id}" aria-label="ลบภารกิจ ${esc(m.title)}">ลบ</button></div></section>`).join('')
      : `<div class="soon card"><h2>ยังไม่มีภารกิจเดือนนี้</h2><p class="muted">เริ่มจากตัวอย่างภารกิจ Shopee (คลิป 10/20/40 · ออเดอร์ 10/20/30) แล้วแก้ตัวเลขให้ตรงแอป หรือคัดลอกจากเดือนก่อน</p>
        <div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center"><button type="button" class="btn sm" id="ms_sample">ใส่ตัวอย่าง Shopee</button><button type="button" class="btn dark sm" id="ms_last">คัดลอกจากเดือนก่อน</button></div></div>`}
    <details class="card" id="mfbox"><summary><b>+ เพิ่มภารกิจ</b></summary><div id="mfnew">${form({ kind: 'clips', platform: 'shopee', unit: 'คลิป' })}</div><button type="button" class="btn" id="mf_add" style="width:100%">เพิ่ม</button></details>`;
  const re = () => missionView().catch((e) => toast(e.message));
  const kindSync = () => { const k = $('#mf_k'); if (k) $('#mf_pw').hidden = k.value !== 'clips'; };
  const bindForm = () => { const k = $('#mf_k'); if (k) k.onchange = kindSync; kindSync(); };
  bindForm();
  $('#mf_add').onclick = () => api('api/missions', { method: 'POST', body: read() }).then(() => { toast('เพิ่มภารกิจแล้ว'); re(); }).catch((e) => toast(e.message));
  const so = $('#ms_so'); if (so) so.onchange = () => api('api/missions/start-on', { method: 'PUT', body: { date: so.value } }).then(() => { toast(so.value ? `เริ่มลุย ${ppDay(`${so.value}T12:00:00`)}` : 'ล้างวันเริ่มแล้ว'); re(); }).catch((e) => toast(e.message));
  const start = (from) => api('api/missions/start', { method: 'POST', body: { from } }).then((r) => { toast(`เพิ่ม ${r.n} ภารกิจแล้ว แก้ตัวเลขให้ตรงแอปได้เลย`); re(); }).catch((e) => toast(e.message));
  const s1 = $('#ms_sample'); if (s1) s1.onclick = () => start('sample');
  const s2 = $('#ms_last'); if (s2) s2.onclick = () => start('last');
  const set = (id, v) => api(`api/missions/${id}`, { method: 'PATCH', body: { done: v } }).then(re).catch((e) => toast(e.message));
  app.querySelectorAll('[data-q]').forEach((b) => b.onclick = async () => {
    const pd = prompt('ลงวันละกี่คลิป? (Shopee เคยนับให้ไม่เกิน 2/วัน)', b.dataset.pd); if (pd === null) return;
    const tm = prompt('เวลาโพสต์ (คั่นด้วย , เช่น 12:00, 19:00)', Number(pd) > 1 ? '12:00, 19:00' : '19:00'); if (tm === null) return;
    try { const r = await api(`api/missions/${b.dataset.q}/plan`, { method: 'POST', body: { perDay: Number(pd), times: tm.split(/[,\s]+/).filter(Boolean) } }); toast(r.msg); if (r.n) setTimeout(() => go('plan?tab=today'), 900); else re(); }
    catch (e) { toast(e.message); }
  });
  app.querySelectorAll('[data-inc]').forEach((b) => b.onclick = () => set(b.dataset.inc, Number(b.dataset.v)));
  app.querySelectorAll('[data-set]').forEach((b) => b.onclick = () => { const v = prompt('ยอดตอนนี้ (ดูจากแอป Shopee)', b.dataset.v); if (v !== null && v.trim() !== '') set(b.dataset.set, Number(v)); });
  app.querySelectorAll('[data-mdel]').forEach((b) => b.onclick = async () => { if (!confirm('ลบภารกิจนี้?')) return; await api(`api/missions/${b.dataset.mdel}`, { method: 'DELETE' }).catch((e) => toast(e.message)); re(); });
  app.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => {
    const m = ms.find((x) => String(x.id) === b.dataset.edit); const box = $('#mfbox');
    $('#mfnew').innerHTML = form(m); box.open = true; box.querySelector('summary b').textContent = 'แก้ไขภารกิจ'; bindForm();
    $('#mf_add').textContent = 'บันทึก'; $('#mf_add').onclick = () => api(`api/missions/${m.id}`, { method: 'PATCH', body: read() }).then(() => { toast('บันทึกแล้ว'); re(); }).catch((e) => toast(e.message));
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

// ---------- โหมดอัตโนมัติ ----------
const DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
async function autoView(qs) {
  app.innerHTML = `${topbar('โหมดอัตโนมัติ', 'works')}<main>${LOAD()}</main>${nav('works')}`;
  const d = await api('api/auto');
  const edit = new URLSearchParams(qs || '').get('edit');
  if (edit) return autoForm(d, d.items.find((x) => String(x.id) === edit) || null);
  $('main').innerHTML = `
    <section class="card"><b>ให้ Mc Rich ทำคอนเทนต์ให้เอง 🤖</b>
      <span class="muted">ตั้งสินค้า วัน และเวลาโพสต์ ระบบจะสร้างภาพ/คลิปให้ล่วงหน้า ${d.leadMin} นาที หมุนแนวไม่ซ้ำ แล้วเตือนให้โพสต์ตามเวลา ตัดดาวเฉพาะตอนสร้างจริง และไม่เกินเพดานที่ตั้งไว้</span></section>
    ${d.items.length ? `<div class="list">${d.items.map((p) => `<div style="display:flex;gap:12px;align-items:flex-start">
      ${p.thumb ? `<img src="${p.thumb}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:10px">` : RICH('head', 44)}
      <span style="flex:1;min-width:0"><b>${esc(p.name)}</b><br>
        <span class="muted">${p.days.map((x) => DAYS[x]).join(' ')} · ${esc(p.time)} น. · ${p.styles.length} แนว</span><br>
        <span class="muted">เดือนนี้ใช้ ${num(p.spent)}/${num(p.cap)} ดาว · ประมาณ ${num(p.estMonth)} ดาว/เดือน · ทำไปแล้ว ${num(p.runs)} ชิ้น</span>
        ${p.lastError ? `<br><span class="badge b-warn">${esc(p.lastError)}</span>` : ''}
        ${p.lastWorkId ? `<br><a href="#work?id=${p.lastWorkId}" style="font-size:14px">ผลงานล่าสุด ›</a>` : ''}
        <span class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
          <button type="button" class="btn dark sm" data-run="${p.id}">สร้างเลยตอนนี้</button>
          <a class="btn dark sm" href="#auto?edit=${p.id}">แก้ไข</a>
          <button type="button" class="btn dark sm" data-del="${p.id}" aria-label="ลบแผน ${esc(p.name)}">ลบ</button></span></span>
      <label style="display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px" class="muted"><input type="checkbox" class="sw-in" data-on="${p.id}" ${p.active ? 'checked' : ''} aria-label="เปิดใช้แผน ${esc(p.name)}">${p.active ? 'เปิด' : 'พัก'}</label>
    </div>`).join('')}</div>` : ''}
    <a class="btn" href="#auto?edit=new" style="width:100%">+ ตั้งแผนอัตโนมัติ</a>
    <p class="muted" style="font-size:13px">แนวที่หมุนให้: ${d.styles.map((s) => esc(s.label)).join(' · ')}</p>`;
  app.querySelectorAll('[data-on]').forEach((b) => b.onchange = (e) => api(`api/auto/${b.dataset.on}`, { method: 'PATCH', body: { active: e.target.checked } }).then(() => { toast(e.target.checked ? 'เปิดแผนแล้ว' : 'พักแผนแล้ว'); autoView(); }).catch((x) => toast(x.message)));
  app.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (!confirm('ลบแผนนี้? (ผลงานที่สร้างไปแล้วยังอยู่)')) return; await api(`api/auto/${b.dataset.del}`, { method: 'DELETE' }); toast('ลบแล้ว'); autoView(); });
  app.querySelectorAll('[data-run]').forEach((b) => b.onclick = async () => {
    b.disabled = true; b.textContent = 'กำลังสั่ง…';
    try { const r = await api(`api/auto/${b.dataset.run}/run`, { method: 'POST', body: {} }); toast(`สั่งทำ "${r.style}" แล้ว (${r.cost} ดาว)`); ME.stars -= r.cost; go(`work?id=${r.workId}`); }
    catch (e) { toast(e.message); b.disabled = false; b.textContent = 'สร้างเลยตอนนี้'; }
  });
}
function autoForm(d, p) {
  const v = p || { name: '', goal: 'sell', product: {}, styles: ['sale_banner', 'product_luxury', 'v_mystery', 'v_show'], days: [1, 3, 5], time: '19:00', platforms: ['tiktok', 'facebook'], cap: 300, videoLen: 15 };
  const chip = (g, val, label, on) => `<button type="button" class="chip" data-g="${g}" data-v="${esc(val)}" aria-pressed="${on}">${esc(label)}</button>`;
  $('main').innerHTML = `<h1 style="font-size:22px">${p ? 'แก้ไขแผน' : 'ตั้งแผนอัตโนมัติ'}</h1>
    <section class="card">
      <label class="f" for="an">ชื่อสินค้า / เรื่อง<input id="an" type="text" maxlength="80" value="${esc(v.product.name || '')}" placeholder="เช่น เซรั่มหน้าใส 30ml"></label>
      <div class="grid2"><label class="f" for="ap">ราคา (ไม่บังคับ)<input id="ap" type="text" maxlength="40" value="${esc(v.product.price || '')}" placeholder="199 บาท"></label>
      <label class="f" for="ag">เป้าหมาย<select id="ag">${[['sell', 'ขายของ'], ['aff', 'แอฟฟิลิเอต'], ['promo', 'โปรโมตร้าน'], ['content', 'คอนเทนต์']].map(([k, l]) => `<option value="${k}" ${v.goal === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <label class="f" for="ad">จุดเด่น / รายละเอียด<textarea id="ad" rows="3" maxlength="500" placeholder="เช่น ลดฝ้า ใน 7 วัน ส่งฟรี">${esc(v.product.details || '')}</textarea></label>
      <label class="f" for="al">ลิงก์สินค้า (ไม่บังคับ)<input id="al" type="url" maxlength="300" value="${esc(v.product.link || '')}" placeholder="https://"></label>
      ${p ? `<span class="muted">รูปสินค้า: ${p.photos} รูป (ลบแล้วตั้งใหม่ถ้าต้องเปลี่ยนรูป)</span>` : `<label class="f" for="af">รูปสินค้า 1–3 รูป (จำเป็นสำหรับคลิป)<input id="af" type="file" accept="image/*" multiple></label>`}
    </section>
    <section class="card"><b>แนวงานที่ให้หมุนเวียน</b><span class="muted">ระบบสลับให้ทีละแนว ไม่ซ้ำติดกัน</span>
      <div class="chips">${d.styles.map((s) => chip('st', s.id, `${s.kind === 'video' ? '🎬' : '🖼️'} ${s.label} · ${s.est}⭐`, v.styles.includes(s.id))).join('')}</div>
      <label class="f" for="avl">ความยาวคลิป<select id="avl"><option value="15" ${v.videoLen === 15 ? 'selected' : ''}>15 วินาที</option><option value="30" ${v.videoLen === 30 ? 'selected' : ''}>30 วินาที</option></select></label></section>
    <section class="card"><b>วันและเวลาโพสต์</b>
      <div class="chips">${DAYS.map((x, i) => chip('dy', i, x, v.days.includes(i))).join('')}</div>
      <label class="f" for="at">เวลาโพสต์<input id="at" type="time" value="${esc(v.time)}"></label>
      <b style="margin-top:6px">โพสต์ที่ไหน (เตือนตามเวลา)</b>
      <div class="chips">${PLATS.filter(([k]) => k !== 'other').map(([k, l]) => chip('pf', k, l, v.platforms.includes(k))).join('')}</div></section>
    <section class="card"><label class="f" for="ac">เพดานดาวต่อเดือน<input id="ac" type="number" min="10" max="5000" step="10" value="${v.cap}"></label>
      <span class="muted" id="aest"></span></section>
    <div class="grid2"><a class="btn dark" href="#auto">ยกเลิก</a><button type="button" class="btn" id="asave">${p ? 'บันทึก' : 'เริ่มแผน'}</button></div>`;
  app.querySelectorAll('.chip[data-g]').forEach((b) => b.onclick = () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); est(); });
  const pick = (g) => [...app.querySelectorAll(`.chip[data-g="${g}"][aria-pressed="true"]`)].map((b) => b.dataset.v);
  const est = () => {
    const sts = pick('st').map((id) => d.styles.find((s) => s.id === id)); const len = Number($('#avl').value);
    const avg = sts.length ? sts.reduce((a, s) => a + (len === 30 ? s.est30 : s.est), 0) / sts.length : 0;
    $('#aest').textContent = `ประมาณ ${num(Math.round(avg * pick('dy').length * 4.35))} ดาว/เดือน (${pick('dy').length} ชิ้น/สัปดาห์) · ถ้าครบเพดาน ระบบจะหยุดเองจนถึงเดือนหน้า`;
  };
  $('#avl').onchange = est; est();
  $('#asave').onclick = async (e) => {
    const data = { name: $('#an').value, goal: $('#ag').value, product: { name: $('#an').value, price: $('#ap').value, details: $('#ad').value, link: $('#al').value },
      styles: pick('st'), days: pick('dy').map(Number), time: $('#at').value, platforms: pick('pf'), cap: Number($('#ac').value), videoLen: Number($('#avl').value) };
    e.target.disabled = true;
    try {
      if (p) await api(`api/auto/${p.id}`, { method: 'PATCH', body: { full: data } });
      else {
        const fd = new FormData(); fd.append('data', JSON.stringify(data));
        [...($('#af')?.files || [])].slice(0, 3).forEach((f) => fd.append('refs', f));
        await api('api/auto', { method: 'POST', body: fd });
      }
      toast(p ? 'บันทึกแล้ว' : 'เริ่มแผนแล้ว 🤖'); go('auto');
    } catch (x) { toast(x.message); e.target.disabled = false; }
  };
}

// ---------- แจ้งเตือน (โปรไฟล์) ----------
async function notifCard() {
  const el = $('#notif'); if (!el) return;
  const n = await api('api/profile/notify');
  el.innerHTML = `<h2 style="font-size:16px">แจ้งเตือน</h2>
    ${n.oa ? (n.hasLine ? `<label class="row between" for="nline"><span><b>แจ้งเตือนผ่าน LINE</b><br><span class="muted">ผลงานเสร็จ · ถึงเวลาโพสต์ · คุยกับน้องริชใน LINE</span></span>
        <input id="nline" type="checkbox" class="sw-in" ${n.line ? 'checked' : ''}></label>
        <div class="grid2"><a class="btn sm" href="${esc(n.oa.url)}" target="_blank" rel="noopener">เพิ่มเพื่อน ${esc(n.oa.id)}</a><button type="button" class="btn dark sm" id="ntest">ทดสอบ</button></div>
        <span class="muted">ต้องเพิ่มเพื่อน LINE OA ก่อน จึงจะได้รับข้อความ</span>`
      : '<span class="muted">แจ้งเตือนผ่าน LINE ใช้ได้กับบัญชีที่เข้าด้วย LINE</span>') : '<span class="muted">แจ้งเตือนผ่าน LINE เร็วๆ นี้</span>'}
    <a class="btn dark sm" href="#plan" style="width:100%">แจ้งเตือนเข้ามือถือ (ปฏิทินโพสต์)</a>`;
  const nl = $('#nline'); if (nl) nl.onchange = (e) => api('api/profile/notify', { method: 'PUT', body: { line: e.target.checked } }).then(() => toast('บันทึกแล้ว'));
  const nt = $('#ntest'); if (nt) nt.onclick = () => api('api/chat/line-test', { method: 'POST', body: {} }).then((r) => toast(r.ok ? 'ส่งแล้ว ดูใน LINE' : 'ส่งไม่ได้ เพิ่มเพื่อน OA ก่อนนะ'));
}

// ---------- แชทน้องริช ----------
let CHAT = null;
function openDraft(d) {
  D = { ...newDraft(), kind: d.kind, style: d.style, goal: d.goal || 'sell', product: d.product || '', headline: d.headline || '', price: d.price || '', details: d.details || '', hookText: d.hookText || '', step: d.style ? 2 : 1 };
  if (d.style === 'v_series') Object.assign(D, { goal: 'content', genre: d.genre || 'magic', art: d.art || 'cartoon3d', seriesFrom: d.seriesFrom || 0, seriesInfo: d.seriesInfo || null, plot: d.plot || '' });
  if (d.kind === 'image') { const st = CAT?.styles?.find((x) => x.id === d.style); if (st) D.ratio = st.ratio; }
  REFS = []; REVS = []; VFILE = null; VFILES = []; ITEMF = []; saveDraft(); go('create');
}
const botAv = () => `<span class="av" aria-hidden="true">${RICH('head', 30)}</span>`;
// การ์ดงานที่ริชแนะนำ (หน้าตาและปุ่มเดียวกับการ์ดใน LINE)
const draftBox = (m) => { const d = m.draft; return `<div class="dcard"><div class="dh"><small>${d.kind === 'video' ? 'คลิปแนะนำ' : 'ภาพแนะนำ'}</small><b>${esc(styleName(d.style) || d.label || '')}</b></div>
  <div class="db">${d.product ? `<b>${esc(d.product)}</b>` : ''}${d.headline ? `<span class="muted">“${esc(d.headline)}”</span>` : ''}${d.details ? `<span class="muted dd">${esc(d.details)}</span>` : ''}
  ${d.est ? `<span class="est">${ICON.star}${esc(d.est)}</span>` : ''}<small class="muted">ยังไม่ตัดดาว จนกว่าจะกดยืนยัน</small></div>
  <div class="df"><button type="button" class="btn sm" data-draft="${m.id ?? ''}">${ICON.plus}${esc(d.label || 'สร้างงานนี้')}</button><button type="button" class="btn ghost sm" data-chip="ขอแนวอื่นอีก">ขอแนวอื่น</button></div></div>`; };
const styleName = (id) => [...(CAT?.styles || []), ...(CAT?.video?.styles || [])].find((x) => x.id === id)?.label || '';
const bubble = (m) => `<div class="msg ${m.role === 'user' ? 'me' : 'ai'}">${m.role === 'user' ? '' : botAv()}
  <div style="min-width:0"><div class="bb">${esc(m.content).replace(/\n/g, '<br>')}</div>
  ${m.draft ? draftBox(m) : ''}
  ${(m.links || []).map((l) => `<a class="btn sm" href="${esc(l.href)}" style="margin-top:8px">${esc(l.label)}</a>`).join('')}
  ${m.channel === 'line' ? '<div class="meta">ผ่าน LINE</div>' : ''}</div></div>`;
const CHAT_SUGG = [
  ['ขายของออนไลน์', 'ช่วยคิดภาพหรือคลิปขายสินค้า'],
  ['ทำ Affiliate', 'ป้ายยาให้คนกดลิงก์'],
  ['โปรโมตร้าน', 'โพสต์เรียกลูกค้าเข้าร้าน'],
  ['งานองค์กร', 'ประกาศ ประชาสัมพันธ์'],
];
async function chatView(qs) {
  const params = new URLSearchParams(qs || '');
  app.innerHTML = `<header class="top chat-top"><div class="who"><span class="avbot">${RICH('head', 34)}</span><span style="display:flex;flex-direction:column;min-width:0"><b>น้องริช</b><small>ผู้ช่วย AI ของคุณ</small></span></div>
      ${ME ? `<a class="pill num" href="#stars">${ICON.star}${num(ME.stars)} ดาว</a>` : ''}</header>
    <main class="chat2"><div id="msgs" aria-live="polite"><div class="chat-hello">${RICH('think', 96)}<p class="muted">กำลังโหลด…</p></div></div></main>
    <form class="composer" id="cf"><div class="in"><div id="chips" class="chips" role="group" aria-label="คำแนะนำ"></div>
      <div class="box"><textarea id="ct" rows="1" maxlength="1000" placeholder="พิมพ์คุยกับริช…" aria-label="ข้อความถึงน้องริช" enterkeyhint="send"></textarea>
        <button class="send" id="cs" type="submit" aria-label="ส่งข้อความ" disabled>${ICON.send}</button></div>
      <div class="q"><span id="cq"></span><span id="cnote"></span></div></div></form>${nav('chat')}`;
  // ---- ระยะหน้าจอ: กล่องพิมพ์ไม่ทับข้อความ, คีย์บอร์ดมือถือไม่บังกล่องพิมพ์ ----
  const form = $('#cf'), ta = $('#ct');
  let busy = false;
  const setH = () => document.documentElement.style.setProperty('--composer-h', `${form.offsetHeight}px`);
  const ro = window.ResizeObserver ? new ResizeObserver(setH) : null; ro?.observe(form); setH();
  const vv = window.visualViewport;
  const onVV = () => { if (!vv) return; const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', `${kb > 80 ? kb : 0}px`); document.body.classList.toggle('kb', kb > 80 || document.activeElement === ta && matchMedia('(pointer:coarse)').matches); };
  vv?.addEventListener('resize', onVV); vv?.addEventListener('scroll', onVV);
  ta.addEventListener('focus', onVV); ta.addEventListener('blur', () => setTimeout(onVV, 50));
  const cleanup = () => { ro?.disconnect(); vv?.removeEventListener('resize', onVV); vv?.removeEventListener('scroll', onVV); document.body.classList.remove('kb'); document.documentElement.style.removeProperty('--kb'); window.removeEventListener('hashchange', cleanup); };
  window.addEventListener('hashchange', cleanup);
  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`; $('#cs').disabled = !ta.value.trim() || busy; };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit(); } });

  CHAT = await api('api/chat');
  if (!CAT) CAT = await api('api/create/catalog').catch(() => null); // ชื่อแนวงานบนการ์ด
  if (params.get('draft') === 'last') {
    const d = [...CHAT.items].reverse().find((m) => m.draft);
    if (d) { if (!CAT) CAT = await api('api/create/catalog').catch(() => null); return openDraft(d.draft); }
  }
  const scrollEnd = () => requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
  const draw = (chips) => {
    const items = CHAT.items;
    $('#msgs').innerHTML = items.length ? items.map(bubble).join('') + (busy ? `<div class="msg ai typing">${botAv()}<div><div class="bb" aria-label="ริชกำลังพิมพ์"><i></i><i></i><i></i></div></div></div>` : '')
      : `<div class="chat-hello">${RICH('wave', 112)}<h1>ริชพร้อมช่วยแล้ว</h1><p class="muted" style="font-size:14px">บอกว่าขายอะไรอยู่ ริชช่วยคิดภาพ คลิป และแคปชั่นให้</p>
        <div class="sugg">${CHAT_SUGG.map(([t, d]) => `<button type="button" data-chip="${esc(t)}"><b>${esc(t)}</b><small>${esc(d)}</small></button>`).join('')}</div>
        ${CHAT.oa ? `<a class="promo" href="${esc(CHAT.oa.url)}" target="_blank" rel="noopener" style="width:100%;margin-top:6px"><span class="qi" style="width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:#06C755;color:#fff">${ICON.line}</span><span style="text-align:left"><b>คุยกับริชใน LINE ก็ได้</b><small class="muted">เพิ่มเพื่อน ${esc(CHAT.oa.id)} รับแจ้งเตือนผลงานเสร็จ</small></span>${ICON.chev}</a>` : ''}</div>`;
    const last = items[items.length - 1];
    const cs = chips || (last?.role === 'model' ? last.chips || [] : []);
    $('#chips').innerHTML = items.length && !busy ? cs.map((c) => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('') : '';
    $('#cq').textContent = !CHAT.ready ? 'ผู้ช่วย AI กำลังตั้งค่า' : CHAT.quota?.unlimited ? 'คุยกับริชได้ไม่จำกัด' : `วันนี้คุยได้อีก ${CHAT.quota.left}/${CHAT.quota.max} ข้อความ`;
    $('#cnote').textContent = matchMedia('(pointer:fine)').matches ? 'Shift+Enter ขึ้นบรรทัดใหม่' : '';
    app.querySelectorAll('[data-chip]').forEach((b) => b.onclick = () => send(b.dataset.chip));
    app.querySelectorAll('[data-draft]').forEach((b) => b.onclick = async () => {
      const m = CHAT.items.find((x) => String(x.id ?? '') === b.dataset.draft && x.draft) || [...CHAT.items].reverse().find((x) => x.draft);
      if (!CAT) CAT = await api('api/create/catalog').catch(() => null);
      openDraft(m.draft);
    });
    setH(); grow(); if (items.length) scrollEnd();
  };
  const send = async (text) => {
    text = String(text || '').trim(); if (!text || busy) return;
    ta.value = ''; grow();
    CHAT.items.push({ role: 'user', content: text });
    busy = true; draw([]);
    try {
      const r = await api('api/chat', { method: 'POST', body: { text } });
      CHAT.items.push({ id: r.id ?? `n${Date.now()}`, role: 'model', content: r.reply, draft: r.draft, chips: r.chips || [], links: r.links }); CHAT.quota = r.quota;
      busy = false; draw(r.chips);
    } catch (e) { busy = false; CHAT.items.push({ role: 'model', content: e.message }); draw([]); }
  };
  form.onsubmit = (e) => { e.preventDefault(); send(ta.value); };
  draw();
}

// ---------- ลิงก์สั้น + สถิติคลิก ----------
const bars = (days) => {
  const max = Math.max(1, ...days.map((d) => d.n));
  return `<div class="bars" role="img" aria-label="คลิกรายวัน 14 วัน">${days.map((d) => `<span title="${d.day}: ${d.n}"><i style="height:${Math.max(2, Math.round(d.n / max * 100))}%"></i></span>`).join('')}</div>
    <div class="row between muted" style="font-size:11px"><span>${new Date(days[0].day).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span><span>วันนี้</span></div>`;
};
const PLATS = [['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['shopee', 'Shopee'], ['lazada', 'Lazada'], ['line', 'LINE'], ['youtube', 'YouTube'], ['other', 'อื่นๆ']];
async function linksView() {
  app.innerHTML = `${topbar('ลิงก์ของฉัน', 'profile')}<main>${LOAD()}</main>${nav('profile')}`;
  const [d, st] = await Promise.all([api('api/links'), api('api/stats/clicks')]);
  let plat = 'tiktok';
  $('main').innerHTML = `
    <section class="hero"><div class="grid3">
      <div><span class="muted">คลิกทั้งหมด</span><br><b class="num" style="font-size:24px">${num(d.total.clicks)}</b></div>
      <div><span class="muted">คนไม่ซ้ำ</span><br><b class="num" style="font-size:24px">${num(d.total.uniques)}</b></div>
      <div><span class="muted">7 วันล่าสุด</span><br><b class="num" style="font-size:24px;color:var(--lime-text)">${num(d.total.week)}</b></div></div>
      ${bars(st.days)}
      ${st.byPlatform.length ? `<div class="chips">${st.byPlatform.map((p) => `<span class="chip" style="cursor:default">${esc(p.label)} ${num(p.clicks)}</span>`).join('')}</div>` : ''}</section>
    <section class="card"><b>ย่อลิงก์ใหม่</b><span class="muted">วางลิงก์ Affiliate หรือลิงก์ร้าน ได้ลิงก์สั้นที่นับคลิกได้ ทำแยกต่อแพลตฟอร์มจะรู้ว่าที่ไหนคนกดเยอะ</span>
      <input id="lurl" type="url" inputmode="url" placeholder="https://s.shopee.co.th/..." aria-label="ลิงก์ปลายทาง">
      <input id="llabel" type="text" maxlength="80" placeholder="ชื่อเรียก เช่น เต้าหู้ไข่ แพ็ก 10" aria-label="ชื่อเรียก">
      <div class="chips">${PLATS.map(([k, l]) => `<button type="button" class="chip" data-pl="${k}" aria-pressed="${k === plat}">${l}</button>`).join('')}</div>
      <button type="button" class="btn" id="mk">สร้างลิงก์สั้น</button></section>
    <h2>ลิงก์ทั้งหมด</h2>
    <div class="list">${d.items.map((l) => `<div><span style="min-width:0"><b style="overflow-wrap:anywhere">${esc(l.label || l.url)}</b><br>
      <span class="muted">${esc(l.platformLabel)}${l.workId ? ` · <a href="#work?id=${l.workId}">ผลงาน</a>` : ''} · ${esc(l.short.replace(/^https?:\/\//, ''))}</span></span>
      <span style="text-align:right;flex:none"><b class="num">${num(l.clicks)}</b><br><button type="button" class="chip" data-cp="${esc(l.short)}" style="min-height:32px;padding:2px 10px;font-size:12px">คัดลอก</button></span></div>`).join('') || '<div class="muted">ยังไม่มีลิงก์ · ลิงก์ในแคปชั่นผลงานจะถูกย่อให้อัตโนมัติ</div>'}</div>`;
  app.querySelectorAll('[data-pl]').forEach((b) => b.onclick = () => { plat = b.dataset.pl; app.querySelectorAll('[data-pl]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('คัดลอกลิงก์แล้ว'); } catch { prompt('คัดลอกลิงก์', t); } };
  app.querySelectorAll('[data-cp]').forEach((b) => b.onclick = () => copy(b.dataset.cp));
  $('#mk').onclick = async () => {
    try { const l = await api('api/links', { method: 'POST', body: { url: $('#lurl').value.trim(), label: $('#llabel').value, platform: plat } }); await copy(l.short); linksView(); }
    catch (e) { toast(e.message); }
  };
}

// ---------- เงื่อนไข / ข้อมูลของฉัน (PDPA) ----------
function termsView(again) {
  app.innerHTML = `<div class="login" style="gap:16px">
    <div class="brand" style="font-size:22px">${RICH('head', 40)}<span>Mc <em>Rich</em></span></div>
    <h1 style="font-size:26px;margin-top:12px">${again ? 'เราปรับปรุงเงื่อนไขการใช้งาน' : 'ก่อนเริ่มใช้งาน'}</h1>
    <p style="color:var(--muted2)">${again ? 'อ่านและกดยอมรับฉบับใหม่ก่อนใช้งานต่อนะ' : 'อ่านสรุปสั้นๆ แล้วกดยอมรับเพื่อเริ่มใช้ Mc Rich'}</p>
    <section class="card" style="gap:8px"><b>สรุปสำคัญ</b>
      <span class="muted">⭐ ดาว 1 ดาว = 1 บาท ใช้ในแอปเท่านั้น งานล้มเหลวคืนดาวอัตโนมัติ</span>
      <span class="muted">🗂️ ไฟล์ผลงานเก็บ 7 วัน ควรดาวน์โหลดหรือส่งเข้า Drive</span>
      <span class="muted">✅ ตรวจผลงาน AI ก่อนโพสต์ทุกครั้ง ห้ามโฆษณาเกินจริงหรือละเมิดผู้อื่น</span>
      <span class="muted">🔒 ข้อมูลของคุณใช้เพื่อให้บริการเท่านั้น ดาวน์โหลดหรือลบได้เองในแอป</span></section>
    <div class="list"><a href="terms" target="_blank" rel="noopener"><span><b>เงื่อนไขการใช้บริการ</b></span><span aria-hidden="true">↗</span></a>
      <a href="privacy" target="_blank" rel="noopener"><span><b>นโยบายความเป็นส่วนตัว</b></span><span aria-hidden="true">↗</span></a>
      <a href="refund" target="_blank" rel="noopener"><span><b>นโยบายการคืนเงิน</b></span><span aria-hidden="true">↗</span></a></div>
    <label class="row" for="tok" style="gap:10px;align-items:flex-start"><input id="tok" type="checkbox" class="sw-in"><span>ฉันอ่านและยอมรับเงื่อนไขการใช้บริการ นโยบายความเป็นส่วนตัว และนโยบายการคืนเงิน</span></label>
    <button type="button" class="btn" id="tgo" disabled>ยอมรับและเริ่มใช้งาน</button>
    <button type="button" class="btn ghost" id="tout">ไม่ยอมรับ · ออกจากระบบ</button></div>`;
  $('#tok').onchange = (e) => { $('#tgo').disabled = !e.target.checked; };
  $('#tgo').onclick = async () => {
    try { const r = await api('api/me/terms', { method: 'PUT', body: { version: CFG.termsVersion } }); ME.termsVersion = r.termsVersion; route(); }
    catch (e) { toast(e.message); fetch('api/config').then((x) => x.json()).then((c) => { CFG = c; }).catch(() => {}); }
  };
  $('#tout').onclick = async () => { await api('api/logout', { method: 'POST' }).catch(() => {}); ME = null; go('login'); };
}
function myDataView() {
  app.innerHTML = `${topbar('ข้อมูลและความเป็นส่วนตัว', 'profile')}<main>
    <section class="card"><b>ดาวน์โหลดข้อมูลของฉัน</b>
      <span class="muted">ไฟล์ JSON รวมข้อมูลบัญชี โปรไฟล์ ประวัติดาว การเติมดาว รายการผลงาน ตารางโพสต์ แชท และแผนอัตโนมัติ (ไฟล์ภาพ/คลิปดาวน์โหลดได้จากหน้าผลงาน)</span>
      <a class="btn dark" href="api/me/export" download>ดาวน์โหลดข้อมูล</a></section>
    <section class="card"><b>แก้ไขข้อมูล</b><span class="muted">ชื่อและรูปมาจาก LINE หรือ Google · แก้ชุดแบรนด์ แฮชแท็ก และความสนใจได้ในหน้าโปรไฟล์</span>
      <div class="grid2"><a class="btn dark sm" href="#brand">ชุดแบรนด์</a><a class="btn dark sm" href="#interests">ความสนใจ</a></div></section>
    <section class="card"><b>ล้างประวัติแชท</b><span class="muted">ลบข้อความที่คุยกับน้องริชทั้งหมด</span><button type="button" class="btn dark sm" id="cclr">ล้างแชท</button></section>
    <section class="card" style="border-color:var(--bad)"><b style="color:var(--bad)">ปิดบัญชี</b>
      <span class="muted">ลบโปรไฟล์ ผลงานและไฟล์ทั้งหมด แชท แผนอัตโนมัติ ตารางโพสต์ และการเชื่อมต่อ Drive / LINE ทันที <b>ดาวคงเหลือ ${num(ME.stars)} ดาวจะหายไป</b> และสมัครใหม่จะไม่ได้โบนัสต้อนรับ ข้อมูลการเงินเก็บต่อตามกฎหมาย 5 ปี</span>
      ${ME.stars > 0 ? '<span class="muted">มีดาวที่ซื้อเหลืออยู่? อ่าน <a href="refund" target="_blank" rel="noopener">นโยบายการคืนเงิน</a> ก่อนปิดบัญชี</span>' : ''}
      <label class="f" for="dconf">พิมพ์ <b>ลบบัญชี</b> เพื่อยืนยัน<input id="dconf" type="text" autocomplete="off"></label>
      <button type="button" class="btn ghost" id="dgo" disabled style="color:var(--bad);border-color:var(--bad)">ปิดบัญชีถาวร</button></section>
    <div class="row" style="justify-content:center;gap:16px;flex-wrap:wrap"><a href="terms" class="muted">เงื่อนไขการใช้</a><a href="privacy" class="muted">ความเป็นส่วนตัว</a><a href="refund" class="muted">การคืนเงิน</a></div>
  </main>${nav('profile')}`;
  $('#dconf').oninput = (e) => { $('#dgo').disabled = e.target.value.trim() !== 'ลบบัญชี'; };
  $('#cclr').onclick = async () => { if (!confirm('ล้างประวัติแชททั้งหมด?')) return; try { await api('api/chat', { method: 'DELETE' }); toast('ล้างแชทแล้ว'); } catch (e) { toast(e.message); } };
  $('#dgo').onclick = async (e) => {
    if (!confirm('ปิดบัญชีถาวร? ย้อนกลับไม่ได้')) return;
    e.target.disabled = true;
    try { await api('api/me', { method: 'DELETE', body: { confirm: $('#dconf').value.trim() } }); ME = null; alert('ปิดบัญชีเรียบร้อย ขอบคุณที่ใช้ Mc Rich'); go('login'); }
    catch (x) { toast(x.message); e.target.disabled = false; }
  };
}
async function adminViral() {
  const d = await api('api/admin/viral');
  const SRC = { curated: '⭐ คลิปที่คัดเอง', tiktok: '🎵 TikTok', instagram: '📸 Instagram Reels', youtube: '▶ YouTube Shorts', facebook: '📘 Facebook', gtrends: '🔥 Google Trends', ytpopular: '▶ YouTube มาแรง' };
  const groups = Object.keys(SRC).map((k) => [k, d.items.filter((x) => x.source === k).slice(0, 30)]);
  const cnt = Object.fromEntries((d.counts || []).map((c) => [c.source, c]));
  const mk = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  $('main').innerHTML = `<section class="card"><b>แนบคลิปไวรัลหน้าแรก</b><span class="muted">วางลิงก์ได้หลายลิงก์ (บรรทัดละ 1) · รับเฉพาะ <b>TikTok · YouTube Shorts · Reels (Instagram/Facebook)</b> · ระบบดึงชื่อ/ภาพปก และให้ AI คิดไอเดียต่อยอดให้</span>
      <textarea id="vu" rows="4" placeholder="https://www.tiktok.com/@.../video/...&#10;https://youtube.com/shorts/...&#10;https://www.instagram.com/reel/..." aria-label="ลิงก์คลิป"></textarea>
      <input type="text" id="vt" maxlength="200" placeholder="ชื่อ/คำอธิบาย (ไม่บังคับ · ใช้เมื่อวาง 1 ลิงก์)" aria-label="ชื่อคลิป">
      <label class="f" for="vg">แสดงให้ลูกค้าสไตล์ (ไม่บังคับ)<select id="vg"><option value="">ทุกคน</option>${d.groups.map((g) => `<option value="${g.key}">${g.emoji} ${esc(g.label)}</option>`).join('')}</select></label>
      <button type="button" class="btn" id="vadd">เพิ่มคลิป</button></section>
    <details class="card"><summary><b>ดึงคลิปอัตโนมัติ (เสียงบ)</b> · ตอนนี้ ${d.cfg.auto ? '<b style="color:var(--warn)">เปิด</b>' : 'ปิด'}</summary>
      <label class="row" for="vauto" style="gap:10px;margin-top:8px"><input id="vauto" type="checkbox" class="sw-in" ${d.cfg.auto ? 'checked' : ''}><span>เปิดดึงอัตโนมัติ (Google Trends / YouTube / ScrapeCreators) · ปิดไว้ = หน้าแรกแสดงเฉพาะคลิปที่แนบเอง</span></label>
    <section class="card"><div class="row between"><b>สถานะการดึงข้อมูล</b><button type="button" class="btn dark sm" id="vref">ดึงใหม่ตอนนี้</button></div>
      <span class="muted">คลิปไวรัล TikTok/IG/YouTube Shorts/FB (ScrapeCreators) ${d.sc ? '✓' : '✗ ยังไม่ใส่ SCRAPECREATORS_API_KEY'} · Google Trends ✓ · YouTube มาแรง ${d.youtube ? '✓' : '✗'} · AI คัดกรอง+ไอเดีย ${d.ai ? '✓' : '✗'}</span>
      <span class="muted">ล่าสุด ${d.lastRun ? new Date(d.lastRun).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : '-'}${d.cfg.auto ? ' · ดึงอัตโนมัติทุก 6 ชม.' : ''}${d.lastErr ? ` · ⚠️ ${esc(d.lastErr)}` : ''}</span>
      <div class="grid2">${kpi('เครดิตใช้วันนี้', `${num(d.usage.used)} / ${num(d.cfg.daily)}`)}${kpi('เครดิตใช้เดือนนี้', num(d.usage.month?.[mk] || 0), d.usage.remaining != null ? `เหลือในบัญชี ${num(d.usage.remaining)}` : '')}</div>
      <span class="muted" style="font-size:13px">7 วันล่าสุด: ${Object.entries(cnt).map(([k, c]) => `${SRC[k] || k} ${num(c.n)} (AI ซ่อน ${num(c.hidden)})`).join(' · ') || '-'}</span></section>
    <section class="card"><b>ตั้งค่าการดึงคลิปไวรัล</b>
      <div class="grid2"><label class="f" for="vday">งบเครดิตต่อวัน<input id="vday" type="number" min="0" max="5000" value="${d.cfg.daily}"><span class="muted" style="font-size:12px">≈ ${num(d.cfg.daily * 30)} เครดิต/เดือน</span></label>
      <label class="f" for="vpq">เก็บคลิปต่อคำค้น<input id="vpq" type="number" min="1" max="20" value="${d.cfg.perQuery}"></label></div>
      <span class="muted" style="font-size:13px">ดึงผ่าน ScrapeCreators (เสียเครดิต):</span>
      <div class="chips">${['tiktok', 'instagram', 'youtube', 'facebook'].map((p) => `<button type="button" class="chip" data-vpl="${p}" aria-pressed="${!!d.cfg.platforms[p]}">${SRC[p]}</button>`).join('')}</div>
      <label class="row" for="vyt" style="gap:10px"><input id="vyt" type="checkbox" class="sw-in" ${d.cfg.ytShorts ? 'checked' : ''}><span>YouTube Shorts ผ่าน YouTube API (ฟรี)${d.youtube ? '' : ' · ต้องใส่ YOUTUBE_API_KEY'}</span></label>
      <label class="f" for="vytd">ค้น YouTube ต่อวัน (สูงสุด 95)<input id="vytd" type="number" min="0" max="95" value="${d.cfg.ytDaily}"><span class="muted" style="font-size:12px">วันนี้ค้นไปแล้ว ${num(d.ytUsage?.day === new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) ? d.ytUsage.used : 0)} ครั้ง</span></label>
      <details><summary class="muted">คำค้นของแต่ละสไตล์ (${d.groups.length} กลุ่ม)</summary><span class="muted" style="font-size:13px">${d.groups.map((g) => `${g.emoji} ${esc(g.label)}: ${g.q.map(esc).join(', ')}`).join('<br>')}</span></details>
      <button type="button" class="btn sm" id="vcfg">บันทึกการตั้งค่า</button>
      ${Object.keys(d.samples || {}).length ? `<details><summary class="muted">ตัวอย่างข้อมูลดิบล่าสุด (สำหรับตรวจระบบ)</summary>${Object.entries(d.samples).map(([k, v]) => `<p class="muted" style="font-size:12px;overflow-wrap:anywhere"><b>${k}</b> "${esc(v.kw)}" · ${v.count} รายการ · keys: ${esc(v.keys.join(', '))}<br>${esc(v.first)}</p>`).join('')}</details>` : ''}</section></details>
    ${groups.map(([k, xs]) => xs.length ? `<h2>${SRC[k]} (${xs.length})</h2><div class="list">${xs.map((x) => `<div style="display:flex;gap:10px;align-items:flex-start">
      ${x.thumb ? `<img src="${x.thumb}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px">` : ''}
      <span style="flex:1;min-width:0"><b style="font-size:14px">${esc(x.title)}</b>${!x.safe ? ' <span class="badge b-warn">AI ซ่อน: ไม่เหมาะ</span>' : ''}${!x.active ? ' <span class="badge b-warn">ปิดแล้ว</span>' : ''}<br>
        <span class="muted" style="font-size:12px">${x.idea ? `${esc(x.idea.emoji)} ${esc(x.idea.hook)} · ${esc(x.idea.label)}` : 'รอ AI คิดไอเดีย'}${x.tags?.length ? ` · ${x.tags.map(esc).join(', ')}` : ''}</span>
        <span class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">
          <button type="button" class="btn dark sm" data-vp='${JSON.stringify({ id: x.id, active: !x.active })}'>${x.active ? 'ซ่อน' : 'แสดง'}</button>
          ${!x.safe ? `<button type="button" class="btn dark sm" data-vp='${JSON.stringify({ id: x.id, safe: true })}'>อนุญาตให้แสดง</button>` : ''}
          <button type="button" class="btn dark sm" data-vp='${JSON.stringify({ id: x.id, pinned: !x.pinned })}'>${x.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}</button>
          <button type="button" class="btn dark sm" data-vp='${JSON.stringify({ id: x.id, reidea: true })}'>คิดไอเดียใหม่</button>
          ${k === 'curated' ? `<button type="button" class="btn ghost sm" data-vd="${x.id}">ลบ</button>` : ''}</span></span></div>`).join('')}</div>` : '').join('') || '<p class="muted">ยังไม่มีข้อมูล กด "ดึงใหม่ตอนนี้"</p>'}`;
  $('#vadd').onclick = async (e) => {
    e.target.disabled = true;
    try { const r = await api('api/admin/viral', { method: 'POST', body: { urls: $('#vu').value, title: $('#vt').value.trim(), group: $('#vg').value } }); const bad = (r.results || []).filter((x) => x.error); toast(`เพิ่มแล้ว ${r.added} คลิป${bad.length ? ` · ข้าม ${bad.length} ลิงก์ (ไม่ใช่ Reels/Shorts/TikTok)` : ''}`); adminViral(); }
    catch (x) { toast(x.message); e.target.disabled = false; }
  };
  app.querySelectorAll('[data-vpl]').forEach((b) => b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')));
  $('#vcfg').onclick = async () => {
    const platforms = Object.fromEntries([...app.querySelectorAll('[data-vpl]')].map((b) => [b.dataset.vpl, b.getAttribute('aria-pressed') === 'true']));
    try { await api('api/admin/viral/cfg', { method: 'PUT', body: { auto: $('#vauto').checked, daily: Number($('#vday').value), perQuery: Number($('#vpq').value), platforms, ytShorts: $('#vyt').checked, ytDaily: Number($('#vytd').value) } }); toast('บันทึกแล้ว'); } catch (x) { toast(x.message); }
  };
  $('#vref').onclick = async (e) => { e.target.disabled = true; e.target.textContent = 'กำลังดึง…'; try { await api('api/admin/viral/refresh', { method: 'POST', body: {} }); toast('ดึงข้อมูลแล้ว'); } catch (x) { toast(x.message); } adminViral(); };
  app.querySelectorAll('[data-vp]').forEach((b) => b.onclick = async () => { const o = JSON.parse(b.dataset.vp); await api(`api/admin/viral/${o.id}`, { method: 'PATCH', body: o }).catch((x) => toast(x.message)); adminViral(); });
  app.querySelectorAll('[data-vd]').forEach((b) => b.onclick = async () => { if (!confirm('ลบคลิปนี้?')) return; await api(`api/admin/viral/${b.dataset.vd}`, { method: 'DELETE' }); adminViral(); });
}

async function adminLegal() {
  const d = await api('api/admin/legal');
  $('main').innerHTML = `<section class="card"><b>ข้อมูลผู้ให้บริการ</b><span class="muted">แสดงในหน้าเงื่อนไข ความเป็นส่วนตัว และการคืนเงิน</span>
      <label class="f" for="lo">ชื่อผู้ประกอบการ / บริษัท<input id="lo" type="text" maxlength="120" value="${esc(d.operator)}"></label>
      <label class="f" for="la">ที่อยู่ติดต่อ<textarea id="la" rows="2" maxlength="300">${esc(d.address)}</textarea></label>
      <div class="grid2"><label class="f" for="le">อีเมลติดต่อ<input id="le" type="text" inputmode="email" maxlength="120" value="${esc(d.email)}"></label>
      <label class="f" for="lp">โทร (ไม่บังคับ)<input id="lp" type="tel" maxlength="20" value="${esc(d.phone)}"></label></div>
      <span class="muted">LINE OA ใส่ให้อัตโนมัติจากการตั้งค่าระบบ</span>
      <label class="row" for="lr" style="gap:10px"><input id="lr" type="checkbox" class="sw-in" ${d.reviewed ? 'checked' : ''}><span>ตรวจทานข้อกฎหมายแล้ว (ซ่อนป้าย "ฉบับร่าง")</span></label>
      <button type="button" class="btn" id="lsave">บันทึก</button></section>
    <section class="card"><b>เวอร์ชันเงื่อนไข ${esc(d.termsVersion)}</b><span class="muted">ยอมรับแล้ว ${num(d.accepted.ok)} / ${num(d.accepted.total)} คน · ผู้ใช้ที่ยังไม่ยอมรับจะเห็นหน้ายอมรับก่อนใช้งาน</span>
      <div class="grid3"><a class="btn dark sm" href="terms" target="_blank" rel="noopener">เงื่อนไข</a><a class="btn dark sm" href="privacy" target="_blank" rel="noopener">ส่วนตัว</a><a class="btn dark sm" href="refund" target="_blank" rel="noopener">คืนเงิน</a></div></section>`;
  $('#lsave').onclick = async () => {
    try { const r = await api('api/admin/legal', { method: 'PUT', body: { operator: $('#lo').value, address: $('#la').value, email: $('#le').value, phone: $('#lp').value, reviewed: $('#lr').checked } });
      toast(r.email || !$('#le').value.trim() ? 'บันทึกแล้ว' : 'บันทึกแล้ว (อีเมลไม่ถูกต้อง ไม่ได้บันทึกอีเมล)'); adminLegal(); } catch (e) { toast(e.message); }
  };
}

// ---------- เส้นทาง ----------
async function route() {
  const [name, qs] = location.hash.replace(/^#/, '').split('?');
  const r = name || 'home';
  if (!ME && r !== 'login') {
    try { ME = await api('api/me'); } catch { return; }
  }
  if (r === 'login') return ME ? go('home') : loginView(new URLSearchParams(qs || '').get('err'));
  if (CFG.termsVersion && ME.termsVersion !== CFG.termsVersion) return termsView(!!ME.termsVersion);
  if (!ME.onboarded && r !== 'onboard') return go('onboard');
  window.scrollTo(0, 0);
  switch (r) {
    case 'onboard': return interestsView('onboard');
    case 'interests': return interestsView('edit');
    case 'profile': return profileView(qs);
    case 'mydata': return myDataView();
    case 'viral': return viralView(qs).catch((e) => toast(e.message));
    case 'links': return linksView().catch((e) => toast(e.message));
    case 'plan': return planView(qs).catch((e) => toast(e.message));
    case 'auto': return autoView(qs).catch((e) => toast(e.message));
    case 'brand': return brandView();
    case 'avatars': return avatarsView(qs).catch((e) => toast(e.message));
    case 'studio': return studioView(qs).catch((e) => toast(e.message));
    case 'prompts': if (!qs && ME?.admin) return go('studio'); return promptsView(qs || '__home');
    case 'social': return socialView(qs).catch((e) => toast(e.message));
    case 'film': return filmView(qs).catch((e) => toast(e.message));
    case 'tags': return tagsView();
    case 'stars': return starsView().catch((e) => toast(e.message));
    case 'topup': return topupView().catch((e) => toast(e.message));
    case 'admin': return ME.admin ? adminView(qs).catch((e) => toast(e.message)) : go('home');
    case 'create': return createView(qs).catch((e) => toast(e.message));
    case 'works': return worksView().catch((e) => toast(e.message));
    case 'work': return workView(qs).catch((e) => toast(e.message));
    case 'chat': return chatView(qs).catch((e) => toast(e.message));
    default: return homeView();
  }
}
window.addEventListener('hashchange', route);
// ลิงก์ที่ชี้ไปหน้าเดิม (เช่น ลูกศรย้อนกลับจากหน้า QR ซึ่งยังอยู่ใต้ #topup) → hash ไม่เปลี่ยน จึงต้องสั่งวาดหน้าใหม่เอง
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const a = e.target.closest?.('a[href^="#"]');
  if (!a || a.target) return;
  if (a.getAttribute('href') === location.hash || (a.getAttribute('href') === '#home' && !location.hash)) { e.preventDefault(); route(); }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
fetch('api/config').then((r) => r.json()).then((c) => { CFG = c; }).catch(() => {}).finally(route);

// ---------- ไอคอนกำลังโหลดบนปุ่ม (ใช้ทุกปุ่มอัตโนมัติ) ----------
// ปุ่มที่ถูกปิดชั่วคราวและข้อความบอกว่า "กำลัง…" / "…" → ใส่หุ่นริชเต้นนำหน้า · กลับมาใช้ได้ → เอาออก
(() => {
  const BUSY = /กำลัง|…|\.\.\.|รอสักครู่|อัปโหลด/;
  const mark = (b) => {
    const has = b.querySelector(':scope > .busy-ico');
    const want = b.disabled && BUSY.test(b.textContent || '');
    if (want && !has) { const s = document.createElement('span'); s.className = 'busy-ico'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = RICH('head', 22); b.prepend(s); b.setAttribute('aria-busy', 'true'); }
    else if (!want && has) { has.remove(); b.removeAttribute('aria-busy'); }
  };
  let raf = 0;
  const scan = () => { raf = 0; document.querySelectorAll('button').forEach(mark); };
  new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(scan); })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled'] });
})();

// ---------- เมนูล่าง: เลื่อนลง = ซ่อน · เลื่อนขึ้น = โผล่ ----------
(() => {
  let lastY = window.scrollY, ticking = false;
  const run = () => {
    ticking = false;
    const y = window.scrollY, nav = document.querySelector('nav.tab');
    if (!nav) { lastY = y; return; }
    const dy = y - lastY;
    if (y < 60 || dy < -6) nav.classList.remove('hide');           // ใกล้บนสุด หรือเลื่อนขึ้น
    else if (dy > 8 && !document.activeElement?.matches('input,textarea,select')) nav.classList.add('hide'); // เลื่อนลง (ไม่ซ่อนตอนกำลังพิมพ์)
    if (Math.abs(dy) > 6) lastY = y;
    document.body.classList.toggle('nav-off', nav.classList.contains('hide')); // แถบปุ่มล่าง (บันทึก/ถัดไป) เลื่อนลงชิดขอบจอตามเมนู
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
  window.addEventListener('hashchange', () => { document.querySelector('nav.tab')?.classList.remove('hide'); document.body.classList.remove('nav-off'); });
})();

// ================= 🆕 Studio ใหม่ (มือถือเป็นหลัก · ธีมแดง · จัดตาม "งาน") 2 ม.ค. =================
// ใช้ข้อมูลเดิมทั้งหมด (เรื่องในคลัง + คิว pod) · ไม่ย้าย/ไม่ลบอะไร · หน้าเดิมเข้าได้จากปุ่ม "หน้าเดิม"
const STU = { pod: null, podAt: 0, items: [], jobs: [], tab: 'all', bud: 100, busy: {}, t: null };
const STU_CSS = `<style id="stu-css">
.stu{--r:#D7263D;--rd:#A3142A;--rs:#FBD5DA;--ink:#1F2A44;--mu:#5B6478;--ln:#E1E4EA;--bg:#FAF6F5;background:var(--bg);color:var(--ink);min-height:100vh;padding-bottom:110px;font-family:inherit}
.stu *{box-sizing:border-box}.stu a{color:var(--ink);text-decoration:none}
.stu .in{max-width:560px;margin:0 auto;padding:0 16px}
.stu .hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 0 6px}
.stu h1{margin:0;font-size:24px;font-weight:700;line-height:1.25}.stu h2{margin:0;font-size:18px}
.stu .sub{font-size:13px;color:var(--mu)}
.stu .chip{display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--ln);border-radius:999px;padding:8px 14px;min-height:44px;font-size:14px;font-weight:600;color:var(--ink);cursor:pointer}
.stu .dot{width:10px;height:10px;border-radius:50%;flex:none}
.stu .seg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:8px 0 12px}
.stu .seg button,.stu .pills button{min-height:40px;border-radius:999px;border:1px solid var(--ln);background:#fff;color:var(--ink);font:inherit;font-size:13px;font-weight:600;white-space:nowrap;padding:0 6px;cursor:pointer}
.stu .seg button[aria-pressed=true],.stu .pills button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}
.stu .nav3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0 4px}
.stu .nav3 a{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;border-radius:14px;background:#fff;border:1px solid var(--ln);font-size:14px;font-weight:600}
.stu .nav3 a[aria-current=page]{background:var(--ink);color:#fff;border-color:var(--ink)}
.stu .nav3 a.new{background:var(--r);color:#fff;border-color:var(--r)}
.stu .card{display:flex;flex-direction:column;gap:10px;background:#fff;border-radius:18px;padding:16px;border:1px solid var(--ln);margin-bottom:12px}
.stu .card.hot{border:2px solid var(--r)}
.stu .row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.stu .tag{font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;white-space:nowrap}
.stu .steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
.stu .steps div{display:flex;flex-direction:column;gap:4px;font-size:11px;text-align:center;color:var(--mu)}
.stu .steps i{display:block;height:6px;border-radius:3px;background:var(--ln)}
.stu .steps .d i{background:var(--rd)}.stu .steps .d,.stu .steps .c{color:var(--ink)}.stu .steps .c i{background:#F4A7B0}
.stu .btn1{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;border:0;background:var(--r);color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer;white-space:nowrap}
.stu .btn2{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--ln);background:#fff;color:var(--ink);font:inherit;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap}
.stu .btn1[disabled],.stu .btn2[disabled]{opacity:.55;cursor:default}
.stu .big{width:100%;min-height:54px;font-size:17px;border-radius:16px}
.stu .list a,.stu .list button{display:flex;gap:14px;align-items:center;width:100%;text-align:left;padding:14px 16px;border-radius:18px;border:1px solid var(--ln);background:#fff;margin-bottom:10px;min-height:76px;font:inherit;color:var(--ink);cursor:pointer}
.stu .ic{width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;flex:none;background:var(--rs)}
.stu .srow{display:flex;align-items:center;gap:12px;min-height:46px;border-bottom:1px solid #EEF0F4;font-size:15px}.stu .srow:last-child{border-bottom:0}
.stu .sdot{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex:none;background:#EEF0F4;color:var(--ink)}
.stu .sdot.d{background:var(--rd);color:#fff}.stu .sdot.c{background:#F4A7B0}
.stu video{width:100%;max-height:62vh;border-radius:14px;background:#000}
.stu details summary{cursor:pointer;font-size:14px;color:var(--mu);min-height:40px;display:flex;align-items:center}
.stu .old{font-size:13px;color:var(--mu);text-decoration:underline}
.stu .grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
</style>`;
const stuStyle = () => { if (!document.getElementById('stu-css')) document.head.insertAdjacentHTML('beforeend', STU_CSS); };
async function stuPodGet(force) { if (!force && STU.pod && Date.now() - STU.podAt < 20000) return STU.pod; try { STU.pod = await api('api/comfy/pod'); STU.podAt = Date.now(); } catch { STU.pod = STU.pod || null; } return STU.pod; }
function stuPodState(p) {
  if (!p) return { dot: '#8A93A6', label: 'ไม่ทราบสถานะ', sub: '' };
  const run = p.info?.status === 'RUNNING';
  if (p.ready) return { dot: '#2E9E4F', label: 'เครื่องพร้อม', sub: p.upMin ? `${p.upMin} นาที` : '', on: true };
  if (p.gate) return { dot: '#E6A700', label: 'กำลังเปิดเครื่อง', sub: `${Math.round((Date.now() - p.gate.at) / 60000)} นาที`, on: true, booting: true };
  if (p.pendingStart) return { dot: '#E6A700', label: 'กำลังหาเครื่อง', sub: '', on: true };
  if (run) return { dot: '#E6A700', label: 'เครื่องเปิดอยู่', sub: '', on: true };
  return { dot: '#8A93A6', label: 'เครื่องปิด', sub: p.waiting ? `รอ ${p.waiting}` : '' };
}
const stuChip = (p) => { const s = stuPodState(p); return `<a class="chip" href="#studio?v=pod" aria-label="สถานะเครื่อง: ${esc(s.label)}"><span class="dot" style="background:${s.dot}"></span>${esc(s.label)}${s.sub ? `<span class="sub">· ${esc(s.sub)}</span>` : ''}</a>`; };
const stuNav = (cur) => `<nav class="nav3" aria-label="เมนู Studio"><a href="#studio" ${cur === 'home' ? 'aria-current="page"' : ''}>งานของฉัน</a><a class="new" href="#studio?v=new">+ ทำคลิปใหม่</a><a href="#studio?v=lib" ${cur === 'lib' ? 'aria-current="page"' : ''}>คลัง</a></nav>`;
const stuShell = (body, cur, title = 'งานของฉัน', back = '') => `<div class="stu"><div class="in">
  <div class="hd">${back ? `<a href="${back}" aria-label="ย้อนกลับ" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;margin-left:-10px">${ICON.back}</a>` : ''}<div style="flex:1;min-width:0"><h1>${esc(title)}</h1></div>${stuChip(STU.pod)}</div>
  ${cur ? stuNav(cur) : ''}${body}
  <p style="text-align:center;margin:18px 0 0"><a class="old" href="#prompts?tab=board">ไปหน้าเดิม (เครื่องมือเต็ม)</a></p></div></div>${nav('profile')}`;
const STU_STEPS = ['บท', 'ภาพ', 'เสียง', 'คลิป', 'โพสต์'];
const stuPosted = (id) => { try { return localStorage.getItem(`stu_posted_${id}`) === '1'; } catch { return false; } };
// สถานะของเรื่อง 1 เรื่อง จากข้อมูล sclip เดิม
function stuStage(it, x) {
  const C = x?.clip; const J = x?.jobs || {}; const sh = C?.shots || []; const N = sh.length;
  const img = (s) => (s.tries || []).some((id) => J[id]?.status === 'done' && (J[id].outputs || []).some((o) => o.kind === 'image'));
  const wait = sh.filter((s) => (s.tries || []).some((id) => ['waiting', 'queued', 'running'].includes(J[id]?.status))).length;
  const nImg = sh.filter(img).length, nPick = sh.filter((s) => s.pick).length, needVoice = C && C.mode !== 'none';
  const nVoice = sh.filter((s) => s.vo && s.audio?.f && s.audio.text === s.vo).length, nVo = sh.filter((s) => s.vo).length;
  const out = C?.out?.f ? C.out : null; const posted = stuPosted(it.id);
  const done = [N > 0, N > 0 && nPick === N, !needVoice || nVoice >= nVo, !!out, posted];
  let cur = done.indexOf(false); if (cur < 0) cur = 5;
  let next, act = '', grp = 'doing', tag = ['ทำต่อได้', '#E3F4D8', '#2C5A14'];
  if (!N) next = 'ยังไม่มีช็อต · เปิดหน้าเดิมเพื่อแตกช็อต';
  else if (posted) { next = 'โพสต์แล้ว'; grp = 'done'; tag = ['โพสต์แล้ว', '#EEF0F4', '#5B6478']; act = 'open'; }
  else if (out && cur >= 4) { next = `คลิปเสร็จแล้ว ${Math.round(out.sec || 0)} วิ · ดูแล้วกดโพสต์`; grp = 'wait'; tag = ['รอพี่', '#FFF1C2', '#6B4E00']; act = 'open'; }
  else if (nImg + wait < N) { next = `ภาพ ${nImg}/${N} · ส่งทำภาพที่เหลือ`; act = 'shots'; }
  else if (wait) { next = `ภาพ ${wait} ช็อตรอเครื่อง`; tag = ['รอเครื่อง', '#E8ECF4', '#1F2A44']; act = 'pod'; }
  else if (nPick < N) { next = `ภาพครบแล้ว · เลือกภาพ ${nPick}/${N}`; act = 'pick'; }
  else if (needVoice && nVoice < nVo) { next = `เสียง ${nVoice}/${nVo} · ทำเสียงที่เหลือ`; act = 'voice'; }
  else { next = x?.render?.status === 'working' ? 'กำลังต่อคลิป…' : 'ภาพและเสียงพร้อม · ต่อคลิปได้เลย'; act = x?.render?.status === 'working' ? '' : 'render'; }
  return { N, nImg, nPick, nVoice, nVo, wait, out, posted, done, cur, next, act, grp, tag, needVoice };
}
const STU_ACT = { shots: 'ส่งทำภาพ', pod: 'เปิดเครื่อง', pick: 'ใช้ภาพล่าสุด', voice: 'ทำเสียง', render: 'ต่อคลิป', open: 'ดูคลิป' };
const stuStepsHtml = (st) => `<div class="steps">${STU_STEPS.map((l, i) => `<div class="${st.done[i] ? 'd' : i === st.cur ? 'c' : ''}"><i></i>${l}</div>`).join('')}</div>`;
async function studioView(qs) {
  stuStyle(); await scVoiceInit();
  if (!SCV?.admin) { app.innerHTML = `${topbar('Studio', 'home')}<main><section class="card"><b>เฉพาะแอดมิน</b></section></main>${nav('profile')}`; return; }
  const P = new URLSearchParams(qs || ''); const v = P.get('v') || '';
  clearTimeout(STU.t);
  if (v === 'job') return stuJob(Number(P.get('id')));
  if (v === 'pod') return stuPodView();
  if (v === 'new') return stuNew();
  if (v === 'lib') return stuLib(P.get('t') || '');
  if (v === 'prep') return stuPrep();
  return stuHome();
}
async function stuHome() {
  app.innerHTML = stuShell(`<div class="card"><span class="sub">กำลังรวมงาน…</span></div>`, 'home');
  const [p, l, j] = await Promise.all([stuPodGet(true), api('api/plib/items?kind=story').catch(() => ({ items: [] })), api('api/comfy/jobs').catch(() => ({ items: [] }))]);
  const items = (l.items || []).slice(0, 14);
  const xs = await Promise.all(items.map((it) => api(`api/sclip/${it.id}`).catch(() => null)));
  STU.items = items.map((it, i) => ({ it, x: xs[i], st: stuStage(it, xs[i]) })); STU.jobs = j.items || [];
  stuHomeDraw();
}
function stuHomeDraw() {
  if (!location.hash.startsWith('#studio') || /v=/.test(location.hash)) return;
  const best = {}; for (const r of STU.items) { const k = `${(r.it.title || '').trim()}|${r.st.N}`; const sc = (r) => r.st.cur * 100 + r.st.nImg; if (!best[k] || sc(r) > sc(best[k])) best[k] = r; } // เรื่องซ้ำ (ชื่อ+จำนวนช็อตเดียวกัน) โชว์แค่อันที่คืบหน้าสุด
  const all = STU.items.filter((r) => (r.st.N || r.x) && best[`${(r.it.title || '').trim()}|${r.st.N}`] === r); const T = [['all', 'ทั้งหมด'], ['wait', 'รอพี่'], ['doing', 'กำลังทำ'], ['done', 'เสร็จแล้ว']];
  const show = STU.tab === 'all' ? [...all].sort((a, b) => ({ wait: 0, doing: 1, done: 2 }[a.st.grp] - { wait: 0, doing: 1, done: 2 }[b.st.grp])) : all.filter((r) => r.st.grp === STU.tab);
  const jb = STU.jobs; const since = Date.now() - 3 * 864e5;
  const other = jb.filter((x) => x.ref?.hint !== 'sclip');
  const oDone = other.filter((x) => x.status === 'done' && (x.done || x.at) > since).length, oRun = other.filter((x) => ['waiting', 'queued', 'running'].includes(x.status)).length, oHeld = other.filter((x) => x.status === 'held').length, oErr = other.filter((x) => x.status === 'error' && (x.done || x.at) > since).length;
  app.innerHTML = stuShell(`
    <div class="seg" role="group" aria-label="กรองงาน">${T.map(([k, l]) => `<button type="button" data-stab="${k}" aria-pressed="${STU.tab === k}">${l} ${k === 'all' ? all.length : all.filter((r) => r.st.grp === k).length}</button>`).join('')}</div>
    ${show.length ? show.map((r) => `<a class="card${r.st.grp === 'wait' ? ' hot' : ''}" href="#studio?v=job&id=${r.it.id}">
      <div class="row" style="align-items:flex-start"><div style="min-width:0"><b style="font-size:17px;line-height:1.35">${esc(r.it.title || 'ไม่มีชื่อ')}</b><div class="sub">${esc(r.x?.clip?.fun ? 'เล่ากระแส + ขายของ' : 'เขียนเรื่อง')} · ${r.st.N} ช็อต · ${esc(r.it.folder || '')}</div></div>
        <span class="tag" style="background:${r.st.tag[1]};color:${r.st.tag[2]}">${r.st.tag[0]}</span></div>
      ${stuStepsHtml(r.st)}
      <div class="row"><span style="font-size:14px;line-height:1.4">${esc(r.st.next)}</span>${r.st.act ? `<span class="${r.st.act === 'open' || r.st.act === 'pod' ? 'btn2' : 'btn1'}" style="min-height:38px;font-size:14px">${STU_ACT[r.st.act]}</span>` : ''}</div></a>`).join('')
      : `<div class="card"><b>ยังไม่มีงานในกลุ่มนี้</b><span class="sub">กด "+ ทำคลิปใหม่" เพื่อเริ่ม</span></div>`}
    <a class="card" href="#prompts?tab=comfy"><div class="row"><b>งานอื่นบนเครื่อง</b><span class="sub">›</span></div>
      <span class="sub">เทรนด์ · ภาพ · HD · ละคร</span>
      <div class="grid3"><span><b style="font-size:18px">${oDone}</b><div class="sub">เสร็จ 3 วันนี้</div></span><span><b style="font-size:18px">${oRun}</b><div class="sub">กำลังทำ/รอ</div></span><span><b style="font-size:18px">${oHeld}</b><div class="sub">พักไว้</div></span></div>
      ${oErr ? `<span class="sub" style="color:#B3261E">ล้ม ${oErr} งาน · แตะเพื่อดู</span>` : ''}</a>`, 'home');
  app.querySelectorAll('[data-stab]').forEach((b) => b.onclick = () => { STU.tab = b.dataset.stab; stuHomeDraw(); });
  if (STU.items.some((r) => r.st.wait || r.x?.render?.status === 'working') || stuPodState(STU.pod).booting) STU.t = setTimeout(() => { if (location.hash === '#studio' || location.hash === '#studio?') stuHome(); }, 30000);
}
async function stuJob(id) {
  app.innerHTML = stuShell(`<div class="card"><span class="sub">กำลังโหลด…</span></div>`, '', 'งาน', '#studio');
  const [it, x] = await Promise.all([api(`api/plib/items/${id}`), api(`api/sclip/${id}`), stuPodGet()]).catch((e) => { toast(e.message); return []; });
  if (!it) return;
  let r = null; try { r = await api(`api/sclip/${id}/render`); } catch {}
  if (r) x.render = r.render; const st = stuStage(it, x); const T = it.data?.tstory || {}; const C = x.clip; const busy = STU.busy[id];
  const rows = [['บท', `${st.N} ช็อต`], ['ภาพ', `${st.nPick}/${st.N}${st.wait ? ` · รอเครื่อง ${st.wait}` : ''}`], ['เสียง', st.needVoice ? `${st.nVoice}/${st.nVo}` : 'ไม่มีเสียงพูด'], ['คลิป', st.out ? `${Math.round(st.out.sec || 0)} วิ` : x.render?.status === 'working' ? 'กำลังต่อ…' : 'ยังไม่ต่อ'], ['โพสต์', st.posted ? 'โพสต์แล้ว' : 'ยังไม่โพสต์']];
  const cap = T.caption ? `${T.caption}\n${(T.tags || []).join(' ')}` : '';
  const primary = busy ? `<button type="button" class="btn1 big" disabled>${esc(busy)}</button>`
    : st.act && st.act !== 'open' ? `<button type="button" class="btn1 big" id="stugo">${STU_ACT[st.act]}</button>`
    : st.out && !st.posted ? `<button type="button" class="btn1 big" id="stupost">✓ โพสต์แล้ว</button>` : '';
  app.innerHTML = stuShell(`
    <p class="sub" style="margin:-2px 0 10px">${esc(C?.fun ? 'เล่ากระแส + ขายของ' : 'เขียนเรื่อง')} · ${st.N} ช็อต${C?.voice ? ' · มีเสียงพากย์' : ''}</p>
    ${st.out ? `<div class="card" style="padding:10px"><video controls playsinline preload="metadata" src="api/sclip/${id}/file/${esc(st.out.f)}"></video>
      <div class="row"><a class="btn1" style="flex:1" href="api/sclip/${id}/file/${esc(st.out.f)}?dl=1">โหลดคลิป</a>${st.posted ? '<button type="button" class="btn2" id="stuunpost">ยังไม่โพสต์</button>' : ''}</div></div>` : ''}
    <div class="card"><b style="font-size:15px">ขั้นต่อไป</b><span style="font-size:15px;line-height:1.5">${esc(st.next)}</span>${primary}
      ${st.act === 'pod' ? '<span class="sub">เปิดเครื่องแล้วระบบทำภาพที่รอให้เอง · เสร็จแล้วกลับมากดขั้นต่อไป</span>' : ''}</div>
    ${cap ? `<div class="card"><div class="row"><b style="font-size:15px">แคปชั่นโพสต์</b><button type="button" class="btn2" id="stucap" style="min-height:36px">คัดลอก</button></div><span style="font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(cap)}</span></div>` : ''}
    <div class="card" style="gap:0;padding:6px 16px">${rows.map(([l, n], i) => `<div class="srow"><span class="sdot ${st.done[i] ? 'd' : i === st.cur ? 'c' : ''}">${st.done[i] ? '✓' : i + 1}</span><span style="flex:1">${l}</span><span class="sub">${esc(n)}</span></div>`).join('')}</div>
    <details class="card"><summary>ช็อตทั้งหมด ${st.N} ช็อต · แก้บท เปลี่ยนภาพ</summary>
      <div class="grid3" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:8px">${(C?.shots || []).map((s, i) => { const p = s.pick; return `<div style="aspect-ratio:9/16;border-radius:10px;background:#E6E9DF;overflow:hidden;position:relative">${p ? `<img src="api/comfy/out/${esc(p.job)}/${encodeURIComponent(p.f)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">` : ''}<span style="position:absolute;left:4px;bottom:4px;background:#fff;border-radius:6px;padding:0 5px;font-size:11px;font-weight:700">${i + 1}</span></div>`; }).join('')}</div>
      <button type="button" class="btn2" id="stuold" style="margin-top:10px;width:100%">แก้ทีละช็อต (หน้าเดิม)</button></details>`, '', it.title || 'งาน', '#studio');
  const run = async (label, fn) => { STU.busy[id] = label; stuJob(id); try { await fn(); } catch (e) { toast(e.message); } delete STU.busy[id]; if (location.hash.includes(`id=${id}`)) stuJob(id); };
  $('#stugo')?.addEventListener('click', () => {
    if (st.act === 'pod') return go('studio?v=pod');
    if (st.act === 'shots') return run('กำลังส่งทำภาพ…', async () => { const has = (s) => (s.tries || []).some((j) => ['waiting', 'queued', 'running', 'held'].includes(x.jobs[j]?.status) || (x.jobs[j]?.status === 'done' && (x.jobs[j].outputs || []).some((o) => o.kind === 'image'))); const held = C.shots.flatMap((s) => (s.tries || []).filter((j) => x.jobs[j]?.status === 'held')); if (held.length) await api('api/comfy/resume', { method: 'POST', body: { ids: held } }); for (const s of C.shots) if (!has(s)) await api(`api/sclip/${id}/shot`, { method: 'POST', body: { shotId: s.id } }); toast('ส่งทำภาพแล้ว · เปิดเครื่องเมื่อพร้อม'); });
    if (st.act === 'pick') return run('กำลังเลือกภาพ…', async () => { for (const s of C.shots) { if (s.pick) continue; for (const jid of [...(s.tries || [])].reverse()) { const o = x.jobs[jid]?.status === 'done' && (x.jobs[jid].outputs || []).find((q) => q.kind === 'image'); if (o) { await api(`api/sclip/${id}/pick`, { method: 'POST', body: { shotId: s.id, job: jid, f: o.f } }); break; } } } });
    if (st.act === 'voice') return run('กำลังทำเสียง…', async () => { let i = 0; const todo = C.shots.filter((s) => s.vo && !(s.audio?.f && s.audio.text === s.vo)); for (const s of todo) { STU.busy[id] = `กำลังทำเสียง ${++i}/${todo.length}…`; await api(`api/sclip/${id}/voice`, { method: 'POST', body: { shotId: s.id } }); } });
    if (st.act === 'render') return run('กำลังต่อคลิป… (1–3 นาที)', async () => { await api(`api/sclip/${id}/render`, { method: 'POST', body: {} }); for (let k = 0; k < 120; k++) { await new Promise((ok) => setTimeout(ok, 3000)); const q = await api(`api/sclip/${id}/render`); if (q.render?.status !== 'working') { if (q.render?.status === 'error') toast(`ต่อคลิปไม่สำเร็จ: ${q.render.error}`); break; } } });
  });
  $('#stupost')?.addEventListener('click', () => { try { localStorage.setItem(`stu_posted_${id}`, '1'); } catch {} toast('บันทึกว่าโพสต์แล้ว'); stuJob(id); });
  $('#stuunpost')?.addEventListener('click', () => { try { localStorage.removeItem(`stu_posted_${id}`); } catch {} stuJob(id); });
  $('#stucap')?.addEventListener('click', () => navigator.clipboard?.writeText(cap).then(() => toast('คัดลอกแล้ว'), () => toast('คัดลอกไม่ได้')));
  $('#stuold')?.addEventListener('click', () => plibOpen(it));
  if (st.wait || x.render?.status === 'working') STU.t = setTimeout(() => { if (location.hash.includes(`v=job&id=${id}`) && !STU.busy[id]) stuJob(id); }, 20000);
}
async function stuPodView() {
  app.innerHTML = stuShell(`<div class="card"><span class="sub">กำลังเช็กเครื่อง…</span></div>`, '', 'เครื่องทำงาน', '#studio');
  const p = await stuPodGet(true); const s = stuPodState(p); if (!location.hash.includes('v=pod')) return;
  const g = p?.gate; const est = p?.est || {};
  const boot = g ? [['เปิดเครื่องแล้ว', 2], ['ComfyUI พร้อม', g.upAt ? 2 : 1], ['สั่งตั้งค่าเอง (boot.sh)', g.bootSent ? 2 : g.upAt ? 1 : 0], ['ก๊อปโมเดล/ตั้งค่า', g.bootSent ? 1 : 0], ['เริ่มทำงานที่รอ', 0]] : [];
  app.innerHTML = stuShell(`
    <div class="card"><div style="display:flex;align-items:center;gap:12px"><span class="dot" style="width:14px;height:14px;background:${s.dot}"></span><b style="font-size:20px">${esc(s.label)}</b></div>
      <span class="sub" style="font-size:14px;line-height:1.5">${s.on ? `${p.upMin ? `เปิดมา ${p.upMin} นาที · ` : ''}ใช้ไป ~${Math.round((p.cost || 0) * 35)} บาท${p.round ? ` จากงบ ${p.round.capThb} บาท` : ''}${p.info?.gpu ? ` · ${esc(p.info.gpu)}` : ''}` : 'ไม่เสียค่าเครื่อง · กดเปิดเมื่อพร้อม ระบบส่งงานที่รอให้เอง'}</span>
      ${g?.logLast?.length ? `<pre style="margin:0;white-space:pre-wrap;font-size:12px;background:#F3F0EF;border-radius:10px;padding:8px">${esc(g.logLast.join('\n'))}</pre>` : ''}${!g && p?.lastBootFail && Date.now() - p.lastBootFail.at < 864e5 ? `<span style="font-size:13px;color:#B3261E">รอบล่าสุดล้ม: ${esc(p.lastBootFail.why)}</span>` : ''}${boot.length ? `<div style="display:flex;flex-direction:column;gap:8px">${boot.map(([l, k]) => `<div style="display:flex;align-items:center;gap:10px;font-size:14px"><span class="sdot ${k === 2 ? 'd' : k === 1 ? 'c' : ''}" style="width:22px;height:22px;font-size:12px">${k === 2 ? '✓' : k === 1 ? '…' : ''}</span><span style="color:${k ? 'var(--ink)' : 'var(--mu)'}">${l}</span></div>`).join('')}</div>` : ''}</div>
    <div class="card grid3" style="display:grid"><span><span class="sub">งานรอ</span><br><b style="font-size:20px">${p?.waiting || 0} งาน</b></span><span><span class="sub">ใช้เวลา</span><br><b style="font-size:20px">~${est.min || 0} นาที</b></span><span><span class="sub">ประมาณ</span><br><b style="font-size:20px">~${est.thb || 0} บาท</b></span></div>
    ${!s.on ? `<b style="font-size:14px">งบสูงสุดรอบนี้ (ครบแล้วปิดเอง)</b>
      <div class="pills" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0 12px">${[50, 100, 200, 300].map((b) => `<button type="button" data-sbud="${b}" aria-pressed="${STU.bud === b}" style="border-radius:12px;min-height:44px;font-size:15px">${b}</button>`).join('')}</div>
      <button type="button" class="btn1 big" id="stuon">เปิดเครื่อง · งบ ${STU.bud} บาท</button>` : `<button type="button" class="btn2 big" id="stuoff">ปิดเครื่องตอนนี้</button>`}
    <p class="sub" style="text-align:center;line-height:1.5">เครื่องเตรียมตัวเอง 10–20 นาที · ทำภาพก่อนวิดีโอ · คิวหมดปิดเอง · แจ้ง LINE</p>
    ${p?.balance?.usd != null ? `<p class="sub" style="text-align:center">เงินใน Runpod $${p.balance.usd.toFixed(2)} (~${num(Math.round(p.balance.usd * 35))} บาท)</p>` : ''}`, '', 'เครื่องทำงาน', '#studio');
  app.querySelectorAll('[data-sbud]').forEach((b) => b.onclick = () => { STU.bud = Number(b.dataset.sbud); stuPodView(); });
  $('#stuon')?.addEventListener('click', async (e) => { e.currentTarget.disabled = true; try { const r = await api('api/comfy/pod/start', { method: 'POST', body: { budget: STU.bud } }); toast(r.already ? 'เครื่องเปิดอยู่แล้ว' : r.retrying ? r.msg : `เปิดเครื่องแล้ว${r.switched ? ` (ใช้เครื่องเดิม ${r.switched})` : ''} · รอตั้งค่า 10–20 นาที`); } catch (x) { if (/GPU ว่าง/.test(x.message) && p?.canNew && confirm(`${x.message}\n\nสร้างเครื่องใหม่แทนไหม? (ดิสก์โมเดลเดิม · เริ่มเสียเงินทันที)`)) { try { const n = await api('api/comfy/pod/new', { method: 'POST', body: { budget: STU.bud } }); toast(`สร้างเครื่องใหม่แล้ว (${n.gpu}) · รอตั้งค่า`); } catch (y) { toast(y.message); } } else toast(x.message); } STU.podAt = 0; stuPodView(); });
  $('#stuoff')?.addEventListener('click', async (e) => { if (!confirm('ปิดเครื่องตอนนี้? งานที่กำลังทำบนเครื่องจะหยุด (งานที่ยังรอจะรอรอบหน้า)')) return; e.currentTarget.disabled = true; try { await api('api/comfy/pod/stop', { method: 'POST', body: {} }); toast('ปิดเครื่องแล้ว'); } catch (x) { toast(x.message); } STU.podAt = 0; stuPodView(); });
  if (s.on) STU.t = setTimeout(() => { if (location.hash.includes('v=pod')) stuPodView(); }, 20000);
}
function stuNew() {
  const K = [['แผน', 'เตรียมเรื่องก่อนเขียนบท', 'เล่าไกด์ไลน์ → ตรวจตัวละคร ฉาก ลำดับเหตุการณ์ให้ครบ แล้วค่อยเขียนบทพูด', 'studio?v=prep', '#F4A7B0'], ['ข่าว', 'เล่ากระแส + ขายของ', 'เล่าข่าวสายฮา แล้วแทรกสินค้าเนียนๆ ตอนท้าย', 'prompts?tab=tstory', '#FBD5DA'], ['EP', 'ละครต่อเนื่อง', 'ตัวละครเดิมทุกตอน มีชื่อเรื่องและเลขตอน', 'prompts?tab=script', '#FFE2CC'], ['เต้น', 'เต้นตามคลิปเทรนด์', 'ส่งคลิปต้นฉบับ ให้ตัวละครเราเต้นตาม', 'prompts?tab=trend', '#DCE8FF'], ['ขาย', 'ตัวละครขายของ', 'ตัวละครพูดรีวิวสินค้าในคลิป', 'prompts?tab=promo', '#EDE2FF'], ['เรื่อง', 'เขียนเรื่องอิสระ', 'เล่าเรื่องอะไรก็ได้ แตกเป็นช็อต', 'prompts?tab=story', '#E6E9DF']];
  app.innerHTML = stuShell(`<h2 style="margin:4px 0 12px">อยากทำคลิปแบบไหน</h2><div class="list">${K.map(([m, t, s, h, c]) => `<a href="#${h}"><span class="ic" style="background:${c}">${m}</span><span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:16px">${t}</b><span class="sub" style="line-height:1.45">${s}</span></span></a>`).join('')}</div>`, '', 'ทำคลิปใหม่', '#studio');
}
async function stuLib(t) {
  const L = [['ตัวละคร', 'prompts?tab=char', '#FBD5DA', 'ตล'], ['ฉาก', 'prompts?tab=scene', '#DCE8FF', 'ฉก'], ['สินค้า', 'prompts?tab=prop', '#FFF1C2', 'สค'], ['เสียง', 'studio?v=lib&t=voice', '#EDE2FF', 'สย']];
  let vo = '';
  if (t === 'voice') { try { const v = await api('api/script-voice/voices'); vo = `<div class="card" style="gap:0;padding:6px 16px">${(v.voices || v.items || []).slice(0, 40).map((x) => `<div class="srow"><span style="flex:1">${esc(x.name)}</span><span class="sub">${esc(x.category || x.labels?.accent || '')}</span></div>`).join('') || '<span class="sub">ยังไม่มีเสียง</span>'}</div>`; } catch (e) { vo = `<div class="card"><span class="sub">${esc(e.message)}</span></div>`; } }
  app.innerHTML = stuShell(`<div class="list">${L.map(([n, h, c, m]) => `<a href="#${h}"><span class="ic" style="background:${c}">${m}</span><b style="font-size:16px;flex:1">${n}</b><span class="sub">›</span></a>`).join('')}</div>${vo}`, 'lib', 'คลัง');
  stuPodGet().then(() => { const c = app.querySelector('.stu .hd .chip'); if (c) c.outerHTML = stuChip(STU.pod); });
}

// ================= 📋 เตรียมเรื่อง (2 ม.ค.): ไกด์ไลน์ → องค์ประกอบ (ยังไม่มีบทพูด) → ล็อกครบ → เขียนบทพูดตามแผน =================
const PRP = (() => { let d = null; try { d = JSON.parse(localStorage.getItem('mcrich.prep') || 'null'); } catch {} return { story: '', link: '', len: 90, prod: '', note: '', prep: null, lock: {}, busy: '', ...(d || {}), busy: '' }; })();
const prKeep = () => { try { const { busy, ...k } = PRP; localStorage.setItem('mcrich.prep', JSON.stringify(k)); } catch {} };
const PRP_SEC = [['keep', 'สิ่งที่ห้ามเปลี่ยน'], ['cast', 'ตัวละคร'], ['loc', 'ฉากและของ'], ['beats', 'ลำดับเหตุการณ์']];
async function stuPrep() {
  app.innerHTML = stuShell(`<div class="card"><span class="sub">กำลังโหลด…</span></div>`, '', 'เตรียมเรื่อง', '#studio?v=new');
  if (!TS.setup || !TS.products?.length) { const [s, p] = await Promise.all([api('api/tstory/setup'), api('api/drama/products').catch(() => ({ items: [] }))]); TS.setup = s; TS.products = p.items || []; if (!TS.narrator) TS.narrator = s.narrator || ''; }
  stuPod0(); prDraw();
}
const stuPod0 = () => stuPodGet().then(() => { const c = app.querySelector('.stu .hd .chip'); if (c) c.outerHTML = stuChip(STU.pod); });
function prDraw() {
  if (!location.hash.includes('v=prep')) return;
  const S = TS.setup || { chars: [], locs: [] }; const P = PRP.prep; const prod = TS.products.find((x) => x.slug === PRP.prod); const L = PRP.lock;
  const lockBtn = (k) => `<button type="button" class="${L[k] ? 'btn1' : 'btn2'}" data-prlock="${k}" style="min-height:36px;font-size:13px">${L[k] ? '✓ ล็อกแล้ว' : 'ล็อกส่วนนี้'}</button>`;
  const head = (k, t, sub) => `<div class="row"><div><b style="font-size:16px">${t}</b>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${lockBtn(k)}</div>`;
  const ro = (k) => (L[k] ? ' disabled' : '');
  const charOpts = (cur) => `<option value="">— ยังไม่มีในคลัง —</option>${S.chars.filter((c) => c.poses).map((c) => `<option value="${esc(c.slug)}"${c.slug === cur ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}`;
  const nameOf = (k) => (k === 'LUANG' ? 'พี่หลวง' : k === 'PRODUCT' ? 'สินค้า' : P?.cast.find((c) => c.key === k)?.name || k);
  const allLock = P && PRP_SEC.every(([k]) => L[k]); const need = P ? P.cast.filter((c) => !c.use).length + (P.loc.use ? 0 : 1) : 0;
  const tot = P ? P.beats.reduce((a, b) => a + Number(b.sec || 0), 0) : 0;
  app.innerHTML = stuShell(`
    <div class="card"><b style="font-size:16px">1. ไกด์ไลน์เรื่อง</b><span class="sub">เล่าแบบเล่าให้เพื่อนฟัง · ขั้นนี้ AI ยังไม่เขียนบทพูด แค่แตกเป็นองค์ประกอบให้พี่ตรวจ</span>
      <textarea id="prstory" rows="7" style="width:100%;border:1px solid var(--ln);border-radius:12px;padding:10px;font:inherit;font-size:15px" placeholder="เช่น พี่หลวงพาคณะ สว. ไปเที่ยวดอย…">${esc(PRP.story)}</textarea>
      <input id="prlink" type="url" value="${esc(PRP.link)}" placeholder="ลิงก์ข่าว (ไม่ใส่ก็ได้)" style="border:1px solid var(--ln);border-radius:12px;padding:10px;font:inherit;min-height:44px">
      <div class="pills" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[90, 120].map((v) => `<button type="button" data-prlen="${v}" aria-pressed="${PRP.len === v}" style="border-radius:12px">${v} วินาที</button>`).join('')}</div>
      <select id="prprod" style="border:1px solid var(--ln);border-radius:12px;padding:10px;font:inherit;min-height:44px;background:#fff"><option value="">ไม่แทรกสินค้า</option>${TS.products.map((x) => `<option value="${esc(x.slug)}"${x.slug === PRP.prod ? ' selected' : ''}>${esc(x.title || x.slug)}</option>`).join('')}</select>
      ${PRP.prod ? `<textarea id="prnote" rows="2" style="border:1px solid var(--ln);border-radius:12px;padding:10px;font:inherit" placeholder="อยากเล่าอะไรเกี่ยวกับสินค้า">${esc(PRP.note)}</textarea>` : ''}
      <button type="button" class="btn1 big" id="prgo"${PRP.busy ? ' disabled' : ''}>${PRP.busy === 'prep' ? 'กำลังแตกเรื่อง… (~30 วิ)' : P ? 'แตกองค์ประกอบใหม่' : 'แตกองค์ประกอบ'}</button></div>
    ${P ? `
    <div class="card"><b style="font-size:18px">${esc(P.title)}</b><span style="font-size:14px;line-height:1.5">${esc(P.logline)}</span>
      <span class="sub">ล็อกแล้ว ${PRP_SEC.filter(([k]) => L[k]).length}/4 ส่วน · ยังต้องสร้าง ${need} อย่าง · รวม ${tot} วิ</span>
      ${P.notes?.length ? `<div style="background:#FFF1C2;border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.5">AI ปรับ: ${P.notes.map(esc).join(' · ')}</div>` : ''}</div>
    <div class="card">${head('keep', '2. สิ่งที่ห้ามเปลี่ยน', 'AI ต้องใช้ตามนี้ตอนเขียนบท')}
      ${P.keep.map((k, i) => `<div class="row" style="gap:6px"><input data-prkeep="${i}" value="${esc(k)}"${ro('keep')} style="flex:1;border:1px solid var(--ln);border-radius:10px;padding:8px;font:inherit;min-height:42px">${L.keep ? '' : `<button type="button" class="btn2" data-prkdel="${i}" aria-label="ลบ" style="min-height:42px;padding:0 12px">ลบ</button>`}</div>`).join('')}
      ${L.keep ? '' : '<button type="button" class="btn2" id="prkadd">+ เพิ่มข้อ</button>'}</div>
    <div class="card">${head('cast', '3. ตัวละคร', 'เลือกจากคลัง หรือกดสร้างใหม่ทีละตัว')}
      <div class="srow"><span class="sdot ${TS.narrator ? 'd' : ''}">${TS.narrator ? '✓' : '!'}</span><span style="flex:1">พี่หลวง (ผู้เล่า)</span><span class="sub">${TS.narrator ? 'มีในคลัง' : 'ยังไม่ได้เลือก'}</span></div>
      ${P.cast.map((c, i) => `<div style="border-top:1px solid #EEF0F4;padding-top:10px;display:flex;flex-direction:column;gap:6px">
        <div class="row"><b>${esc(c.name)} <span class="sub">${c.group ? `กลุ่ม ${c.count} คน · ` : ''}${esc(c.age || '')}</span></b>${c.use ? '<span class="tag" style="background:#E3F4D8;color:#2C5A14">มีในคลัง</span>' : '<span class="tag" style="background:#FFF1C2;color:#6B4E00">ต้องสร้าง</span>'}</div>
        <textarea data-prlook="${i}" rows="2"${ro('cast')} style="border:1px solid var(--ln);border-radius:10px;padding:8px;font:inherit;font-size:13px">${esc(c.look)}</textarea>
        <div class="row" style="gap:6px"><select data-pruse="${i}"${ro('cast')} style="flex:1;border:1px solid var(--ln);border-radius:10px;padding:8px;font:inherit;min-height:42px;background:#fff">${charOpts(c.use)}</select>${c.use ? '' : `<button type="button" class="btn2" data-prmk="${i}">สร้าง</button>`}</div></div>`).join('') || '<span class="sub">ไม่มีตัวละครอื่นนอกจากพี่หลวง</span>'}
      <button type="button" class="btn2" id="prref" style="min-height:38px">โหลดคลังใหม่ (หลังสร้างเสร็จ)</button></div>
    <div class="card">${head('loc', '4. ฉากและของ', '')}
      <b style="font-size:14px">${esc(P.loc.name)}</b>
      <textarea id="prloclook" rows="2"${ro('loc')} style="border:1px solid var(--ln);border-radius:10px;padding:8px;font:inherit;font-size:13px">${esc(P.loc.look)}</textarea>
      <div class="row" style="gap:6px"><select id="prlocuse"${ro('loc')} style="flex:1;border:1px solid var(--ln);border-radius:10px;padding:8px;font:inherit;min-height:42px;background:#fff"><option value="">— ให้ AI วาดตามคำบรรยาย —</option>${S.locs.filter((l) => l.imgs).map((l) => `<option value="${esc(l.slug)}"${l.slug === P.loc.use ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select>${P.loc.use ? '' : '<button type="button" class="btn2" id="prlocmk">สร้าง</button>'}</div>
      ${P.props.length ? `<span class="sub">ของที่ต้องมีในเรื่อง: ${P.props.map(esc).join(' · ')}</span>` : ''}
      ${prod ? `<span class="sub">สินค้า: ${esc(prod.title)}${prod.imgs?.length ? ' · มีภาพในคลัง' : ' · ⚠️ ยังไม่มีภาพสินค้าในคลัง'}</span>` : ''}</div>
    <div class="card">${head('beats', '5. ลำดับเหตุการณ์', `ยังไม่มีบทพูด · รวม ${tot} วิ (ตั้งไว้ ${PRP.len})`)}
      ${P.beats.map((b, i) => `<div style="border-top:1px solid #EEF0F4;padding-top:10px;display:flex;flex-direction:column;gap:6px">
        <div class="row"><b style="font-size:14px">${i + 1}. ${b.part === 'product' ? 'ช่วงสินค้า' : 'เล่าเรื่อง'}</b><span class="sub">${b.who.map(nameOf).map(esc).join(', ')}</span></div>
        <textarea data-prwhat="${i}" rows="2"${ro('beats')} style="border:1px solid var(--ln);border-radius:10px;padding:8px;font:inherit;font-size:14px">${esc(b.what)}</textarea>
        <div class="row" style="gap:6px;justify-content:flex-start"><label class="sub" style="display:flex;align-items:center;gap:4px"><input type="number" data-prsec="${i}" value="${b.sec}" min="3" max="30"${ro('beats')} style="width:64px;border:1px solid var(--ln);border-radius:8px;padding:6px;font:inherit"> วิ</label>
        ${L.beats ? '' : `<button type="button" class="btn2" data-prup="${i}" style="min-height:36px;padding:0 10px"${i ? '' : ' disabled'} aria-label="เลื่อนขึ้น">↑</button><button type="button" class="btn2" data-prbdel="${i}" style="min-height:36px;padding:0 10px">ลบ</button>`}</div></div>`).join('')}
      ${L.beats ? '' : '<button type="button" class="btn2" id="prbadd">+ เพิ่มเหตุการณ์</button>'}</div>
    <div class="card hot"><b style="font-size:16px">6. เขียนบทพูดตามแผน</b>
      <span class="sub" style="line-height:1.5">${allLock ? (need ? `ยังมี ${need} อย่างที่ยังไม่อยู่ในคลัง · เขียนบทได้ แต่ภาพตัวละครแต่ละช็อตอาจไม่เหมือนกัน` : 'ครบแล้ว · AI จะเขียนตามลำดับที่ล็อก ห้ามเพิ่ม ตัด หรือสลับเหตุการณ์') : 'ล็อกให้ครบ 4 ส่วนก่อน ปุ่มนี้ถึงจะกดได้'}</span>
      <button type="button" class="btn1 big" id="prwrite"${allLock && !PRP.busy ? '' : ' disabled'}>${PRP.busy === 'write' ? 'กำลังเขียนบทพูด… (~40 วิ)' : 'เขียนบทพูดตามแผน'}</button></div>` : ''}`, '', 'เตรียมเรื่อง', '#studio?v=new');
  const w = app; const v = (s) => w.querySelector(s)?.value ?? '';
  const grab = () => { PRP.story = v('#prstory'); PRP.link = v('#prlink').trim(); PRP.prod = v('#prprod'); if (w.querySelector('#prnote')) PRP.note = v('#prnote'); prKeep(); };
  ['#prstory', '#prlink', '#prnote'].forEach((s) => w.querySelector(s)?.addEventListener('input', grab));
  w.querySelector('#prprod').onchange = () => { grab(); prDraw(); };
  w.querySelectorAll('[data-prlen]').forEach((b) => b.onclick = () => { grab(); PRP.len = Number(b.dataset.prlen); prKeep(); prDraw(); });
  const prodBody = () => { const x = TS.products.find((y) => y.slug === PRP.prod); return x ? { slug: x.slug, title: x.title, pitch: x.pitch, note: PRP.note } : (PRP.note ? { note: PRP.note } : null); };
  w.querySelector('#prgo').onclick = async () => {
    grab(); if (PRP.story.trim().length < 20) return toast('เล่าไกด์ไลน์ให้ยาวขึ้นอีกหน่อย');
    if (PRP.prep && !confirm('แตกองค์ประกอบใหม่ ทับของเดิมที่แก้/ล็อกไว้?')) return;
    PRP.busy = 'prep'; prDraw();
    try { const x = await api('api/tstory/prep', { method: 'POST', body: { story: PRP.story, link: PRP.link, len: PRP.len, narrator: TS.narrator, product: prodBody() } }); PRP.prep = x.prep; PRP.lock = {}; prKeep(); toast('แตกเรื่องเสร็จแล้ว · ตรวจแล้วล็อกทีละส่วน'); } catch (e) { toast(e.message); }
    PRP.busy = ''; prDraw();
  };
  if (!P) return;
  const ed = (attr, fn, redraw) => w.querySelectorAll(`[${attr}]`).forEach((el) => el.addEventListener('change', () => { fn(Number(el.getAttribute(attr)), el.value); prKeep(); if (redraw) prDraw(); }));
  ed('data-prkeep', (i, x) => { P.keep[i] = x.trim(); });
  ed('data-prlook', (i, x) => { P.cast[i].look = x; });
  ed('data-pruse', (i, x) => { P.cast[i].use = x; }, true);
  ed('data-prwhat', (i, x) => { P.beats[i].what = x; });
  ed('data-prsec', (i, x) => { P.beats[i].sec = Math.max(3, Math.min(30, Number(x) || 8)); }, true);
  w.querySelectorAll('[data-prlock]').forEach((b) => b.onclick = () => { const k = b.dataset.prlock; if (k === 'keep') P.keep = P.keep.filter(Boolean); if (k === 'beats') P.beats = P.beats.filter((x) => x.what.trim()); L[k] = !L[k]; prKeep(); prDraw(); });
  w.querySelectorAll('[data-prkdel]').forEach((b) => b.onclick = () => { P.keep.splice(Number(b.dataset.prkdel), 1); prKeep(); prDraw(); });
  w.querySelector('#prkadd')?.addEventListener('click', () => { P.keep.push(''); prKeep(); prDraw(); });
  w.querySelectorAll('[data-prbdel]').forEach((b) => b.onclick = () => { P.beats.splice(Number(b.dataset.prbdel), 1); prKeep(); prDraw(); });
  w.querySelectorAll('[data-prup]').forEach((b) => b.onclick = () => { const i = Number(b.dataset.prup); [P.beats[i - 1], P.beats[i]] = [P.beats[i], P.beats[i - 1]]; prKeep(); prDraw(); });
  w.querySelector('#prbadd')?.addEventListener('click', () => { P.beats.push({ what: '', who: ['LUANG'], sec: 8, part: 'story' }); prKeep(); prDraw(); });
  w.querySelector('#prloclook').onchange = (e) => { P.loc.look = e.target.value; prKeep(); };
  w.querySelector('#prlocuse').onchange = (e) => { P.loc.use = e.target.value; prKeep(); prDraw(); };
  w.querySelector('#prref').onclick = async () => { try { TS.setup = await api('api/tstory/setup'); prDraw(); toast('โหลดคลังแล้ว'); } catch (e) { toast(e.message); } };
  const send = async (b, body, okMsg) => { b.disabled = true; const fd = new FormData(); fd.append('data', JSON.stringify(body)); try { const x = await api('api/comfy/imagine', { method: 'POST', body: fd }); toast(x.jobs?.some((j) => j.status === 'waiting') ? `เข้าคิวแล้ว · ${okMsg} (ทำตอนเปิดเครื่อง)` : okMsg); } catch (e) { b.disabled = false; toast(e.message); } };
  const narrPose = () => { const c = (TS.setup?.chars || []).find((x) => x.slug === TS.narrator); return c?.main ? [{ t: 'pose', slug: c.slug, id: c.main }] : []; };
  w.querySelectorAll('[data-prmk]').forEach((b) => b.onclick = () => {
    const c = P.cast[Number(b.dataset.prmk)]; const slug = (c.slug || c.key.toLowerCase()).replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'ts-char'; const ref = narrPose();
    const text = `${ref.length ? 'Same 3D chibi cartoon art style as the character in image1 (do NOT copy his face or outfit). ' : ''}${c.group ? `One representative member of a group: ${c.look}` : c.look}. Full body, standing, front view, neutral friendly expression, plain light grey studio background, 3D chibi cartoon render, big head small body, Pixar-like, no text.`;
    send(b, { prompts: [{ text, label: `🎭 ตัวละคร ${c.name}`, hint: 'tstory' }], ratio: '3:4', count: 2, refs: ref, keep: { t: 'char', slug, name: c.name, view: 'front', frame: 'full' } }, `สร้างตัวละคร ${c.name}`);
  });
  w.querySelector('#prlocmk')?.addEventListener('click', (e) => {
    const slug = (P.loc.slug || 'ts-loc').replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'ts-loc';
    send(e.currentTarget, { prompts: [{ text: `${P.loc.look}. Wide establishing shot, no people, 3D chibi cartoon world, Pixar-like, soft daylight, vivid colors, no text, vertical 9:16.`, label: `🎭 ฉาก ${P.loc.name}`, hint: 'tstory' }], ratio: '9:16', count: 2, refs: [], keep: { t: 'loc', slug, name: P.loc.name, group: '📖 ฉากเฉพาะเรื่อง' } }, `สร้างฉาก ${P.loc.name}`);
  });
  w.querySelector('#prwrite').onclick = async () => {
    if (PRP.busy) return; PRP.busy = 'write'; prDraw();
    try {
      const x = await api('api/tstory/write', { method: 'POST', body: { story: PRP.story, link: PRP.link, len: PRP.len, narrator: TS.narrator, product: prodBody(), prep: { ...P, len: PRP.len, narrator: TS.narrator } } });
      Object.assign(TS, { story: PRP.story, link: PRP.link, len: PRP.len, prod: PRP.prod, note: PRP.note, draft: x.draft }); tsKeep(); PRP.busy = ''; toast('เขียนบทพูดตามแผนเสร็จแล้ว'); go('prompts?tab=tstory'); return;
    } catch (e) { toast(e.message); }
    PRP.busy = ''; prDraw();
  };
}
