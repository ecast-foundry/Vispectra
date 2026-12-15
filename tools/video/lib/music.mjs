// ============================================================
// VIDEO — THE TUTORIALS' MUSIC AND CLICKS
// ============================================================
// The silent tutorials have no voice; an instrumental bed (one track
// for all of them, made once with ElevenLabs Music and kept in
// out/_audio/) and a soft tick on each click. The prompt is here so
// the track can be made again; its hash names the file, so a changed
// prompt makes a new one.
// ============================================================
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Jazzy lo-fi hip hop: harmonically rich (extended chords, reharmonized
// turnarounds), a real groove, a clean mix that sounds good on its own.
const PROMPT = 'Jazzy lo-fi hip hop instrumental, around 84 BPM, laid-back swung boom-bap groove: warm round kick, '
  + 'crisp dusty snare with ghost notes, loose swung hi-hats. Warm Rhodes electric piano voicing lush extended chords '
  + '(major 9ths, minor 11ths, dominant 13ths with altered tensions), smooth reharmonized ii-V-I turnarounds and '
  + 'tritone substitutions, chromatic passing chords. A melodic electric bass with tasteful fills and slides, '
  + 'occasional muted jazz guitar licks and a soft vibraphone countermelody. Subtle vinyl crackle and tape warmth. '
  + 'Musically sophisticated and groovy, inviting and focused, clean punchy modern mix with full low end, '
  + 'steady energy as background for a science tutorial video, no vocals, no vocal chops, no spoken words.';
const LENGTH_S = 240;

/** The bed (mp3) in `dir`, made once. */
export function musicFor(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const key = crypto.createHash('sha1').update(`${PROMPT}|${LENGTH_S}`).digest('hex').slice(0, 10);
  const file = path.join(dir, `bed-${key}.mp3`);
  if (fs.existsSync(file)) return file;
  console.log('  music: composing the bed (ElevenLabs Music)…');
  // (The body as JSON: the CLI reads --prompt as the start of the deprecated --music-prompt.*.)
  const body = { prompt: PROMPT, music_length_ms: LENGTH_S * 1000, model_id: 'music_v2_5', force_instrumental: true };
  execFileSync('elevenlabs', ['music', 'compose', '--json', JSON.stringify(body), '--output', file], { stdio: ['ignore', 'inherit', 'inherit'] });
  return file;
}

/** A soft tick (wav) in `dir`, made with ffmpeg. */
export function clickFor(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'tick.wav');
  if (fs.existsSync(file)) return file;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i',
    "aevalsrc='0.55*sin(2*PI*1650*t)*exp(-t*170)+0.4*sin(2*PI*820*t)*exp(-t*95)+0.12*(random(1)-0.5)*exp(-t*400)':d=0.09:s=48000",
    '-af', 'afade=t=in:d=0.002,lowpass=f=5000', file]);
  return file;
}
