"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AgentApiResponse } from "@/features/dashboard/technologist-agent-dashboard";
import type { DraftRoute } from "@/features/fund/types";

function statusBadge(status: string) {
  switch (status) {
    case "as_analog":
      return <Badge variant="secondary">как у аналога</Badge>;
    case "adjusted":
      return <Badge>скорректировано</Badge>;
    case "needs_input":
      return <Badge variant="outline">нужно задать</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

type Props = {
  className?: string;
  result: AgentApiResponse | null;
  draft: DraftRoute | null;
  baseIndex: number;
  fundStats: { total: number; flange: number; bushing: number; shaft: number; cover: number };
  onChooseBase: (index: number) => void;
  onSourceLink: (fundId: string, opNo: string) => void;
};

export function AnalogsPanel({
  className,
  result,
  draft,
  baseIndex,
  fundStats,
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
                      <TooltipTrigger>
                        <Button variant="ghost" size="sm" type="button">
                          Оценка
                        </Button>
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
            <p className="mb-3 text-sm">{result.explanation}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>№</TableHead>
                  <TableHead>Операция</TableHead>
                  <TableHead>Тпз</TableHead>
                  <TableHead>Тшт</TableHead>
                  <TableHead>Статус</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {draft.operations.map((op) => (
                  <TableRow key={op.opNo}>
                    <TableCell>{op.opNo}</TableCell>
                    <TableCell>{op.name.value}</TableCell>
                    <TableCell>{op.setupTimeMin.value}</TableCell>
                    <TableCell>
                      <Tooltip>
                        <TooltipTrigger>{op.pieceTimeMin.value}</TooltipTrigger>
                        {op.pieceTimeMin.rule && (
                          <TooltipContent>{op.pieceTimeMin.rule}</TooltipContent>
                        )}
                      </Tooltip>
                    </TableCell>
                    <TableCell className="space-x-1">
                      {statusBadge(op.pieceTimeMin.status)}
                      <Button
                        variant="link"
                        size="sm"
                        className="px-0"
                        onClick={() =>
                          onSourceLink(draft.baseFundId, op.pieceTimeMin.sourceOpNo)
                        }
                      >
                        из {draft.baseDesignation}, оп. {op.opNo}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}