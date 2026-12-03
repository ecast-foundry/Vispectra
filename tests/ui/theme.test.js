// ui/theme.test.js — theme choice, storage, and the dark palette in css/styles.css
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEME_KEY, THEMES, normalizeTheme, applyTheme, loadTheme, saveTheme } from '../../src/ui/theme.js';
import en from '../../locales/en.js';
import es from '../../locales/es.js';

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('normalizeTheme: only known choices, else system', () => {
  for (const th of THEMES) assert.equal(normalizeTheme(th), th);
  assert.equal(normalizeTheme(null), 'system');
  assert.equal(normalizeTheme('sepia'), 'system');
});

test('applyTheme: sets data-theme, and system removes it', () => {
  const root = { dataset: {} };
  assert.equal(applyTheme(root, 'dark'), 'dark');
  assert.equal(root.dataset.theme, 'dark');
  applyTheme(root, 'light');
  assert.equal(root.dataset.theme, 'light');
  applyTheme(root, 'system');
  assert.equal('theme' in root.dataset, false);
});

test('loadTheme / saveTheme: round trip, and broken storage falls back to system', () => {
  const s = memoryStorage();
  assert.equal(loadTheme(s), 'system');
  saveTheme('dark', s);
  assert.equal(s.getItem(THEME_KEY), 'dark');
  assert.equal(loadTheme(s), 'dark');
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(loadTheme(broken), 'system');
  assert.doesNotThrow(() => saveTheme('dark', broken));
});

test('index.html applies the stored theme before the first paint with the same key', () => {
  const html = read('index.html');
  assert.ok(html.includes(`localStorage.getItem('${THEME_KEY}')`));
  for (const th of THEMES) assert.ok(html.includes(`value="${th}"`), `option ${th}`);
});

// --- css/styles.css: the dark palette ---

const css = read('css/styles.css');
const tokens = (block) => new Map([...block.matchAll(/(--c-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const blockAfter = (marker) => {
  const start = css.indexOf('{', css.indexOf(marker)) + 1;
  return css.slice(start, css.indexOf('}', start));
};
const light = tokens(blockAfter(':root {'));
const darkAuto = tokens(blockAfter(':root:not([data-theme="light"])'));
const darkForced = tokens(blockAfter(':root[data-theme="dark"]'));

test('dark theme redefines every color token, the same way in both blocks', () => {
  assert.ok(light.size > 30, `found ${light.size} light tokens`);
  for (const name of light.keys()) {
    assert.ok(darkAuto.has(name), `${name} missing in the system-dark block`);
    assert.ok(darkForced.has(name), `${name} missing in the data-theme="dark" block`);
  }
  assert.deepEqual([...darkAuto], [...darkForced]);
});

test('the plot stays a white sheet in the dark theme (screen = export)', () => {
  assert.equal(light.get('--c-paper'), '#ffffff');
  assert.equal(darkForced.get('--c-paper'), '#ffffff');
  assert.match(css, /#plotWrapper \{\s*background: var\(--c-paper\)/);
});

test('theme strings exist in every language', () => {
  for (const key of ['theme_label', 'theme_system', 'theme_light', 'theme_dark']) {
    assert.ok(en[key], `en.${key}`);
    assert.ok(es[key], `es.${key}`);
  }
});
