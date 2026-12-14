# Amostras e projetos

> [English](samples.md) · [Español](samples.es.md) · Português

Um **projeto** guarda as amostras de um trabalho. Cada amostra tem um
identificador (como um `\label` do LaTeX), um nome e um estilo: cor,
marcador e linha. Uma série que pertence a uma amostra é desenhada com esse
estilo em todas as figuras: a mesma amostra aparece igual no seu UV-vis, no
seu Raman e na sua DRX, e em qualquer comparação com outras amostras.

![O painel Amostras](img/pt/samples-panel.webp "Amostras, na aba Mais: o projeto, o que a legenda diz (o nome da amostra ou o da série) e os botões para criar, salvar e abrir.")

## Como uma série é vinculada

1. **À mão:** *Amostra* no painel de estilo da série (ou *Nenhuma* para
   deixá-la de fora). **Nova amostra a partir desta série** cria uma com seu
   nome e sua cor.
2. **Pelo nome da série:** contém o identificador da amostra, seu nome (3
   caracteres ou mais) ou uma das suas *palavras*, sem importar maiúsculas.
   Entre barras, uma palavra é uma expressão regular: `/fese.?0?1/`.
3. **Pelo nome do arquivo**, quando o arquivo tem uma só série:
   `raman_TiO2-A.csv` é a amostra `TiO2-A`.

As séries sem amostra usam a paleta sem as cores das amostras, assim uma
comparação nunca tira a cor de uma das suas amostras. Várias séries de uma
mesma amostra numa figura compartilham sua cor e usam os tipos de linha
seguintes. A legenda mostra o nome da amostra (ou o da série: *Legenda* no
painel; sempre o das séries quando uma amostra tem várias na figura). O
marcador da amostra é usado quando a figura desenha formas (*Marcadores nas
curvas*, *Só pontos*).

## O arquivo de projeto

É salvo pelo painel (*Salvar projeto*), aberto por ali ou solto junto com os
arquivos de dados. O navegador também lembra o último projeto entre
sessões; um arquivo novo não o apaga.

```yaml
vispectra: project
project: Tese de fotocatálise
legend: sample          # ou: series
samples:
  TiO2-A:
    name: TiO2 anatásio (sol-gel)
    color: '#2ca02c'
    marker: diamond     # circle square triangle diamond triangle_down cross plus star
    line: solid         # solid dashed dotted dashdot
    match: [anatase, anatásio]
  P25:
    name: P25 (comercial)
    color: '#9467bd'
```

Uma cor ou um marcador que falte é atribuído com um que nenhuma outra
amostra tenha.

Código: `src/services/samples.js` (vínculos e estilos, puro),
`src/ui/samplesPanel.js` (painel).
