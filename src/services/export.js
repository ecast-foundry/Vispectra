import { state } from '../plot/state.js';
import { t } from '../i18n.js';
import { applyPipeline } from './pipeline.js';
import { embedPdfFonts, flattenBaselineShift } from './pdfFonts.js';

// ============================================================
// PLOT EXPORT (SVG / PNG / JPEG / PDF)
// ============================================================

export function exportarPlot(svg, format, options = {}) {
  if (!svg || !svg.innerHTML) return;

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
    descargarArchivo(svgString, 'image/svg+xml;charset=utf-8', 'svg', name);
  } else if (format === 'png' || format === 'jpeg') {
    exportarRaster(svgString, format, width, height, transparent, name);
  } else if (format === 'pdf') {
    // A copy: the page may redraw the plot while the PDF is being built.
    return exportarPDF(svg.cloneNode(true), width, height, name);
  }
  return Promise.resolve();
}

// ------------------------------------------------------------
// PNG / JPEG — Renderiza a canvas a 3x para alta resolución
// ------------------------------------------------------------
function exportarRaster(svgString, format, width, height, transparent, name) {
  // 300 dpi at the figure's size (1 px = 1/96 in).
  const SCALE = 300 / 96;
  const img = new Image();
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * SCALE);
    canvas.height = Math.round(height * SCALE);
    const ctx = canvas.getContext('2d');

    // JPEG no soporta transparencia → siempre blanco.
    // PNG respeta el flag `transparent`.
    if (format === 'jpeg' || !transparent) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(mime, 0.95);
    link.download = `${name}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  img.onerror = (err) => {
    console.error('SVG → Canvas failed:', err);
    URL.revokeObjectURL(url);
  };

  img.src = url;
}

// ------------------------------------------------------------
// PDF — Usa svg2pdf con dimensiones exactas del frame
// ------------------------------------------------------------
async function exportarPDF(svg, width, height, name) {
  if (!window.jspdf || !window.svg2pdf) return alert('PDF libs loading...');
  const { jsPDF } = window.jspdf;

  const orientation = width >= height ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling']
  });

  // Unicode fonts (services/pdfFonts.js); without them, the standard ones.
  const fonts = await embedPdfFonts(doc, svg);
  flattenBaselineShift(svg);
  await doc.svg(svg, { x: 0, y: 0, width, height });
  doc.save(`${name}.pdf`);
  return { fonts };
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
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name || `vispectra_${extension === 'csv' ? 'data' : 'plot'}_${Date.now()}`}.${extension}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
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

  for (let i = 0; i < xData.length; i++) {
    const row = [xData[i]];
    ySeries.forEach((yData) => row.push(yData[i] !== null && yData[i] !== undefined ? yData[i] : ''));
    csvContent += row.join(',') + '\n';
  }
  descargarArchivo(csvContent, 'text/csv;charset=utf-8;', 'csv');
}
