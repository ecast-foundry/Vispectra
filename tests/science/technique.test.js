import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectTechnique, axisDefaults, checkTechnique, TECHNIQUES } from '../../src/science/model/technique.js';
import en from '../../locales/science.en.js';
import es from '../../locales/science.es.js';
import pt from '../../locales/science.pt.js';

const range = (a, b, n = 50) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

test('the units say the technique; an energy axis above 15 eV is XPS, below it optical', () => {
  assert.equal(detectTechnique('nm', 'absorbance'), 'uvvis');
  assert.equal(detectTechnique('nm', 'intensity'), 'fluorescence');
  assert.equal(detectTechnique('nm', 'reflectance_pct'), 'drs');
  assert.equal(detectTechnique('cm-1', 'transmittance_pct'), 'ir');
  assert.equal(detectTechnique('cm-1', 'intensity'), 'raman');
  assert.equal(detectTechnique('deg2theta', 'unknown'), 'xrd');
  assert.equal(detectTechnique('eV', 'intensity', range(280, 295)), 'xps');
  assert.equal(detectTechnique('eV', 'kubelka_munk', range(1.5, 4.5)), 'drs');
  assert.equal(detectTechnique('eV', 'intensity', range(1.5, 4.5)), null);
  assert.equal(detectTechnique('V', 'current'), 'echem');
  assert.equal(detectTechnique('unknown', 'absorbance'), null);
});

test('axis defaults: XPS and IR right to left, the titles by quantity', () => {
  assert.deepEqual(axisDefaults('xps', 'eV', 'intensity'), { x: 'binding_energy', y: 'intensity_cps', invertX: true });
  assert.deepEqual(axisDefaults('ir', 'cm-1', 'transmittance_pct'), { x: 'wavenumber', y: 'transmittance_pct', invertX: true });
  assert.deepEqual(axisDefaults('drs', 'eV', 'kubelka_munk'), { x: 'photon_energy', y: 'kubelka_munk', invertX: false });
  // Every title and name has its text in the three languages.
  for (const loc of [en, es, pt]) {
    for (const [id, t] of Object.entries(TECHNIQUES)) {
      assert.ok(loc[`sci.tech.name.${id}`], id);
      for (const k of [t.label.x, t.label.y].flatMap((v) => (v && typeof v === 'object' ? Object.values(v) : [v]))) assert.ok(loc[`sci.tech.axis.${k}`], k);
    }
  }
});

test('checks: UV-Vis absorbance above 3 and below the blank, X beyond the technique, %T outside 0–100', () => {
  const x = range(200, 800);
  const ok = checkTechnique('uvvis', 'nm', 'absorbance', x, [x.map(() => 0.5)]);
  assert.deepEqual(ok, []);
  const high = checkTechnique('uvvis', 'nm', 'absorbance', x, [x.map((v) => (v < 260 ? 3.4 : 0.5))]);
  assert.equal(high[0].code, 'TECH_ABS_HIGH');
  const neg = checkTechnique('uvvis', 'nm', 'absorbance', x, [x.map(() => -0.1)]);
  assert.equal(neg[0].code, 'TECH_ABS_NEGATIVE');
  // Wavenumbers read as nm: far beyond UV-Vis.
  assert.equal(checkTechnique('uvvis', 'nm', 'absorbance', range(400, 4000), [])[0].code, 'TECH_X_OUTSIDE');
  // UV-Vis-NIR to 2500 nm: unusual, not wrong.
  assert.equal(checkTechnique('uvvis', 'nm', 'absorbance', range(200, 2500), [])[0].code, 'TECH_X_UNUSUAL');
  assert.equal(checkTechnique('ir', 'cm-1', 'transmittance_pct', range(400, 4000), [[50, 120]])[0].code, 'TECH_PCT_RANGE');
  assert.equal(checkTechnique('xrd', 'deg2theta', 'unknown', range(10, 80), []).length, 0);
  for (const loc of [en, es, pt]) for (const c of ['TECH_X_OUTSIDE', 'TECH_X_UNUSUAL', 'TECH_ABS_HIGH', 'TECH_ABS_NEGATIVE', 'TECH_PCT_RANGE', 'TECH_FRACTION_RANGE']) assert.ok(loc[`sci.tech.check.${c}`], c);
});
