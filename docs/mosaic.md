# Mosaic: several figures as one

> English · [Español](mosaic.es.md) · [Português](mosaic.pt.md)

The layout of the [Infographic](infographic.md) tab: how the panels are
placed, lettered and given one legend. Panels are added from *Figure*
(**Add to the infographic**, in the **More** tab) and arranged in the
Infographic tab.

![Add to the infographic](img/en/mosaic-panel.webp "In Figure, the More tab: the figure as it is exported becomes a panel, with its file and its recipe.")

![A mosaic of three panels](img/en/tpl-feature.webp "Three panels: one across the width (span 2) and two below, lettered (a), (b), (c), with one legend on top.")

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
wide as the mosaic before adding it.

A panel is a snapshot: changing a sample's colour later does not change
it; **Redraw panels** draws them again from their files. Panels are kept in the
browser (IndexedDB) between sessions.

Code: `src/services/mosaic.js` (layout, letters, shared legend,
composition; pure), `src/ui/infographicPanel.js` (the tab, preview, export).
