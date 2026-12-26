/** Voice previews: a short sample per voice + language, cached on disk (in memory on web). */

import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { PREVIEW_TEXT } from '@/core/generate';
import { DEFAULT_TTS_MODEL, tts } from '@/core/sarvam';
import { speakerForModel } from '@/core/voices';

import { sarvamConfig } from './settings';

const webCache = new Map<string, string>();

export async function previewUri(voice: string, language: string): Promise<string> {
  const cfg = sarvamConfig();
  // Keyed by the speaker actually used, so a changed v3 mapping never replays an old sample.
  const name = `preview_${cfg.ttsModel}_${speakerForModel(voice, cfg.ttsModel ?? DEFAULT_TTS_MODEL)}_${language}.wav`.replace(/[^\w.-]/g, '_');
  const sample = () => tts(cfg, PREVIEW_TEXT[language] ?? PREVIEW_TEXT['en-IN'], { languageCode: language, speaker: voice });

  if (Platform.OS === 'web') {
    if (!webCache.has(name)) webCache.set(name, URL.createObjectURL(new Blob([(await sample()) as BlobPart], { type: 'audio/wav' })));
    return webCache.get(name)!;
  }
  const file = new File(Paths.cache, name);
  if (!file.exists) file.write(await sample());
  return file.uri;
}
