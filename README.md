<p align="center">
  <a href="https://ecast-foundry.github.io/Vispectra/"><img src="assets/readme/hero.svg" width="100%" alt="Vispectra: loose data points pass through a gold slit and come out as a clean spectrum"></a>
</p>

<p align="center">
  <b>From the instrument's file to the published figure.</b><br>
  Any spectroscopy export, read without telling it the format · treated with methods you can cite ·<br>
  drawn as a journal figure or a 30-panel poster · by hand or by your AI assistant. In your browser, offline: your data never leave your computer.
</p>

<p align="center">
  <a href="https://ecast-foundry.github.io/Vispectra/"><img alt="Use it now, in your browser" src="https://img.shields.io/badge/%E2%96%B6%20use%20it%20now-in%20your%20browser-E3B93A?style=for-the-badge&labelColor=14202B"></a>
  <a href="https://github.com/ecast-foundry/Vispectra/releases/latest"><img alt="Desktop app: Windows and Linux" src="https://img.shields.io/badge/desktop%20app-Windows%20%C2%B7%20Linux-F4F5F2?style=for-the-badge&labelColor=14202B"></a>
  <a href="#-works-with-your-ai-assistant"><img alt="Works with your AI assistant" src="https://img.shields.io/badge/%F0%9F%A4%96%20works%20with-your%20AI%20assistant-14202B?style=for-the-badge&labelColor=E3B93A"></a>
</p>

<p align="center">
  <a href="https://github.com/ecast-foundry/Vispectra/releases"><img alt="Release" src="https://img.shields.io/github/v/release/ecast-foundry/Vispectra?include_prereleases&color=14202B"></a>
  <a href="https://doi.org/10.5281/zenodo.23177821"><img alt="DOI" src="https://zenodo.org/badge/DOI/10.5281/zenodo.23177821.svg"></a>
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-14202B"></a>
  <a href="https://github.com/ecast-foundry/Vispectra/actions/workflows/pages.yml"><img alt="Tests and site" src="https://github.com/ecast-foundry/Vispectra/actions/workflows/pages.yml/badge.svg"></a>
</p>

<p align="center">English · <a href="README.es.md">Español</a> · <a href="README.pt.md">Português</a></p>

<p align="center">
  <img src="assets/readme/tour-en.webp" width="100%" alt="A walk through Vispectra: the empty app, a kinetics file treated step by step, Raman peaks found, a kinetics figure, chemical structures on a spectrum, a 2 × 2 article figure, a 30-panel poster and the guide">
</p>

## Start in ten seconds

<table>
<tr>
<td width="33%" valign="top">

### 🌐 In the browser

Open **<https://ecast-foundry.github.io/Vispectra/>** and drop a file on it.
Nothing to install, no account. After the first visit it also works
without internet.

</td>
<td width="33%" valign="top">

### 📱 On your phone

<img src="assets/readme/qr.svg" width="120" align="right" alt="QR code of the app">

