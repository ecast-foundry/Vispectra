// ============================================================
// UI — "Take it to your phone": a QR of where Vispectra is
// ============================================================
// On the computer: scan it with the phone's camera. On a phone: show it
// to another phone, or pass the link with the share sheet. The address
// comes from services/qr.js (public, this page, or typed once).
// ============================================================
import { t } from '../i18n.js';
import { shareTarget, normalizeAddress, qrSvg, loadQrLib, LAN_KEY } from '../services/qr.js';

const $ = (id) => document.getElementById(id);
const saved = () => { try { return localStorage.getItem(LAN_KEY) || ''; } catch { return ''; } };

async function paint() {
  const target = shareTarget(window.location, { saved: saved() });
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
