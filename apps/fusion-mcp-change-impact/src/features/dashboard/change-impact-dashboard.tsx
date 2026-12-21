"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { compareCosts } from "@/domain/cost/calculate";
import { MATERIALS } from "@/domain/materials";
import { rebuildMcpSequence } from "@/domain/mcp/engine";
import { getNumericParam, setPartParam } from "@/domain/params-access";
import { PARTS } from "@/domain/parts/catalog";
import type { MaterialId, PartParams } from "@/domain/types";
import { CostImpactTable } from "@/features/dashboard/cost-impact-table";
import { McpInspector } from "@/features/dashboard/mcp-inspector";
import { IsometricView } from "@/features/geometry/isometric-view";

const BATCH_OPTIONS = [50, 250, 1_000] as const;

type Props = {
  fusionMcpConfigured: boolean;
};

export function ChangeImpactDashboard({ fusionMcpConfigured }: Props) {
  const [partId, setPartId] = useState(PARTS[0].id);
  const part = PARTS.find((p) => p.id === partId) ?? PARTS[0];

  const [revisionB, setRevisionB] = useState<PartParams>(() =>
    structuredClone(part.revisionABaseline),
  );
  const [batchSize, setBatchSize] = useState<number>(250);

  const revisionA = part.revisionABaseline;

  const comparison = useMemo(
    () => compareCosts(part, revisionA, revisionB, batchSize),
    [part, revisionA, revisionB, batchSize],
  );

  const mcpCalls = useMemo(
    () => rebuildMcpSequence(part.designation, revisionA, revisionB),
    [part.designation, revisionA, revisionB],
  );

  function selectPart(nextId: string | null) {
    if (!nextId) {
      return;
    }
    const next = PARTS.find((p) => p.id === nextId) ?? PARTS[0];
    setPartId(next.id);
    setRevisionB(structuredClone(next.revisionABaseline));
  }

  function applyPreset(presetId: string) {
    const preset = part.presets.find((p) => p.id === presetId);
    if (!preset) {
      return;
    }
    setRevisionB(preset.apply(structuredClone(part.revisionABaseline)));
  }

  function resetRevisionB() {
    setRevisionB(structuredClone(part.revisionABaseline));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <aside className="flex flex-col gap-4 lg:col-span-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Деталь / сборка</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={partId} onValueChange={selectPart}>
              <SelectTrigger className="w-full">
                <SelectValue>{part.title}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PARTS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Обозначение: <span className="text-foreground">{part.designation}</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Инженерные изменения</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {part.presets.map((preset) => (
              <Button
                key={preset.id}
                variant="outline"
                size="sm"
                className="h-auto w-full justify-start whitespace-normal py-2 text-left text-xs"
                onClick={() => applyPreset(preset.id)}
              >
                {preset.label}
              </Button>
            ))}
            <Button variant="ghost" size="sm" className="w-full text-xs" onClick={resetRevisionB}>
              Вернуть параметры ревизии А
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Параметры ревизии Б</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {part.paramSchema.map((control) => {
              if (control.type === "material") {
                const mat = revisionB.materialId;
                return (
                  <div key={control.key} className="space-y-2">
                    <Label>{control.label}</Label>
                    <Select
                      value={mat}
                      onValueChange={(v) =>
                        v && setRevisionB(setPartParam(revisionB, "materialId", v as MaterialId))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue>{MATERIALS[mat].label}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(MATERIALS).map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              }
              const val = getNumericParam(revisionB, control.key);
              return (
                <div key={control.key} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <Label>{control.label}</Label>
                    <span className="tabular-nums text-muted-foreground">
                      {val} {control.unit}
                    </span>
                  </div>
                  <Slider
                    min={control.min}
                    max={control.max}
                    step={control.step}
                    value={[val]}
                    onValueChange={(values) => {
                      const next = Array.isArray(values) ? values[0] : values;
                      if (typeof next === "number") {
                        setRevisionB(setPartParam(revisionB, control.key, next));
                      }
                    }}
                  />
                </div>
              );
            })}

            <Separator />

            <div className="space-y-2">
              <Label>Размер партии</Label>
              <div className="flex flex-wrap gap-2">
                {BATCH_OPTIONS.map((n) => (
                  <Button
                    key={n}
                    size="sm"
                    variant={batchSize === n ? "default" : "outline"}
                    onClick={() => setBatchSize(n)}
                  >
                    {n.toLocaleString("ru-RU")} шт.
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </aside>

      <section className="flex flex-col gap-6 lg:col-span-9">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <CardTitle className="text-base">Геометрия: ревизия А vs Б</CardTitle>
            <div className="flex gap-2 text-xs">
              <Badge variant="outline">А — исходная</Badge>
              <Badge variant="secondary">Б — с правками</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <IsometricView revisionA={revisionA} revisionB={revisionB} />
          </CardContent>
        </Card>

        <Tabs defaultValue="cost">
          <TabsList>
            <TabsTrigger value="cost">Объём, труд и себестоимость</TabsTrigger>
            <TabsTrigger value="mcp">Autodesk Fusion MCP</TabsTrigger>
          </TabsList>
          <TabsContent value="cost" className="mt-4">
            <Card>
              <CardContent className="pt-6">
                <CostImpactTable comparison={comparison} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="mcp" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Вызовы инструментов MCP</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {fusionMcpConfigured
                    ? "Подключение FUSION_MCP_URL активно — маршрут /api/fusion/mcp доступен для проксирования."
                    : "Локальный параметрический движок геометрии и метрик; задайте FUSION_MCP_URL для прокси к Fusion MCP."}
                </p>
              </CardHeader>
              <CardContent>
                <McpInspector calls={mcpCalls} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}