import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMln, formatPct } from "@/lib/utils";
import type { ConsolidationPack } from "@/domain/types";

type Props = { pack: ConsolidationPack };

export function KpiRow({ pack }: Props) {
  const items = [
    {
      title: "Выручка группы",
      value: `${formatMln(pack.kpis.consolidatedRevenue)} млн ₽`,
      hint: pack.period.label,
    },
    {
      title: "EBITDA",
      value: `${formatMln(pack.kpis.consolidatedEbitda)} млн ₽`,
      hint: "после элиминации ВГО",
    },
    {
      title: "Чистая прибыль",
      value: `${formatMln(pack.kpis.consolidatedNet)} млн ₽`,
      hint: "консолидировано",
    },
    {
      title: "Сверки ВГО",
      value: formatPct(pack.kpis.vgoMatchedPct),
      hint:
        pack.kpis.openBreaks > 0
          ? `${pack.kpis.openBreaks} расхожд.`
          : "все пары согласованы",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <Card key={item.title}>
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">
              {item.title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">{item.hint}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}