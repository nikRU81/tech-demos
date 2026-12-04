import { QuoteCompareDashboard } from "@/features/dashboard/quote-compare-dashboard";
import { isTinkerConfigured } from "@/lib/tinker";

export const dynamic = "force-dynamic";

export default function Home() {
  const tinkerConfigured = isTinkerConfigured();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Сравнение коммерческих предложений поставщиков
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Менеджер сопоставляет 2–3 КП с единой спецификацией, видит расхождения по
          цене и объёму в рублях и получает вердикт по каждому поставщику. Извлечение
          строк со сканов через{" "}
          <a
            href="https://tinker-docs.thinkingmachines.ai/inference/openai/overview/"
            className="underline underline-offset-2"
            target="_blank"
            rel="noreferrer"
          >
            Inkling 2 Mini (Tinker)
          </a>{" "}
          или предзагруженный JSON в демо-режиме.
        </p>
      </header>

      <QuoteCompareDashboard
        key={tinkerConfigured ? "live" : "demo"}
        tinkerConfigured={tinkerConfigured}
      />
    </main>
  );
}