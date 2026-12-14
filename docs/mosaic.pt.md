# Mosaico: várias figuras numa só

> [English](mosaic.md) · [Español](mosaic.es.md) · Português

A distribuição da aba [Infográfico](infographic.pt.md): como os painéis se
organizam, suas letras e a legenda única. Os painéis são adicionados em
*Gráfico* (**Adicionar ao infográfico**, na aba **Mais**) e organizados na
aba Infográfico.

![Adicionar ao infográfico](img/pt/mosaic-panel.webp "Em Gráfico, aba Mais: a figura tal como é exportada vira um painel, com seu arquivo e sua receita.")

![Um mosaico de três painéis](img/pt/tpl-feature.webp "Três painéis: um em toda a largura (span 2) e dois embaixo, com letras (a), (b), (c) e uma só legenda em cima.")

Opções:

| Opção | Valores |
| --- | --- |
| Colunas | 1–4 |
| Letras | (a) a) a (A) A) A, ou sem letras (um painel sozinho não leva) |
| Posição | no canto superior esquerdo do painel (sobre a margem), ou acima |
| Legenda | a de cada painel, ou **uma** compartilhada em cima, embaixo ou à direita |
| Espaçamento | entre painéis, em px |

**A legenda compartilhada** tem uma entrada para cada amostra do projeto
([amostras](samples.pt.md)), apareça em que painel aparecer, e depois as
outras curvas sem repetir. Então cada painel é desenhado sem sua própria
legenda. Com amostras, uma amostra aparece igual em todos os painéis, então
uma só legenda a nomeia em todos.

**Tamanhos.** Os painéis mantêm seu tamanho: o texto mede o mesmo em todos.
Os gráficos com o mesmo tamanho de moldura ficam alinhados. Um painel
sozinho na sua fileira fica centralizado; para que ocupe toda a largura, dê
a esse gráfico uma moldura tão larga quanto o mosaico antes de adicioná-lo
(o botão ⇔ diz quanto).

Um painel é uma foto: se depois você mudar a cor de uma amostra, o painel
não muda; **Redesenhar painéis** os desenha de novo a partir dos seus
arquivos. Os painéis ficam guardados no navegador (IndexedDB) entre sessões.

Código: `src/services/mosaic.js` (distribuição, letras, legenda
compartilhada, composição; puro), `src/ui/infographicPanel.js` (a aba,
pré-visualização, exportação).
