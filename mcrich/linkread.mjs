// อ่านข้อมูลสินค้าจากลิงก์ (Shopee / Lazada / TikTok Shop / เว็บทั่วไป) → ชื่อ จุดเด่น ราคา รูป
// ป้องกัน SSRF: ตรวจ IP ปลายทางทุกครั้งที่ redirect · จำกัดขนาด/เวลา
import dns from 'node:dns/promises';
import net from 'node:net';

const UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const x = ip.toLowerCase();
  if (x.startsWith('::ffff:')) return privateIp(x.slice(7));
  return x === '::' || x === '::1' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80');
}
async function checkUrl(u) {
  const url = new URL(u);
  if (!/^https?:$/.test(url.protocol)) throw new Error('bad_protocol');
  if (process.env.LINKREAD_ALLOW_LOCAL === '1') return url;
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error('blocked_host');
  return url;
}
// ลิงก์ Affiliate (s.shopee / shope.ee / c.lazada / vt.tiktok) มักพาไปหน้า "กำลังเปิดแอป" ที่สั่งเปลี่ยนหน้าด้วย JS หรือ meta refresh
// (ไม่ใช่ HTTP redirect) → ตามต่อให้ด้วย เฉพาะหน้าเล็กๆ ที่เป็นหน้าพาไปต่อจริง
function softRedirect(html, base) {
  if (html.length > 60000) return '';
  const pick = (re) => { const m = html.match(re); if (!m) return ''; try { const u = new URL(decode(m[1]).replace(/\\\//g, '/'), base); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  return pick(/<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*?url=([^"'>\s]+)/i)
    || pick(/(?:window\.)?location(?:\.href)?\s*=\s*["'](https?:[^"']+)["']/i)
    || pick(/location\.replace\(\s*["'](https?:[^"']+)["']/i)
    || pick(/<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>\s*(?:click here|continue|redirect|here)/i);
}
export async function fetchSafe(u, { max = 1.5e6, timeout = 9000, ua = UA, chain = [] } = {}) {
  let url = u;
  for (let i = 0; i < 9; i++) {
    await checkUrl(url);
    const r = await fetch(url, { redirect: 'manual', headers: { 'user-agent': ua, 'accept-language': 'th-TH,th;q=0.9,en;q=0.6', accept: 'text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(timeout) });
    chain.push(`${r.status} ${url.slice(0, 140)}`);
    if ([301, 302, 303, 307, 308].includes(r.status) && r.headers.get('location')) { url = new URL(r.headers.get('location'), url).href; r.body?.cancel().catch(() => {}); continue; }
    const chunks = []; let total = 0;
    if (r.body) {
      const rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; total += value.length; if (total > max) { rd.cancel().catch(() => {}); break; } chunks.push(value); }
    }
    const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    const type = r.headers.get('content-type') || '';
    if (/html/i.test(type) && i < 8) {
      const html = buf.toString('utf8');
      const next = !/og:title/i.test(html) && softRedirect(html, url);
      if (next && next !== url) { chain.push(`js→ ${next.slice(0, 140)}`); url = next; continue; }
    }
    return { url, status: r.status, type, buf, chain };
  }
  throw new Error('too_many_redirects');
}
const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).trim();
function meta(html, key) {
  const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key.replace(/[:.]/g, '\\$&')}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0]; if (!tag) return '';
  return decode(tag.match(/content=["']([^"']*)["']/i)?.[1] || '');
}
/** ชื่อจาก slug ของ URL (Shopee / Lazada) */
export function slugName(u) {
  try {
    const url = new URL(u), p = decodeURIComponent(url.pathname);
    let m = p.match(/^\/([^/]+?)-i\.\d+\.\d+/); // shopee
    if (!m) m = p.match(/\/products\/(?:pdp-i\d+-s\d+\.html)?([^/]+?)-i\d+(?:-s\d+)?\.html/); // lazada
    if (!m) return '';
    const s = m[1].replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s.length >= 4 ? s : '';
  } catch { return ''; }
}
export const platformOf = (u) => {
  const h = (() => { try { return new URL(u).hostname; } catch { return ''; } })();
  return /shopee|shope\.ee/.test(h) ? 'shopee' : /lazada|lzd\.co/.test(h) ? 'lazada' : /tiktok/.test(h) ? 'tiktok' : 'web';
};
// ร้านค้าบางเจ้า (Shopee/TikTok) ส่งหน้าเปล่าให้บอทบางตัว → ลองหลาย User-Agent
// ทดสอบจริง 29 พ.ย.: Shopee ตอบ 403 ให้ facebookexternalhit แต่ส่งข้อมูลสินค้า (og) ให้ Twitterbot → ลอง Twitterbot ก่อน
const UAS = ['Twitterbot/1.0', UA, 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'];
export async function readPage(link) {
  const out = { finalUrl: link, title: '', desc: '', image: '', price: '', slug: '', chain: [] };
  const t0 = Date.now();
  for (const ua of UAS) {
    if (Date.now() - t0 > 20000) break;
    const got = await readOnce(link, ua, out.chain).catch((e) => ({ error: e.message }));
    if (got.error) out.error = got.error;
    for (const k of ['finalUrl', 'title', 'desc', 'image', 'price']) if (got[k] && !out[k]) out[k] = got[k];
    if (got.finalUrl) out.finalUrl = got.finalUrl;
    const t = (out.title || '').trim();
    if (t && !(/^(shopee|lazada|tiktok|tiktok shop|login|เข้าสู่ระบบ)\b/i.test(t) && t.length < 40)) break;
    out.title = '';
  }
  out.ids = idsOf(out.finalUrl) || idsOf(link);
  // ลิงก์ Affiliate ของ Shopee พาไปหน้าเปิดแอป (/opaanlp/ร้าน/สินค้า) ที่ไม่มีชื่อสินค้า → ลองหน้าสินค้ามาตรฐานแทน
  if (!out.title && out.ids?.shop && platformOf(out.finalUrl || link) === 'shopee') {
    const canon = `https://shopee.co.th/product/${out.ids.shop}/${out.ids.item}`;
    out.canonical = canon;
    for (const ua of UAS) {
      if (Date.now() - t0 > 28000) break;
      const got = await readOnce(canon, ua, out.chain).catch((e) => ({ error: e.message }));
      for (const k of ['title', 'desc', 'image', 'price']) if (got[k] && !out[k]) out[k] = got[k];
      if (got.finalUrl && got.title) out.finalUrl = got.finalUrl;
      if (out.title && !(/^(shopee|lazada|tiktok|login|เข้าสู่ระบบ)\b/i.test(out.title) && out.title.length < 40)) break;
      out.title = '';
    }
  }
  out.slug = slugName(out.finalUrl) || slugName(link);
  return out;
}
/** เลขร้าน/เลขสินค้า Shopee จาก URL หลายรูปแบบ (ไว้บอก AI ว่าเป็นสินค้าตัวไหน) */
function idsOf(u) {
  try {
    const x = decodeURIComponent(u);
    const m = x.match(/-i\.(\d+)\.(\d+)/) || x.match(/\/(?:product|opaanlp|universal-link\/product)\/(\d+)\/(\d+)/) || x.match(/shopid=(\d+).*?itemid=(\d+)/i)
      || (/shopee/.test(new URL(u).hostname) && x.match(/\/(\d{5,})\/(\d{6,})(?:[/?#]|$)/));
    if (m) return { shop: m[1], item: m[2] };
    const lz = x.match(/-i(\d+)(?:-s(\d+))?\.html/); if (lz) return { item: lz[1] };
  } catch { /* */ }
  return null;
}
async function readOnce(link, ua, chain) {
  const out = { finalUrl: link, title: '', desc: '', image: '', price: '' };
  {
    const r = await fetchSafe(link, { ua, chain });
    out.finalUrl = r.url;
    if (/html/i.test(r.type) || r.buf.slice(0, 200).toString().includes('<')) {
      const html = r.buf.toString('utf8');
      out.title = meta(html, 'og:title') || meta(html, 'twitter:title') || decode(html.match(/<title[^>]*>([^<]{2,300})<\/title>/i)?.[1] || '');
      out.desc = meta(html, 'og:description') || meta(html, 'description');
      out.image = meta(html, 'og:image') || meta(html, 'twitter:image');
      out.price = meta(html, 'product:price:amount') || meta(html, 'og:price:amount');
      // JSON-LD Product
      for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
        try {
          const j = JSON.parse(m[1]); const arr = Array.isArray(j) ? j : j['@graph'] || [j];
          const pr = arr.find((x) => /product/i.test(String(x['@type'])));
          if (pr) { out.title ||= decode(pr.name); out.desc ||= decode(pr.description); out.image ||= Array.isArray(pr.image) ? pr.image[0] : pr.image?.url || pr.image || ''; const o = Array.isArray(pr.offers) ? pr.offers[0] : pr.offers; out.price ||= String(o?.price || o?.lowPrice || ''); }
        } catch { /* */ }
      }
      if (out.image) out.image = new URL(out.image, r.url).href;
    }
  }
  return out;
}
