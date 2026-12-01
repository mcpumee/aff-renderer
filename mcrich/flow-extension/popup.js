const $ = (id) => document.getElementById(id);
async function draw() {
  const s = await chrome.storage.local.get(['server', 'token', 'projectUrl', 'status', 'statusAt', 'enabled']);
  $('st').textContent = `${s.status || 'ยังไม่มีสถานะ'}${s.statusAt ? `\n(${new Date(s.statusAt).toLocaleTimeString('th-TH')})` : ''}`;
  $('code').value = s.server && s.token ? `${s.server}|${s.token.slice(0, 6)}…` : '';
  $('proj').textContent = s.projectUrl || 'ยังไม่ได้เลือก — เปิดโปรเจกต์ใน flow.google.com แล้วกดปุ่มด้านล่าง';
  $('en').checked = s.enabled !== false;
}
$('save').onclick = async () => {
  const v = $('code').value.trim(); const [server, token] = v.split('|');
  if (!/^https?:\/\//.test(server || '') || !token || token.includes('…')) return alert('รหัสไม่ถูกต้อง — กด "คัดลอกรหัสส่วนขยาย" ใน Mc Rich แล้ววางใหม่');
  await chrome.storage.local.set({ server: server.replace(/\/+$/, ''), token });
  chrome.runtime.sendMessage({ type: 'tick' }); setTimeout(draw, 1500);
};
$('useTab').onclick = async () => {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^https:\/\/flow\.google\.com\/project\//.test(t?.url || '')) return alert('เปิดแท็บโปรเจกต์ Google Flow ก่อน (flow.google.com/project/…)');
  const u = new URL(t.url); await chrome.storage.local.set({ projectUrl: u.origin + u.pathname.split('/').slice(0, 3).join('/') });
  await chrome.storage.session.set({ tabId: t.id }); draw();
};
$('en').onchange = async () => { await chrome.storage.local.set({ enabled: $('en').checked }); chrome.runtime.sendMessage({ type: 'tick' }); setTimeout(draw, 800); };
$('resume').onclick = () => chrome.runtime.sendMessage({ type: 'resume' }, () => setTimeout(draw, 1500));
$('now').onclick = () => chrome.runtime.sendMessage({ type: 'tick' }, () => setTimeout(draw, 500));
draw(); setInterval(draw, 3000);
