// ============================================================
// VIDEO 2 (voice) — FROM SIX TECHNIQUES TO A POSTER
// ============================================================
// Real files and recipes from examples/; each scene opens one.
// ============================================================

export default {
  id: 'v2-ejemplos',
  voice: true,
  order: 2,
  title: {
    es: 'De seis técnicas a un cartel: UV-Vis, Raman, DRX, DRS, FTIR con Vispectra',
    en: 'From six techniques to a poster: UV-Vis, Raman, XRD, DRS, FTIR with Vispectra',
    pt: 'De seis técnicas a um pôster: UV-Vis, Raman, DRX, DRS, FTIR com o Vispectra',
  },
  description: {
    es: 'Seis archivos reales, cada uno con su receta: la cinética del azul de metileno, Raman de minerales, un difractograma de Rigaku, el band gap del TiO₂, el envejecimiento de un polímero en FTIR, estructuras químicas sobre la figura… y un cartel de 30 paneles.',
    en: 'Six real files, each with its recipe: methylene blue kinetics, Raman of minerals, a Rigaku diffractogram, the band gap of TiO₂, polymer ageing in FTIR, chemical structures on the figure… and a 30-panel poster.',
    pt: 'Seis arquivos reais, cada um com sua receita: a cinética do azul de metileno, Raman de minerais, um difratograma de Rigaku, o band gap do TiO₂, o envelhecimento de um polímero no FTIR, estruturas químicas sobre a figura… e um pôster de 30 painéis.',
  },
  scenes: [
    {
      shot: 'Ident, then the title card in the style of the page.',
      lower: { es: 'De seis técnicas a un cartel', en: 'From six techniques to a poster', pt: 'De seis técnicas a um pôster' },
      voice: {
        es: 'Seis técnicas, seis archivos reales, y lo que Vispectra hace con cada uno.',
        en: 'Six techniques, six real files, and what Vispectra does with each one.',
        pt: 'Seis técnicas, seis arquivos reais, e o que o Vispectra faz com cada um.',
      },
    },
    {
      shot: 'uv-vis/synthetic/uvvis_kinetics_MB_photobleaching.csv + recipes/uvvis_cinetica_fotodegradacion.yaml. The bands fall over time; the kinetics result zooms in. Chapter colour: Serie (violet).',
      lower: { es: 'UV-Vis · cinética de fotodegradación', en: 'UV-Vis · photodegradation kinetics', pt: 'UV-Vis · cinética de fotodegradação' },
      voice: {
        es: 'Azul de metileno degradándose bajo la luz: decenas de espectros en un solo archivo. La receta corrige el salto de lámpara, suaviza, resta la línea base y ajusta la cinética de pseudo-primer orden: la constante k, con su error.',
        en: 'Methylene blue breaking down under light: dozens of spectra in one file. The recipe corrects the lamp step, smooths, subtracts the baseline and fits pseudo-first-order kinetics: the rate constant k, with its error.',
        pt: 'Azul de metileno se degradando sob a luz: dezenas de espectros em um só arquivo. A receita corrige o salto da lâmpada, suaviza, subtrai a linha de base e ajusta a cinética de pseudo-primeira ordem: a constante k, com seu erro.',
      },
    },
    {
      shot: 'raman/synthetic/raman_minerals_fluorescence.csv + recipes/raman_minerales.yaml. Before/after: the fluorescence hump and the cosmic spikes vanish; peaks get their labels. Chapter colour: Limpiar (blue).',
      lower: { es: 'Raman · fluorescencia y rayos cósmicos', en: 'Raman · fluorescence and cosmic rays', pt: 'Raman · fluorescência e raios cósmicos' },
      voice: {
        es: 'Raman de minerales, con fondo de fluorescencia y rayos cósmicos. Una mediana quita los picos espurios, arPLS resta la fluorescencia, y cada pico queda marcado con su posición.',
        en: 'Raman of minerals, with a fluorescence background and cosmic rays. A median filter removes the spikes, arPLS subtracts the fluorescence, and every peak is marked with its position.',
        pt: 'Raman de minerais, com fundo de fluorescência e raios cósmicos. Uma mediana remove os picos espúrios, o arPLS subtrai a fluorescência, e cada pico fica marcado com sua posição.',
      },
    },
    {
      shot: 'xrd/public/rigaku_miniflex_CdO_In2O3.asc: the raw file shows *START, *STEP; the question "rebuild X?" accepted; recipes/xrd_patron.yaml applied. Chapter colour: Preparar (teal).',
      lower: { es: 'DRX · un archivo de Rigaku', en: 'XRD · a Rigaku file', pt: 'DRX · um arquivo de Rigaku' },
      voice: {
        es: 'Un difractograma de un Rigaku, con la X escrita en el encabezado. Vispectra propone reconstruirla, resta el fondo y marca las reflexiones.',
        en: 'A diffractogram from a Rigaku, with the X axis written in the header. Vispectra offers to rebuild it, subtracts the background and marks the reflections.',
        pt: 'Um difratograma de um Rigaku, com o eixo X escrito no cabeçalho. O Vispectra propõe reconstruí-lo, subtrai o fundo e marca as reflexões.',
      },
    },
    {
      shot: 'reflectance/public/drs_TiO2_300C_no_header_eu.csv: semicolons and decimal commas, no header; Kubelka–Munk, the Tauc plot, Eg ± error. Chapter colour: Medir (coral).',
      lower: { es: 'Reflectancia difusa · band gap', en: 'Diffuse reflectance · band gap', pt: 'Refletância difusa · band gap' },
      voice: {
        es: 'Reflectancia difusa de dióxido de titanio, en formato europeo y sin encabezado. Kubelka–Munk, la gráfica de Tauc, y el band gap con su incertidumbre.',
        en: 'Diffuse reflectance of titanium dioxide, in European format and without a header. Kubelka–Munk, the Tauc plot, and the band gap with its uncertainty.',
        pt: 'Refletância difusa de dióxido de titânio, em formato europeu e sem cabeçalho. Kubelka–Munk, o gráfico de Tauc e o band gap com sua incerteza.',
      },
    },
    {
      shot: 'ftir/synthetic/ftir_polymer_films_eu.csv + recipes/ftir_carbonilo_envejecimiento.yaml: %T to absorbance, rubber-band baseline, the carbonyl band area grows with ageing. Chapter colour: Escalar (gold).',
      lower: { es: 'FTIR · envejecimiento de un polímero', en: 'FTIR · polymer ageing', pt: 'FTIR · envelhecimento de um polímero' },
      voice: {
        es: 'FTIR de películas de polímero envejecidas. Transmitancia a absorbancia, línea base, y el área de la banda de carbonilo, que crece con el envejecimiento.',
        en: 'FTIR of aged polymer films. Transmittance to absorbance, a baseline, and the area of the carbonyl band, which grows as the film ages.',
        pt: 'FTIR de filmes de polímero envelhecidos. Transmitância para absorbância, linha de base e a área da banda de carbonila, que cresce com o envelhecimento.',
      },
    },
    {
      shot: 'Figure mode on the methylene-blue spectrum: λmax line, a note, the structure of methylene blue from the catalogue, the •OH radical and its half-headed arrow to the sulfur.',
      lower: { es: 'Estructuras químicas sobre la figura', en: 'Chemical structures on the figure', pt: 'Estruturas químicas sobre a figura' },
      voice: {
        es: 'Sobre cualquier figura, estructuras químicas desde SMILES o InChI, flechas de mecanismo y notas que se editan con un clic.',
        en: 'On any figure, chemical structures from SMILES or InChI, mechanism arrows, and notes you edit with a click.',
        pt: 'Sobre qualquer figura, estruturas químicas a partir de SMILES ou InChI, setas de mecanismo e notas que se editam com um clique.',
      },
    },
    {
      shot: 'Infographic: the 30-panel poster (TiO₂: XRD, DRS, Raman, photocatalysis); slow camera travel, then the whole sheet.',
      lower: { es: 'Cuatro técnicas · tres muestras · un cartel', en: 'Four techniques · three samples · one poster', pt: 'Quatro técnicas · três amostras · um pôster' },
      voice: {
        es: 'Y todo junto: cuatro técnicas y tres muestras de dióxido de titanio, en un cartel de treinta paneles. Hecho en el navegador.',
        en: 'And all of it together: four techniques and three titanium dioxide samples, in a thirty-panel poster. Made in the browser.',
        pt: 'E tudo junto: quatro técnicas e três amostras de dióxido de titânio, em um pôster de trinta painéis. Feito no navegador.',
      },
    },
    {
      shot: 'End card.',
      voice: {
        es: 'Los archivos y las recetas de estos ejemplos vienen con Vispectra. El enlace está en la descripción.',
        en: 'The files and recipes of these examples come with Vispectra. The link is in the description.',
        pt: 'Os arquivos e as receitas destes exemplos vêm com o Vispectra. O link está na descrição.',
      },
    },
  ],
};
