/** Direct Sarvam API calls with the user's own key (no backend). Works in React Native and Node. */

import { speakerForModel } from './voices.ts';

export const SARVAM_BASE_URL = 'https://api.sarvam.ai';
export const DEFAULT_CHAT_MODEL = 'sarvam-105b-conversations';
export const DEFAULT_TTS_MODEL = 'bulbul:v4-flash';

/** Models that think before answering: they get a bigger token budget and a short effort. */
const REASONING_MODELS = new Set(['sarvam-105b', 'glm5.3-flash', 'deepseekv4.1-flash-1214', 'deepseekv4.1-flash-1017']);

export class SarvamError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface SarvamConfig {
  apiKey: string;
  chatModel?: string;
  ttsModel?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(cfg: SarvamConfig, path: string, body: unknown, timeoutMs = 90_000): Promise<any> {
  if (!cfg.apiKey) throw new SarvamError(401, 'Add your Sarvam API key in Settings first.');
  const doFetch = cfg.fetchImpl ?? fetch;
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await doFetch(`${cfg.baseUrl ?? SARVAM_BASE_URL}${path}`, {
        method: 'POST',
        headers: { 'api-subscription-key': cfg.apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (e: any) {
      throw new SarvamError(0, e?.name === 'AbortError' ? 'Sarvam took too long to answer.' : `Could not reach Sarvam: ${e?.message ?? e}`);
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 429 && attempt < 3) {
      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1500 * (attempt + 1));
      continue;
    }
    if (res.ok) return res.json();
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    if (res.status === 401 || res.status === 403) throw new SarvamError(res.status, 'Sarvam rejected the API key. Check it in Settings.');
    if (res.status === 402) throw new SarvamError(402, 'Out of Sarvam credits. Top up at indus.sarvam.ai/billing.');
    if (res.status === 429) throw new SarvamError(429, 'Sarvam is rate-limiting requests. Wait a moment and try again.');
    throw new SarvamError(res.status, `Sarvam error ${res.status}: ${detail}`);
  }
}

export async function chat(
  cfg: SarvamConfig,
  messages: { role: string; content: string }[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string> {
  const model = cfg.chatModel || DEFAULT_CHAT_MODEL;
  // Reasoning models think first, and reasoning tokens count against max_tokens.
  const reasoning = REASONING_MODELS.has(model);
  const data = await post(cfg, '/v2/chat/completions', {
    model,
    messages,
    max_tokens: opts.maxTokens ?? (reasoning ? 8000 : 2000),
    temperature: opts.temperature ?? 0.8,
    ...(reasoning ? { reasoning_effort: 'low' } : {}),
  });
  const choice = data?.choices?.[0];
  const content: string = choice?.message?.content ?? '';
  if (!content && choice?.finish_reason === 'length') {
    throw new SarvamError(0, 'The story writer ran out of room. Try a shorter story or the faster writer model.');
  }
  return content;
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** One line of speech as WAV bytes. */
export async function tts(
  cfg: SarvamConfig,
  text: string,
  opts: { languageCode: string; speaker: string; sampleRate?: number },
): Promise<Uint8Array> {
  const model = cfg.ttsModel || DEFAULT_TTS_MODEL;
  const data = await post(cfg, '/text-to-speech', {
    text,
    language_code: opts.languageCode,
    speaker: speakerForModel(opts.speaker, model),
    model,
    output_audio_codec: 'wav',
    speech_sample_rate: opts.sampleRate ?? 24000,
  });
  const audios: string[] = data?.audios ?? [];
  if (!audios.length) throw new SarvamError(0, 'Sarvam returned no audio for a line.');
  // Each entry is a complete WAV; a single line normally comes back as one.
  return base64ToBytes(audios[0]);
}

/** Cheap check that the key works (language ID on one word, a fraction of a paisa). */
export async function verifyKey(cfg: SarvamConfig): Promise<void> {
  await post(cfg, '/text-lid', { input: 'नमस्ते' }, 20_000);
}
