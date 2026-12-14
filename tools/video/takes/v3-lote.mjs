// ============================================================
// TAKE — v3-lote (voiced): many files at once
// ============================================================
// Scenes of tools/video/scripts/v3-lote.mjs, in the author's voice; each
// action waits for its words (v.until) and the drawn scenes are timed
// by them (v.cue).
//   Act 1: five spectra of methylene blue, one file per time (and an
//   empty one, as instruments sometimes leave): Batch… reads the time
//   from each name and joins them into one series.
//   Act 2: examples/batch/ (3 TiO₂ samples × 4 techniques + a recipe)
//   dropped whole: one sheet per sample, a comparison, in a ZIP. The
//   sheets shown are those the same folder gives (made in setup).
// ============================================================
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const T = (es, en, pt) => ({ es, en, pt });
const KIN_DIR = 'examples/uv-vis/public/mb_kinetics_one_file_per_time';
const TIO2_DIR = 'examples/batch';
const EMPTY = 'UVVis_SMA_NEGERI_1_LABO_A_1_150min.txt';
const TECH = ['cinetica', 'drs', 'raman', 'xrd'];
const GLYPH = { cinetica: 'kin', drs: 'drs', raman: 'raman', xrd: 'xrd' };
const SAMPLES = ['N-TiO2', 'P25', 'TiO2-SG'];

const SIDE = T(['Inicio', 'Documentos', 'Descargas', 'Laboratorio'], ['Home', 'Documents', 'Downloads', 'Lab'], ['Início', 'Documentos', 'Downloads', 'Laboratório']);
const COLS = T(['Nombre', 'Tamaño', 'Modificado'], ['Name', 'Size', 'Modified'], ['Nome', 'Tamanho', 'Modificado']);
const LAB = T('Laboratorio', 'Lab', 'Laboratório');

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const OUT = (v) => path.dirname(v.downloads);

/** The kinetics files, as a file manager lists them: name, size, when measured. */
function kineticsFiles(v, lang) {
  const loc = lang === 'pt' ? 'pt-BR' : lang;
  const size = (n) => (n ? `${(n / 1000).toLocaleString(loc, { maximumFractionDigits: 1 })} kB` : '0 B');
  const when = (d) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
  const names = fs.readdirSync(path.join(v.root, KIN_DIR)).sort(natural);
  const list = names.map((name) => {
    const text = fs.readFileSync(path.join(v.root, KIN_DIR, name), 'latin1');
    const [, date] = text.match(/Measurement Date\t(\S+)/);
    const [, time] = text.match(/Measurement Time\t(\S+)/);
    return { name, size: size(text.length), date: when(new Date(`${date}T${time}`)), kind: 'txt', mark: name.match(/\d+min/)[0], abs: path.join(v.root, KIN_DIR, name), text };
  });
  const last = new Date(`2026-02-28T13:32:00`);
  list.push({ name: EMPTY, size: size(0), date: when(last), kind: 'txt', dim: true, abs: path.join(OUT(v), 'kinetics', EMPTY), text: '' });
  return list;
}

/** The TiO₂ folder in the file manager: the samples by rows, the techniques by columns; then the recipe. */
const tio2Files = (extra = []) => [
  ...[...SAMPLES, ...extra].sort(natural).flatMap((s) => TECH.map((t) => ({ name: `${s}_${t}.csv`, glyph: GLYPH[t], sample: s }))),
  { name: 'logo.svg' }, { name: 'lote_TiO2.yaml' },
];

