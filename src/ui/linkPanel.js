// ============================================================
// UI — A LINK THAT OPENS AN ANALYSIS: asking, and sharing it
// ============================================================
// askLink: the one question before a link (#doi=…, #url=…) downloads
// anything: what it opens, from where, what is sent (nothing of the
// user's). openShare: the link of the deposit on screen, with its QR, for
// a poster or a paper. services/link.js makes and reads the links.
// ============================================================
import { t } from '../i18n.js';
import { qrSvg, qrMatrix, qrForPrint, qrRaster, loadQrLib, PUBLIC_URL } from '../services/qr.js';
import { pngWithDpi, jpegWithDpi } from '../services/raster.js';
import { linkFor, appLinkFor } from '../services/link.js';
import { hostOf } from '../services/remote.js';
import { downloadBlob } from '../util/dom.js';

const $ = (id) => document.getElementById(id);

/**
 * Asks before opening what a link points at.
 * @param {{ doi } | { url } | { error, value }} target
 * @returns {Promise<boolean>} true: open it
 */
export function askLink(target) {
  const dialog = $('linkDialog');
  if (!dialog) return Promise.resolve(false);
  const what = target.doi ? `doi:${target.doi}` : target.url || target.value || '';
  const host = target.doi ? 'zenodo.org' : hostOf(target.url || '') || '';
  $('linkWhat').textContent = what;
  const bad = !!target.error;
  $('linkText').textContent = bad ? t(`link.${target.error}`) : t(target.doi ? 'link_ask_doi' : 'link_ask_url', { host });
  $('linkSafe').hidden = bad;
  $('linkOpen').hidden = bad;
  const doiLink = $('linkDoiOrg');
  doiLink.hidden = !(bad && target.error === 'LINK_DOI_NOT_ZENODO');
  if (!doiLink.hidden) doiLink.href = `https://doi.org/${target.value}`;
  return new Promise((resolve) => {
    const done = (ok) => { dialog.removeEventListener('close', onClose); resolve(ok); };
    const onClose = () => done(dialog.returnValue === 'open');
    dialog.addEventListener('close', onClose);
    dialog.returnValue = '';
    dialog.showModal();
    (bad ? $('linkCancel') : $('linkOpen')).focus();
  });
}

/** The link (and its QR) that opens a deposit or a file. */
export async function openShare(target) {
  const dialog = $('shareDialog');
  if (!dialog || !(target?.doi || target?.url || target?.recipe)) return;
  const url = linkFor(PUBLIC_URL, target);
  $('shareUrl').value = url;
  // A recipe in the link itself (services/compact.js): the treatment, not the data.
  $('shareText').textContent = t(target.recipe ? 'share_text_recipe' : 'share_text');
  $('shareWhat').textContent = target.recipe
    ? `${t('share_recipe_what', { name: target.name || '—', n: url.length })}${target.left?.length ? ` ${t('share_recipe_left', { list: target.left.join(', ') })}` : ''}`
    : target.doi ? `doi:${target.doi}` : target.url;
  $('shareApp').textContent = appLinkFor(target);
  $('shareStatus').textContent = '';
  $('shareNative').hidden = typeof navigator.share !== 'function';
  dialog.showModal();
  try {
    const lib = await loadQrLib();
    $('shareQr').innerHTML = qrSvg(lib, url);
    $('shareQr').querySelector('svg').setAttribute('aria-label', t('phone_qr_alt', { url }));
  } catch {
    $('shareQr').textContent = t('phone_qr_error');
  }
}

const MARGIN = 4;
const INK = [20, 32, 43];

/**
 * The QR as a file for print, `cm` wide: SVG, PDF and EPS in vector;
 * PNG and JPEG at 600 dpi with whole pixels per module (sharp edges).
 */
async function saveQr(format, cm) {
  const url = $('shareUrl').value;
  if (!url) return;
  const lib = await loadQrLib();
  const m = qrMatrix(lib, url);
  const name = 'vispectra_qr';
  if (format === 'svg' || format === 'eps') {
    downloadBlob(qrForPrint(m, { cm, margin: MARGIN, format }), `${name}.${format}`, format === 'svg' ? 'image/svg+xml' : 'application/postscript');
  } else if (format === 'pdf') {
    const { jsPDF } = window.jspdf;
    const side = cm * 10, size = m.length + MARGIN * 2, k = side / size;
    const doc = new jsPDF({ unit: 'mm', format: [side, side], compress: true });
    doc.setProperties({ title: url, creator: 'Vispectra' });
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, side, side, 'F');
    doc.setFillColor(...INK);
    m.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (!row[c]) continue;
        let e = c;
        while (e + 1 < row.length && row[e + 1]) e++;
        doc.rect((c + MARGIN) * k, (r + MARGIN) * k, (e - c + 1) * k, k, 'F');
        c = e;
      }
    });
    downloadBlob(new Uint8Array(doc.output('arraybuffer')), `${name}.pdf`, 'application/pdf');
  } else {
    const plan = qrRaster(m.length, { cm, dpi: 600, margin: MARGIN });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = plan.pixels;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, plan.pixels, plan.pixels);
    ctx.fillStyle = `rgb(${INK.join(',')})`;
    m.forEach((row, r) => row.forEach((dark, c) => {
      if (dark) ctx.fillRect((c + MARGIN) * plan.module, (r + MARGIN) * plan.module, plan.module, plan.module);
    }));
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((res) => canvas.toBlob(res, mime, 0.95));
    const raw = new Uint8Array(await blob.arrayBuffer());
    downloadBlob(format === 'jpeg' ? jpegWithDpi(raw, plan.dpi) : pngWithDpi(raw, plan.dpi), `${name}.${format === 'jpeg' ? 'jpg' : 'png'}`, mime);
  }
  $('shareStatus').textContent = t('share_saved', { format: format.toUpperCase(), cm });
}

export function initLinkPanel() {
  const share = $('shareDialog');
  if (!share) return;
  $('shareCopy').addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText($('shareUrl').value); ok = true; } catch {
      $('shareUrl').select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
    }
    $('shareStatus').textContent = ok ? t('phone_copied') : t('phone_copy_manual');
  });
  $('shareNative').addEventListener('click', () => {
    navigator.share({ title: 'Vispectra', url: $('shareUrl').value }).catch(() => { /* closed */ });
  });
  $('shareSave').addEventListener('click', () => {
    const cm = Math.min(100, Math.max(1, Number($('shareCm').value) || 4));
    saveQr($('shareFormat').value, cm).catch(() => { $('shareStatus').textContent = t('phone_qr_error'); });
  });
}
