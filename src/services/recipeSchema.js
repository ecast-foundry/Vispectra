// ============================================================
// SERVICES — RECIPE SCHEMA: what a recipe may say, and checking it
// ============================================================
// Every section of a recipe (services/recipe.js) and of a saved config
// (services/config.js), with what each key accepts:
//   - the figure and the data come from services/configSpec.js, the same
//     lists config.js reads with;
//   - the treatment comes from the operations themselves: each step's
//     type is an operation id, and its parameters are the ones that
//     operation declares (science/pipeline/builtins.js);
//   - files: the data a recipe expects (name, size, SHA-256, where to
//     get them), and source: where the whole set lives (a DOI, a URL).
// From it:
//   validateRecipe(config) → problems, each with where it is (path), a
//     code and its parameters; a misspelt key or operation gets a
//     suggestion. A recipe with problems still applies: what is wrong
//     is left out, and said (no silent guesses, ADR-0107).
//   recipeJsonSchema() → the same as a JSON Schema (2020-12), for
//     editors and for assistants that write recipes
//     (docs/recipe.schema.json, written by tools/recipe-schema.mjs).
// Pure: no DOM, no state.
// ============================================================

import { unsafeReason } from './safeRegex.js';
import { CONFIG_SECTIONS } from './configSpec.js';
import { listOperations, getOperation, resolveParams } from '../science/pipeline/registry.js';
import { METRICS, FORMATS, RECIPE_FORMAT } from './recipe.js';
import { symbolOf } from '../ui/elements.js';
import scienceEn from '../../locales/science.en.js';

// ── The recipe's own sections ──

const num = (desc, more = {}) => ({ type: 'number', desc, ...more });
const int = (desc, more = {}) => ({ type: 'integer', desc, ...more });
const bool = (desc) => ({ type: 'boolean', desc });
const str = (desc, more = {}) => ({ type: 'string', desc, ...more });
const oneOf = (values, desc) => ({ type: 'string', enum: values, desc });
const range = (desc) => ({ type: 'array', items: num(''), minItems: 2, maxItems: 2, desc: `${desc} [from, to]` });
const indices = (desc) => ({ type: 'array', items: int('', { min: 0 }), desc });

const pattern = str('A name pattern (regular expression, any case).');

/** Hex digits of a SHA-256: the whole 64, or its first 16 or more (enough to tell files apart). */
export const SHA256_PATTERN = '^[0-9a-fA-F]{16,64}$';
const DOI_PATTERN = '^10\\.\\d{4,9}/\\S+$';
const HTTPS_PATTERN = '^https://\\S+$';

