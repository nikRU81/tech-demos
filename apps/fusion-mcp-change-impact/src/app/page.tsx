import { Suspense } from "react";
import { connection } from "next/server";
import { ChangeImpactDashboard } from "@/features/dashboard/change-impact-dashboard";
import { isFusionMcpConfigured } from "@/lib/fusion-mcp";

async function FusionStatus() {
  if (!process.env.PORTAL_BASE) {
    await connection();
  }
  const fusionMcpConfigured = isFusionMcpConfigured();
  return <ChangeImpactDashboard fusionMcpConfigured={fusionMcpConfigured} />;
}

export default function Home() {

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1400px] flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Инженерное изменение и влияние на себестоимость
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Сравнение ревизий 3D-модели в Autodesk Fusion через MCP: геометрия, объёмы материала,
          трудоёмкость и себестоимость партии до выпуска в цех.{" "}
          <a
            href="https://x.com/adskFusion/status/2133641420732801194"
            className="underline underline-offset-2"
            target="_blank"
            rel="noreferrer"
          >
            Fusion MCP
          </a>
          .
        </p>
      </header>

      <Suspense
        fallback={
          <div className="text-sm text-muted-foreground">Загрузка модели и расчётов…</div>
        }
      >
        <FusionStatus />
      </Suspense>
    </main>
  );
}