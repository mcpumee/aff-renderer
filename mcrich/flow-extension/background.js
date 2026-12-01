// ตัวรับงาน Google Flow ของ Mc Rich (เฉพาะแอดมิน)
// ทุก 30 วิ: ถามเซิร์ฟเวอร์ว่ามีช็อตรอไหม → เปิดแท็บโปรเจกต์ Flow → สั่งรัน runner.js ในหน้า → อ่านผล → ส่ง mp4 กลับ
// ทำทีละ 1 ช็อตเสมอ · เจอ captcha / เครดิตหมด / หน้าเว็บเปลี่ยน → แจ้งเซิร์ฟเวอร์ให้ "หยุดรอ" (เซิร์ฟเวอร์แจ้ง LINE)
import { mcrRunJob, mcrStatus } from './runner.js';

const AGENT = 'mcrich-flow-ext/1.0';
const get = (k) => chrome.storage.local.get(k);
const setS = (o) => chrome.storage.session.set(o);
const getS = (k) => chrome.storage.session.get(k);

async function cfg() {
  const { server = '', token = '', projectUrl = '' } = await get(['server', 'token', 'projectUrl']);
  return { server: server.replace(/\/+$/, ''), token, projectUrl };
}
async function api(path, opt = {}) {
  const c = await cfg();
  if (!c.server || !c.token) throw new Error('ยังไม่ได้ตั้งค่า');
  const r = await fetch(c.server + path, { ...opt, headers: { authorization: `Bearer ${c.token}`, 'x-flow-agent': AGENT, ...(opt.json ? { 'content-type': 'application/json' } : {}), ...(opt.headers || {}) }, body: opt.json ? JSON.stringify(opt.json) : opt.body });
  if (!r.ok) throw new Error(`server ${r.status}`);
  return r.headers.get('content-type')?.includes('json') ? r.json() : r;
}
async function setStatus(text, badge = '') {
  await chrome.storage.local.set({ status: text, statusAt: Date.now() });
  chrome.action.setBadgeText({ text: badge });
  chrome.action.setBadgeBackgroundColor({ color: badge === '⏸' || badge === '!' ? '#d33' : '#2a7' });
}

async function flowTab(projectUrl) {
  const { tabId } = await getS('tabId');
  if (tabId) { try { const t = await chrome.tabs.get(tabId); if (t && /flow\.google\.com\/project\//.test(t.url || '')) return t.id; } catch { /* ปิดไปแล้ว */ } }
  const url = projectUrl || 'https://flow.google.com/';
  const t = await chrome.tabs.create({ url, active: false, pinned: true });
  await setS({ tabId: t.id });
  await new Promise((res) => { const f = (id, info) => { if (id === t.id && info.status === 'complete') { chrome.tabs.onUpdated.removeListener(f); res(); } }; chrome.tabs.onUpdated.addListener(f); setTimeout(res, 30000); });
  if (!projectUrl) throw new Error('ยังไม่ได้เลือกโปรเจกต์ Flow (เปิดป๊อปอัปส่วนขยาย กด "ใช้โปรเจกต์ในแท็บนี้")');
  return t.id;
}

const b64ToBlob = (b64, type) => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); };
async function blobToB64(blob) { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return btoa(s); }

let ticking = false;
async function tick() {
  if (ticking) return; ticking = true;
  try {
    const { enabled = true } = await get('enabled');
    const c = await cfg();
    if (!c.server || !c.token) return setStatus('ยังไม่ได้ตั้งค่า — เปิดป๊อปอัปแล้ววางรหัสจาก Mc Rich', '!');
    const { job } = await getS('job');
    if (job) return await checkJob(job);
    if (!enabled) { await api('/flowq/ping').catch(() => {}); return setStatus('ปิดรับงานไว้ (กดเปิดในป๊อปอัป)', 'off'); }
    const r = await api('/flowq/next');
    if (r.paused) return setStatus(`⏸️ หยุดรอ: ${r.reason}`, '⏸');
    if (!r.job) return setStatus('🟢 ออนไลน์ · ไม่มีช็อตรอ', '');
    await startJob(r.job, c);
  } catch (e) { await setStatus(`ต่อเซิร์ฟเวอร์ไม่ได้: ${e.message}`, '!'); }
  finally { ticking = false; }
}

async function startJob(job, c) {
  await setStatus(`เริ่มช็อต #${job.id}`, '▶');
  try {
    const img = await api(job.image);
    const blob = await img.blob();
    const tabId = await flowTab(c.projectUrl);
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: mcrRunJob, args: [job, await blobToB64(blob), blob.type || 'image/jpeg'] });
    if (res?.result === 'busy') throw new Error('หน้า Flow ยังทำงานเดิมอยู่');
    await setS({ job: { id: job.id, tabId, at: Date.now() } });
  } catch (e) { await pause(job.id, `เริ่มงานบน Flow ไม่ได้: ${e.message}`); }
}

