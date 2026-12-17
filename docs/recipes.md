# Recipes

A recipe is a YAML file that carries only what you want to share with a
colleague: *"this one smooths with Savitzky–Golay, takes the columns whose
name starts with `t_`, zooms on the main band and fades the middle
spectra"*. Drop it on the page together with your data (or use **Recipe…**
in the top bar). It is applied at once and **stays active**: every file you
open next gets it too, until you deactivate it.

The chip in the top bar shows the active recipe. Click it to see what the
recipe did on this file and why, for example *"Y: 61 columns match ^t_"*
or *"Focus: around the maximum at x = 664 (440–770)"*.

![The active recipe](img/en/recipe-chip.webp "The chip of the active recipe, next to the file buttons. A click explains what it did; its ✕ turns it off.")

Implementation: `src/services/recipe.js` (pure, tested in
`tests/services/recipe.test.js`); applied by `src/ui.js`; questions shown
by `src/ui/askModal.js`. Examples: `examples/recipes/` (in Spanish; English
copies that do the same in `examples/recipes/en/`), run against the
gallery in `tests/examples/recipes.test.js`.

## The configuration, live

In **Figure**, the **More** tab, **Recipes and config (YAML)** shows the
YAML of what is on screen, and keeps it up to date with every change (the
**Live** mark). On top you choose to see the **full config** or only what
would go in a **recipe**. If you type in it, it stops following the screen
until you **Apply** your changes or **Discard** them: that is how to set by
hand what has no control of its own.

![The configuration, live](img/en/config-live.webp "Recipes and config: open, save as a recipe or as the full config, and the YAML of what is on screen, up to date.")

## Recipe or config?

| | Saved config (**Save full config**) | Recipe |
|---|---|---|
| Contains | the whole state: every section | only the sections you write |
| Columns | by index (`x: 0`) | by index **or by criteria** (name, pattern, shape) |
| Zoom | fixed (`view`) | fixed, **or found on the data** (`focus`) |
| Applied to | the file on screen | the file on screen **and the next ones** |

A YAML is a recipe when it has a recipe-only section (`recipe`, `focus`,
`highlight`, `expect`, `export`, `labels`, `times`, `layout`), when it picks columns
by criteria, or when it lacks any of `frame`, `axis` or `graph`. A file
saved with **Save full config** is applied as before.

**Save as recipe** writes the current units, treatment, axes, style and
frame, plus the X column by name. It leaves out this file's column
indices and zoom.

## Sections

All sections are optional. A recipe can be just a treatment:

```yaml
pipeline:
  - {type: smooth.savgol, window: 11, order: 2}
  - {type: normalize.minmax}
```

### `recipe`: name and description

```yaml
vispectra: 1          # the recipe format; without it, 1
recipe:
  name: UV-Vis kinetics
  description: Shown in the report of the top-bar chip.
  author: Photocatalysis lab
```

`vispectra: 1` says which recipe format the recipe was written in; the
recipes Vispectra writes carry it. When the format changes, old recipes are
read by their number. A recipe from a newer Vispectra is still applied:
what this one does not know is left out and listed in the recipe's check.

### `data`, `pipeline`, `axis`, `graph`, `frame`, `series`, `view`

These sections work as in a saved config. Each operation id with its
parameters and defaults: [operations.md](operations.md); every key of a
recipe with the values it takes: [recipe-keys.md](recipe-keys.md).

**Commas the file leaves open.** `1,200` in a file may be a decimal
comma (1.2), a thousands separator (1200) or two columns. Where the file
itself cannot tell, the app asks; a recipe can answer in advance, which a
command line or an AI assistant needs:

```yaml
data:
  commas: thousands   # decimal | thousands | separator
```

It applies only where the reader would ask; elsewhere the file decides.
How each file was read (separator, decimal mark, thousands) is in its
report.

### `columns`: which columns, by criteria

```yaml
columns:
  x: 'wavelength|longitud|nm'        # regex on the column name, any case
  # x: {match: "^Z'/", monotonic: false}   # a non-monotonic X (Nyquist)
  # x: 2                                   # by index, as in a config
  # x: auto                                # by name and shape
  y: {match: '^t_', exclude: 'blank', drop_flat: true}
  # y: all | first | [1, 2, 5]
  # y: {min_range: 0.01}                   # curves flatter than this are left out
  # y: {match: '^pos_', top: 6, by: range} # the 6 strongest: max | range | area | mean | last
```

