import { state } from '../plot/state.js';
import { inlineSvgImages } from './svgInline.js';
import { t } from '../i18n.js';
import { wallText } from '../plot/timeTicks.js';
import { applyPipeline } from './pipeline.js';
import { embedPdfFonts, flattenBaselineShift, rasterFontFaces } from './pdfFonts.js';
import { rasterScale, pngWithDpi, jpegWithDpi, RASTER_FORMATS } from './raster.js';
import { encodeTiff } from './tiff.js';
import { SCREEN_ONLY } from '../plot/checks.js';
import { downloadBlob, SVG_NS } from '../util/dom.js';

// ============================================================
// PLOT EXPORT (SVG / PNG / JPEG / TIFF / PDF)
// ============================================================

/**
 * options.sink(bytes, fileName, mime): the file is handed over (to a
 * batch's .zip) instead of downloaded.
 */
/** What is on screen only (plot/checks.js). */
export { SCREEN_ONLY };

/** A copy of the drawing without what belongs to the screen, ready to export. */
export function exportableCopy(svg) {
  const copy = svg.cloneNode(true);
  copy.querySelectorAll(SCREEN_ONLY).forEach((el) => el.remove());
  copy.querySelectorAll('.is-editable, .is-draggable, .is-hovered').forEach((el) => el.classList.remove('is-editable', 'is-draggable', 'is-hovered'));
  // SVG pictures (a scheme from ChemDraw, Inkscape…) as vectors: the PDF
  // would leave them out, an SVG file would keep them sealed.
  inlineSvgImages(copy);
  return copy;
}

export function exportarPlot(liveSvg, format, options = {}) {
  if (!liveSvg || !liveSvg.innerHTML) return;
  // Exported as drawn, minus the screen's own layers (a pinned point, the
  // handles of a selected note) — and a redraw cannot change it meanwhile.
  const svg = exportableCopy(liveSvg);
  const sink = typeof options.sink === 'function' ? options.sink : null;

  const transparent = options.transparent === true;
  const name = safeFileName(options.name) || `vispectra_plot_${Date.now()}`;
  const frame = state.frame || { width: 800, height: 500 };
  // The drawing's own size: the frame plus a legend placed outside it.
  const vb = svg.viewBox?.baseVal;
  const width = vb && vb.width > 0 ? vb.width : frame.width;
  const height = vb && vb.height > 0 ? vb.height : frame.height;

  const serializer = new XMLSerializer();
  let svgString = serializer.serializeToString(svg);

  if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) {
    svgString = svgString.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  }

  svgString = svgString.replace(/<svg([^>]*)>/, (match, attrs) => {
    const clean = attrs
      .replace(/\s+width="[^"]*"/g, '')
      .replace(/\s+height="[^"]*"/g, '')
      .replace(/\s+style="[^"]*"/g, '');
    return `<svg${clean} width="${width}" height="${height}" style="display:block;">`;
  });

  if (format === 'svg') {
    if (!transparent) {
      // Inyectar rect blanco como primer hijo → queda al fondo del z-order
      // dentro del SVG (no tapa nada). SVG no serializa CSS externo, así
      // que el background del #spectrumSvg no viaja con la exportación.
      svgString = svgString.replace(
        /(<svg[^>]*>)/,
        `$1<rect width="${width}" height="${height}" fill="#ffffff"/>`
      );
    }
    if (sink) { sink(new TextEncoder().encode(svgString), `${name}.svg`, 'image/svg+xml'); return Promise.resolve({}); }
    descargarArchivo(svgString, 'image/svg+xml;charset=utf-8', 'svg', name);
  } else if (RASTER_FORMATS.includes(format)) {
    // dpi: resolution; widthCm: print width (else the figure's own size).
    return exportarRaster(svg, format, width, height, {
      transparent, name, dpi: options.dpi, widthCm: options.widthCm, sink,
    });
  } else if (format === 'pdf') {
    // A copy: the page may redraw the plot while the PDF is being built.
    return exportarPDF(svg, width, height, name, sink);
  }
  return Promise.resolve();
}

