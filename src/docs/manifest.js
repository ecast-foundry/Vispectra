// ============================================================
// DOCS — THE GUIDE'S PAGES: sections, files, titles (EN / ES)
// ============================================================
// Each page is a Markdown file in docs/ (`file` + ".md" in English,
// ".es.md" in Spanish; `es: false` when there is only English), or a page
// generated from the app itself (`generated`). Titles are here so the
// navigation shows before any file is read.
// ============================================================

export const DOC_SECTIONS = [
  { id: 'start', title: { en: 'Getting started', es: 'Primeros pasos' }, pages: ['start', 'figure', 'shortcuts'] },
  { id: 'analysis', title: { en: 'Analysis', es: 'Análisis' }, pages: ['operations', 'single-spectrum', 'preprocessing', 'series-and-kinetics', 'calibration'] },
  { id: 'figures', title: { en: 'Figures and posters', es: 'Figuras y pósteres' }, pages: ['annotations', 'samples', 'infographic', 'mosaic'] },
  { id: 'automate', title: { en: 'Automate', es: 'Automatizar' }, pages: ['recipes', 'batch-and-automation', 'examples'] },
];

export const DOC_PAGES = {
  start: { file: 'docs/guide/start', title: { en: 'Getting started', es: 'Primeros pasos' }, icon: 'play' },
  figure: { file: 'docs/guide/figure', title: { en: 'Making the figure', es: 'Hacer la figura' }, icon: 'figure' },
  shortcuts: { file: 'docs/guide/shortcuts', title: { en: 'Shortcuts and help', es: 'Atajos y ayuda' }, icon: 'keyboard' },
  operations: { generated: 'operations', title: { en: 'Operations reference', es: 'Referencia de operaciones' }, icon: 'analysis' },
  'single-spectrum': { file: 'docs/science/single-spectrum', title: { en: 'Analysing one spectrum', es: 'Análisis de un espectro' }, icon: 'series' },
  preprocessing: { file: 'docs/science/preprocessing', title: { en: 'Preprocessing', es: 'Preprocesamiento' }, icon: 'axes' },
  'series-and-kinetics': { file: 'docs/science/series-and-kinetics', title: { en: 'Series and kinetics', es: 'Series y cinética' }, icon: 'clock' },
  calibration: { file: 'docs/science/calibration', title: { en: 'Calibration', es: 'Calibración' }, icon: 'size' },
  annotations: { file: 'docs/annotations', title: { en: 'Annotations', es: 'Anotaciones' }, icon: 'annotate' },
  samples: { file: 'docs/samples', title: { en: 'Samples and projects', es: 'Muestras y proyectos' }, icon: 'samples' },
  infographic: { file: 'docs/infographic', title: { en: 'Infographic', es: 'Infografía' }, icon: 'infographic' },
  mosaic: { file: 'docs/mosaic', title: { en: 'Mosaic', es: 'Mosaico' }, icon: 'frame' },
  recipes: { file: 'docs/recipes', title: { en: 'Recipes', es: 'Recetas' }, icon: 'recipe' },
  'batch-and-automation': { file: 'docs/science/batch-and-automation', title: { en: 'Batches and automation', es: 'Lotes y automatización' }, icon: 'batch' },
  examples: { file: 'docs/examples', es: false, title: { en: 'Example files', es: 'Archivos de ejemplo' }, icon: 'data' },
};

export const PAGE_IDS = DOC_SECTIONS.flatMap((s) => s.pages);

/** Path of a page's Markdown in `lang` (English when there is no translation). */
export function pageFile(id, lang) {
  const p = DOC_PAGES[id];
  if (!p?.file) return null;
  return lang === 'es' && p.es !== false ? `${p.file}.es.md` : `${p.file}.md`;
}

/** The page a Markdown link points to ("../recipes.es.md", "operations"), or null. */
export function pageOfHref(href) {
  const base = String(href).split('#')[0].split('/').pop().replace(/\.es\.md$|\.md$/, '');
  if (DOC_PAGES[base]) return base;
  for (const [id, p] of Object.entries(DOC_PAGES)) if (p.file && p.file.split('/').pop() === base) return id;
  return null;
}
