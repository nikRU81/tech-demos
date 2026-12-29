"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { BUNDLED_CARDS } from "@/data/cards";
import { BUSINESS_CONFIG } from "@/features/business/config";
import { computeBusinessResult } from "@/features/business/compute";
import { CAM_HERO_CONFIG } from "@/features/cam/cam-hero-config";
import { computeCamSavings } from "@/features/cam/cam-savings";
import {
  buildDraftCncProgram,
  defaultCamOperationNo,
} from "@/features/cam/draft-program";
import {
  computePlmSavings,
  PACKAGE_SAVINGS_TABLE,
} from "@/features/business/plm-savings";
import {
  modeBadgeLabel,
  TARGET_SYSTEMS,
  type ExportFormat,
} from "@/features/export/target-systems";
import { toB2MmlXml } from "@/features/export/to-b2mml-xml";
import { toTechCardCsv } from "@/features/export/to-csv";
import { toTechCardJson } from "@/features/export/to-json";
import { calculateRequest } from "@/features/process/request-calc";
import {
  buildSearchIndex,
  searchProcessIndex,
  type SearchKindFilter,
} from "@/features/process/search-index";
import type { TechCardExtraction, ValidationFlag } from "@/features/techcard/types";
import { hasValidationErrors, validate } from "@/features/techcard/validate";
import { cn } from "@/lib/utils";

type Props = {
  minimaxConfigured: boolean;
};

type ExportTab = ExportFormat;

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatRub(value: number): string {
  return `${value.toLocaleString("ru-RU", { maximumFractionDigits: 0 })} ₽`;
}

function minFieldConfidence(
  op: TechCardExtraction["operations"][number],
): number {
  const values = [
    op.name.confidence,
    op.equipment?.confidence,
    op.setupTimeMin?.confidence,
    op.pieceTimeMin?.confidence,
    ...op.tooling.map((t) => t.confidence),
    ...op.transitions.map((t) => t.text.confidence),
  ].filter((v): v is number => v != null);
  return values.length ? Math.min(...values) : 1;
}

function flagsForCell(
  flags: ValidationFlag[],
  opNo: string,
  fieldSuffix: string,
): ValidationFlag[] {
  const path = `operations[${opNo}].${fieldSuffix}`;
  return flags.filter((f) => f.fieldPath === path);
}

