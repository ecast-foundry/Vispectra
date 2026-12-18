# Examples

Worked test cases for the Vispectra parser. Each case shows the input,
the output of every pipeline phase, and the resulting columns.

**Status:** implemented. Every case below is reproducible against the
current codebase and is backed by unit tests in `tests/compiler/`. Real
instrument files exercising the same patterns live in `examples/<technique>/instrument/`
and `examples/<technique>/public/`.

## Reference material

- [`rules.md`](rules.md) — the parser rules (R1–R117) these cases illustrate.
- [`architecture.md`](architecture.md) — phase contracts and pipeline.
- `tests/compiler/` — unit tests for each phase.
- `examples/uv-vis/instrument/`, `examples/reflectance/instrument/` — five
  real instrument files (Cary 60, CNNi, L1Ref, FORTH, curvedata) that
  exercise the same patterns at scale.
- `examples/<technique>/public/` — messy files from public datasets; R111
  and R112 came from them. `examples/COVERAGE.md` lists what each one
  exercises.

## 1. Pure American (`200.0,0.5`)

| Phase | Output |
|---|---|
| `02_lexer` | `n,n` (two dot-decimals, one literal comma) |
| `04_canon` | pattern `_,_` |
| `04b_disambiguation` | no hard separator, hasN → R98 applies (comma is separator) |
| `04c_block_canon` | `n,n` |
| `06_parser` | `[200.0, 0.5]` |

## 2. Pure European with hard separator (`200;0,5`)

| Phase | Output |
|---|---|
| `02_lexer` | `z\|z,z` (hard separator detected) |
| `04_canon` | pattern `_,_` |
| `04b_disambiguation` | hasHardSeparator → **R107** applies (all commas decimal) |
| `04c_block_canon` | `z,n` (fused `0,5` becomes a dot-decimal) |
| `06_parser` | `[200, 0.5]` |

## 3. Mixed notation within a row (`800,010376;0,050972525;8.915989893E-4`)

The Cary 60 case. This is the input that drove the R107 fix in `04b`.

| Phase | Output |
|---|---|
| `02_lexer` | `z,z\|z,z\|n` |
| `04b_disambiguation` | hasHardSeparator → **R107** wins over R98 hasN |
| `04c_block_canon` | `n,n,n` |
| `06_parser` | `[800.010376, 0.050972525, 8.915989893e-4]` |

Before the R107 fix, the `hasN` branch fired first and forced `allSep`,
splitting every european cell into two columns (`800` + `010376`).

## 4. Empty slot between commas (`200,,0.5`)

| Phase | Output |
|---|---|
| `02_lexer` | `z,,n` |
| `04c_block_canon` | `n,v,n` |
| `06_parser` | `[200, null, 0.5]` |

`v` represents an explicit empty slot. It propagates as `null` to
`08_codegen` and is never injected as `0` (R100).

## 5. Trailing comma (`200.0,0.5,`)

Policy detected by `01b_trailing_comma` on the central block:

- **preserve** — trailing comma = empty column; the pattern gains a slot
- **trim** — file-level normalization strips the trailing comma
- **none** — no data line ends in comma

With `preserve`:

| Phase | Output |
|---|---|
| `02_lexer` | `n,n,` |
| `04_canon` | pattern `_,_,_` (extra slot appended) |
| `04c_block_canon` | `n,n,v` |
| `06_parser` | `[200.0, 0.5, null]` |

## 6. Sign and exponent fusion (`-9,58E-06`)

The R16 case. Before the fix, R16 required both operands to match
`/^\d+$/`, so `-9` (sign) and `58E-06` (exponent) were both rejected
as `FUSION_UNSAFE`. Every Cary 60 row with this pattern failed.

| Phase | Output |
|---|---|
| `02_lexer` | `z,z` |
| `06_parser` | `Number("-9" + "." + "58E-06") = -9.58e-6` |

R16 now reads: a `dec` fusion is valid iff `Number(left + '.' + right)`
returns a finite number. `Number` is strict, so `-1.-5`, `1e5.2`,
`1.2.5`, `1.+2` are still rejected as `NaN`.

## 7. Truly ambiguous block (`1,0,1` / `1,1,0` / `0,1,1`)

