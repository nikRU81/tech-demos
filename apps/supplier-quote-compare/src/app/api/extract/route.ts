import { NextResponse } from "next/server";
import { getBundledExtraction } from "@/data/extractions";
import { extractQuoteFromImage, isTinkerConfigured } from "@/lib/tinker";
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
  const rawQuoteId =
    typeof body === "object" && body !== null
      ? (body as { quoteId?: unknown }).quoteId
      : undefined;
  const quoteId = typeof rawQuoteId === "string" ? rawQuoteId.trim() : "";

  if (!quoteId) {
    return NextResponse.json({ error: "quoteId обязателен" }, { status: 400 });
  }

  const bundled = getBundledExtraction(quoteId);
  if (!bundled) {
    return NextResponse.json({ error: "Неизвестное КП" }, { status: 404 });
  }

  if (!isTinkerConfigured()) {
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
      "quotes",
      `${quoteId}.png`,
    );
    const buffer = await readFile(imagePath);
    const extraction = await extractQuoteFromImage(
      buffer.toString("base64"),
      "image/png",
      quoteId,
    );
    return NextResponse.json({
      extraction,
      demoMode: false,
      source: "tinker",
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