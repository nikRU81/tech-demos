import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { intentLabelRu } from '@/engine/labels'
import type { Conversation, SimClock } from '@/engine/nurture'
import type { Account } from '@/engine/schema'

export function NurtureScreen({
  clock,
  conversations,
  accountsById,
  selectedId,
  onSelect,
  onAdvance,
  onRun,
}: {
  clock: SimClock
  conversations: Conversation[]
  accountsById: Map<string, Account>
  selectedId: string
  onSelect: (id: string) => void
  onAdvance: () => void
  onRun: () => void
}) {
  const selected = conversations.find((item) => item.id === selectedId) ?? conversations[0]
  const account = selected ? accountsById.get(selected.accountId) : undefined
  const handoff = conversations.filter((item) => item.status === 'handoff')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Часы симуляции</p>
          <p className="text-lg font-semibold">
            День {clock.dayIndex + 1} · {clock.isoDate}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onAdvance}>
            Плюс день
          </Button>
          <Button onClick={onRun}>Запустить цифрового менеджера</Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Очередь касаний</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {conversations.map((conversation) => {
              const item = accountsById.get(conversation.accountId)
              return (
                <button
                  key={conversation.id}
                  onClick={() => onSelect(conversation.id)}
                  className={`w-full rounded-lg border p-2 text-left text-sm ${
                    conversation.id === selected?.id ? 'border-primary bg-muted/50' : 'border-border'
                  }`}
                >
                  <p className="font-medium">{item?.name}</p>
                  <p className="text-xs text-muted-foreground">{statusLabel(conversation.status)}</p>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{account?.name ?? 'Переписка'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {selected?.pendingDraft ? (
              <div className="rounded-lg border border-dashed p-3 text-sm">
                <p className="mb-1 text-xs text-muted-foreground">Письмо на утверждение</p>
                <p>{selected.pendingDraft}</p>
              </div>
            ) : null}
            {selected?.messages.map((message) => (
              <div
                key={message.id}
                className={`rounded-lg p-3 text-sm ${
                  message.direction === 'outbound' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                }`}
              >
                <p>{message.text}</p>
                {message.intent ? (
                  <Badge className="mt-2" variant="secondary">
                    {intentLabelRu(message.intent)}
                  </Badge>
                ) : null}
              </div>
            ))}
            {selected?.needs ? (
              <div className="rounded-lg border p-3 text-sm">
                <p className="font-medium">Извлечённые потребности</p>
                <p>Задача: {selected.needs.productNeed}</p>
                <p>Срок: {selected.needs.timing}</p>
                <p>Ограничение: {selected.needs.constraint}</p>
                <p>Шаг: {selected.needs.nextStep}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Очередь передачи</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {handoff.length === 0 ? (
              <p className="text-muted-foreground">Пока нет лидов, готовых к встрече.</p>
            ) : (
              handoff.map((conversation) => {
                const item = accountsById.get(conversation.accountId)
                return (
                  <div key={conversation.id} className="rounded-lg border p-2">
                    <p className="font-medium">{item?.name}</p>
                    <p className="text-xs text-muted-foreground">{item?.contactName}</p>
                    <ul className="mt-1 text-xs">
                      {conversation.proposedSlots.map((slot) => (
                        <li key={slot.id}>{slot.label}</li>
                      ))}
                    </ul>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function statusLabel(status: Conversation['status']): string {
  switch (status) {
    case 'queued':
      return 'в очереди'
    case 'awaiting_approval':
      return 'ждёт утверждения'
    case 'sent':
      return 'отправлено'
    case 'awaiting_reply':
      return 'ждём ответ'
    case 'classified':
      return 'ответ разобран'
    case 'nurturing':
      return 'цепочка продолжается'
    case 'handoff':
      return 'готово к передаче'
    case 'closed':
      return 'закрыто'
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}
