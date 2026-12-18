# Vispectra Rules

The grammar rules the compiler (`src/compiler/`, orchestrated by
`src/main.js`) follows to read a text table. Checked against the code on
2026-12-17: a rule marked **not implemented** is a design idea the code
does not carry out, kept for its number; everything else is what the
code does, with its test in `tests/main.test.js` or `tests/compiler/`.

| Mark | Meaning |
|---|---|
| (none) | Implemented as written. |
| **Changed** | Implemented, but differently from the first wording; the current behaviour is stated. |
| **Not implemented** | No code does it. Kept so the number is not reused. |

## 1. Tokens and numbers

- **R1.** Every numeric token is parsed as a real number. No distinction between "integer" and "decimal" as separate types.
- **R2.** Syntax of `token_n`: `[+-]? digits ( '.' digits? )? ( [eE] [+-]? digits )?`
- **R3.** Syntax of `token_c`: `[+-]? digits ( ',' digits? )? ( [eE] [+-]? digits )?`
- **R4.** `token_c` consumes the comma only if it is followed by digits.
- **R5.** The dot is always decimal, never a column separator.
- **R6.** Scientific notation is treated as an indivisible unit.

## 2. Two-Level Canonical Model

- **R96.** The literal canon (`n`, `z`, `v`, `,`, `|`) does not interpret commas. The comma is a structural character, not a decimal or column separator at this level.
- **R100.** `v` represents an explicit empty slot and is propagated as `null` to `08_codegen`. It is never injected as `0`. **Changed:** until R116 the lexer never wrote `v` (empty slots only came from runs of commas and from 04c); now it writes it for an empty cell between tabs or semicolons.
- **R101.** The abstract canon (`n`, `z`, `i`, `v`) is built **after** disambiguation. It encodes the nature of each column, not of each row.
- **R102.** Individual gaps (`v` in some rows but not others) do not change the column type. They are reported as `completeness` (and `COLUMN_GAPS`).
- **R103.** Mix of `n` and `z` in the same column → type `i` + `MIXED_NOTATION` diagnostic (info).

## 3. Lexer rules (literal transcription)

- **R7.** The lexer transcribes a line into `n`, `z`, `v`, `,`, `|`. It does not interpret commas. (`v` only since R116.)
- **R8.** Numbers are consumed atomically: sign, mantissa, optional exponent.
- **R9.** `.5` (leading dot followed by digit) is a number.
- **R10.** An incomplete exponent (`1e`, `1e+`) is not consumed as part of the number; the `e` falls back to a separator (it is a letter).
- **R11.** Runs of commas are preserved. They are not collapsed.
- **R12.** Gaps between values with no adjacent comma emit `|` (hard separator). Blanks right after a comma belong to the comma: `1.5, 2.0` is `n,n`, not `n,|n`. Blanks between two commas (`1, ,2`) stay a gap: they are an empty slot.
- **R13.** Leading and trailing hard separators are ignored, and so are commas before the first number (but see R119: with no label before them, they are empty cells). The parser drops the same tokens as the lexer, so a row that starts with a label (`p0A1,4.0,3.9`) or an empty cell (`,1,2`) reads like the others.
- **R112.** Digits inside a word are part of the word. A digit right after a letter or `_` does not start a number, nor does any digit or dot that follows it in the same word: `Abs Diesel_DE80_1`, `p0A1`, `H2O` and `Column_0` are text. Before this rule, a header such as `Wavelength (nm);Abs Diesel_DE80_1` read as the data row `80;1`. Numbers followed by letters (`250nm`) are still out of scope (R87).

## 4. Comma semantics

