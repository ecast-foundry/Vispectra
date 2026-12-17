# The app's own font

The interface is set in Archivo, kept in the repository so the page makes
no request to a font service. Unmodified upstream files: the variable
font (every weight in one file) in the two subsets Google Fonts serves,
latin and latin-ext, picked by `unicode-range` in `css/styles.css`.

| File | Family | Version | Licence | Source | SHA-256 |
|---|---|---|---|---|---|
| `archivo-latin.woff2` | Archivo (Omnibus-Type), variable 100–900 | 2.001 | SIL OFL 1.1 (`OFL-Archivo.txt`) | Google Fonts, latin subset | `7150c0ec5ad356453013d11affec1fbab95de0dd2dcecb043b4f1cb7f87c4ba4` |
| `archivo-latin-ext.woff2` | Archivo (Omnibus-Type), variable 100–900 | 2.001 | SIL OFL 1.1 (`OFL-Archivo.txt`) | Google Fonts, latin-ext subset | `a999e009fdcd0f939c138e04043b3b2ad083b26252b644e8f94c083d48b77af0` |

The fonts embedded in PDF exports and used to measure text without a
browser are in `pdf/` (its own README). `tests/tools/vendor.test.js`
checks that every file here, in `pdf/` and in `assets/vendor/` is listed
with its SHA-256, and that the sums match.
