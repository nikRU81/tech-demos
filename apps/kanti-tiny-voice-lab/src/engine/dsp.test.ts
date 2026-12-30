import { describe, expect, it } from "vitest";
import { fftRadix2, hannWindow, peakEnvelope, stftSpectrogram } from "./dsp.ts";

describe("dsp", () => {
  it("finds the bin of a 1 kHz sine with a radix-2 FFT", () => {
    const n = 1024;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    const freq = 1000;
    const rate = 24000;
    for (let i = 0; i < n; i++) real[i] = Math.sin((2 * Math.PI * freq * i) / rate);
    fftRadix2(real, imag);
    let bestBin = 0;
    let bestMag = 0;
    for (let bin = 1; bin < n / 2; bin++) {
      const mag = Math.hypot(real[bin]!, imag[bin]!);
      if (mag > bestMag) {
        bestMag = mag;
        bestBin = bin;
      }
    }
    const expected = Math.round((freq * n) / rate);
    expect(Math.abs(bestBin - expected)).toBeLessThanOrEqual(1);
    expect(bestMag).toBeGreaterThan(10);
  });

  it("builds a Hann STFT and a peak envelope from PCM", () => {
    const samples = new Float32Array(4096);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = Math.sin((2 * Math.PI * 440 * i) / 24000);
    }
    const spec = stftSpectrogram(samples, 1024, 256);
    expect(spec.frames).toBeGreaterThan(4);
    expect(spec.bins).toBe(512);
    expect(spec.magnitudes.length).toBe(spec.frames * spec.bins);
    expect(Math.max(...spec.magnitudes)).toBeGreaterThan(1);
    const peaks = peakEnvelope(samples, 32);
    expect(peaks.length).toBe(32);
    expect(Math.max(...peaks)).toBeGreaterThan(0.9);
    expect(hannWindow(8)[0]).toBeCloseTo(0, 5);
  });
});
