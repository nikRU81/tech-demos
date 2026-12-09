"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { partTypeLabel } from "@/features/agent/parse-query";
import type { TechnologistQuery } from "@/features/fund/types";
import { useState } from "react";

type ChatMessage = { role: "user" | "agent"; text: string };

type Props = {
  className?: string;
  messages: ChatMessage[];
  pending: boolean;
  query: TechnologistQuery | null;
  examples: string[];
  onSubmit: (text: string) => void;
};

export function ChatPanel({
  className,
  messages,
  pending,
  query,
  examples,
  onSubmit,
}: Props) {
  const [input, setInput] = useState("");

  return (
    <div className={className}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="text-base">Чат с агентом</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <ScrollArea className="h-48 pr-2">
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                История запросов появится здесь.
              </p>
            ) : (
              <div className="space-y-2">
                {messages.map((m, i) => (
                  <div
                    key={`${m.role}-${i}`}
                    className={`rounded-lg px-3 py-2 text-sm ${
                      m.role === "user"
                        ? "ml-4 bg-primary text-primary-foreground"
                        : "mr-4 bg-muted"
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = input.trim();
              if (!t) return;
              onSubmit(t);
              setInput("");
            }}
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Например: Нужен техпроцесс на фланец Ф-240, сталь 40Х"
            />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Думаю…" : "Спросить"}
            </Button>
          </form>
          <div className="flex flex-wrap gap-2">
            {examples.map((q) => (
              <Button
                key={q}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSubmit(q)}
              >
                {q.length > 36 ? `${q.slice(0, 34)}…` : q}
              </Button>
            ))}
          </div>
          {query && (
            <Card className="bg-muted/40">
              <CardHeader className="py-2">
                <CardTitle className="text-sm">Как агент понял запрос</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-1 pt-0">
                <p>Тип: {partTypeLabel(query.partType)}</p>
                <p>Обозначение: {query.designation ?? "не указано"}</p>
                <p>Материал: {query.material ?? "не указано"}</p>
                <p>
                  Размер:{" "}
                  {query.outerDiameterMm
                    ? `Ø ${query.outerDiameterMm} мм`
                    : "не указано"}
                </p>
                <p>Масса: {query.massKg ?? "не указано"}</p>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </div>
  );
}