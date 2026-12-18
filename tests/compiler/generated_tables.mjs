// Random tables whose truth is known, written the ways instruments write
// them: separators (comma, tab, semicolon, aligned blanks, ", "), decimal
// comma or point, scientific notation, negatives, metadata headers, units
// rows, footers longer than the data, empty cells ("", "--", "NaN"),
// thousands separators, CRLF, BOM. Seeded: the same seed, the same file.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeCase(seed) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const sep = pick([',', '\t', ';', ' ', ', ', '\t', ';']);
  const dec = sep === ',' || sep === ', ' ? '.' : pick(['.', '.', ',']);
  const nCols = int(2, 6), nRows = int(3, 150);
  const xStart = pick([200, 350.5, 0, 4000, 10]), xStep = pick([1, 0.5, 2, 0.25, 5]);
  const decimals = Array.from({ length: nCols }, (_, j) => (j === 0 ? (Number.isInteger(xStep) && Number.isInteger(xStart) ? 0 : 2) : int(1, 5)));
  const sci = Array.from({ length: nCols }, (_, j) => j > 0 && r() < 0.15);
  const neg = Array.from({ length: nCols }, (_, j) => j > 0 && r() < 0.3);
  const canGap = sep === '\t' || sep === ';' || sep === ',' || sep === ', ';
  const gapRate = canGap && r() < 0.35 ? 0.03 : 0;
  const gapWord = sep === ',' || sep === ', ' ? '' : pick(['', '', '--', 'NaN']);
  // Thousands: big Y with a thousands comma, only beside a decimal point and hard separators.
  const thousands = dec === '.' && (sep === '\t' || sep === ';') && r() < 0.15;
  const truth = [];
  const text = (v, j) => {
    if (v === null) return gapWord;
    if (sci[j]) { const s = v.toExponential(3); return dec === ',' ? s.replace('.', ',') : s; }
    let s = v.toFixed(decimals[j]);
    if (thousands && j > 0 && Math.abs(v) >= 1000) {
      const [ip, fp] = s.split('.'); const sign = ip.startsWith('-') ? '-' : ''; const digits = ip.replace('-', '');
      s = sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fp ? '.' + fp : '');
    }
    return dec === ',' ? s.replace('.', ',') : s;
  };
  for (let i = 0; i < nRows; i++) {
    const row = [];
    for (let j = 0; j < nCols; j++) {
      if (j === 0) { row.push(Number((xStart + i * xStep).toFixed(decimals[0]))); continue; }
      if (gapRate && r() < gapRate) { row.push(null); continue; }
      let v = (r() * (thousands ? 20000 : 2) + (neg[j] ? -1 : 0)) * (sci[j] ? 1e-5 : 1);
      v = sci[j] ? Number(v.toExponential(3)) : Number(v.toFixed(decimals[j]));
      row.push(v);
    }
    truth.push(row);
  }
  const names = ['Wavelength (nm)', 'Abs', 'Sample B', 'T (%)', 'Ref', 'Dark'].slice(0, nCols);
  const lines = [];
  const header = pick(['none', 'names', 'meta', 'meta', 'units']);
  if (header === 'meta') lines.push('Instrument: UV-2600 serial 0042', 'Date: 2026-12-01 10:15', `Scans: ${int(1, 9)}, slit ${pick(['1.0', '2'])} nm`, 'Operator: lab user', '');
  if (header !== 'none') lines.push(names.join(sep === ' ' ? '\t' : sep));
  if (header === 'units') lines.push(names.map(() => '[a.u.]').join(sep === ' ' ? '\t' : sep));
  const width = 14;
  for (const row of truth) {
    const cells = row.map(text);
    if (sep === ' ') lines.push(cells.map((c) => c.padStart(width)).join(' '));
    else lines.push(cells.join(sep));
  }
  const footer = pick(['none', 'none', 'short', 'long']);
  if (footer === 'short') lines.push('', 'End of data');
  if (footer === 'long') { lines.push('', 'Method report'); for (let k = 0; k < int(5, 40); k++) lines.push(`Line ${k}: parameter value ${k}, another ${(k * 1.5).toFixed(1)} units`); }
  const eol = r() < 0.3 ? '\r\n' : '\n';
  const bom = r() < 0.1 ? '\uFEFF' : '';
  return { content: bom + lines.join(eol) + eol, truth, nCols, meta: { sep: JSON.stringify(sep), dec, nCols, nRows, header, footer, gapRate, gapWord, thousands, sci: sci.some(Boolean) } };
}
