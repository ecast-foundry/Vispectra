// ============================================================
// FORMATS — VAMAS (ISO 14976), the surface-analysis transfer format
// ============================================================
// Plain text, one value per line, in a fixed order: a file header,
// then one block per spectrum (a survey, each core-level region).
// CasaXPS, Kratos, Thermo Avantage and PHI write it (.vms).
//
// Header: format id, institution, instrument, operator, experiment;
// n comment lines; experiment mode (NORM, SDP, MAP…); scan mode
// (REGULAR, IRREGULAR, MAPPING); spectral regions (NORM, SDP, MAP,
// MAPDP); analysis positions and map size (MAP, MAPDP); n experimental
// variables (label, unit); the parameter inclusion list (n > 0 those
// given in every block, n < 0 those left out after the first, numbered
// 1–40); manually entered items; future-upgrade entries; n blocks.
//
// Block: block id, sample id, date and time (7 lines), comment lines,
// technique, [x, y for maps], experimental variable values, source
// label, [sputtering ion for SIMS-like techniques and depth profiles],
// source energy, strength, beam width x, y, [field of view for maps],
// [linescan coordinates], source polar angle, azimuth, analyser mode,
// pass energy, [differential width for AES diff], magnification, work
// function, target bias, analysis width x, y, take-off polar angle,
// azimuth, species, transition, charge; for REGULAR scans the abscissa
// label, units, start and increment; n corresponding variables (label,
// unit); signal mode, collection time, scans, time correction;
// [sputtering source for depth profiles]; sample tilt (2), rotation;
// n additional parameters (label, unit, value); n ordinate values; a
// min and max per variable; then the values, interleaved.
//
// XPS on a kinetic-energy axis is turned to binding energy
// (BE = hν − KE, hν the source energy), and the axis is then descending
// in KE order: the grid is kept, the values follow it.
//
// Output (parseVamas): { series, diagnostics }, as JCAMP-DX, SPC, SPA.
// ============================================================

/** VAMAS writes 1e37 for a value it does not know. */
const known = (v) => (Number.isFinite(v) && Math.abs(v) < 1e30 ? v : null);

const MAGIC = /^VAMAS Surface Chemical Analysis Standard Data Transfer Format/;

export const isVamas = (text) => MAGIC.test(String(text).replace(/^﻿/, '').trimStart());

const DEPTH = ['MAPDP', 'MAPSVDP', 'SDP', 'SDPSV'];
const SPUTTER_TECH = ['FABMS', 'FABMS energy spec', 'ISS', 'SIMS', 'SIMS energy spec', 'SNMS', 'SNMS energy spec'];
const ELECTRON_TECH = ['AES diff', 'AES dir', 'EDX', 'ELS', 'UPS', 'XPS', 'XRF'];

