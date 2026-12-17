# Designed experiments

> English · [Español](doe.es.md) · [Português](doe.pt.md)

A file can be a **table of runs** instead of spectra: one row per run, one
column per factor (or mixture component) and per response. Vispectra fits
the usual models of a designed experiment to it, with their uncertainty,
and draws the figures that go with them, in the same figure system as
everything else (journal sizes, the checks before export, colour maps).

![A ternary plot of a mixture design](img/en/doe-ternary.webp "Doped TiO₂: the band gap over the feasible blends (contours), the runs as points and the colour bar.")

![A 3D response surface](img/en/doe-surface.webp "A central composite in temperature and time: the fitted band gap as a surface you turn by dragging, with the runs as points.")

## The table and its roles

Open the table (CSV, semicolon or tab separated; a text column, such as
the lamp or the precursor, is kept as a categorical factor). In
**Design of experiments** (More tab), turn on **Analyse as a designed
experiment**: each column gets a role, suggested from the table and yours
to change.

- **Factor**: a process variable with its low and high values. The model
  works in coded units (−1 … +1) and the figures in real ones. A column of
  words is a categorical factor (two levels: −1 and +1).
- **Component**: a mixture component. The components add up to a total
  (1, 100 %); with lower bounds they become L-pseudo-components, so the
  model and the ternary plot use the region that can really be made.
- **Response**: what was measured. A goal (maximize, minimize, a target)
  with its low and high limits makes it count for the best point.

Runs repeated at the same point give the pure error and the lack-of-fit
test.

## Models and numbers

| Model | Terms |
|---|---|
| Linear | b₀ + Σ bᵢxᵢ |
| Two-factor interactions | + Σ bᵢⱼxᵢxⱼ |
| Quadratic | + Σ bᵢᵢxᵢ² |
| Scheffé linear, quadratic, special cubic, cubic | mixtures, no intercept |

For each response: every coefficient with its standard error, t and p;
the ANOVA (model, residual, lack of fit and pure error when there are
repeats); R², adjusted R², predicted R² (PRESS); s. **Drop terms** removes,
one at a time, the term with the largest p above 0.05 or 0.1, keeping the
model hierarchical (an interaction keeps its main effects). A model with
as many terms as runs leaves no error: its effects are judged by Lenth's
method. The numbers were checked against Montgomery's worked examples (the
2⁴ filtration rate, the central composite of a chemical yield) and
Cornell's yarn elongation mixture.

With goals, the **best point** is found by desirability (Derringer and
Suich): each response mapped to 0 … 1 by its goal, and their geometric
mean D, searched over the region (inside the bounds of a mixture).

## A mixture under process conditions

Components and factors can go together: a blend made at several
calcination temperatures, tested at several pH. The model then crosses
the Scheffé model with a process model (*Process model*: linear,
interactions, quadratic) in one of two ways (*Crossed with the mixture*):

- **KCV** (Kowalski, Cornell & Vining, Technometrics 44 (2002) 72–79):
  the Scheffé model, each component's blending times each factor
  (xᵢ·zₖ), and the factors' own interactions and squares. Few terms: the
  usual choice.
- **Full**: every mixture term times every process term (Cornell,
  *Experiments with Mixtures*, ch. 7). It needs many runs.

The components' own terms are never dropped (they carry the intercept).
The best point is searched over the blend and the conditions together.
The ternary plot and the 3D surface show the blend at fixed conditions
(the best point's, or those given in `fixed`), with the runs made at
those conditions; the contour map shows two factors at a fixed blend; the
Pareto chart leaves out the components' own terms, whose t means
nothing. Checked on `examples/doe/blend_process.csv` (a simplex-centroid
× 2², from a known model): the coefficients and their standard errors
match an independent least-squares fit.

```yaml
design:
  components: {TiO2: [0, 1], ZnO: [0, 1], C3N4: [0, 1]}
  factors: {'Calcination (°C)': [400, 500], pH: [5, 9]}
  model: scheffe_quadratic
  process_model: interactions
  crossing: kcv
```

## Figures

The figure of the design replaces the X–Y one; choose it in the panel:

- **Contour map**: two factors, the others fixed (said under the plot),
  filled bands with labelled lines, the runs, a colour bar with ticks.
- **Ternary plot**: three components in L-pseudo-components, with real
  proportions on the edges; what the bounds leave out in grey.
- **3D surface**: the fitted surface with the runs and their residual
  stems. Drag on it to turn it; double click goes back. The angle is
  saved with the recipe; a fixed angle can hide part of a surface, so
  give the contour map too.
- **Pareto chart** of |t| (or |effect| / PSE) with the 5 % line, and the
  **half-normal plot** of the effects of a two-level design.
- **Main effects**, **interaction** of two factors, **Cox trace** of a
  mixture, **predicted against observed**.
- **Where every goal is met**: the region where each response is
  acceptable, shaded, the limit of each response, and the best point.

## Writing a design

**Write a design** in the same panel needs no file: the factors (name,
low, high per line) or components (name, min, max), the kind, and the
responses to leave as empty columns. It gives a run sheet in random order
(a seed, so it can be written again):

- full factorial 2ᵏ and 3ᵏ; fractional 2ᵏ⁻ᵖ with the usual generators, its
  resolution said;
- central composite (rotatable) and Box–Behnken (3 to 5 factors), with
  centre points;
- simplex-lattice {q, m}, simplex-centroid, and extreme vertices of a
  bounded mixture (with the centres of its edges and the centroid);
- **D-optimal**, for any number of runs and an irregular region: the
  runs that make det(XᵀX) of the chosen model largest, picked from a grid
  of candidates (process factors) or from the vertices, edge points,
  centroid and check blends of a bounded mixture, by exchange (Fedorov),
  from several seeded starts. Constraints in real units, one per line
  (`Temperature + 50*Time <= 800`), keep runs where they all hold. Its
  D-efficiency against an orthogonal design is said. Checked: a half
  fraction, the full factorial and the simplex-lattice {3, 2} come out
  where they are optimal, and a 6-run quadratic matches the best of all
  593 775 choices.

## Taguchi: orthogonal arrays and S/N

Many laboratories plan with **Taguchi's orthogonal arrays** (L4, L8, L9,
L12, L16, L18, L27) and judge with his **signal-to-noise ratio** (S/N, in
dB). Vispectra writes and reads them as they are printed, and says what
they cannot tell.

