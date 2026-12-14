// ============================================================
// VIDEO — WHAT EVERY VIDEO SHARES
// ============================================================
// The end card, the playlists, the YouTube text around each video.
// One object per language: es, en, pt (pt-BR, as the app).
// ============================================================

export const LANGS = ['es', 'en', 'pt'];
export const APP_URL = 'https://ecast-foundry.github.io/Vispectra/';
export const GUIDE_URL = 'https://ecast-foundry.github.io/Vispectra/docs.html';
export const REPO_URL = 'https://github.com/ecast-foundry/Vispectra';
export const DOI = '10.5281/zenodo.23177822';
export const AUTHOR = 'Edgar Castillo';
export const ORCID = '0009-0006-4268-3323';

/** The last card of every video (with the QR of APP_URL). */
export const END_CARD = {
  lines: {
    es: ['Gratis · código abierto · sin cuenta', 'Tus datos no salen de tu computadora'],
    en: ['Free · open source · no account', 'Your data never leave your computer'],
    pt: ['Grátis · código aberto · sem conta', 'Seus dados não saem do seu computador'],
  },
  credit: `${AUTHOR} · ORCID ${ORCID}`,
};

export const PLAYLISTS = {
  es: { title: 'Vispectra — tutoriales', description: 'Del archivo del equipo a la figura publicada: cómo usar Vispectra, técnica por técnica.' },
  en: { title: 'Vispectra — tutorials', description: "From the instrument's file to the published figure: how to use Vispectra, technique by technique." },
  pt: { title: 'Vispectra — tutoriais', description: 'Do arquivo do equipamento à figura publicada: como usar o Vispectra, técnica por técnica.' },
};

/** Below each video's own description on YouTube. */
export const DESCRIPTION_FOOTER = {
  es: `▶ Úsalo en tu navegador: ${APP_URL}
📖 Guía: ${GUIDE_URL}
💻 App de escritorio (Windows, Linux) y código: ${REPO_URL}
📄 Cítalo: https://doi.org/${DOI}

Vispectra es libre y gratuito (AGPL-3.0). Todo corre en tu dispositivo: sin cuenta, sin servidor, sin telemetría.
Hecho por ${AUTHOR}.`,
  en: `▶ Use it in your browser: ${APP_URL}
📖 Guide: ${GUIDE_URL}
💻 Desktop app (Windows, Linux) and code: ${REPO_URL}
📄 Cite it: https://doi.org/${DOI}

Vispectra is free and open source (AGPL-3.0). Everything runs on your device: no account, no server, no telemetry.
Made by ${AUTHOR}.`,
  pt: `▶ Use no seu navegador: ${APP_URL}
📖 Guia: ${GUIDE_URL}
💻 App para computador (Windows, Linux) e código: ${REPO_URL}
📄 Cite: https://doi.org/${DOI}

O Vispectra é livre e gratuito (AGPL-3.0). Tudo roda no seu dispositivo: sem conta, sem servidor, sem telemetria.
Feito por ${AUTHOR}.`,
};

export const TAGS = {
  es: ['Vispectra', 'espectroscopía', 'UV-Vis', 'Raman', 'FTIR', 'DRX', 'XPS', 'band gap', 'figuras científicas', 'ciencia de materiales', 'química', 'tutorial'],
  en: ['Vispectra', 'spectroscopy', 'UV-Vis', 'Raman', 'FTIR', 'XRD', 'XPS', 'band gap', 'scientific figures', 'materials science', 'chemistry', 'tutorial'],
  pt: ['Vispectra', 'espectroscopia', 'UV-Vis', 'Raman', 'FTIR', 'DRX', 'XPS', 'band gap', 'figuras científicas', 'ciência dos materiais', 'química', 'tutorial'],
};
