# Annotations

> English · [Español](annotations.es.md) · [Português](annotations.pt.md)

In **Figure** mode, the **Notes** tab adds what is usually drawn by hand on
a figure: a text, an arrow to a peak, a brace over a region, a shaded band,
the line x = 664 nm, a logo or the structures of the molecules. Notes are
part of the drawing: they are exported (SVG, PNG, PDF) and go into a
[mosaic](mosaic.md) or an [infographic](infographic.md).

![A figure with notes](img/en/figure-notes.webp "A text with bold and a formula, a vertical line with its label turned along it, a horizontal line with the label below, an arrow and an italic text.")

## The tools

![The notes panel](img/en/notes-panel.webp "Notes while editing: the tools on top, the anchoring of new ones and the list of those there are; choosing one shows its options below.")

| Tool | Placed with | Options |
| --- | --- | --- |
| Text | a click | several lines, LaTeX-style formatting, size, colour, bold, italic, alignment, turned (any angle), a white outline so it reads over the curves, a box (colour, border) |
| Arrow, Line | a drag | width, dash, heads (none, end, start, both), head size |
| Curved arrow | a drag; the middle handle bends it | heads, full or half head (one electron), bend |
| Brace, Bracket | a drag from one end to the other | depth, side, a label |
| Rectangle, Ellipse | a drag | stroke, fill and its opacity, behind the data, a text inside, rounded corners (rectangle) |
| Vertical line, Horizontal line | a click | a label (`λ = {x} nm`) that moves along, changes side, stands off and turns |
| Image | choose the file and drag (one click: its own proportions) | opacity, behind the data |
| Structures | the button makes the box at once | molecules from SMILES or InChI, in a grid; see below |

## Editing

**Edit on the figure** (or choosing a tool) turns the pointer into an
editor; zoom and pinning points are off until **Done editing** or `Esc`.
Click (or tap) a note to choose it and drag it. Its **handles** are blue
squares set off the figure on a short stem, so the tip of an arrow or a
corner stays in sight while you move it with a finger: drag a handle to
move that end. `Shift` while dragging: steps of 45°.

Keys: `Delete` removes, the arrows move it (with `Shift`, 10 px), `Ctrl` +
`Z` undoes, `Esc` drops the tool, then the selection, then editing. The
panel edits the chosen note, its exact coordinates included; **Duplicate**
and **To front** are at the end.

## Text

Text understands a little LaTeX, and the bar of buttons over the field
writes it for you (see [Making the figure](guide/figure.md)):

| You type | It shows |
|---|---|
| `TiO_2`, `cm^{-1}`, `E_(g)` | TiO₂, cm⁻¹, E with subscript g |
| `\textbf{Methylene blue}` | bold |
| `$\lambda_{max}$ = 664 nm` | λ with subscript max, in italic |
| `\varepsilon \approx 7.4\times10^{4}` | ε ≈ 7.4×10⁴ |

`{x}` and `{y}` are the note's position in data units: so `λ = {x} nm`
follows the line when you move it.

![The format bar over the text of a note](img/en/text-toolbar.webp "Over the text of the note: B, I, x², x₂, $ and the table of symbols open.")

## Reference lines

A vertical or horizontal line marks a value and carries a label. Its label
has four settings:

- **Label height** (or **Label position**, on a horizontal one): where along
  the line.
- **Side**: right or left (above or below).
- **Distance from the line**, in px.
- **Turn**: horizontal, upward or downward, to read along the line.

In the figure above, `λ_(max) = {x} nm` is turned upward, half way up;
`A = {y}` sits under its line, on the left.

## Curved arrow (mechanisms)

It is drawn like an arrow: drag from one end to the other. Then the **middle
handle** bends it to one side or the other. The head can be **full** (an
electron pair) or **half**, with a single barb (one electron), as in
reaction mechanisms.

## Chemical structures

The **Structures** button makes a box of molecules and opens its panel: no
need to aim at the plot.

![Structures over a spectrum](img/en/figure-structures.webp "Methylene blue coloured by element, the hydroxyl radical, and a half-headed arrow (one electron) from the radical to the sulfur.")

Each molecule is given by its **SMILES** or its **InChI**, with an optional name (the name
takes formatting: `MB^{+}`, `\textbf{•OH}`). So that you need not know
SMILES, **Add a molecule** searches by name in a catalogue of some 60
common molecules: dyes (methylene blue, rhodamine B, methyl orange…),
pollutants and drugs, solvents, aromatics, precursors (TTIP, TEOS, urea,
melamine…) and reactive species. **Own SMILES or InChI** adds one pasted
from PubChem or ChemSpider; if it cannot be read, it is marked red with the
reason.

