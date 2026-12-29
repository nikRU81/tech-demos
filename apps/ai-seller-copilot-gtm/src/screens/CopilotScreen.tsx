import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { CopilotBrief } from '@/engine/copilot'
import { formatPct, formatRub } from '@/engine/format'
import { industryLabel, tierLabel } from '@/engine/labels'
import type { CoverageRow } from '@/engine/coverage'
import type { Account, Opportunity } from '@/engine/schema'

export function CopilotScreen({
  account,
  opportunity,
  brief,
  row,
  onRun,
}: {
  account: Account
  opportunity: Opportunity
  brief: CopilotBrief | null
  row: CoverageRow
  onRun: () => void
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
      <Card>
        <CardHeader>
          <CardTitle>{account.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge>{tierLabel(row.tier)}</Badge>
            <Badge variant="outline">{industryLabel(account.industry)}</Badge>
            <Badge variant="secondary">{account.region}</Badge>
          </div>
          <p>Контакт: {account.contactName}, {account.contactRole}</p>
          <p>Потенциал: {formatRub(account.annualPotentialRub)}</p>
          <p>Маржа: {formatPct(account.marginPct)}</p>
          <p>Вероятность: {formatPct(account.conversionLikelihood)}</p>
          <p>Возможность: {opportunity.title}</p>
          <p>Сумма: {formatRub(opportunity.amountRub)}</p>
          <p>Конкурент: {opportunity.competitor}</p>
          <div className="space-y-2">
            <p className="font-medium">Факты карточки</p>
            {account.facts.map((fact) => (
              <p key={fact.id} className="rounded-md bg-muted/60 p-2 text-xs leading-5">
                <span className="font-medium">{fact.id}</span>: {fact.text}
              </p>
            ))}
          </div>
          <Button onClick={onRun}>Запустить копилота</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Рабочее место продавца</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {!brief ? (
            <p className="text-muted-foreground">Запустите копилота, чтобы проверить сделку и собрать питч.</p>
          ) : (
            <>
              <section>
                <p className="mb-1 font-medium">Проверка возможности · {brief.verdict.fit}</p>
                <ul className="list-disc space-y-1 pl-5">
                  {brief.verdict.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </section>
              <section>
                <p className="mb-1 font-medium">Ценностное предложение</p>
                <p>{brief.valueProposition}</p>
              </section>
              <section>
                <p className="mb-1 font-medium">Исходящее письмо</p>
                <p className="rounded-lg border bg-muted/40 p-3">{brief.outreach}</p>
              </section>
              <section>
                <p className="mb-1 font-medium">Следующее действие</p>
                <p>{brief.nextBestAction}</p>
              </section>
              <section>
                <p className="mb-1 font-medium">Цитаты из карточки</p>
                <div className="space-y-2">
                  {brief.citations.map((citation) => (
                    <blockquote key={citation.factId} className="border-l-2 border-primary pl-3 text-xs">
                      {citation.quote}
                      <span className="mt-1 block text-muted-foreground">{citation.factId}</span>
                    </blockquote>
                  ))}
                </div>
              </section>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
