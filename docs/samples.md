# Samples and projects

> English · [Español](samples.es.md) · [Português](samples.pt.md)

A **project** holds the samples of a work. Each sample has an id (like a
LaTeX `\label`), a name and a style: colour, marker and line. A series
that belongs to a sample is drawn in that style in every figure, so the
same sample looks the same in its UV-vis, its Raman and its XRD, and in
any comparison with other samples.

![The Samples panel](img/en/samples-panel.webp "Samples, in the More tab: the project, what the legend says (the sample's name or the series') and the buttons to create, save and open.")

## How a series is linked

1. **By hand:** *Sample* in the series' style panel (or *None* to keep it
   out). **New sample from this series** makes one with its name and
   colour.
2. **By the series name:** the sample's id, its name (3 characters or
   more) or one of its *words* appears in it, case ignored. Between
   slashes a word is a regular expression: `/fese.?0?1/`.
3. **By the file name**, when the file has a single series:
   `raman_TiO2-A.csv` is sample `TiO2-A`.

Series of no sample take the palette without the samples' colours, so a
comparison never borrows the colour of one of your samples. Several
series of one sample in a figure share its colour and take the next line
styles. The legend shows the sample's name (or the series' own name:
*Legend* in the panel; always the series' names when a sample has
several series in the figure). The sample's marker is used whenever the
figure draws shapes (*Markers on the curves*, *Points only*).

## The project file

Saved from the panel (*Save project*), opened from it or dropped with the
data files. The browser also keeps the last project between sessions; a
new file does not reset it.

```yaml
vispectra: project
project: Photocatalysis thesis
legend: sample          # or: series
samples:
  TiO2-A:
    name: TiO2 anatase (sol-gel)
    color: '#2ca02c'
    marker: diamond     # circle square triangle diamond triangle_down cross plus star
    line: solid         # solid dashed dotted dashdot
    match: [anatase, anatasa]
  P25:
    name: P25 (commercial)
    color: '#9467bd'
```

A colour or marker left out is given one no other sample has.

Code: `src/services/samples.js` (linking and styles, pure),
`src/ui/samplesPanel.js` (panel).
