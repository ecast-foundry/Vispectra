// ============================================================
// FASE 01 — MUESTREO
// ============================================================
// Función: muestrear(texto, rng = Math.random)
//
// Recibe: el texto completo del archivo (string) y, opcionalmente,
//         un generador aleatorio inyectable (rng).
// Devuelve: {
//   lineas: [{indice, contenido}],   // todas las líneas del archivo
//   bloqueCentral: {inicio, fin},     // intervalo semiabierto [inicio, fin)
//   muestra: [indice],                // índices de las líneas muestreadas
//   diagnosticos: [diag]
// }
//
// Hace:
//   - R9: parte el texto en líneas (lectura de izquierda a derecha).
//   - R75: bloqueCentral.inicio = round(numlineas / 3)
//          bloqueCentral.fin    = min(numlineas,
//                                   max(inicio + 1,
//                                       round(2 * numlineas / 3)))
//   - R77: muestrea aleatoriamente todas las líneas del bloque central
//          [inicio, fin). Los extremos se reservan: el primero como
//          preámbulo, el último como residuo.
//   - Emite un diagnóstico MUESTREO con el total y el bloque.
//
// Justificación de las cotas:
//   El bloque central no es un tercio exacto. Se define por dos
//   márgenes heurísticos: se asume que el preámbulo y el residuo
//   juntos no superan 2/3 del archivo, y que el 1/3 restante es
//   zona segura de datos. Las cotas round(n/3) y round(2n/3) son
//   una apuesta razonable; si el archivo real tiene preámbulo o
//   residuo más grandes, la expansión desde el centro (R90) los
//   detectará empíricamente.
//
// Diagnósticos posibles:
//   - MUESTREO (info).
//
// NO hace:
//   - No limpia caracteres (eso es 02_lexer).
//   - No construye estructura_interna.
//   - No generaliza nada.
//
// Notas:
//   - R78 (fijación) ocurre después de 04_canon, no aquí.
//   - R79: el rng es inyectable para permitir tests reproducibles.
// ============================================================

export function sample(text, rng = Math.random) {
  const diagnostics = [];

  const lines = text
    .split('\n')
    .map((content, index) => ({ index, content }));

  const numlines = lines.length;

  let start = Math.round(numlines / 3);
  let end = Math.min(
    numlines,
    Math.max(start + 1, Math.round(2 * numlines / 3))
  );
  // R75b: when the middle third is mostly not rows of data (an
  // instrument's method footer longer than the data: Cary Eclipse writes
  // ~26 lines per spectrum; 15 rows of data under a long report), centre on
  // the longest run of rows that read as data instead (three or more).
  // Files whose middle third is data keep R75.
  const moved = numericRunBlock(lines, start, end);
  if (moved) ({ start, end } = moved);
  const centralBlock = { start, end };

  const centralIndices = [];
  for (let i = start; i < end; i++) {
    centralIndices.push(i);
  }

  const sampleIndices = muestrearSinRepeticion(centralIndices, centralIndices.length, rng);
  sampleIndices.sort((a, b) => a - b);

  diagnostics.push({
    severity: 'info',
    code: 'SAMPLING',
    params: {
      total: numlines,
      centralBlock: `${start}-${end}`,
      sampled: sampleIndices.length,
    },
  });

  return { lines, centralBlock, sample: sampleIndices, diagnostics };
}


// ------------------------------------------------------------
// R75b: a line that reads as data: two or more numbers, and more numbers
// than words ("400,0.12", "p0A1,4.0,3.9", "1,0.5,4,Vis,34.2"). A line of
// prose with a few numbers in it ("Line 3: value 3, another 6", "Date
// 2026-12-01, slit 2 nm") is not.
// ------------------------------------------------------------
const NUMBER = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/;
const MISSING_CELL = /^(-{1,3}|—|NaN|nan|NAN|NA|N\/A|n\/a|null|NULL|\?)$/;
/**
 * R118: a line of prose with numbers in it: two or more words, and more
 * words than numbers ("Line 3: parameter value 3, another 4.5 units",
 * "Scans: 2, slit 1.0 nm"). Never a row of data, whatever its shape; a
 * row with a label or a text cell ("Sample_A,0.5,0.6", "1,0.5,Vis,34.2")
 * has more numbers than words.
 */
export function proseLike(content) {
  const fields = content.replace(/\r$/, '').trim().split(/[,;\t]|\s+/).filter((f) => f !== '' && !MISSING_CELL.test(f));
  const numbers = fields.filter((f) => NUMBER.test(f)).length;
  const words = fields.length - numbers;
  return words >= 2 && words > numbers;
}

function dataLike(content) {
  const t = content.replace(/\r$/, '').trim();
  if (!t) return false;
  const fields = t.split(/[,;\t]|\s+/).filter((f) => f !== '');
  const numbers = fields.filter((f) => NUMBER.test(f)).length;
  return numbers >= 2 && numbers > fields.length - numbers;
}

// The shortest run of data lines that moves the centre (R75b): fewer
// than this is too little to tell data from a numbered list.
const MIN_RUN = 3;

function numericRunBlock(lines, start, end) {
  const flags = lines.map((l) => dataLike(l.content));
  let inMiddle = 0;
  for (let i = start; i < end; i++) if (flags[i]) inMiddle++;
  if (inMiddle >= 0.5 * (end - start)) return null;
  let best = null, runStart = -1;
  for (let i = 0; i <= flags.length; i++) {
    if (i < flags.length && flags[i]) { if (runStart < 0) runStart = i; continue; }
    if (runStart >= 0) {
      const len = i - runStart;
      if (!best || len > best.len) best = { from: runStart, len };
      runStart = -1;
    }
  }
  if (!best || best.len < MIN_RUN) return null;
  const s = best.from + Math.round(best.len / 3);
  return { start: s, end: Math.max(s + 1, best.from + Math.round((2 * best.len) / 3)) };
}

// ------------------------------------------------------------
// Auxiliar local: muestrea k elementos de `array` sin repetición,
// usando Fisher-Yates parcial con el rng inyectable (R79).
// ------------------------------------------------------------
function muestrearSinRepeticion(array, k, rng) {
  const copia = [...array];

  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rng() * (copia.length - i));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }

  return copia.slice(0, k);
}

