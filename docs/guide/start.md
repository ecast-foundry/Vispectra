# Getting started

Vispectra reads spectroscopy files as they come out of the instrument
(UV-Vis, IR, Raman, XRD, XPS, fluorescence…), processes them and leaves you
a figure ready to publish. Everything happens on your computer: your data
never leave it, and it works without internet.

![Vispectra when it opens, no file yet](../img/en/app-empty.webp "Vispectra when it opens. At the top, the three modes and the file buttons; in the middle, the area to drop files on.")

## 1. Open a file

Press **Open file** (or `Ctrl` + `O`), or drag the file onto the page.
`.csv`, `.txt`, `.tsv`, `.dat`, `.asc`, `.xy`, JCAMP-DX (`.jdx`, `.dx`), Galactic/GRAMS
SPC (`.spc`, written by OMNIC, WiRE, LabSpec, WITec and many other programs),
OMNIC `.spa` (Thermo Nicolet), Bruker OPUS (`.0`, `.1`…), Shimadzu UVProbe (`.spc`, `.kin`), VAMAS (`.vms`, XPS) and Excel
(`.xlsx`) all work. There is no need to name the format: Vispectra
works out separators, decimals and headers. Above the plot you see what it
read, for example "62 columns · 1201 rows · file.csv".

From an Excel workbook the first sheet with numbers is read (if others have
numbers too, it tells you which). The old Excel (`.xls`, 97–2003) is not:
save it as `.xlsx` or `.csv`. A `.spc` is told by its content, not its
extension: Galactic SPC, UVProbe's or the one a Shimadzu instrument saves.
A file with several spectra opens with all of them. A `.zip`, `.tar.gz`
or `.gz` opens with the files inside (`.rar` and `.7z` do not: unpack
them first).

A **damaged** instrument file (cut short when copied, a bad sector) is
read as far as it goes and marked *partial*, with what was wrong: cut
short, values no instrument writes (1e37, not-a-number), an x axis that
turns back or jumps, a JCAMP whose lines disagree with its header. What
no reader can see is a bit that moves one value a little: the formats
carry no checksum.

