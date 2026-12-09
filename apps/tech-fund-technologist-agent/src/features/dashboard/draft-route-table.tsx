"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { DraftRoute, ValueStatus } from "@/features/fund/types";
import { needPlaceholder } from "@/features/route/need-placeholder";

const STATUS_LABEL: Record<ValueStatus, string> = {
  as_analog: "как у аналога",
  adjusted: "скорректировано",
  needs_input: "нужно задать",
};

type Props = {
  draft: DraftRoute;
  onSourceLink: (fundId: string, opNo: string) => void;
};

export function DraftRouteTable({ draft, onSourceLink }: Props) {
  return (
    <div className="overflow-x-auto">
    <Table className="min-w-[640px]">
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
            <TableCell>{formatCell(op.setupTimeMin.value)}</TableCell>
            <TableCell>
              <Tooltip>
                <TooltipTrigger>{formatCell(op.pieceTimeMin.value)}</TooltipTrigger>
                {op.pieceTimeMin.rule && (
                  <TooltipContent>{op.pieceTimeMin.rule}</TooltipContent>
                )}
              </Tooltip>
            </TableCell>
            <TableCell className="space-x-1">
              <Badge variant={badgeVariant(op.pieceTimeMin.status)}>
                {STATUS_LABEL[op.pieceTimeMin.status]}
              </Badge>
              {op.cuttingModesStatus === "needs_input" && (
                <Badge variant="outline">{needPlaceholder("режимы резания")}</Badge>
              )}
              {op.opNo !== "—" && (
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
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    </div>
  );
}

function formatCell(value: number | string | null | undefined) {
  if (value == null) return "—";
  return String(value).replace(".", ",");
}

function badgeVariant(
  status: ValueStatus,
): "default" | "secondary" | "outline" {
  switch (status) {
    case "as_analog":
      return "secondary";
    case "adjusted":
      return "default";
    case "needs_input":
      return "outline";
    default: {
      const _never: never = status;
      return _never;
    }
  }
}