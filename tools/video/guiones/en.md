# Video scripts — Vispectra — tutorials

> Made by `node tools/video/review.mjs` from `tools/video/scripts/`. To change a text, change it there.

_From the instrument's file to the published figure: how to use Vispectra, technique by technique._

## With voice

### 1. Vispectra in 2 minutes: from the instrument's file to the published figure

**Description:** Drop the file just as the instrument wrote it: Vispectra reads it without being told the format, treats the data with citable methods and makes the figure for the journal or a poster of up to 30 panels. In your browser, on your phone or on your computer.

| # | On screen | Lower third | Voice |
|---|---|---|---|
| 1 | Ident: the logo animation (points pass the gold slit, the spectrum draws, 664 nm). |  |  |
| 2 | Virtual desktop. A folder of exports from different instruments; one opens in a plain text window: preamble, decimal commas, method lines, empty columns. Camera drifts over the mess. | Every instrument, its own format | Every instrument in the lab exports its data its own way: headers, metadata, decimal commas, empty columns. Before you can plot anything, you usually have to fix the file by hand. |
| 3 | The same file is dragged into the Vispectra window: the plot appears. Then the ambiguous-commas file: the question with a real line; the cursor accepts the proposal. | Reads the file as the instrument wrote it | With Vispectra, you drop the file just as the instrument wrote it. Vispectra works out its structure from the file itself, without being told the format. And when something is truly ambiguous, it asks, showing you a real line. It never guesses in silence. |
| 4 | Analysis mode on the methylene-blue kinetics: the palette of tiles, the kinetics recipe applied step by step; the result k ± error in the Results tab (camera zooms on it). | Citable methods · every result ± its error | Then you treat the data with methods you can cite: smoothing, baselines, peaks, band gap, kinetics, calibration. Every step is written down, and every result comes with its standard error. |
| 5 | Figure mode: a one-column template, a title edited by clicking on it, E_{g} typed and rendered, the methylene-blue structure with the radical arrow; Export → PDF. | Figures ready for the journal | In Figure mode, the figure is ready for the journal: one- or two-column templates, text written as in LaTeX, chemical structures, and vector export to PDF or SVG. |
| 6 | Infographic tab: the 30-panel poster builds; the camera travels across it panel by panel. | Posters of up to 30 panels | With several techniques and several samples, build a poster of up to thirty panels, with a single legend and each sample in the same colour everywhere. |
| 7 | The recipe chip in the top bar; the YAML in a text window; then a folder of files dropped and processed the same way. | Reproducible recipes | Everything you did is saved as a recipe: a text file that applies the same way to the next files, or to a whole folder. |
| 8 | Three devices side by side: a browser window, a phone (generic frame) with the installed app, the desktop app window. Wi-Fi icon crossed out: it still works. | Web · phone · desktop — offline too | Vispectra runs in your browser, installs on your phone, and there's a desktop app for Windows and Linux. Everything runs on your device: no account, no server. Your data never leave your computer. |
| 9 | End card: wordmark, link, QR, the two lines, "Edgar Castillo". |  | Vispectra is free and open source. The link is in the description. |

_1316 characters of voice · about 1:41_

### 2. From six techniques to a poster: UV-Vis, Raman, XRD, DRS, FTIR with Vispectra

**Description:** Six real files, each with its recipe: methylene blue kinetics, Raman of minerals, a Rigaku diffractogram, the band gap of TiO₂, polymer ageing in FTIR, chemical structures on the figure… and a 30-panel poster.

