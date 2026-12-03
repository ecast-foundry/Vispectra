# ADR-0102: Estructura de directorios y capas de dependencia

> [🇬🇧 English](0102-directory-layout-and-layering.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

El módulo científico tendrá un núcleo numérico, unas 40 operaciones en siete
familias, análisis de varios espectros a la vez y un ejecutor de lotes. Sin
capas explícitas, el código de ajuste termina importando utilidades de la UI
y las gráficas terminan calculando física.

## Decisión

### Estructura del código

    src/science/
    ├── index.js                 # API pública: registro de operaciones por id
    │
    ├── core/                    # Numérica pura. No importa nada de science/.
    │   ├── linalg/
    │   │   ├── banded.js        # Cholesky para matrices en banda / pentadiagonales (Whittaker, AsLS)
    │   │   ├── qr.js            # QR de Householder (mínimos cuadrados)
    │   │   └── svd.js           # SVD (Golub–Kahan) para PCA, MCR, rango
    │   ├── optimize/
    │   │   ├── lm.js            # Levenberg–Marquardt con límites + covarianza
    │   │   └── nnls.js          # Mínimos cuadrados no negativos (MCR-ALS)
    │   ├── interp.js            # Lineal, spline cúbico, monótona (PCHIP)
    │   ├── stats.js             # Media, MAD, cuantiles t/F, utilidades de regresión
    │   └── special.js           # Función de Faddeeva (Voigt), erf
    │
    ├── model/                   # Contratos de datos (ADR-0103)
    │   ├── spectrum.js          # Spectrum { x, y, xUnit, yQuantity, meta }
    │   ├── series.js            # Series: espectros en una malla común + metadatos por fila
    │   └── result.js            # Result: salida tipada de análisis + procedencia
    │
    ├── signal/                  # Espectro → Espectro
    │   ├── smooth/              # savgol.js, whittaker.js, median.js, fourier.js, gaussian.js
    │   ├── baseline/            # polynomial.js, asls.js, arpls.js, airpls.js,
    │   │                        # rubberband.js, spline.js, scatter.js, offset.js
    │   ├── derivative.js        # Derivadas Savitzky–Golay, órdenes 1–4
    │   ├── normalize.js         # max, minmax, área, vector, en x, SNV
    │   ├── step.js              # Corrección del escalón por cambio de lámpara/detector
    │   └── noise.js             # Estimación de σ del ruido y SNR
    │
    ├── optical/                 # Física de absorción y reflectancia
    │   ├── axes.js              # nm ↔ eV ↔ cm⁻¹ (con jacobiano para densidades)
    │   ├── quantities.js        # %T ↔ A ↔ α ↔ ε, %R → R
    │   ├── kubelka-munk.js
    │   ├── tauc.js              # Tauc clásico + corregido con línea base
    │   └── urbach.js
    │
    ├── features/                # Espectro → Resultado
    │   ├── peaks.js             # Prominencia, ancho, área, hombros (2ª derivada)
    │   ├── integrate.js         # Trapecios/Simpson, centroide, fuerza del oscilador
    │   └── edge.js              # Inicio de absorción (método de la tangente)
    │
    ├── fit/                     # Ajuste de modelos
    │   ├── profiles.js          # Gauss, Lorentz, pseudo-Voigt, Voigt, gaussiana asimétrica
    │   ├── composite.js         # Sumas de perfiles + restricciones (compartidos/fijos/acotados)
    │   ├── deconvolve.js        # Ajuste de picos (valores iniciales, LM, reporte)
    │   ├── convolve.js          # Función del instrumento, ensanchamiento de espectros de barras
    │   ├── fsd.js               # Autodeconvolución de Fourier
    │   └── metrics.js           # R², χ²ᵣ, AIC, BIC, diagnóstico de residuales
    │
    ├── series/                  # Serie → Serie | Resultado
    │   ├── align.js             # Remuestreo a una malla común
    │   ├── arithmetic.js        # Resta de blanco, espectros diferencia, media ± de de réplicas
    │   ├── tracking.js          # Seguimiento de λmax / rasgos a lo largo de la serie
    │   ├── isosbestic.js
    │   ├── kinetics.js          # Pseudo-1er/2º orden, Langmuir–Hinshelwood, fase oscura
    │   ├── svd.js               # Estimación de rango, eliminación de ruido por SVD truncada
    │   ├── mcr-als.js
    │   └── global-fit.js        # Análisis cinético global / de objetivo
    │
    ├── calibration/             # Serie → Resultado
    │   ├── linear.js            # MCO, por el origen, cuadrática
    │   ├── weighted.js          # MCP para datos heterocedásticos
    │   ├── figures-of-merit.js  # LOD, LOQ, bandas, pruebas de linealidad
    │   ├── inverse.js           # x₀ ± s(x₀)
    │   └── cls.js               # Mínimos cuadrados clásicos multicomponente
    │
    ├── pipeline/                # Orquestación (ADR-0104, ADR-0110)
    │   ├── registry.js          # id → { kind, fn, schema, version }
    │   ├── runner.js            # Ejecuta un pipeline tipado
    │   ├── provenance.js
    │   └── schema.js            # Validación de los bloques YAML pipeline/analysis
    │
    └── batch/                   # ADR-0111
        ├── worker.js
        ├── filename-meta.js     # Tiempo/muestra/réplica desde el nombre del archivo
        └── aggregate.js         # Tablas ordenadas a partir de varios archivos

### Pruebas y referencias

    tests/science/               # Refleja la estructura de src/science/
    tests/fixtures/golden/       # Salidas de referencia en JSON (ADR-0106)
    tools/golden/                # Scripts de Python que generan las referencias
    └── requirements.txt         # Versiones fijadas de SciPy / pybaselines / lmfit

### Regla de capas (las importaciones solo van hacia abajo)

    core  →  model  →  signal · optical · features · fit  →  series · calibration  →  pipeline  →  batch

- `core/` no importa nada de `science/`.
- Ningún archivo de `src/science/` importa de `src/ui/`, `src/plot/` ni
  `src/compiler/`, ni toca `document` / `window`.
- `services/pipeline.js` se convierte en un adaptador delgado hacia
  `science/pipeline/runner.js`.
- Los módulos de una misma capa solo se comunican a través de `core/` o
  `model/`. Por ejemplo, `fit/` usa `signal/` solo por medio del pipeline, no
  importándolo directamente. *Excepción:* `features/peaks.js` puede llamar a
  `signal/derivative.js` para encontrar hombros.

## Consecuencias

- Cada familia se puede desarrollar, probar y documentar por separado.
- Las capas se pueden verificar automáticamente con una prueba pequeña que
  revise las importaciones.
- Hay más archivos y carpetas que en el resto del proyecto, lo que se
  justifica por el tamaño del módulo.

## Alternativas consideradas

- **Organizar por técnica (`uvvis/`, `raman/`).** Descartado: la mayor parte
  de la matemática es compartida (P6). La física de cada técnica queda
  aislada en `optical/`.
- **Un archivo por familia.** Descartado: solo la línea base ya tiene ocho
  algoritmos con numérica distinta.
