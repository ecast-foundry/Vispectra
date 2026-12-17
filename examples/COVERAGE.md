# What the examples cover

This map shows which example exercises each part of Vispectra, what is
still missing, and what to look for to fill the gaps. Paths are relative
to `examples/`, which has one folder per technique. Each tool lists one
real file where there is one (`instrument/` or `public/`), else a
synthetic one (`synthetic/`).

Where a result is quoted, it was obtained with that file and that
operation. `tests/examples/` runs most of them.

## Reading files (compiler)

| Case | Example | Status |
|---|---|---|
| `;` with decimal comma, no header | `reflectance/public/drs_TiO2_300C_no_header_eu.csv` | reads |
| `, ` (comma and blank) between columns | `electrochemistry/public/chi660e_eis_NiOH2.txt` | reads (R111, new) |
| Header with digits inside names (`Diesel_DE80_1`) | `uv-vis/public/diesel_DE80_digits_in_header.csv` | reads (R112, new) |
| Text columns in the data (`peanut shells;300;…;D;…`) | `edge-cases/public/biochar_raman_band_fits_text_columns.csv` | reads; names now land on the right column |
| Rows that start with a label (`p0A1,4.0,…`) | `uv-vis/public/_large/cspbbr3/` | reads (R13, fixed) |
| Old Mac line endings (CR only), single-quoted names | `uv-vis/public/aunp_lipids_old_mac_line_endings.txt` | reads |
| BOM, many series in triplicate | `ftir/public/plasticulture_film_aging_triplicates.csv` | reads |
| `[Section]` files (INI-like), table at the end | `uv-vis/public/mb_kinetics_one_file_per_time/` | reads |
| Measurement conditions, then `[Scan points]` | `xrd/public/panalytical_PtPd_scan_points.csv` | reads |
| Three header rows and a 500-line method footer (Cary Eclipse) | `fluorescence/public/cary_eclipse_stern_volmer_quench.csv` | reads; the footer is skipped, also when it is longer than the data (`cary_eclipse_stern_volmer_series.csv`) |
| `e+002` notation, first point at 0, %T above 100 | `ftir/public/diesel_additive_transmittance_pct.csv` | reads |
| Header typo (`Wavelengh`), trailing commas | `reflectance/public/soils_vswir_350-2500nm.csv` | reads |
| Empty last row of commas | `raman/public/minerals_grain_size_60_spectra.csv` | reads |
| Cary 60: pairs of x/y, duplicated x | `uv-vis/instrument/cary60_pvdf_hfp_40pctgo_2025-05-13.csv` | reads |
| 50 000 rows, the step changes eightfold along the file | `reflectance/public/_large/oldhamite_enstatite_mixtures/` | reads |
| Ambiguous commas (`181,9123`) | `edge-cases/synthetic/abstract_ambiguous_commas.csv` (a header names two columns), `edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv` (no header: nothing tells) | asks (R110 proposes when there is a header) |
| Spectra in rows instead of columns | `raman/public/plants_spectra_in_rows.csv`, `uv-vis/public/_large/cspbbr3/` | asks to transpose (new): 59 spectra named by their row labels; CsPbBr₃ offers its two header axes (`250…700`, `e400…e550`) |
| X written in the header (`*START`, `*STEP`, `*COUNT`), counts four per row | `xrd/public/rigaku_miniflex_CdO_In2O3.asc` | asks to rebuild X (new): 4001 counts, 10–90°, the last row holding one count |
| One X per series, on different grids | `reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt` | asks to put them on one X (new): the last two pairs sit one row off the first six and are interpolated linearly, never extrapolated |
| Same, but grids that coincide row by row | `uv-vis/public/quenchers_uv_xy_pairs.csv` | asks the same; the values are copied, nothing is interpolated |
| JCAMP-DX, compressed Y (SQZ, DIF, DUP), NTUPLES, compound files, peak tables | `ftir/synthetic/ftir_PE_aged_difdup.jdx`, `uv-vis/synthetic/uvvis_MB_three_times_link.jdx`, `nmr/public/bruker_1h_pig_blood_ntuples_dif.dx`, `mass-spec/public/ei_hrms_library_356_peak_tables.jdx` | decoded by the standard (new, ADR-0113); the declared units are offered. 2D NTUPLES are refused |
| Missing values written as numbers (`-9999`, `-1.23e34`) | — | **gap** (R85, out of scope); no example yet |
| `1, ,2` (blank between commas) | tests only | gives two empty columns where there is one; harmless, not fixed |

