# Vendored libraries

Kept in the repository so the page makes no request to a third party
(zero telemetry: opening Vispectra pings no CDN). Unmodified upstream builds.

| File | Version | Licence | Source | SHA-256 |
|---|---|---|---|---|
| `jspdf.umd.min.js` | jsPDF 2.5.1 | MIT | https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js | `98ccf17aa10c20bb1301762618fcc9b6ab3a4e7f26b6071d64d0b41154df3875` |
| `svg2pdf.umd.min.js` | svg2pdf.js 2.2.0 | MIT | https://cdn.jsdelivr.net/npm/svg2pdf.js@2.2.0/dist/svg2pdf.umd.min.js | `7ad525fe100eba673fbc9622fd43c49fa53873c1f385e8bb988fe5a3834d3432` |
| `qrcode.js` | qrcode-generator 1.4.4 (Kazuhiko Arase) | MIT | https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js | `18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780` |
| `smiles-drawer.min.mjs` | SmilesDrawer 2.4.2 (Reymond group; bundles chroma.js, BSD) | MIT | https://registry.npmjs.org/smiles-drawer/-/smiles-drawer-2.4.2.tgz (`dist/`) | `608a49ee4a8fecc5bebb3b138475dc28430035e115285ec3c39b482afc335f0e` |

To update: download the new build, check its licence header, replace the
file, update this table (`sha256sum *.js *.mjs`).
