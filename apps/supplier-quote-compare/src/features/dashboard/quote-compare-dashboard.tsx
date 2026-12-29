"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BUNDLED_QUOTES } from "@/data/quotes";
import { DEMO_SPECIFICATION, specificationBudgetRub } from "@/data/specification";
import {
  buildComparisonMatrix,
  compareAllQuotes,
  verdictLabel,
} from "@/features/compare/compare";
import type { ExtractedQuote, SupplierVerdict } from "@/features/compare/types";
import { cn } from "@/lib/utils";

type Props = {
  tinkerConfigured: boolean;
};

const QUOTE_IDS = BUNDLED_QUOTES.map((q) => q.id);

function formatRub(value: number): string {
  return `${value.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ₽`;
}

function verdictVariant(
  verdict: SupplierVerdict,
): "default" | "destructive" | "secondary" | "outline" {
  switch (verdict) {
    case "take":
      return "default";
    case "clarify":
      return "secondary";
    case "reject":
      return "destructive";
    default: {
      const _exhaustive: never = verdict;
      return _exhaustive;
    }
  }
}

export function QuoteCompareDashboard({ tinkerConfigured }: Props) {
  const [extractions, setExtractions] = useState<Record<string, ExtractedQuote>>(
    {},
  );
  const [demoMode, setDemoMode] = useState(!tinkerConfigured);
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState<string | null>(null);
  const fetchGeneration = useRef(0);

  useEffect(() => {
    const generation = ++fetchGeneration.current;

    Promise.all(
      QUOTE_IDS.map(async (quoteId) => {
        const response = await fetch(`${process.env.NEXT_PUBLIC_PORTAL_BASE ?? ""}/api/extract`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quoteId }),
        });
        if (!response.ok) {
          throw new Error(`Не удалось загрузить ${quoteId}`);
        }
        const payload = (await response.json()) as {
          extraction: ExtractedQuote;
          demoMode: boolean;
          warning?: string;
        };
        return { quoteId, payload };
      }),
    )
      .then((results) => {
        if (generation !== fetchGeneration.current) return;
        const next: Record<string, ExtractedQuote> = {};
        let anyDemo = false;
        let warn: string | null = null;
        for (const { quoteId, payload } of results) {
          next[quoteId] = payload.extraction;
          if (payload.demoMode) anyDemo = true;
          if (payload.warning) warn = payload.warning;
        }
        setExtractions(next);
        setDemoMode(anyDemo || !tinkerConfigured);
        setWarning(warn);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (generation !== fetchGeneration.current) return;
        setWarning(err instanceof Error ? err.message : "Ошибка сети");
        setLoading(false);
      });
  }, [tinkerConfigured]);

  const extractedList = useMemo(
    () => QUOTE_IDS.map((id) => extractions[id]).filter(Boolean) as ExtractedQuote[],
    [extractions],
  );

  const comparisons = useMemo(() => {
    if (extractedList.length !== QUOTE_IDS.length) return [];
    return compareAllQuotes(DEMO_SPECIFICATION, extractedList);
  }, [extractedList]);

  const matrix = useMemo(() => {
    if (extractedList.length !== QUOTE_IDS.length) return [];
    return buildComparisonMatrix(DEMO_SPECIFICATION, extractedList);
  }, [extractedList]);

  const specBudget = specificationBudgetRub(DEMO_SPECIFICATION);

  return (
    <div className="flex flex-col gap-4">
      {(demoMode || !tinkerConfigured) && (
        <Alert>
          <AlertTitle>Демо-режим, без ключа</AlertTitle>
          <AlertDescription>
            Переменная TINKER_API_KEY не задана. Используются предзагруженные JSON
            извлечения по трём учебным КП. Для живого распознавания сканов задайте
            ключ Inkling 2 Mini через Tinker.
          </AlertDescription>
        </Alert>
      )}
      {warning && (
        <Alert variant="destructive">
          <AlertTitle>Предупреждение</AlertTitle>
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {BUNDLED_QUOTES.map((meta) => {
          const comparison = comparisons.find((c) => c.quoteId === meta.id);
          return (
            <Card key={meta.id} className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{meta.supplierName}</CardTitle>
                <p className="text-xs text-muted-foreground">{meta.label}</p>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border bg-muted">
                  <Image
                    src={meta.scanPath}
                    alt={`Скан ${meta.label}`}
                    fill
                    className="object-contain p-1"
                    sizes="(max-width: 1024px) 100vw, 33vw"
                  />
                </div>
                {comparison && (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span>
                      Итого:{" "}
                      <strong>{formatRub(comparison.quoteTotalRub)}</strong>
                    </span>
                    <Badge variant={verdictVariant(comparison.verdict)}>
                      {verdictLabel(comparison.verdict)}
                    </Badge>
                  </div>
                )}
                {loading && (
                  <p className="text-xs text-muted-foreground">Загрузка данных…</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Спецификация (BoQ)</CardTitle>
          <p className="text-sm text-muted-foreground">
            {DEMO_SPECIFICATION.siteLabel}. Ориентир бюджета: {formatRub(specBudget)}.
          </p>
        </CardHeader>
        <CardContent>
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>№</TableHead>
                  <TableHead>Позиция</TableHead>
                  <TableHead>Ед.</TableHead>
                  <TableHead className="text-right">Объём</TableHead>
                  <TableHead className="text-right">Цена ориентир</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DEMO_SPECIFICATION.lines.map((line, index) => (
                  <TableRow key={line.id}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell>{line.itemName}</TableCell>
                    <TableCell>{line.unit}</TableCell>
                    <TableCell className="text-right">{line.volume}</TableCell>
                    <TableCell className="text-right">
                      {formatRub(line.referenceUnitPriceRub)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Сводное сравнение по позициям</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Позиция</TableHead>
                  <TableHead>Ед.</TableHead>
                  <TableHead className="text-right">Спец. объём</TableHead>
                  {BUNDLED_QUOTES.map((meta) => (
                    <TableHead key={meta.id} className="text-right min-w-[120px]">
                      {meta.supplierName.replace("ООО «", "").replace("»", "")}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {matrix.map((row) => (
                  <TableRow key={row.specLineId}>
                    <TableCell className="font-medium">{row.itemName}</TableCell>
                    <TableCell>{row.unit}</TableCell>
                    <TableCell className="text-right">{row.specVolume}</TableCell>
                    {BUNDLED_QUOTES.map((meta) => {
                      const cell = row.byQuoteId[meta.id];
                      if (!cell || cell.unitPriceRub == null) {
                        return (
                          <TableCell
                            key={meta.id}
                            className="text-right text-destructive"
                          >
                            нет
                          </TableCell>
                        );
                      }
                      return (
                        <TableCell
                          key={meta.id}
                          className={cn(
                            "text-right text-xs",
                            cell.highlight && "bg-destructive/10 font-medium",
                          )}
                        >
                          <div>{cell.volume}</div>
                          <div className="text-muted-foreground">
                            {formatRub(cell.unitPriceRub)}
                          </div>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {comparisons.map((comparison) => (
          <Card key={comparison.quoteId}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{comparison.supplierName}</CardTitle>
                <Badge variant={verdictVariant(comparison.verdict)}>
                  {comparison.verdictLabel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                Итого КП: <strong>{formatRub(comparison.quoteTotalRub)}</strong>
              </p>
              <p className="text-muted-foreground">
                Δ к спецификации:{" "}
                {comparison.totalDeltaRub >= 0 ? "+" : ""}
                {formatRub(comparison.totalDeltaRub)}
              </p>
              <Separator />
              <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                {comparison.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}