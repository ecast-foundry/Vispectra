// ============================================================
// UTIL — DOM: build elements and download files, one way everywhere
// ============================================================
// Every panel builds its DOM with h() / el() and every file leaves the
// app through downloadBlob(): a fix here reaches all of them (in the
// desktop app it goes through the system's "Save as", src/desktop.js).
// ============================================================

import { isDesktop, saveDesktop } from '../desktop.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * An HTML element with attributes and children.
 * attrs: class → className; value → .value (the live property, not the
 * initial attribute); onX → listener for event X; true → empty attribute;
 * false / null / undefined → left out. Children may be nested arrays;
 * null / undefined children are skipped, strings become text.
 */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') node.className = v;
    else if (k === 'value') node.value = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined) node.append(c);
  return node;
}

/** The short form: a tag, its class and its text. */
export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** An SVG element; null / undefined attributes are left out. */
export function svgEl(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  return node;
}

/**
 * Hands `data` (text, bytes or a Blob) to the browser as a file.
 * The object URL is revoked a moment later, not at once: revoking it in
 * the same tick cancels the download in some browsers.
 * In the desktop app: the system's "Save as"; resolves to the path or null.
 */
export function downloadBlob(data, fileName, type = 'application/octet-stream') {
  if (isDesktop()) return saveDesktop(data, fileName, type);
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
