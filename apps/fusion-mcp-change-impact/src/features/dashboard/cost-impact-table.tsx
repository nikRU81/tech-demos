"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CostComparison } from "@/domain/types";
import { fmtDelta, fmtNum, fmtRub } from "@/lib/format";

type Props = {
  comparison: CostComparison;
};

type Row = {
  label: string;
  a: string;
  b: string;
  delta: string;
};

export function CostImpactTable({ comparison }: Props) {
  const { revisionA: a, revisionB: b, delta: d } = comparison;

  const rows: Row[] = [
    {
      label: "Объём детали, см³",
      a: fmtNum(a.volumeCm3, 0),
      b: fmtNum(b.volumeCm3, 0),
      delta: fmtDelta(d.volumeCm3, d.volumePct),
    },
    {
      label: "Масса нетто, кг",
      a: fmtNum(a.netMassKg, 3),
      b: fmtNum(b.netMassKg, 3),
      delta: fmtDelta(d.netMassKg, d.netMassPct),
    },
    {
      label: "Масса заготовки с КИМ, кг",
      a: fmtNum(a.blankMassKg, 3),
      b: fmtNum(b.blankMassKg, 3),
      delta: fmtDelta(d.blankMassKg, d.blankMassPct),
    },
    {
      label: "Мехобработка, нормо-ч",
      a: fmtNum(a.machiningNormHours, 2),
      b: fmtNum(b.machiningNormHours, 2),
      delta: fmtDelta(d.machiningNormHours, d.machiningPct),
    },
    {
      label: "Сварка, нормо-ч",
      a: fmtNum(a.weldingNormHours, 2),
      b: fmtNum(b.weldingNormHours, 2),
      delta: fmtDelta(d.weldingNormHours, d.weldingPct),
    },
    {
      label: "Стоимость материала, ₽/шт.",
      a: fmtRub(a.materialCostRub),
      b: fmtRub(b.materialCostRub),
      delta: fmtDelta(d.materialCostRub, d.materialPct, "₽"),
    },
    {
      label: "Стоимость обработки, ₽/шт.",
      a: fmtRub(a.processingCostRub),
      b: fmtRub(b.processingCostRub),
      delta: fmtDelta(d.processingCostRub, d.processingPct, "₽"),
    },
    {
      label: "Себестоимость 1 шт., ₽",
      a: fmtRub(a.unitCostRub),
      b: fmtRub(b.unitCostRub),
      delta: fmtDelta(d.unitCostRub, d.unitPct, "₽"),
    },
    {
      label: `Партия ${comparison.batchSize} шт., ₽`,
      a: fmtRub(comparison.batchCostA),
      b: fmtRub(comparison.batchCostB),
      delta: fmtDelta(d.batchCostRub, d.batchPct, "₽"),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={comparison.budget.withinBudget ? "default" : "destructive"}>
          {comparison.budget.verdict}
        </Badge>
        <span className="text-xs text-muted-foreground">
          Лимит: {fmtRub(comparison.budget.unitLimitRub)}/шт. ·{" "}
          {fmtRub(comparison.budget.batchLimitRub)} на партию
        </span>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Показатель</TableHead>
            <TableHead className="text-right">Ревизия А</TableHead>
            <TableHead className="text-right">Ревизия Б</TableHead>
            <TableHead className="text-right">Δ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.label}>
              <TableCell className="font-medium">{row.label}</TableCell>
              <TableCell className="text-right tabular-nums">{row.a}</TableCell>
              <TableCell className="text-right tabular-nums">{row.b}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {row.delta}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {comparison.drivers.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
          <p className="mb-2 font-medium">Основные драйверы изменения себестоимости</p>
          <ul className="list-inside list-disc space-y-1 text-muted-foreground">
            {comparison.drivers.map((driver) => (
              <li key={driver.label}>
                {driver.label}:{" "}
                <span className="tabular-nums text-foreground">
                  {driver.impactRub >= 0 ? "+" : ""}
                  {fmtRub(driver.impactRub)}/шт.
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}