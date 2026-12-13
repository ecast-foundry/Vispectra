// ============================================================
// PLOT — RICH TEXT: a little LaTeX in any label
// ============================================================
//   "×10^−8", "e^(0.042·x)", "x^{2n}"  → raised (the brackets go)
//   "TiO_2", "E_(g)", "E_{g}"          → lowered, where asked
//                       ({ subscripts: true }: annotations, poster; not in
//                       series names, where file names use '_')
//   "\textbf{…}", "\textit{…}", "\emph{…}", "\mathrm{…}" → bold, italic, upright
//   "$E_g = h\nu$"     → math: _ and ^ always work, Latin letters italic
//   "\alpha", "\Delta", "\pm", "\AA", "\degree", "\rightarrow"… → α Δ ± Å ° →
//   "\{ \} \_ \^ \$ \\" → the character itself
// Unknown commands stay as written. Used in the SVG (tspans), the results
// panel (HTML) and the infographic's poster (markup).
// ============================================================

/** LaTeX names → characters (Greek letters and the usual symbols). */
export const SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
  iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ',
  phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷', degree: '°', circ: '°', AA: 'Å', angstrom: 'Å', permil: '‰',
  approx: '≈', sim: '∼', simeq: '≃', propto: '∝', neq: '≠', ne: '≠', leq: '≤', le: '≤', geq: '≥', ge: '≥', ll: '≪', gg: '≫', equiv: '≡',
  infty: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏', int: '∫', sqrt: '√', hbar: 'ħ', ell: 'ℓ',
  rightarrow: '→', to: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftrightarrow: '⇔', rightleftharpoons: '⇌',
  uparrow: '↑', downarrow: '↓', minus: '−', prime: '′', dagger: '†', bullet: '•', ldots: '…', dots: '…', quad: ' ', qquad: '  ',
};

// Formatting commands and what they make.
const STYLES = { textbf: 'bold', mathbf: 'bold', textit: 'italic', emph: 'italic', mathit: 'italic', textrm: 'roman', mathrm: 'roman', text: 'roman', textup: 'roman' };
// Escaped characters: kept apart while parsing.
const ESC = { '{': '', '}': '', _: '', '^': '', $: '', '\\': '', '%': '', '&': '', '#': '' };
const UNESC = Object.fromEntries(Object.entries(ESC).map(([k, v]) => [v, k]));
const unescape = (s) => s.replace(/[-]/g, (c) => UNESC[c]);

/** The body of a group opening at s[i] ('{' or '('), and the index after it; null if unclosed. */
function group(s, i) {
  const open = s[i], close = open === '{' ? '}' : ')';
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === open) depth++;
    else if (s[j] === close && --depth === 0) return { body: s.slice(i + 1, j), end: j + 1 };
  }
  return null;
}

