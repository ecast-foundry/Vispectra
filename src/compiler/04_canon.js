// ============================================================
// PHASE 04 — CANON (v5.4)
// ============================================================

import { lex } from './02_lexer.js';
import { proseLike } from './01_sampling.js';

// Rows of numbers with a cell missing that the body may cross (see below).
const BRIDGE = 2;
const NUMERIC_ROW = /^[\s\d.,;eE+\-"']*$/;

export function buildCanon(ir, lines, centralBlock) {
  const diagnostics = [];

  const entries = Object.entries(ir.frequencies).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    return { canonLiteral: '', body: centralBlock, blocks: [], diagnostics };
  }

  const canonLiteral = entries[0][0];
  const samplePatterns = new Set(entries.map(([struct]) => patternOf(struct)));

  const lexLine = (i) => lex(lines[i].content).structure;
  const matchesSample = (i) => {
    const struct = lexLine(i);
    if (struct === '') return false;
    if (proseLike(lines[i].content)) return false;
    return samplePatterns.has(patternOf(struct));
  };

  // A row of numbers only, with a cell missing ("403.5\t0.70\t",
  // "400;;0.2"), has a shape no sampled row had. It does not end the
  // body when the data goes on right after it: the body bridges up to
  // BRIDGE such rows, and main.js reads them by their own block or, if
  // none fits, keeps them as a row of nulls (and in looseRows). A line
  // with words ("Sample 2") always ends the body.
  // A written missing value ("NaN", "n/a") between tabs or semicolons is no word (R116).
  const numbersOnly = (i) => NUMERIC_ROW.test(lines[i].content.replace(/(^|[\t;])\s*(NaN|nan|NAN|NA|N\/A|n\/a|null|NULL)\s*(?=[\t;]|$)/g, '$1')) && lexLine(i) !== '';
  const bridge = (from, step) => {
    for (let k = 1; k <= BRIDGE; k++) {
      const j = from + step * k;
      if (j < 0 || j >= lines.length) return 0;
      if (matchesSample(j)) return k;
      if (!numbersOnly(j)) return 0;
    }
    return 0;
  };

  // The start of a sampled row's shape, cut at a separator (R115).
  const startOfSample = (i) => {
    const p = patternOf(lexLine(i)).replace(/_$/, '');
    if (!/[,|]/.test(p)) return false;
    const bare = lexLine(i).replace(/[nz]/g, '_');
    return [...samplePatterns].some((sp) => sp.length > bare.length && sp.startsWith(bare) && /[,|]/.test(sp[bare.length]));
  };

  let start = centralBlock.start;
  let end = centralBlock.end;

  for (;;) {
    if (start > 0 && matchesSample(start - 1)) { start--; continue; }
    if (start > 0 && numbersOnly(start - 1) && lexLine(start - 1).includes('v') && !bridge(start, -1)) { start--; continue; }
    const k = start > 0 && numbersOnly(start - 1) ? bridge(start, -1) : 0;
    if (!k) break;
    start -= k;
  }
  for (;;) {
    if (end < lines.length && matchesSample(end)) { end++; continue; }
    const k = end < lines.length && numbersOnly(end) ? bridge(end - 1, 1) : 0;
    // A last row with an empty cell ("400;NaN;0.2", R116) or that ends
    // early ("430.5;0.1;", R115) is data even with nothing after it.
    if (!k && end < lines.length && numbersOnly(end) && (lexLine(end).includes('v') || startOfSample(end))) { end++; continue; }
    if (!k) break;
    end += k;
  }

  const bodyRows = [];
  for (let i = start; i < end; i++) {
    const struct = lexLine(i);
    if (struct === '' || proseLike(lines[i].content)) continue;
    bodyRows.push({ index: i, structure: struct });
  }

  const blocks = groupIntoBlocks(bodyRows);

  return { canonLiteral, body: { start, end }, blocks, diagnostics };
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

function patternOf(structure) {
  let p = structure.replace(/[nz]/g, '_');
  // Trailing separator implies an extra empty slot at the end.
  // (e.g. '_,_,_' with trailing ',' becomes '_,_,_,_').
  if (p.endsWith(',') || p.endsWith('|')) {
    p += '_';
  }
  return p;
}

function groupIntoBlocks(rows) {
  const groups = new Map();

  for (const { index, structure } of rows) {
    const pattern = patternOf(structure);
    if (!groups.has(pattern)) {
      groups.set(pattern, { pattern, instances: [], structures: [] });
    }
    const g = groups.get(pattern);
    g.instances.push(index);
    g.structures.push(structure);
  }

  return Array.from(groups.values())
    .sort((a, b) => b.instances.length - a.instances.length)
    .map((g) => ({
      pattern: g.pattern,
      instances: g.instances,
      hasAmbiguity: isAmbiguous(g.pattern, g.structures),
    }));
}

function isAmbiguous(pattern, structures) {
  if (!pattern.includes(',')) return false;
  if (pattern.includes('v')) return false;
  const hasZ = structures.some((s) => s.includes('z'));
  const hasN = structures.some((s) => s.includes('n'));
  return hasZ && !hasN;
}
