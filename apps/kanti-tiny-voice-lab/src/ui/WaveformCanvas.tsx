import { useEffect, useRef } from "react";

type Props = {
  peaks: Float32Array | null;
  progress: number;
};

export function WaveformCanvas({ peaks, progress }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    ctx.fillStyle = "#071018";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#163042";
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
    if (!peaks || peaks.length === 0) return;
    ctx.strokeStyle = "#5eead4";
    ctx.beginPath();
    for (let i = 0; i < peaks.length; i++) {
      const x = (i / (peaks.length - 1)) * width;
      const amp = peaks[i]! * (height * 0.42);
      ctx.moveTo(x, height / 2 - amp);
      ctx.lineTo(x, height / 2 + amp);
    }
    ctx.stroke();
    const playX = Math.max(0, Math.min(1, progress)) * width;
    ctx.strokeStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(playX, 0);
    ctx.lineTo(playX, height);
    ctx.stroke();
  }, [peaks, progress]);

  return (
    <canvas
      ref={ref}
      width={960}
      height={140}
      className="h-[140px] w-full rounded-lg border border-teal-900/60 bg-[#071018]"
      data-testid="waveform"
    />
  );
}