export const RECIPE_SECTIONS_SPEC = {
  vispectra: int(`The recipe format it was written in (${RECIPE_FORMAT} today; without it, 1). A newer one is still applied, and what is not known is said.`, { min: 1 }),
  recipe: {
    anyOf: [str('Its name.'), {
      type: 'object', desc: 'What the recipe is: shown, not applied.',
      props: { name: str('Its name.'), description: str('What it does.'), author: str('Who wrote it.') },
    }],
    desc: 'The recipe\'s name, description and author.',
  },
  columns: {
    type: 'object', desc: 'Which columns are X and Y: by index, or by criteria resolved on each file.',
    props: {
      x: {
        anyOf: [{ type: 'null' }, int('', { min: 0 }), pattern, {
          type: 'object', desc: 'X by its name.',
          props: { match: pattern, monotonic: bool('Only a column that always grows or always falls.') },
        }],
        desc: 'The X column: an index, a name pattern, or {match, monotonic}.',
      },
      y: {
        anyOf: [oneOf(['all', 'first'], ''), indices(''), pattern, {
          type: 'object', desc: 'Y columns by criteria.',
          props: {
            match: pattern,
            exclude: str('Columns whose name matches this are left out.'),
            drop_flat: bool('Leave out columns that do not change.'),
            min_range: num('Leave out columns whose range is smaller.', { min: 0 }),
            top: int('Keep only the first N by the metric.', { min: 1 }),
            by: oneOf(METRICS, 'The metric for top.'),
          },
        }],
        desc: 'The Y columns: all, first, indices, a name pattern, or criteria.',
      },
      discard: indices('Columns left out.'),
      selected_y: { anyOf: [{ type: 'null' }, oneOf(['all', 'first'], ''), indices('')], desc: 'The Y columns shown (as a saved config writes them).' },
    },
  },
  labels: {
    type: 'object', desc: 'Legend names rewritten from the column names.',
    props: { replace: str('A regular expression on the column name.'), with: str('What replaces it ($1, $2… for its groups).') },
  },
  times: oneOf(['header'], 'header: take the times written in the column names (t_30s, 15 min…).'),
  open_several: oneOf(['together', 'each'], 'Several files at once (without export.auto): together, curves of one figure (one X, the others interpolated onto it); each, one figure per file, listed. Absent: asked once, with a proposal.'),
  layout: oneOf(['apply', 'keep', 'ask'], 'For tables that need one more step (spectra in rows…): take the proposed reading, keep the table, or ask.'),
  focus: {
    type: 'object', desc: 'The view window, found on the treated data.',
    props: {
      x: {
        anyOf: [range('Fixed limits.'), {
          type: 'object', desc: 'Limits found on the data.',
          props: {
            around: { anyOf: [oneOf(['max', 'min'], ''), num('')], desc: 'Centred on the maximum, the minimum, or an x.' },
            width: num('Width of the window around it.', { exclusiveMin: 0 }),
            in: range('Where to look for it.'),
            signal: num('Where any curve is above this fraction of its peak.', { exclusiveMin: 0, max: 1 }),
          },
        }],
        desc: 'X limits: [from, to], {around, width, in}, or {signal}.',
      },
      y: {
        anyOf: [oneOf(['auto'], ''), range('Fixed limits.'), {
          type: 'object', desc: 'Y from the data with a margin.',
          props: { pad: num('Margin, as a fraction of the range.', { min: 0 }), from: num('Start Y here (often 0).') },
        }],
        desc: 'Y limits: auto, [from, to], or {pad, from}.',
      },
    },
  },
  highlight: {
    anyOf: [pattern, indices(''), {
      type: 'object', desc: 'Which curves stand out.',
      props: {
        series: { anyOf: [pattern, indices('')], desc: 'By name pattern or by index.' },
        top: int('The first N by the metric.', { min: 1 }),
        by: oneOf(METRICS, 'The metric for top.'),
        others: oneOf(['fade', 'hide', 'keep'], 'What happens to the rest: faded, hidden, or kept as they are.'),
      },
    }],
    desc: 'Curves that stand out; the rest fade or hide.',
  },
  expect: {
    type: 'object', desc: 'What the recipe was written for: a file that does not look like it is asked about first.',
    props: {
      x_range: range('The X range it expects.'),
      min_series: int('At least this many curves.', { min: 1 }),
      columns: { anyOf: [int('The number of columns (X included).', { min: 1 }), range('Between this many columns (X included).')], desc: 'How many columns its files have: n, or [min, max]. Used to choose the recipe of a file by its content.' },
      header: str('A regular expression the file\'s header matches (column names and the lines above the data); any case. Used to choose the recipe of a file by its content.'),
    },
  },
  export: {
    type: 'object', desc: 'How the figure is exported.',
    props: {
      format: { ...oneOf(FORMATS, 'File format.'), caseInsensitive: true },
      transparent: bool('Transparent background (PNG, SVG).'),
      width: num('Width (px at 96 dpi).', { exclusiveMin: 0 }),
      height: num('Height (px at 96 dpi).', { exclusiveMin: 0 }),
      dpi: num('Resolution of PNG or JPEG.', { min: 72, max: 2400 }),
      name: str('File name: {file}, {recipe} and {date} are replaced.'),
      auto: bool('Export each file right after the recipe is applied.'),
      report: { anyOf: [bool(''), oneOf(['html', 'md', 'json'], '')], desc: 'With the figure, its report: true or html (to read or print, with the figure inside), md (the summary) or json (for programs).' },
    },
  },
  files: {
    type: 'array', desc: 'The data the recipe expects. Vispectra waits for them, and checks they are the same ones by their SHA-256.',
    items: {
      anyOf: [str('A file name.'), {
        type: 'object', desc: 'A file, or a group of files by pattern.',
        props: {
          name: str('Its name; it may carry its folder (drs/blanco.csv).'),
          size: int('Its size in bytes.', { min: 0 }),
          sha256: str('Its SHA-256 in hex: all 64 digits, or the first 16 or more.', { pattern: SHA256_PATTERN, format: 'sha256' }),
          url: str('Where to download it (https).', { pattern: HTTPS_PATTERN, format: 'https' }),
          match: str('Instead of a name: a pattern (*.csv, muestra_*.txt).'),
          count: int('With match: how many files.', { min: 1 }),
        },
      }],
    },
  },
  source: {
    type: 'object', desc: 'Where the data live as a whole: a deposit with its DOI, or an address.',
    props: {
      doi: str('The deposit\'s DOI (10.5281/zenodo.…).', { pattern: DOI_PATTERN, format: 'doi' }),
      url: str('An address (https) of the deposit or of a .zip.', { pattern: HTTPS_PATTERN, format: 'https' }),
    },
  },
  pipeline: { type: 'pipeline', desc: 'The treatment: steps applied in order; each type is an operation and its parameters are its own.' },
  design: {
    type: 'object', desc: 'A designed experiment: the file is a table of runs (one row per run). Its columns, by name: factors or mixture components, and responses; the model fitted to each response and its figure.',
    props: {
      factors: {
        anyOf: [{ type: 'array', items: str('A column name.'), desc: '' }, {
          type: 'map', desc: 'Each factor by its column name.',
          values: {
            anyOf: [{ type: 'null' }, { type: 'array', items: { anyOf: [num(''), str('')], desc: '' }, desc: '' }],
            desc: 'Its range [low, high] (coded −1 … +1), or its levels [UV, Vis] (a categorical factor); null: from the column.',
          },
        }],
        desc: 'Process factors: {name: [low, high]}, levels, or a list of names.',
      },
      components: {
        type: 'map', desc: 'Mixture components by column name, with their bounds [lower, upper] (L-pseudo-components from the lower ones).',
        values: { anyOf: [{ type: 'null' }, range('Bounds.')], desc: 'Bounds [lower, upper].' },
      },
      total: num('What the components add up to (1, 100…; none: from the rows).', { exclusiveMin: 0 }),
      responses: {
        anyOf: [{ type: 'array', items: str('A column name.'), desc: '' }, {
          type: 'map', desc: 'Each response by its column name.',
          values: {
            anyOf: [{ type: 'null' }, {
              type: 'object', desc: 'Its goal, for desirability.',
              props: {
                goal: oneOf(['maximize', 'minimize', 'target', 'none'], 'What is wanted of it.'),
                low: num('Below this: not acceptable (maximize) or fully good (minimize).'),
                high: num('Above this: fully good (maximize) or not acceptable (minimize).'),
                target: num('With goal target: the value wanted.'),
                weight: num('Shape of its desirability (1: linear).', { exclusiveMin: 0 }),
                importance: num('Its weight in the overall desirability.', { exclusiveMin: 0 }),
                from: str('Filled from the spectra treated in the same run: the result field (Eg, k…) of the file named in each row.'),
                file_column: str('With from: the column with each run\'s file (File).'),
                replicates: { anyOf: [{ type: 'array', items: str('A column.'), desc: '' }, int('', { min: 2, max: 50 })], desc: 'The measurement repeated in each run: its columns, or how many ("<name> 1" …). The run\'s value is their mean; the repeats give its spread (S/N).' },
              },
            }],
            desc: '',
          },
        }],
        desc: 'The responses: {name: {goal, low, high}} or a list of names.',
      },
      model: oneOf(['linear', 'interactions', 'quadratic', 'scheffe_linear', 'scheffe_quadratic', 'scheffe_special_cubic', 'scheffe_cubic'], 'The model: process (coded units) or Scheffé for mixtures.'),
      process_model: oneOf(['linear', 'interactions', 'quadratic'], 'With components and factors together: the process model crossed with the Scheffé one (default linear).'),
      crossing: oneOf(['kcv', 'full'], 'kcv: each component\'s blending times each factor, plus the factors\' own interactions and squares (Kowalski–Cornell–Vining); full: every mixture term times every process term.'),
      taguchi: {
        anyOf: [{ type: 'boolean', desc: '' }, {
          type: 'object', desc: '',
          props: { sn: oneOf(['larger', 'smaller', 'nominal'], 'Larger is better, smaller is better, nominal is best (none: from each response\'s goal).') },
        }],
        desc: 'Taguchi\'s analysis: S/N per run and per level of each factor, the best levels, and the mean and ln s modelled apart (the model is linear unless another is given).',
      },
      reduce: num('Drop terms whose p is above this, one at a time, keeping the model hierarchical (0.05, 0.1).', { exclusiveMin: 0, max: 0.5 }),
      figure: {
        type: 'object', desc: 'The figure of the design (it replaces the X–Y figure).',
        props: {
          kind: oneOf(['contour', 'ternary', 'surface3d', 'pareto', 'halfnormal', 'effects', 'interaction', 'trace', 'predicted', 'overlay', 'sn_effects'], 'Which figure.'),
          response: str('The response drawn (none: the first).'),
          axes: { type: 'array', items: str('A factor or component.'), desc: 'The factors (2) or components (3) drawn.' },
          fixed: { type: 'map', desc: 'The value of each factor or component not drawn.', values: { anyOf: [num(''), str('')], desc: '' } },
          levels: int('Contour levels, about.', { min: 3, max: 20 }),
          azimuth: num('3D: turn around the vertical (degrees).'),
          elevation: num('3D: height of the view (degrees).', { min: 5, max: 85 }),
          map: oneOf(['viridis', 'cividis', 'grey'], 'Colour map.'),
        },
      },
    },
  },
};

