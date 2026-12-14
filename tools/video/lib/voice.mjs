// ============================================================
// VIDEO — THE VOICE OF A VOICED VIDEO (ElevenLabs)
// ============================================================
// One clip per scene, in the author's cloned voice, with the time of
// every character (so a take can wait for a word: v.until('tabla')).
// Each clip is told what comes before and after it, so the joins sound
// like one reading. Kept in OUT/voice/ and made again only when its
// text (or its neighbours) change: a clip costs credits.
// Needs the ElevenLabs CLI, signed in (`elevenlabs` reads its keyring).
// ============================================================
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const VOICE_ID = 'iBucfOezLlwTzNKzePrx'; // "Edgar", the author's cloned voice
export const MODEL = 'eleven_v4';

const duration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());

/** [{ i, text, file, dur, chars, starts, ends } | null] per scene of `video`. */
export function voiceFor(video, lang, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const texts = video.scenes.map((s) => s.voice?.[lang] || '');
  return texts.map((text, i) => {
    if (!text) return null;
    const prev = texts.slice(0, i).filter(Boolean).at(-1) || '';
    const next = texts.slice(i + 1).find(Boolean) || '';
    const key = crypto.createHash('sha1').update(JSON.stringify([VOICE_ID, MODEL, lang, text, prev, next])).digest('hex');
    const base = path.join(dir, String(i).padStart(2, '0'));
    if (fs.existsSync(`${base}.json`)) {
      const old = JSON.parse(fs.readFileSync(`${base}.json`, 'utf8'));
      if (old.key === key && fs.existsSync(old.file)) return old;
    }
    console.log(`  voice ${i}: ${text.slice(0, 60)}…`);
    const out = execFileSync('elevenlabs', ['text-to-speech', 'convert_with_timestamps', '--voice-id', VOICE_ID, '--model-id', MODEL,
      '--language-code', lang, '--text', text, ...(prev ? ['--previous-text', prev] : []), ...(next ? ['--next-text', next] : []), '--format', 'json'],
    { encoding: 'utf8', maxBuffer: 256 << 20 });
    const d = JSON.parse(out);
    const file = `${base}.mp3`;
    fs.writeFileSync(file, Buffer.from(d.audio_base64, 'base64'));
    const a = d.alignment;
    const rec = { i, key, text, file, dur: duration(file), chars: a.characters.join(''), starts: a.character_start_times_seconds, ends: a.character_end_times_seconds };
    fs.writeFileSync(`${base}.json`, JSON.stringify(rec));
    return rec;
  });
}

/** Seconds into the clip where `word` begins (searching from character `from`); and where it was found. */
export function wordAt(clip, word, from = 0) {
  const k = clip.chars.toLowerCase().indexOf(word.toLowerCase(), from);
  if (k < 0) throw new Error(`voice ${clip.i}: "${word}" is not in "${clip.text}"`);
  return { s: clip.starts[k], k };
}

/** Subtitle cues of a clip that starts at `at` (s): one per sentence. */
export function cuesOf(clip, at) {
  const cues = [];
  const re = /[^.!?…]+[.!?…]*\s*/g;
  let m;
  while ((m = re.exec(clip.chars))) {
    const text = m[0].trim();
    if (!text) continue;
    const a = m.index + m[0].search(/\S/), b = m.index + m[0].trimEnd().length - 1;
    cues.push({ t0: at + clip.starts[a], t1: at + clip.ends[b], text });
  }
  return cues;
}
