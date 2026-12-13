# Vendored libraries

Kept in the repository so the page makes no request to a third party
(zero telemetry: opening Vispectra pings no CDN). Unmodified upstream builds.

| File | Version | Licence | Source | SHA-256 |
|---|---|---|---|---|
| `jspdf.umd.min.js` | jsPDF 2.5.1 | MIT | https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js | `98ccf17aa10c20bb1301762618fcc9b6ab3a4e7f26b6071d64d0b41154df3875` |
| `svg2pdf.umd.min.js` | svg2pdf.js 2.2.0 | MIT | https://cdn.jsdelivr.net/npm/svg2pdf.js@2.2.0/dist/svg2pdf.umd.min.js | `7ad525fe100eba673fbc9622fd43c49fa53873c1f385e8bb988fe5a3834d3432` |

To update: download the new build, check its licence header, replace the
file, update this table (`sha256sum *.js`).
