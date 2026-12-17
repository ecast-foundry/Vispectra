// ============================================================
// THE INTERFACE ON A PHONE (touch emulated)
// ============================================================
//   npm run test:ui
//
// A 390×844 touch screen: the page does not spill sideways, what is
// tapped is big enough to tap, a pinch zooms the plot (across: X only),
// a double tap goes back to the home view, and the panels stay reachable
// under the plot. Emulation is not a real device (iOS Safari is not
// Chromium): it catches the layout and the gestures' logic.
// ============================================================
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, ex, sleep } from './helpers.mjs';

let app, b, js, until, open, give;
let noBrowser = null;

before(async () => {
  app = await start({ phone: true });
  if (app.skip) { noBrowser = app.skip; return; }
  ({ b, js, until, open, give } = app);
});
after(() => { if (!noBrowser) app?.close(); });

const view = () => js("import('/src/plot/state.js').then((m) => JSON.stringify(m.state.viewLimits))").then(JSON.parse);
const plotBox = () => js("JSON.parse(JSON.stringify(document.getElementById('spectrumSvg').getBoundingClientRect()))");
const touch = (type, points) => b.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 1 })) });

async function loaded() {
  await open('es');
  await give(ex('examples/raman/synthetic/raman_carbon_DG_532nm.csv'));
  await until("document.querySelectorAll('#spectrumSvg path').length");
  await sleep(600);
}

describe('the app on a phone', () => {
  it('nothing spills sideways, with or without data', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await open('es');
    const wide = () => js('document.documentElement.scrollWidth - window.innerWidth');
    assert.ok(await wide() <= 1, 'empty page');
    await loaded();
    assert.ok(await wide() <= 1, 'with a spectrum');
    // The plot sits in the top half and keeps its aspect on screen.
    const r = await plotBox();
    assert.ok(r.width >= 300 && r.width <= 390, `plot width ${r.width}`);
    assert.ok(r.top < 844 / 2, `plot top ${r.top}`);
    assert.deepEqual(b.errors, []);
  });

  it('what is tapped is at least 24 px (WCAG 2.5.8)', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await loaded();
    // Every collapsible panel open: the whole sidebar is looked at.
    await js("document.querySelectorAll('[aria-expanded=false]').forEach((t) => { if (/^toggle/.test(t.id)) t.click(); }); 1");
    await sleep(800);
    const small = await js(`[...document.querySelectorAll('button, [role=button], select, input:not([type=hidden]):not([type=file]), a[href], summary')]
      .filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !(e.tagName === 'A' && e.closest('p, li, small, .field__hint')); })
      .filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 24 && !['checkbox', 'radio'].includes(e.type); })
      .map((e) => (e.id || e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height))`);
    assert.deepEqual(small, []);
  });

  it('a pinch across zooms X only; a double tap goes back home', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await loaded();
    const r = await plotBox();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // Two fingers 60 px apart, opened to 180 px, across.
    const pinch = async () => {
      await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]);
      for (let k = 1; k <= 6; k++) { await touch('touchMove', [[cx - 30 - 10 * k, cy], [cx + 30 + 10 * k, cy]]); await sleep(30); }
      await touch('touchEnd', []);
      await sleep(500);
      return view();
    };
    const v1 = await pinch();
    assert.ok(Object.values(v1).every(Number.isFinite), `the first pinch sets the view: ${JSON.stringify(v1)}`);
    const v2 = await pinch();
    const span0 = v1.maxX - v1.minX;
    assert.ok(v2.maxX - v2.minX < span0 * 0.6, `X narrowed: ${span0} → ${v2.maxX - v2.minX}`);
    assert.ok(v2.minY === v1.minY && v2.maxY === v1.maxY, 'Y left as it was');
    // Double tap: the home view.
    for (let k = 0; k < 2; k++) { await touch('touchStart', [[cx, cy]]); await touch('touchEnd', []); await sleep(120); }
    await sleep(500);
    const home = await view();
    assert.ok(home.minX === null || home.maxX - home.minX > span0, `back home: ${JSON.stringify(home)}`);
    assert.deepEqual(b.errors, []);
  });

  it('one finger on the plot scrolls the page to the panels', async (t) => {
    if (noBrowser) return t.skip(noBrowser);
    await loaded();
    const r = await plotBox();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const v0 = await view();
    // A finger drawn up from the middle of the plot.
    await touch('touchStart', [[x, y]]);
    for (let k = 1; k <= 12; k++) { await touch('touchMove', [[x, y - 25 * k]]); await sleep(16); }
    await touch('touchEnd', []);
    await sleep(600);
    const scrolled = await js('window.scrollY');
    assert.ok(scrolled > 50, `the page scrolled (${scrolled})`);
    assert.deepEqual(await view(), v0, 'one finger does not pan the plot');
    assert.deepEqual(b.errors, []);
  });
});
