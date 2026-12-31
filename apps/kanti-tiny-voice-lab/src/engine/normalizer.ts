export type NormKind =
  | "currency"
  | "percent"
  | "unit"
  | "decimal"
  | "number"
  | "abbrev"
  | "plain";

export type NormToken = {
  source: string;
  rewritten: string;
  kind: NormKind;
  start: number;
  end: number;
};

export type NormResult = {
  original: string;
  normalized: string;
  tokens: NormToken[];
};

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

const UNITS: Record<string, { one: string; many: string }> = {
  KB: { one: "kilobyte", many: "kilobytes" },
  MB: { one: "megabyte", many: "megabytes" },
  GB: { one: "gigabyte", many: "gigabytes" },
  Hz: { one: "hertz", many: "hertz" },
  kHz: { one: "kilohertz", many: "kilohertz" },
  MHz: { one: "megahertz", many: "megahertz" },
  GHz: { one: "gigahertz", many: "gigahertz" },
  V: { one: "volt", many: "volts" },
  mV: { one: "millivolt", many: "millivolts" },
  A: { one: "amp", many: "amps" },
  mA: { one: "milliamp", many: "milliamps" },
  W: { one: "watt", many: "watts" },
  km: { one: "kilometer", many: "kilometers" },
  kg: { one: "kilogram", many: "kilograms" },
  ms: { one: "millisecond", many: "milliseconds" },
  s: { one: "second", many: "seconds" },
};

const UNIT_PATTERN = Object.keys(UNITS)
  .sort((a, b) => b.length - a.length)
  .join("|");

const ABBREV: Record<string, string> = {
  "Dr.": "Doctor",
  "Mr.": "Mister",
  "Mrs.": "Missus",
  "Prof.": "Professor",
  "etc.": "et cetera",
  "e.g.": "for example",
  "i.e.": "that is",
  "vs.": "versus",
  "vs": "versus",
  "approx.": "approximately",
  "No.": "number",
};

function underThousand(n: number): string {
  if (n < 20) return ONES[n] ?? String(n);
  if (n < 100) {
    const ten = TENS[Math.floor(n / 10)] ?? "";
    const one = n % 10;
    return one ? `${ten} ${ONES[one]}` : ten;
  }
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  return rest
    ? `${ONES[hundred]} hundred ${underThousand(rest)}`
    : `${ONES[hundred]} hundred`;
}

export function integerToWords(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const sign = n < 0 ? "minus " : "";
  let value = Math.abs(Math.trunc(n));
  if (value === 0) return `${sign}zero`;
  const parts: string[] = [];
  const millions = Math.floor(value / 1_000_000);
  value %= 1_000_000;
  const thousands = Math.floor(value / 1000);
  value %= 1000;
  if (millions) parts.push(`${underThousand(millions)} million`);
  if (thousands) parts.push(`${underThousand(thousands)} thousand`);
  if (value) parts.push(underThousand(value));
  return sign + parts.join(" ");
}

export function numberToWords(raw: string): string {
  const cleaned = raw.replace(/,/g, "");
  if (cleaned.includes(".")) {
    const [whole, frac] = cleaned.split(".");
    const wholeWords = integerToWords(Number(whole || "0"));
    const fracWords = (frac ?? "")
      .split("")
      .map((digit) => ONES[Number(digit)] ?? digit)
      .join(" ");
    return `${wholeWords} point ${fracWords}`.trim();
  }
  return integerToWords(Number(cleaned));
}

function unitWords(unit: string, amountRaw: string): string {
  const spec = UNITS[unit];
  if (!spec) return unit;
  const amount = Number(amountRaw.replace(/,/g, ""));
  const noun = amount === 1 ? spec.one : spec.many;
  return `${numberToWords(amountRaw)} ${noun}`;
}

