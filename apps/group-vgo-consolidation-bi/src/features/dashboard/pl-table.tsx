import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ConsolidationPack } from "@/domain/types";
import { eliminationCsv, plCsv } from "@/domain/sqlite";
import { downloadText, formatMln, formatPct } from "@/lib/utils";
import { Download } from "lucide-react";

type Props = { pack: ConsolidationPack };

export function PlTable({ pack }: Props) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Сводный отчёт о прибылях и убытках</CardTitle>
          <CardDescription>
            Показатели по юрлицам, элиминация внутригрупповых оборотов и итог консолидации
          </CardDescription>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadText(`pl-${pack.period.id}.csv`, plCsv(pack))
            }
          >
            <Download className="h-4 w-4" />
            P&amp;L CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadText(`elimination-${pack.period.id}.csv`, eliminationCsv(pack))
            }
          >
            <Download className="h-4 w-4" />
            Журнал элиминации
          </Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-[var(--muted-foreground)]">
              <th className="px-2 py-2 font-medium">Показатель</th>
              {pack.entities.map((e) => (
                <th key={e.id} className="px-2 py-2 text-right font-medium">
                  {e.shortName}
                </th>
              ))}
              <th className="px-2 py-2 text-right font-medium">Сумма до элиминации</th>
              <th className="px-2 py-2 text-right font-medium">Элиминация ВГО</th>
              <th className="px-2 py-2 text-right font-medium">Итого консолидация</th>
              <th className="px-2 py-2 text-right font-medium">Маржа %</th>
            </tr>
          </thead>
          <tbody>
            {pack.plRows.map((row) => (
              <tr key={row.key} className="border-b border-[var(--border)]/70">
                <td className="px-2 py-2 font-medium">{row.label}</td>
                {pack.entities.map((e) => (
                  <td key={e.id} className="px-2 py-2 text-right tabular-nums">
                    {formatMln(row.byEntity[e.id])}
                  </td>
                ))}
                <td className="px-2 py-2 text-right tabular-nums">
                  {formatMln(row.sumBeforeElim)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-[var(--destructive)]">
                  {row.elimination > 0.01 ? `−${formatMln(row.elimination)}` : "—"}
                </td>
                <td className="px-2 py-2 text-right font-semibold tabular-nums">
                  {formatMln(row.consolidated)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-[var(--muted-foreground)]">
                  {row.key === "revenue" ? "—" : row.marginPct != null ? formatPct(row.marginPct) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}