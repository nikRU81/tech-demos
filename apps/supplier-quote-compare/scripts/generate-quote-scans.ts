import { BUNDLED_QUOTES } from "../src/data/quotes";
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

function buildQuoteSvg(quoteId: string): string {
  const extraction = getBundledExtraction(quoteId);
  const meta = BUNDLED_QUOTES.find((q) => q.id === quoteId);
  if (!extraction || !meta) {
    throw new Error(`Нет данных для ${quoteId}`);
  }

  const rows = extraction.lines
    .map(
      (line, index) => `
    <g font-family="Courier New, monospace" font-size="11" fill="#1a1a1a">
      <text x="40" y="${220 + index * 26}">${line.lineNo}</text>
      <text x="68" y="${220 + index * 26}">${escapeXml(line.itemName.slice(0, 44))}</text>
      <text x="420" y="${220 + index * 26}">${line.unit}</text>
      <text x="470" y="${220 + index * 26}">${line.volume}</text>
      <text x="530" y="${220 + index * 26}">${line.unitPriceRub.toLocaleString("ru-RU")}</text>
      <text x="620" y="${220 + index * 26}">${line.amountRub.toLocaleString("ru-RU")}</text>
    </g>`,
    )
    .join("");

  const height = 240 + extraction.lines.length * 26 + 90;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="780" height="${height}" viewBox="0 0 780 ${height}">
  <defs>
    <filter id="paper">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" result="noise"/>
      <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.07 0" in="noise" result="fade"/>
      <feBlend in="SourceGraphic" in2="fade" mode="multiply"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="#f3f0e6" filter="url(#paper)"/>
  <g transform="rotate(-0.4 390 ${height / 2})">
    <text x="36" y="44" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#222">Коммерческое предложение</text>
    <text x="36" y="72" font-family="Arial, sans-serif" font-size="12" fill="#444">${escapeXml(meta.supplierName)}</text>
    <text x="36" y="96" font-family="Arial, sans-serif" font-size="11" fill="#555">${escapeXml(meta.label)} · действует до ${escapeXml(extraction.validUntil)}</text>
    <text x="36" y="118" font-family="Arial, sans-serif" font-size="10" fill="#666">Объект: участок УП-7 / МН-04 (учебные данные)</text>
    <rect x="28" y="140" width="724" height="24" fill="#e6e2d6" stroke="#999"/>
    <text x="36" y="156" font-size="10" font-family="Arial" fill="#333">№ | Наименование | Ед. | Кол-во | Цена | Сумма</text>
  ${rows}
    <line x1="28" y1="168" x2="752" y2="168" stroke="#bbb"/>
    <text x="36" y="${height - 48}" font-family="Arial" font-size="11" fill="#555">Итого: ${extraction.lines.reduce((s, l) => s + l.amountRub, 0).toLocaleString("ru-RU")} ₽</text>
    <text x="36" y="${height - 28}" font-family="Arial" font-size="10" fill="#888">Подпись поставщика: ____________________</text>
  </g>
  <text x="680" y="28" font-size="9" fill="#bbb" transform="rotate(10 680 28)">СКАН-ДЕМО</text>
</svg>`;
}

async function main() {
  const outDir = path.join(process.cwd(), "public", "quotes");
  await mkdir(outDir, { recursive: true });

  for (const quote of BUNDLED_QUOTES) {
    const svg = buildQuoteSvg(quote.id);
    const svgPath = path.join(outDir, `${quote.id}.svg`);
    const pngPath = path.join(outDir, `${quote.id}.png`);
    await writeFile(svgPath, svg, "utf8");
    await sharp(Buffer.from(svg)).png().toFile(pngPath);
    console.log(`Wrote ${pngPath}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});