**Writing one:** *Write a design* → *Taguchi (orthogonal array)*. Pick
the array or let it choose the smallest for your factors (2 or 3
levels); the number field is the repeats per run (2 or more to measure
the spread: the sheet gets "Yield 1", "Yield 2"… columns). The factors go
on the columns that confound least, not just the first ones: four factors
in an L8 take columns 1, 2, 4, 7 (resolution IV), where 1–4 would put
the third factor on the A×B interaction. It says which interactions fall
on which free column.

**Reading one:** mark the repeats as responses (columns "Yield 1",
"Yield 2"… become one response with its replicates) and choose
*Taguchi S/N*: larger is better, smaller is better, nominal is best, or
from each response's goal. For each response:

- per run its mean, s and S/N; per factor the mean S/N at each level,
  its delta and rank, and the best level;
- the additive prediction at the best levels;
- the **dual response**: the mean and ln s, each with its own main-effects
  model, which tell which factors move the response and which its spread
  (S/N folds both into one number);
- the figure *S/N by level*: one panel per factor, the grand mean dashed,
  the best level marked.

**And the better way.** Under the results, *What this design cannot tell*
lists, for any design (Taguchi or not), what to watch:

- interactions that fall on other factors' columns (resolution III; in
  an L9 with four factors every two-factor interaction does), and how to
  separate them;
- a non-regular array (L12, L18): interactions spread thinly everywhere;
- one factor at a time; a mixture taken as independent factors; no centre
  points; no repeated runs; a model that uses every run;
- the additive S/N prediction assumes no interactions: confirm it;
- the best levels are among those tried: a response surface (central
  composite, Box–Behnken) around them finds the optimum between levels.

The writer gives the same advice before the runs are made: a 3ᵏ that a
Box–Behnken does with far fewer runs, a 2ᵏ whose half fraction is enough,
centre points to add.

Example: [`taguchi_l9.csv`](../examples/doe/taguchi_l9.csv) with
[`doe_taguchi_l9.yaml`](../examples/recipes/en/doe_taguchi_l9.yaml): an L9
of a photocatalyst's synthesis, three repeats per run. The S/N picks the
levels; ln s finds that pH makes the result noisier; the advice says the
temperature × time interaction is hidden on the dopant and pH columns.

## Responses from the spectra

A response can come from the spectra treated in the same run: the table
names each run's file in a column, and `from` names the result field
(`Eg`, `k`, `area`). With a recipe for the spectra and one for the table,
the command line treats the spectra first and fills the response, saying
for each run which file, field and step it came from (`design.filled` in
`run.json`):

```yaml
design:
  factors: {Load: [1, 4]}
  responses: {Area: {from: area, file_column: File}}
```

## In a recipe

```yaml
vispectra: 1
design:
  components: {TiO2: [0.6, 1], N: [0, 0.2], C: [0, 0.2]}
  total: 1
  responses:
    Eg: {goal: minimize, low: 2.95, high: 3.10}
    k: {goal: maximize}
  model: scheffe_quadratic
  reduce: 0.1
  figure: {kind: ternary, response: Eg}
```

Factors: `{Temperature: [400, 600], Lamp: [Vis, UV]}`. Figures: `contour`,
`ternary`, `surface3d` (with `azimuth`, `elevation`), `pareto`,
`halfnormal`, `effects`, `interaction` (`axes`), `trace`, `predicted`,
`overlay`; `fixed` gives the value of what is not drawn. The command line
writes the numbers to `run.json` (`design`) and `results.csv`, a Markdown
summary with the coefficients and the ANOVA, and the figure:

```
vispectra run examples/recipes/en/doe_doping_mixture.yaml examples/doe/doping_mixture.csv --out out
```

Examples: `examples/doe/` (made by `examples/tools/generate_doe.mjs`,
with known models) and their recipes `doe_*.yaml`.
