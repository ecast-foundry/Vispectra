# ADR-0101: Alcance y fronteras del módulo científico

> [🇬🇧 English](0101-scientific-module-scope.md) · Español

- **Estado:** Propuesto
- **Fecha:** 2026-12-02
- **Dominio:** Módulo científico
- **Reemplaza / Reemplazado por:** —

## Contexto

El compilador de Vispectra convierte archivos desordenados de instrumentos
en columnas limpias. Lo que el usuario hace después con esas columnas
(suavizado, corrección de línea base, análisis de picos, deconvolución, band
gap, cinética, calibración, procesamiento por lotes) hoy vive en
`src/processor.js`: cinco funciones, unas 140 líneas, aplicadas columna por
columna a través de `services/pipeline.js`.

Los primeros usuarios objetivo son científicos de materiales que hacen
estudios de fotocatálisis y degradación con UV-Vis. Tienen todo tipo de
datos: alícuotas de colorante en solución, reflectancia difusa de polvos de
catalizador, un archivo por tiempo y archivos anchos con una columna por
tiempo. Necesitan herramientas comparables a SciPy, pybaselines, lmfit y
MCR-ALS, pero en la misma herramienta que ya usan para leer sus archivos:
sin instalación y del lado del cliente.

## Decisión

1. Crear un **módulo científico** en `src/science/`, con su propio dominio de
   ADR (`ADR-0101`–`ADR-0199`) y su propia familia de reglas (reglas P en
   `docs/processing_rules.md`).
2. El módulo **consume** columnas compiladas y **nunca** se mete al
   compilador, al motor de gráficas ni al DOM. La UI y las gráficas consumen
   sus resultados.
3. El módulo es **agnóstico de la técnica en su núcleo** (P6) y **conoce la
   técnica solo en `optical/`**, donde vive la física específica de la
   espectroscopía de absorción y reflectancia (Kubelka–Munk, Tauc, Urbach).
4. El catálogo de operaciones objetivo, escrito para experimentales, vive en
   [`docs/science/`](../science/README.es.md). Cada operación tiene un id
   estable (p. ej. `smooth.savgol`), que también es su `type` en el YAML.
5. `src/processor.js` se migra a `src/science/` y se queda como un módulo
   que solo reexporta durante una versión. Después se elimina.

## Consecuencias

- El código científico puede crecer mucho sin tocar el compilador.
- Una frontera clara permite correr el módulo sin interfaz (Node, Web Worker,
  lotes), sin DOM.
- Hay que mantener separadas en la documentación dos familias de reglas
  (R para leer archivos, P para procesar datos) y dos dominios de ADR.

## Alternativas consideradas

- **Hacer crecer `processor.js` tal como está.** Descartado: un solo archivo
  plano no puede contener unas 40 operaciones, un núcleo numérico y análisis
  de varios espectros.
- **Paquete o repositorio aparte.** Prematuro. La frontera se hace cumplir
  con reglas de capas (ADR-0102) y se puede extraer después si hace falta.
