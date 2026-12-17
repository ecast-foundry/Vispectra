# Calibración

> [English](calibration.md) · Español · [Português](calibration.pt.md)

Convertir una señal (absorbancia, área, amplitud de una derivada) en una
concentración, y decir qué tan bien se puede hacer. Entrada: una serie de
estándares de concentración conocida. Salida: un resultado de calibración que
otras operaciones, como `kinetics.conversion`, pueden usar.

> **Calibra en las condiciones de la muestra.** Mismo disolvente, pH, fuerza
> iónica, temperatura y celda. El naranja de metilo es un indicador de pH: su
> espectro y su ε cambian con el pH. El azul de metileno forma dímeros a
> concentraciones altas (banda cerca de 610 nm), así que la curva se dobla.

### Disponible ahora

`calibration.linear`, `calibration.weighted`, `calibration.quadratic`,
`calibration.figures_of_merit`, `calibration.inverse` (con `model: linear` o
`quadratic`) y `calibration.cls`. En la aplicación, agrega un paso de
calibración y escribe la concentración de cada patrón en **Datos de cada
espectro**. Los espectros con concentración son los patrones; los que no la
tienen son las desconocidas. La señal de cada espectro se lee como en la
cinética: el máximo de la banda dentro de `range` (por defecto), el área o el
valor en una x.

- Las rectas, las rectas ponderadas, la prueba de Mandel, las distribuciones t
  y F y el CLS dan los mismos números que SciPy/NumPy (pruebas doradas). La
  recta y la predicción inversa reproducen el ejemplo resuelto de Miller &
  Miller §5.3–5.6.
- Las bandas de confianza y de predicción se dibujan con la recta. La tabla de
  patrones da cada residuo dividido entre s; se señala un patrón más allá de
  3 s.
- `calibration.quadratic` ajusta señal = a + b·C + c·C² (con prueba dorada
  contra `curve_fit`). Avisa cuando el término cuadrático no hace falta
  (Mandel) y cuando la curva da la vuelta dentro de los patrones. La inversa
  toma la raíz dentro del rango calibrado, con su EE por el método delta.
  **Ref. (`calibration.quadratic`):** Miller & Miller (2010), ch. 5; Mandel, *The Statistical Analysis of Experimental Data* (1964).

---

### `calibration.linear` — Recta de Beer–Lambert

- **Qué es.** Ajuste por mínimos cuadrados ordinarios de señal = m·C + b.
- **Qué le hace a tus datos.** Devuelve la pendiente y el intercepto ± EE, R²,
  la desviación estándar de los residuales s_y/x, la gráfica de residuales, y
  ε = m / l cuando la señal es absorbancia.
- **Variantes.**
  - `through_origin: true` ajusta señal = m·C. Úsala solo cuando una prueba
    muestre que el intercepto no es significativamente distinto de cero.
    Vispectra corre esa prueba.
  - `calibration.quadratic`: para una no linealidad leve y explicada.
- **Cuidado.** Un R² > 0.99 **no** prueba la linealidad. Revisa los
  residuales.
- **Fase:** S3 · **Ref.** Miller & Miller, *Statistics and Chemometrics for
  Analytical Chemistry*, 6.ª ed. (2010), cap. 5.

### `calibration.weighted` — Mínimos cuadrados ponderados

- **Qué es.** Cada estándar se pondera por 1/s², donde s viene de mediciones
  replicadas o de un modelo de varianza.
- **Úsalo cuando.** El error crece con la concentración (heterocedasticidad),
  algo común en intervalos amplios. Sin pesos, los estándares altos dominan y
  el extremo bajo, que es donde está el LOD, queda mal descrito.
- **Fase:** S3.
- **Ref.** Miller & Miller (2010), ch. 5; Almeida, Castel-Branco & Falcão, *J. Chromatogr. B* 774 (2002) 215.

### `calibration.figures_of_merit` — LOD, LOQ, bandas, intervalo lineal

- **Qué le hace a tus datos.**
  - LOD = 3.3·s_y/x / m y LOQ = 10·s_y/x / m. Si das blancos replicados, se usa
    la variante basada en el blanco.
  - Banda de confianza de la recta y banda de predicción para mediciones
    nuevas.
  - Prueba de linealidad: patrón de los residuales y **prueba de ajuste de
    Mandel** (lineal contra cuadrática).
  - **Límite superior del intervalo lineal**, marcado donde los residuales se
    vuelven sistemáticos. En UV-Vis suele estar alrededor de A ≈ 1–1.5, por
    luz parásita, agregación o efectos policromáticos.
- **Fase:** S3 · **Ref.** ICH Q2(R2) (2023); Mandel, *The Statistical Analysis
  of Experimental Data* (1964).

### `calibration.inverse` — Concentración de una incógnita, con barra de error

- **Qué es.** A partir de una señal medida y₀ (media de k réplicas), calcula
  x₀ = (y₀ − b)/m y su desviación estándar:
  s(x₀) = (s_y/x / m)·√(1/k + 1/n + (y₀ − ȳ)² / (m²·Σ(xᵢ − x̄)²)).
- **Qué le hace a tus datos.** Toda concentración que usa la cinética lleva
  su incertidumbre. La incertidumbre es mayor lejos del centro de la
  calibración.
- **Úsalo cuando.** Siempre que reportes concentraciones. Medir réplicas de la
  incógnita (k más grande) es la forma más barata de achicar la barra de
  error.
- **Fase:** S3 · **Ref.** Miller & Miller (2010), §5.6.

### `calibration.cls` — Cuantificación multicomponente (espectro completo)

- **Qué es.** Mínimos cuadrados clásicos: el espectro de la mezcla es una
  combinación lineal de los espectros de los componentes puros,
  A(λ) = Σ cᵢ·εᵢ(λ)·l. Se resuelve sobre todas las longitudes de onda.
- **Qué le hace a tus datos.** Devuelve la concentración de cada componente
  ± EE a partir de un solo espectro, junto con el espectro residual, que revela
  los componentes que no incluiste.
- **Úsalo cuando.** Tienes mezclas de colorantes, o un colorante más un
  intermediario o producto conocido, y una sola longitud de onda está
  contaminada por traslape.
- **Cuidado.** Hay que incluir todas las especies absorbentes. Un residual con
  estructura significa que falta alguna.
- **Fase:** S3. Los métodos inversos (PLS) quedan para después, para cuando no
  se tengan los espectros puros.
- **Ref.** Haaland & Thomas, *Anal. Chem.* 60 (1988) 1193.
