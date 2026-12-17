// ============================================================
// UI — "Take it to your phone": a QR of where Vispectra is
// ============================================================
// On the computer: scan it with the phone's camera. On a phone: show it
// to another phone, or pass the link with the share sheet. The address
// comes from services/qr.js (public, this page, or typed once).
// ============================================================
import { t } from '../i18n.js';
import { shareTarget, normalizeAddress, qrSvg, loadQrLib, LAN_KEY } from '../services/qr.js';
import { isDesktop, lanStart, lanStop } from '../desktop.js';

const $ = (id) => document.getElementById(id);
const saved = () => { try { return localStorage.getItem(LAN_KEY) || ''; } catch { return ''; } };

// Desktop app: the address it serves itself at on the network, while on.
let served = null;

/** What the QR leads to: the served address in the desktop app while on, else as on the web. */
function whereTo() {
  if (served?.urls?.length) return { url: served.urls[0], kind: 'served' };
  return shareTarget(window.location, { saved: saved() });
}

function paintLan() {
  const box = $('phoneLanApp');
  if (!box) return;
  box.hidden = !isDesktop();
  if (box.hidden) return;
  $('phoneLanToggle').textContent = t(served ? 'phone_lan_stop' : 'phone_lan_start');
  $('phoneLanText').textContent = t(served ? 'phone_lan_on' : 'phone_lan_text', { port: served?.port ?? '' });
}

async function toggleLan() {
  const button = $('phoneLanToggle');
  button.disabled = true;
  try {
    if (served) { await lanStop(); served = null; }
    else {
      served = await lanStart();
      if (!served?.urls?.length) { $('phoneStatus').textContent = t('phone_lan_no_network'); await lanStop(); served = null; }
    }
  } catch (err) {
    $('phoneStatus').textContent = t('phone_lan_failed', { error: String(err?.message || err) });
    served = null;
  } finally {
    button.disabled = false;
  }
  paint();
}

async function paint() {
  paintLan();
  const target = whereTo();
  const dialog = $('phoneDialog');
  dialog.dataset.kind = target.kind;
  $('phoneAddr').value = target.kind === 'lan' ? target.url : '';
  $('phoneMissing').hidden = target.kind !== 'missing' && target.kind !== 'lan';
  $('phoneReady').hidden = target.kind === 'missing';
  $('phoneSameNet').hidden = target.kind === 'public' || target.kind === 'missing';
  $('phoneInstallLater').hidden = target.kind === 'public' || target.kind === 'missing';
  if (target.kind === 'missing') return;
  $('phoneUrl').value = target.url;
  $('phoneShare').hidden = typeof navigator.share !== 'function';
  try {
    const lib = await loadQrLib();
    $('phoneQr').innerHTML = qrSvg(lib, target.url);
    $('phoneQr').querySelector('svg').setAttribute('aria-label', t('phone_qr_alt', { url: target.url }));
  } catch {
    $('phoneQr').textContent = t('phone_qr_error');
  }
}

async function copy() {
  const input = $('phoneUrl');
  let ok = false;
  try { await navigator.clipboard.writeText(input.value); ok = true; } catch {
    // Plain http on the network is not a "secure context": no clipboard API.
    input.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
  }
  $('phoneStatus').textContent = ok ? t('phone_copied') : t('phone_copy_manual');
}

export function initPhonePanel() {
  const dialog = $('phoneDialog');
  if (!dialog) return;
  $('btnPhone')?.addEventListener('click', () => {
    $('phoneStatus').textContent = '';
    paint();
    dialog.showModal();
  });
  $('phoneClose').addEventListener('click', () => dialog.close());
  $('phoneLanToggle')?.addEventListener('click', toggleLan);
  $('phoneCopy').addEventListener('click', copy);
  $('phoneShare').addEventListener('click', () => {
    navigator.share({ title: 'Vispectra', url: $('phoneUrl').value }).catch(() => { /* closed */ });
  });
  $('phoneAddrForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = normalizeAddress($('phoneAddr').value);
    if (!url) { $('phoneAddrError').textContent = t('phone_addr_bad'); $('phoneAddr').focus(); return; }
    $('phoneAddrError').textContent = '';
    try { localStorage.setItem(LAN_KEY, url); } catch { /* private */ }
    paint();
  });
}