/** Every section: the figure and data ones and the recipe's own. */
export const RECIPE_SPEC = { ...CONFIG_SECTIONS, ...RECIPE_SECTIONS_SPEC };
// The keys that change for some files: each value is a part of a recipe.
RECIPE_SPEC.per_file = {
  type: 'map',
  desc: 'The keys that change for some files: a pattern on the file\'s name (* any characters, ? one) and the part of the recipe that applies to them, over the rest.',
  values: { ref: '#', desc: 'A part of a recipe.' },
};

// ── Suggestions ──

function distance(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

/** The closest of `known` to `word` when it is close enough (a typo), else null. */
export function suggest(word, known) {
  const w = String(word).toLowerCase();
  let best = null, bestD = Infinity;
  for (const k of known) {
    const kk = String(k).toLowerCase();
    if (kk === w) return k;
    const d = distance(w, kk);
    if (d < bestD) { best = k; bestD = d; }
  }
  return bestD <= Math.max(1, Math.floor(w.length / 3)) ? best : null;
}

/** An operation for what someone wrote as a type: its id, its symbol (Ar), its English name, or a typo of them. */
export function suggestOperation(word) {
  const ids = listOperations().map((o) => o.id);
  const w = String(word).trim();
  const bySymbol = ids.find((id) => symbolOf(id) === w);
  if (bySymbol) return bySymbol;
  const byName = ids.find((id) => String(scienceEn[`sci.op.${id}`] || '').toLowerCase().startsWith(w.toLowerCase()) && w.length >= 3);
  if (byName) return byName;
  const tail = suggest(w, ids.map((id) => id.split('.')[1]));
  if (tail) return ids.find((id) => id.split('.')[1] === tail);
  return suggest(w, ids);
}

// ── Validating ──

const typeName = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** Problems of `value` against `node`, appended to `out`. */
function check(node, value, path, out) {
  if (value === null || value === undefined) {
    const allowsNull = (n) => n.nullable || n.type === 'null' || (n.anyOf || []).some(allowsNull);
    if (value === undefined || allowsNull(node)) return;
    out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: describe(node), got: 'null' } });
    return;
  }
  if (node.anyOf) {
    // The branch with the fewest problems speaks for the rest.
    let best = null;
    for (const branch of node.anyOf) {
      const found = [];
      check(branch, value, path, found);
      if (!found.length) return;
      const wrongType = found.length === 1 && found[0].code === 'RECIPE_BAD_TYPE' && found[0].path === path;
      const score = wrongType ? 1000 : found.length;
      if (!best || score < best.score) best = { score, found };
    }
    if (best.score >= 1000) out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: describe(node), got: typeName(value) } });
    else out.push(...best.found);
    return;
  }
  switch (node.type) {
    case 'null':
      out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: 'null', got: typeName(value) } });
      return;
    case 'string': {
      if (typeof value !== 'string') { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: describe(node), got: typeName(value) } }); return; }
      if (node.enum) {
        const ok = node.caseInsensitive ? node.enum.includes(value.toLowerCase()) : node.enum.includes(value);
        if (!ok) out.push({ path, code: 'RECIPE_BAD_VALUE', params: { value, allowed: node.enum, suggestion: suggest(value, node.enum) } });
      }
      if (node.pattern && !new RegExp(node.pattern).test(value)) out.push({ path, code: 'RECIPE_BAD_FORMAT', params: { value, format: node.format } });
      if (node.maxLength && value.length > node.maxLength) out.push({ path, code: 'RECIPE_TOO_LONG', params: { max: node.maxLength } });
      return;
    }
    case 'number':
    case 'integer': {
      if (typeof value !== 'number' || !Number.isFinite(value)) { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: node.type, got: typeName(value) } }); return; }
      if (node.type === 'integer' && !Number.isInteger(value)) { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: 'integer', got: String(value) } }); return; }
      if ((node.min !== undefined && value < node.min) || (node.max !== undefined && value > node.max)
        || (node.exclusiveMin !== undefined && !(value > node.exclusiveMin))) {
        out.push({ path, code: 'RECIPE_OUT_OF_RANGE', params: { value, range: rangeText(node) } });
      }
      return;
    }
    case 'boolean':
      if (typeof value !== 'boolean') out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: 'true | false', got: typeName(value) } });
      return;
    case 'array': {
      if (!Array.isArray(value)) { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: describe(node), got: typeName(value) } }); return; }
      if ((node.minItems && value.length < node.minItems) || (node.maxItems && value.length > node.maxItems)) {
        out.push({ path, code: 'RECIPE_BAD_LENGTH', params: { length: value.length, expected: describe(node) } });
      }
      value.forEach((v, i) => check(node.items, v, `${path}[${i}]`, out));
      return;
    }
    case 'object': {
      if (typeName(value) !== 'object') { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: 'a mapping (key: value)', got: typeName(value) } }); return; }
      for (const [k, v] of Object.entries(value)) {
        const child = node.props[k];
        const at = path ? `${path}.${k}` : k;
        if (child) check(child, v, at, out);
        else if (!node.open) out.push({ path: at, code: 'RECIPE_UNKNOWN_KEY', params: { key: k, suggestion: suggest(k, Object.keys(node.props)) } });
      }
      if (path === 'files' || /^files\[\d+\]$/.test(path)) {
        if (!('name' in value) && !('match' in value)) out.push({ path, code: 'RECIPE_FILE_UNNAMED', params: {} });
      }
      return;
    }
    case 'map': {
      if (typeName(value) !== 'object') { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: 'a mapping (key: value)', got: typeName(value) } }); return; }
      for (const [k, v] of Object.entries(value)) check(node.values, v, `${path}.${k}`, out);
      return;
    }
    case 'pipeline':
      checkPipeline(value, path, out);
      return;
    default:
      // A part of a recipe (per_file): checked as one, without per_file inside.
      if (node.ref === '#') {
        const { per_file: _pf, ...props } = RECIPE_SPEC;
        check({ type: 'object', props }, value, path, out);
      }
  }
}