export function TechCardDashboard({ minimaxConfigured }: Props) {
  const [selectedCardId, setSelectedCardId] = useState(BUNDLED_CARDS[0].id);
  const [extractions, setExtractions] = useState<
    Record<string, TechCardExtraction>
  >({});
  const [demoMode, setDemoMode] = useState(!minimaxConfigured);
  const [warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewed, setReviewed] = useState(true);
  const [exportTab, setExportTab] = useState<ExportTab>("json");
  const [highlightPath, setHighlightPath] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchKind, setSearchKind] = useState<SearchKindFilter>("all");
  const [quantity, setQuantity] = useState(100);
  const [workingDays, setWorkingDays] = useState(14);
  const [camOpNo, setCamOpNo] = useState("005");
  const fetchGeneration = useRef(0);

  const loadAll = useCallback(() => {
    const generation = ++fetchGeneration.current;
    Promise.all(
      BUNDLED_CARDS.map(async (c) => {
        const response = await fetch(`${process.env.NEXT_PUBLIC_PORTAL_BASE ?? ""}/api/extract`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardId: c.id }),
        });
        if (!response.ok) throw new Error(c.id);
        const payload = (await response.json()) as {
          extraction: TechCardExtraction;
          demoMode: boolean;
          warning?: string;
        };
        return { cardId: c.id, payload };
      }),
    )
      .then((results) => {
        if (generation !== fetchGeneration.current) return;
        const next: Record<string, TechCardExtraction> = {};
        let anyDemo = false;
        let warn: string | null = null;
        for (const { cardId, payload } of results) {
          next[cardId] = payload.extraction;
          if (payload.demoMode) anyDemo = true;
          if (payload.warning) warn = payload.warning;
        }
        setExtractions(next);
        setDemoMode(anyDemo || !minimaxConfigured);
        setWarning(warn);
        setLoading(false);
      })
      .catch(() => {
        if (generation !== fetchGeneration.current) return;
        setLoading(false);
      });
  }, [minimaxConfigured]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const card = extractions[selectedCardId];
  const flags = useMemo(() => (card ? validate(card) : []), [card]);
  const exportHasIssues =
    flags.length > 0 || (card ? hasValidationErrors(flags) : false);

  const businessRaw = useMemo(
    () => (card ? computeBusinessResult(card, false) : null),
    [card],
  );
  const businessReviewed = useMemo(
    () => (card ? computeBusinessResult(card, true) : null),
    [card],
  );
  const business = reviewed ? businessReviewed : businessRaw;

  const searchIndex = useMemo(
    () => buildSearchIndex(Object.values(extractions)),
    [extractions],
  );
  const searchHits = useMemo(
    () => searchProcessIndex(searchIndex, searchQuery, searchKind),
    [searchIndex, searchQuery, searchKind],
  );

  const plm = useMemo(() => computePlmSavings(), []);
  const camSavings = useMemo(() => computeCamSavings(), []);

  const camDraft = useMemo(() => {
    if (!card) return null;
    try {
      return buildDraftCncProgram(card, camOpNo);
    } catch {
      return null;
    }
  }, [card, camOpNo]);

  const exportPreview = useMemo(() => {
    if (!card) return "";
    switch (exportTab) {
      case "json":
        return toTechCardJson(card);
      case "b2mml":
        return toB2MmlXml(card);
      case "csv":
        return toTechCardCsv(card);
      default: {
        const _exhaustive: never = exportTab;
        return _exhaustive;
      }
    }
  }, [card, exportTab]);

  const partsForRequest = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of BUNDLED_CARDS) {
      const ext = extractions[c.id];
      if (ext) seen.set(ext.part.designation.value, c.id);
    }
    return [...seen.entries()];
  }, [extractions]);

  const [requestPartCardId, setRequestPartCardId] = useState(
    BUNDLED_CARDS[0].id,
  );
  const requestCard = extractions[requestPartCardId];

  if (loading || !card) {
    return (
      <p className="text-sm text-muted-foreground">Загрузка техкарт…</p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {demoMode && (
        <Alert>
          <AlertTitle>Демо-режим, без ключа</AlertTitle>
          <AlertDescription>
            Используются предзагруженные извлечения. Задайте MINIMAX_API_KEY для
            живого распознавания сканов.
          </AlertDescription>
        </Alert>
      )}
      {warning && (
        <Alert variant="destructive">
          <AlertTitle>Откат на демо-данные</AlertTitle>
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      )}

      <ToggleGroup
        value={selectedCardId ? [selectedCardId] : []}
        onValueChange={(values) => {
          const v = values[0];
          if (!v) return;
          setSelectedCardId(v);
          const ext = extractions[v];
          if (ext) setCamOpNo(defaultCamOperationNo(ext));
        }}
        className="justify-start"
      >
        {BUNDLED_CARDS.map((c) => (
          <ToggleGroupItem key={c.id} value={c.id}>
            {c.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Скан операционной карты</CardTitle>
          </CardHeader>
          <CardContent>
            <Image
              src={`/cards/${selectedCardId}.png`}
              alt="Скан карты"
              width={680}
              height={480}
              className="w-full rounded-md border bg-muted/30"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Операции</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[420px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>№</TableHead>
                    <TableHead>Операция / переходы</TableHead>
                    <TableHead>Оборудование</TableHead>
                    <TableHead>Оснастка</TableHead>
                    <TableHead>Тпз</TableHead>
                    <TableHead>Тшт</TableHead>
                    <TableHead>Увер.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {card.operations.map((op) => {
                    const conf = minFieldConfidence(op);
                    const low = conf < 0.8;
                    const errEquipment = flagsForCell(
                      flags,
                      op.opNo,
                      "equipment",
                    );
                    const errTool = flagsForCell(flags, op.opNo, "tooling");
                    const transitions = op.transitions
                      .map((t) => `${t.no}. ${t.text.value}`)
                      .join("; ");
                    return (
                      <TableRow key={op.opNo}>
                        <TableCell>{op.opNo}</TableCell>
                        <TableCell
                          className={cn(
                            low && "bg-amber-100/80",
                            highlightPath === `operations[${op.opNo}].name` &&
                              "ring-2 ring-primary",
                          )}
                        >
                          <div>{op.name.value}</div>
                          <div className="text-xs text-muted-foreground">
                            {transitions}
                          </div>
                          {low && (
                            <span className="text-[10px] text-amber-800">
                              проверить
                            </span>
                          )}
                        </TableCell>
                        <TableCell
                          className={cn(
                            errEquipment.length > 0 &&
                              "outline outline-2 outline-red-500",
                          )}
                        >
                          {op.equipment?.value ?? "—"}
                        </TableCell>
                        <TableCell
                          className={cn(
                            (low || errTool.length > 0) && "bg-amber-100/80",
                            errTool.length > 0 &&
                              "outline outline-2 outline-red-500",
                          )}
                        >
                          {op.tooling.map((t) => t.value).join(", ") || "—"}
                        </TableCell>
                        <TableCell>{op.setupTimeMin?.value ?? "—"}</TableCell>
                        <TableCell>{op.pieceTimeMin?.value ?? "—"}</TableCell>
                        <TableCell>{conf.toFixed(2)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {flags.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Проверка данных</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {flags.map((f, i) => (
              <div key={`${f.code}-${i}`} className="flex items-start gap-2 text-sm">
                <Badge
                  variant={f.severity === "error" ? "destructive" : "secondary"}
                >
                  {f.severity === "error" ? "ошибка" : "предупреждение"}
                </Badge>
                <span>{f.message}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Экспорт</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs
              value={exportTab}
              onValueChange={(v) => setExportTab(v as ExportTab)}
            >
              <TabsList>
                <TabsTrigger value="json">JSON</TabsTrigger>
                <TabsTrigger value="b2mml">B2MML XML</TabsTrigger>
                <TabsTrigger value="csv">CSV</TabsTrigger>
              </TabsList>
              <TabsContent value={exportTab}>
                <ScrollArea className="h-48 rounded-md border bg-muted/20 p-3">
                  <pre className="text-xs whitespace-pre-wrap break-all">
                    {exportPreview}
                  </pre>
                </ScrollArea>
              </TabsContent>
            </Tabs>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  downloadText(
                    `techcard-${selectedCardId}.json`,
                    toTechCardJson(card),
                    "application/json",
                  )
                }
              >
                Скачать JSON
                {exportHasIssues && (
                  <Badge className="ml-2" variant="secondary">
                    есть ошибки
                  </Badge>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  downloadText(
                    `techcard-${selectedCardId}.b2mml.xml`,
                    toB2MmlXml(card),
                    "application/xml",
                  )
                }
              >
                Скачать B2MML XML
                {exportHasIssues && (
                  <Badge className="ml-2" variant="secondary">
                    есть ошибки
                  </Badge>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  downloadText(
                    `techcard-${selectedCardId}.csv`,
                    toTechCardCsv(card),
                    "text/csv",
                  )
                }
              >
                Скачать CSV
                {exportHasIssues && (
                  <Badge className="ml-2" variant="secondary">
                    есть ошибки
                  </Badge>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Кто прочитает этот файл</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-72">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Пакет</TableHead>
                    <TableHead>Режим</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {TARGET_SYSTEMS.filter(
                    (row) => row.modes[exportTab] !== "not_applicable",
                  ).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <a
                          href={row.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline underline-offset-2"
                        >
                          {row.name}
                        </a>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {modeBadgeLabel(row.modes[exportTab])}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Что это даёт</CardTitle>
          <Badge variant="secondary">{BUSINESS_CONFIG.label}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <ToggleGroup
            value={[reviewed ? "reviewed" : "raw"]}
            onValueChange={(values) => {
              const v = values[0];
              if (v) setReviewed(v === "reviewed");
            }}
          >
            <ToggleGroupItem value="raw">как распознано</ToggleGroupItem>
            <ToggleGroupItem value="reviewed">после проверки</ToggleGroupItem>
          </ToggleGroup>
          {business && businessRaw && businessReviewed && (
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">Трудоёмкость, н/ч на деталь</p>
                <p className="text-xl font-semibold">
                  {business.labourNormoHoursPerPart.toFixed(2)}
                </p>
                {!reviewed && (
                  <p className="text-xs text-amber-700">
                    Без проверки завышена на{" "}
                    {(
                      businessRaw.labourNormoHoursPerPart -
                      businessReviewed.labourNormoHoursPerPart
                    ).toFixed(2)}{" "}
                    н/ч
                  </p>
                )}
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Себестоимость детали</p>
                <p className="text-xl font-semibold">
                  {formatRub(business.partCostRub)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Узкое место</p>
                <p className="text-xl font-semibold">
                  {business.machineLoads.find(
                    (m) => m.machineId === business.bottleneckMachineId,
                  )?.machineName ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  загрузка{" "}
                  {business.machineLoads
                    .find((m) => m.machineId === business.bottleneckMachineId)
                    ?.loadPercent.toFixed(0)}
                  %
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Расчёт по заявке</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <Label>Деталь</Label>
              <select
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                value={requestPartCardId}
                onChange={(e) => setRequestPartCardId(e.target.value)}
              >
                {partsForRequest.map(([designation, id]) => (
                  <option key={id} value={id}>
                    {designation}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Количество, шт</Label>
              <Input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </div>
            <div>
              <Label>Рабочих дней до срока</Label>
              <Input
                type="number"
                value={workingDays}
                onChange={(e) => setWorkingDays(Number(e.target.value))}
              />
            </div>
          </div>
          {requestCard && (() => {
            const r = calculateRequest({
              card: requestCard,
              quantity,
              workingDaysUntilDeadline: workingDays,
            });
            if (!r.ok) {
              return <p className="text-sm text-destructive">{r.error}</p>;
            }
            return (
              <div className="space-y-2 text-sm">
                {r.hasValidationIssues && (
                  <p className="text-amber-700">
                    расчёт по данным с ошибками проверки
                  </p>
                )}
                <p>
                  Трудоёмкость заказа:{" "}
                  <strong>{r.labourNormoHours.toFixed(1)} н/ч</strong>
                </p>
                <p>
                  Себестоимость заказа:{" "}
                  <strong>{formatRub(r.orderCostRub)}</strong>
                </p>
                {r.verdict === "feasible" ? (
                  <Badge>выполнимо</Badge>
                ) : (
                  <Badge variant="destructive">
                    узкое место: {r.bottleneckMachine}; не хватает{" "}
                    {r.shortfallHours.toFixed(1)} ч ≈ {r.shortfallShifts} смен
                  </Badge>
                )}
              </div>
            );
          })()}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Поиск по техпроцессам</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Резец, станок, материал…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="max-w-md"
            />
            <select
              className="rounded-md border px-3 py-2 text-sm"
              value={searchKind}
              onChange={(e) =>
                setSearchKind(e.target.value as SearchKindFilter)
              }
            >
              <option value="all">все</option>
              <option value="tool">инструмент</option>
              <option value="equipment">оборудование</option>
              <option value="material">материал</option>
            </select>
          </div>
          <p className="text-sm text-muted-foreground">
            {searchQuery
              ? searchHits.length
                ? `Найдено: ${searchHits.length}`
                : "Ничего не найдено"
              : `в индексе ${searchIndex.length} полей из ${BUNDLED_CARDS.length} карт`}
          </p>
          <p className="text-xs text-muted-foreground">
            Раньше инженер листал сканы карт, чтобы понять, где используется
            резец или станок; теперь это один запрос по данным.
          </p>
          {searchHits.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Карта</TableHead>
                  <TableHead>№ оп.</TableHead>
                  <TableHead>Операция</TableHead>
                  <TableHead>Поле</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {searchHits.map((hit) => (
                  <TableRow
                    key={`${hit.cardId}-${hit.opNo}-${hit.fieldKind}-${hit.fieldValue}`}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedCardId(hit.cardId);
                      const ext = extractions[hit.cardId];
                      if (ext) setCamOpNo(defaultCamOperationNo(ext));
                      setHighlightPath(
                        `operations[${hit.opNo}].${hit.fieldKind === "tool" ? "tooling" : hit.fieldKind}`,
                      );
                    }}
                  >
                    <TableCell>{hit.partDesignation}</TableCell>
                    <TableCell>{hit.opNo}</TableCell>
                    <TableCell>{hit.operationName}</TableCell>
                    <TableCell>{hit.fieldValue}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-2 border-primary shadow-md">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-2xl">{CAM_HERO_CONFIG.title}</CardTitle>
            <Badge>{CAM_HERO_CONFIG.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground max-w-3xl">
            Каждая новая деталь и каждое изменение техпроцесса требуют новой или
            переписанной программы ЧПУ. Из оцифрованной карты — черновик УП;
            программист проверяет его в CAM-системе.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert>
            <AlertTitle>
              Черновик — обязательна проверка в CAM-системе перед запуском на
              станке
            </AlertTitle>
            <AlertDescription>
              Текст ниже не является готовой программой к запуску на станке.
            </AlertDescription>
          </Alert>
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <Label>Операция для черновика УП</Label>
              <select
                className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm"
                value={camOpNo}
                onChange={(e) => setCamOpNo(e.target.value)}
                disabled={!card}
              >
                {card?.operations.map((op) => (
                  <option key={op.opNo} value={op.opNo}>
                    {op.opNo} — {op.name.value}
                  </option>
                ))}
              </select>
              <ScrollArea className="mt-2 h-56 rounded border bg-muted p-2">
                <pre className="text-xs font-mono whitespace-pre-wrap">
                  {camDraft?.text ?? "—"}
                </pre>
              </ScrollArea>
            </div>
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-lg border p-4">
                <div>
                  <p className="font-medium text-muted-foreground">Вручную</p>
                  <p className="text-2xl font-semibold">
                    {camSavings.manualHoursPerProgram} ч
                  </p>
                  <p className="text-xs">подготовка одной программы</p>
                </div>
                <div>
                  <p className="font-medium text-muted-foreground">
                    С черновиком из карты
                  </p>
                  <p className="text-2xl font-semibold">
                    {camSavings.draftHoursPerProgram} ч
                  </p>
                  <p className="text-xs">подготовка одной программы</p>
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Год</TableHead>
                    <TableHead>Ч программистов</TableHead>
                    <TableHead>Накопл.</TableHead>
                    <TableHead>Машино-ч (простой)</TableHead>
                    <TableHead>Накопл.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {camSavings.horizonRows.map((row) => (
                    <TableRow key={row.year}>
                      <TableCell>{row.year}</TableCell>
                      <TableCell>{row.programmerHoursThisYear}</TableCell>
                      <TableCell>{row.programmerHoursCumulative}</TableCell>
                      <TableCell>{row.machineHoursThisYear}</TableCell>
                      <TableCell>{row.machineHoursCumulative}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="text-xs text-muted-foreground">
                {CAM_HERO_CONFIG.label}: {CAM_HERO_CONFIG.cncMachines} станков
                ЧПУ, {CAM_HERO_CONFIG.programsPerYear} программ/год, экономия{" "}
                {CAM_HERO_CONFIG.hoursSavedPerProgram} ч на программу.
                Простой: {CAM_HERO_CONFIG.idleShareOfFund * 100}% фонда.
                Часы программистов и машино-часы — отдельные строки, не суммируются.
              </p>
              <p>
                Экономия машино-часов ({CAM_HERO_CONFIG.label}):{" "}
                {formatRub(camSavings.machineCostRubPerYear)}/год,{" "}
                {formatRub(camSavings.machineCostRubHorizon)} за{" "}
                {CAM_HERO_CONFIG.horizonYears} года (
                {CAM_HERO_CONFIG.machineHourRateRub} руб./маш.-ч).
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Экономия времени по прикладным пакетам</CardTitle>
          <Badge variant="secondary">{BUSINESS_CONFIG.label}</Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Пакет</TableHead>
                <TableHead>Процесс</TableHead>
                <TableHead>Было</TableHead>
                <TableHead>Стало</TableHead>
                <TableHead>Экономия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PACKAGE_SAVINGS_TABLE.map((row) => (
                <TableRow
                  key={row.id}
                  className={cn(row.highlight && "bg-primary/10 font-medium")}
                >
                  <TableCell>{row.package}</TableCell>
                  <TableCell>
                    {row.process}
                    {row.operationKind === "one_time" && (
                      <Badge variant="outline" className="ml-1 text-xs">
                        разово
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{row.before}</TableCell>
                  <TableCell>{row.after}</TableCell>
                  <TableCell>{row.savings}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="px-6 pb-4 text-xs text-muted-foreground">
            Строка PLM (разово): архив карт ≈{Math.round(plm.manualCalendarMonths)}{" "}
            мес. вручную → ≈{Math.round(plm.reviewCalendarMonths)} мес. с
            доцифровизацией ({plm.savedHours.toLocaleString("ru-RU")} ч) — не
            основной повторяющийся кейс.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}