- **R14.** The comma has no intrinsic meaning in the literal canon. It becomes a decimal separator (`dec`) or a column separator (`sep`) only after a resolution is applied in `04b`.
- **R15.** For a block with `k` commas, `2^k` combinations of `dec`/`sep` are candidates. A candidate is valid only if it is structurally compatible with every row of the block.
- **R16.** A `dec` fusion is valid only if both operands are `/^\d+$/` (no signs, no exponents). Otherwise the row fails with `FUSION_UNSAFE`.
    > **Rationale for R16 (v0.1.1).** Once `04b_disambiguation` has closed the plan with a `dec` role for a comma, the parser has nothing left to guess: the question is not *"is this comma decimal or separator?"* (already answered by R107, R98, or the user in the modal), but *"given that it is decimal, does the concatenation form a valid number?"*. The historical `/^\d+$/` restriction was over-conservative: it rejected `-9,58E-06`, a token no reader would call ambiguous. `Number(...)` is the minimal, principled filter that mirrors what a reader does when parsing the fused text mentally. No heuristic is introduced; a plan-level decision is validated against the token syntax. 

- **R17.** All rows in a block must yield the same number of columns under the chosen resolution. Otherwise `BLOCK_COUNT_MISMATCH` (04c).

## 5. Prohibitions

- **R44.** **Not implemented.** `in`, `cn`, `ci`, `ic` were to be an immediate error in `04_canon` and `07_semantics`; no code checks them (`i` exists only as a column type in 04c, never in a row).
- **R45.** Between two value symbols there is always at least one separator: true by construction (the tokenizer ends a number where a separator starts), not checked.
- **R46.** **Changed.** A comma count varying between lines is not an error: lines are grouped into blocks by their pattern (04_canon), and each block is read on its own (R109, R115, R116).
- **R62.** **Changed.** As R46: within a block the comma count cannot vary, because the block is defined by its pattern.
- **R63.** A line that does not fit its block's plan fails (`06_parser`, `07_semantics`) and is counted in `failedRows`.

## 6. Disambiguation rules

- **R97.** The parity heuristic lives only in `04b_disambiguation` as a default resolution.
- **R98.** A block is ambiguous if it contains at least one `z`, at least one comma, and no `n` in its rows.
- **R99.** Resolutions are grouped by comma pattern, not by full canon.
- **R110.** When the nearest non-empty line above an ambiguous block splits on commas into *k* names (no numbers), and exactly one resolution yields *k* columns, that resolution is the default instead of parity. `Channel,Counts` above `1,1022` proposes two columns. The block stays ambiguous: the user is still asked (R74); only the preselected answer changes.
- **R111.** A comma followed by blanks separates columns. A decimal comma is followed by digits (R4), so `35, 39, 24, 30` is four columns and is not asked about. In `1,5, 2,3` the middle comma separates; the other two are still asked about, with `1.5` and `2.3` proposed (R97). One spaced comma in any row of a block fixes that comma for the whole block.
- **R113.** When the parity reading (R97) of an ambiguous block leaves a single column, and reading every comma as a separator makes the first column whole numbers on a constant step against the line number (an x grid: `100`, `101`, `102`… or channels `1`, `2`, `3`…) while another column varies, that reading is the default. `100,8922` with no header proposes two columns, 100 and 8922: one value per line does not go up by the same whole step on every line. A column of decimal commas such as `0,5123` keeps parity (its whole part does not step). The block stays ambiguous: the user is still asked (R74); R110, when it applies, comes first.
- **R70.** Do not guess silently.
- **R71.** If notations are mixed → said (`MIXED_NOTATION`, info, per column).
- **R72.** **Not implemented** as two modes. There is one behaviour: parse, flag each problem, and set `status` from the share of failed rows (`ok`, `partial` up to 20 %, `failed` beyond; `maxFailureRatio`).
- **R73.** If ambiguity persists → error or ask the user.
- **R74.** Degradation to user intervention is the **default behavior**.

## 7. Parser rules (plan-driven)

