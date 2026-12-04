// ============================================================
// PLOT — RICH TEXT: superscripts written as ^ in a label
// ============================================================
//   "×10^−8"        → ×10 with −8 raised
//   "e^(0.042·x)"   → e with 0.042·x raised (the parentheses go)
//   "x^2", "x^b"    → a run of digits, signs, dots or letters
// Used for legend entries (trendline equations) in the SVG and for the
// equation in the results panel (HTML <sup>). Plain text otherwise.
// ============================================================

/** Splits text into [{ text, sup: Part[] }]: plain runs and raised groups. */
export function parseSuperscripts(s) {
  const out = [];
  let plain = '';
  let i = 0;
  while (i < s.length) {
    if (s[i] !== '^') { plain += s[i++]; continue; }
    let body = null;
    if (s[i + 1] === '(') {
      let depth = 0, j = i + 1;
      for (; j < s.length; j++) {
        if (s[j] === '(') depth++;
        else if (s[j] === ')' && --depth === 0) break;
      }
      if (j < s.length) { body = s.slice(i + 2, j); i = j + 1; }
    } else {
      const m = /^[−\-+]?[0-9.]+|^[A-Za-z]+/.exec(s.slice(i + 1));
      if (m) { body = m[0]; i += 1 + m[0].length; }
    }
    if (body === null) { plain += s[i++]; continue; }
    if (plain) out.push({ text: plain });
    plain = '';
    out.push({ sup: parseSuperscripts(body) });
  }
  if (plain) out.push({ text: plain });
  return out;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Fills an SVG <text> (or <tspan>) with the label, superscripts raised. */
export function setSvgRichText(el, s) {
  while (el.firstChild) el.removeChild(el.firstChild);
  if (!String(s).includes('^')) { el.textContent = s; return; }
  const add = (parent, parts) => {
    for (const p of parts) {
      if (p.text !== undefined) {
        parent.appendChild(document.createTextNode(p.text));
      } else {
        const ts = document.createElementNS(SVG_NS, 'tspan');
        ts.setAttribute('baseline-shift', 'super');
        ts.setAttribute('font-size', '0.7em');
        add(ts, p.sup);
        parent.appendChild(ts);
      }
    }
  };
  add(el, parseSuperscripts(String(s)));
}

/** Fills an HTML element with the label, superscripts as <sup>. */
export function setHtmlRichText(el, s) {
  el.textContent = '';
  const add = (parent, parts) => {
    for (const p of parts) {
      if (p.text !== undefined) parent.append(p.text);
      else {
        const sup = document.createElement('sup');
        add(sup, p.sup);
        parent.append(sup);
      }
    }
  };
  add(el, parseSuperscripts(String(s)));
}
