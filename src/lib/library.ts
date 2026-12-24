/** Saved stories: documents/stories/<id>/{story.json, story.wav}. */

import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import type { GeneratedStory } from '@/core/generate';
import type { StoryRequest } from '@/core/script';

export interface SavedLine {
  index: number;
  speaker: string;
  text: string;
  voice: string;
  role: 'narrator' | 'character';
  start: number;
  seconds: number;
}

export interface SavedStory {
  id: string;
  title: string;
  createdAt: number;
  seconds: number;
  request: StoryRequest;
  lines: SavedLine[];
}

const isWeb = Platform.OS === 'web';
const root = () => new Directory(Paths.document, 'stories');
const storyDir = (id: string) => new Directory(root(), id);
export const storyAudio = (id: string) => new File(storyDir(id), 'story.wav');

// Web preview only: no app file system, so finished audio lives in memory until reload.
const webAudio = new Map<string, string>();
export const storyAudioUri = (id: string) => (isWeb ? (webAudio.get(id) ?? '') : storyAudio(id).uri);
const metaFile = (id: string) => new File(storyDir(id), 'story.json');

let stories: SavedStory[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const emit = (next: SavedStory[]) => {
  stories = [...next].sort((a, b) => b.createdAt - a.createdAt);
  listeners.forEach((l) => l());
};

export async function loadLibrary(): Promise<void> {
  if (loaded || isWeb) return;
  loaded = true;
  const dir = root();
  if (!dir.exists) {
    dir.create({ intermediates: true });
    return;
  }
  const found: SavedStory[] = [];
  for (const entry of dir.list()) {
    if (!(entry instanceof Directory)) continue;
    try {
      const meta = new File(entry, 'story.json');
      if (meta.exists) found.push(JSON.parse(await meta.text()));
    } catch {
      // skip a broken entry rather than hiding the whole library
    }
  }
  emit(found);
}

export const newStoryId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function saveStory(id: string, story: GeneratedStory): Promise<SavedStory> {
  const saved: SavedStory = {
    id,
    title: story.title,
    createdAt: Date.now(),
    seconds: story.seconds,
    request: story.request,
    lines: story.lines.map(({ wav: _wav, ...l }) => l),
  };
  if (isWeb) {
    webAudio.set(id, URL.createObjectURL(new Blob([story.wav as BlobPart], { type: 'audio/wav' })));
  } else {
    const dir = storyDir(id);
    if (!dir.exists) dir.create({ intermediates: true });
    storyAudio(id).write(story.wav);
    metaFile(id).write(JSON.stringify(saved));
  }
  emit([saved, ...stories.filter((s) => s.id !== id)]);
  return saved;
}

export function deleteStory(id: string): void {
  if (!isWeb) {
    const dir = storyDir(id);
    if (dir.exists) dir.delete();
  }
  emit(stories.filter((s) => s.id !== id));
}

export function deleteAllStories(): void {
  if (!isWeb && root().exists) root().delete();
  emit([]);
}

export function libraryBytes(): number {
  if (isWeb || !root().exists) return 0;
  return root().size ?? 0;
}

export function fileName(story: SavedStory): string {
  const safe = story.title.replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 60) || 'Kahani';
  return `${safe}.wav`;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useLibrary = () => useSyncExternalStore(subscribe, () => stories);
export const useStory = (id: string) => useSyncExternalStore(subscribe, () => stories.find((s) => s.id === id));