function checkPipeline(steps, path, out) {
  if (!Array.isArray(steps)) { out.push({ path, code: 'RECIPE_BAD_TYPE', params: { expected: 'a list of steps', got: typeName(steps) } }); return; }
  steps.forEach((step, i) => {
    const at = `${path}[${i}]`;
    if (typeName(step) !== 'object' || typeof step.type !== 'string') {
      out.push({ path: at, code: 'RECIPE_STEP_WITHOUT_TYPE', params: {} });
      return;
    }
    const op = getOperation(step.type);
    if (!op) {
      out.push({ path: `${at}.type`, code: 'RECIPE_UNKNOWN_OPERATION', params: { type: step.type, suggestion: suggestOperation(step.type) } });
      return;
    }
    const { type, enabled, ...given } = step;
    if (enabled !== undefined && typeof enabled !== 'boolean') out.push({ path: `${at}.enabled`, code: 'RECIPE_BAD_TYPE', params: { expected: 'true | false', got: typeName(enabled) } });
    for (const d of resolveParams(op, given).diagnostics) {
      const param = d.params.param;
      const where = `${at}.${param}`;
      if (d.code === 'SCI_UNKNOWN_PARAM') out.push({ path: where, code: 'RECIPE_UNKNOWN_PARAM', params: { key: param, suggestion: suggest(param, Object.keys(op.params)) } });
      else if (d.code === 'SCI_MISSING_PARAM') out.push({ path: where, code: 'RECIPE_MISSING', params: { key: param } });
      else out.push({ path: where, code: 'RECIPE_BAD_PARAM', params: { value: d.params.value, expected: d.params.expected } });
    }
  });
}

