import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PERIODS } from "@/domain/catalog";
import { buildConsolidation } from "@/domain/seed";
import { breakDrillSql, buildConsolidationDatabase } from "@/domain/sqlite";
import type { IntercompanyCell, PeriodId } from "@/domain/types";
import { KpiRow } from "@/features/dashboard/kpi-row";
import { PlTable } from "@/features/dashboard/pl-table";
import { SqlInspector, type SqlInspectorHandle } from "@/features/dashboard/sql-inspector";
import { VgoMatrix } from "@/features/dashboard/vgo-matrix";
import { Database } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export default function App() {
  const [periodId, setPeriodId] = useState<PeriodId>("Q1-2026");
  const [dbBytes, setDbBytes] = useState<Uint8Array | null>(null);
  const [activeSql, setActiveSql] = useState<string | undefined>();
  const [focusPair, setFocusPair] = useState<{
    sellerId: IntercompanyCell["sellerId"];
    buyerId: IntercompanyCell["buyerId"];
  }>();
  const sqlRef = useRef<SqlInspectorHandle>(null);

  const pack = useMemo(() => buildConsolidation(periodId), [periodId]);

  useEffect(() => {
    let cancelled = false;
    void buildConsolidationDatabase().then((bytes) => {
      if (!cancelled) setDbBytes(bytes);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function onBreakClick(cell: IntercompanyCell) {
    const sql = breakDrillSql(periodId, cell.sellerId, cell.buyerId);
    setFocusPair({ sellerId: cell.sellerId, buyerId: cell.buyerId });
    setActiveSql(sql);
    void sqlRef.current?.runSql(sql);
  }

  return (
    <div className="min-h-full bg-[linear-gradient(180deg,#f5f8fc_0%,#eef2f8_40%,#e9eef6_100%)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-4 lg:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">
                ПромГрупп · консолидация и ВГО
              </h1>
              <p className="text-sm text-[var(--muted-foreground)]">
                Управленческая отчётность группы · локальная аналитика
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary">4 юрлица</Badge>
            <div className="w-[180px]">
              <Select value={periodId} onValueChange={(v) => setPeriodId(v as PeriodId)}>
                <SelectTrigger aria-label="Период">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIODS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-4 px-4 py-4 lg:px-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="flex flex-col gap-4">
          <KpiRow pack={pack} />
          <PlTable pack={pack} />
          <VgoMatrix pack={pack} onBreakClick={onBreakClick} />
        </div>
        <SqlInspector
          ref={sqlRef}
          dbBytes={dbBytes}
          periodId={periodId}
          sellerId={focusPair?.sellerId}
          buyerId={focusPair?.buyerId}
          activeSql={activeSql}
        />
      </main>
    </div>
  );
}