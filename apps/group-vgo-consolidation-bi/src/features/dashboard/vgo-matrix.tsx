import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { entityLabel } from "@/domain/sqlite";
import type { ConsolidationPack, EntityId, IntercompanyCell } from "@/domain/types";
import { cn, formatMln } from "@/lib/utils";

type Props = {
  pack: ConsolidationPack;
  onBreakClick: (cell: IntercompanyCell) => void;
};

export function VgoMatrix({ pack, onBreakClick }: Props) {
  const short = (id: EntityId) => entityLabel(id);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Матрица сверок ВГО</CardTitle>
        <CardDescription>
          Обороты между юрлицами: продавец по строкам, покупатель по столбцам. Зелёный — пара
          согласована, красный — расхождение.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="px-2 py-2 text-left text-[var(--muted-foreground)]">Продавец \ Покупатель</th>
              {pack.entities.map((e) => (
                <th key={e.id} className="px-2 py-2 text-center font-medium">
                  {e.shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pack.matrix.map((row, ri) => (
              <tr key={pack.entities[ri].id}>
                <td className="px-2 py-2 font-medium">{pack.entities[ri].shortName}</td>
                {row.map((cell) => (
                  <MatrixCell key={`${cell.sellerId}-${cell.buyerId}`} cell={cell} onBreakClick={onBreakClick} short={short} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function MatrixCell({
  cell,
  onBreakClick,
  short,
}: {
  cell: IntercompanyCell;
  onBreakClick: (cell: IntercompanyCell) => void;
  short: (id: EntityId) => string;
}) {
  if (cell.sellerId === cell.buyerId) {
    return <td className="px-2 py-2 text-center text-[var(--muted-foreground)]">—</td>;
  }
  if (cell.sellerAmount < 0.01 && cell.buyerAmount < 0.01) {
    return <td className="px-2 py-2 text-center text-[var(--muted-foreground)]">·</td>;
  }

  const unmatched = !cell.matched;
  return (
    <td className="px-1 py-1">
      <button
        type="button"
        disabled={!unmatched}
        onClick={() => unmatched && onBreakClick(cell)}
        className={cn(
          "w-full rounded-md border px-2 py-2 text-left transition-colors",
          unmatched
            ? "cursor-pointer border-[color-mix(in_oklch,var(--destructive)_40%,white)] bg-[color-mix(in_oklch,var(--destructive)_8%,white)] hover:bg-[color-mix(in_oklch,var(--destructive)_14%,white)]"
            : "border-[color-mix(in_oklch,var(--success)_35%,white)] bg-[color-mix(in_oklch,var(--success)_10%,white)]",
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-xs font-medium tabular-nums">
            {formatMln(cell.sellerAmount)} / {formatMln(cell.buyerAmount)}
          </span>
          {unmatched ? (
            <Badge variant="danger">Δ {formatMln(Math.abs(cell.delta))}</Badge>
          ) : (
            <Badge variant="success">OK</Badge>
          )}
        </div>
        {unmatched && cell.breakReason ? (
          <p className="mt-1 text-[10px] leading-snug text-[var(--destructive)]">
            {short(cell.sellerId)} → {short(cell.buyerId)}: {cell.breakReason}
          </p>
        ) : null}
      </button>
    </td>
  );
}