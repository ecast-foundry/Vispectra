# Examples

One folder per technique, each split by where the files come from:

    examples/
    ├── uv-vis/            instrument/  public/  synthetic/
    ├── reflectance/       instrument/  public/
    ├── fluorescence/      public/      synthetic/
    ├── raman/             public/      synthetic/
    ├── ftir/              public/      synthetic/
    ├── xrd/               public/      synthetic/
    ├── electrochemistry/  public/      synthetic/
    ├── nmr/               public/                   (JCAMP-DX only)
    ├── mass-spec/         public/                   (JCAMP-DX only)
    ├── edge-cases/        public/      synthetic/   (not spectra, or built to break a reader)
    ├── recipes/           YAML files that say what to do with a file
    ├── infographic/       a folder that builds a four-panel figure and a poster
    ├── batch/             one file per sample and technique: a sheet per sample, and a comparison
    └── tools/             generators and the downloader

| Subfolder | What | In git |
|---|---|---|
| `instrument/` | Exports from real instruments, untouched | yes |
| `public/` | Real files from public datasets (Zenodo, Dryad, Mendeley Data), chosen because they are messy. Licences and citations: [`SOURCES.md`](SOURCES.md) | yes, up to ~1.2 MB each |
| `public/_large/` | Bigger public sets, fetched by `node examples/tools/fetch_large.mjs` | no |
| `synthetic/` | Dense spectra built from physical models, with known answers, and abstract files that only make sense if the compiler reads structure rather than a known format | yes (except the heavy line scan and `big_test.csv`) |

[`COVERAGE.md`](COVERAGE.md) ([español](COVERAGE.es.md)) maps every
analysis tool to the example that exercises it, lists what Vispectra
cannot read yet, and what to look for next. Recipes: see
[`docs/recipes.md`](../docs/recipes.md).

Tests:

- `tests/examples/public.test.js` reads every public file and checks a
  value that can be seen in the raw file (the first X, a column name, a
  column count).
- `tests/services/layout.test.js` checks the three files whose table needs
  one more step (spectra in rows, X in the header, x/y pairs).
- `tests/examples/recipes.test.js` runs every recipe on its synthetic
  file through the same path as the app: compile, columns by criteria,
  treatment, focus and highlight. It also checks a known number. For
  example, the first-order constant fitted on the kinetics file is
  1.59·10⁻³ s⁻¹; the file was generated with 1.6·10⁻³ s⁻¹.

## Files whose table needs one more step

The compiler reads the numbers; these files also need to be reshaped.
When one is opened, Vispectra proposes how and asks (a recipe can answer
with `layout: apply`; **Batch…** applies the proposal and says so).

| File | Shape | What Vispectra proposes |
|---|---|---|
| `raman/public/plants_spectra_in_rows.csv` | one spectrum per row, the axis in the first row (`Sample,ID,350,…`) | transpose: 59 spectra of 1651 points, named by their row labels |
| `uv-vis/public/_large/cspbbr3/` | one spectrum per row, two axes in one header (`250…700` and `e400…e550`) | transpose, with the axis to use offered as a choice |
| `xrd/public/rigaku_miniflex_CdO_In2O3.asc` | `*START`, `*STEP`, `*COUNT` in the header, counts four per row | rebuild X; 4001 counts in reading order, the last row holding one |
| `reflectance/public/drs_CuCHA_wavenumber_xy_pairs.txt` | eight x/y pairs, the last two one row off the first six | put all on the X of the longest pair, by linear interpolation |
| `uv-vis/public/quenchers_uv_xy_pairs.csv` | six x/y pairs on grids that match row by row | put all on one X; nothing is interpolated |

## JCAMP-DX

Files in JCAMP-DX (`##TITLE=` and `##JCAMP-DX=` at the start) are decoded
by the standard, not inferred (ADR-0113). The units they declare are
offered in the treatment panel with a **Use** button.

