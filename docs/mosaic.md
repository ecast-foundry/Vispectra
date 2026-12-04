# Mosaic: several figures as one

> 🇬🇧 English · [🇪🇸 Español](mosaic.es.md)

In *Figure* mode, the **🧩 Mosaic** panel builds one figure from several:
(a) the Raman, (b) the UV-vis, (c) a kinetics…

1. Open a file and give its figure the look you want.
2. **＋ Add this figure**: the figure is kept as a panel, exactly as it is
   exported at that moment (its export size, its fonts, its styles).
3. Repeat with other files. A panel can be moved (↑ ↓), put on a row of
   its own (⇔), replaced by the figure on screen (↻) or removed (✕).
4. **👁 View mosaic** to preview, **⬇ Export mosaic** for one SVG, PNG
   (300 dpi) or PDF.

Options:

| Option | Values |
| --- | --- |
| Columns | 1–4 |
| Letters | (a) a) a (A) A) A, or none (a single panel has none) |
| Position | in the panel's top-left corner (over its margin), or above it |
| Legend | each panel its own, or **one** shared legend on top, below or on the right |
| Gap | between panels, in px |

**The shared legend** has one entry per sample of the project
([samples](samples.md)), whatever panels it appears in, then the other
curves without repeats. Each panel is then drawn without its own legend.
With samples, a sample looks the same in every panel, so one legend
names it everywhere.

**Sizes.** Panels keep their own size: the text has the same size in all
of them. Figures with the same frame size line up exactly. A panel on a
row of its own is centred; to fill the width, give that figure a frame as
wide as the mosaic before adding it (the ⇔ button says how wide).

A panel is a snapshot: changing a sample's colour later does not change
it; ↻ redraws it from the figure on screen. Panels are kept in the
browser (IndexedDB) between sessions.

A mosaic can also be built in one go from a folder and a YAML, with a
poster around it: see [infographic](infographic.md).

Code: `src/services/mosaic.js` (layout, letters, shared legend,
composition; pure), `src/ui/mosaicPanel.js` (panel, preview, export).
