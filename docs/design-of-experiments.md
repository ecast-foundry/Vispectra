# Design of experiments and mixtures: a proposal

> **Status (2026-12-17): built.** Everything below, mixtures under
> process conditions included (KCV and fully crossed models), is in the
> app and the command line; how to use it: [doe.md](doe.md). This page
> stays as the reasoning behind it.

Status: **proposed, for later** (2026-12-17). Nothing here is built yet.
It records what to build so that the pieces already made (recipes,
projects, colour by a value, the figure checks) are reused and not
redone.

## Why in Vispectra

Many spectra are measured to choose a recipe of the sample, not just to
describe one: how much dopant, how long the calcination, which ratio of
three precursors. The answer per sample is already a number Vispectra
computes (a band gap, an absorbance at a peak, a rate constant, a
degradation in %). What is missing is the step after: put those numbers
against the factors that made each sample, fit a model, and show where the
best region is.

## 1. Input: a table of runs

One row per run (sample), one column per factor, one column per response.

- **Factors** are continuous (temperature, time, dose) or categorical (the
  precursor, the lamp). Each has its range; the model works in coded units
  (−1 … +1), and the figures in real ones.
- **Mixture components** add to a total (1, 100 %, or a mass). With lower
  bounds they are turned into pseudo-components, so the design and the
  ternary plot use the region that can really be made.
- **Responses** are typed in, read from a column, or **come from the
  spectra**: a project (`vispectra: project`) applies a recipe to each
  run's file, and its result (`Eg`, `k`, a peak area) fills the column.
  The table says, per cell, which file and step it came from.
- **Replicates** (the same row more than once) are kept apart: they give
  the pure error and the lack-of-fit test.

The table is a CSV or a sheet, and the roles (factor, component, response)
are given in the column panel, as X and Y are today.

## 2. Designs Vispectra can write before the experiment

A run sheet in random order, with blank response columns, to print or
save:

| Kind | Designs |
|---|---|
| Screening and factorial | Full factorial 2ᵏ and 3ᵏ; fractional 2ᵏ⁻ᵖ with its resolution and aliases; centre points |
| Response surface | Central composite (face-centred, rotatable, inscribed); Box–Behnken |
| Mixture | Simplex-lattice {q, m}; simplex-centroid; augmented (axial points and centroid); extreme vertices for bounded components |
| Mixture with process factors | The mixture design crossed with a factorial |

D-optimal designs (for irregular regions and a set number of runs): built
as a search (Fedorov exchange over candidates), see doe.md.

## 3. Models and their numbers

- **Process factors:** linear, with two-factor interactions, quadratic;
  terms chosen by hand or dropped by p-value (hierarchy kept).
- **Mixtures:** Scheffé forms (no intercept): linear, quadratic, special
  cubic, full cubic. With process factors, the crossed model.
- **What is reported**, as every result in Vispectra, with its
  uncertainty: coefficients with standard error, t and p; ANOVA with
  lack-of-fit when there are replicates; R², adjusted R², predicted R²
  (PRESS); residuals against fitted and against run order; the warning
  when a model has as many terms as distinct runs.
- **Several responses:** each its own model; the best region by
  desirability (Derringer and Suich): each response mapped to 0…1 by its
  goal (maximise, minimise, a target), and their geometric mean.
- The fit reuses the least squares already in calibration (weighted,
  with the covariance of the coefficients).

## 4. Figures

All of them in the same figure system (export, journal sizes, the
checks before export, colour by a value):

| Figure | What it answers |
|---|---|
| **Ternary plot** of a three-component mixture: design points, response contours from the model, the bounded region shaded | Where in the mixture the response is best |
| **Contour map** of two factors, the others fixed (said under the plot), with the sequential map and a **colour bar with ticks** | The shape of the response surface |
| **3D surface, rotatable on screen**: the fitted surface over two factors (or over the simplex), with the run points and their residual stems; turned with the mouse or a finger, reset to a standard view | The surface as a whole, while exploring |
| Overlaid contours of several responses, the region meeting all goals shaded | The window that satisfies every response |
| Pareto chart of standardised effects; half-normal plot | Which factors matter (screening) |
| Main-effect and interaction plots | How each factor acts, and whether two act together |
| Cox (or Piepel) trace plot | The effect of each component of a mixture along its direction |
| Predicted against observed; residual plots | Whether the model can be trusted |

The 3D view is drawn as a mesh in SVG (painter's order, shaded by the
same colour map), with no library and no WebGL, so it stays offline and
prints as vector. Its angle, like any other setting, is part of the
recipe. When it is exported, the contour map of the same surface is
offered alongside, because a fixed angle can hide part of the surface.

## 5. As a recipe

A `design:` section names the factors, components and responses, the
model and the figures. Operations in the usual list, with their symbols
in the compact notation:

```yaml
vispectra: 1
design:
  components: {TiO2: [0.6, 1], N: [0, 0.2], C: [0, 0.2]}   # bounds
  total: 1
  responses: {Eg: {from: tauc, goal: minimise}}
  model: scheffe_quadratic
steps:
  - {op: doe.fit}
  - {op: doe.ternary, contours: 8}
  - {op: doe.surface3d, azimuth: 35, elevation: 25}
```

The same in the CLI (`vispectra run design.yaml runs.csv`) and the MCP
server, so a model can be asked to set up and fit a design.

## 6. Order of work

1. The run table, the roles, and the fit of process and Scheffé models
   with their ANOVA (numbers first, checked against textbook examples).
2. The ternary plot and the contour map with a colour bar with ticks.
3. Responses filled from the spectra through a project.
4. Writing designs (factorial, central composite, Box–Behnken,
   simplex-lattice and centroid, extreme vertices).
5. The 3D rotatable surface.
6. Several responses: desirability and overlaid contours.
7. Screening figures (Pareto, half-normal, effects) and trace plots.

Each step is checked against published worked examples (the books below
give the data and the fitted coefficients).

## References

- D. C. Montgomery, *Design and Analysis of Experiments*, Wiley.
- R. H. Myers, D. C. Montgomery, C. M. Anderson-Cook, *Response Surface
  Methodology*, Wiley.
- G. E. P. Box, J. S. Hunter, W. G. Hunter, *Statistics for
  Experimenters*, Wiley, 2005.
- J. A. Cornell, *Experiments with Mixtures*, 3rd ed., Wiley, 2002.
- H. Scheffé, "Experiments with mixtures", *J. R. Stat. Soc. B* 20 (1958)
  344–360.
- G. Derringer, R. Suich, "Simultaneous optimization of several response
  variables", *J. Qual. Technol.* 12 (1980) 214–219.
- R. A. McLean, V. L. Anderson, "Extreme vertices design of mixture
  experiments", *Technometrics* 8 (1966) 447–454.
- NIST/SEMATECH *e-Handbook of Statistical Methods*, chapter 5 (Process
  improvement).
