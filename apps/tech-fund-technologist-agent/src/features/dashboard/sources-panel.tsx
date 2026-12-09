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
import { loadFund } from "@/features/fund/load-fund";
import type { AnalogMatch } from "@/features/fund/types";

const fund = loadFund();

type Props = {
  className?: string;
  analogs: AnalogMatch[];
  baseFundId: string | null;
  selectedFundId: string | null;
  highlightOpNo: string | null;
  onSelect: (fundId: string) => void;
};

export function SourcesPanel({
  className,
  analogs,
  baseFundId,
  selectedFundId,
  highlightOpNo,
  onSelect,
}: Props) {
  const selected = fund.find((p) => p.fundId === selectedFundId);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">Источники из фонда</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {analogs.map((a) => (
          <button
            key={a.part.fundId}
            type="button"
            className={`w-full rounded-lg border p-3 text-left hover:bg-muted/50 ${
              selectedFundId === a.part.fundId ? "ring-2 ring-primary" : ""
            }`}
            onClick={() => onSelect(a.part.fundId)}
          >
            <p className="font-medium">{a.part.designation}</p>
            <p className="text-xs text-muted-foreground">
              {a.part.archiveYear} · {a.part.features.material}
            </p>
            {baseFundId === a.part.fundId && (
              <Badge className="mt-1">использован как основа</Badge>
            )}
          </button>
        ))}

        {selected && (
          <div className="mt-4 rounded-lg border bg-card p-3 text-sm">
            <p className="font-medium">{selected.card.part.name.value}</p>
            <p>{selected.card.part.designation.value}</p>
            <p>{selected.card.part.material.value}</p>
            <Table className="mt-2">
              <TableHeader>
                <TableRow>
                  <TableHead>№</TableHead>
                  <TableHead>Операция</TableHead>
                  <TableHead>Тпз</TableHead>
                  <TableHead>Тшт</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selected.card.operations.map((op) => (
                  <TableRow
                    key={op.opNo}
                    className={
                      highlightOpNo === op.opNo ? "bg-amber-500/10" : undefined
                    }
                  >
                    <TableCell>{op.opNo}</TableCell>
                    <TableCell>{op.name.value}</TableCell>
                    <TableCell>{op.setupTimeMin?.value}</TableCell>
                    <TableCell>{op.pieceTimeMin?.value}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}