| # | On screen | Lower third | Voice |
|---|---|---|---|
| 1 | Ident, then the title card in the style of the page. | From six techniques to a poster | Six techniques, six real files, and what Vispectra does with each one. |
| 2 | uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv + recipes/uvvis_cinetica_fotodegradacion.yaml. The bands fall over time; the kinetics result zooms in. Chapter colour: Serie (violet). | UV-Vis · photodegradation kinetics | Methylene blue breaking down under light: dozens of spectra in one file. The recipe corrects the lamp step, smooths, subtracts the baseline and fits pseudo-first-order kinetics: the rate constant k, with its error. |
| 3 | raman/synthetic/raman_minerals_fluorescence.csv + recipes/raman_minerales.yaml. Before/after: the fluorescence hump and the cosmic spikes vanish; peaks get their labels. Chapter colour: Limpiar (blue). | Raman · fluorescence and cosmic rays | Raman of minerals, with a fluorescence background and cosmic rays. A median filter removes the spikes, arPLS subtracts the fluorescence, and every peak is marked with its position. |
| 4 | xrd/public/rigaku_miniflex_CdO_In2O3.asc: the raw file shows *START, *STEP; the question "rebuild X?" accepted; recipes/xrd_patron.yaml applied. Chapter colour: Preparar (teal). | XRD · a Rigaku file | A diffractogram from a Rigaku, with the X axis written in the header. Vispectra offers to rebuild it, subtracts the background and marks the reflections. |
| 5 | reflectance/public/drs_TiO2_300C_no_header_eu.csv: semicolons and decimal commas, no header; Kubelka–Munk, the Tauc plot, Eg ± error. Chapter colour: Medir (coral). | Diffuse reflectance · band gap | Diffuse reflectance of titanium dioxide, in European format and without a header. Kubelka–Munk, the Tauc plot, and the band gap with its uncertainty. |
| 6 | ftir/synthetic/ftir_polymer_films_eu.csv + recipes/ftir_carbonilo_envejecimiento.yaml: %T to absorbance, rubber-band baseline, the carbonyl band area grows with ageing. Chapter colour: Escalar (gold). | FTIR · polymer ageing | FTIR of aged polymer films. Transmittance to absorbance, a baseline, and the area of the carbonyl band, which grows as the film ages. |
| 7 | Figure mode on the methylene-blue spectrum: λmax line, a note, the structure of methylene blue from the catalogue, the •OH radical and its half-headed arrow to the sulfur. | Chemical structures on the figure | On any figure, chemical structures from SMILES or InChI, mechanism arrows, and notes you edit with a click. |
| 8 | Infographic: the 30-panel poster (TiO₂: XRD, DRS, Raman, photocatalysis); slow camera travel, then the whole sheet. | Four techniques · three samples · one poster | And all of it together: four techniques and three titanium dioxide samples, in a thirty-panel poster. Made in the browser. |
| 9 | End card. |  | The files and recipes of these examples come with Vispectra. The link is in the description. |

_1220 characters of voice · about 1:32_

### 3. Many files at once with Vispectra: one folder, one recipe, every result

**Description:** Many files, the same treatment: Batch reads the time from each file's name and joins them into a series, with a results table with standard errors. And a folder with several techniques per sample becomes one sheet per sample and a comparison, in a ZIP.

| # | On screen | Lower third | Voice |
|---|---|---|---|
| 1 | Ident, then the virtual desktop: wallpaper, the dock, the file manager with the folder Cinetica_MB (5 files, 0 to 120 min). | Many files at once | In the lab, data arrive like this: one file per measurement. Here, five spectra of methylene blue, one every half hour. Opening them one by one, copying, pasting and plotting takes the whole afternoon. |
| 2 | In Vispectra: Batch… The files are chosen; the name pattern {sample}_{time:min}min; the preview shows the time read from each name; mode "one series". | Batch: the same treatment for all | With Batch, Vispectra applies the same treatment to every file. The name pattern tells it where the time is: it reads it from each file, and joins them into one series. |
| 3 | The series in the workbench, the band falling with time; the results table (file, time, value, stderr) — camera on the stderr column; a broken file reported while the rest go on. | Results with their standard errors | There's the series, and the results table: every value with its standard error, ready for your spreadsheet. If a file can't be read, it tells you, and carries on with the rest. |
| 4 | Back to the desktop: the folder Muestras_TiO2 with 12 CSV (3 samples × 4 techniques, icons by technique) and lote_TiO2.yaml. The whole folder is dragged onto the Vispectra window. | 3 samples × 4 techniques = 12 files | Now, three titanium dioxide samples, each measured with four techniques: twelve files, and one recipe. You drop the whole folder on the window… |
| 5 | Progress "Batch: P25 (3/3), panel b…"; the ZIP appears in the folder; it opens: the three sheets fan out, then the comparison sheet. | One sheet per sample, and the comparison | …and Vispectra builds one sheet per sample, with its four techniques and the same recipe, and one more that compares them. Each sample keeps its colour on every sheet. It all comes out in a ZIP. |
| 6 | lote_TiO2.yaml open in a text window (the samples, their colours, a panel per technique); a new file TiO2-Fe_xrd.csv dropped into the folder. | The recipe is a text file | The recipe is a text file. Pass it to a colleague, and next time the batch runs by itself when the folder is opened. A new sample is just one more file per technique. |
| 7 | End card. |  | With Vispectra, many files are handled like one. It's free and open source; the link is in the description. |

_1155 characters of voice · about 1:27_

## Silent, with on-screen text

### 4. Open any spectroscopy file