function currencyWords(symbol: string, amountRaw: string): string {
  const cleaned = amountRaw.replace(/,/g, "");
  const [wholeRaw, fracRaw] = cleaned.split(".");
  const whole = Number(wholeRaw || "0");
  const names =
    symbol === "$"
      ? { one: "dollar", many: "dollars", frac: "cents" }
      : symbol === "£"
        ? { one: "pound", many: "pounds", frac: "pence" }
        : { one: "euro", many: "euros", frac: "cents" };
  const major = `${integerToWords(whole)} ${whole === 1 ? names.one : names.many}`;
  if (!fracRaw) return major;
  const cents = Number(fracRaw.padEnd(2, "0").slice(0, 2));
  if (!cents) return major;
  return `${major} and ${integerToWords(cents)} ${names.frac}`;
}

type Match = {
  start: number;
  end: number;
  source: string;
  rewritten: string;
  kind: NormKind;
};

function collectMatches(text: string): Match[] {
  const matches: Match[] = [];
  const occupied = new Array<boolean>(text.length).fill(false);

  const take = (match: Match) => {
    for (let i = match.start; i < match.end; i++) {
      if (occupied[i]) return;
    }
    for (let i = match.start; i < match.end; i++) occupied[i] = true;
    matches.push(match);
  };

  const currency = /([$£€])\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)/g;
  for (const found of text.matchAll(currency)) {
    const start = found.index ?? 0;
    take({
      start,
      end: start + found[0].length,
      source: found[0],
      rewritten: currencyWords(found[1] ?? "$", found[2] ?? "0"),
      kind: "currency",
    });
  }

  const percent = /(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*%/g;
  for (const found of text.matchAll(percent)) {
    const start = found.index ?? 0;
    take({
      start,
      end: start + found[0].length,
      source: found[0],
      rewritten: `${numberToWords(found[1] ?? "0")} percent`,
      kind: "percent",
    });
  }

  const units = new RegExp(
    `(\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\b`,
    "g",
  );
  for (const found of text.matchAll(units)) {
    const start = found.index ?? 0;
    take({
      start,
      end: start + found[0].length,
      source: found[0],
      rewritten: unitWords(found[2] ?? "", found[1] ?? "0"),
      kind: "unit",
    });
  }

  const abbrevKeys = Object.keys(ABBREV).sort((a, b) => b.length - a.length);
  for (const key of abbrevKeys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${escaped}`, "g");
    for (const found of text.matchAll(re)) {
      const start = found.index ?? 0;
      take({
        start,
        end: start + found[0].length,
        source: found[0],
        rewritten: ABBREV[key] ?? found[0],
        kind: "abbrev",
      });
    }
  }

  const numbers = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+|\d+/g;
  for (const found of text.matchAll(numbers)) {
    const start = found.index ?? 0;
    const source = found[0];
    take({
      start,
      end: start + source.length,
      source,
      rewritten: numberToWords(source),
      kind: source.includes(".") ? "decimal" : "number",
    });
  }

  return matches.sort((a, b) => a.start - b.start);
}

export function normalizeEnglish(text: string): NormResult {
  const matches = collectMatches(text);
  const tokens: NormToken[] = [];
  let cursor = 0;
  let normalized = "";

  for (const match of matches) {
    if (match.start > cursor) {
      const plain = text.slice(cursor, match.start);
      tokens.push({
        source: plain,
        rewritten: plain,
        kind: "plain",
        start: cursor,
        end: match.start,
      });
      normalized += plain;
    }
    tokens.push({
      source: match.source,
      rewritten: match.rewritten,
      kind: match.kind,
      start: match.start,
      end: match.end,
    });
    normalized += match.rewritten;
    cursor = match.end;
  }

  if (cursor < text.length) {
    const plain = text.slice(cursor);
    tokens.push({
      source: plain,
      rewritten: plain,
      kind: "plain",
      start: cursor,
      end: text.length,
    });
    normalized += plain;
  }

  return {
    original: text,
    normalized: normalized.replace(/\s+/g, " ").trim(),
    tokens,
  };
}
