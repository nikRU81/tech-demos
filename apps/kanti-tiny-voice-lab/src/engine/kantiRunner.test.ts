import { describe, expect, it } from "vitest";
import {
  SAMPLE_RATE,
  encodeWav,
  fnv1aPcm,
  synthesize,
  wavLooksValid,
} from "./kantiRunner.ts";

describe("kantiRunner", () => {
  it("synthesizes real 24 kHz PCM that matches the official checksum", async () => {
    const result = await synthesize("Hello! Welcome to Kanti.");
    expect(result.sampleRate).toBe(SAMPLE_RATE);
    expect(result.pcm.length).toBe(47232);
    expect(result.checksum).toBe(1664560721);
    expect(fnv1aPcm(result.pcm)).toBe(1664560721);
    expect(result.pcm.some((sample) => sample !== 0)).toBe(true);
    expect(result.samples.length).toBe(result.pcm.length);
    expect(result.durationSec).toBeCloseTo(47232 / 24000, 5);
    expect(result.synthMs).toBeGreaterThan(0);
    expect(result.rtf).toBeGreaterThan(0);
    expect(wavLooksValid(result.wav, result.pcm.length)).toBe(true);
    expect(encodeWav(result.pcm).byteLength).toBe(44 + result.pcm.length * 2);
  }, 30000);
});
