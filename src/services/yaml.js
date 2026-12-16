// ============================================================
// YAML — Minimal parser + stringifier (Vanilla JS)
// ============================================================
// Supports: scalars, nested objects, arrays of scalars/objects,
// single-line strings, numbers, booleans, null, comments (# on their
// own line or after a value), and single-line flow collections
// ([300, 600], {match: "^Abs", width: 2}) — what people write by hand
// in a recipe. A string that starts with [ or { and ends with ] or }
// is read as a collection: quote regexes like "[Aa]bs".
// Does NOT support: anchors, aliases, multi-doc, tags, block scalars,
// flow collections spanning several lines.
// ============================================================

// A key in quotes ('*_07*', "a: b") is read without them; the quotes
// must match.
const QUOTED_KEY = /^(["'])(.*)\1$/s;
// A key written back in quotes when it would not read as plain: it starts
// with a sign of YAML (*, &, !, ', ", {, [, #…) or holds ': ' or ' #'.
const NEEDS_QUOTES = /^[\s*&!|>'"%@`#?{}[\],-]|: | #|\s$/;
const keyText = (k) => (NEEDS_QUOTES.test(k) ? `'${String(k).replace(/'/g, "''")}'` : k);

export function parseYAML(text) {
  const lines = [];
  text.split('\n').forEach((rawLine, i) => {
    const raw = stripComment(rawLine);
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const indent = raw.length - raw.trimStart().length;
    lines.push({ content: trimmed, indent, num: i + 1 });
  });

  let pos = 0;

  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    const first = lines[pos];
    if (first.indent < indent) return null;
    if (first.content.startsWith('-')) return parseArray(first.indent);
    return parseObject(first.indent);
  }

  function parseArray(indent) {
    const arr = [];
    while (pos < lines.length && lines[pos].indent === indent && lines[pos].content.startsWith('-')) {
      const line = lines[pos];
      let rest = line.content.slice(1).trim();
      pos++;

      if (rest === '') {
        if (pos < lines.length && lines[pos].indent > indent) {
          arr.push(parseBlock(lines[pos].indent));
        } else {
          arr.push(null);
        }
      } else if (/^[[{]/.test(rest) || /^'(?:[^']|'')*'$/.test(rest) || /^"(?:[^"\\]|\\.)*"$/.test(rest)) {
        // A collection, or a quoted string (a ': ' inside does not make it a key)
        arr.push(parseScalar(rest));
      } else if (/^[^:]+:\s/.test(rest) || /^[^:]+:$/.test(rest)) {
        // Inline object start
        const obj = {};
        const colonIdx = rest.indexOf(':');
        const key = rest.slice(0, colonIdx).trim().replace(QUOTED_KEY, '$2');
        const val = rest.slice(colonIdx + 1).trim();

        if (val === '') {
          obj[key] = (pos < lines.length && lines[pos].indent > indent)
            ? parseBlock(lines[pos].indent)
            : null;
        } else {
          obj[key] = parseScalar(val);
        }

        // Additional keys on following lines (deeper indent)
        while (pos < lines.length && lines[pos].indent > indent) {
          const next = lines[pos];
          const nc = next.content.indexOf(':');
          if (nc === -1) break;
          const nkey = next.content.slice(0, nc).trim().replace(QUOTED_KEY, '$2');
          const nval = next.content.slice(nc + 1).trim();
          pos++;
          if (nval === '') {
            obj[nkey] = (pos < lines.length && lines[pos].indent > next.indent)
              ? parseBlock(lines[pos].indent)
              : null;
          } else {
            obj[nkey] = parseScalar(nval);
          }
        }
        arr.push(obj);
      } else {
        arr.push(parseScalar(rest));
      }
    }
    return arr;
  }

  function parseObject(indent) {
    const obj = {};
    while (pos < lines.length && lines[pos].indent === indent) {
      const line = lines[pos];
      if (line.content.startsWith('-')) break;

      const colonIdx = line.content.indexOf(':');
      if (colonIdx === -1) throw new Error(`Line ${line.num}: expected 'key: value'`);

      const key = line.content.slice(0, colonIdx).trim().replace(QUOTED_KEY, '$2');
      const val = line.content.slice(colonIdx + 1).trim();
      pos++;

      if (val === '') {
        if (pos < lines.length && lines[pos].indent > indent) {
          obj[key] = parseBlock(lines[pos].indent);
        } else {
          obj[key] = null;
        }
      } else {
        obj[key] = parseScalar(val);
      }
    }
    return obj;
  }

  if (lines.length === 0) return {};
  return parseBlock(lines[0].indent);
}

/**
 * Removes a trailing comment: a # at the start of the line or after a
 * space, outside quotes.
 */
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).replace(/\s+$/, '');
  }
  return line;
}

