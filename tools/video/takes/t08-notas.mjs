// ============================================================
// TAKE — t08-notas: notes, mechanism arrows and structures
// ============================================================
// Scenes of tools/video/scripts/tutorials.mjs (t08-notas). Methylene
// blue at t = 0 (the kinetics example), Figure mode, Notes tab.
// Positions are read from the drawn plot (tick labels, the S atom).
// ============================================================

const KIN = 'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv';
const layer = '.annotation-layer';
// The tools, in the order of src/ui/annotationsPanel.js (TOOLS).
const TOOLS = ['text', 'arrow', 'curve', 'line', 'brace', 'bracket', 'rect', 'ellipse', 'vline', 'hline', 'image', 'molecules'];
const tool = (name) => `.ann-tools .ann-tool:nth-child(${TOOLS.indexOf(name) + 1})`;
const T = (es, en, pt) => ({ es, en, pt });

/** Screen position of the data point (x, y): from the tick labels of the plot. */
const px = (v, x, y) => v.evaluate(`(() => {
  const at = (s) => { const t = [...document.querySelectorAll('#spectrumSvg text')].find((e) => e.textContent.trim() === s);
    const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [x6] = at('600'), [x7] = at('700'), [, y0] = at('0.00'), [, y1] = at('1.00');
  return { x: x6 + (x7 - x6) * (${x} - 600) / 100, y: y0 + (y1 - y0) * ${y} };
})()`);
/** A click of the annotation editor at (x, y): a pointer down and up on its layer. */
async function place(v, at) {
  await v.moveTo(at.x, at.y);
  await v.wait(200);
  await v.drag(layer, 0, 0, 120, at);
}