| Phase | Output |
|---|---|
| `02_lexer` | `z,z,z` (every row) |
| `04b_disambiguation` | no `n`, no hard separator → **ambiguous** (R98) |
| — | multiple valid resolutions (`dec,sep`, `sep,dec`, `sep,sep`) |
| `main.js` | status `needs_disambiguation` |
| UI | user picks a resolution via the interactive modal |

R74 makes this the default behavior: when ambiguity persists, Vispectra
degrades to user intervention. It never guesses silently (R70).

## 8. Comma and blank between columns (`9.995e+3, 5.292e+1, -9.976e+0`)

CHI potentiostats write this. Before R111 each blank after a comma was a
second separator, so every other column came out empty and the header
names landed one column off.

| Phase | Output |
|---|---|
| `tokenizer` | the blanks after each comma belong to the comma, marked `spaced` |
| `02_lexer` | `n,n,n` (was `n,\|n,\|n`) |
| `04b_disambiguation` | hasN → R98: commas are separators. Spaced commas are separators in any case (R111) |
| `06_parser` | `[9995, 52.92, -9.976]` |

The same rule reads a Rigaku `.asc` body (`35, 39, 24, 30`) as four
columns without asking, although it has only whole numbers: a decimal
comma is followed by digits (R4), never by a blank.

## 9. Digits inside a header name (`Wavelength (nm);Abs Diesel_DE80_1`)

| Phase | Output |
|---|---|
| `tokenizer` | `Diesel_DE80_1` is one word: a digit after a letter or `_` does not start a number (R112) |
| `02_lexer` | empty structure (was `z\|z`, the same canon as the data `z\|n`) |
| `04_canon` | the header is not part of the data body |
| `main.js` | the header goes to the preamble; the first X is 400, not 80 |

## 10. Dates and times in the first column (`2026-12-17 20:00:00,98.00,25.05`)

A data logger, a photoreactor's lamp log, a long in-situ run. Before
phase 01 (`compiler/dates.js`) each first cell that is a date or a time
becomes a number: seconds of wall-clock time counted as UTC.

| Step | Output |
|---|---|
| `dates.js` | `2026-12-17 20:00:00,98.00` → `1797537600.0,98.00` (a whole number with commas between cells gets `.0`, so `…,25` is never one decimal number) |
| `dates.js` | `09.03.2026;08:00:00;21,5` → `1773043200;21,5`: the date and the time in two cells joined, and the header's `Datum;Uhrzeit` joined too, so names stay over their columns |
| `dates.js` | day or month first: a day above 12, or points, decide; otherwise day first, said (`DATE_ORDER_ASSUMED`); a zone (`Z`, `+02:00`) gives the instant in UTC; a time alone past midnight adds a day |
| `main.js` | `datetime: { kind, form, order, zone }` beside the columns; the X axis puts its ticks on calendar steps (`plot/timeTicks.js`) |

Only a column of them is taken (three rows or more, followed by
numbers): a preamble line such as `Date: 2026-12-17` stays as it is. A
comma after the seconds is a separator, not a decimal one (`10:00:00,25`
is the time, then 25).

## Cross-references

| Case | Rule | Test | Fixture |
|---|---|---|---|
| American | R1–R6 | `tokenizer.test.js` | — |
| European + `\|` | R107 | `04b_disambiguation.test.js` | `CNNi.csv` |
| Mixed notation | R107 + R16 | `06_parser.test.js` | `cary60_*.csv` |
| Empty slot | R100 | `06_parser.test.js` | — |
| Trailing comma | 01b policy | `01b_trailing_comma.test.js` | `CNNi.csv` |
| Sign + exponent | R16 | `06_parser.test.js` | `cary60_*.csv` |
| Ambiguous block | R70, R74, R98 | `04b_disambiguation.test.js` | — |
| Comma and blank | R12, R111 | `tokenizer.test.js`, `04b_disambiguation.test.js` | `electrochemistry/public/chi660e_eis_NiOH2.txt`, `xrd/public/rigaku_miniflex_CdO_In2O3.asc` |
| Digits in a name | R112 | `tokenizer.test.js`, `04b_disambiguation.test.js` | `uv-vis/public/diesel_DE80_digits_in_header.csv` |
| Dates and times | `dates.js` | `compiler/dates.test.js`, `plot/timeTicks.test.js` | `edge-cases/synthetic/photoreactor_log.csv`, `logger_day_first.csv` |

Every case has its own unit tests.