**InChI.** Paste the whole identifier, from `InChI=1S/`. It is read by the
official IUPAC library, included in Vispectra (nothing is looked up on the
internet), and drawn as a SMILES. The first time takes a moment: the
library (about 600 KB) loads only when you write an InChI. The drawing
shows the skeleton, without stereo wedges; a reaction is written as SMILES.

![The structures panel](img/en/structures-panel.webp "The molecules in order (name and SMILES), the catalogue by groups, and the position on the 3 × 3 grid.")

**How they are laid out.** The molecules share a grid inside the box, all
at the same scale (their bonds are the same length, so they compare).
**Columns**: automatic (the number that draws them largest) or as many as
you say. Names go on one line under each row.

**Where the box goes.** Like the legend: a click on the 3 × 3 sketch puts it
at that spot of the plot; **Automatic** puts it where the curves leave room,
clear of the legend and other boxes; **Free** is wherever you drag it
(dragging it makes it free).

**How they look.** One colour or **by element** (O red, N blue, S
yellow…), bond width, spacing and name size. Atom labels use the figure's
font.

**Reactions.** A SMILES with `>` is a reaction: `CCO.O=O>[Pt]>CC(=O)O`
draws ethanol + O₂ → acetic acid, with Pt over the arrow.

> **What it does not cover.** SMILES describes organic molecules and ions
> well. Coordination complexes and organometallics (dative bonds, η⁵,
> ferrocene) have no single drawing from SMILES: draw them in your chemical
> editor and bring them in as explained below.

## Drawings from other programs

A mechanism from ChemDraw, a structure from Ketcher or MarvinSketch, a
scheme from Inkscape: Vispectra does not draw them, it takes them in. In
**Figure** mode, with a figure on screen:

- **Paste** (`Ctrl` + `V`): a copied picture, or SVG copied as text.
- **Drop** the file (PNG, JPEG, GIF, WebP or SVG) on the figure: it lands
  where you drop it.
- Or use the **Image** tool and choose the file.

The picture comes in as a note, anchored to the frame, a third of the plot
wide and with its own proportions; move and resize it with its handles.

**An SVG comes out as vectors.** On export, the drawing of an SVG goes into
the figure as lines and texts, not as a picture: the PDF stays sharp at any
size and can be edited in Inkscape or Illustrator. First, anything that
could run something or reach the internet (scripts, external links,
embedded HTML) is taken out, and its styles are fenced in so they do not
touch the rest of the figure. So export from your editor as **SVG** rather
than PNG.

Dropping only pictures makes them notes; dropping data or a YAML with them
(an infographic folder with its logo) opens everything as files, as
always.

**Edit in another program** (desktop app): with a picture selected, this
button opens it in the program your system uses for its type (Inkscape for
an SVG, an image editor for a PNG…). Each time you save it there, the
picture is replaced here, in place and at its size; `Ctrl` + `Z` brings
back the one before. To choose the program, set it in the system (*Open
with* → *Always*). The copy lives in the app's cache folder and goes when
the app closes.

## Anchoring

To **the data** (the default): the note follows zoom and axis changes, and
is clipped at the frame like the curves (a text shows while its anchor is
in view). To **the frame**: it stays at the same place of the plot area and
is never clipped (a logo, a note). Structures are anchored to the frame.
Changing a note's anchoring leaves it where it is.

## Saving

Notes belong to the data they point at: a new file starts without them.
They are saved in the configuration YAML (`annotations:`), with images
included (as `data:` URLs, up to 3 MB each). For example:

```yaml
annotations:
  - {type: vline, space: data, p1: [664, 0], labelAt: 0.55, labelRotate: -90, text: 'λ_(max) = {x} nm'}
  - {type: text, space: frame, p1: [0.64, 0.19], text: '\textbf{•OH}', size: 14}
  - {type: curve, space: frame, p1: [0.640, 0.168], p2: [0.516, 0.160], bend: -0.42, barb: half}
  - type: molecules
    space: frame
    p1: [0.03, 0.04]
    p2: [0.40, 0.40]
    place: top-center
    colors: element
    items:
      - {smiles: 'CN(C)C1=CC2=C(C=C1)N=C3C=CC(=[N+](C)C)C=C3S2', name: 'MB^{+}'}
      # An InChI goes in the same key:
      - {smiles: 'InChI=1S/C6H6O/c7-6-4-2-1-3-5-6/h1-5,7H', name: 'Phenol'}
```

The PDF embeds Unicode fonts (Greek letters, ≈, −, sub- and superscripts,
bold and italic): see *PDF fonts* in [architecture](architecture.md).

Code: `src/plot/annotations.js` (types, geometry, drawing),
`src/plot/annotationEditor.js` (pointer), `src/ui/annotationsPanel.js`
(panel, keys), `src/chem/` (structures and catalogue),
`src/plot/richText.js` (formatting).
