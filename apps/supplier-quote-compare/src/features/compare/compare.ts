import type {
  ComparedLine,
  ComparisonMatrixRow,
  ExtractedQuote,
  MatchedLineStatus,
  Specification,
  SupplierComparison,
  SupplierVerdict,
} from "./types";
import { normalizeItemName } from "./normalize";
import { specificationBudgetRub } from "@/data/specification";

const PRICE_TOLERANCE = 0.1;
const VOLUME_TOLERANCE = 0.05;
const IMPLAUSIBLE_VOLUME_RATIO = 1.25;

function findQuoteLineForSpec(
  specItemName: string,
  specUnit: string,
  quoteLines: ExtractedQuote["lines"],
): ExtractedQuote["lines"][number] | null {
  const target = normalizeItemName(specItemName);
  const exact = quoteLines.find(
    (line) =>
      normalizeItemName(line.itemName) === target && line.unit === specUnit,
  );
  if (exact) return exact;

  return (
    quoteLines.find((line) => {
      const normalized = normalizeItemName(line.itemName);
      return (
        line.unit === specUnit &&
        (normalized.includes(target) || target.includes(normalized))
      );
    }) ?? null
  );
}

function evaluateMatch(
  specVolume: number,
  specPrice: number,
  quoteVolume: number,
  quotePrice: number,
): {
  status: MatchedLineStatus;
  priceDeltaRub: number;
  volumeDelta: number;
  detail: string;
} {
  const volumeDelta = quoteVolume - specVolume;
  const relVolume =
    specVolume > 0 ? Math.abs(volumeDelta) / specVolume : Math.abs(volumeDelta);
  const priceRatio = specPrice > 0 ? (quotePrice - specPrice) / specPrice : 0;
  const priceDeltaRub = Math.round((quotePrice - specPrice) * quoteVolume * 100) / 100;

  let status: MatchedLineStatus = "ok";
  const details: string[] = [];

  if (relVolume > VOLUME_TOLERANCE) {
    status = "volume_mismatch";
    details.push(
      `Объём ${quoteVolume} отличается от спецификации ${specVolume}`,
    );
  }

  if (priceRatio > PRICE_TOLERANCE) {
    if (status === "ok") status = "price_high";
    details.push(
      `Цена ${quotePrice.toLocaleString("ru-RU")} ₽ выше ориентира ${specPrice.toLocaleString("ru-RU")} ₽`,
    );
  }

  if (status === "ok") {
    return {
      status,
      priceDeltaRub: 0,
      volumeDelta,
      detail: "Соответствует спецификации",
    };
  }

  return {
    status,
    priceDeltaRub,
    volumeDelta,
    detail: details.join("; "),
  };
}

export function verdictLabel(verdict: SupplierVerdict): string {
  switch (verdict) {
    case "take":
      return "брать";
    case "clarify":
      return "уточнить";
    case "reject":
      return "отклонить";
    default: {
      const _exhaustive: never = verdict;
      return _exhaustive;
    }
  }
}

function decideVerdict(
  lines: ComparedLine[],
  specBudgetRub: number,
  quoteTotalRub: number,
): { verdict: SupplierVerdict; reasons: string[] } {
  const reasons: string[] = [];
  const missing = lines.filter((l) => l.status === "missing_in_quote");
  const extra = lines.filter((l) => l.status === "extra_in_quote");
  const volumeBad = lines.filter((l) => {
    if (l.specVolume == null || l.quoteVolume == null) return false;
    return l.quoteVolume > l.specVolume * IMPLAUSIBLE_VOLUME_RATIO;
  });
  const priceHigh = lines.filter((l) => l.status === "price_high");
  const volumeMismatch = lines.filter((l) => l.status === "volume_mismatch");
  const matched = lines.filter(
    (l) => l.status !== "missing_in_quote" && l.status !== "extra_in_quote",
  );

  const highPriceShare =
    matched.length > 0 ? priceHigh.length / matched.length : 0;
  const totalOverBudget = quoteTotalRub > specBudgetRub * 1.15;

  if (
    volumeBad.length > 0 ||
    highPriceShare > 0.5 ||
    quoteTotalRub > specBudgetRub * 1.2 ||
    (priceHigh.length >= 3 && volumeMismatch.length >= 2)
  ) {
    if (volumeBad.length > 0) {
      reasons.push(
        `Недопустимое завышение объёма по ${volumeBad.length} позициям (>${Math.round((IMPLAUSIBLE_VOLUME_RATIO - 1) * 100)}% к спецификации)`,
      );
    }
    if (highPriceShare > 0.5) {
      reasons.push(
        `Цены выше ориентира более чем на ${Math.round(PRICE_TOLERANCE * 100)}% на большинстве позиций`,
      );
    }
    if (quoteTotalRub > specBudgetRub * 1.2) {
      reasons.push(
        `Итог ${quoteTotalRub.toLocaleString("ru-RU")} ₽ превышает бюджет спецификации более чем на 20%`,
      );
    }
    if (reasons.length === 0) {
      reasons.push("Совокупность отклонений по цене и объёму делает КП неприемлемым");
    }
    return { verdict: "reject", reasons };
  }

  const clarify =
    missing.length > 0 ||
    extra.length > 0 ||
    priceHigh.length > 0 ||
    volumeMismatch.length > 0 ||
    totalOverBudget;

  if (clarify) {
    for (const line of missing) {
      reasons.push(`Нет в КП: ${line.itemName}`);
    }
    for (const line of extra) {
      reasons.push(`Лишняя позиция: ${line.itemName}`);
    }
    for (const line of priceHigh.slice(0, 2)) {
      reasons.push(`Ст. ${line.itemName}: ${line.detail}`);
    }
    if (totalOverBudget && priceHigh.length === 0) {
      reasons.push(
        `Итог выше ориентира спецификации на ${Math.round(((quoteTotalRub - specBudgetRub) / specBudgetRub) * 100)}%`,
      );
    }
    if (reasons.length === 0) {
      reasons.push("Есть расхождения по отдельным позициям — нужны пояснения поставщика");
    }
    return { verdict: "clarify", reasons };
  }

  reasons.push(
    "Позиции и объёмы совпадают со спецификацией, цены в допустимых пределах",
  );
  return { verdict: "take", reasons };
}