export function parseVamas(text) {
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  let at = 0;
  const next = () => {
    if (at >= lines.length) throw new Error('vamas_truncated');
    return lines[at++].trim();
  };
  const num = () => Number(next());
  const diagnostics = [];
  try {
    if (!MAGIC.test(next())) throw new Error('vamas_not');
    const institution = next();
    const instrument = next();
    next(); // operator
    next(); // experiment
    const nComments = num();
    for (let i = 0; i < nComments; i++) next();
    const mode = next();
    const scan = next();
    if (['MAP', 'MAPDP', 'NORM', 'SDP'].includes(mode)) num(); // spectral regions
    if (['MAP', 'MAPDP'].includes(mode)) { num(); num(); num(); }
    const nVars = num();
    for (let i = 0; i < nVars; i++) { next(); next(); }
    // Parameters 1–40 of a block: in every block, or only in the first.
    const nList = num();
    const inAll = new Array(41).fill(nList <= 0);
    for (let i = 0; i < Math.abs(nList); i++) {
      const k = num();
      if (k >= 1 && k <= 40) inAll[k] = nList > 0;
    }
    num(); // manually entered items
    const nFutureExp = num();
    for (let i = 0; i < nFutureExp; i++) { next(); next(); }
    const nFutureBlock = num();
    const nBlocks = num();
    if (scan !== 'REGULAR') {
      return { series: [], diagnostics: [{ severity: 'error', code: 'VAMAS_UNSUPPORTED', params: { what: `${scan} scan` } }] };
    }
    const series = [];
    let first = null;
    for (let b = 0; b < nBlocks; b++) {
      const has = (k) => b === 0 || inAll[k];
      const blk = {};
      const take = (k, key, read) => { blk[key] = has(k) ? read() : first[key]; };
      blk.id = next();
      blk.sample = next();
      take(1, 'year', num); take(2, 'month', num); take(3, 'day', num);
      take(4, 'hours', num); take(5, 'minutes', num); take(6, 'seconds', num); take(7, 'gmt', num);
      take(8, 'comment', () => { const n = num(); const c = []; for (let i = 0; i < n; i++) c.push(next()); return c.join('\n'); });
      take(9, 'technique', next);
      if (['MAP', 'MAPDP'].includes(mode)) take(10, 'xy', () => [num(), num()]);
      take(11, 'variables', () => Array.from({ length: nVars }, () => next()));
      take(12, 'source', next);
      if (DEPTH.includes(mode) || SPUTTER_TECH.includes(blk.technique)) take(13, 'sputterIon', () => [num(), num(), next()]);
      take(14, 'sourceEnergy', num);
      take(15, 'sourceStrength', num);
      take(16, 'beamWidth', () => [num(), num()]);
      if (['MAP', 'MAPDP', 'MAPSV', 'MAPSVDP', 'SEM'].includes(mode)) take(17, 'fieldOfView', () => [num(), num()]);
      if (['SEM', 'MAPSV', 'MAPSVDP'].includes(mode)) take(18, 'linescan', () => Array.from({ length: 6 }, num));
      take(19, 'sourcePolar', num);
      take(20, 'sourceAzimuth', num);
      take(21, 'analyserMode', next);
      take(22, 'passEnergy', num);
      if (blk.technique === 'AES diff') take(23, 'diffWidth', num);
      take(24, 'magnification', num);
      take(25, 'workFunction', num);
      take(26, 'targetBias', num);
      take(27, 'analysisWidth', () => [num(), num()]);
      take(28, 'takeOff', () => [num(), num()]);
      take(29, 'species', next);
      take(30, 'transition', () => [next(), num()]);
      take(31, 'abscissa', () => ({ label: next(), unit: next(), start: num(), step: num() }));
      take(32, 'ordinates', () => { const n = num(); return Array.from({ length: n }, () => ({ label: next(), unit: next() })); });
      take(33, 'signalMode', next);
      take(34, 'collectionTime', num);
      take(35, 'scans', num);
      take(36, 'timeCorrection', num);
      if (DEPTH.includes(mode) && ELECTRON_TECH.includes(blk.technique)) take(37, 'sputterSource', () => [num(), num(), num(), num(), num(), num(), next()]);
      take(38, 'tilt', () => [num(), num()]);
      take(39, 'rotation', num);
      take(40, 'extra', () => { const n = num(); return Array.from({ length: n }, () => ({ label: next(), unit: next(), value: next() })); });
      for (let i = 0; i < nFutureBlock; i++) next();
      const nValues = num();
      const nv = blk.ordinates.length || 1;
      for (let v = 0; v < blk.ordinates.length; v++) { num(); num(); }
      const points = Math.floor(nValues / nv);
      const y = new Array(points);
      for (let i = 0; i < points; i++) {
        y[i] = num();
        for (let v = 1; v < nv; v++) num(); // other variables (transmission…)
      }
      if (b === 0) first = blk;
      // The axis: binding energy for XPS and UPS (from kinetic energy if need be).
      const { label, unit, start, step } = blk.abscissa;
      let x = Array.from({ length: points }, (_, i) => start + i * step);
      let xLabel = `${label} (${unit})`;
      let xUnit = /^ev$/i.test(unit) ? 'eV' : null;
      const photo = ['XPS', 'UPS'].includes(blk.technique);
      if (photo && /kinetic/i.test(label) && known(blk.sourceEnergy) !== null) {
        x = x.map((v) => blk.sourceEnergy - v);
        xLabel = `Binding Energy (${unit})`;
      }
      // The species and transition when they say something ("Ti 2p"); else
      // the block's own name (CasaXPS often leaves the species as "1").
      const named = /\p{L}/u.test(blk.species || '') && !/^none$/i.test(blk.species);
      const yName = (named ? [blk.species, blk.transition?.[0]].filter((q) => q && !/^none$/i.test(q)).join(' ') : '')
        || String(blk.id || '').replace(/\.[a-z0-9]{1,4}$/i, '') || `Block ${b + 1}`;
      const yLabel = nBlocks > 1 && series.some((q) => q.yLabel === yName) ? `${yName} #${b + 1}` : yName;
      const ord = blk.ordinates[0] || { label: 'Intensity', unit: '' };
      series.push({
        name: yLabel, x, y, xLabel, yLabel, kind: 'continuous',
        xUnit, yQuantity: 'intensity',
        meta: {
          block: blk.id, sample: blk.sample, technique: blk.technique, source: blk.source, sourceEnergy: known(blk.sourceEnergy),
          passEnergy: known(blk.passEnergy), species: blk.species, transition: blk.transition?.[0], xType: xLabel,
          yType: `${ord.label}${ord.unit && ord.unit !== 'd' ? ` (${ord.unit})` : ''}`, collectionTime: blk.collectionTime, scans: blk.scans,
          instrument, institution,
        },
      });
    }
    if (!series.length) diagnostics.push({ severity: 'error', code: 'VAMAS_UNREADABLE', params: {} });
    return { series, diagnostics };
  } catch (err) {
    return { series: [], diagnostics: [{ severity: 'error', code: 'VAMAS_UNREADABLE', params: { line: at, message: err.message } }] };
  }
}
