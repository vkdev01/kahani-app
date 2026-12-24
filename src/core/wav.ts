/** Minimal WAV (RIFF PCM) helpers: read the format, join clips with silence, measure length. */

export interface WavInfo {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  /** PCM bytes of the data chunk. */
  data: Uint8Array;
}

const ascii = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

export function parseWav(bytes: Uint8Array): WavInfo {
  if (bytes.length < 12 || ascii(bytes, 0) !== 'RIFF' || ascii(bytes, 8) !== 'WAVE') {
    throw new Error('Not a WAV file');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fmt: Omit<WavInfo, 'data'> | undefined;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = ascii(bytes, offset);
    let size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 'fmt ') {
      fmt = {
        channels: view.getUint16(body + 2, true),
        sampleRate: view.getUint32(body + 4, true),
        bitsPerSample: view.getUint16(body + 14, true),
      };
    } else if (id === 'data') {
      // Streaming encoders sometimes write 0 or 0xFFFFFFFF as the data size.
      if (size === 0 || body + size > bytes.length) size = bytes.length - body;
      if (!fmt) throw new Error('WAV data chunk before fmt chunk');
      return { ...fmt, data: bytes.subarray(body, body + size) };
    }
    offset = body + size + (size % 2);
  }
  throw new Error('WAV has no data chunk');
}

export function buildWav(info: Omit<WavInfo, 'data'>, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(44 + data.length);
  const view = new DataView(out.buffer);
  const write = (o: number, s: string) => [...s].forEach((c, i) => (out[o + i] = c.charCodeAt(0)));
  const blockAlign = (info.channels * info.bitsPerSample) / 8;
  write(0, 'RIFF');
  view.setUint32(4, 36 + data.length, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, info.channels, true);
  view.setUint32(24, info.sampleRate, true);
  view.setUint32(28, info.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, info.bitsPerSample, true);
  write(36, 'data');
  view.setUint32(40, data.length, true);
  out.set(data, 44);
  return out;
}

export function durationSeconds(info: Omit<WavInfo, 'data'> & { data: { length: number } }): number {
  return info.data.length / (info.sampleRate * info.channels * (info.bitsPerSample / 8));
}

/**
 * Join clips (same sample format) with `gapMs` of silence between them.
 * Returns the WAV plus each clip's start time, for highlighting the current line.
 */
export function joinWavs(clips: Uint8Array[], gapMs = 350): { wav: Uint8Array; starts: number[]; seconds: number } {
  if (!clips.length) throw new Error('No clips to join');
  const parsed = clips.map(parseWav);
  const fmt = parsed[0];
  for (const p of parsed) {
    if (p.sampleRate !== fmt.sampleRate || p.channels !== fmt.channels || p.bitsPerSample !== fmt.bitsPerSample) {
      throw new Error('Clips have different audio formats');
    }
  }
  const blockAlign = (fmt.channels * fmt.bitsPerSample) / 8;
  const gapBytes = Math.round((fmt.sampleRate * gapMs) / 1000) * blockAlign;
  const total = parsed.reduce((n, p) => n + p.data.length, 0) + gapBytes * (parsed.length - 1);
  const data = new Uint8Array(total);
  const bytesPerSecond = fmt.sampleRate * blockAlign;
  const starts: number[] = [];
  let at = 0;
  parsed.forEach((p, i) => {
    starts.push(at / bytesPerSecond);
    data.set(p.data, at);
    at += p.data.length + (i < parsed.length - 1 ? gapBytes : 0);
  });
  return { wav: buildWav(fmt, data), starts, seconds: total / bytesPerSecond };
}