export function compareQuoteToSpec(
  spec: Specification,
  quote: ExtractedQuote,
): SupplierComparison {
  const specBudgetRub = specificationBudgetRub(spec);
  const usedQuoteLineNos = new Set<number>();
  const compared: ComparedLine[] = [];

  for (const specLine of spec.lines) {
    const matched = findQuoteLineForSpec(
      specLine.itemName,
      specLine.unit,
      quote.lines,
    );
    if (!matched) {
      compared.push({
        specLineId: specLine.id,
        itemName: specLine.itemName,
        unit: specLine.unit,
        specVolume: specLine.volume,
        quoteVolume: null,
        referenceUnitPriceRub: specLine.referenceUnitPriceRub,
        quoteUnitPriceRub: null,
        status: "missing_in_quote",
        priceDeltaRub: Math.round(
          specLine.volume * specLine.referenceUnitPriceRub * 100,
        ) / 100,
        volumeDelta: null,
        detail: "Позиция отсутствует в коммерческом предложении",
      });
      continue;
    }

    usedQuoteLineNos.add(matched.lineNo);
    const evaluation = evaluateMatch(
      specLine.volume,
      specLine.referenceUnitPriceRub,
      matched.volume,
      matched.unitPriceRub,
    );
    compared.push({
      specLineId: specLine.id,
      itemName: specLine.itemName,
      unit: specLine.unit,
      specVolume: specLine.volume,
      quoteVolume: matched.volume,
      referenceUnitPriceRub: specLine.referenceUnitPriceRub,
      quoteUnitPriceRub: matched.unitPriceRub,
      status: evaluation.status,
      priceDeltaRub: evaluation.priceDeltaRub,
      volumeDelta: evaluation.volumeDelta,
      detail: evaluation.detail,
    });
  }

  for (const quoteLine of quote.lines) {
    if (usedQuoteLineNos.has(quoteLine.lineNo)) continue;
    compared.push({
      specLineId: null,
      itemName: quoteLine.itemName,
      unit: quoteLine.unit,
      specVolume: null,
      quoteVolume: quoteLine.volume,
      referenceUnitPriceRub: null,
      quoteUnitPriceRub: quoteLine.unitPriceRub,
      status: "extra_in_quote",
      priceDeltaRub: quoteLine.amountRub,
      volumeDelta: null,
      detail: "Позиция есть в КП, но отсутствует в спецификации",
    });
  }

  const quoteTotalRub =
    Math.round(
      quote.lines.reduce((sum, line) => sum + line.amountRub, 0) * 100,
    ) / 100;
  const issueCount = compared.filter((line) => line.status !== "ok").length;
  const { verdict, reasons } = decideVerdict(
    compared,
    specBudgetRub,
    quoteTotalRub,
  );

  return {
    quoteId: quote.quoteId,
    supplierName: quote.supplierName,
    lines: compared,
    specBudgetRub: Math.round(specBudgetRub * 100) / 100,
    quoteTotalRub,
    totalDeltaRub: Math.round((quoteTotalRub - specBudgetRub) * 100) / 100,
    issueCount,
    verdict,
    verdictLabel: verdictLabel(verdict),
    reasons,
  };
}

export function buildComparisonMatrix(
  spec: Specification,
  quotes: ExtractedQuote[],
): ComparisonMatrixRow[] {
  const comparisons = quotes.map((q) => compareQuoteToSpec(spec, q));

  return spec.lines.map((specLine) => {
    const byQuoteId: ComparisonMatrixRow["byQuoteId"] = {};
    for (const quote of quotes) {
      const comparison = comparisons.find((c) => c.quoteId === quote.quoteId)!;
      const line = comparison.lines.find((l) => l.specLineId === specLine.id);
      byQuoteId[quote.quoteId] = {
        unitPriceRub: line?.quoteUnitPriceRub ?? null,
        volume: line?.quoteVolume ?? null,
        status: line?.status ?? "missing_in_quote",
        highlight: line != null && line.status !== "ok",
      };
    }
    return {
      specLineId: specLine.id,
      itemName: specLine.itemName,
      unit: specLine.unit,
      specVolume: specLine.volume,
      referenceUnitPriceRub: specLine.referenceUnitPriceRub,
      byQuoteId,
    };
  });
}

export function compareAllQuotes(
  spec: Specification,
  quotes: ExtractedQuote[],
): SupplierComparison[] {
  return quotes.map((quote) => compareQuoteToSpec(spec, quote));
}