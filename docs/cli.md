# The command line

The same Vispectra, without the browser: a recipe applied to files on
disk, with the results, the warnings and the record of each step
and the figure written to a folder. For many files, for a script, or for an assistant
that works on your computer. Nothing leaves the computer.

It needs [Node.js](https://nodejs.org) 18 or newer and a copy of
Vispectra (the repository, or its release `.zip`). Nothing else is
installed.

```sh
node bin/vispectra.mjs run receta.yaml datos/*.csv
node bin/vispectra.mjs run recetas/ datos/ --out resultados
node bin/vispectra.mjs check receta.yaml
node bin/vispectra.mjs read datos/muestra_01.txt
```

`npm link` in the copy makes it `vispectra run …` everywhere.

## run

Arguments are recipes (`.yaml`) and data files or folders, in any
order. Each file goes to its recipe as in the app: the recipe that names
it in `files:`, else the one whose pattern takes it, else the one whose
`expect.x_range` it fits, else the only recipe given. A file that two
recipes could take is **only read**, and the two are named: give one
recipe, or name the file in a recipe's `files:`.

It writes, in `--out` (default `vispectra-out/`):

| File | What it holds |
| --- | --- |
| `results.csv` | every value, one row per file × series × step × field, with its standard error and unit |
| `run.json` | everything: how each file was read, the columns taken, the notes, the answers taken by default, results, warnings, the record of each step, and the figure's sizes at print size (`figure.checks`: text under 5 pt, lines under 0.25 pt, a journal's range), and for a table of runs (`design:`) its models: `design` (coefficients, ANOVA, R², the best point; see [doe.md](doe.md)) |
| `<file>.html` | the report, to read or print to PDF: the figure, the file and its SHA-256, how it was read, the steps, every result with its error and method, the warnings, where each method comes from, and the recipe |
| `<file>.report.json` | the same report for programs: every number with its error, unit and method, and the record of each step |
| `<file>.md` | the same as Markdown, as **Results → Copy summary** in the app |
| `<file>.treated.csv` | the treated data: X and each series |
| `<file>.svg` | the figure, as the app exports it (named by the recipe's `export.name`, if it has one) |

What the app would ask, the command line answers with the proposed
answer, and says so (**taken by default**): the X column when the
recipe's pattern finds none, Y when nothing matches, a table that needs
turning. A file that does not look like what the recipe was written for
(`expect:`) is **left untreated**; `--force` treats it anyway.

The figure is drawn by the app's own code, on a small SVG of its own,
with the text measured from the fonts Vispectra carries: the same
drawing as the app's export, up to a pixel or two in the width of some
texts. `--no-figure` leaves it out.

With a project (`vispectra: project` and `use:`) among the YAML files,
each recipe it names goes to its files ([how](recipes.md#a-project-which-recipe-for-which-files-without-editing-them)).
`report.html` is the whole work on one page: every file with its recipe,
status and main result, linked to its own report. `--zip` also writes
`<out>.zip`: `in/` the data and recipes, `out/` all of the above, and
`MANIFEST.sha256`.

Options: `--out <folder>`, `--zip`, `--no-figure`, `--json` (everything on the standard output,
for a program), `--force`, `--lang en|es|pt` (default: from `LANG`).

The exit code is 0 when every file was treated without errors, 1 when
some file could not be read or a step refused it, 2 for a wrong command.

## One file, no Node

`node tools/build-exe.mjs` (with [Bun](https://bun.sh) on the PATH, or
`--bun <path>`; only to build) writes to `dist/` one executable per
system, with the runtime, the code and the files it reads (the fonts that
measure text, the operations reference, the recipe keys) inside it:

```sh
vispectra-0.4.2-linux-x64 run recipe.yaml data/*.csv
vispectra-0.4.2-windows-x64.exe run recipe.yaml data\*.csv
vispectra-mcp-0.4.2-windows-x64.exe C:\data
```

The same commands and options as above. Figures, reports and summaries
come out byte for byte as with Node; numbers can differ in the last
digits (around 10⁻¹⁰ relative after many iterations), because Bun computes
`exp` and `pow` with another engine. Checked on Linux, and the Windows
executable under Wine.

## check

Says what in a recipe is not understood (a misspelt key, an unknown
operation, a value out of range), with a suggestion, as the app does.

## read

Says how each file is read: the reader, the separator and decimal mark,
the lines before the data, the rows that could not be read, the lines
left out.

## Not yet

PDF and PNG figures, and pictures inside a figure, need the app; the
command line draws SVG. Infographic YAMLs (`vispectra: infographic`) and
archives (`.zip`) are opened by the app.