/** Escapes and \thin spaces out of the way, symbol names into characters. */
function prepare(s) {
  return String(s)
    .replace(/\\([{}_^$\\%&#])/g, (_, c) => ESC[c])
    .replace(/\\,/g, ' ').replace(/\\;/g, ' ').replace(/\\!/g, '')
    // "\degree{}C": empty braces after a symbol end its name (as in LaTeX).
    .replace(/\\([A-Za-z]+)(?:\{\}|(?![A-Za-z]))/g, (m, name) => (SYMBOLS[name] !== undefined && !STYLES[name] ? SYMBOLS[name] : m));
}

/**
 * Splits text into parts: { text } runs and { sup | sub | bold | italic |
 * roman: Part[] } groups.
 */
export function parseRichText(s, { subscripts = false } = {}) {
  return parse(prepare(s), { subscripts, math: false });
}
/** Kept for the callers that only knew superscripts. */
export const parseSuperscripts = parseRichText;

function parse(s, { subscripts, math }) {
  const out = [];
  let plain = '';
  const flush = () => {
    if (!plain) return;
    if (math) {
      // In math, Latin letters are italic (as LaTeX sets them).
      for (const m of plain.matchAll(/([A-Za-z]+)|([^A-Za-z]+)/g)) out.push(m[1] ? { italic: [{ text: unescape(m[1]) }] } : { text: unescape(m[2]) });
    } else {
      out.push({ text: unescape(plain) });
    }
    plain = '';
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    // \textbf{…} and the other styles
    if (c === '\\') {
      const m = /^\\([A-Za-z]+)\s*\{/.exec(s.slice(i));
      if (m && STYLES[m[1]]) {
        const g = group(s, i + m[0].length - 1);
        if (g) {
          flush();
          out.push({ [STYLES[m[1]]]: parse(g.body, { subscripts, math: STYLES[m[1]] === 'roman' ? false : math }) });
          i = g.end;
          continue;
        }
      }
      plain += c; i++; continue;
    }
    // $…$: math
    if (c === '$') {
      const j = s.indexOf('$', i + 1);
      if (j > i + 1) {
        flush();
        out.push(...parse(s.slice(i + 1, j), { subscripts: true, math: true }));
        i = j + 1;
        continue;
      }
      plain += c; i++; continue;
    }
    // ^ and _
    if (c === '^' || ((subscripts || math) && c === '_')) {
      let body = null;
      if (s[i + 1] === '{' || s[i + 1] === '(') {
        const g = group(s, i + 1);
        if (g) { body = g.body; i = g.end; }
      } else {
        const m = math ? /^\S/u.exec(s.slice(i + 1)) : /^[−\-+]?[0-9.]+|^[A-Za-z]+/.exec(s.slice(i + 1));
        if (m) { body = m[0]; i += 1 + m[0].length; }
      }
      if (body === null) { plain += s[i++]; continue; }
      flush();
      out.push({ [c === '^' ? 'sup' : 'sub']: parse(body, { subscripts, math }) });
      continue;
    }
    plain += c; i++;
  }
  flush();
  return merge(out);
}

/** Neighbouring plain runs joined (fewer nodes). */
function merge(parts) {
  const out = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (p.text !== undefined && last && last.text !== undefined) last.text += p.text;
    else out.push(p);
  }
  return out;
}

const kindOf = (p) => (p.sup ? 'sup' : p.sub ? 'sub' : p.bold ? 'bold' : p.italic ? 'italic' : p.roman ? 'roman' : null);

/** The text as it reads, without its marks (to measure it, to search it). */
export function plainRichText(s, opts) {
  const flat = (parts) => parts.map((p) => (p.text !== undefined ? p.text : flat(p[kindOf(p)]))).join('');
  return flat(parseRichText(s, opts));
}

/** True when the label has marks to draw (else it is set as plain text). */
export const hasMarks = (s, { subscripts = false } = {}) => /[\^\\$]/.test(s) || (subscripts && s.includes('_'));

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * How far a subscript goes down, as a length: the keyword 'sub' takes the
 * font's own offset, and Computer Modern's puts it almost on the next
 * line. −0.3em of the 0.7em subscript ≈ 0.2 of the text's size.
 */
export const SUB_SHIFT = '-0.3em';

const TSPAN = {
  sup: [['baseline-shift', 'super'], ['font-size', '0.7em']],
  sub: [['baseline-shift', SUB_SHIFT], ['font-size', '0.7em']],
  bold: [['font-weight', 'bold']],
  italic: [['font-style', 'italic']],
  roman: [['font-style', 'normal']],
};

/** Fills an SVG <text> (or <tspan>) with the label, its marks drawn. */
export function setSvgRichText(el, s, { subscripts = false } = {}) {
  while (el.firstChild) el.removeChild(el.firstChild);
  if (!hasMarks(String(s), { subscripts })) { el.textContent = s; return; }
  const add = (parent, parts) => {
    for (const p of parts) {
      if (p.text !== undefined) { parent.appendChild(document.createTextNode(p.text)); continue; }
      const kind = kindOf(p);
      const ts = document.createElementNS(SVG_NS, 'tspan');
      for (const [k, v] of TSPAN[kind]) ts.setAttribute(k, v);
      add(ts, p[kind]);
      parent.appendChild(ts);
    }
  };
  add(el, parseRichText(String(s), { subscripts }));
}

/** The label as SVG markup (tspans), for documents written as text. */
export function richTextSvgMarkup(s, { subscripts = false, esc = (t) => t } = {}) {
  const out = (parts) => parts.map((p) => {
    if (p.text !== undefined) return esc(p.text);
    const kind = kindOf(p);
    return `<tspan ${TSPAN[kind].map(([k, v]) => `${k}="${v}"`).join(' ')}>${out(p[kind])}</tspan>`;
  }).join('');
  return out(parseRichText(String(s), { subscripts }));
}

/** Fills an HTML element with the label: <sup>, <sub>, <b>, <i>. */
export function setHtmlRichText(el, s) {
  el.textContent = '';
  const TAG = { sup: 'sup', sub: 'sub', bold: 'b', italic: 'i', roman: 'span' };
  const add = (parent, parts) => {
    for (const p of parts) {
      if (p.text !== undefined) { parent.append(p.text); continue; }
      const kind = kindOf(p);
      const e = document.createElement(TAG[kind]);
      if (kind === 'roman') e.style.fontStyle = 'normal';
      add(e, p[kind]);
      parent.append(e);
    }
  };
  add(el, parseRichText(String(s)));
}