/** The limits of a number as symbols, the same in every language: "72 … 2400", "≥ 0", "> 0". */
function rangeText(n) {
  const lo = n.exclusiveMin !== undefined ? `> ${n.exclusiveMin}` : n.min !== undefined ? `≥ ${n.min}` : '';
  if (n.max === undefined) return lo;
  if (n.min !== undefined && n.exclusiveMin === undefined) return `${n.min} … ${n.max}`;
  return lo ? `${lo}, ≤ ${n.max}` : `≤ ${n.max}`;
}

/** A short text of what a node accepts, for messages. */
function describe(node) {
  if (node.anyOf) return node.anyOf.map(describe).join(' | ');
  if (node.enum) return node.enum.join(' | ');
  if (node.type === 'array') return node.minItems === 2 && node.maxItems === 2 ? '[from, to]' : `a list of ${describe(node.items)}`;
  if (node.type === 'object' || node.type === 'map') return 'a mapping';
  if (node.type === 'string' && node.pattern) return 'text';
  return node.type || 'value';
}

/**
 * The problems of a recipe or saved config (parsed YAML): each
 * { path, code, params }, in the order they appear. Empty when all is right.
 */
export function validateRecipe(config) {
  const out = [];
  if (typeName(config) !== 'object') {
    out.push({ path: '', code: 'RECIPE_NOT_A_MAPPING', params: { got: typeName(config) } });
    return out;
  }
  if (Number.isInteger(config.vispectra) && config.vispectra > RECIPE_FORMAT) {
    out.push({ path: 'vispectra', code: 'RECIPE_NEWER_FORMAT', params: { got: config.vispectra, known: RECIPE_FORMAT } });
  }
  check({ type: 'object', props: RECIPE_SPEC }, config, '', out);
  checkPatterns(config, '', out);
  return out;
}

