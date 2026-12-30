import { say, sampleRate as kantiSampleRate, wav as kantiWav } from "kanti-tts";

export const SAMPLE_RATE = 24000;
export const DEFAULT_SEED = 0x5eed1234;
export const ENGINE_BYTES = 259878;
export const ENGINE_LABEL = "254 KB";
export const SMALL_BYTES = 5678184;
export const SMALL_LABEL = "5.4 MB";

export type SynthesisResult = {
  text: string;
  seed: number;
  pcm: Int16Array;
  samples: Float32Array;
  sampleRate: typeof SAMPLE_RATE;
  synthMs: number;
  durationSec: number;
  rtf: number;
  checksum: number;
  wav: Uint8Array;
};

export function fnv1aPcm(pcm: Int16Array): number {
  let sum = 2166136261 >>> 0;
  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i]! & 0xffff;
    sum = Math.imul(sum ^ (v & 255), 16777619) >>> 0;
    sum = Math.imul(sum ^ (v >> 8), 16777619) >>> 0;
  }
  return sum >>> 0;
}

export function pcmToFloat32(pcm: Int16Array): Float32Array {
  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = pcm[i]! / 32768;
  return out;
}

export function encodeWav(pcm: Int16Array, rate = SAMPLE_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + pcm.length * 2);
  const view = new DataView(bytes.buffer);
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, pcm[i]!, true);
  return bytes;
}

export function wavLooksValid(bytes: Uint8Array, sampleCount: number): boolean {
  if (bytes.length !== 44 + sampleCount * 2) return false;
  const ascii = (start: number, n: number) =>
    String.fromCharCode(...bytes.subarray(start, start + n));
  if (ascii(0, 4) !== "RIFF" || ascii(8, 4) !== "WAVE") return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return (
    view.getUint16(20, true) === 1 &&
    view.getUint16(22, true) === 1 &&
    view.getUint32(24, true) === SAMPLE_RATE &&
    view.getUint16(34, true) === 16 &&
    view.getUint32(40, true) === sampleCount * 2
  );
}

export async function synthesize(
  text: string,
  seed = DEFAULT_SEED,
): Promise<SynthesisResult> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Введите английскую фразу.");
  const t0 = performance.now();
  const pcm = await say(trimmed, seed);
  const synthMs = performance.now() - t0;
  if (kantiSampleRate !== SAMPLE_RATE) {
    throw new Error(`Ожидалась частота ${SAMPLE_RATE} Гц.`);
  }
  if (pcm.length === 0) throw new Error("Kanti вернул пустой PCM.");
  const durationSec = pcm.length / SAMPLE_RATE;
  const wavBytes = encodeWav(pcm);
  const official = kantiWav(pcm);
  if (official.length !== wavBytes.length) {
    throw new Error("WAV encoder length mismatch.");
  }
  return {
    text: trimmed,
    seed,
    pcm,
    samples: pcmToFloat32(pcm),
    sampleRate: SAMPLE_RATE,
    synthMs,
    durationSec,
    rtf: durationSec > 0 ? synthMs / (durationSec * 1000) : 0,
    checksum: fnv1aPcm(pcm),
    wav: wavBytes,
  };
}
