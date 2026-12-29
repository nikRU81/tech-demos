"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { buildExplanationTemplate } from "@/features/agent/explain";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TooltipProvider } from "@/components/ui/tooltip";
import { adaptRoute } from "@/features/route/adapt-route";
import type {
  AnalogMatch,
  AttributeDifference,
  DraftRoute,
  TechnologistQuery,
} from "@/features/fund/types";
import { fundStats, loadFund } from "@/features/fund/load-fund";
import { ChatPanel } from "@/features/dashboard/chat-panel";
import { AnalogsPanel } from "@/features/dashboard/analogs-panel";
import { SourcesPanel } from "@/features/dashboard/sources-panel";
import { ActionBar } from "@/features/dashboard/action-bar";
import { SavingsBlock } from "@/features/dashboard/savings-block";

export type AgentApiResponse = {
  query: TechnologistQuery;
  analogs: AnalogMatch[];
  differencesByFundId: Record<string, AttributeDifference[]>;
  draft: DraftRoute | null;
  explanation: string;
  demoMode: boolean;
  fundStats?: ReturnType<typeof fundStats>;
  sources: { parse: "model" | "regex"; explanation: "model" | "template" };
  warning?: string;
};

type ChatMessage = { role: "user" | "agent"; text: string };

const EXAMPLE_QUERIES = [
  "Нужен техпроцесс на фланец Ф-240, сталь 40Х",
  "Вал В-90, сталь 45, длина 400",
  "Крышка К-160, чугун СЧ20",
];

const fund = loadFund();
const stats = fundStats(fund);

export function TechnologistAgentDashboard() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AgentApiResponse | null>(null);
  const [baseIndex, setBaseIndex] = useState(0);
  const [draft, setDraft] = useState<DraftRoute | null>(null);
  const [approved, setApproved] = useState(false);
  const [approvedAt, setApprovedAt] = useState<string | null>(null);
  const [selectedFundId, setSelectedFundId] = useState<string | null>(null);
  const [highlightOpNo, setHighlightOpNo] = useState<string | null>(null);
  const generationRef = useRef(0);

  const runQuery = useCallback(async (text: string) => {
    const gen = ++generationRef.current;
    setPending(true);
    setApproved(false);
    setApprovedAt(null);
    setMessages((m) => [...m, { role: "user", text }]);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_PORTAL_BASE ?? ""}/api/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error("Ошибка запроса");
      const data = (await res.json()) as AgentApiResponse;
      if (gen !== generationRef.current) return;

      setResult(data);
      setBaseIndex(0);
      setDraft(data.draft);
      setSelectedFundId(data.analogs[0]?.part.fundId ?? null);
      setMessages((m) => [
        ...m,
        {
          role: "agent",
          text: data.explanation,
        },
      ]);
    } catch {
      if (gen === generationRef.current) {
        setMessages((m) => [
          ...m,
          { role: "agent", text: "Не удалось получить ответ агента." },
        ]);
      }
    } finally {
      if (gen === generationRef.current) setPending(false);
    }
  }, []);

  const syncAgentChatExplanation = useCallback(
    (
      analogs: AnalogMatch[],
      selectedIndex: number,
      query: TechnologistQuery,
      nextDraft: DraftRoute,
    ) => {
      const text = buildExplanationTemplate(
        query,
        analogs,
        analogs[selectedIndex],
        nextDraft,
        fund.length,
      );
      setMessages((m) => {
        const copy = [...m];
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].role === "agent") {
            copy[i] = { role: "agent", text };
            return copy;
          }
        }
        return copy;
      });
    },
    [],
  );

  const chooseBase = useCallback(
    (index: number) => {
      if (!result?.analogs[index] || !result.query) return;
      setBaseIndex(index);
      const next = adaptRoute(result.query, result.analogs[index]);
      setDraft(next);
      setSelectedFundId(result.analogs[index].part.fundId);
      setApproved(false);
      setApprovedAt(null);
      syncAgentChatExplanation(result.analogs, index, result.query, next);
    },
    [result, syncAgentChatExplanation],
  );

  const explanation = useMemo(() => {
    if (!result?.query || !draft || !result.analogs[baseIndex]) {
      return result?.explanation ?? "";
    }
    return buildExplanationTemplate(
      result.query,
      result.analogs,
      result.analogs[baseIndex],
      draft,
      fund.length,
    );
  }, [result, draft, baseIndex]);

  const approve = useCallback(() => {
    setApproved(true);
    setApprovedAt(
      new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
    );
  }, []);

  return (
    <TooltipProvider>
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-background px-4 py-4 lg:px-6">
        <PageHeader />
        {result?.demoMode && (
          <Alert className="mt-3 max-w-3xl" variant="default">
            <AlertTitle>Демо-режим, без ключа</AlertTitle>
            <AlertDescription>
              Укажите MINIMAX_API_KEY для разбора запроса и формулировки ответа моделью.
            </AlertDescription>
          </Alert>
        )}
        {result?.warning && (
          <Alert className="mt-2 max-w-3xl">
            <AlertDescription>{result.warning}</AlertDescription>
          </Alert>
        )}
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4 xl:flex-row xl:gap-6 xl:p-6">
        <ChatPanel
          className="xl:w-[25%]"
          messages={messages}
          pending={pending}
          query={result?.query ?? null}
          examples={EXAMPLE_QUERIES}
          onSubmit={runQuery}
        />
        <AnalogsPanel
          className="xl:w-[45%]"
          result={result}
          draft={draft}
          baseIndex={baseIndex}
          fundStats={result?.fundStats ?? stats}
          explanation={explanation}
          onChooseBase={chooseBase}
          onSourceLink={(fundId, opNo) => {
            setSelectedFundId(fundId);
            setHighlightOpNo(opNo);
          }}
        />
        <SourcesPanel
          className="xl:w-[30%]"
          analogs={result?.analogs ?? []}
          baseFundId={draft?.baseFundId ?? null}
          selectedFundId={selectedFundId}
          highlightOpNo={highlightOpNo}
          onSelect={setSelectedFundId}
        />
      </div>

      <ActionBar
        approved={approved}
        approvedAt={approvedAt}
        query={result?.query ?? null}
        draft={draft}
        sourceFundIds={(result?.analogs ?? []).map((a) => a.part.fundId)}
        onApprove={approve}
      />

      <SavingsBlock />
    </div>
    </TooltipProvider>
  );
}

function PageHeader() {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Часть 2 серии
      </p>
      <h1 className="text-xl font-semibold lg:text-2xl">
        Технологический фонд КТД · Агент технолога (ОГТ)
      </h1>
    </div>
  );
}