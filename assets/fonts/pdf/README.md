# Fonts embedded in PDF exports

Read by `src/services/pdfFonts.js` when a figure is exported as PDF (and
by `src/ui/pageFonts.js`, so a designed page shows the same files on
screen), so
that λ, μ, ≈, −, ⁻¹, Å… come out right. Kept in the repository: exporting
makes no request to a third party and works offline (and in the desktop
app). Unmodified upstream files.

| Folder | Family | Figure font | Licence | Source |
|---|---|---|---|---|
| `cmu/` | CMU Serif (Computer Modern Unicode) | Computer Modern (LaTeX) | SIL OFL 1.1 (`cmu/OFL.txt`) | npm `computer-modern@0.1.3` |
| `tinos/` | Tinos (metric-compatible with Times) | Times (serif) | SIL OFL 1.1 (`tinos/OFL.txt`) | npm `@expo-google-fonts/tinos@0.4.2` |
| `arimo/` | Arimo (metric-compatible with Arial) | Sans-serif | SIL OFL 1.1 (`arimo/OFL.txt`) | npm `@expo-google-fonts/arimo@0.4.3` |
| `inter/` | Inter | A page's sans-serif (posters) | SIL OFL 1.1 (`inter/OFL.txt`) | npm `@expo-google-fonts/inter@0.4.3` |
| `source-serif-4/` | Source Serif 4 | A page's serif (reading) | SIL OFL 1.1 (`source-serif-4/OFL.txt`) | npm `@expo-google-fonts/source-serif-4@0.4.2` |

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
a414b48aa577ef2c62ebb135341ddeef33ee26a4f5dc9f787f93c1aab08ebb50  inter/Inter_400Regular.ttf
c8c09e4bd08de7b901b4561f16ce9bb1ab3ffa420cfaef9f2a40286e14300e75  inter/Inter_400Regular_Italic.ttf
fbe825cbfc749317f57a1433d3905aa9d3f388732fd29b8e8a36f34845e3bc3e  inter/Inter_700Bold.ttf
bcc655acbd25f44eed4894f3c65f836503476db411c540d8dd5b616ef60c1825  inter/Inter_700Bold_Italic.ttf
c8f9ad25c4ccb22953933af7cd50eb0cdaa7d09982f6c999a3727cb27592a6d0  source-serif-4/SourceSerif4_400Regular.ttf
5e00adb9a4cea134611ff94191400b049a8f76a6665bfe1038e98e1c48cb10cf  source-serif-4/SourceSerif4_400Regular_Italic.ttf
d135bf6f4d3846b070c63d81aa243172401fc5eb9bffafa7441a2475302dfe34  source-serif-4/SourceSerif4_700Bold.ttf
c1eeb2e2aa61568d99429d2b509d19f78735adaf69c400a964cb8b8b56eb5731  source-serif-4/SourceSerif4_700Bold_Italic.ttf
10c90ef7896d758923c06a1485d7824cdb457466da0bf7d42f81c5228931281b  tinos/Tinos_700Bold_Italic.ttf
```
