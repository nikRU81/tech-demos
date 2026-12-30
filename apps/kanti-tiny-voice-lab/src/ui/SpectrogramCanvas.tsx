import { useEffect, useRef } from "react";
import { magnitudeDb, type Spectrogram } from "../engine/dsp.ts";

type Props = {
  spectrogram: Spectrogram | null;
  progress: number;
};

function colorFor(db: number): string {
  const t = Math.max(0, Math.min(1, (db + 80) / 80));
  const r = Math.round(8 + t * 240);
  const g = Math.round(20 + t * 180);
  const b = Math.round(40 + (1 - t) * 80);
  return `rgb(${r} ${g} ${b})`;
}

export function SpectrogramCanvas({ spectrogram, progress }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    ctx.fillStyle = "#071018";
    ctx.fillRect(0, 0, width, height);
    if (!spectrogram) return;
    const image = ctx.createImageData(width, height);
    for (let x = 0; x < width; x++) {
      const frame = Math.min(
        spectrogram.frames - 1,
        Math.floor((x / width) * spectrogram.frames),
      );
      for (let y = 0; y < height; y++) {
        const bin = Math.min(
          spectrogram.bins - 1,
          Math.floor(((height - 1 - y) / height) * spectrogram.bins),
        );
        const mag = spectrogram.magnitudes[frame * spectrogram.bins + bin] ?? 0;
        const color = colorFor(magnitudeDb(mag));
        const match = color.match(/\d+/g);
        const idx = (y * width + x) * 4;
        image.data[idx] = Number(match?.[0] ?? 0);
        image.data[idx + 1] = Number(match?.[1] ?? 0);
        image.data[idx + 2] = Number(match?.[2] ?? 0);
        image.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    const playX = Math.max(0, Math.min(1, progress)) * width;
    ctx.strokeStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(playX, 0);
    ctx.lineTo(playX, height);
    ctx.stroke();
  }, [spectrogram, progress]);

  return (
    <canvas
      ref={ref}
      width={960}
      height={220}
      className="h-[220px] w-full rounded-lg border border-teal-900/60 bg-[#071018]"
      data-testid="spectrogram"
    />
  );
}
