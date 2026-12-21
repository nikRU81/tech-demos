"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import type { McpCallRecord } from "@/domain/types";

type Props = {
  calls: McpCallRecord[];
};

export function McpInspector({ calls }: Props) {
  return (
    <ScrollArea className="h-[min(420px,50vh)] rounded-md border border-border bg-muted/20 p-3">
      <div className="space-y-4 font-mono text-xs">
        {calls.map((call, idx) => (
          <div key={`${call.tool}-${call.timestamp}-${idx}`} className="space-y-1">
            <div className="font-semibold text-foreground">{call.tool}</div>
            <pre className="whitespace-pre-wrap break-all text-muted-foreground">
              {JSON.stringify({ input: call.input, output: call.output }, null, 2)}
            </pre>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}