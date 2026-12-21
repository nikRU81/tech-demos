import "server-only";

export function isFusionMcpConfigured(): boolean {
  const url = process.env.FUSION_MCP_URL?.trim();
  return Boolean(url);
}

export function getFusionMcpUrl(): string | null {
  const url = process.env.FUSION_MCP_URL?.trim();
  return url || null;
}

export async function proxyFusionMcpTool(
  tool: string,
  input: Record<string, unknown>,
): Promise<{ source: "remote" | "local"; data: Record<string, unknown> } | null> {
  const base = getFusionMcpUrl();
  if (!base) {
    return null;
  }
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/tools/call`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool, arguments: input }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as Record<string, unknown>;
    return { source: "remote", data };
  } catch {
    return null;
  }
}