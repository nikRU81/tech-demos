export function fmtNum(n: number, digits = 1): string {
  return n.toLocaleString("ru-RU", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtRub(n: number): string {
  return `${Math.round(n).toLocaleString("ru-RU")} ₽`;
}

export function fmtDelta(n: number, pct: number, unit = ""): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${fmtNum(n, 2)}${unit ? ` ${unit}` : ""} (${sign}${fmtNum(pct, 1)} %)`;
}