## Analysis tools

"Real" means a file from an instrument. "Synthetic" means a file from
`tools/generate_gallery.js`, with a known answer.

### Prepare

| Tool | Real example | Synthetic | Notes |
|---|---|---|---|
| `convert.transmittance_to_absorbance` | `ftir/public/plasticulture_film_aging_triplicates.csv` (fraction), `ftir/public/diesel_additive_transmittance_pct.csv` (%) | `ftir_polymer_films_eu.csv` | |
| `convert.absorbance_to_transmittance` | any UV-Vis | | |
| `convert.reflectance_pct_to_fraction` | `reflectance/public/drs_*_eu.csv` | | |
| `convert.absorbance_to_alpha` | `uv-vis/public/dye_PCD1_on_TiO2.txt` | | film thickness is not in the file: the user gives it |
| `convert.absorbance_to_epsilon` | `uv-vis/public/dye_PCD1_in_THF.txt` | | concentration is not in the file |
| `convert.axis` | `reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt` (cm⁻¹ → nm), DRS (nm → eV) | | |
| `interpolate.uniform` | `uv-vis/instrument/cary60_…csv` (±3 % step), `reflectance/public/_large/oldhamite_enstatite_mixtures/` | `pl_temperature_ccd.txt` | |
| `correct.step` | — | `uvvis_kinetics_MB_photobleaching.csv` (350 nm) | **seek**: a raw UV-Vis-NIR scan with the detector change at 800–860 nm. The soil file has no visible step |

### Clean

| Tool | Real example | Synthetic | Notes |
|---|---|---|---|
| `smooth.savgol`, `smooth.whittaker`, `smooth.gaussian` | `fluorescence/public/cary_eclipse_stern_volmer_quench.csv` (weak, noisy) | all | |
| `smooth.median` (despike) | — | `raman_minerals_fluorescence.csv` | **seek**: a raw Raman CCD file with cosmic rays. None of the real Raman files here has one |
| `baseline.*` (AsLS, airPLS, arPLS, polynomial, rubber band, spline) | `raman/public/NiOH2_raw_with_rayleigh.txt` (weak bands on a high background), `raman/public/plants_spectra_in_rows.csv` (after the transpose) | `raman_minerals_fluorescence.csv` | |
| `baseline.offset` | any | | |
| `baseline.scatter` (λ⁻ⁿ) | — | `uvvis_kinetics_MB_photobleaching.csv` | **seek**: a turbid suspension measured in transmission |

### Scale

| Tool | Real example | Synthetic | Notes |
|---|---|---|---|
| `normalize.max`, `minmax`, `area`, `vector`, `at` | any | any | |
| `normalize.snv` | `reflectance/public/soils_vswir_350-2500nm.csv` (26 soils), `raman/public/minerals_grain_size_60_spectra.csv` (the same minerals at several grain sizes) | | |
| `derivative.savgol` | `reflectance/public/soils_vswir_350-2500nm.csv` | | |

### Measure

| Tool | Real example | Synthetic | Notes |
|---|---|---|---|
| `optical.kubelka_munk`, `optical.tauc` | `reflectance/public/drs_TiO2_300C_no_header_eu.csv` | | direct transition: 3.24 eV; C₃N₄: 3.02 eV |
| `optical.urbach`, `optical.absorption_onset`, `optical.tauc_baseline_corrected` | the three `drs_*_eu.csv` | | |
| `peaks.find`, `peaks.shoulders` | `xrd/public/CdO.xy`, `xrd/public/panalytical_PtPd_scan_points.csv`, `raman/public/minerals_grain_size_60_spectra.csv` | `xrd_nacl_kcl_cuka.xy` | |
| `integrate.area` | `ftir/public/plasticulture_film_aging_triplicates.csv` | `ftir_polymer_films_eu.csv` | C=O band (1680–1780 cm⁻¹) after rubber band: 0.27 on day 0, 0.78–0.87 on days 52–80 |
| `fit.deconvolve`, `fit.convolve` | `raman/public/minerals_grain_size_60_spectra.csv` | `xrd_nacl_kcl_cuka.xy` (Kα doublet) | `edge-cases/public/biochar_raman_band_fits_text_columns.csv` holds published D/G fits, but the dataset has no spectra |
| `fit.sticks` | — | — | **seek**: a reference pattern (XRD card lines or a Raman reference) to lay over `xrd/public/CdO.xy` |
| `noise.estimate` | any | any | |

