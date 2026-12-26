/** Story generation pipeline: script -> cast -> voice each line (in parallel) -> join. */

import { chat, DEFAULT_TTS_MODEL, tts, type SarvamConfig } from './sarvam.ts';
import { assignVoices, buildMessages, parseScript, type CastLine, type StoryRequest } from './script.ts';
import { speakersForCast } from './voices.ts';
import { joinWavs, durationSeconds, parseWav } from './wav.ts';

export type Stage = 'writing' | 'voicing' | 'mixing' | 'done';

export interface Progress {
  stage: Stage;
  title?: string;
  lines?: CastLine[];
  voiced: number;
  total: number;
}

export interface GeneratedLine extends CastLine {
  index: number;
  wav: Uint8Array;
  start: number;
  seconds: number;
}

export interface GeneratedStory {
  title: string;
  request: StoryRequest;
  lines: GeneratedLine[];
  wav: Uint8Array;
  seconds: number;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function generateStory(
  cfg: SarvamConfig,
  req: StoryRequest,
  onProgress: (p: Progress) => void = () => {},
  opts: { concurrency?: number; signal?: { cancelled: boolean } } = {},
): Promise<GeneratedStory> {
  const check = () => {
    if (opts.signal?.cancelled) throw new Error('Cancelled');
  };
  onProgress({ stage: 'writing', voiced: 0, total: 0 });
  const reply = await chat(cfg, buildMessages(req));
  check();
  const { title, lines } = parseScript(reply);
  const assigned = assignVoices(lines, req);
  // Each line records the voice that actually speaks it, which differs from the pick on bulbul:v3.
  const speakers = speakersForCast(assigned.map((ln) => ln.voice), cfg.ttsModel || DEFAULT_TTS_MODEL);
  const cast = assigned.map((ln) => ({ ...ln, voice: speakers.get(ln.voice)! }));
  onProgress({ stage: 'voicing', title, lines: cast, voiced: 0, total: cast.length });

  let voiced = 0;
  const clips = await mapLimit(cast, opts.concurrency ?? 4, async (ln) => {
    check();
    const wav = await tts(cfg, ln.text, { languageCode: req.language, speaker: ln.voice });
    onProgress({ stage: 'voicing', title, lines: cast, voiced: ++voiced, total: cast.length });
    return wav;
  });
  check();

  onProgress({ stage: 'mixing', title, lines: cast, voiced, total: cast.length });
  const joined = joinWavs(clips);
  const out: GeneratedLine[] = cast.map((ln, i) => ({
    ...ln,
    index: i,
    wav: clips[i],
    start: joined.starts[i],
    seconds: durationSeconds(parseWav(clips[i])),
  }));
  onProgress({ stage: 'done', title, lines: cast, voiced, total: cast.length });
  return { title, request: req, lines: out, wav: joined.wav, seconds: joined.seconds };
}

/** Short sample for previewing a voice. */
export const PREVIEW_TEXT: Record<string, string> = {
  'hi-IN': 'नमस्ते! आज मैं आपको एक प्यारी सी कहानी सुनाऊँगी।',
  'en-IN': 'Hello! Tonight I will tell you a lovely little story.',
  'bn-IN': 'নমস্কার! আজ আমি তোমাকে একটা সুন্দর গল্প শোনাব।',
  'ta-IN': 'வணக்கம்! இன்று உங்களுக்கு ஒரு அழகான கதை சொல்கிறேன்.',
  'te-IN': 'నమస్కారం! ఈ రోజు మీకు ఒక అందమైన కథ చెబుతాను.',
  'kn-IN': 'ನಮಸ್ಕಾರ! ಇಂದು ನಿಮಗೆ ಒಂದು ಸುಂದರ ಕಥೆ ಹೇಳುತ್ತೇನೆ.',
  'ml-IN': 'നമസ്കാരം! ഇന്ന് ഞാൻ നിങ്ങൾക്ക് ഒരു മനോഹരമായ കഥ പറഞ്ഞുതരാം.',
  'mr-IN': 'नमस्कार! आज मी तुम्हाला एक छान गोष्ट सांगणार आहे.',
  'gu-IN': 'નમસ્તે! આજે હું તમને એક સુંદર વાર્તા કહીશ.',
  'pa-IN': 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਅੱਜ ਮੈਂ ਤੁਹਾਨੂੰ ਇੱਕ ਸੋਹਣੀ ਕਹਾਣੀ ਸੁਣਾਵਾਂਗਾ।',
  'od-IN': 'ନମସ୍କାର! ଆଜି ମୁଁ ଆପଣଙ୍କୁ ଗୋଟିଏ ସୁନ୍ଦର ଗପ ଶୁଣାଇବି।',
};
