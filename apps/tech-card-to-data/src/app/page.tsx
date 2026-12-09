import { TechCardDashboard } from "@/features/dashboard/tech-card-dashboard";
import { isMinimaxConfigured } from "@/lib/minimax";

export default function Home() {
  const minimaxConfigured = isMinimaxConfigured();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Скан техкарты → данные для подготовки программ ЧПУ и производства
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Учебный демо-стенд: операционная карта со скана превращается в
          структурированные операции, проверку, экспорт в JSON, B2MML XML и CSV,
          черновик УП для ЧПУ и расчёт трудоёмкости. Распознавание
          через MiniMax-M3.1-Flash при наличии ключа или предзагруженный JSON в
          демо-режиме.
        </p>
      </header>
      <TechCardDashboard
        key={minimaxConfigured ? "live" : "demo"}
        minimaxConfigured={minimaxConfigured}
      />
    </main>
  );
}