**Several files at once** (chosen or dropped together): it asks once
whether they go **together**, as curves of one figure, or **each** as its
own figure (together is proposed for up to 12 files of one kind). With
recipes loaded, each file goes to the recipe that fits it, by its name
and by what it holds: the X range and unit, what Y measures, the column
names. The list of files says which recipe each took and why (rest the
pointer on it). See [Many files, a few recipes](../recipes.md#many-files-a-few-recipes).

When something is truly ambiguous, it **asks** instead of guessing. The
usual case is a comma that could be a decimal mark or a separator:

![The question about ambiguous commas](../img/en/question-commas.webp "The question shows a real line of the file and how it would read each way. The recommended reading comes first.")

> Try the examples: `examples/uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv`
> is a methylene blue kinetics (61 spectra); almost every picture in this
> guide uses it.

## 2. The three modes

The tabs in the top bar switch modes (also `Alt` + `1`, `2`, `3`):

| Mode | What for |
|---|---|
| **Analysis** | Choose X and the series, say what their units are, and process the data: smoothing, baseline, normalisation, peaks, areas, kinetics. |
| **Figure** | Make the figure as you want it: size, text, axes, legend, notes, chemical structures; and export it. |
| **Infographic** | Put several plots together as panels (a), (b), (c)… and build a poster, from a template if you like. |

![Analysis mode with a file open](../img/en/app-analysis.webp "Analysis: on the left, the series; in the middle, the plot; on the right, the table of operations and the steps of the processing.")

## 3. Tell it what your data are

In **X-Axis & Y-Series** you choose the X column and, under **Data
units**, what X is (wavelength in nm, wavenumber in cm⁻¹, energy in eV,
2θ…) and what Y is (absorbance, transmittance…). When the ranges make it
clear, Vispectra **suggests** it; press **Use** and the axes are titled.
Nothing is applied without your click.

![A suggestion of units](../img/en/units.webp "“X runs from 200 to 800: looks like wavelength (nm)”. Use accepts the suggestion.")

Units matter: some operations (band gap, Kubelka–Munk, conversions) only
make sense with the right units.

The units also say the **technique** (UV-Vis, diffuse reflectance,
fluorescence, IR, Raman, XRD, XPS, electrochemistry), and with it Vispectra
checks the values. It warns when:

- X lies beyond what the technique covers: wavenumbers read as nm, for
  instance;
- absorbance goes above 3, where stray light flattens the bands;
- absorbance goes below the blank;
- %T or %R falls outside 0–100.

It also offers the technique's usual axes: binding energy and IR wavenumber
drawn right to left, "Raman shift" instead of "Wavenumber". **Use** applies
them; nothing changes without your click.

## 4. Process the data

On the right, under **Treatment**, the operations are laid out like a
periodic table in five stages: **1 Prepare**, **2 Clean**, **3 Scale**,
**4 Measure** and **5 Series**. Each tile has its number and symbol (`Sg`
Savitzky–Golay, `Ar` arPLS…).

![The table of operations](../img/en/palette.webp "The stages on top; below, the tiles of the chosen stage, in groups (smoothing, baseline…).")

Pressing a tile adds it as a **step**. Steps fall into the right order on
their own; each one can be switched off with its box without deleting it,
and opening it shows its parameters:

![Steps of the processing](../img/en/steps.webp "Four steps: correct the lamp change, smooth, remove the baseline and fit a kinetics. The last one already shows its result, k ± uncertainty.")

![Parameters of a step](../img/en/step-editor.webp "An open step: each parameter with its value. Changes show on the plot at once.")

What is measured (peaks, areas, band gap, rate constants) appears under
**Results**, with its uncertainty and diagnostic plots, and can be copied as
a table:

![Results](../img/en/results.webp "Results of a kinetic fit: parameters with uncertainty, comparison of models and residuals.")

See the [operations reference](../operations.md) for each one in detail.

## 5. Make the figure and export it

In **Figure**, the **Size** tab asks what the figure is for: screen, a
one- or two-column journal figure, or a slide. You can change titles and the
legend by clicking **on the figure itself**. [Making the figure](figure.md)
explains it all.

![Export figure](../img/en/export-panel.webp "Export figure: the format (SVG, PDF, PNG, JPEG), a transparent background and the resolution.")

SVG and PDF are vector formats (best for papers); PNG and JPEG are images,
at the resolution in dpi you choose. `Ctrl` + `E` exports straight away.

## If you make a mistake

`Ctrl` + `Z` undoes and `Ctrl` + `Shift` + `Z` redoes: processing steps,
series, axes, text, legend, notes and size. The **Undo** and **Redo**
buttons are above the plot too.

## On a tablet or a phone

Vispectra works the same on a tablet, in landscape too. Two fingers zoom
(spread or pinch) and move the view (moved the same way); a double tap goes
back to the home view. A tap on the plot shows the X reading. The **phone**
button next to the plot shows a QR code to open Vispectra on another device.

Held upright, the plot stays at the top while the panels scroll under it,
so a smoothing or a baseline shows as you choose it. The **pin** next to
the plot lets it go (and shows the range panel again).

## Install it as an app

Vispectra can be installed from the browser: it gets its own icon and
window, and keeps working **without internet** (after the first visit,
it is kept on the device; nothing is sent anywhere).

- **Chrome, Edge, Brave, Opera** (Android and computer): menu ⋮ →
  **Install app**. On a computer, also the install icon in the address bar.
- **Firefox** (Android): menu ⋮ → **Install** (or *Add to home screen*).
- **Samsung Internet**: ≡ → *Add page to* → **Home screen**.
- **Safari** (iPhone, iPad): Share → **Add to Home Screen**. On a Mac:
  File → *Add to Dock*.

Chrome can take **several minutes** on "Installing…", above all on
phones without Google services (some Meizu, Huawei, Honor…). Wait: it
does finish, and if you repeat it you will end up with several copies of
the app (remove the extra ones by holding the icon → *Uninstall*).
**Brave** and **Firefox** install it in seconds. Chrome's *Add to home
screen* → *Create shortcut* also works. If
no icon appears, allow the browser to create home-screen shortcuts
(Settings → Apps → the browser → Permissions).

Once installed, Vispectra receives files: on Android, **Share** a data
file (or a recipe, or a `.zip`) from the file manager, an email or a chat
and pick Vispectra; it opens with it. A shared Zenodo link opens its
deposit (asked first). On a computer, the installed app appears in
**Open with** for spectra and recipes (Chrome, Edge). The shared files
stay on the device and are forgotten once opened.

There is also the **desktop app** (Windows and Linux), the same Vispectra
in a window of its own: see the
[published versions](https://github.com/ecast-foundry/Vispectra/releases).
It keeps one window: a file or a link opened while it is open goes to
it. Without internet, its **phone** button can **serve Vispectra on this
network**: phones on the same Wi-Fi open it from the QR (only the app is
served, none of your files; it stops when you say so or close the app).
Windows asks once to allow it on private networks.

## Share how you did it

A YAML file keeps everything you did: processing, style and size. A
**recipe** is a YAML meant to be shared and applied to other files. See
[Recipes](../recipes.md).

## With an AI assistant

An assistant (ChatGPT, Claude, Gemini, a model on your computer…) can do
the routine work with you. Point it at
[`llms.txt`](https://ecast-foundry.github.io/Vispectra/llms.txt): in one
file it learns what Vispectra does, the recipe format and its rules, and
every operation. Then ask it in your words, "the band gap of these DRS
files, with its error", and it writes a **recipe**; drop it on Vispectra
with your files. Every step shows in the list of steps and in the report,
with the values it used, so you can check it and change what you would do
otherwise.

On your computer it can go further: with the [MCP server](../mcp.md) it
reads your files, applies recipes and makes the figures itself, inside one
folder you choose; with the [command line](../cli.md) a script does the
same for hundreds of files. Vispectra never sends your data anywhere: the
assistant sees only what you give it.

## If something goes wrong

If Vispectra does something it should not (an error, a file that does not
open, a figure that comes out wrong), tell us on GitHub:

- When an error shows, the status line carries **Report this problem**.
- At any time, the bug icon at the top right.

Both open GitHub's form already filled in with the version, your browser,
the language, the mode and, if there was one, the error message. Nothing
is sent by itself: you read the form, say what happened and submit it
yourself (you need a GitHub account). You can also go straight to
<https://github.com/ecast-foundry/Vispectra/issues>.

**Your data:** do not attach files you may not share. A few lines of the
file, or the same file with the numbers changed, are often enough.