Names come from the file header. A file without a header has no names;
`auto` and `{monotonic: true}` still find X by its shape. Row-number
columns (1, 2, 3…, even with holes), constant columns and flag columns
are never offered as Y.

### `labels` and `times`

```yaml
labels: {replace: '^t_(\d+)s$', with: '$1 s'}   # legend: t_30s → 30 s
times: header                                    # kinetics: t_30s, 15 min… → the time of each series
```

Write regexes in **single quotes**: a backslash in single quotes is
literal. Double quotes need it doubled.

### `layout`: files whose table needs one more step

Some files are read right but are not "X, then one column per spectrum":
spectra in rows, X declared in the header (`*START`, `*STEP`), or x/y
pairs on grids that differ. Vispectra proposes a reading and asks.

```yaml
layout: apply    # take the proposed reading without asking
layout: keep     # keep the table as read
```

Without `layout`, it asks. Examples of each shape are listed in
`examples/README.md`.

### `focus`: where to look, decided on the treated data

```yaml
focus:
  x: [300, 600]                                 # a fixed window
  # x: {around: max, width: 80, in: [250, 700]} # around the maximum (or min, or a number)
  # x: {signal: 0.05}                           # where any curve is above 5 % of its peak
  y: auto                                       # fitted to what is visible (default)
  # y: [0, 1]
  # y: {from: 0, pad: 0.06}                     # start at 0; 6 % margin on top
```

Windows that were found on the data are widened to round numbers, so the
axis ends on a tick (441.6 → 440). `from` anchors the axis. Noise just
below it does not move it, but a curve that really goes below does.

### `highlight`: what stands out

```yaml
highlight:
  series: ends            # first | last | ends | a regex on the names | [indices]
  # top: 3
  # by: area              # the 3 strongest by max | range | area | mean | last
  others: fade            # fade (grey, thin, one legend entry) | hide | keep
```

Highlighted curves get solid lines in the first palette colors. The others
share one legend entry ("59 other series").

### `expect`: what the recipe was written for

```yaml
expect:
  x_range: [190, 1100]    # nm
  min_series: 3
```

If a file does not fit, the user is asked before anything is applied. A
file does not fit when most of its x lies outside the range, or when it
covers less than a fifth of it. The answers are *apply only the style*,
*apply it all anyway* or *skip this file*.

### `export`

```yaml
export:
  format: png             # svg | png | jpeg | pdf
  width: 1200
  height: 750
  transparent: false
  dpi: 600                # PNG/JPEG: resolution (default 300)
  name: '{file}_{recipe}_{date}'
  auto: true              # export every file right after the recipe is applied
  report: true            # with the figure, its report (html; or md, json)
```

**Resolution.** PNG and JPEG are drawn at `dpi` of the figure's size
(1 px = 1/96 in: an 800 px figure is 21.2 cm wide), with the figure's
fonts inside, and the dpi is written in the file so printing software
knows the size. In the app: the *dpi* selector next to the format. For
print, PDF and SVG are vector and need none of this.

With `report`, each figure comes out with its report beside it, named
after it: `true` or `html` (the page with the figure inside, to read or
print), `md` (the summary) or `json` (for programs). The command line
always writes all three.

With `auto: true`, dropping the recipe together with several files gives
one figure per file. Each file is opened, treated, focused and exported in
turn.

### `open_several`: several files, one figure or one each

Several files at once, without `export.auto`:

```yaml
open_several: together   # curves of one figure
open_several: each       # one figure per file, listed
```

- **together**: each file's curves go into one figure. The first file's X
  is kept; the others are interpolated onto it, and that is said. The
  recipe's treatment, view and styles apply to all the curves, and each
  is named after its file.
- **each**: the files are listed over the plot; the first opens, and a
  click opens another with the same recipe. *Export all* gives one
  figure per file.

