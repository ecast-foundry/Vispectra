# Annotations

> 🇬🇧 English · [🇪🇸 Español](annotations.es.md)

In *Figure* mode, the **✏️ Annotations** panel adds what people put on a
figure by hand. Annotations are part of the drawing: they are exported
(SVG, PNG, PDF) and go into a [mosaic](mosaic.md).

| Tool | Placed by | Options |
| --- | --- | --- |
| T Text | click | lines, size, colour, bold, italic, alignment |
| ↗ Arrow, ╱ Line | drag | width, stroke, heads (none, end, start, both), head size |
| ⏞ Brace, ⎴ Bracket | drag from one end to the other | depth, side, a label |
| ▭ Rectangle, ◯ Ellipse | drag | stroke, fill and its opacity, behind the data |
| x= Vertical line, y= Horizontal line | click | a label: `λ = {x} nm` |
| 🖼 Picture | choose a file, then drag (a click: its own proportions) | opacity, behind the data |

**Editing.** *✏️ Edit on the figure* (or choosing a tool) turns the
pointer into an editor; zoom and pin are off until *✓ Done editing* or
Esc. Click an annotation to select it, drag it to move it, drag its
square handles to move one end. Shift while dragging: 45° steps. Keys:
Delete removes, arrows nudge (Shift: 10 px), Ctrl+Z undoes, Esc drops
the tool, then the selection, then editing. The panel lists the
annotations and edits the selected one, including its exact coordinates.

**Text.** `^` raises and `_` lowers: `cm^−1`, `TiO_2`, `E_(g)` (in
annotations only; series names keep their underscores). `{x}` and `{y}`
are the annotation's position in data units, so `λ = {x} nm` follows the
line when it is moved.

**Anchoring.** To *the data* (default): the annotation follows zoom and
axis changes, and is cut at the frame like the curves (a text is shown
while its anchor is in view). To *the frame*: it stays at the same place
of the plot area, never cut (a logo, a note). Changing the anchoring of
an annotation keeps it where it is.

**Saving.** Annotations belong to the data they point at: a new file
starts without them. They are saved in the configuration YAML
(`annotations:`), pictures included (as `data:` URLs, up to 3 MB each).

Limit: the PDF uses the standard PDF fonts, which have no Greek letters
or symbols such as ≈ or −; use SVG or PNG for those until fonts are
embedded in the PDF.

Code: `src/plot/annotations.js` (types, geometry, drawing),
`src/plot/annotationEditor.js` (pointer), `src/ui/annotationsPanel.js`
(panel, keys).
