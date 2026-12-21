import { NextResponse } from "next/server";
import { proxyFusionMcpTool } from "@/lib/fusion-mcp";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    tool?: string;
    input?: Record<string, unknown>;
  };

  if (!body.tool || !body.input) {
    return NextResponse.json({ error: "tool and input required" }, { status: 400 });
  }

  const proxied = await proxyFusionMcpTool(body.tool, body.input);
  if (proxied) {
    return NextResponse.json(proxied);
  }

  return NextResponse.json({ source: "local", data: { fallback: true } });
}