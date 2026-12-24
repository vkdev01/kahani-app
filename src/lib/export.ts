/** Download / share a story's audio. */

import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { fileName, storyAudio, storyAudioUri, type SavedStory } from './library';

const WAV = { mimeType: 'audio/wav', UTI: 'com.microsoft.waveform-audio' };

// Android 11+ won't let an app write into the root of Downloads, so the picker opens on Music.
const ANDROID_PICKER_START = 'content://com.android.externalstorage.documents/document/primary%3AMusic';

/** A copy with a readable file name, so the shared/saved file isn't called story.wav. */
function namedCopy(story: SavedStory): File {
  const out = new File(Paths.cache, fileName(story));
  if (out.exists) out.delete();
  storyAudio(story.id).copy(out);
  return out;
}

function webDownload(story: SavedStory): string {
  const a = document.createElement('a');
  a.href = storyAudioUri(story.id);
  a.download = fileName(story);
  a.click();
  return `Downloaded “${fileName(story)}”`;
}

export async function shareStory(story: SavedStory): Promise<string | void> {
  if (Platform.OS === 'web') return webDownload(story);
  const file = namedCopy(story);
  await Sharing.shareAsync(file.uri, { ...WAV, dialogTitle: story.title });
}

/**
 * Android: pick a folder (opens on Music) and write the file there.
 * iOS: open the share sheet, where "Save to Files" saves it.
 * Returns a message for the user, or null if they cancelled.
 */
export async function downloadStory(story: SavedStory): Promise<string | null> {
  if (Platform.OS === 'web') return webDownload(story);
  if (Platform.OS === 'android') {
    let dir: Directory;
    try {
      dir = await Directory.pickDirectoryAsync(ANDROID_PICKER_START);
    } catch {
      return null;
    }
    // Android only keeps the extension when it matches the MIME type it knows for it (audio/x-wav).
    const target = dir.createFile(fileName(story), 'audio/x-wav');
    target.write(await storyAudio(story.id).bytes());
    return `Saved “${fileName(story)}”`;
  }
  await shareStory(story);
  return null;
}