export default {
  tile: { sym: 'Lt', color: '#9C7FD0' }, // Serie
  kicker: T('Lote', 'Batch', 'Lote'),
  async setup(v) {
    // The empty file of act 1 (a measurement that left nothing).
    fs.mkdirSync(path.join(OUT(v), 'kinetics'), { recursive: true });
    fs.writeFileSync(path.join(OUT(v), 'kinetics', EMPTY), '');
    // Act 2's sheets, as the same folder gives them: the batch once, its PDFs as pictures.
    const dl = v.downloads;
    fs.rmSync(dl, { recursive: true, force: true });
    const tio2 = fs.readdirSync(path.join(v.root, TIO2_DIR)).filter((f) => !/^README/.test(f)).map((f) => path.join(TIO2_DIR, f));
    await v.open(tio2);
    let zip = null;
    for (let i = 0; i < 120 && !zip; i++) {
      await v.wait(500);
      zip = fs.existsSync(dl) ? fs.readdirSync(dl).find((f) => f.endsWith('.zip')) : null;
    }
    if (!zip) throw new Error('setup: the TiO₂ batch gave no ZIP');
    await v.wait(800);
    const unz = path.join(OUT(v), 'zip');
    fs.rmSync(unz, { recursive: true, force: true });
    await run('unzip', ['-q', '-o', path.join(dl, zip), '-d', unz]);
    const pdfs = [];
    (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.pdf')) pdfs.push(p); } })(unz);
    for (const pdf of pdfs) await run('pdftoppm', ['-r', '110', '-png', '-singlefile', pdf, path.join(OUT(v), `sheet-${path.basename(pdf, '.pdf').replace(/^ficha_/, '')}`)]);
    fs.rmSync(dl, { recursive: true, force: true });
    // Act 1's state: the first spectrum open (in Analysis), the treatment the batch will repeat.
    await v.evaluate(`localStorage.removeItem('vispectra.mode'), 1`);
    await v.reload();
    await v.open(`${KIN_DIR}/UVVis_SMA_NEGERI_1_LABO_A_1_0min.txt`);
    await v.choose('#sciXUnit', 'nm');
    await v.choose('#sciYQuantity', 'absorbance');
    await v.wait(500);
    if (!(await v.evaluate(`!!document.querySelector('.sci-op[data-op="kinetics.pseudo_first_order"]')`))) { await v.click('.sci-stage[data-stage="series"]'); await v.wait(500); }
    await v.click('.sci-op[data-op="kinetics.pseudo_first_order"]');
    await v.wait(900);
    await v.type('#sciStepEditor [data-param="range"] input:first-of-type', 600);
    await v.type('#sciStepEditor [data-param="range"] input:last-of-type', 700);
    await v.wait(900);
    await v.click('.inspector__tab[data-tab="step"]');
    await v.wait(600);
  },
  steps: [
    // 1 · The lab's files: one per measurement.
    async (v) => {
      const lang = v.lang;
      const files = kineticsFiles(v, lang);
      const head = (f) => f.text.split(/\r?\n/).slice(0, 16).map((l) => l.replace(/\t/g, '   '));
      const arrive = v.cue('llegan') + 0.1;
      await v.draw('desktop', {
        fm: {
          x: 80, y: 90, w: 1400, h: 600, zoom: 1.3, path: [v.L(LAB), 'Cinetica_MB'], view: 'list', side: v.L(SIDE), sideAt: 3, cols: v.L(COLS),
          files: files.map((f, k) => ({ ...f, abs: undefined, text: undefined, at: arrive + 0.3 * k })),
        },
        marks: { at: v.cue('cada media'), stagger: 0.22 },
        opens: files.slice(0, 3).map((f, k) => ({ x: 900 + 60 * k, y: 200 + 62 * k, w: 960 - 60 * k, zoom: 1.12, name: f.name, lines: head(f), at: v.cue('Abrirlos') + [0, 0.55, 1.1][k] })),
        clock: { at: v.cue('se lleva'), dur: 1.8, from: '14:05', to: '18:40' },
        time: '14:05',
      });
    },
    // 2 · Batch…: the same treatment for every file; the time read from each name.
    async (v) => {
      await v.draw(null);
      await v.until('Lote');
      await v.click('#btnBatch');
      await v.wait(600);
      await v.focus('#batchDialog');
      await v.until('todos los archivos');
      await v.point('#batchFiles');
      await v.setFile('#batchFiles', kineticsFiles(v, v.lang).map((f) => f.abs));
      await v.until('patrón');
      await v.typeText('#batchPattern', '{sample}_{time:min}min', { cps: 20 });
      await v.until('lo lee');
      await v.focus('#batchPreview');
      await v.until('una sola serie');
      await v.click('#batchModeSeries');
      await v.wait(600);
      await v.click('#batchRun');
    },
    // 3 · The series; its results, each with its standard error; the file that could not be read.
    async (v) => {
      for (let i = 0; i < 40; i++) {
        if (await v.evaluate(`(() => { const b = document.querySelectorAll('#batchDownloads button')[3]; if (b) b.dataset.vid = 'openSeries'; return !!b; })()`)) break;
        await v.wait(250);
      }
      await v.focus('#batchSummary');
      await v.until('serie');
      await v.click('[data-vid="openSeries"]');
      await v.wait(700);
      await v.focus(null);
      await v.until('tabla');
      await v.click('.inspector__tab[data-tab="results"]');
      await v.wait(500);
      await v.focus('#sciResults .sci-result');
      await v.until('error estándar');
      await v.focus('#sciResults .sci-result table');
      await v.until('lista para', -0.2);
      await v.click('#sciResults .sci-result .sci-copy');
      await v.pasted(T('Pegado en tu hoja de cálculo', 'Pasted in your spreadsheet', 'Colado na sua planilha'));
      await v.until('te lo dice', -0.3);
      await v.hidePeek();
      await v.click('#btnBatch');
      await v.wait(500);
      await v.evaluate(`document.querySelector('#batchSummary tr.batch-row--failed').scrollIntoView({ block: 'nearest' }), 1`);
      await v.focus('#batchSummary tr.batch-row--failed');
    },
    // 4 · Three samples × four techniques, and a recipe: the folder dropped on the window.
    async (v) => {
      const files = tio2Files();
      const at = (w) => v.cue(w);
      const rows = SAMPLES.map((s) => files.filter((f) => f.sample === s).map((f) => f.name));
      const cols = TECH.map((t) => files.filter((f) => f.name.endsWith(`_${t}.csv`)).map((f) => f.name));
      const t1 = at('tres muestras'), t2 = at('cuatro técnicas'), t3 = at('doce archivos'), t4 = at('una receta'), t5 = at('Sueltas');
      const lit = [
        ...rows.map((names, k) => ({ at: t1 + 0.35 * k, until: t1 + 0.35 * k + 0.6, names })),
        ...cols.map((names, k) => ({ at: t2 + 0.3 * k, until: t2 + 0.3 * k + 0.55, names })),
        { at: t3, until: t4, names: files.filter((f) => f.sample).map((f) => f.name) },
        { at: t4, until: t5 + 0.3, names: ['lote_TiO2.yaml'] },
      ];
      const sc = v.scene, end = sc.t0 + 0.5 + sc.clip.dur;
      await v.draw('desktop', {
        fm: { x: 80, y: 96, w: 1070, h: 660, path: [v.L(LAB), 'Muestras_TiO2'], view: 'grid', side: v.L(SIDE), sideAt: 3, files },
        app: { x: 1200, y: 190, w: 660, shot: '/_out/app-drop.png' },
        lit,
        drag: { at: t5 + 0.1, dur: 1.3, drop: t5 + 1.75, from: { x: 330, y: 118 }, to: { x: 1530, y: 420 }, label: 'Muestras_TiO2', count: files.length },
        maximize: end - Date.now() / 1000 + 0.15,
        time: '18:42',
      });
      // Under the drawing: the dialog closed, the window as it will be seen.
      await v.wait(600);
      await v.evaluate(`document.getElementById('batchDialog').close(), 1`);
      await v.focus(null);
      await v.wait(400);
      await v.snapshot('app-drop');
    },
    // 5 · One sheet per sample, the comparison, all in a ZIP.
    async (v) => {
      await v.draw(null);
      const tio2 = fs.readdirSync(path.join(v.root, TIO2_DIR)).filter((f) => !/^README/.test(f)).map((f) => path.join(TIO2_DIR, f));
      await v.open(tio2);
      await v.until('con sus', -0.4);
      await v.draw('sheets', {
        sheets: ['/_out/sheet-TiO2-SG.png', '/_out/sheet-N-TiO2.png', '/_out/sheet-P25.png'],
        cmp: '/_out/sheet-comparacion.png',
        at: { fan: 0.2, cmp: v.cue('una más'), color: v.cue('Cada muestra'), zip: v.cue('Todo sale') },
        zip: 'Ficha_TiO2_lote.zip',
        contents: ['ficha_TiO2-SG.pdf', 'ficha_N-TiO2.pdf', 'ficha_P25.pdf', 'ficha_comparacion.pdf', 'datos/comparacion_*.csv'],
        time: '18:43',
      });
      // The ZIP's contents, long enough to be read.
      await v.until('ZIP');
      await v.wait(2600);
    },
    // 6 · The recipe is a text file; a new sample is one more file per technique.
    async (v) => {
      const yaml = fs.readFileSync(path.join(v.root, TIO2_DIR, 'lote_TiO2.yaml'), 'utf8').split('\n');
      const n = (re) => yaml.findIndex((l) => re.test(l));
      const pick = [];
      const take = (a, b) => { for (let k = a; k <= b; k++) pick.push({ n: k + 1, text: yaml[k] }); };
      take(n(/^vispectra:/), n(/^vispectra:/) + 3);
      pick.push({ n: '', text: '' });
      take(n(/^batch:/), n(/^\s+comparison:/));
      pick.push({ n: '', text: '' });
      take(n(/^samples:/), n(/^\s+P25:/));
      pick.push({ n: '', text: '' });
      pick.push({ n: n(/^panels:/) + 1, text: 'panels:' });
      yaml.forEach((l, k) => { if (/^\s+- technique:/.test(l)) pick.push({ n: k + 1, text: `${l}   …` }); });
      const at = (re) => pick.findIndex((x) => re.test(x.text));
      const batchA = at(/^batch:/), batchB = at(/^\s+comparison:/), pat = at(/pattern:/);
      const tNext = v.cue('próxima vez'), tOpen = v.cue('al abrir'), tNew = v.cue('Una muestra nueva'), tFile = v.cue('archivo más');
      const files = tio2Files(['TiO2-Fe']).map((f) => {
        if (f.sample === 'TiO2-Fe') return { ...f, at: tFile + 0.18 * TECH.indexOf(f.name.split('_')[1].replace('.csv', '')) };
        if (f.sample === 'TiO2-SG' || !f.sample) return { ...f, shift: { at: tNew + 0.1, dy: 138 } };
        return f;
      });
      await v.draw('recipe', {
        text: { x: 70, y: 96, w: 930, name: 'lote_TiO2.yaml', lines: pick,
          hl: [{ at: tNext, until: tOpen, from: batchA, to: batchB }, { at: tOpen, from: pat, to: pat }] },
        fm: { x: 1040, y: 96, w: 820, h: 800, path: ['Muestras_TiO2'], view: 'grid', files },
        time: '18:44',
      });
    },
  ],
};
