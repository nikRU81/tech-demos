import { NextResponse } from "next/server";
import { getBundledExtraction } from "@/data/extractions";
import {
  extractTechCardFromImage,
  isMinimaxConfigured,
} from "@/lib/minimax";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Тело запроса должно быть JSON" },
      { status: 400 },
    );
  }
  const rawCardId =
    typeof body === "object" && body !== null
      ? (body as { cardId?: unknown }).cardId
      : undefined;
  const cardId = typeof rawCardId === "string" ? rawCardId.trim() : "";

  if (!cardId) {
    return NextResponse.json({ error: "cardId обязателен" }, { status: 400 });
  }

  const bundled = getBundledExtraction(cardId);
  if (!bundled) {
    return NextResponse.json({ error: "Неизвестная карта" }, { status: 404 });
  }

  if (!isMinimaxConfigured()) {
    return NextResponse.json({
      extraction: bundled,
      demoMode: true,
      source: "bundled",
    });
  }

  try {
    const imagePath = path.join(
      process.cwd(),
      "public",
      "cards",
      `${cardId}.png`,
    );
    const buffer = await readFile(imagePath);
    const extraction = await extractTechCardFromImage(
      cardId,
      buffer.toString("base64"),
      "image/png",
    );
    return NextResponse.json({
      extraction,
      demoMode: false,
      source: "minimax",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Ошибка извлечения";
    return NextResponse.json(
      {
        extraction: bundled,
        demoMode: true,
        source: "bundled-fallback",
        warning: message,
      },
      { status: 200 },
    );
  }
}