async function checkJob(job) {
  let st = null;
  try { [{ result: st }] = await chrome.scripting.executeScript({ target: { tabId: job.tabId }, world: 'MAIN', func: mcrStatus }); }
  catch (e) { return finish(job, () => pause(job.id, `แท็บ Flow ถูกปิด/โหลดใหม่ระหว่างทำงาน`)); }
  await api('/flowq/ping').catch(() => {});
  if (!st || st.jobId !== job.id) return finish(job, () => pause(job.id, 'หน้า Flow ถูกโหลดใหม่ระหว่างทำงาน'));
  if (st.state === 'running') {
    if (Date.now() - job.at > 25 * 60e3) return finish(job, () => pause(job.id, `ค้างนานเกิน 25 นาที (ขั้น: ${st.step})`));
    return setStatus(`ช็อต #${job.id}: ${st.step}`, '▶');
  }
  if (st.state === 'done') {
    return finish(job, async () => {
      const fd = new FormData(); fd.append('video', b64ToBlob(st.b64, 'video/mp4'), `flow-${job.id}.mp4`);
      await api(`/flowq/jobs/${job.id}/result`, { method: 'POST', body: fd });
      await setStatus(`✅ ส่งช็อต #${job.id} แล้ว (${(st.size / 1e6).toFixed(1)}MB)${st.warn ? ` · ⚠️ ${st.warn}` : ''}`, '');
      if (st.warn) await api('/flowq/warn', { method: 'POST', json: { reason: st.warn } }).catch(() => {});
    });
  }
  if (st.state === 'fail') return finish(job, async () => { await api(`/flowq/jobs/${job.id}/fail`, { method: 'POST', json: { reason: st.reason } }); await setStatus(`ช็อต #${job.id} ไม่สำเร็จ: ${st.reason}`, '!'); });
  if (st.state === 'pause') return finish(job, () => pause(job.id, st.reason));
}
async function finish(job, fn) { try { await fn(); } catch (e) { await setStatus(`ส่งผลไม่สำเร็จ: ${e.message}`, '!'); } await chrome.storage.session.remove('job'); }
async function pause(jobId, reason) {
  await api('/flowq/pause', { method: 'POST', json: { reason, jobId } }).catch(() => {});
  await setStatus(`⏸️ หยุดรอ: ${reason}`, '⏸');
}

// ไฟล์ที่หน้า Flow สั่งดาวน์โหลดระหว่างเราดึงวิดีโอ → ยกเลิก (ไม่ให้ไฟล์ล้นโฟลเดอร์ Downloads)
chrome.downloads.onCreated.addListener(async (d) => {
  const { job } = await getS('job');
  if (job && /^blob:https:\/\/flow\.google\.com|flow-content\.google/.test(d.url || '')) { chrome.downloads.cancel(d.id).catch(() => {}); chrome.downloads.erase({ id: d.id }).catch(() => {}); }
});

chrome.alarms.create('tick', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'tick') tick(); });
chrome.runtime.onStartup.addListener(tick);
chrome.runtime.onInstalled.addListener(tick);
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  (async () => {
    if (m.type === 'resume') { await api('/flowq/resume', { method: 'POST' }); await chrome.storage.session.remove('job'); await setStatus('ทำต่อแล้ว', ''); tick(); }
    if (m.type === 'tick') await tick();
    reply({ ok: true });
  })().catch((e) => reply({ ok: false, error: e.message }));
  return true;
});