- **R48.** The `plan` tells the parser what to look for and in what order.
- **R49.** `_` → consume one number token.
- **R50.** `v` → consume one gap token; verify no number is present.
- **R51.** `,` with role `sep` → consume one comma token; finalize the pending slot.
- **R52.** `,` with role `dec` → consume one comma token and the following number; fuse both.
- **R53.** `|` → consume one hard separator token; finalize the pending slot.
- **R54.** Trailing gaps are tolerated. Trailing numbers or commas → `EXTRA_TOKENS`.
- **R55.** The column index advances only when a value is produced.
- **R56.** Each canon symbol consumes exactly one token, one separator, or nothing.

## 8. Sampling, expansion, and fixation

- **R75.** The central block is `[round(n/3), round(2n/3))`, at least one line.
- **R75b.** When fewer than half of the central block's lines read as data (two or more numbers, more numbers than words), the centre moves to the middle third of the longest run of such lines, if it has three or more. Before (until 2026-12-17) the run had to be twenty lines of numbers only, so fifteen rows under a long report read the report as data.
- **R76.** **Changed.** No special case for `n < 3`: the block is at least one line.
- **R77.** **Changed.** Every line of the central block is sampled (in a random order, R79); there is no smaller sample.
- **R78.** Canon fixation occurs **after** generalization and expansion.
- **R79.** The sampling `rng` is injectable.

## 9. Center-out expansion

- **R89.** The tentative canon is built from the central third's lines.
- **R90.** The canon expands from the center outward.
- **R91.** Expansion uses `lex` to obtain each line's structure.
- **R92.** The data body is the contiguous region `[start, end)` where a sampled pattern holds, crossing up to two rows of numbers only with another shape (a cell missing) when the data go on after them.
- **R93.** **Not implemented.** No `CENTRAL_DIVERGENCE`: the central lines are grouped by pattern, and the most frequent decides; `HETEROGENEOUS_STRUCTURES` (warn) says when every sampled line differs.
- **R94.** **Not implemented.** No `BODY_LIMITATION`.
- **R95.** **Changed.** The start is moved up first, then the end down; the result is the same region.

## 10. Hard Separators and Garbage Filtering (v5.6)

- **R106.** The lexer must distinguish between a literal comma (`,`) and a hard column separator (`|`), which includes semicolons, spaces, and tabs.
- **R107.** If a block pattern contains a hard separator (`|`), all commas within that block are **decimal separators by definition** (`dec`). No parity enumeration is needed.
- **R108.** If a block consists solely of text (no numbers), it is classified as a metadata block and discarded.
- **R109.** The orchestrator identifies the *dominant* block: the one with the most instances (rows), breaking ties by column count. If the dominant block's width equals `maxNumColumns`, smaller blocks are classified as garbage and ignored (their rows are null-padded). Otherwise, all blocks are merged (safety guard: a wide metadata header must not discard a narrow but real data block). The tiebreaker is required for synthetic cases with equal row counts and different widths; without it, the last-iterated block wins and the filter silently disables.

## 11. Rows that end early, empty cells, thousands (2026-12-17)

Found by a reader: each gave wrong numbers with `status: ok` and no word.

