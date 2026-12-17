// ============================================================
// SERVICE WORKER — Vispectra installed as an app, and offline
// ============================================================
// Network first: online, every file comes fresh from the server (a new
// version is never mixed with an old one); the copy kept here is used
// only when there is no connection.
//   - On install, the app itself is kept: the pages, their modules, the
//     styles, the interface fonts and libraries (list below, written by
//     node tools/preload.mjs; tests/tools/preload.test.js checks it).
//   - Everything else of this site (the guide's pages, the PDF fonts, the
//     structure libraries…) is kept the first time it is used.
// Nothing is sent anywhere: other sites are not touched.
// ============================================================
// precache:start
const VERSION = 'ab0241620cd6';
const SHELL = [
  './',
  'index.html',
  'docs.html',
  'manifest.webmanifest',
  'css/styles.css',
  'favicon.svg',
  'favicon.png',
  'assets/brand/vispectra-mark-180.png',
  'llms.txt',
  'assets/vendor/jspdf.umd.min.js',
  'assets/vendor/svg2pdf.umd.min.js',
  'src/main.js',
  'src/compiler/00_reading.js',
  'src/compiler/dates.js',
  'src/compiler/01_sampling.js',
  'src/compiler/01b_trailing_comma.js',
  'src/compiler/02_lexer.js',
  'src/compiler/03_ir.js',
  'src/compiler/04_canon.js',
  'src/compiler/04b_disambiguation.js',
  'src/compiler/04c_block_canon.js',
  'src/compiler/05_fixation.js',
  'src/compiler/06_parser.js',
  'src/compiler/07_semantics.js',
  'src/compiler/08_codegen.js',
  'src/compiler/09_diagnostics.js',
  'src/compiler/tokenizer.js',
  'src/formats/jcamp.js',
  'src/formats/vamas.js',
  'src/formats/xlsx.js',
  'src/desktop.js',
  'src/ui.js',
  'src/plot/index.js',
  'src/i18n.js',
  'src/formats/spc.js',
  'src/formats/spa.js',
  'src/formats/opus.js',
  'src/formats/cfb.js',
  'src/formats/shimadzu.js',
  'src/services/readDiag.js',
  'src/ui/icons.js',
  'src/services/columns.js',
  'src/services/pipeline.js',
  'src/services/export.js',
  'src/services/raster.js',
  'src/ui/disambiguationModal.js',
  'src/ui/columnsModal.js',
  'src/ui/rolePanel.js',
  'src/science/index.js',
  'src/ui/sciencePanel.js',
  'src/ui/elements.js',
  'src/ui/commandPalette.js',
  'src/ui/resultsPanel.js',
  'src/ui/seriesTimesPanel.js',
  'src/ui/batchPanel.js',
  'src/services/batch.js',
  'src/services/seriesTimes.js',
  'src/services/layout.js',
  'src/ui/axesPanel.js',
  'src/ui/stackPanel.js',
  'src/ui/waitPanel.js',
  'src/ui/routePanel.js',
  'src/services/route.js',
  'src/services/project.js',
  'src/services/compact.js',
  'src/services/bundle.js',
  'src/services/link.js',
  'src/services/pack.js',
  'src/services/expected.js',
  'src/services/qr.js',
  'src/ui/linkPanel.js',
  'src/services/zip.js',
  'src/services/archive.js',
  'src/services/remote.js',
  'src/services/recipe.js',
  'src/ui/framePanel.js',
  'src/ui/figureChecks.js',
  'src/ui/configPanel.js',
  'src/ui/rangePanel.js',
  'src/ui/appearancePanel.js',
  'src/ui/samplesPanel.js',
  'src/ui/doePanel.js',
  'src/ui/infographicPanel.js',
  'src/services/infographicTemplates.js',
  'src/ui/tryCasesPanel.js',
  'src/ui/annotationsPanel.js',
  'src/util/dom.js',
  'src/ui/summary.js',
  'src/ui/reportHtml.js',
  'src/services/audit.js',
  'src/services/samples.js',
  'src/services/infographic.js',
  'src/services/mosaic.js',
  'src/plot/state.js',
  'src/ui/aboutPanel.js',
  'src/ui/theme.js',
  'src/ui/modes.js',
  'src/ui/topbarFit.js',
  'src/ui/figureTabs.js',
  'src/plot/directEdit.js',
  'src/ui/phonePanel.js',
  'src/ui/helpCard.js',
  'src/ui/auditPanel.js',
  'src/services/page.js',
  'src/ui/texToolbar.js',
  'src/chem/structures.js',
  'src/ui/history.js',
  'src/plot/plotTable.js',
  'src/services/config.js',
  'src/services/yaml.js',
  'src/services/recipeSchema.js',
  'src/ui/askModal.js',
  'src/plot/renderer.js',
  'src/plot/doe.js',
  'src/plot/richText.js',
  'src/plot/sizes.js',
  'src/plot/stack.js',
  'src/plot/interaction.js',
  'src/plot/annotationEditor.js',
  'locales/en.js',
  'locales/es.js',
  'locales/science.en.js',
  'locales/science.es.js',
  'locales/pt.js',
  'locales/science.pt.js',
  'src/processor.js',
  'src/util/text.js',
  'src/services/svgInline.js',
  'src/plot/timeTicks.js',
  'src/services/pdfFonts.js',
  'src/services/tiff.js',
  'src/plot/checks.js',
  'src/plot/markers.js',
  'src/plot/colormap.js',
  'src/science/pipeline/builtins.js',
  'src/science/pipeline/builtins_s2.js',
  'src/science/pipeline/builtins_s3.js',
  'src/science/pipeline/builtins_tech.js',
  'src/science/model/spectrum.js',
  'src/science/pipeline/runner.js',
  'src/science/model/series.js',
  'src/science/pipeline/registry.js',
  'src/science/core/errors.js',
  'src/science/model/units.js',
  'src/science/model/technique.js',
  'src/science/pipeline/suggest.js',
  'src/science/optical/axes.js',
  'src/ui/stageOrder.js',
  'src/services/numberFormat.js',
  'src/services/filenameMeta.js',
  'src/ui/controls.js',
  'src/plot/topAxis.js',
  'src/plot/breaks.js',
  'src/plot/ticks.js',
  'src/citation.js',
  'src/services/safeRegex.js',
  'src/util/vision.js',
  'src/plot/legendLayout.js',
  'src/science/doe/index.js',
  'src/science/doe/taguchi.js',
  'src/science/doe/models.js',
  'src/science/doe/table.js',
  'src/science/doe/designs.js',
  'src/services/sheets.js',
  'src/ui/pageFonts.js',
  'src/ui/pageEditor.js',
  'src/services/tryCases.js',
  'src/plot/annotations.js',
  'src/chem/catalog.js',
  'src/science/references.js',
  'src/services/bugReport.js',
  'src/docs/manifest.js',
  'src/util/color.js',
  'src/services/bibtex.js',
  'src/chem/inchi.js',
  'src/services/configSpec.js',
  'src/plot/axes.js',
  'src/plot/layout.js',
  'src/plot/downsampler.js',
  'src/plot/colorBar.js',
  'src/science/doe/desirability.js',
  'src/science/core/distributions.js',
  'src/plot/touchGestures.js',
  'src/plot/vdom.js',
  'src/science/signal/smooth/savgol.js',
  'src/science/signal/smooth/whittaker.js',
  'src/science/signal/smooth/median.js',
  'src/science/signal/smooth/gaussian.js',
  'src/science/signal/noise.js',
  'src/science/signal/baseline/penalized.js',
  'src/science/signal/baseline/polynomial.js',
  'src/science/signal/baseline/geometric.js',
  'src/science/signal/baseline/scatter.js',
  'src/science/signal/step.js',
  'src/science/signal/resample.js',
  'src/science/signal/normalize.js',
  'src/science/optical/quantities.js',
  'src/science/features/peaks.js',
  'src/science/features/integrate.js',
  'src/science/features/edge.js',
  'src/science/optical/kubelka-munk.js',
  'src/science/optical/tauc.js',
  'src/science/optical/urbach.js',
  'src/science/fit/deconvolve.js',
  'src/science/fit/trend.js',
  'src/science/fit/convolve.js',
  'src/science/fit/profiles.js',
  'src/science/series/track.js',
  'src/science/series/isosbestic.js',
  'src/science/series/svd.js',
  'src/science/series/arithmetic.js',
  'src/science/series/align.js',
  'src/science/series/multivariate.js',
  'src/science/series/kinetics.js',
  'src/science/series/photocatalysis.js',
  'src/science/series/calibration.js',
  'src/science/xrd/xrd.js',
  'src/science/features/ratio.js',
  'src/science/series/photophysics.js',
  'src/science/xps/xps.js',
  'src/science/electrochem/hydro.js',
  'src/science/electrochem/eis.js',
  'src/science/electrochem/cv.js',
  'src/science/series/titration.js',
  'src/science/core/stats.js',
  'src/science/core/constants.js',
  'src/science/core/linalg/qr.js',
  'src/services/pageTemplates.js',
  'src/plot/fontMetrics.js',
  'src/science/core/grid.js',
  'src/science/core/interp.js',
  'src/science/core/linalg/banded.js',
  'src/science/model/result.js',
  'src/science/core/poly.js',
  'src/science/core/vertex.js',
  'src/science/core/linfit.js',
  'src/science/core/lm.js',
  'src/science/fit/metrics.js',
  'src/science/core/special.js',
  'src/science/core/linalg/eig.js',
  'src/science/series/signal.js',
  'assets/brand/vispectra-mark-dark.svg',
  'css/docs.css',
  'src/docs/app.js',
  'src/docs/markdown.js',
  'src/docs/search.js',
  'src/docs/operations.js',
  'assets/fonts/archivo-latin-ext.woff2',
  'assets/fonts/archivo-latin.woff2',
  'assets/brand/vispectra-mark-192.png',
  'assets/brand/vispectra-mark-512.png',
  'assets/brand/vispectra-maskable-192.png',
  'assets/brand/vispectra-maskable-512.png',
  'assets/vendor/qrcode.js',
  'examples/reflectance/public/drs_TiO2_300C_no_header_eu.csv',
  'examples/recipes/drs_band_gap_tauc.yaml',
  'examples/raman/public/NiOH2_raw_with_rayleigh.txt',
  'examples/recipes/raman_area_banda.yaml',
  'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv',
  'examples/recipes/uvvis_cinetica_fotodegradacion.yaml',
];
// precache:end
const CACHE = `vispectra-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('vispectra-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Shared to Vispectra (the installed app's share target, manifest
// share_target): the files are kept here, in this device's cache, and the
// app opens them (src/ui.js, ?shared). Nothing leaves the device. A link
// shared alone opens as a link would (#url=…, asked first).
const SHARED = 'vispectra-shared';
async function takeShared(request) {
  const scope = self.registration.scope;
  try {
    const form = await request.formData();
    const files = form.getAll('files').filter((f) => f && typeof f === 'object' && 'name' in f);
    if (files.length) {
      const cache = await caches.open(SHARED);
      for (const key of await cache.keys()) await cache.delete(key);
      const list = [];
      for (const [k, f] of files.entries()) {
        const at = new URL(`__shared/${k}`, scope).href;
        await cache.put(at, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream' } }));
        list.push({ at, name: f.name, type: f.type || '' });
      }
      await cache.put(new URL('__shared/list.json', scope).href, new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } }));
      return Response.redirect(new URL('./?shared', scope).href, 303);
    }
    const link = [form.get('url'), form.get('text')].map((v) => String(v || '').match(/https:\/\/\S+/)?.[0]).find(Boolean);
    if (link) {
      // A Vispectra link (#doi=, #zenodo=, #url=, #r=) as it is; a Zenodo
      // record or its DOI as #zenodo=N; any other https link as #url=.
      const own = link.match(/#((?:doi|zenodo|url|r)=.*)$/);
      const zen = link.match(/zenodo\.(\d+)(?:\D|$)|zenodo\.org\/(?:records?|deposit)\/(\d+)/);
      const hash = own ? own[1] : zen ? `zenodo=${zen[1] || zen[2]}` : `url=${encodeURIComponent(link)}`;
      return Response.redirect(new URL(`./#${hash}`, scope).href, 303);
    }
  } catch { /* nothing usable: the app opens as it is */ }
  return Response.redirect(scope, 303);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === 'POST' && url.origin === self.location.origin && url.searchParams.has('share-target')) {
    event.respondWith(takeShared(request));
    return;
  }
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
      }
      return response;
    } catch (error) {
      const cache = await caches.open(CACHE);
      const kept = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
      if (kept) return kept;
      if (request.mode === 'navigate') {
        const page = await cache.match(new URL('index.html', self.registration.scope).href);
        if (page) return page;
      }
      throw error;
    }
  })());
});