**Description:** Vispectra reads the file as the instrument wrote it: preambles, decimal commas, spectra in rows, X in the header, compressed JCAMP-DX. When something is ambiguous, it asks.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Open any file |
| 2 | fluorescence/public/cary_eclipse_stern_volmer_quench.csv: the raw text peeks in (3 header rows, the method listing at the end), then drops into the window; the plot appears. | Drop the file just as the instrument wrote it. |
| 3 | Same file: the preamble and the 500 method lines fade out of the raw view; only the data block stays highlighted. | Headers, methods and metadata are set aside on their own. |
| 4 | raman/public/plants_spectra_in_rows.csv: the question to transpose; accepted; 59 spectra with their names. | Spectra in rows? It offers to transpose them. |
| 5 | xrd/public/rigaku_miniflex_CdO_In2O3.asc: *START *STEP *COUNT highlighted; the question to rebuild X; the pattern. | X written in the header? It rebuilds it. |
| 6 | edge-cases/synthetic/abstract_ambiguous_commas_no_header.csv (no header): 100,8922 marked; the question shows that line and proposes two columns (R113); applied. | 100,8922: one number or two? It asks, and you decide. |
| 7 | ftir/synthetic/ftir_PE_aged_difdup.jdx: compressed Y characters in the raw view; the spectrum. | Compressed JCAMP-DX, read by the standard. |
| 8 | Format chips appear one by one. | CSV · TXT · DAT · ASC · XY · JCAMP-DX · Excel |

_about 1:08_

### 5. Clean a spectrum: smoothing and baseline

**Description:** Vispectra's tools by stage of work; Savitzky–Golay smoothing and an arPLS baseline on a Raman spectrum with fluorescence.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Clean a spectrum |
| 2 | The palette: the five stages light up in turn with their colours. | Tools by stage: Prepare, Clean, Scale, Measure, Series. |
| 3 | The pointer rests on the Sg tile: the help card appears. | Rest the pointer on a tile: it explains what it does. |
| 4 | raman/synthetic/raman_minerals_fluorescence.csv: Sg added; window changed; the curve smooths. | Savitzky–Golay: choose the window and the order. |
| 5 | Ar (arPLS) added: the fluorescence hump is subtracted; the fitted baseline shown before it goes. | arPLS subtracts the fluorescence background. |
| 6 | The steps list: a step unticked and ticked again; the plot changes back and forth. | Every step stays in the list, in order. Untick it to compare. |
| 7 | Ctrl + Z keys drawn on screen; the last change undone. | Ctrl + Z undoes any change. |

_about 1:01_

### 6. Find peaks and measure

**Description:** Peaks by prominence with refined positions and their standard errors, areas, and the results ready to copy.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Peaks and measurements |
| 2 | Raman minerals after cleaning: Peaks added; marks appear. | Peaks by prominence, as in SciPy. |
| 3 | Camera on one peak label; then the Results tab with position ± error. | Every position refined, with its standard error. |
| 4 | Integrate area on a range; the area shaded. | The area, over the range you choose. |
| 5 | Results tab: copy; a spreadsheet-like table appears (pasted). | Results, ready to copy. |

_about 0:37_

### 7. Band gap with Tauc and Kubelka–Munk

**Description:** From diffuse reflectance to the band gap: Kubelka–Munk, the Tauc plot, Eg with its uncertainty and the Urbach energy.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Band gap |
| 2 | reflectance/public/drs_TiO2_300C_no_header_eu.csv: %R to fraction, Kubelka–Munk. | Diffuse reflectance → Kubelka–Munk. |
| 3 | Tauc: the transition chosen (indirect for TiO₂). | Choose the transition: direct or indirect. |
| 4 | The suggested linear region drawn; the cursor drags its limit a little. | The linear region is suggested; you decide. |
| 5 | Results: Eg ± error; then Urbach energy. | Eg with its uncertainty. And the Urbach energy. |

_about 0:40_

### 8. Photodegradation kinetics

**Description:** A series of spectra over time: lamp-step correction, smoothing, baseline and pseudo-first-order kinetics with k and its error.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Kinetics |
| 2 | uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv: many columns, the legend with times. | One file, every time: each column is a spectrum. |
| 3 | The lamp step at 350 nm zoomed; correct.step removes it. | Correct the lamp step. |
| 4 | Sg and baseline offset added (fast). | Smooth and subtract the baseline. |
| 5 | Pseudo-first order on 600–700 nm; k ± error in the Results tab. | Pseudo-first order: k with its error. |
| 6 | Results: the ln(C₀/C) plot against t with its residuals; the model comparison table (AIC). | ln(C₀/C) against t, its residuals, and the order that fits best (AIC). |

_about 0:48_

### 9. Calibration curve with LOD and LOQ

**Description:** Standards of known concentration, linear or quadratic fit, residuals, LOD, LOQ and samples interpolated with their uncertainty.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. Needs a standards example (UV-Vis, concentration in the names): to create in examples/ before recording. | Calibration |
| 2 | The standards opened as a series; concentrations read from the names. | Standards of known concentration. |
| 3 | Model chosen: linear, quadratic, through zero. | Linear, quadratic or through zero. |
| 4 | Residuals plot; LOD and LOQ in the results. | Residuals, LOD and LOQ. |
| 5 | Unknown samples interpolated with their intervals. | Unknown samples, with their uncertainty. |