Without the key, the app asks once, with a proposal: *together* when the
files are of one kind (same extension, a dozen or fewer), otherwise
*each*. The answer holds for the session, and *Save recipe* writes it in
the recipe, so it is not asked again. The command line does the same:
`together` gives one run (named after the first file, `+N`), and without
the key every file runs on its own.

### `files` and `source`: the data it was made for

A recipe can say which data it expects, and where they live:

```yaml
files:
  - muestra_01.csv
  - name: blanco.csv
    size: 2048
    sha256: 3f2a9c0b1d4e5f60      # all 64 hex digits, or the first 16 or more
    url: https://zenodo.org/records/…/files/blanco.csv
  - {match: "t_*.csv", count: 40} # a group, by pattern
source:
  doi: 10.5281/zenodo.14170891     # or url: https://…
```

The SHA-256 tells whether a file is exactly the one the recipe was made
with, even under another name.

**Waiting for the files.** A recipe with `files:` waits for its data: a
panel over the plot lists them ("waiting for its data, 1 of 2"), ticks
each one as it arrives, by name or, for a renamed download such as
`muestra_01 (1).csv`, by its SHA-256, and goes on by itself when they are
all there. Each file is said to be the original ("same SHA-256") or not
("its SHA-256 or its size does not match"). They can come in several
drops, or inside an archive; **Go on with those here** does not wait for
the rest. A pattern without `count` takes every file that matches it.

**Folders.** A name may carry its folder: `drs/blanco.csv` and
`xrd/blanco.csv` are two files, and each goes to its own. A dropped folder,
an archive and a package keep their folders (as names only, never used on
disk). A file is found by its path, then by its name alone (a file
downloaded on its own), then by its SHA-256. A pattern with a folder
(`drs/*.csv`) takes the files of that folder, wherever it sits in the drop.

**Downloading them.** When a missing file has a `url`, or the recipe's
`source` is a Zenodo DOI, the panel offers **Download what is missing from
zenodo.org** (one click: a recipe from someone else could point anywhere,
so the app asks once). From a Zenodo deposit it lists the record's files,
takes those the recipe names and, if some are still missing, opens the
deposit's archives for them. Each file is checked against its SHA-256
like a dropped one. Google Drive, OneDrive, Dropbox and the like do not
let another page download their files: those stay as links, and the file
downloaded by hand is dropped on the page. Only https, at most 512 MB in
all. In the desktop app the download goes through the app itself (its
window connects to no site), and there it also takes Google Drive,
OneDrive, SharePoint and Dropbox share links, if they are public; when a
cloud answers with a page instead of the file (a sign-in), it says so.

**Archives.** `.zip`, `.tar`, `.tar.gz`/`.tgz` and `.gz` are opened in the
browser: a deposit with its data and its `vispectra.yaml` opens with one
drop. When the recipe lists its files, only those are taken from the
archive (the rest is left out and said). `.rar` and `.7z` are not read:
unpack them, or pack them again as `.zip`. At most 2000 files and 512 MB
unpacked (archives built to explode are not opened).

## Many files, a few recipes

Fifty files do not need fifty recipes: one per kind of measurement, each
saying which files it serves with `files:` (a pattern takes them all).
Open the folder, or its `.zip`, with its recipes, and each file goes to
its recipe:

1. a recipe that **names** it;
2. a recipe whose **pattern** takes it (`*_xrd.csv`); with two, the more
   specific one (more fixed characters);
