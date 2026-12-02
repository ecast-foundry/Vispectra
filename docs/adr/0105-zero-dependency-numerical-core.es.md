# ADR-0105: Núcleo numérico en JS puro, sin dependencias

> [🇬🇧 English](0105-zero-dependency-numerical-core.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

Las operaciones necesitan solvers para matrices en banda (Whittaker, familia
AsLS), QR, SVD, NNLS, Levenberg–Marquardt con covarianza, splines y la función
de Faddeeva. Vispectra no tiene dependencias en tiempo de ejecución ni paso de
compilación, y corre sin conexión en el navegador.

## Decisión

- Implementar el núcleo numérico en módulos ES simples sobre `Float64Array`,
  en `src/science/core/`.
- Seguir algoritmos publicados y citables (Golub & Van Loan; Press et al.;
  Madsen–Nielsen–Tingleff para LM; Lawson–Hanson para NNLS; Weideman o
  Poppe–Wijers para Faddeeva) y citar cada uno en la cabecera de su archivo.
- Mantener las rutinas de álgebra lineal pequeñas y especializadas. Los
  sistemas en banda se resuelven en O(n·b²), nunca como matrices densas.

## Consecuencias

- Vispectra sigue sin instalación, sin conexión, privado y auditable.
- La corrección del código es responsabilidad nuestra. El ADR-0106 es el
  contrapeso.
- El rendimiento alcanza para espectros de 10³–10⁵ puntos y series de hasta
  unos 10³ espectros. Para trabajo más grande se podría usar WASM detrás de la
  misma API.

## Alternativas consideradas

- **Pyodide (SciPy en el navegador).** Más de 10 MB de descarga, arranque
  lento, y rompe la carga instantánea. Descartado para el núcleo. Se puede
  seguir usando sin conexión para generar referencias (ADR-0106).
- **Bibliotecas numéricas de npm (ml-matrix, mathjs).** Agregarían un paso de
  empaquetado y código ajeno que no podemos auditar. Además no tienen solvers
  en banda ni el LM con límites y covarianza que necesitamos.