/** Splits flow-collection items on commas at depth 0, outside quotes. */
function splitFlow(body) {
  const items = [];
  let depth = 0, quote = null, start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0) { items.push(body.slice(start, i)); start = i + 1; }
  }
  items.push(body.slice(start));
  return items.map((x) => x.trim()).filter((x, k, all) => x !== '' || all.length > 1);
}

function parseFlow(str) {
  const body = str.slice(1, -1).trim();
  if (str[0] === '[') return body === '' ? [] : splitFlow(body).map(parseScalar);
  const obj = {};
  if (body === '') return obj;
  for (const item of splitFlow(body)) {
    let quote = null, colon = -1;
    for (let i = 0; i < item.length; i++) {
      const c = item[i];
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === ':') { colon = i; break; }
    }
    if (colon === -1) throw new Error(`Expected 'key: value' in {${body}}`);
    const key = item.slice(0, colon).trim().replace(QUOTED_KEY, '$2');
    obj[key] = parseScalar(item.slice(colon + 1).trim());
  }
  return obj;
}

function parseScalar(str) {
  if ((str.startsWith('[') && str.endsWith(']')) || (str.startsWith('{') && str.endsWith('}'))) return parseFlow(str);
  if (str === 'null' || str === '~') return null;
  if (str === 'true') return true;
  if (str === 'false') return false;
  if (/^-?\d+$/.test(str)) return parseInt(str, 10);
  // Decimals and scientific notation: 0.5, .5, 5., 1e-7, 1.5E+3, +2
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(str)) return parseFloat(str);
  // Double quotes have escapes (\n, \", \\, \uXXXX: what stringify
  // writes with JSON.stringify); in single quotes '' is a quote.
  if (str.length >= 2 && str.startsWith('"') && str.endsWith('"')) {
    try { return JSON.parse(str); } catch { return str.slice(1, -1); }
  }
  if (str.length >= 2 && str.startsWith("'") && str.endsWith("'")) return str.slice(1, -1).replace(/''/g, "'");
  return str;
}

// ------------------------------------------------------------
// Stringify
// ------------------------------------------------------------
export function stringifyYAML(obj, indent = 0) {
  const pad = '  '.repeat(indent);
  const lines = [];

  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) {
      lines.push(`${pad}${keyText(key)}: null`);
    } else if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push(`${pad}${keyText(key)}: []`);
      } else {
        lines.push(`${pad}${keyText(key)}:`);
        for (const item of value) {
          if (item !== null && typeof item === 'object') {
            const sub = stringifyYAML(item, indent + 2).split('\n');
            lines.push(`${pad}  - ${sub[0].trimStart()}`);
            for (let i = 1; i < sub.length; i++) lines.push(sub[i]);
          } else {
            lines.push(`${pad}  - ${formatScalar(item)}`);
          }
        }
      }
    } else if (typeof value === 'object') {
      const sub = stringifyYAML(value, indent + 1);
      if (sub === '') {
        lines.push(`${pad}${keyText(key)}: {}`);
      } else {
        lines.push(`${pad}${keyText(key)}:`);
        lines.push(sub);
      }
    } else {
      lines.push(`${pad}${keyText(key)}: ${formatScalar(value)}`);
    }
  }

  return lines.join('\n');
}

function formatScalar(value) {
  if (typeof value === 'string') {
    if (/^[\d.+-]/.test(value) || value === 'true' || value === 'false' ||
        value === 'null' || value === '' || /[:#\n]/.test(value) ||
        // Read back as a collection, a quoted string, an alias…; or spaces lost.
        /^[[\]{}'"&*!|>%@`,?]/.test(value) || value !== value.trim()) {
      return JSON.stringify(value);
    }
    return value;
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return isFinite(value) ? String(value) : 'null';
  if (value === null || value === undefined) return 'null';
  return JSON.stringify(value);
}
