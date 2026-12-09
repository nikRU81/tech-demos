import { BUNDLED_CARDS } from "../src/data/cards";
import { getBundledExtraction } from "../src/data/extractions";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildCardSvg(cardId: string): string {
  const extraction = getBundledExtraction(cardId);
  const meta = BUNDLED_CARDS.find((c) => c.id === cardId);
  if (!extraction || !meta) {
    throw new Error(`Нет данных для ${cardId}`);
  }

  const headerRows = [
    ["№ оп.", "Операция", "Оборудование", "Инструмент", "Тпз", "Тшт"],
  ];

  const opRows = extraction.operations.map((op) => {
    const tools = op.tooling.map((t) => t.value).join(", ") || "—";
    const tpz = op.setupTimeMin?.value ?? "—";
    const tsht = op.pieceTimeMin?.value ?? "—";
    return [
      op.opNo,
      op.name.value.slice(0, 28),
      (op.equipment?.value ?? "—").slice(0, 22),
      tools.slice(0, 24),
      String(tpz),
      String(tsht),
    ];
  });

  const rowHeight = 22;
  const startY = 200;
  const height = startY + (opRows.length + 3) * rowHeight + 80;

  const bodyRows = opRows
    .map(
      (cols, i) => `
    <g font-family="Arial, sans-serif" font-size="10" fill="#1a1a1a">
      <text x="32" y="${startY + i * rowHeight}">${escapeXml(cols[0])}</text>
      <text x="72" y="${startY + i * rowHeight}">${escapeXml(cols[1])}</text>
      <text x="220" y="${startY + i * rowHeight}">${escapeXml(cols[2])}</text>
      <text x="380" y="${startY + i * rowHeight}">${escapeXml(cols[3])}</text>
      <text x="520" y="${startY + i * rowHeight}">${escapeXml(cols[4])}</text>
      <text x="580" y="${startY + i * rowHeight}">${escapeXml(cols[5])}</text>
    </g>`,
    )
    .join("");

  const totalTime = extraction.declaredTotalTimeMin?.value;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="680" height="${height}" viewBox="0 0 680 ${height}">
  <defs>
    <filter id="paper">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" result="noise"/>
      <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.07 0" in="noise" result="fade"/>
      <feBlend in="SourceGraphic" in2="fade" mode="multiply"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="#f3f0e6" filter="url(#paper)"/>
  <g transform="rotate(-0.35 340 ${height / 2})">
    <text x="28" y="40" font-family="Arial" font-size="18" font-weight="700">Операционная карта</text>
    <text x="28" y="64" font-family="Arial" font-size="11">${escapeXml(meta.plant)}</text>
    <text x="28" y="84" font-family="Arial" font-size="11">Деталь: ${escapeXml(extraction.part.designation.value)}</text>
    <text x="28" y="104" font-family="Arial" font-size="10" fill="#444">Материал: ${escapeXml(extraction.part.material.value)}</text>
    ${totalTime != null ? `<text x="28" y="124" font-size="10">Итого по карте: ${totalTime} мин</text>` : ""}
    <rect x="24" y="148" width="632" height="20" fill="#e6e2d6" stroke="#999"/>
    <text x="32" y="162" font-size="9">${headerRows[0].join(" | ")}</text>
    ${bodyRows}
  </g>
  <text x="600" y="24" font-size="9" fill="#bbb" transform="rotate(12 600 24)">СКАН-ДЕМО</text>
</svg>`;
}

async function main() {
  const outDir = path.join(process.cwd(), "public", "cards");
  await mkdir(outDir, { recursive: true });

  for (const card of BUNDLED_CARDS) {
    const svg = buildCardSvg(card.id);
    const svgPath = path.join(outDir, `${card.id}.svg`);
    const pngPath = path.join(outDir, `${card.id}.png`);
    await writeFile(svgPath, svg, "utf8");
    await sharp(Buffer.from(svg)).png().toFile(pngPath);
    console.log(`Wrote ${pngPath}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});