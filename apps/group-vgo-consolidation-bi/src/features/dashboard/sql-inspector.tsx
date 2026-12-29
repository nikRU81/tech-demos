import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { SqlPresetId } from "@/domain/sqlite";
import { presetSql } from "@/domain/sqlite";
import type { EntityId, PeriodId } from "@/domain/types";
import type { DatasetteLiteElement } from "datasette-lite";
import { Upload } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

export type SqlInspectorHandle = {
  runSql: (sql: string) => Promise<void>;
  navigatePath: (path: string) => Promise<void>;
};

type Props = {
  dbBytes: Uint8Array | null;
  periodId: PeriodId;
  sellerId?: EntityId;
  buyerId?: EntityId;
  activeSql?: string;
};

const PRESETS: { id: SqlPresetId; label: string }[] = [
  { id: "breaks", label: "Все разрывы ВГО" },
  { id: "pair", label: "Проводки по паре юрлиц" },
  { id: "trial", label: "Сводная оборотка по счетам" },
  { id: "cutoff", label: "Проверка отсечки периода" },
];

export const SqlInspector = forwardRef<SqlInspectorHandle, Props>(function SqlInspector(
  { dbBytes, periodId, sellerId, buyerId, activeSql },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const liteRef = useRef<DatasetteLiteElement | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [customSql, setCustomSql] = useState(presetSql("breaks", periodId));

  useImperativeHandle(ref, () => ({
    async runSql(sql: string) {
      setCustomSql(sql);
      const el = liteRef.current;
      if (!el) return;
      const path = `/consolidation?sql=${encodeURIComponent(sql)}`;
      await el.navigate(path, { replace: false });
    },
    async navigatePath(path: string) {
      const el = liteRef.current;
      if (el) await el.navigate(path, { replace: false });
    },
  }));

  useEffect(() => {
    if (!dbBytes || !hostRef.current) return;
    setStatus("loading");
    hostRef.current.replaceChildren();
    const el = document.createElement("datasette-lite");
    el.setAttribute("assets", `${import.meta.env.BASE_URL}datasette-lite/`);
    el.setAttribute("service-worker", `${import.meta.env.BASE_URL}datasette-lite/sw.js`);
    el.setAttribute("drop", "");
    el.setAttribute("hide", "header footer");
    el.style.minHeight = "22rem";
    const file = new Blob([new Uint8Array(dbBytes)], {
      type: "application/x-sqlite3",
    });
    el.options = {
      assets: `${import.meta.env.BASE_URL}datasette-lite/`,
      serviceWorker: `${import.meta.env.BASE_URL}datasette-lite/sw.js`,
      databases: [{ file, name: "consolidation" }],
      path: "/consolidation/journal_entries",
    };
    const onReady = () => setStatus("ready");
    const onError = () => setStatus("error");
    el.addEventListener("datasette-ready", onReady);
    el.addEventListener("datasette-error", onError);
    hostRef.current.appendChild(el);
    liteRef.current = el;
    void el.ready.then(onReady).catch(onError);
    return () => {
      el.removeEventListener("datasette-ready", onReady);
      el.removeEventListener("datasette-error", onError);
      el.remove();
      liteRef.current = null;
    };
  }, [dbBytes]);

  useEffect(() => {
    setCustomSql(presetSql("breaks", periodId));
  }, [periodId]);

  useEffect(() => {
    if (!activeSql || !liteRef.current) return;
    void liteRef.current.navigate(`/consolidation?sql=${encodeURIComponent(activeSql)}`);
  }, [activeSql]);

  async function applyPreset(id: SqlPresetId) {
    const sql = presetSql(id, periodId, sellerId, buyerId);
    setCustomSql(sql);
    const el = liteRef.current;
    if (el) {
      await el.navigate(`/consolidation?sql=${encodeURIComponent(sql)}`);
    }
  }

  async function runCustom() {
    const el = liteRef.current;
    if (el) {
      await el.navigate(`/consolidation?sql=${encodeURIComponent(customSql)}`);
    }
  }

  async function loadCsv() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.onchange = async () => {
      const file = input.files?.[0];
      const el = liteRef.current;
      if (file && el) {
        await el.addFile(file);
      }
    };
    input.click();
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <CardTitle>SQL-инспектор</CardTitle>
        <CardDescription>
          Datasette Lite в браузере: запросы к регистрам консолидации без передачи данных на сервер
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Button key={p.id} size="sm" variant="secondary" onClick={() => void applyPreset(p.id)}>
              {p.label}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => void loadCsv()}>
            <Upload className="h-4 w-4" />
            Загрузить CSV
          </Button>
        </div>
        <textarea
          className="min-h-[88px] w-full rounded-md border border-[var(--border)] bg-[var(--card)] p-3 font-mono text-xs"
          value={customSql}
          onChange={(e) => setCustomSql(e.target.value)}
          spellCheck={false}
        />
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => void runCustom()} disabled={status !== "ready"}>
            Выполнить SQL
          </Button>
          <span className="text-xs text-[var(--muted-foreground)]">
            {status === "loading" && "Загрузка Pyodide и Datasette…"}
            {status === "ready" && "Готов к запросам"}
            {status === "error" && "Ошибка запуска инспектора"}
          </span>
        </div>
        <div ref={hostRef} className="min-h-[22rem] flex-1" />
      </CardContent>
    </Card>
  );
});