// ------------------------------------------------------------
// PNG / JPEG — drawn on a canvas at the resolution asked for, with the
// figure's fonts inside, and the dpi written in the file.
// ------------------------------------------------------------
async function exportarRaster(svg, format, width, height, { transparent, name, dpi = 300, widthCm = null, sink = null }) {
  const plan = rasterScale(width, height, { dpi: Number(dpi) || 300, widthCm: Number(widthCm) || null });
  // The fonts inside the SVG (an image cannot see the page's); offline,
  // the system's are used.
  let fonts = true;
  try {
    const css = await rasterFontFaces(svg);
    if (css) {
      const style = document.createElementNS(SVG_NS, 'style');
      style.textContent = css;
      svg.insertBefore(style, svg.firstChild);
    }
  } catch (err) {
    console.warn('Raster fonts not available, system fonts used:', err);
    fonts = false;
  }
  let svgString = new XMLSerializer().serializeToString(svg);
  if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) svgString = svgString.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  svgString = svgString.replace(/<svg([^>]*)>/, (m, attrs) => {
    const clean = attrs.replace(/\s+width="[^"]*"/g, '').replace(/\s+height="[^"]*"/g, '').replace(/\s+style="[^"]*"/g, '');
    return `<svg${clean} width="${width}" height="${height}" style="display:block;">`;
  });

  const url = URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('SVG → canvas failed'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = plan.pixels;
    const ctx = canvas.getContext('2d');
    // JPEG has no transparency: always white. PNG and TIFF honour `transparent`.
    if (format === 'jpeg' || !transparent) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const result = { raster: { dpi: plan.dpi, pixels: plan.pixels, widthCm: plan.widthCm, clamped: plan.clamped }, fonts };
    if (format === 'tiff') {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const tiff = encodeTiff(pixels, canvas.width, canvas.height, { dpi: plan.dpi, alpha: transparent });
      if (sink) { sink(tiff, `${name}.tif`, 'image/tiff'); return result; }
      downloadBlob(tiff, `${name}.tif`, 'image/tiff');
      return result;
    }
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas too large'))), mime, 0.95));
    const raw = new Uint8Array(await blob.arrayBuffer());
    const bytes = format === 'jpeg' ? jpegWithDpi(raw, plan.dpi) : pngWithDpi(raw, plan.dpi);
    if (sink) { sink(bytes, `${name}.${format}`, mime); return result; }
    downloadBlob(bytes, `${name}.${format}`, mime);
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * What to tell after an export (a status message), from its result:
 * fonts missing, or the size of a PNG/JPEG. null: nothing to say.
 */
export function exportNotice(result) {
  if (!result) return null;
  if (result.raster) {
    const r = result.raster;
    const params = { w: r.pixels[0], h: r.pixels[1], dpi: r.dpi, cm: (Math.round(r.widthCm * 10) / 10).toString() };
    if (r.clamped) return { key: 'export_raster_clamped', params, kind: 'warn' };
    if (result.fonts === false) return { key: 'raster_fonts_fallback', params, kind: 'warn' };
    return { key: 'export_raster_done', params, kind: 'ok' };
  }
  if (result.fonts === false) return { key: 'pdf_fonts_fallback', params: {}, kind: 'warn' };
  return null;
}

/** The resolution chosen in the Export section (dpi), 300 if none. */
export function chosenDpi() {
  const v = Number(document.getElementById('exportDpi')?.value);
  return v > 0 ? v : 300;
}

// ------------------------------------------------------------
// PDF — Usa svg2pdf con dimensiones exactas del frame
// ------------------------------------------------------------
async function exportarPDF(svg, width, height, name, sink = null) {
  if (!window.jspdf || !window.svg2pdf) return alert('PDF libs loading...');
  const { jsPDF } = window.jspdf;

  const orientation = width >= height ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
    // Deflate the streams: a picture (a logo) is stored raw otherwise.
    compress: true
  });

  // The figure's text alternative (plot/index.js) as the PDF's title and subject.
  const said = (tag) => svg.querySelector(`:scope > ${tag}`)?.textContent || '';
  if (said('title')) doc.setProperties({ title: said('title'), subject: said('desc'), creator: 'Vispectra' });
  // Unicode fonts (services/pdfFonts.js); without them, the standard ones.
  const fonts = await embedPdfFonts(doc, svg);
  flattenBaselineShift(svg);
  await doc.svg(svg, { x: 0, y: 0, width, height });
  // Through downloadBlob, as every other file (the desktop app saves it with its own dialog).
  (sink || downloadBlob)(new Uint8Array(doc.output('arraybuffer')), `${name}.pdf`, 'application/pdf');
  return { fonts };
}

// ------------------------------------------------------------
// Tiles: a big page on home-printer sheets (services/page.js tilePlan)
// ------------------------------------------------------------
/**
 * One PDF with a sheet per tile: each shows its part of the page at real
 * size inside the printable area, a dashed line where the next sheet's
 * edge goes, and its label (B3 · 7/20) in the margin.
 *   plan    tilePlan(…) in mm; offset: the page's bleed/marks around it (mm)
 *   say     { sheet(label, n, total) } the margin's text
 */
