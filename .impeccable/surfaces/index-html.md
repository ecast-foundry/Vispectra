---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface brief: Vispectra workbench (index.html)

- **Scope:** the whole app shell: top bar, Analysis, Figure and Infographic modes, panels, dialogs, empty state, help cards; desktop, tablet and phone.
- **Mode:** Operate.
- **Audience and job:** see PRODUCT.md. Here: drop a messy export, get a correct plot, treat it, export a figure; on a phone, check, adjust and share.
- **Constraints:** vanilla JS, no build; every string in locales EN/ES; the plot stays white paper and WYSIWYG; existing behaviour and tests keep working.
- **Order of work (user):** accessible and responsive base first; then instructive (empty state, help on rest, clear errors); then speed (shortcuts, undo, session restore in IndexedDB with the file, sticky export).
- **Open decisions:** WCAG 2.2 AA as the formal target.

## Direction contract

**THESIS:** Vispectra's treatment is a periodic table of operations: each operation is an element tile in the colour of its family (the stage of work), and a treatment is a row of elements. It refuses the category default of a grey SaaS settings panel with blue buttons and nested cards.

**OWN-WORLD:** Deep ink shell (#14202B) over a cool chart-white ground; neutrals snapped to one nine-step ramp. Five flat family colours own whole tiles: Prepare teal, Clean blue, Scale gold, Measure coral, Series violet, always with ink text. Archivo throughout, wide for the wordmark and tile symbols, tabular figures. Square corners, hairline dividers instead of cards, one 2 px ink focus ring. Icons drawn as one SVG set at one stroke.

**STORY:** The user drops a file and sees a white-paper plot at once; learns the stages from the family legend; adds a step by clicking its tile; sees the chain of element tiles above the plot, each numbered; reads results that stay lit until seen; pauses on any control and a help card explains it; switches to Figure and exports.

**FIRST VIEWPORT:** Ink top bar 64 px: wordmark tile "Vs" + Vispectra, mode tabs Analysis / Figure / Infographic, file status with counts first, gold primary "Open file". Three columns: data list (X axis, Y series with swatch and value) 270 px; centre the step chain of element tiles above the white plot; right the operations table, five family columns, and results below. Empty state: the same table teaches the families, with Open file and example files as the primary action. Phone: plot first, full width; tabs and panels as bottom sheets; thumb rail of actions on the right.

**FORM:** Periodic wall chart, candidate 4 of 7 in the grounded list (lab notebook, journal figure page, divulgation covers, periodic wall chart, TLC plate, reagent labels, literal spectrum); seed:0461fef6bcda81f0. Raised by declined challengers: strict tonal ramp (darkroom record), flat colour owning whole tiles (zoo map), index numbers on every step and panel (record catalog), plot owns the phone viewport with a thumb rail (vertical feed), changed results stay lit until seen (gate board).

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