/**
 * The recipe's regular expressions that could freeze the tab
 * (services/safeRegex.js): said, and matched as plain text instead.
 */
function checkPatterns(config, base, out) {
  if (typeName(config) !== 'object') return;
  const at = (p) => (base ? `${base}.${p}` : p);
  const one = (value, path) => {
    if (typeof value !== 'string') return;
    const reason = unsafeReason(value);
    if (reason) out.push({ path, code: 'RECIPE_UNSAFE_PATTERN', params: { value: value.length > 60 ? `${value.slice(0, 57)}…` : value, reason } });
  };
  const c = config.columns;
  if (typeName(c) === 'object') {
    for (const k of ['x', 'y']) {
      if (typeof c[k] === 'string') one(c[k], at(`columns.${k}`));
      else if (typeName(c[k]) === 'object') for (const m of ['match', 'exclude']) one(c[k][m], at(`columns.${k}.${m}`));
    }
  }
  if (typeName(config.labels) === 'object') one(config.labels.replace, at('labels.replace'));
  const h = config.highlight;
  if (typeof h === 'string') one(h, at('highlight'));
  else if (typeName(h) === 'object') one(h.series, at('highlight.series'));
  if (typeName(config.per_file) === 'object') {
    for (const [k, v] of Object.entries(config.per_file)) checkPatterns(v, at(`per_file.${k}`), out);
  }
}

