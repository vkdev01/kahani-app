/** User settings. The API key lives in the OS keychain/keystore; the rest in a JSON file. */

import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import { DEFAULT_CHAT_MODEL, DEFAULT_TTS_MODEL, type SarvamConfig } from '@/core/sarvam';

const KEY_NAME = 'sarvam_api_key';
const isWeb = Platform.OS === 'web';

export interface Prefs {
  language: string;
  chatModel: string;
  /** Leave empty to use bulbul:v4-flash. Voice ids are model-specific. */
  ttsModel: string;
}

const DEFAULT_PREFS: Prefs = { language: 'hi-IN', chatModel: DEFAULT_CHAT_MODEL, ttsModel: '' };

interface State {
  loaded: boolean;
  apiKey: string;
  prefs: Prefs;
}

let state: State = { loaded: false, apiKey: '', prefs: DEFAULT_PREFS };
const listeners = new Set<() => void>();
const emit = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

const prefsFile = () => new File(Paths.document, 'prefs.json');

async function readKey(): Promise<string> {
  if (isWeb) return globalThis.localStorage?.getItem(KEY_NAME) ?? '';
  return (await SecureStore.getItemAsync(KEY_NAME)) ?? '';
}

async function readPrefs(): Promise<Prefs> {
  try {
    const raw = isWeb ? globalThis.localStorage?.getItem('prefs') : prefsFile().exists ? await prefsFile().text() : null;
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function loadSettings(): Promise<void> {
  if (state.loaded) return;
  const [apiKey, prefs] = await Promise.all([readKey().catch(() => ''), readPrefs()]);
  emit({ loaded: true, apiKey, prefs });
}

export async function saveApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (isWeb) {
    if (trimmed) globalThis.localStorage?.setItem(KEY_NAME, trimmed);
    else globalThis.localStorage?.removeItem(KEY_NAME);
  } else if (trimmed) {
    await SecureStore.setItemAsync(KEY_NAME, trimmed);
  } else {
    await SecureStore.deleteItemAsync(KEY_NAME);
  }
  emit({ apiKey: trimmed });
}

export async function savePrefs(patch: Partial<Prefs>): Promise<void> {
  const prefs = { ...state.prefs, ...patch };
  const json = JSON.stringify(prefs);
  if (isWeb) globalThis.localStorage?.setItem('prefs', json);
  else prefsFile().write(json);
  emit({ prefs });
}

export function sarvamConfig(): SarvamConfig {
  return {
    apiKey: state.apiKey,
    chatModel: state.prefs.chatModel || DEFAULT_CHAT_MODEL,
    ttsModel: state.prefs.ttsModel.trim() || DEFAULT_TTS_MODEL,
  };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useSettings(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export const maskKey = (key: string) => (key.length > 10 ? `${key.slice(0, 5)}••••••${key.slice(-4)}` : '••••');
