# Calibração

> [English](calibration.md) · [Español](calibration.es.md) · Português

Converter um sinal (absorbância, área, amplitude de uma derivada) numa
concentração, e dizer quão bem isso pode ser feito. Entrada: uma série de
padrões de concentração conhecida. Saída: um resultado de calibração que
outras operações, como `kinetics.conversion`, podem usar.

> **Calibre nas condições da amostra.** Mesmo solvente, pH, força iônica,
> temperatura e cubeta. O alaranjado de metila é um indicador de pH: seu
> espectro e seu ε mudam com o pH. O azul de metileno forma dímeros em
> concentrações altas (banda perto de 610 nm), então a curva se dobra.

### Disponível agora

`calibration.linear`, `calibration.weighted`, `calibration.quadratic`,
`calibration.figures_of_merit`, `calibration.inverse` (com `model: linear`
ou `quadratic`) e `calibration.cls`. No aplicativo, acrescente um passo de
calibração e escreva a concentração de cada padrão em **Dados de cada
espectro**. Os espectros com concentração são os padrões; os que não têm são
as incógnitas. O sinal de cada espectro é lido como na cinética: o máximo da
banda dentro de `range` (padrão), a área ou o valor num x.

- As retas, as retas ponderadas, o teste de Mandel, as distribuições t e F e
  o CLS dão os mesmos números que SciPy/NumPy (testes de referência). A reta
  e a predição inversa reproduzem o exemplo resolvido de Miller & Miller
  §5.3–5.6.
- As bandas de confiança e de predição são desenhadas com a reta. A tabela
  de padrões dá cada resíduo dividido por s; um padrão além de 3 s é
  assinalado.
- `calibration.quadratic` ajusta sinal = a + b·C + c·C² (com teste de
  referência contra `curve_fit`). Avisa quando o termo quadrático não é
  necessário (Mandel) e quando a curva se volta dentro dos padrões. A inversa
  toma a raiz dentro da faixa calibrada, com seu EP pelo método delta.
  **Ref. (`calibration.quadratic`):** Miller & Miller (2010), ch. 5; Mandel, *The Statistical Analysis of Experimental Data* (1964).

---

### `calibration.linear` — Reta de Beer–Lambert

- **O que é.** Ajuste por mínimos quadrados ordinários de sinal = m·C + b.
- **O que faz com seus dados.** Devolve a inclinação e o intercepto ± EP, R²,
  o desvio padrão dos resíduos s_y/x, o gráfico de resíduos, e ε = m / l
  quando o sinal é absorbância.
- **Variantes.**
  - `through_origin: true` ajusta sinal = m·C. Use só quando um teste
    mostrar que o intercepto não é significativamente diferente de zero. O
    Vispectra faz esse teste.
  - `calibration.quadratic`: para uma não linearidade leve e explicada.
- **Cuidado.** Um R² > 0.99 **não** prova a linearidade. Confira os
  resíduos.
- **Fase:** S3 · **Ref.** Miller & Miller, *Statistics and Chemometrics for
  Analytical Chemistry*, 6.ª ed. (2010), cap. 5.

### `calibration.weighted` — Mínimos quadrados ponderados

- **O que é.** Cada padrão é ponderado por 1/s², onde s vem de medições
  replicadas ou de um modelo de variância.
- **Use quando.** O erro cresce com a concentração (heterocedasticidade),
  algo comum em faixas amplas. Sem pesos, os padrões altos dominam e o
  extremo baixo, que é onde está o LOD, fica mal descrito.
- **Fase:** S3.
- **Ref.** Miller & Miller (2010), ch. 5; Almeida, Castel-Branco & Falcão, *J. Chromatogr. B* 774 (2002) 215.

### `calibration.figures_of_merit` — LOD, LOQ, bandas, faixa linear

- **O que faz com seus dados.**
  - LOD = 3.3·s_y/x / m e LOQ = 10·s_y/x / m. Se você der brancos
    replicados, é usada a variante baseada no branco.
  - Banda de confiança da reta e banda de predição para medições novas.
  - Teste de linearidade: padrão dos resíduos e **teste de ajuste de
    Mandel** (linear contra quadrática).
  - **Limite superior da faixa linear**, marcado onde os resíduos se tornam
    sistemáticos. No UV-Vis costuma ficar por volta de A ≈ 1–1.5, por luz
    espúria, agregação ou efeitos policromáticos.
- **Fase:** S3 · **Ref.** ICH Q2(R2) (2023); Mandel, *The Statistical
  Analysis of Experimental Data* (1964).

### `calibration.inverse` — Concentração de uma incógnita, com barra de erro

- **O que é.** A partir de um sinal medido y₀ (média de k réplicas), calcula
  x₀ = (y₀ − b)/m e seu desvio padrão:
  s(x₀) = (s_y/x / m)·√(1/k + 1/n + (y₀ − ȳ)² / (m²·Σ(xᵢ − x̄)²)).
- **O que faz com seus dados.** Toda concentração que a cinética usa leva
  sua incerteza. A incerteza é maior longe do centro da calibração.
- **Use quando.** Sempre que você reportar concentrações. Medir réplicas da
  incógnita (k maior) é a forma mais barata de diminuir a barra de erro.
- **Fase:** S3 · **Ref.** Miller & Miller (2010), §5.6.

### `calibration.cls` — Quantificação multicomponente (espectro completo)

- **O que é.** Mínimos quadrados clássicos: o espectro da mistura é uma
  combinação linear dos espectros dos componentes puros,
  A(λ) = Σ cᵢ·εᵢ(λ)·l. É resolvido sobre todos os comprimentos de onda.
- **O que faz com seus dados.** Devolve a concentração de cada componente
  ± EP a partir de um só espectro, junto com o espectro residual, que revela
  os componentes que você não incluiu.
- **Use quando.** Você tem misturas de corantes, ou um corante mais um
  intermediário ou produto conhecido, e um só comprimento de onda está
  contaminado por sobreposição.
- **Cuidado.** É preciso incluir todas as espécies absorventes. Um resíduo
  com estrutura significa que falta alguma.
- **Fase:** S3. Os métodos inversos (PLS) ficam para depois, para quando não
  se tiverem os espectros puros.
- **Ref.** Haaland & Thomas, *Anal. Chem.* 60 (1988) 1193.
