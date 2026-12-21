"use client";

import { useEffect, useRef } from "react";
import { diffParams } from "@/domain/params";
import type { PartParams } from "@/domain/types";

type Props = {
  revisionA: PartParams;
  revisionB: PartParams;
};

const ISO = { cos: Math.cos(Math.PI / 6), sin: Math.sin(Math.PI / 6) };

function project(x: number, y: number, z: number, cx: number, cy: number, scale: number) {
  const px = (x - z) * ISO.cos * scale + cx;
  const py = (-y + (x + z) * ISO.sin) * scale + cy;
  return { px, py };
}

function drawHousing(
  ctx: CanvasRenderingContext2D,
  p: PartParams,
  cx: number,
  cy: number,
  scale: number,
  stroke: string,
  fill: string,
  alpha: number,
) {
  if (p.kind !== "housing") {
    return;
  }
  const r = p.outerDiaMm / 2;
  const h = p.lengthMm;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2;

  const pts = [
    project(-r, 0, -r, cx, cy, scale),
    project(r, 0, -r, cx, cy, scale),
    project(r, -h, -r, cx, cy, scale),
    project(-r, -h, -r, cx, cy, scale),
  ];
  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].px, pts[i].py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const top = [
    project(-r, 0, r, cx, cy, scale),
    project(r, 0, r, cx, cy, scale),
    project(r, 0, -r, cx, cy, scale),
    project(-r, 0, -r, cx, cy, scale),
  ];
  ctx.beginPath();
  ctx.moveTo(top[0].px, top[0].py);
  for (let i = 1; i < top.length; i++) {
    ctx.lineTo(top[i].px, top[i].py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < p.ribCount; i++) {
    const t = ((i + 1) / (p.ribCount + 1)) * h;
    const rib = project(0, -t, 0, cx, cy, scale);
    ctx.fillRect(rib.px - 4, rib.py - 8, 8, 16);
  }
  ctx.restore();
}

function drawFlange(
  ctx: CanvasRenderingContext2D,
  p: PartParams,
  cx: number,
  cy: number,
  scale: number,
  stroke: string,
  fill: string,
  alpha: number,
) {
  if (p.kind !== "flange") {
    return;
  }
  const r = p.outerDiaMm / 2;
  const t = p.thicknessMm;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  const face = [
    project(-r, 0, -r, cx, cy, scale),
    project(r, 0, -r, cx, cy, scale),
    project(r, 0, r, cx, cy, scale),
    project(-r, 0, r, cx, cy, scale),
  ];
  ctx.beginPath();
  ctx.moveTo(face[0].px, face[0].py);
  for (let i = 1; i < face.length; i++) {
    ctx.lineTo(face[i].px, face[i].py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const edge = [
    project(r, 0, -r, cx, cy, scale),
    project(r, -t, -r, cx, cy, scale),
    project(r, -t, r, cx, cy, scale),
    project(r, 0, r, cx, cy, scale),
  ];
  ctx.beginPath();
  ctx.moveTo(edge[0].px, edge[0].py);
  for (let i = 1; i < edge.length; i++) {
    ctx.lineTo(edge[i].px, edge[i].py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < p.holeCount; i++) {
    const angle = (i / p.holeCount) * Math.PI * 2;
    const hx = Math.cos(angle) * (r * 0.72);
    const hz = Math.sin(angle) * (r * 0.72);
    const hole = project(hx, -t / 2, hz, cx, cy, scale);
    ctx.fillStyle = "oklch(0.97 0 0)";
    ctx.beginPath();
    ctx.arc(hole.px, hole.py, 3 + p.holeDiaMm / 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  p: PartParams,
  cx: number,
  cy: number,
  scale: number,
  stroke: string,
  fill: string,
  alpha: number,
) {
  if (p.kind !== "frame") {
    return;
  }
  const l = p.lengthMm / 2;
  const w = p.widthMm / 2;
  const h = p.heightMm;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 2.5;

  const corners = [
    [-l, 0, -w],
    [l, 0, -w],
    [l, 0, w],
    [-l, 0, w],
    [-l, -h, -w],
    [l, -h, -w],
    [l, -h, w],
    [-l, -h, w],
  ];
  const edges: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  for (const [a, b] of edges) {
    const ca = corners[a];
    const cb = corners[b];
    const pa = project(ca[0], ca[1], ca[2], cx, cy, scale);
    const pb = project(cb[0], cb[1], cb[2], cx, cy, scale);
    ctx.beginPath();
    ctx.moveTo(pa.px, pa.py);
    ctx.lineTo(pb.px, pb.py);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  params: PartParams,
  cx: number,
  cy: number,
  scale: number,
  variant: "a" | "b",
) {
  const stroke = variant === "a" ? "oklch(0.55 0.02 250)" : "oklch(0.45 0.12 145)";
  const fill = variant === "a" ? "oklch(0.92 0.02 250 / 0.35)" : "oklch(0.88 0.06 145 / 0.45)";
  const alpha = variant === "a" ? 0.55 : 0.95;

  switch (params.kind) {
    case "housing":
      drawHousing(ctx, params, cx, cy, scale, stroke, fill, alpha);
      break;
    case "flange":
      drawFlange(ctx, params, cx, cy, scale, stroke, fill, alpha);
      break;
    case "frame":
      drawFrame(ctx, params, cx, cy, scale, stroke, fill, alpha);
      break;
    default: {
      const _never: never = params;
      return _never;
    }
  }
}

export function IsometricView({ revisionA, revisionB }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "oklch(0.985 0 0)";
    ctx.fillRect(0, 0, w, h);

    const maxDim =
      revisionB.kind === "frame"
        ? Math.max(revisionB.lengthMm, revisionB.widthMm, revisionB.heightMm)
        : revisionB.kind === "housing"
          ? Math.max(revisionB.outerDiaMm, revisionB.lengthMm)
          : revisionB.outerDiaMm;
    const scale = Math.min(w, h) / (maxDim * 1.8);
    const cx = w * 0.42;
    const cy = h * 0.48;

    drawPart(ctx, revisionA, cx - 30, cy, scale * 0.98, "a");
    drawPart(ctx, revisionB, cx + 30, cy, scale, "b");

    ctx.fillStyle = "oklch(0.35 0 0)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText("Ревизия А", 16, 24);
    ctx.fillText("Ревизия Б", w / 2 + 8, 24);

    const changedNames = diffParams(revisionA, revisionB).map((c) => c.name);
    if (changedNames.length > 0) {
      ctx.fillStyle = "oklch(0.55 0.15 55)";
      ctx.font = "11px system-ui, sans-serif";
      const labels = changedNames.slice(0, 3).join(", ");
      ctx.fillText(`Δ: ${labels}`, 16, h - 16);
    }
  }, [revisionA, revisionB]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full min-h-[280px] w-full rounded-lg border border-border bg-muted/30"
      aria-label="Изометрическое сравнение ревизий А и Б"
    />
  );
}