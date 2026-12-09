"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { TARGET_SYSTEMS } from "@/features/export/target-systems";
import {
  buildExportJsonDisplay,
  buildExportPreviewRows,
} from "@/features/export/export-preview";
import { buildExportCsv } from "@/features/export/to-csv";
import { buildExportJson } from "@/features/export/to-json";
import { ExportPreviewTable } from "@/features/dashboard/export-preview-table";
import type { DraftRoute, TechnologistQuery } from "@/features/fund/types";
import { cn } from "@/lib/utils";

type Props = {
  approved: boolean;
  approvedAt: string | null;
  query: TechnologistQuery | null;
  draft: DraftRoute | null;
  sourceFundIds: string[];
  onApprove: () => void;
};

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function fileSlug(query: TechnologistQuery | null): string {
  const d = query?.designation?.replace(/\s+/g, "-") ?? "draft";
  return d.replace(/[^a-zA-ZА-Яа-я0-9-]/g, "");
}

export function ActionBar({
  approved,
  approvedAt,
  query,
  draft,
  sourceFundIds,
  onApprove,
}: Props) {
  const [exportOpen, setExportOpen] = useState(false);
  const jsonDownload = useMemo(
    () => (query && draft ? buildExportJson(query, draft, sourceFundIds) : ""),
    [query, draft, sourceFundIds],
  );
  const jsonPreview = useMemo(
    () =>
      query && draft
        ? buildExportJsonDisplay(query, draft, sourceFundIds)
        : "",
    [query, draft, sourceFundIds],
  );
  const csvDownload = useMemo(
    () => (query && draft ? buildExportCsv(query, draft, sourceFundIds) : ""),
    [query, draft, sourceFundIds],
  );
  const csvPreviewRows = useMemo(
    () =>
      query && draft ? buildExportPreviewRows(query, draft, sourceFundIds) : [],
    [query, draft, sourceFundIds],
  );

  return (
    <div className="border-t bg-background px-4 py-4 lg:px-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onApprove} disabled={!draft}>
            Утвердить черновик
          </Button>
          <TooltipProvider>
            {approved && draft ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setExportOpen((v) => !v)}
              >
                Передать в САПР ТП
              </Button>
            ) : (
              <Tooltip>
                <TooltipTrigger
                  render={<span className="inline-flex" tabIndex={0} />}
                >
                  <Button
                    type="button"
                    variant="secondary"
                    disabled
                    className="pointer-events-none"
                  >
                    Передать в САПР ТП
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Сначала утвердите черновик</TooltipContent>
              </Tooltip>
            )}
          </TooltipProvider>
          {approved && approvedAt && (
            <Badge variant="secondary">
              Черновик утверждён технологом ({approvedAt})
            </Badge>
          )}
        </div>

        <Card className="max-w-xl flex-1">
          <CardContent className="space-y-2 pt-4 text-sm">
            <p className="font-medium">Куда попадёт файл</p>
            <ul className="space-y-1">
              {TARGET_SYSTEMS.map((sys) => (
                <li key={sys.id} className="flex justify-between gap-2">
                  <span>{sys.name}</span>
                  <span className="text-muted-foreground">
                    {sys.modes.csv === "direct" || sys.modes.json === "direct"
                      ? "читает напрямую"
                      : "нужен адаптер"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Прямой импорт нашего JSON/CSV в ВЕРТИКАЛЬ и T-FLEX Технология в публичной
              документации не описан — нужна настройка адаптера под формат пакета.
            </p>
          </CardContent>
        </Card>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Агент только готовит черновик. Решение и передача в САПР ТП — за технологом.
      </p>

      {exportOpen && draft && query && (
        <Card className={cn("mt-4")}>
          <CardContent className="pt-4">
            <Tabs defaultValue="json">
              <TabsList>
                <TabsTrigger value="json">JSON</TabsTrigger>
                <TabsTrigger value="csv">CSV</TabsTrigger>
              </TabsList>
              <TabsContent value="json" className="space-y-2">
                <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">
                  {jsonPreview}
                </pre>
                <Button
                  size="sm"
                  onClick={() =>
                    downloadBlob(
                      `techprocess-${fileSlug(query)}.json`,
                      jsonDownload,
                      "application/json",
                    )
                  }
                >
                  Скачать JSON
                </Button>
              </TabsContent>
              <TabsContent value="csv" className="space-y-2">
                <ExportPreviewTable rows={csvPreviewRows} />
                <Button
                  size="sm"
                  onClick={() =>
                    downloadBlob(
                      `techprocess-${fileSlug(query)}.csv`,
                      csvDownload,
                      "text/csv;charset=utf-8",
                    )
                  }
                >
                  Скачать CSV
                </Button>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}