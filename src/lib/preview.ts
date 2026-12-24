/** Voice previews: a short sample per voice + language, cached on disk. */

import { File, Paths } from 'expo-file-system';

import { PREVIEW_TEXT } from '@/core/generate';
import { tts } from '@/core/sarvam';

import { sarvamConfig } from './settings';

export async function previewUri(voice: string, language: string): Promise<string> {
  const cfg = sarvamConfig();
  const name = `preview_${cfg.ttsModel}_${voice}_${language}.wav`.replace(/[^\w.-]/g, '_');
  const file = new File(Paths.cache, name);
  if (!file.exists) {
    const wav = await tts(cfg, PREVIEW_TEXT[language] ?? PREVIEW_TEXT['en-IN'], { languageCode: language, speaker: voice });
    file.write(wav);
  }
  return file.uri;
}
