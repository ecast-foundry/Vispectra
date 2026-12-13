# Fonts embedded in PDF exports

Read by `src/services/pdfFonts.js` when a figure is exported as PDF, so
that λ, μ, ≈, −, ⁻¹, Å… come out right. Kept in the repository: exporting
makes no request to a third party and works offline (and in the desktop
app). Unmodified upstream files.

| Folder | Family | Figure font | Licence | Source |
|---|---|---|---|---|
| `cmu/` | CMU Serif (Computer Modern Unicode) | Computer Modern (LaTeX) | SIL OFL 1.1 (`cmu/OFL.txt`) | npm `computer-modern@0.1.3` |
| `tinos/` | Tinos (metric-compatible with Times) | Times (serif) | SIL OFL 1.1 (`tinos/OFL.txt`) | npm `@expo-google-fonts/tinos@0.4.2` |
| `arimo/` | Arimo (metric-compatible with Arial) | Sans-serif | SIL OFL 1.1 (`arimo/OFL.txt`) | npm `@expo-google-fonts/arimo@0.4.3` |

SHA-256:

```
88cc899855d30f9c779b73c3319d0e077b098f927187aafce11ca029add707a6  arimo/Arimo_400Regular.ttf
6bd2c6a6fa87f4566cf0a92c5834884597acbd7be9719e550837865ac4167a42  arimo/Arimo_400Regular_Italic.ttf
ec96ac9fdd94766f66f6140c1375bf011577558f88d43f76b3b59307d2a6bca3  arimo/Arimo_700Bold.ttf
b42b19c10bf5d526f00068303a643282c3df55a79c6fa2eea80b4a078a4a705a  arimo/Arimo_700Bold_Italic.ttf
0473b87393141b7ba311e8a590c568e8a82e29dc417574eb748c0093cce0911d  cmu/cmu-serif-500-italic.ttf
cf2b28d1f36b680bc5851196c0da97d32ed564d8a703a9636f094092934babe6  cmu/cmu-serif-500-roman.ttf
fd4e94d71d778bbd334d7203227f20a9bf3c0ca98e3e58c0b2a0662cb4930972  cmu/cmu-serif-700-italic.ttf
82d500c7092f44de9de332b8ffdc16a6e7ce5b042832b7aa0203a6cea8f4f263  cmu/cmu-serif-700-roman.ttf
924ef269e73da94c1803ff68877f5d998dd16605c5ffad82ee181034f8a1fffe  tinos/Tinos_400Regular.ttf
4a52de5bcf70e37bd71949f8a85302b75795a1943aedffbbee4f2db7744e1c81  tinos/Tinos_400Regular_Italic.ttf
576a19b5dc026cafe6ae8fde4c849588dae6475cf5d912cebdf2827388c43ad9  tinos/Tinos_700Bold.ttf
10c90ef7896d758923c06a1485d7824cdb457466da0bf7d42f81c5228931281b  tinos/Tinos_700Bold_Italic.ttf
```
