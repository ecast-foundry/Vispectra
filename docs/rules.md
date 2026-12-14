# Vispectra Rules

## 1. Tokens and numbers

- **R1.** Every numeric token is parsed as a real number. No distinction between "integer" and "decimal" as separate types.
- **R2.** Syntax of `token_n`: `[+-]? digits ( '.' digits? )? ( [eE] [+-]? digits )?`
- **R3.** Syntax of `token_c`: `[+-]? digits ( ',' digits? )? ( [eE] [+-]? digits )?`
- **R4.** `token_c` consumes the comma only if it is followed by digits.
- **R5.** The dot is always decimal, never a column separator.
- **R6.** Scientific notation is treated as an indivisible unit.

## 2. Two-Level Canonical Model

- **R96.** The literal canon (`n`, `z`, `v`, `,`, `|`) does not interpret commas. The comma is a structural character, not a decimal or column separator at this level.
- **R100.** `v` represents an explicit empty slot and is propagated as `null` to `08_codegen`. It is never injected as `0`.
- **R101.** The abstract canon (`n`, `z`, `i`, `v`) is built **after** disambiguation. It encodes the nature of each column, not of each row.
- **R102.** Individual gaps (`v` in some rows but not others) do not change the column type. They are reported as `completeness`.
- **R103.** Mix of `n` and `z` in the same column → type `i` + `MIXED_NOTATION` diagnostic (info).

## 3. Lexer rules (literal transcription)

- **R7.** The lexer transcribes a line into `n`, `z`, `v`, `,`, `|`. It does not interpret commas.
- **R8.** Numbers are consumed atomically: sign, mantissa, optional exponent.
- **R9.** `.5` (leading dot followed by digit) is a number.
- **R10.** An incomplete exponent (`1e`, `1e+`) is not consumed as part of the number; the `e` falls back to a gap.
- **R11.** Runs of commas are preserved. They are not collapsed.
- **R12.** Gaps between values with no adjacent comma emit `|` (hard separator). Blanks right after a comma belong to the comma: `1.5, 2.0` is `n,n`, not `n,|n`. Blanks between two commas (`1, ,2`) stay a gap: they are an empty slot.
- **R13.** Leading and trailing hard separators are ignored, and so are commas before the first number. The parser drops the same tokens as the lexer, so a row that starts with a label (`p0A1,4.0,3.9`) or an empty cell (`,1,2`) reads like the others.
- **R112.** Digits inside a word are part of the word. A digit right after a letter or `_` does not start a number, nor does any digit or dot that follows it in the same word: `Abs Diesel_DE80_1`, `p0A1`, `H2O` and `Column_0` are text. Before this rule, a header such as `Wavelength (nm);Abs Diesel_DE80_1` read as the data row `80;1`. Numbers followed by letters (`250nm`) are still out of scope (R87).

## 4. Comma semantics

- **R14.** The comma has no intrinsic meaning in the literal canon. It becomes a decimal separator (`dec`) or a column separator (`sep`) only after a resolution is applied in `04b`.
- **R15.** For a block with `k` commas, `2^k` combinations of `dec`/`sep` are candidates. A candidate is valid only if it is structurally compatible with every row of the block.
- **R16.** A `dec` fusion is valid only if both operands are `/^\d+$/` (no signs, no exponents). Otherwise the row fails with `FUSION_UNSAFE`.
    > **Rationale for R16 (v0.1.1).** Once `04b_disambiguation` has closed the plan with a `dec` role for a comma, the parser has nothing left to guess: the question is not *"is this comma decimal or separator?"* (already answered by R107, R98, or the user in the modal), but *"given that it is decimal, does the concatenation form a valid number?"*. The historical `/^\d+$/` restriction was over-conservative: it rejected `-9,58E-06`, a token no reader would call ambiguous. `Number(...)` is the minimal, principled filter that mirrors what a reader does when parsing the fused text mentally. No heuristic is introduced; a plan-level decision is validated against the token syntax. 

- **R17.** All rows in a block must yield the same number of columns under the chosen resolution. Otherwise `BLOCK_COUNT_MISMATCH`.

## 5. Prohibitions

- **R44.** `in`, `cn`, `ci`, `ic` → immediate error (structural prohibition). Detected in canon inference (`04_canon`) and at the line level (`07_semantics`).
- **R45.** Between two value symbols (`n`, `z`, `i`), there must always be at least one separator.
- **R46.** Comma count varying between lines → error.
- **R62.** Error if the comma count varies between lines in the same block.
- **R63.** Error if the canon is not satisfied on a line.

## 6. Disambiguation rules

