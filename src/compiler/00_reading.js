// ============================================================
// PHASE 00 — READING
// ============================================================
// Function: readFile(file)
//
// Input: File object.
// Output: { text: string | null, sheet?, diagnostics: [diag] }
//   - text: normalized content, no BOM, \n line breaks; null when the
//     file is not a table of text (the diagnostics say why).
//   - sheet: an Excel workbook's sheet, decoded ({ rows, name }; text
//     is null): main.js lays it out without the text compiler.
//   - decoded: an instrument's binary file read by its format — Galactic
//     SPC (formats/spc.js), OMNIC SPA/SPG (formats/spa.js), Bruker OPUS
//     (formats/opus.js) or Shimadzu UVProbe and instrument .spc, .kin
//     (formats/shimadzu.js): { format,
//     series, diagnostics }; text is null. main.js puts the spectra in
//     columns.
//   - diagnostics:
//       BOM_DETECTED (info)       a BOM was detected
//       ENCODING (info)           not UTF-8: UTF-16 by its BOM, or
//                                 Windows-1252 (Latin-1) when the bytes
//                                 are not valid UTF-8
//       XLSX_SHEET (info|warn)    an Excel workbook: which sheet was read
//       READ_XLS_LEGACY (error)   the old binary .xls (Excel 97–2003)
//       READ_XLSX_EMPTY (error)   a workbook with no numbers in any sheet
//       READ_XLSX_DAMAGED (error) a cell beyond Excel's limits: damaged
//       SPC_CUT_SHORT (error)     an SPC whose first spectrum the file does
//                                 not hold: cut short when copied
//       READ_ZIP_BROKEN (error)   a .xlsx that could not be unpacked
//       SHIMADZU_UNREADABLE (error) an OLE2 .spc or .kin that is not a
//                                 readable UVProbe document
//       READ_BINARY (error)       not text: an image, a PDF, a ZIP, an
//                                 instrument's own binary format…
//
// Does: decodes and normalizes.
// Does NOT: split into lines, filter, interpret.
// ============================================================

import { isZip, isOle2, isXlsx, readXlsx } from '../formats/xlsx.js';
import { isSpc, parseSpc, spcCutShort } from '../formats/spc.js';
import { isSpa, parseSpa } from '../formats/spa.js';
import { isOpus, parseOpus } from '../formats/opus.js';
import { readCfb } from '../formats/cfb.js';
import { isUvprobe, parseUvprobe, isShimadzuFlat, parseShimadzuFlat } from '../formats/shimadzu.js';

const BOM_UTF8 = '﻿';

const fail = (code, params = {}) => ({ text: null, diagnostics: [{ severity: 'error', code, params }] });

/** Whether bytes look like a binary file: NUL or many control characters. */
export function looksBinary(b) {
  const n = Math.min(b.length, 65536);
  let control = 0;
  for (let i = 0; i < n; i++) {
    const c = b[i];
    if (c === 0) return true;
    if (c < 9 || (c > 13 && c < 32 && c !== 27)) control++;
  }
  return n > 0 && control / n > 0.05;
}

/** Text of the bytes: UTF-16 by its BOM, UTF-8, else Windows-1252. */
export function decodeText(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(b), encoding: 'UTF-16LE' };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(b), encoding: 'UTF-16BE' };
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(b), encoding: 'UTF-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(b), encoding: 'Windows-1252' };
  }
}

export async function readFile(file) {
  // A File gives its bytes; a stand-in with only text() is text already.
  if (typeof file.arrayBuffer !== 'function') return normalizeText(await file.text());
  const bytes = new Uint8Array(await file.arrayBuffer());

  // UVProbe writes its .spc and .kin as an OLE2 document, like the old Excel.
  if (isOle2(bytes)) {
    let streams = null;
    try { streams = readCfb(bytes); } catch { /* damaged: said below */ }
    if (streams && isUvprobe(streams)) {
      let decoded;
      try { decoded = parseUvprobe(streams); } catch { return fail('SHIMADZU_UNREADABLE'); }
      if (streams.short.length) (decoded.diagnostics ||= []).push({ severity: 'warn', code: 'FILE_TRUNCATED', params: { part: streams.short.slice(0, 3).join(', ') } });
      return { text: null, decoded: { format: 'shimadzu', ...decoded }, diagnostics: [] };
    }
    return fail(/\.(spc|kin)$/i.test(file.name || '') ? 'SHIMADZU_UNREADABLE' : 'READ_XLS_LEGACY');
  }
  // An instrument's SPC file: sniffed by its bytes, not its extension
  // (after ZIP: "PK" has the same second byte as an SPC file).
  if (isOpus(bytes)) return { text: null, decoded: { format: 'opus', ...parseOpus(bytes) }, diagnostics: [] };
  if (!isZip(bytes) && isSpc(bytes)) return { text: null, decoded: { format: 'spc', ...parseSpc(bytes) }, diagnostics: [] };
  if (isSpa(bytes)) return { text: null, decoded: { format: 'spa', ...parseSpa(bytes) }, diagnostics: [] };
  // A Shimadzu instrument's own .spc: told by its exact size and range.
  if (isShimadzuFlat(bytes)) return { text: null, decoded: { format: 'shimadzu', ...parseShimadzuFlat(bytes) }, diagnostics: [] };
  // An SPC header with less data behind it than it declares: a cut file,
  // said as such (not "not a text file").
  const cut = !isZip(bytes) && spcCutShort(bytes);
  if (cut) return fail('SPC_CUT_SHORT', cut);
  if (isZip(bytes)) {
    if (!isXlsx(bytes)) return fail('READ_BINARY');
    try {
      const { rows, sheet, diagnostics } = await readXlsx(bytes);
      return { text: null, sheet: { rows, name: sheet }, diagnostics };
    } catch (err) {
      return fail(err.message === 'xlsx_empty' ? 'READ_XLSX_EMPTY' : err.message === 'xlsx_damaged' ? 'READ_XLSX_DAMAGED' : 'READ_ZIP_BROKEN');
    }
  }

  const utf16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (!utf16 && looksBinary(bytes)) return fail('READ_BINARY');
  const { text, encoding } = decodeText(bytes);
  const out = normalizeText(text);
  if (encoding !== 'UTF-8') out.diagnostics.push({ severity: 'info', code: 'ENCODING', params: { encoding } });
  return out;
}

function normalizeText(text) {
  const diagnostics = [];
  let normalizedText = text;

  if (normalizedText.startsWith(BOM_UTF8)) {
    normalizedText = normalizedText.slice(BOM_UTF8.length);
    diagnostics.push({
      severity: 'info',
      code: 'BOM_DETECTED',
      params: {},
    });
  }

  normalizedText = normalizedText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  return { text: normalizedText, diagnostics };
}
