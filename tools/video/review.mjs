#!/usr/bin/env node
// ============================================================
// VIDEO — THE SCRIPTS, TO READ (tools/video/guiones/<lang>.md)
// ============================================================
// One document per language from tools/video/scripts/: each video
// with its YouTube title and description, and scene by scene what is
// on screen and what is said or written. Also the characters of voice
// (what ElevenLabs charges) and how long they last.
//
//   node tools/video/review.mjs
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, PLAYLISTS, END_CARD, DESCRIPTION_FOOTER } from './scripts/common.mjs';
import v1 from './scripts/v1-vispectra.mjs';
import v2 from './scripts/v2-ejemplos.mjs';
import v3 from './scripts/v3-lote.mjs';
import tutorials from './scripts/tutorials.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
export const VIDEOS = [v1, v2, v3, ...tutorials].sort((a, b) => a.order - b.order);

// Measured on Edgar's voice (eleven_v4): about 15.4 characters a second.
const CHARS_PER_SECOND = 15.4;
// A caption stays long enough to be read twice: ~14 characters a second, at least 3 s.
const captionSeconds = (s) => Math.max(3, s.length / 14 * 2);

const L = {
  es: { voiced: 'Con voz', silent: 'Mudos, con texto en pantalla', screen: 'En pantalla', said: 'Voz', written: 'Texto', lower: 'Rótulo',
    title: 'Título', desc: 'Descripción', chars: 'caracteres de voz', about: 'duración aprox.', total: 'Voz en total', end: 'Tarjeta final',
    head: 'Guiones de los videos', note: 'Generado por `node tools/video/review.mjs` desde `tools/video/scripts/`. Para cambiar un texto, cámbialo allí.' },
  en: { voiced: 'With voice', silent: 'Silent, with on-screen text', screen: 'On screen', said: 'Voice', written: 'Text', lower: 'Lower third',
    title: 'Title', desc: 'Description', chars: 'characters of voice', about: 'about', total: 'Voice in all', end: 'End card',
    head: 'Video scripts', note: 'Made by `node tools/video/review.mjs` from `tools/video/scripts/`. To change a text, change it there.' },
  pt: { voiced: 'Com voz', silent: 'Mudos, com texto na tela', screen: 'Na tela', said: 'Voz', written: 'Texto', lower: 'Legenda',
    title: 'Título', desc: 'Descrição', chars: 'caracteres de voz', about: 'duração aprox.', total: 'Voz no total', end: 'Cartão final',
    head: 'Roteiros dos vídeos', note: 'Gerado por `node tools/video/review.mjs` a partir de `tools/video/scripts/`. Para mudar um texto, mude-o lá.' },
};

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function doc(lang) {
  const l = L[lang];
  const out = [`# ${l.head} — ${PLAYLISTS[lang].title}`, '', `> ${l.note}`, '', `_${PLAYLISTS[lang].description}_`, ''];
  let totalChars = 0;
  for (const [group, list] of [[l.voiced, VIDEOS.filter((v) => v.voice)], [l.silent, VIDEOS.filter((v) => !v.voice)]]) {
    out.push(`## ${group}`, '');
    for (const v of list) {
      out.push(`### ${v.order}. ${v.title[lang]}`, '', `**${l.desc}:** ${v.description[lang]}`, '');
      let chars = 0, secs = 0;
      if (v.voice) {
        out.push(`| # | ${l.screen} | ${l.lower} | ${l.said} |`, '|---|---|---|---|');
        v.scenes.forEach((s, i) => {
          const said = s.voice?.[lang] ?? '';
          chars += said.length;
          secs += said ? said.length / CHARS_PER_SECOND + 0.8 : 3;
          out.push(`| ${i + 1} | ${cell(s.shot)} | ${cell(s.lower?.[lang] ?? '')} | ${cell(said)} |`);
        });
        totalChars += chars;
        out.push('', `_${chars} ${l.chars} · ${l.about} ${mmss(secs + 6)}_`, '');
      } else {
        out.push(`| # | ${l.screen} | ${l.written} |`, '|---|---|---|');
        v.scenes.forEach((s, i) => {
          secs += captionSeconds(s.text[lang]) + 1.5;
          out.push(`| ${i + 1} | ${cell(s.shot)} | ${cell(s.text[lang])} |`);
        });
        out.push('', `_${l.about} ${mmss(secs + 6)}_`, '');
      }
    }
  }
  out.push(`## ${l.end}`, '', ...END_CARD.lines[lang].map((x) => `- ${x}`), `- ${END_CARD.credit}`, '',
    '```text', DESCRIPTION_FOOTER[lang], '```', '', `**${l.total}:** ${totalChars} ${l.chars}.`, '');
  return { text: out.join('\n'), totalChars };
}

const outDir = path.join(DIR, 'guiones');
fs.mkdirSync(outDir, { recursive: true });
let all = 0;
for (const lang of LANGS) {
  const { text, totalChars } = doc(lang);
  fs.writeFileSync(path.join(outDir, `${lang}.md`), text);
  all += totalChars;
  console.log(`tools/video/guiones/${lang}.md  (${totalChars} characters of voice)`);
}
console.log(`voice, three languages: ${all} characters`);