_about 0:35_

### 10. The figure for the journal

**Description:** One- or two-column templates, titles edited with a click, text as in LaTeX, and vector export to PDF and SVG.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | The figure |
| 2 | Figure mode: the template list; one column chosen; the frame resizes. | One- or two-column templates. |
| 3 | Double-click on the axis title; typed over in place. | Click a title to edit it. |
| 4 | The text toolbar: E_{g} and cm^{-1} typed; rendered as sub/superscripts in Computer Modern. | Text as in LaTeX: E_{g}, cm^{-1}. |
| 5 | The legend dragged; a curve clicked: its colour and width. | Drag the legend. Click a curve for its style. |
| 6 | Export: PDF, SVG, PNG with dpi. | Vector PDF and SVG, fonts embedded. PNG at the dpi you choose. |

_about 0:46_

### 11. Notes, mechanism arrows and chemical structures

**Description:** Text, arrows, braces and reference lines on the figure; curved arrows with full or half heads; structures from SMILES, InChI or the catalogue; pictures and SVG from other programs.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Notes and structures |
| 2 | Notes tab: a text, an arrow, a λmax reference line with its value. | Text, arrows, braces and reference lines. |
| 3 | Add molecule: methylene blue from the catalogue; colours by element. | Structures from SMILES, InChI or the catalogue. |
| 4 | The •OH text and a curved arrow with a half head to the sulfur; the middle handle bends it. | A half-headed curved arrow: one electron. |
| 5 | Ctrl + V: an SVG drawing pasted from another program. | Paste a picture or an SVG from another program. |

_about 0:42_

### 12. From mosaic to a 30-panel poster

**Description:** Several figures as one: panels (a), (b), (c) with one legend, infographic templates from a 2 × 2 article figure to a 6 × 5 poster, title, authors, notes and logo.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | The poster |
| 2 | Figure mode: "+ Add to the infographic" three times on three files. | Add each figure to the infographic. |
| 3 | Infographic tab: panels lettered, one legend on top. | Panels (a), (b), (c)… with a single legend. |
| 4 | The template shelves: article 2 × 2 … poster 6 × 5; poster30 opened with the example. | Templates: from a 2 × 2 article figure to a 6 × 5 poster. |
| 5 | Title, authors, notes and the logo edited on the sheet. | Title, authors, notes and logo. |
| 6 | Export PDF of the poster; the camera pulls back over the whole sheet. | A vector PDF, ready to print. |

_about 0:46_

### 13. Recipes: save and reuse a treatment

**Description:** The whole state in a YAML; a recipe with only what you want to repeat, applied to the next files and shared as text.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Recipes |
| 2 | The configuration panel: the YAML updates live as a step is added. | Everything you did, in a YAML. |
| 3 | Save as recipe: the .recipe.yaml (treatment, columns, axes and figure style). | Save it as a recipe: the treatment and the figure, in one file. |
| 4 | The recipe chip in the top bar; a new file opened: the recipe applies. | Open the next file with it: it applies itself. |
| 5 | The YAML in a text window; copy. | Share it: it's just text. |

_about 0:40_

### 14. Install Vispectra on your phone and computer

**Description:** Vispectra installs as an app from the browser and works offline; there is also a desktop app for Windows and Linux.

| # | On screen | Text |
|---|---|---|
| 1 | Title card. | Install it |
| 2 | Generic phone frame: the QR scanned, the app opens in the browser. | On your phone: scan the QR. |
| 3 | Menu ⋮ → Install app; the icon on the home screen; airplane mode on, the app still opens. | Menu ⋮ → Install app. It works offline. |
| 4 | A note card. | Chrome stuck on "Installing…"? Use Brave or Firefox. |
| 5 | The Releases page drawn in the style of the video (not a screenshot of GitHub): Windows installer, .deb, .rpm, AppImage; then the desktop app window. | On your computer: an installer for Windows, packages for Linux. |
| 6 | Closing card before the end card. | No account. Your data never leave your device. |

_about 0:50_

## End card

- Free · open source · no account
- Your data never leave your computer
- Edgar Castillo · ORCID 0009-0006-4268-3323

```text
▶ Use it in your browser: https://ecast-foundry.github.io/Vispectra/
📖 Guide: https://ecast-foundry.github.io/Vispectra/docs.html
💻 Desktop app (Windows, Linux) and code: https://github.com/ecast-foundry/Vispectra
📄 Cite it: https://doi.org/10.5281/zenodo.23177822

Vispectra is free and open source (AGPL-3.0). Everything runs on your device: no account, no server, no telemetry.
Made by Edgar Castillo.
```

**Voice in all:** 3691 characters of voice.
