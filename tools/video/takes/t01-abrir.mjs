// ============================================================
// TAKE — t01-abrir: what happens on screen, scene by scene
// ============================================================
// steps[i] runs while scene i of tools/video/scripts/tutorials.mjs
// is on screen (scene 0 is the title card: nothing to do). `v` is
// the director (make.mjs): v.peek, v.drop, v.accept, v.focus, v.wait…
// Texts that appear inside the app's picture come in three languages.
// ============================================================

const T = (es, en, pt) => ({ es, en, pt });

const CARY = 'examples/fluorescence/public/cary_eclipse_stern_volmer_quench.csv';
const PLANTS = 'examples/raman/public/plants_spectra_in_rows.csv';
const RIGAKU = 'examples/xrd/public/rigaku_miniflex_CdO_In2O3.asc';
const COMMAS = 'examples/edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv';
const JCAMP = 'examples/ftir/synthetic/ftir_PE_aged_difdup.jdx';

export default {
  tile: { sym: 'Ab', color: '#3FA796' }, // Preparar
  steps: [
    null,
    // 1 · Drop the file as the instrument wrote it.
    async (v) => {
      await v.peek(CARY, { head: 9, tail: 4, tag: T('Cary Eclipse · fluorescencia', 'Cary Eclipse · fluorescence', 'Cary Eclipse · fluorescência') });
      await v.wait(2600);
      await v.drop(CARY);
      await v.focus('#plotWrapper');
      await v.wait(1500);
    },
    // 2 · Headers, methods and metadata set aside on their own.
    async (v) => {
      await v.peek(CARY, {
        head: 9, tail: 4, tag: T('lo que lee Vispectra', 'what Vispectra reads', 'o que o Vispectra lê'),
        chips: [{ line: 1, text: T('encabezado', 'header', 'cabeçalho') }, { line: 'tail', text: T('método del equipo', "the instrument's method", 'método do equipamento') }],
      });
      await v.wait(1200);
      await v.sort();
      await v.wait(3200);
      await v.hidePeek();
      await v.focus('#plotWrapper');
      await v.wait(800);
    },
    // 3 · Spectra in rows: transpose.
    async (v) => {
      await v.peek(PLANTS, { head: 6, tail: 0, width: 900, tag: T('59 espectros en renglones', '59 spectra in rows', '59 espectros em linhas') });
      await v.wait(2000);
      await v.drop(PLANTS);
      await v.focus('dialog[open]');
      await v.wait(1600);
      await v.accept();
      await v.focus('#plotWrapper');
      await v.wait(1800);
    },
    // 4 · X in the header: rebuild it.
    async (v) => {
      await v.peek(RIGAKU, { lines: [[1, 6], [42, 47], [78, 82]], mark: [44, 45, 46, 78], tag: T('Rigaku MiniFlex · DRX', 'Rigaku MiniFlex · XRD', 'Rigaku MiniFlex · DRX') });
      await v.wait(2600);
      await v.drop(RIGAKU);
      await v.focus('dialog[open]');
      await v.wait(1600);
      await v.accept();
      await v.focus('#plotWrapper');
      await v.wait(1800);
    },
    // 5 · An ambiguous comma: it asks.
    async (v) => {
      await v.peek(COMMAS, { lines: [[1, 6]], mark: [1], width: 720, tag: T('¿100.8922, o 100 y 8922?', '100.8922, or 100 and 8922?', '100.8922, ou 100 e 8922?') });
      await v.wait(1800);
      await v.drop(COMMAS);
      await v.focus('dialog[open]');
      // The proposal is already x and y (R113): 100, 101, 102… is an x grid.
      await v.wait(3200);
      await v.accept();
      await v.focus('#plotWrapper');
      await v.wait(1200);
    },
    // 6 · Compressed JCAMP-DX.
    async (v) => {
      await v.peek(JCAMP, { lines: [[1, 4], [8, 10], [17, 23]], mark: [17, 18, 19, 20, 21, 22, 23], width: 840, tag: T('JCAMP-DX · Y comprimida', 'JCAMP-DX · compressed Y', 'JCAMP-DX · Y comprimida') });
      await v.wait(2400);
      await v.drop(JCAMP);
      await v.focus('#plotWrapper');
      await v.wait(1800);
    },
    // 7 · The formats (a card of chips).
    async (v) => {
      await v.focus(null);
      await v.wait(800);
    },
  ],
  /** Scene 7 is shown as chips, not as a caption. */
  chips: [7],
};
