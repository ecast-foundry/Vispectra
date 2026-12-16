// ============================================================
// SERVICES — TRY CASES: a real case opened from the empty screen
// ============================================================
// Someone who opens Vispectra without a file at hand sees what it does
// with one click: a data file of the repository opened with its recipe,
// exactly as if both had been dropped together. The files ship with the
// app (sw.js keeps them for offline use, tools/preload.mjs; the desktop
// app carries them, tools/stage-desktop.mjs). Texts: try_<id>_* in
// locales/*.js.
// ============================================================

/** id, the data file and the recipe (paths from the app's root); real: measured, not simulated. */
export const TRY_CASES = [
  {
    id: 'bandgap',
    file: 'examples/reflectance/public/drs_TiO2_300C_no_header_eu.csv',
    recipe: 'examples/recipes/drs_band_gap_tauc.yaml',
    real: true,
  },
  {
    id: 'raman',
    file: 'examples/raman/public/NiOH2_raw_with_rayleigh.txt',
    recipe: 'examples/recipes/raman_area_banda.yaml',
    real: true,
  },
  {
    id: 'kinetics',
    file: 'examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv',
    recipe: 'examples/recipes/uvvis_cinetica_fotodegradacion.yaml',
    real: false,
  },
];

/** Every file the cases need, for the offline cache and the desktop app. */
export function tryCaseFiles() {
  return TRY_CASES.flatMap((c) => [c.file, c.recipe]);
}
