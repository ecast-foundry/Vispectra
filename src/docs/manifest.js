// ============================================================
// DOCS — THE GUIDE'S PAGES: sections, files, titles (EN / ES / PT)
// ============================================================
// Each page is a Markdown file in docs/ (`file` + ".md" in English,
// ".es.md" in Spanish, ".pt.md" in Portuguese; `translated: false` when
// there is only English), or a page
// generated from the app itself (`generated`). Titles are here so the
// navigation shows before any file is read.
// ============================================================

export const DOC_SECTIONS = [
  { id: 'start', title: { en: 'Getting started', es: 'Primeros pasos', pt: 'Primeiros passos' }, pages: ['start', 'figure', 'shortcuts'] },
  { id: 'analysis', title: { en: 'Analysis', es: 'Análisis', pt: 'Análise' }, pages: ['operations', 'single-spectrum', 'techniques', 'preprocessing', 'series-and-kinetics', 'calibration', 'doe'] },
  { id: 'figures', title: { en: 'Figures and posters', es: 'Figuras y pósteres', pt: 'Figuras e pôsteres' }, pages: ['annotations', 'samples', 'infographic', 'mosaic'] },
  { id: 'automate', title: { en: 'Automate', es: 'Automatizar', pt: 'Automatizar' }, pages: ['recipes', 'batch-and-automation', 'examples'] },
];

export const DOC_PAGES = {
  start: { file: 'docs/guide/start', title: { en: 'Getting started', es: 'Primeros pasos', pt: 'Primeiros passos' }, icon: 'play' },
  figure: { file: 'docs/guide/figure', title: { en: 'Making the figure', es: 'Hacer la figura', pt: 'Fazer a figura' }, icon: 'figure' },
  shortcuts: { file: 'docs/guide/shortcuts', title: { en: 'Shortcuts and help', es: 'Atajos y ayuda', pt: 'Atalhos e ajuda' }, icon: 'keyboard' },
  operations: { generated: 'operations', title: { en: 'Operations reference', es: 'Referencia de operaciones', pt: 'Referência de operações' }, icon: 'analysis' },
  'single-spectrum': { file: 'docs/science/single-spectrum', title: { en: 'Analysing one spectrum', es: 'Análisis de un espectro', pt: 'Análise de um espectro' }, icon: 'series' },
  techniques: { file: 'docs/science/techniques', title: { en: 'By technique', es: 'Por técnica', pt: 'Por técnica' }, icon: 'data' },
  preprocessing: { file: 'docs/science/preprocessing', title: { en: 'Preprocessing', es: 'Preprocesamiento', pt: 'Pré-processamento' }, icon: 'axes' },
  'series-and-kinetics': { file: 'docs/science/series-and-kinetics', title: { en: 'Series and kinetics', es: 'Series y cinética', pt: 'Séries e cinética' }, icon: 'clock' },
  calibration: { file: 'docs/science/calibration', title: { en: 'Calibration', es: 'Calibración', pt: 'Calibração' }, icon: 'size' },
  doe: { file: 'docs/doe', title: { en: 'Designed experiments', es: 'Diseño de experimentos', pt: 'Planejamento de experimentos' }, icon: 'samples' },
  annotations: { file: 'docs/annotations', title: { en: 'Annotations', es: 'Anotaciones', pt: 'Anotações' }, icon: 'annotate' },
  samples: { file: 'docs/samples', title: { en: 'Samples and projects', es: 'Muestras y proyectos', pt: 'Amostras e projetos' }, icon: 'samples' },
  infographic: { file: 'docs/infographic', title: { en: 'Infographic', es: 'Infografía', pt: 'Infográfico' }, icon: 'infographic' },
  mosaic: { file: 'docs/mosaic', title: { en: 'Mosaic', es: 'Mosaico', pt: 'Mosaico' }, icon: 'frame' },
  recipes: { file: 'docs/recipes', title: { en: 'Recipes', es: 'Recetas', pt: 'Receitas' }, icon: 'recipe' },
  'batch-and-automation': { file: 'docs/science/batch-and-automation', title: { en: 'Batches and automation', es: 'Lotes y automatización', pt: 'Lotes e automação' }, icon: 'batch' },
  examples: { file: 'docs/examples', translated: false, title: { en: 'Example files', es: 'Archivos de ejemplo', pt: 'Arquivos de exemplo' }, icon: 'data' },
};

export const PAGE_IDS = DOC_SECTIONS.flatMap((s) => s.pages);

/** Path of a page's Markdown in `lang` (English when there is no translation). */
export function pageFile(id, lang) {
  const p = DOC_PAGES[id];
  if (!p?.file) return null;
  return TRANSLATED.includes(lang) && p.translated !== false ? `${p.file}.${lang}.md` : `${p.file}.md`;
}

/** The languages the pages are written in besides English. */
export const TRANSLATED = ['es', 'pt'];

/** The page a Markdown link points to ("../recipes.es.md", "operations"), or null. */
export function pageOfHref(href) {
  const base = String(href).split('#')[0].split('/').pop().replace(/\.(es|pt)\.md$|\.md$/, '');
  if (DOC_PAGES[base]) return base;
  for (const [id, p] of Object.entries(DOC_PAGES)) if (p.file && p.file.split('/').pop() === base) return id;
  return null;
}
