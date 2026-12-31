export type Spectrogram = {
  fftSize: number;
  hop: number;
  frames: number;
  bins: number;
  magnitudes: Float32Array;
  peaks: Float32Array;
};

export function hannWindow(size: number): Float32Array {
  const window = new Float32Array(size);
  if (size === 1) {
    window[0] = 1;
    return window;
  }
  for (let i = 0; i < size; i++) {
    window[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (size - 1)));
  }
  return window;
}

function isPowerOfTwo(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

export function fftRadix2(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  if (n !== imag.length || !isPowerOfTwo(n)) {
    throw new Error("FFT size must be a matching power of two.");
  }

  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i]!;
      real[i] = real[j]!;
      real[j] = tr;
      const ti = imag[i]!;
      imag[i] = imag[j]!;
      imag[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wLenR = Math.cos(angle);
    const wLenI = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let k = 0; k < half; k++) {
        const even = i + k;
        const odd = even + half;
        const or = real[odd]! * wr - imag[odd]! * wi;
        const oi = real[odd]! * wi + imag[odd]! * wr;
        real[odd] = real[even]! - or;
        imag[odd] = imag[even]! - oi;
        real[even] = real[even]! + or;
        imag[even] = imag[even]! + oi;
        const nextWr = wr * wLenR - wi * wLenI;
        wi = wr * wLenI + wi * wLenR;
        wr = nextWr;
      }
    }
  }
}

export function peakEnvelope(samples: Float32Array, buckets: number): Float32Array {
  const peaks = new Float32Array(Math.max(1, buckets));
  if (samples.length === 0) return peaks;
  const width = samples.length / peaks.length;
  for (let b = 0; b < peaks.length; b++) {
    const start = Math.floor(b * width);
    const end = Math.min(samples.length, Math.floor((b + 1) * width));
    let peak = 0;
    for (let i = start; i < end; i++) {
      const mag = Math.abs(samples[i]!);
      if (mag > peak) peak = mag;
    }
    peaks[b] = peak;
  }
  return peaks;
}

export function stftSpectrogram(
  samples: Float32Array,
  fftSize = 1024,
  hop = 256,
): Spectrogram {
  if (!isPowerOfTwo(fftSize)) throw new Error("fftSize must be a power of two.");
  const window = hannWindow(fftSize);
  const bins = fftSize / 2;
  const frames = Math.max(1, Math.floor(Math.max(0, samples.length - fftSize) / hop) + 1);
  const magnitudes = new Float32Array(frames * bins);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);

  for (let frame = 0; frame < frames; frame++) {
    const offset = frame * hop;
    real.fill(0);
    imag.fill(0);
    for (let i = 0; i < fftSize; i++) {
      const sample = offset + i < samples.length ? samples[offset + i]! : 0;
      real[i] = sample * window[i]!;
    }
    fftRadix2(real, imag);
    for (let bin = 0; bin < bins; bin++) {
      const mag = Math.hypot(real[bin]!, imag[bin]!);
      magnitudes[frame * bins + bin] = mag;
    }
  }

  return {
    fftSize,
    hop,
    frames,
    bins,
    magnitudes,
    peaks: peakEnvelope(samples, 512),
  };
}

export function magnitudeDb(value: number, floor = 1e-8): number {
  return 20 * Math.log10(Math.max(value, floor));
}
