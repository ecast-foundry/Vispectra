// A time axis (plot/timeTicks.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeTicks, formatTime, elapsedUnit } from '../../src/plot/timeTicks.js';

const S = (y, mo, d, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s) / 1000;
const labels = (r) => [...r.labels.values()];

test('calendar steps for every span, their labels never touching', () => {
  const b = S(2026, 12, 17, 10);
  const one = timeTicks({ min: b, max: b + 3600, length: 500, lang: 'en' });
  assert.deepEqual(labels(one), ['10:00', '10:10', '10:20', '10:30', '10:40', '10:50', '11:00']);
  assert.match(one.context, /Dec/);
  assert.match(one.context, /2026/);
  const secs = timeTicks({ min: b, max: b + 125, length: 500, lang: 'en' });
  assert.ok(labels(secs).every((s) => /^\d\d:\d\d:\d\d$/.test(s)));
  const days = timeTicks({ min: b, max: b + 3 * 86400, length: 500, lang: 'en' });
  assert.ok(labels(days).some((s) => /Dec/.test(s)), labels(days).join(' '));
  const months = timeTicks({ min: b, max: b + 400 * 86400, length: 500, lang: 'en' });
  assert.ok(labels(months).every((s) => /^[A-Z][a-z]{2}( \d{4})?$/.test(s)), labels(months).join(' '));
  const years = timeTicks({ min: S(1990, 1, 1), max: S(2026, 1, 1), length: 400, lang: 'en' });
  assert.ok(labels(years).every((s) => /^\d{4}$/.test(s)), labels(years).join(' '));
  // Ticks on round times: every 10 min at :00, :10…
  assert.ok(one.ticks.every((v) => v % 600 === 0));
  // Never touching: at 7 px a character, each gap wider than the half-labels.
  for (const len of [120, 250, 600, 1200]) {
    for (const span of [90, 3600, 86400 * 2, 86400 * 45, 86400 * 900]) {
      const r = timeTicks({ min: b, max: b + span, length: len, fontPx: 12, measure: (s) => s.length * 7 });
      const px = (v) => ((v - b) / span) * len;
      for (let k = 1; k < r.labelled.length; k++) {
        const w = (r.labels.get(r.labelled[k]).length + r.labels.get(r.labelled[k - 1]).length) * 3.5;
        assert.ok(px(r.labelled[k]) - px(r.labelled[k - 1]) >= w, `${len} px, ${span} s`);
      }
    }
  }
});

test('in the app\'s language; a time of day; time elapsed in its unit', () => {
  const b = S(2026, 12, 17, 20);
  const es = timeTicks({ min: b, max: b + 8 * 3600, length: 600, lang: 'es' });
  assert.ok(labels(es).includes('18 dic'), labels(es).join(' '));
  assert.match(es.context, /17.*18.*dic.*2026/);
  const tod = timeTicks({ min: 79200, max: 93600, length: 600, kind: 'time' });
  assert.ok(labels(tod).includes('00:00'), labels(tod).join(' '));
  const el = timeTicks({ min: b, max: b + 7200, length: 500, mode: 'elapsed' });
  assert.equal(el.unit, 'min');
  assert.equal(labels(el)[0], '0');
  assert.ok(labels(el).includes('120'));
  assert.deepEqual([elapsedUnit(100).unit, elapsedUnit(3600).unit, elapsedUnit(86400).unit, elapsedUnit(864000).unit], ['s', 'min', 'h', 'd']);
  assert.equal(formatTime(S(2026, 12, 17, 10, 1, 15), { lang: 'en' }).endsWith('10:01:15'), true);
  assert.equal(formatTime(90000, { kind: 'time' }), '01:00:00 (+1 d)');
  assert.equal(formatTime(b + 900, { mode: 'elapsed', origin: b }), '15 min');
});