- **R114.** A comma between a whole number of 1–3 digits (not starting with 0; or three digits right after another such comma) and a group of exactly three digits, in every row of a block with hard separators, may be a **thousands separator** (role `thou`: `1,200` → 1200; `1,234.5` → 1234.5). When the decimal comma (R107) also fits, the block is asked about (R74), with thousands proposed if the block has a decimal point (`400.5\t1,200`) and the decimal comma otherwise (`THOUSANDS_OR_DECIMAL`, warn). When only thousands fits (`1,234,567`), it is read so and said (`THOUSANDS_READ`). A recipe's `data.commas` (`decimal`, `thousands`, `separator`) answers the question in advance.
- **R115.** A row whose pattern is the start of the main block's pattern, ending at a separator (`3,0.3,`, `3\t0.3\t`, `3;0,3;`), with no letters, is read with the main block's plan; the missing cells are `null` (`ROWS_SHORT`, warn). A block with more than half as many rows as the main one is another table, not rows cut short.
- **R116.** Between two numbers, two or more tabs or semicolons with nothing between them, or a written missing value (`--`, `NaN`, `n/a`, `NA`, `null`, `?`), hold empty cells: the tokenizer writes a gap, the lexer `v`. Such rows do not decide the number of columns; they are read cell by cell against the main block (`CELLS_EMPTY`, info). Blanks alone never make a cell (aligned columns), nor does a word (a text cell).
- **R117.** Rows of numbers inside the body that no block reads, or right against it above or below, are said (`ROWS_LEFT_OUT`, warn), and the file is `partial`, never `ok`. Not counted: a lone number (the last of *k* counts per row, read by the layout step) and, above the body, a row of whole numbers that go up (column numbers, the wavelengths of spectra in rows).
- **R118.** A line with two or more words and more words than numbers (`Line 3: parameter value 3, another 4.5 units`, `Scans: 2, slit 1.0 nm`) is prose: it never gives the shape of a row (left out of the sample) nor joins the body. A label or a text cell does not make a row prose (`Sample_A,0.5,0.6`, `1,0.5,Vis,34.2`); written missing values (R116) are not words. A line with no number is never a row, whatever its separators (`Wavelength (nm), Abs` is not `|,|`).
- **R119.** A row that starts with commas and no label (`,,,0.22,0.5`) starts with empty cells: R13 drops leading commas so that a label reads like the others, but with no label they are cells. Such a row is read against the main block cell by cell, its empty cells `null`; and such rows right above or below the body join it (a second table beside the first that starts earlier or ends later). Empty cells between commas (`,,`) stand for any cell. A row cut short with nothing marking its empty cells is left to R115 (it may be another table).

All of R114–R119 are also checked on generated tables (`tests/compiler/generated.test.js`): random tables whose numbers are known, written with every separator, decimal mark, header, footer and empty cell above; a number read is the number written, or the reader says something. Tuned on 400 seeds, then 0 silent errors on 2,000 it had not seen.

## 12. Out of scope

- **R84.** Thousands with a dot and a decimal comma (`1.234,56`). (A thousands comma with a decimal point is R114.)
- **R85.** Literal missing values other than R116's (`>3.0`, `<LOD`), and any outside tabs or semicolons.
- **R86.** Rows split across multiple lines.
- **R87.** Units attached to numbers (`250nm`).
- **R88.** Comments at the end of lines.

## 13. History of the rule groups

| Rule group | Status |
|---|---|
| R1-R6 | Maintained. Numeric tokens. |
| R7-R17 | Maintained (lexer, comma semantics); R18-R43 retired in v5.0. |
| R44-R46 | R44 not implemented; R46 changed (blocks by pattern). |
| R48-R56 | Reformulated. Parser walks a `plan`. |
| R57-R59 | Retired in v5.0. |
| R60-R69 | R62, R63 kept (see §5); the others retired. |
| R70-R74 | Maintained, except R72 (one behaviour, no modes). R74 is the default behavior. |
| R75-R79 | Maintained, R75b added, R76-R77 changed. Sampling. |
| R89-R95 | Maintained, except R93-R94 (not implemented). Center-out expansion. |
| R96-R105 | New in v5.0. Literal canon, block disambiguation, abstract canon. |
| R106-R109 | New in v5.6. Hard separators (`|`), automatic decimal assignment, and smart block filtering/padding in `main.js`. |
| R110 | New. A header that names the columns proposes the default reading of an ambiguous block. |
| R113 | New. An x grid of whole numbers proposes reading the commas as separators when parity would leave one column. |
| R111-R112 | New. A comma followed by blanks is a separator; digits inside a word are text. Found with public instrument files (CHI potentiostat, Rigaku, Cary exports). |
| R114-R119 | New (2026-12-17). Thousands separators asked about; rows that end early and empty cells kept in their columns; rows left out said; prose never a row; leading empty cells. |
