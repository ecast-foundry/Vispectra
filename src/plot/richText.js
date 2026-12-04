// ============================================================
// PLOT — RICH TEXT: superscripts written as ^ in a label
// ============================================================
//   "×10^−8"        → ×10 with −8 raised
//   "e^(0.042·x)"   → e with 0.042·x raised (the parentheses go)
//   "x^2", "x^b"    → a run of digits, signs, dots or letters
//   "TiO_2", "E_(g)" → subscripts the same way, where asked
//                      ({ subscripts: true }: annotations; not in series
//                      names, where file names use '_')
// Used for legend entries (trendline equations) in the SVG and for the
// equation in the results panel (HTML <sup>). Plain text otherwise.
// ============================================================

/** Splits text into [{ text, sup: Part[] }]: plain runs and raised groups. */
export function parseSuperscripts(s, { subscripts = false } = {}) {
  const out = [];
  let plain = '';
  let i = 0;
  while (i < s.length) {
    const mark = s[i];
    if (mark !== '^' && !(subscripts && mark === '_')) { plain += s[i++]; continue; }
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
    out.push(mark === '^' ? { sup: parseSuperscripts(body, { subscripts }) } : { sub: parseSuperscripts(body, { subscripts }) });
  }
  if (plain) out.push({ text: plain });
  return out;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * How far a subscript goes down, as a length: the keyword 'sub' takes the
 * font's own offset, and Computer Modern's puts it almost on the next
 * line. −0.3em of the 0.7em subscript ≈ 0.2 of the text's size.
 */
export const SUB_SHIFT = '-0.3em';

/** Fills an SVG <text> (or <tspan>) with the label, superscripts raised. */
export function setSvgRichText(el, s, { subscripts = false } = {}) {
  while (el.firstChild) el.removeChild(el.firstChild);
  if (!String(s).includes('^') && !(subscripts && String(s).includes('_'))) { el.textContent = s; return; }
  const add = (parent, parts) => {
    for (const p of parts) {
      if (p.text !== undefined) {
        parent.appendChild(document.createTextNode(p.text));
      } else {
        const ts = document.createElementNS(SVG_NS, 'tspan');
        ts.setAttribute('baseline-shift', p.sup ? 'super' : SUB_SHIFT);
        ts.setAttribute('font-size', '0.7em');
        add(ts, p.sup || p.sub);
        parent.appendChild(ts);
      }
    }
  };
  add(el, parseSuperscripts(String(s), { subscripts }));
}

/** Fills an HTML element with the label, superscripts as <sup>. */
export function setHtmlRichText(el, s) {
  el.textContent = '';
  const add = (parent, parts) => {
    for (const p of parts) {
      if (p.text !== undefined) parent.append(p.text);
      else {
        const sup = document.createElement(p.sup ? 'sup' : 'sub');
        add(sup, p.sup || p.sub);
        parent.append(sup);
      }
    }
  };
  add(el, parseSuperscripts(String(s)));
}
