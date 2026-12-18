// ============================================================
// CITATION — single source of truth for the UI
// ============================================================
// These values drive the badge row and the citation modal in the
// browser UI. They MUST stay in sync with:
//   - CITATION.cff  (source of truth for GitHub / Zenodo)
//   - package.json  (source of truth for npm)
//
// tests/citation.test.js enforces the sync: if any of these drift,
// `npm test` fails with a clear message telling you which field and
// which file to update.
//
// When bumping the version for a new release, update the version
// and DOI fields here AND in CITATION.cff AND in package.json (and the
// title here AND in CITATION.cff AND in .zenodo.json, if it changes).
// The test will catch whichever one you forget.
// ============================================================

export const CITATION = {
  title: "Vispectra: open, reproducible spectroscopy from the instrument's file to the published figure",
  author: 'Castillo, Edgar',
  orcid: '0009-0006-4268-3323',
  github: 'ecast-foundry/Vispectra',
  version: 'v0.4.2',
  year: 2026,
  dateReleased: '2026-12-17',
  license: 'AGPL-3.0',
  // This release's own DOI, and the concept's (always the latest version).
  // Until Zenodo archives v0.4.2, the concept DOI (it resolves to the latest).
  zenodoVersion: '10.5281/zenodo.23177821',
  zenodoConceptual: '10.5281/zenodo.23177821',
};