### Series

| Tool | Real example | Synthetic | Notes |
|---|---|---|---|
| `series.mean` | `ftir/public/plasticulture_film_aging_triplicates.csv` (two films × 10 days × 3 replicates) | | |
| `series.subtract` | same file (day N − day 0) | | |
| `series.svd` | same file; `uv-vis/public/mb_kinetics_one_file_per_time/` via **Batch…** | `uvvis_kinetics_MB_photobleaching.csv` | |
| `series.track_maximum` | `fluorescence/public/pl_vs_temperature_Cs2NaCrF6/` via **Batch…** | `pl_temperature_ccd.txt` | in 700–1000 nm: 790 nm and 10 900 counts at 4 K → 807 nm and 300 counts at 300 K; at 275 K the maximum jumps to 981 nm (another band wins) |
| `series.isosbestic` | — | `uvvis_kinetics_MB_photobleaching.csv` | **seek**: an in situ UV-Vis series A → B in one file |
| `kinetics.conversion` | `uv-vis/public/mb_kinetics_one_file_per_time/` via **Batch…**, pattern `*_{time:min}min.txt` | `uvvis_kinetics_MB_photobleaching.csv` | 20 % degraded at 30 min |
| `kinetics.langmuir_hinshelwood` | — | — | **seek**: initial rates at several starting concentrations |
| `calibration.linear`, `quadratic`, `weighted`, `inverse`, `figures_of_merit` | — | `uvvis_calibration_MB_standards.csv` (7 standards, 0.25–5 mg/L, concentrations typed in «Data of each spectrum»; two samples) | slope 0.245 L/mg, samples 1.504 and 3.603 mg/L (true 1.5 and 3.6). **seek**: measured standards with the concentration in the file or in the names. `edge-cases/public/nanoruler_calibration_points.txt` is a published curve (points with errors), not spectra |
| `calibration.cls` | `reflectance/public/_large/oldhamite_enstatite_mixtures/` (13 mixtures with known fractions) | — | |

## App features

| Feature | Example |
|---|---|
| Recipes, export, batch export | `recipes/` on the `synthetic/` files (see `docs/recipes.md`) |
| A recipe that answers the shape question (`layout: apply`) | any of the five files above |
| **Batch…**, files as one series, time from the name | `uv-vis/public/mb_kinetics_one_file_per_time/` |
| **Batch…**, temperature from the name | `fluorescence/public/pl_vs_temperature_Cs2NaCrF6/`, pattern `Cs2NaCrF6_VTPL_{temp}K.csv`: the series follows the temperature, 4 → 300 K (new; it used to follow the file names, 10, 125 … 4, 50, 75 K). Without time, temperature or concentration, the names go in natural order (`s2` before `s10`) |
| Non-monotonic X | `electrochemistry/public/cv_PCD2_THF.txt` (cyclic voltammetry), `electrochemistry/synthetic/abstract_impedance_randles.csv` (Nyquist) |
| Log axes | `electrochemistry/public/chi660e_eis_NiOH2.txt` (Bode) |
| Canvas drawing (> 2000 points) | `xrd/public/panalytical_PtPd_scan_points.csv` (6716), `reflectance/public/_large/oldhamite_enstatite_mixtures/` (50 000) |
| Many series | `uv-vis/instrument/curvedata_opticaldensity.csv` (517), `raman/public/minerals_grain_size_60_spectra.csv` (60) |

## What to look for next

In order of what it would unlock:

1. **UV-Vis standards for a calibration** (five or more concentrations, the
   concentration in the names or in the header). Unlocks the whole
   calibration family on real data.
2. **An in situ series with isosbestic points**, one file, time in the
   header. Unlocks `series.isosbestic` and `series.svd` on real data.
3. **A raw Raman CCD file with cosmic rays.** Unlocks `smooth.median` on
   real data.
4. **A raw UV-Vis-NIR scan with the detector step** (Cary 5000, Lambda 950).
   Unlocks `correct.step`.
5. **A file with numeric sentinels** (USGS spectral library, `-1.23e34`).
   The USGS site refused automated downloads from here.
6. **Formats outside text:** SPC, `.xlsx`. JCAMP-DX is read now, but the
   only open-licence JCAMP files found are NMR and mass spectra: a real
   IR or UV-Vis JCAMP-DX under CC BY or CC0 is still to find (the NIST
   collections are not openly licensed).

Not possible from here: the Raman Open Database (CC0) did not answer, and
the USGS library sits behind a browser check.
