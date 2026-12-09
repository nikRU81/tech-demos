"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TECHNOLOGIST_SAVINGS_CONFIG } from "@/features/business/technologist-savings-config";
import { computeSavingsTable } from "@/features/business/technologist-savings";

export function SavingsBlock() {
  const c = TECHNOLOGIST_SAVINGS_CONFIG;
  const rows = computeSavingsTable();

  return (
    <section className="border-t bg-muted/20 px-4 py-8 lg:px-6">
      <Card className="mx-auto max-w-4xl">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>{c.title}</CardTitle>
          <Badge variant="outline">{c.label}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-lg font-medium">
            {c.manualHoursPerProcess} ч вручную → {c.withDraftHoursPerProcess} ч с черновиком
            агента
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Год</TableHead>
                <TableHead>Экономия за год, ч</TableHead>
                <TableHead>Накопленным итогом, ч</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.year}>
                  <TableCell>{r.year}</TableCell>
                  <TableCell>{r.savedThisYear.toLocaleString("ru-RU")}</TableCell>
                  <TableCell>{r.cumulative.toLocaleString("ru-RU")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-sm text-muted-foreground">
            {c.newTechProcessesPerYear} новых техпроцессов в год; {c.label}
          </p>
          <p className="text-sm">
            Эффект повторяется каждый год: фонд загружен один раз, а новые изделия по
            аналогам появляются постоянно.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}