// ── As a JSON Schema ──

function toJson(node) {
  const desc = node.desc ? { description: node.desc } : {};
  let s;
  if (node.ref) return { $ref: node.ref, ...desc };
  if (node.anyOf) s = { anyOf: node.anyOf.map(toJson) };
  else if (node.type === 'null') s = { type: 'null' };
  else if (node.type === 'string') {
    s = { type: 'string' };
    if (node.enum) s.enum = node.caseInsensitive ? [...node.enum, ...node.enum.map((v) => v.toUpperCase())] : [...node.enum];
    if (node.pattern) s.pattern = node.pattern;
    if (node.maxLength) s.maxLength = node.maxLength;
  } else if (node.type === 'number' || node.type === 'integer') {
    s = { type: node.type };
    if (node.min !== undefined) s.minimum = node.min;
    if (node.max !== undefined) s.maximum = node.max;
    if (node.exclusiveMin !== undefined) s.exclusiveMinimum = node.exclusiveMin;
    if (node.default !== undefined) s.default = node.default;
  } else if (node.type === 'boolean') s = { type: 'boolean' };
  else if (node.type === 'array') {
    s = { type: 'array', items: toJson(node.items) };
    if (node.minItems) s.minItems = node.minItems;
    if (node.maxItems) s.maxItems = node.maxItems;
  } else if (node.type === 'object') {
    s = { type: 'object', properties: Object.fromEntries(Object.entries(node.props).map(([k, v]) => [k, toJson(v)])), additionalProperties: !!node.open };
  } else if (node.type === 'map') s = { type: 'object', additionalProperties: toJson(node.values) };
  else if (node.type === 'pipeline') s = { type: 'array', items: { $ref: '#/$defs/step' } };
  else s = {};
  if (node.nullable && s.type) s = { anyOf: [s, { type: 'null' }] };
  return { ...desc, ...s };
}

function paramJson(spec) {
  const s = {};
  switch (spec.type) {
    case 'number': case 'integer':
      s.type = spec.type;
      if (spec.min !== undefined) s.minimum = spec.min;
      if (spec.max !== undefined) s.maximum = spec.max;
      if (spec.exclusiveMin !== undefined) s.exclusiveMinimum = spec.exclusiveMin;
      if (spec.odd) s.description = 'An odd integer.';
      break;
    case 'boolean': s.type = 'boolean'; break;
    case 'enum': s.enum = [...spec.values]; break;
    case 'range': Object.assign(s, { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 }); break;
    case 'numbers': Object.assign(s, { type: 'array', items: { type: 'number' }, minItems: 1 }); break;
    case 'string': Object.assign(s, { type: 'string', maxLength: 200 }); break;
    case 'strings': Object.assign(s, { type: 'array', items: { type: ['string', 'number'] }, minItems: 1 }); break;
    default:
  }
  if (spec.default !== undefined) s.default = spec.default;
  return s;
}

/** The recipe format as a JSON Schema (2020-12): every section, and every operation with its parameters. */
export function recipeJsonSchema() {
  const steps = listOperations().map((op) => ({
    title: `${symbolOf(op.id)} — ${scienceEn[`sci.op.${op.id}`] || op.id}`,
    description: scienceEn[`sci.op.${op.id}.help`] || '',
    type: 'object',
    properties: {
      type: { const: op.id },
      enabled: { type: 'boolean', description: 'false: kept, not applied.' },
      ...Object.fromEntries(Object.entries(op.params || {}).map(([k, v]) => [k, paramJson(v)])),
    },
    required: ['type', ...Object.entries(op.params || {}).filter(([, v]) => v.required).map(([k]) => k)],
    additionalProperties: false,
  }));
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://ecast-foundry.github.io/Vispectra/docs/recipe.schema.json',
    title: 'Vispectra recipe',
    description: 'A YAML that says what to do with spectroscopy files: which columns, the treatment, the figure, what to export, and which data it expects. Every key is optional.',
    ...toJson({ type: 'object', props: RECIPE_SPEC }),
    $defs: { step: { oneOf: steps } },
  };
}