export async function exportTilesPDF(liveSvg, plan, { name, offset = 0, sink = null, say = {} } = {}) {
  if (!window.jspdf || !window.svg2pdf) return alert('PDF libs loading...');
  const { jsPDF } = window.jspdf;
  const svg = exportableCopy(liveSvg);
  const k = 96 / 25.4;
  const [sw, sh] = plan.sheet.map((v) => v * k);
  const doc = new jsPDF({ orientation: sw >= sh ? 'landscape' : 'portrait', unit: 'px', format: [sw, sh], hotfixes: ['px_scaling'], compress: true });
  const fonts = await embedPdfFonts(doc, svg);
  flattenBaselineShift(svg);
  const mk = (tag, attrs) => { const e = document.createElementNS(SVG_NS, tag); for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v)); return e; };
  const m = plan.margin * k, [cw, ch] = plan.cell.map((v) => v * k), ov = plan.overlap * k;
  const total = plan.tiles.length;
  for (let n = 0; n < total; n++) {
    const tl = plan.tiles[n];
    if (n) doc.addPage([sw, sh], sw >= sh ? 'landscape' : 'portrait');
    const sheet = mk('svg', { xmlns: SVG_NS, width: sw, height: sh, viewBox: `0 0 ${sw} ${sh}` });
    sheet.append(mk('rect', { width: sw, height: sh, fill: '#ffffff' }));
    const part = mk('svg', { x: m, y: m, width: cw, height: ch, viewBox: `${(tl.x + offset) * k} ${(tl.y + offset) * k} ${cw} ${ch}`, overflow: 'hidden' });
    for (const child of svg.childNodes) part.append(child.cloneNode(true));
    sheet.append(part);
    // Where the neighbour's edge goes (glue it over this strip), and the edge of what is printed.
    const guide = { stroke: '#888888', 'stroke-width': 0.6, 'stroke-dasharray': '4 3', fill: 'none' };
    if (tl.col < plan.cols - 1) sheet.append(mk('line', { x1: m + cw - ov, y1: m, x2: m + cw - ov, y2: m + ch, ...guide }));
    if (tl.row < plan.rows - 1) sheet.append(mk('line', { x1: m, y1: m + ch - ov, x2: m + cw, y2: m + ch - ov, ...guide }));
    sheet.append(mk('rect', { x: m, y: m, width: cw, height: ch, stroke: '#bbbbbb', 'stroke-width': 0.4, fill: 'none' }));
    const label = mk('text', { x: m, y: m - 2.5 * k * 0.6, 'font-size': 9, 'font-family': 'sans-serif', fill: '#555555' });
    label.textContent = say.sheet ? say.sheet(tl.label, n + 1, total) : `${tl.label} · ${n + 1}/${total}`;
    sheet.append(label);
    await doc.svg(sheet, { x: 0, y: 0, width: sw, height: sh });
  }
  (sink || downloadBlob)(new Uint8Array(doc.output('arraybuffer')), `${name}.pdf`, 'application/pdf');
  return { fonts, sheets: total };
}

// ------------------------------------------------------------
// Descarga genérica
// ------------------------------------------------------------
/**
 * A file name from a recipe pattern, without characters that file
 * systems refuse; '' when nothing is left.
 */
export function safeFileName(name) {
  return String(name ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120);
}

function descargarArchivo(content, mimeType, extension, name = null) {
  downloadBlob(content, `${name || `vispectra_${extension === 'csv' ? 'data' : 'plot'}_${Date.now()}`}.${extension}`, mimeType);
}

// ============================================================
// CSV EXPORT (sin cambios)
// ============================================================

/**
 * @param {object} [options]  { xUnit, yQuantity } of the input data, so
 *   unit-aware scientific steps run the same as on screen.
 */
export function exportarCSV(columnasGlobales, xIndex, yIndices, pipeline, procesar, options = {}) {
  if (!columnasGlobales) return;
  if (yIndices.length === 0) return alert(t('alert_select_y'));

  let finalColumns = columnasGlobales;
  if (procesar) {
    finalColumns = applyPipeline(columnasGlobales, xIndex, yIndices, pipeline, options);
  }

  const xData = finalColumns[xIndex];
  const ySeries = yIndices.map((i) => finalColumns[i]);

  let csvContent = '';
  const headers = [`${t('col_prefix')}_${xIndex}`];
  yIndices.forEach((idx) => headers.push(`${t('col_prefix')}_${idx}`));
  csvContent += headers.join(',') + '\n';

  // An X of dates or times: written as they read (2026-12-17 10:15:00).
  const xText = options.dates ? (v) => (v === null || v === undefined ? '' : wallText(Number(v), options.dates.kind)) : (v) => v;
  for (let i = 0; i < xData.length; i++) {
    const row = [xText(xData[i])];
    ySeries.forEach((yData) => row.push(yData[i] !== null && yData[i] !== undefined ? yData[i] : ''));
    csvContent += row.join(',') + '\n';
  }
  descargarArchivo(csvContent, 'text/csv;charset=utf-8;', 'csv');
}
