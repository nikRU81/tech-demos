"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AgentApiResponse } from "@/features/dashboard/technologist-agent-dashboard";
import { DraftRouteTable } from "@/features/dashboard/draft-route-table";
import type { DraftRoute } from "@/features/fund/types";

type Props = {
  className?: string;
  result: AgentApiResponse | null;
  draft: DraftRoute | null;
  baseIndex: number;
  fundStats: { total: number; flange: number; bushing: number; shaft: number; cover: number };
  explanation: string;
  onChooseBase: (index: number) => void;
  onSourceLink: (fundId: string, opNo: string) => void;
};

export function AnalogsPanel({
  className,
  result,
  draft,
  baseIndex,
  fundStats,
  explanation,
  onChooseBase,
  onSourceLink,
}: Props) {
  if (!result) {
    return (
      <Card className={className}>
        <CardContent className="pt-6 text-sm text-muted-foreground">
          Задайте вопрос агенту слева. В фонде {fundStats.total} деталей:{" "}
          {fundStats.flange} фланцев, {fundStats.bushing} втулок, {fundStats.shaft}{" "}
          валов, {fundStats.cover} крышек.
        </CardContent>
      </Card>
    );
  }

  if (result.analogs.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          В фонде нет деталей этого типа. Доступны: фланец, втулка, вал, крышка.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={`space-y-4 ${className ?? ""}`}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Похожие детали в фонде</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {result.analogs.map((match, idx) => {
            const diffs = result.differencesByFundId[match.part.fundId] ?? [];
            return (
              <div key={match.part.fundId} className="rounded-lg border p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {match.part.designation}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({match.part.partType})
                    </span>
                  </p>
                  <div className="flex items-center gap-2">
                    <Badge>{Math.round(match.score * 100)}%</Badge>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button variant="ghost" size="sm" type="button" />
                        }
                      >
                        Оценка
                      </TooltipTrigger>
                      <TooltipContent>
                        размеры {Math.round(match.scoreBreakdown.dim * 100)}% ·
                        материал {Math.round(match.scoreBreakdown.material * 100)}% ·
                        масса {Math.round(match.scoreBreakdown.mass * 100)}%
                      </TooltipContent>
                    </Tooltip>
                    <Button
                      size="sm"
                      variant={idx === baseIndex ? "default" : "outline"}
                      onClick={() => onChooseBase(idx)}
                    >
                      Взять за основу
                    </Button>
                  </div>
                </div>
                <ul className="list-disc pl-4 text-sm">
                  {diffs.map((d) => (
                    <li key={d.attribute}>{d.deltaText}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {draft && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Черновик маршрута</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm">{explanation}</p>
            <DraftRouteTable draft={draft} onSourceLink={onSourceLink} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}