// A drawing "from another program": a band diagram, as Inkscape would copy it.
const BANDS = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="150" viewBox="0 0 220 150">
<rect x="30" y="24" width="150" height="16" rx="3" fill="#cfe0f3" stroke="#1f5fa8" stroke-width="1.5"/>
<rect x="30" y="108" width="150" height="16" rx="3" fill="#f6d9c6" stroke="#c2410c" stroke-width="1.5"/>
<text x="188" y="37" font-family="Times New Roman, serif" font-size="13" fill="#1f5fa8">CB</text>
<text x="188" y="121" font-family="Times New Roman, serif" font-size="13" fill="#c2410c">VB</text>
<path d="M78 104 L78 48" stroke="#14202b" stroke-width="1.6" marker-end="url(#a)"/>
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#14202b"/></marker></defs>
<text x="86" y="82" font-family="Times New Roman, serif" font-style="italic" font-size="15" fill="#14202b">hν</text>
<circle cx="120" cy="32" r="6" fill="#1f5fa8"/><text x="130" y="18" font-family="Times New Roman, serif" font-size="13" fill="#1f5fa8">e⁻</text>
<circle cx="120" cy="116" r="6" fill="none" stroke="#c2410c" stroke-width="1.6"/><text x="130" y="145" font-family="Times New Roman, serif" font-size="13" fill="#c2410c">h⁺</text>
<text x="105" y="12" text-anchor="middle" font-family="Times New Roman, serif" font-weight="bold" font-size="13" fill="#14202b">TiO₂</text>
</svg>`;

export default {
  tile: { sym: 'Nt', color: '#3FA796' },
  async setup(v) {
    await v.open(KIN);
    await v.choose('#sciXUnit', 'nm');
    await v.wait(400);
    await v.click('[data-mode-tab="figure"]');
    await v.wait(800);
    await v.click('#spectrumSvg [data-edit="y-label"]');
    await v.typeText('.direct-input', 'Absorbancia', { clear: true, enter: true, cps: 200 });
    await v.click('#spectrumSvg [data-edit="x-label"]');
    await v.typeText('.direct-input', 'Longitud de onda (nm)', { clear: true, enter: true, cps: 200 });
    await v.click('#figTabs [data-tab="legend"]');
    await v.wait(400);
    await v.evaluate(`(() => { const c = document.getElementById('ap-legend-show'); if (c && c.checked) c.click(); return 1; })()`);
    await v.click('#figTabs [data-tab="notes"]');
    await v.wait(600);
  },
  steps: [
    null,
    // 1 · Text, arrows, braces and reference lines.
    async (v) => {
      await v.focusAll(['#annotationsPanel', '#plotWrapper']);
      await v.click('.ann-edit');
      await v.wait(400);
      // λmax: a vertical line at 664 nm.
      await v.click(tool('vline'));
      await place(v, await px(v, 664, 0.8));
      await v.wait(1200);
      // The dimer's shoulder: a text and an arrow.
      await v.click(tool('text'));
      await place(v, await px(v, 500, 0.8));
      await v.wait(500);
      await v.typeText('#annotationsPanel textarea', 'dímero', { clear: true, cps: 12 });
      await v.wait(500);
      const a = await px(v, 548, 0.79), b = await px(v, 604, 0.66);
      await v.click(tool('arrow'));
      await v.moveTo(a.x, a.y);
      await v.drag(layer, b.x - a.x, b.y - a.y, 900, a);
      await v.wait(1200);
    },
    // 2 · Structures from SMILES, InChI or the catalogue.
    async (v) => {
      await v.click(tool('molecules'));
      await v.wait(900);
      await v.focusAll(['#annotationsPanel .mol-add', '#plotWrapper']);
      await v.evaluate(`(() => { const d = document.querySelector('.mol-add'); if (d) d.open = true; return 1; })()`);
      await v.click('.mol-add input');
      await v.typeText('.mol-add input', 'metileno', { cps: 10 });
      await v.wait(600);
      await v.click('.mol-catalog__item');
      await v.wait(1200);
      await v.evaluate(`(() => { const s = [...document.querySelectorAll('#annotationsPanel select')].find((x) => [...x.options].some((o) => o.value === 'element'));
        s.value = 'element'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      await v.focus('#plotWrapper');
      await v.wait(1600);
    },
    // 3 · A curved arrow with a half head: one electron (•OH → S).
    async (v) => {
      const S = await v.evaluate(`(() => { const t = [...document.querySelectorAll('#spectrumSvg text')].find((e) => /^S/.test(e.textContent.trim()));
        const r = t.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      await v.focusAll(['#annotationsPanel', '#plotWrapper']);
      await v.click(tool('text'));
      await place(v, { x: S.x + 92, y: S.y + 16 });
      await v.wait(400);
      await v.typeText('#annotationsPanel textarea', '•OH', { clear: true, cps: 8 });
      await v.click('#annotationsPanel input[type="checkbox"]');
      await v.wait(600);
      await v.click(tool('curve'));
      const from = { x: S.x + 92, y: S.y + 2 }, to = { x: S.x + 7, y: S.y - 3 };
      await v.moveTo(from.x, from.y);
      await v.drag(layer, to.x - from.x, to.y - from.y, 900, from);
      await v.wait(500);
      await v.evaluate(`(() => { const s = [...document.querySelectorAll('#annotationsPanel select')].find((x) => [...x.options].some((o) => o.value === 'half'));
        s.value = 'half'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      await v.wait(700);
      // The middle handle, pulled up: the arrow arcs over the ring.
      await v.focus('#plotWrapper');
      const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      const apex = await v.evaluate(`(() => { const sel = [...document.querySelectorAll('#spectrumSvg .annotation-handle, #spectrumSvg [data-handle="c"]')].pop();
        if (!sel) return null; const r = sel.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      const h = apex || { x: mid.x, y: mid.y + 20 };
      await v.moveTo(h.x, h.y);
      await v.drag(layer, 0, -(h.y - mid.y) - 34, 1000, h);
      await v.wait(1300);
    },
    // 4 · Paste a picture or an SVG from another program.
    async (v) => {
      await v.evaluate('document.activeElement?.blur(); 1');
      await v.keys(['Ctrl', 'V'], { key: 'v', ctrl: true });
      await v.evaluate(`(() => { const dt = new DataTransfer(); dt.setData('text/plain', ${JSON.stringify(BANDS)});
        document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return 1; })()`);
      await v.wait(1200);
      // It lands in the middle: dragged to the free space under the UV bands.
      await v.focus('#plotWrapper');
      const box = await v.evaluate(`(() => { const r = [...document.querySelectorAll('#spectrumSvg .annotation-selection')].pop()?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
      const to = await px(v, 405, 0.42);
      if (box) await v.drag(layer, to.x - box.x, to.y - box.y, 1200, box);
      await v.wait(1500);
    },
  ],
};