Scan the code, then menu ⋮ → **Install app**: its own icon, its own
window, offline. Chrome can take several minutes: wait,
don't repeat it; Brave and Firefox take seconds
([why](https://ecast-foundry.github.io/Vispectra/docs.html#/start/install-it-as-an-app)).

</td>
<td width="33%" valign="top">

### 💻 On your computer

The **desktop app** for Windows (installer) and Linux (.deb, .rpm,
AppImage), from [Releases](https://github.com/ecast-foundry/Vispectra/releases/latest).
The same Vispectra in a window of its own; it saves with your system's
"Save as".

</td>
</tr>
</table>

## 🤖 Works with your AI assistant

<p align="center">
  <img src="assets/readme/ai-en.svg" width="100%" alt="An assistant is asked for the band gap of a TiO₂ powder, writes a Vispectra recipe, and Vispectra runs it: Eg = 2.961 ± 0.005 eV, with its Tauc plot">
</p>

Vispectra is made to be driven by an assistant (ChatGPT, Claude, Gemini, a local model…) as well as by hand, and nothing it does is hidden from you:

- **It learns Vispectra in one file.** Point the assistant at [`llms.txt`](https://ecast-foundry.github.io/Vispectra/llms.txt): what it does, the recipe format and its rules, every operation (all in one: [`llms-full.txt`](https://ecast-foundry.github.io/Vispectra/llms-full.txt)). It writes a **recipe** for your data; you drop it on the app with them and see every step.
- **It can run it on your computer** ([MCP server](docs/mcp.md)): read files, apply recipes, make figures, inside one folder you choose. Vispectra sends nothing to the internet.
- **Scripts and many files:** the [command line](docs/cli.md) (`node bin/vispectra.mjs run recipe.yaml data/`, Node.js 18+) writes the results, the warnings, the record of each step and the figure; a program can import it as a library ([JavaScript API](docs/api.md)).
- **You stay in charge.** Values are suggested with their reason, never applied silently; every result comes ± its error, with the record of how it was obtained, so you can check what the assistant did.

## What it does

<table>
<tr>
<td width="46%"><img src="docs/img/en/question-commas.webp" alt="Vispectra asks whether a comma is a decimal point or a separator, showing a real line of the file"></td>
<td>

### Reads the file as the instrument wrote it

CSV, TXT, DAT, ASC, XY, JCAMP-DX, SPC, OMNIC SPA, Bruker OPUS, Shimadzu UVProbe, VAMAS, Excel: decimal commas, preambles,
metadata, spectra in rows, x/y pairs on different grids. Vispectra infers
the structure from the file itself, and when something is truly ambiguous
it **asks**, showing a real line. It never guesses in silence.

</td>
</tr>
<tr>
<td>

### Treats the data with methods you can cite

Smoothing, baselines (arPLS, AsLS, ModPoly, rubber band, λ⁻ⁿ scattering),
normalisation, peaks with prominence, band gap (Tauc, Kubelka–Munk,
Makuła), Urbach energy, band fitting, kinetics, isosbestic points, SVD,
calibration with LOD/LOQ. The methods are checked against SciPy and
pybaselines, and what is measured comes **± its standard error**.

</td>
<td width="46%"><img src="docs/img/en/raman-analysis.webp" alt="Raman spectra with cosmic rays removed, baseline subtracted and peaks marked, with the list of steps"></td>
</tr>
<tr>
<td width="46%"><img src="docs/img/en/figure-structures.webp" alt="A UV-Vis figure with methylene blue and the hydroxyl radical drawn on it and a curved arrow between them"></td>
<td>

### Makes the figure the journal asks for

One- or two-column templates, Computer Modern like LaTeX, `E_{g}` and
`cm^{-1}` written as in LaTeX, edit titles by clicking on them. Arrows,
braces, reference lines and **chemical structures from SMILES or InChI**.
SVG and PDF are vector, with the fonts embedded; PNG at the dpi you choose.

</td>
</tr>
<tr>
<td>

### Builds the poster, up to 30 panels

Panels (a), (b), (c)… with one legend for all, a poster around them
(title, authors, notes, logo) and templates from a 2 × 2 article figure to
a 6 × 5 poster. One sheet per sample in a batch, each sample with the same
colour everywhere.

</td>
<td width="46%"><img src="docs/img/en/tpl-poster30.webp" alt="A 30-panel poster built from four files: XRD, DRS, Raman and photocatalysis of three TiO₂ samples"></td>
</tr>
<tr>
<td width="46%"><img src="docs/img/en/recipe-chip.webp" alt="The active recipe shown in the top bar"></td>
<td>

### Remembers how you did it

A YAML file keeps the whole treatment, the style and the size. A
**recipe** goes to a colleague and applies to the next files; a folder
with a YAML rebuilds and exports a whole infographic by itself.

</td>
</tr>
<tr>
<td>

### Designs experiments and finds the best conditions

Factorial, central composite, Box–Behnken, Taguchi arrays with S/N, mixtures (simplex,
extreme vertices, D-optimal) and mixtures under process conditions.
Models with their ANOVA, lack of fit and predicted R²; contour maps,
ternary plots, 3D surfaces you can turn, and desirability for several
responses at once. A response can come straight from the spectra (a band
gap, a rate constant). And it says what a design cannot tell, and the
better way. [How](docs/doe.md)

</td>
<td width="46%"><img src="docs/img/en/doe-ternary.webp" alt="A ternary plot of a doped TiO₂ mixture design: contours of the band gap over the region of feasible blends, with the runs as points"></td>
</tr>
</table>

**Techniques:** UV-Vis, diffuse reflectance (DRS), fluorescence and
photoluminescence, IR/FTIR, Raman, XRD, XPS, electrochemistry (CV, EIS),
NMR and mass spectra exported as tables, and anything else that is
numbers in columns. **Languages:** English, Español, Português.

**Also:** dates and times on the X axis (data loggers, photoreactors);
many files sent each to its recipe by what they hold; packages for Zenodo
with checksums and a README; files shared to the installed app from the
phone; and a desktop app that keeps one window, edits pictures in your
drawing program and serves Vispectra to phones on the same Wi-Fi, without
internet.

## Your data stay yours

- Everything runs on your device: no server, no account, **no telemetry**.
- No request to any other site: fonts, libraries and examples are in this
  repository; the app works offline. It downloads only data you choose to
  open from a link (a Zenodo deposit), after asking.
- Nothing is applied without your click: suggestions say why, and what
  was decided is written down.

## Learn it

The guide is inside the app (**Guide**, or `F1`) and on the web:
[Getting started](https://ecast-foundry.github.io/Vispectra/docs.html#/start) ·
[Making the figure](https://ecast-foundry.github.io/Vispectra/docs.html#/figure) ·
[Analysing one spectrum](https://ecast-foundry.github.io/Vispectra/docs.html#/single-spectrum) ·
[Series and kinetics](https://ecast-foundry.github.io/Vispectra/docs.html#/series-and-kinetics) ·
[Calibration](https://ecast-foundry.github.io/Vispectra/docs.html#/calibration) ·
[Infographic](https://ecast-foundry.github.io/Vispectra/docs.html#/infographic) ·
[Recipes](https://ecast-foundry.github.io/Vispectra/docs.html#/recipes).
Real instrument files to try are in [`examples/`](examples/) (what each one
covers: [`examples/COVERAGE.md`](examples/COVERAGE.md)).

## Something not working?

In the app, the bug icon, or **Report this problem** next to an error,
opens a prefilled [issue form](https://github.com/ecast-foundry/Vispectra/issues/new?template=bug_report.yml).
Nothing is sent by itself; do not attach data you may not share.

## Under the hood

<details>
<summary><b>How it reads a file it has never seen</b></summary>

Reading an unknown file format without its specification is the
**identification of grammars from positive presentations**; E. M. Gold
showed in 1967 that it cannot be solved in general from positive examples
alone. Vispectra restricts the domain to spectroscopic data and applies
inductive biases that make it tractable:

1. **Central block sampling:** preambles and residues sit at the extremes
   of the file; the central block holds the data.
2. **Canonicalization:** a structural contract (the *canon*) is extracted
   by comparing line structures.
3. **The hard separator (`|`):** hard separators (semicolons, tabs, spaces)
   are told apart from literal commas, which resolves European and American
   formats without guessing.

When no valid structure can be decided, the compiler fails explicitly with
typed diagnostics instead of producing corrupt data; when the structure is
genuinely ambiguous, it asks; when it is not, it commits to one
deterministic reading.

</details>

<details>
<summary><b>Architecture</b></summary>

Vanilla JavaScript modules, no build step, no runtime dependencies beyond
the vendored libraries in `assets/vendor/`.

| Layer | Folder | What it does |
|---|---|---|
| Compiler | `src/compiler/` | Pure phases 00–09: sampling, lexer, canon, disambiguation, parser, diagnostics |
| Formats | `src/formats/` | Published standards decoded as such (JCAMP-DX, SPC, SPA, OPUS, Shimadzu, VAMAS; ADR-0113) |
| Science | `src/science/` | Typed pipeline, numerical core without dependencies, every operation (ADR-0101–0113) |
| Plot | `src/plot/` | Hybrid SVG/Canvas renderer, MinMaxLTTB downsampling, annotations, rich text |
| Services | `src/services/` | Pure logic: recipes, YAML, export, mosaic, infographic, samples |
| UI | `src/ui/`, `src/ui.js` | The three modes and their panels |
| Desktop | `src-tauri/`, `src/desktop.js` | The same files in a Tauri window: native save dialog, dropped files, external links |

Design decisions are recorded in [`docs/adr/`](docs/adr/); the parser rules
in [`docs/rules.md`](docs/rules.md); the pipeline in
[`docs/architecture.md`](docs/architecture.md).

</details>

<details>
<summary><b>Run it locally, test it, build the desktop app</b></summary>

```sh
git clone https://github.com/ecast-foundry/Vispectra.git
cd Vispectra
npm run dev          # any static server works: the app is plain files
npm test             # 900+ tests: compiler, science (golden references), services, UI logic
npm run test:ui      # the app in a headless Chromium, desktop and phone (touch): files, panels, figures, gestures, offline
```

The desktop app (Tauri 2; needs Rust and, on Linux, WebKitGTK):

```sh
cargo install tauri-cli --version "^2" --locked
cargo tauri build    # stages dist/ (tools/stage-desktop.mjs) and packages it
```

On GitHub, `.github/workflows/desktop.yml` builds the Windows installer and
the Linux packages; a version tag makes a draft release with them.

</details>

## Cite it

If you use Vispectra in academic work, please cite the release you used
(each release has its own DOI on Zenodo) or the conceptual DOI, which
always points to the latest version:
[10.5281/zenodo.23177821](https://doi.org/10.5281/zenodo.23177821). The
app writes the citation for you (**Cite**, top right).

```bibtex
@software{castillo_vispectra,
  author    = {Castillo, Edgar},
  title     = {Vispectra: open, reproducible spectroscopy from the instrument's file to the published figure},
  year      = {2026},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.23177821},
  url       = {https://github.com/ecast-foundry/Vispectra}
}
```

## License

**GNU Affero General Public License v3.0** ([LICENSE](LICENSE)). The AGPL
keeps the scientific core open; for commercial or proprietary integration,
dual licensing can be arranged with the author. Third-party libraries and
fonts keep their own licences ([`assets/vendor/README.md`](assets/vendor/README.md)).

## Author

**Edgar Castillo** · Independent researcher ·
[ORCID 0009-0006-4268-3323](https://orcid.org/0009-0006-4268-3323)

Changes: [CHANGELOG](CHANGELOG.md) · Plans: [ROADMAP](ROADMAP.md)

<sub>Reference: Gold, E. M. (1967). *Language identification in the limit*. Information and Control, 10(5), 447–474. <https://doi.org/10.1016/S0019-9958(67)91165-5></sub>