| File | What it exercises |
|---|---|
| `ftir/synthetic/ftir_PE_aged_difdup.jdx` | One spectrum, `(X++(Y..Y))` in DIFDUP with the Y check, x from 4000 down, %T. The same data as the `PE aged 500 h` column of `ftir_polymer_films_eu.csv` |
| `uv-vis/synthetic/uvvis_MB_three_times_link.jdx` | A compound file: a LINK block holding three blocks (t = 0, 600, 1800 s) on one grid → one X, three named series |
| `nmr/public/bruker_1h_pig_blood_ntuples_dif.dx` | Real ¹H NMR from Bruker TopSpin: NTUPLES with real and imaginary pages of 65 536 points, DIF compression, 2000 lines of parameters before the data. The decoded values match the `##FIRST`, `##LAST`, `##MIN` and `##MAX` the file declares |
| `mass-spec/public/ei_hrms_library_356_peak_tables.jdx` | 356 blocks of `##PEAK TABLE=(XY..XY)` in one file: the peaks of all spectra on the union of their m/z, nothing interpolated |

Not read: two-dimensional NTUPLES (2D NMR); the file is refused with a
reason.

## By technique

| Folder | Files | What makes them hard |
|---|---|---|
| `uv-vis/instrument/` | Cary 60 (x/y pairs per sample, duplicated x, `;` and decimal comma mixed with `8.9E-4`, uneven grid); CNNi (20 spectra, metadata above the header, a row-number column, a `Visible` flag); FORTH (54 metadata lines); `curvedata_opticaldensity.csv` (517 spectra) | the original five instrument files |
| `uv-vis/public/` | methylene blue kinetics, one file per time (`[Section]` format); a dye on TiO₂ whose first 9 points hold one value, and in THF; a header with digits in the names; old Mac line endings; quencher spectra as x/y pairs | the time is in the file name (use **Batch…**); `Diesel_DE80_1` used to read as a data row |
| `reflectance/instrument/` | `L1Ref.txt`: reflectance in %, quoted header | |
| `reflectance/public/` | diffuse reflectance of TiO₂, C₃N₄ and a composite (no header, `;`, decimal comma); 26 soils, 350–2500 nm; Cu-CHA in cm⁻¹ with x/y pairs on two grids | Tauc and Kubelka–Munk on real data; a header typo; pairs whose X differ |
| `fluorescence/public/` | Cary Eclipse Stern–Volmer quench (3 header rows, 500-line footer); PL of Cs₂NaCrF₆ from 4 to 300 K, one file per temperature | the footer; the temperature is in the file name |
| `raman/public/` | Ni(OH)₂ raw, from −190 cm⁻¹; 60 mineral spectra at several grain sizes, with their metadata; plant spectra **in rows** | a weak signal on a high background; a transposed file |
| `ftir/public/` | a %T spectrum with `e+002` notation, %T above 100 and a first point at 0; plastic film aging, two films × 10 days × 3 replicates, with a BOM | replicates to average, a band that grows with exposure |
| `xrd/public/` | CdO and a weak composite (`.xy`); a Rigaku `.asc` with X in the header and counts four per row; a PANalytical CSV with a `[Scan points]` section | X that must be rebuilt from `*START`/`*STEP` |
| `electrochemistry/public/` | CHI660E impedance with `, ` separators; a cyclic voltammogram of a dye; four CHI760E OER polarization curves (header on the left, the authors' processed columns on the right) | the comma-and-blank separator; X that turns back; a column repeated |
| `nmr/public/`, `mass-spec/public/` | JCAMP-DX only (see above) | compressed ordinates; hundreds of blocks in one file |
| `edge-cases/public/` | published band fits with text columns; a calibration curve with errors and CR line endings | not spectra, but the compiler must still read them |

`_large/` (after `fetch_large.mjs`): `reflectance/public/_large/` holds 13
reflectance spectra of oldhamite–enstatite mixtures with known fractions
(0.3–17 µm, ~50 000 points each); `uv-vis/public/_large/cspbbr3/` holds
1351 + 986 CsPbBr₃ nanocrystal spectra stored in rows, whose absorbance
tops out near 4.0 (the instrument limit); `electrochemistry/public/_large/tempo/`
holds 100 consecutive cyclic voltammograms of a TEMPO derivative, no header,
the programmed potential repeated in every third column (a recipe that names
its columns keeps them all).

## `synthetic/`: built from physical models

Generated by `node examples/tools/generate_gallery.js`, each into the
`synthetic/` folder of its technique. The output is the same on every run
(seeded). The band positions are real; the samples are synthetic.

| File | Size | Model and what it exercises | Recipe |
|---|---|---|---|
| `raman/synthetic/raman_minerals_fluorescence.csv` | 6201 × 5 | Calcite, anatase, quartz, forsterite, gypsum (Lorentzian bands), fluorescence background, shot noise, cosmic-ray spikes. **Drawn on canvas** (> 2000 points) | `raman_minerales.yaml` |
| `ftir/synthetic/ftir_polymer_films_eu.csv` | 7467 × 3 | PE, PET and aged PE in %T, x from 4000 down to 400 cm⁻¹, **European format** (`;`, decimal comma), JCAMP-like preamble, CO₂ doublet, water-vapor lines | `ftir_carbonilo_envejecimiento.yaml` |
| `uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv` | 1201 × 61 | Methylene blue bleaching: first-order decay, a product band that grows (isosbestic points), λ⁻⁴ scattering, a lamp-switch step at 350 nm. Headers `t_0s … t_1800s` | `uvvis_cinetica_fotodegradacion.yaml` |
| `uv-vis/synthetic/uvvis_calibration_MB_standards.csv` | 401 × 9 | Methylene blue standards 0.25–5 mg/L (Beer–Lambert, 0.232 A per mg/L at 664 nm, a small blank) and two samples, `sample_A` (1.5) and `sample_B` (3.6). The concentrations are typed in «Data of each spectrum» | — |
| `fluorescence/synthetic/pl_temperature_ccd.txt` | 1340 × 41 | Photoluminescence from 10 to 410 K: Varshni red shift, phonon broadening, thermal quenching, a defect band, a **hot pixel**. CCD with quadratic dispersion, so the nm grid is **uneven**. Tab separated | `pl_temperatura.yaml` |
| `xrd/synthetic/xrd_nacl_kcl_cuka.xy` | 8501 × 1 | NaCl with a KCl impurity, Cu Kα₁/Kα₂ doublet, Caglioti widths, amorphous hump. **No header**: X is found by its shape | `xrd_patron.yaml` |
| `electrochemistry/synthetic/abstract_impedance_randles.csv` | 401 × 4 | Not a spectrum: impedance of a Randles circuit (CPE + Warburg), log-spaced frequencies in `1.000000E-02` notation. Bode on log axes, or Nyquist with a **non-monotonic X** | `impedancia_bode.yaml`, `impedancia_nyquist.yaml` |
| `electrochemistry/synthetic/cv_velocidades_reversible.csv` | 1201 × 6 | Cyclic voltammograms of a reversible couple at 20–500 mV/s on one E grid (`generate_cv.mjs`): exact semi-integral of a Nernstian wave, D = 1.0×10⁻⁵ cm²/s, a 3 mm disc, 1 mM, double-layer charging and noise | `echem_velocidad_barrido.yaml` |
| `electrochemistry/synthetic/chrono_ferricyanide_step.csv` | 1001 × 2 | A potential step (`generate_hydro.mjs`): Cottrell decay for 5.0 mM ferricyanide, D = 7.2×10⁻⁶ cm²/s, a 3 mm disc, double-layer charging in the first milliseconds; log-spaced time 0.5 ms – 10 s, current in µA | `echem_cottrell.yaml` |
| `electrochemistry/synthetic/rde_orr_rpm.csv` | 171 × 5 | Oxygen reduction on a rotating disc at 400–2500 rpm (`generate_hydro.mjs`): Koutecký–Levich with n = 4, O₂ in 0.1 M KOH, a 5 mm disc; current in mA, cathodic negative | `echem_koutecky_levich.yaml` |
| `uv-vis/synthetic/uvvis_photocatalysis_compare.csv` | 351 × 121 | Methylene blue over two catalysts in triplicate, photolysis and dark controls (`generate_photocatalysis.mjs`): k known for each run; headers like `P25_r1_30min` | `uvvis_fotocatalisis_comparacion.yaml`, `uvvis_rendimiento_cuantico.yaml` |
| `edge-cases/synthetic/abstract_messy_instrument_export.txt` | 2801 × 6 | BOM, CRLF, metadata with colons and dates, a units row under the header, tabs and decimal commas, a row-number column, a constant `Gain` and a `Valid` flag column, holes written as `--`, `NaN` and empty cells, a summary footer | any |
| `edge-cases/synthetic/abstract_math_functions.tsv` | 5001 × 7 | Pure mathematics: sinc, a chirp, square and sawtooth waves (jumps), a damped oscillator, a Gaussian mixture, tan(x) with holes where it diverges | `lote_png_automatico.yaml` |
| `edge-cases/synthetic/photoreactor_log.csv` | 97 × 3 | A photoreactor's log every 5 min, ISO timestamps from 20:00 to 04:00 (across midnight), lamp irradiance with a dip and water temperature: an X of dates | any |
| `edge-cases/synthetic/logger_day_first.csv` | 60 × 4 | A European data logger: `09.03.2026;08:00:00;21,5;160,0`, the date and the time in two cells, semicolons, decimal commas, German headers | any |
| `edge-cases/synthetic/abstract_ambiguous_commas.csv` | 512 × 1 | `181,9123`: one decimal number or two columns? The structure cannot tell, so **Vispectra asks**, proposing two columns because the header says `Channel,Counts` (rule R110) | — |
| `raman/synthetic/heavy_raman_linescan_240x2048.csv` | 2048 × 240 | Optional (`--heavy`, ~2.4 MB, not in git): a Raman line scan across a calcite/quartz boundary, about 490 000 values | — |

## `recipes/`

| Recipe | What it shows |
|---|---|
| `solo_tratamiento.yaml` | Only a treatment, with no fixed x, so it fits any file: what a colleague sends you in a chat |
| `uvvis_cinetica_fotodegradacion.yaml` | All of it: expectations, columns by pattern, times and legend names from the header, four steps including a kinetic fit, axes, focus on the band, first and last spectra highlighted, PNG export |
| `raman_minerales.yaml` | Cosmic-ray removal, baseline, normalization, peaks; highlight by name |
| `ftir_carbonilo_envejecimiento.yaml` | %T → absorbance, inverted x axis, focus on the carbonyl band, an area. Opened on a UV-Vis file, it **asks** before applying |
| `pl_temperatura.yaml` | Uneven grid handled by Savitzky–Golay, focus where the signal is, top 3 by area |
| `xrd_patron.yaml` | Baseline under an amorphous hump, peaks, a fixed window |
| `impedancia_bode.yaml`, `impedancia_nyquist.yaml` | The same file seen two ways; the recipe chooses columns and axes, not a format |
| `echem_cv_tempo.yaml`, `echem_cv_colorante.yaml` | CV peaks, E½, ΔEp and the current ratio over 100 real cycles; a real CV where one peak is missing, and it says so |
| `echem_velocidad_barrido.yaml` | Five scan rates: b, Randles–Ševčík and the diffusion coefficient |
| `echem_tafel_oer.yaml` | A real Tafel slope, and how much it moves with the iR correction |
| `figura_una_columna.yaml` | Only style and export: a journal template and PDF |
| `lote_png_automatico.yaml` | Drop it with several files: one PNG per file, named `{file}_{date}` |

## Stress test

    node examples/tools/generate_test_data.js [rows] [cols]

This writes `edge-cases/synthetic/big_test.csv` (not in git): sine waves
with noise, semicolon-separated. The default is 100 000 rows × 50
columns. It exercises the parser on a large regular file, the MinMaxLTTB
downsampler and the canvas renderer with 50 series at once.