- **R97.** The parity heuristic lives only in `04b_disambiguation` as a default resolution.
- **R98.** A block is ambiguous if it contains at least one `z`, at least one comma, and no `n` in its rows.
- **R99.** Resolutions are grouped by comma pattern, not by full canon.
- **R110.** When the nearest non-empty line above an ambiguous block splits on commas into *k* names (no numbers), and exactly one resolution yields *k* columns, that resolution is the default instead of parity. `Channel,Counts` above `1,1022` proposes two columns. The block stays ambiguous: the user is still asked (R74); only the preselected answer changes.
- **R111.** A comma followed by blanks separates columns. A decimal comma is followed by digits (R4), so `35, 39, 24, 30` is four columns and is not asked about. In `1,5, 2,3` the middle comma separates; the other two are still asked about, with `1.5` and `2.3` proposed (R97). One spaced comma in any row of a block fixes that comma for the whole block.
- **R113.** When the parity reading (R97) of an ambiguous block leaves a single column, and reading every comma as a separator makes the first column whole numbers on a constant step against the line number (an x grid: `100`, `101`, `102`… or channels `1`, `2`, `3`…) while another column varies, that reading is the default. `100,8922` with no header proposes two columns, 100 and 8922: one value per line does not go up by the same whole step on every line. A column of decimal commas such as `0,5123` keeps parity (its whole part does not step). The block stays ambiguous: the user is still asked (R74); R110, when it applies, comes first.
- **R70.** Do not guess silently.
- **R71.** If notations are mixed → warn.
- **R72.** Strict mode (abort) and permissive mode (parse, flag).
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

- **R75.** `terciolines = numlines / 3`, rounded up.
- **R76.** If `numlines < 3` → `terciolines = numlines`.
- **R77.** Random sampling of `terciolines` lines within the central third.
- **R78.** Canon fixation occurs **after** generalization and expansion.
- **R79.** The sampling `rng` is injectable.

## 9. Center-out expansion

- **R89.** The tentative canon is built from the central third's lines.
- **R90.** The canon expands from the center outward.
- **R91.** Expansion uses `lex` to obtain each line's structure.
- **R92.** The data body is the contiguous region `[start, end]` where the canon holds.
- **R93.** Canon failures in the central third are errors (`CENTRAL_DIVERGENCE`).
- **R94.** If the resulting data body is too small, `BODY_LIMITATION` (warn) is emitted.
- **R95.** Expansion bounds advance symmetrically.

## 10. Hard Separators and Garbage Filtering (v5.6)

- **R106.** The lexer must distinguish between a literal comma (`,`) and a hard column separator (`|`), which includes semicolons, spaces, and tabs.
- **R107.** If a block pattern contains a hard separator (`|`), all commas within that block are **decimal separators by definition** (`dec`). No parity enumeration is needed.
- **R108.** If a block consists solely of text (no numbers), it is classified as a metadata block and discarded.
- **R109.** The orchestrator identifies the *dominant* block: the one with the most instances (rows), breaking ties by column count. If the dominant block's width equals `maxNumColumns`, smaller blocks are classified as garbage and ignored (their rows are null-padded). Otherwise, all blocks are merged (safety guard: a wide metadata header must not discard a narrow but real data block). The tiebreaker is required for synthetic cases with equal row counts and different widths; without it, the last-iterated block wins and the filter silently disables.

## 11. Out of scope

- **R84.** Thousands notation (`1.234,56`).
- **R85.** Literal missing values (`NaN`, `---`, `>3.0`).
- **R86.** Rows split across multiple lines.
- **R87.** Units attached to numbers (`250nm`).
- **R88.** Comments at the end of lines.

## 12. Applied corrections (v5.6 summary)

| Rule group | Status |
|---|---|
| R1-R6 | Maintained. Numeric tokens. |
| R7-R43 | Retired in v5.0. |
| R44-R46 | Maintained. Structural prohibitions. |
| R48-R56 | Reformulated. Parser walks a `plan`. |
| R57-R59 | Retired in v5.0. |
| R60-R69 | Maintained. Diagnostics. |
| R70-R74 | Maintained. R74 is now the default behavior. |
| R75-R79 | Maintained. Sampling. |
| R89-R95 | Maintained. Center-out expansion. |
| R96-R105 | New in v5.0. Literal canon, block disambiguation, abstract canon. |
| R106-R109 | New in v5.6. Hard separators (`|`), automatic decimal assignment, and smart block filtering/padding in `main.js`. |
| R110 | New. A header that names the columns proposes the default reading of an ambiguous block. |
| R113 | New. An x grid of whole numbers proposes reading the commas as separators when parity would leave one column. |
| R111-R112 | New. A comma followed by blanks is a separator; digits inside a word are text. Found with public instrument files (CHI potentiostat, Rigaku, Cary exports). |
