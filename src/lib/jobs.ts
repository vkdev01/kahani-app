/** In-flight generations, kept outside React so they survive navigation. */

import { useSyncExternalStore } from 'react';

import { generateStory, type Progress } from '@/core/generate';
import type { StoryRequest } from '@/core/script';

import { newStoryId, saveStory } from './library';
import { sarvamConfig } from './settings';

export interface Job {
  id: string;
  request: StoryRequest;
  progress: Progress;
  error?: string;
  done: boolean;
}

let jobs: Record<string, Job> = {};
const signals: Record<string, { cancelled: boolean }> = {};
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const update = (id: string, patch: Partial<Job>) => {
  if (!jobs[id]) return;
  jobs = { ...jobs, [id]: { ...jobs[id], ...patch } };
  notify();
};

export function startStory(request: StoryRequest): string {
  const id = newStoryId();
  signals[id] = { cancelled: false };
  jobs = { ...jobs, [id]: { id, request, progress: { stage: 'writing', voiced: 0, total: 0 }, done: false } };
  notify();

  generateStory(sarvamConfig(), request, (progress) => update(id, { progress }), { signal: signals[id] })
    .then((story) => saveStory(id, story))
    .then(() => update(id, { done: true }))
    .catch((e: unknown) => {
      if (!signals[id]?.cancelled) update(id, { error: e instanceof Error ? e.message : String(e) });
    });
  return id;
}

export function cancelStory(id: string): void {
  if (signals[id]) signals[id].cancelled = true;
  const { [id]: _removed, ...rest } = jobs;
  jobs = rest;
  notify();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useJob = (id: string) => useSyncExternalStore(subscribe, () => jobs[id]);
