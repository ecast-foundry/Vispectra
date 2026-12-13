// ============================================================
// SERVICES — QR: take Vispectra to a phone
// ============================================================
// The QR is drawn here (assets/vendor/qrcode.js, MIT), no service is
// asked. What it points to:
//   1. this page's own address, when a phone can reach it (the public
//      site, or http://192.168.1.20:8800 to try changes on a phone);
//   2. else (localhost, 127.0.0.1) the public address (PUBLIC_URL);
//   3. else the address of this computer on the network, typed once by
//      the user and remembered.
// ============================================================

/** The published HTTPS address (GitHub Pages), once there is one. */
export const PUBLIC_URL = 'https://ecast-foundry.github.io/Vispectra/';
export const LAN_KEY = 'vispectra.lanUrl';

/** True for addresses only this computer can open. */
export function isLocalHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\./.test(h) || h === '0.0.0.0' || h === '';
}

/** "http://192.168.1.20:8800/" from what the user typed ("192.168.1.20:8800"), or '' if it is not an address. */
export function normalizeAddress(text) {
  let s = String(text || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    if (!u.hostname || isLocalHost(u.hostname)) return '';
    return `${u.origin}${u.pathname.replace(/index\.html$/, '')}`;
  } catch { return ''; }
}

/**
 * What the QR should open: { url, kind: 'public' | 'page' | 'lan' | 'missing' }.
 * location: { protocol, hostname, origin, pathname }; saved: the address typed before.
 */
export function shareTarget(location, { publicUrl = PUBLIC_URL, saved = '' } = {}) {
  if (location && /^https?:$/.test(location.protocol) && !isLocalHost(location.hostname)) {
    const here = `${location.origin}${String(location.pathname || '/').replace(/index\.html$/, '')}`;
    return { url: here, kind: publicUrl && here.startsWith(publicUrl) ? 'public' : 'page' };
  }
  if (publicUrl) return { url: publicUrl, kind: 'public' };
  const lan = normalizeAddress(saved);
  return lan ? { url: lan, kind: 'lan' } : { url: '', kind: 'missing' };
}

/** The QR of `text` as an SVG string (lib: the qrcode-generator function). */
export function qrSvg(lib, text, { margin = 4, level = 'M' } = {}) {
  const qr = lib(0, level);
  qr.addData(String(text), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const size = n + margin * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img">`
    + `<rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#14202B"/></svg>`;
}

/** The modules of the QR (for tests): boolean rows. */
export function qrMatrix(lib, text, level = 'M') {
  const qr = lib(0, level);
  qr.addData(String(text), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** Loads the encoder once (a classic script: it sets window.qrcode). */
let loading = null;
export function loadQrLib(src = new URL('../../assets/vendor/qrcode.js', import.meta.url).href) {
  if (globalThis.qrcode) return Promise.resolve(globalThis.qrcode);
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => (globalThis.qrcode ? resolve(globalThis.qrcode) : reject(new Error('qrcode')));
    s.onerror = () => { loading = null; reject(new Error('qrcode')); };
    document.head.append(s);
  });
  return loading;
}
