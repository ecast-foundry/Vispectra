# ADR-0112: Todo valor estimado lleva su incertidumbre

> [English](0112-uncertainty-is-part-of-the-result.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Una constante de velocidad sin error estándar, o un band gap sin intervalo de
confianza, no se puede comparar entre catalizadores. La mayoría de las
herramientas de graficación de uso general solo reportan valores puntuales.

## Decisión

- Toda magnitud estimada en un `Result` tiene la forma
  `{ value, stderr, ci95?, unit, method }`.
- Fuentes de incertidumbre, por familia:
  - ajustes por mínimos cuadrados: matriz de covarianza (JᵀJ)⁻¹·χ²ᵣ, con
    matriz de correlación en los ajustes de varios parámetros;
  - regresiones lineales: errores estándar clásicos e intervalos basados en t;
  - calibración inversa: s(x₀) (Miller & Miller);
  - magnitudes derivadas (t½ a partir de k, Eg a partir de pendiente e
    intercepto): propagación de errores de primer orden usando las
    covarianzas;
  - cuando la forma analítica es dudosa: un bootstrap opcional de residuales
    (`uncertainty: bootstrap`).
- Cuando una incertidumbre no se puede calcular, `stderr` es `null` y se
  emite un diagnóstico. Nunca es 0.

## Comprobado: ¿el ± contiene el valor real? (2026-12-17)

Un error estándar es una promesa: el intervalo estimado ± 1.96·SE (± t·SE
con pocos puntos) contiene el valor real el 95 % de las veces. Se midió,
no se supuso. `tests/science/coverage_cases.mjs` simula mediciones cuyo
valor real se conoce (bandas, series cinéticas, estándares de calibración,
apagamiento, bordes y colas de absorción, rectas de Tafel, reflexiones de
DRX, transitorios de corriente, impedancia, titulaciones), con ruido, y
corre cada operación como la app; `tests/science/coverage.test.js` cuenta
cuántas veces el ± contuvo la verdad. Cinco fuentes estaban mal, y se
corrigieron:

| Caso | Antes | Después | Causa, y la corrección |
|---|---|---|---|
| Cinética, calibración, Stern–Volmer con `signal: max` | 47–81 % | 93 % | El punto más alto de una banda con ruido queda como un σ del ruido arriba de la banda: un sesgo, no dispersión. La altura es ahora el vértice de una parábola por la cima, en la misma ventana para todos los espectros de la serie. |
| Stern–Volmer | 36 % | 90–93 % | F₀ divide a todos los puntos, así que su error los mueve juntos, y la dispersión de la recta no lo ve. Se suma (método delta). |
| Recta con ruido correlacionado (`fit.trend`) | 41 % | 90 % | Residuales vecinos que se siguen informan menos de lo que su número dice. Cuando la prueba de rachas lo detecta, la covarianza se ensancha con la razón de varianza de largo plazo, y el resultado lo dice (`SCI_TREND_SE_WIDENED`). |
| Tauc y Urbach con el rango sugerido | 65 % (y valores erróneos) | 97–98 % | Donde el ruido se volvía negativo, una ventana de 8 índices podía tener 3 puntos y dar una banda prohibida en el ruido. Ahora las ventanas necesitan 8 puntos reales. La elección de la ventana es parte de la incertidumbre: se suman los reajustes con cada extremo movido un tercio de la ventana. |
| Cottrell con ruido que crece con la corriente | 35 % | 89 % | Mínimos cuadrados ordinarios supone el mismo ruido en todas partes. Con 20 puntos o más y Breusch–Pagan p < 0.01 se usan los errores robustos HC3 cuando son mayores, y se dice (`SCI_SE_HETEROSCEDASTIC`). |

Ya estaban bien: ajuste de bandas, posiciones de picos, áreas, Tafel,
cinéticas de primer y segundo orden por área, calibración inversa,
Langmuir–Hinshelwood, Scherrer, Williamson–Hall, circuitos de impedancia,
unión 1:1 (93–98 %).

Lo que un ± no incluye: lo que la simulación no tiene. Un modelo
equivocado (una banda simétrica en nm no es simétrica en eV), una línea
base mal trazada, la calibración del instrumento. Eso necesita los
diagnósticos y los ojos de quien mide.

## Consecuencias

- Los resultados quedan listos para comparaciones, barras de error y pruebas
  estadísticas.
- Más trabajo por operación. No es negociable si queremos estar a la altura de
  las herramientas de punta.

## Alternativas consideradas

- **Agregar las incertidumbres después.** Descartado: incorporarlas a
  posteriori cambia el esquema de todos los resultados.