3. its **content**, when its name says nothing (`data1.txt`): each
   piece of evidence weighs for or against each recipe, and the best one
   wins when it is clearly ahead (otherwise it is asked):
   - the X range, against `expect: {x_range}`;
   - the X unit the header's words say (2θ, cm⁻¹, nm, eV, V), or the X
     range when it is unambiguous, against the recipe's: `data.x_unit`,
     or the words of `columns.x.match` and of the X axis title;
   - the Y quantity the header says (absorbance, %T, %R, counts,
     current), against `data.y_quantity`;
   - a column name that `columns.x.match` takes;
   - `expect: {columns: 3}` (or `[2, 4]`), the number of columns;
   - `expect: {header: 't \(min\)'}`, a regular expression on the
     header;
   - fewer curves than `expect: {min_series}` rule a recipe out.

   A UV-Vis/DRS file at 250–800 nm and a Raman one at 100–800 cm⁻¹ share
   almost all their X range: their headers ("Wavelength (nm)", "Raman
   shift (cm-1)") tell them apart. Hovering over a file in the list says
   what weighed; `run.json` says it too (`routed.evidence`).
4. the only recipe there is.

What none of these settles is asked, with the best guess chosen. A panel
over the plot lists each recipe with its files (and how they were
assigned); a file opens with its recipe, and **Export all** gives one
`.zip` with a figure per file, named after it.

```yaml
recipe: {name: XRD}
files: [{match: '*_xrd.*'}]
expect: {x_range: [5, 90]}          # also takes headerless files in 2θ
axis: {x: {label: '2θ (°)'}}
per_file:                           # what changes for some files
  'sample_07*': {focus: {x: [10, 40]}}
```

`per_file` takes patterns on the file's name; their keys go over the rest
of the recipe, in order. A pattern that starts with `*` is written in
quotes.

### A project: which recipe for which files, without editing them

When the recipes are general (one for DRS, one for XRD, perhaps from a
colleague or from `examples/recipes/en/`), a **project** says which goes
with which files, and the recipes stay as they are. It is the same
project file that names samples ([samples](samples.md)), with `use:`:

```yaml
vispectra: project
project: TiO₂ — three samples by DRS and XRD
use:
  - {recipe: drs_band_gap_tauc.yaml, files: ['*_drs.csv']}
  - {recipe: xrd_tio2.yaml, files: ['*_xrd.csv']}
  - {recipe: drs_band_gap_tauc.yaml, files: [blanks/blank_01.csv], name: Blanks}
  - recipe: {pipeline: [{type: normalize.max}]}   # a recipe written here
    files: ['raman/*.txt']
```

A recipe is found by its path (`recipes/drs.yaml`), or by its name when
only one file has it; the same recipe may serve several groups. The
project's `files` replace the recipe's own. Recipes in the folder that
the project does not name are left out, and said; a file it does not
name is asked about. Drop the project with its recipes and data (or
their `.zip`); on the command line, give them all
([`examples/project/`](../examples/project/tio2_drs_xrd.yaml)).

### One bundle for what went in and what came out

`vispectra run … --zip` (and `zip: true` through MCP) writes one `.zip`:
`in/` the data and recipes as given, `out/` everything written (the
page for the whole work, `report.html`, and each file's report, table
and figure), and `MANIFEST.sha256` with the SHA-256 of every file
(`sha256sum -c MANIFEST.sha256` checks it). In the app, a batch's
**Everything (.zip)** does the same: the files, the treatment as a
recipe, the tables and the record. Ready for Zenodo, a supplementary
file or a colleague.

## Package for sharing

**Configuration → Package for sharing** makes one `.zip` of the figure on
screen: its data files as they were opened, `vispectra.yaml` (the whole
configuration as a recipe, with the name, size and SHA-256 of each data
file), `figure.svg` and a `README.txt` that says how to open it. Dropped
on Vispectra, the `.zip` gives the same figure, and says the files are
the originals.

For Zenodo, "Reserve DOI" before publishing and write it in the dialog:
the recipe gets `source: {doi}` and the README the link that opens the
deposit. Data in a public deposit are public; a license such as CC BY
4.0 lets others reuse them while citing you.

**Many files with their recipes.** The list of files has its own
*Package for sharing* (also in Configuration while the list is open):
every file with its recipe, as a deposit:

- `vispectra.yaml`, a project: which recipe for which file, each file by
  its name, size and SHA-256 (files opened without a recipe get an empty
  one written in the project);
- the recipes, by their own file names;
- the data files;
- `figures/`, each file's figure (SVG);
- `MANIFEST.sha256` (`sha256sum -c MANIFEST.sha256` checks every file)
  and `README.txt`.

Opened again (dropped, or from its DOI), each file goes to its recipe by
name. A project leaves aside, and says, the files it does not name: its
figures, the README and the manifest are not taken for data. The command
line does the same (`run.project.aside`).

**An infographic.** In Infographic mode, *Package for sharing* (next to
*Save folder*) gives its YAML (with `source: {doi}` when given), its data
files, logo and pictures, the poster as SVG, `MANIFEST.sha256` and a
README. Opened again, it makes the same infographic.

## A link and a QR

Put the data and the recipe in a Zenodo deposit, and its link opens the
whole analysis:

```
https://ecast-foundry.github.io/Vispectra/#doi=10.5281/zenodo.1234567
```

About 70 characters, whatever the size of the data: it fits a QR on a
poster. Whoever opens it is asked once ("Download and open"; nothing is
asked of Zenodo before), then Vispectra lists the deposit's files, takes
its recipe, downloads the data it lists (by name, by pattern, or from
inside the deposit's archives), checks each by its SHA-256 and makes the
figure. A deposit with several recipes, or none, comes in whole (each
file to its recipe, as above). `#zenodo=1234567` is the same;
`#url=https://…` opens one file (a `.zip`, a recipe, a data file) from
Zenodo, GitHub (`raw.githubusercontent.com`) or Hugging Face: the only
sites the web page connects to. In the desktop app (installed with its installer),
`vispectra://doi/10.5281/zenodo.1234567` does the same.

With the recipe on screen, the link button on its chip gives the link
and its QR (copy, share, or save the QR in SVG, PDF, EPS, PNG or JPEG
at a size in cm, for the poster). Only Zenodo
DOIs open from a link for now; for others, and for Google Drive or
OneDrive, the recipe waits for the files dropped by hand.

### The recipe in the link itself

Without a deposit, the link can carry the recipe: the treatment, not the
data. Whoever opens it gets the same units, columns, steps and
parameters, and applies them to their own files.

```
https://ecast-foundry.github.io/Vispectra/#r=1;x=nm;y=reflectance_pct;Rf;Km;Tb,transition=indirect
```

- `1` first: the notation's version. A link made today opens the same in
  any later Vispectra; a newer link in an older one says so.
- `x=`, `y=`: `data.x_unit` and `data.y_quantity`; `time_unit=` and
  `conc_unit=` by their own names. `c=0_1_2`: the columns by number (X,
  then the Y's; `c=_1`, only Y). `t=header`: times from the column names.
- Then each step, separated by `;`: the operation's symbol (the one in its
  table, Ctrl+K) or its full id (`optical.tauc`), and after `,` only the
  parameters that differ from the default, by their YAML names. Lists are
  joined with `_` (`range=450_472`), booleans are `yes`/`no`, and a step
  that is off says `enabled=no`.

The symbols are frozen: a new operation gets a new one and none is ever
reused, so an old link never changes meaning. The chip's link button
gives this link when the recipe has no deposit; it says what stays only
in the YAML (titles, axes, focus, highlight, expected values). The DRS
recipe above is 98 characters; a titration with 43 concentrations is
about 1,000, and then the deposit's link is the one to use.

## Checking a recipe

What a recipe says that Vispectra cannot follow is left out and said in the
report, with where it is and, for a typo, what was probably meant:
`graph.fontFamly: Vispectra does not know “fontFamly”; left out. Did you
mean “fontFamily”?`, `pipeline[1].type: there is no operation “Sg”… Did you
mean “smooth.savgol”?`. The rest of the recipe still applies.

Every key, every operation and its parameters, with their limits, are in
[`docs/recipe.schema.json`](recipe.schema.json) (JSON Schema): editors that
read it (VS Code with the YAML extension, for one) complete and check a
recipe as it is written, and assistants can write correct ones from it.

## When a criterion cannot decide

Nothing is guessed in silence (ADR-0107). Each choice made from a
criterion is written in the report. When a criterion matches nothing, or
matches several columns where one is needed, the user is asked, with the
proposed answer already selected:

| Situation | Question | Proposed |
|---|---|---|
| X pattern matches no column | *Which one is X?* (only monotonic columns are offered) | the column guessed by name and shape |
| X pattern matches several monotonic columns | *Which one?* | the first match |
| Y pattern matches nothing | *All informative columns, or only the first?* | all |
| `around: max` and the curves peak farther apart than the window | *One window for all, or the window of one curve?* | one window for all |
| `highlight` matches no series | *Which one?* (or the first and last, or none) | none |
| `expect` does not fit | *Style only, all anyway, or skip?* | style only |

Cancel leaves the file as it was opened.
