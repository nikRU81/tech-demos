import type { AuditCheck, AuditReport, LaidOutCallout, VisualFamily } from '../domain/types.ts'
import { labelsOverlap, labelsStayInMargins } from '../renderer/cutawayGeometry.ts'
import { NEUTRAL_HEX } from '../renderer/tokens.ts'

export type AuditInput = {
  html: string
  family: VisualFamily
  laidOutCallouts?: LaidOutCallout[]
}

export function auditVisual(input: AuditInput): AuditReport {
  const html = input.html
  const checks: AuditCheck[] = [
    checkGround(html),
    checkChrome(html),
    checkAccent(html),
    checkTabular(html),
    checkDirectLabels(html),
    checkHeading(html, input.family),
    checkAxes(html),
    checkLeaders(input),
    checkDedup(html),
    checkSelfContained(html),
  ]
  const score = checks.filter((check) => check.pass).length
  return { score, total: checks.length, checks }
}

function checkGround(html: string): AuditCheck {
  const editorial = html.includes('#FFFFFF')
  const keynote = html.includes('#0B0D11')
  const pass = editorial || keynote
  return {
    id: 'ground',
    label: 'Единый грунт #FFFFFF или #0B0D11',
    pass,
    detail: pass ? 'Грунт задан плоским цветом полотна.' : 'В исходнике нет грунта #FFFFFF или #0B0D11.',
  }
}

function checkChrome(html: string): AuditCheck {
  const shadow = /box-shadow|drop-shadow|filter:\s*drop-shadow/i.test(html)
  const gradient = /linear-gradient|radial-gradient/i.test(html)
  const pass = !shadow && !gradient
  return {
    id: 'chrome',
    label: 'Нет теней, градиентов и карточной рамки',
    pass,
    detail: pass ? 'Холст без теней и градиентов.' : 'Найдены тень или градиент в исходнике холста.',
  }
}

function checkAccent(html: string): AuditCheck {
  const hues = uniqueHues(html)
  const pass = hues.length <= 1
  return {
    id: 'accent',
    label: 'Бюджет акцента: не больше одного тона',
    pass,
    detail: pass
      ? hues.length === 0
        ? 'Акцент не понадобился, нейтральная палитра держится.'
        : `Фокусный тон ${hues[0]}.`
      : `Найдены лишние тона: ${hues.join(', ')}.`,
  }
}

function checkTabular(html: string): AuditCheck {
  const pass = /tabular-nums/i.test(html)
  return {
    id: 'tabular',
    label: 'Числа набраны tabular-nums',
    pass,
    detail: pass ? 'Табличные цифры включены.' : 'В исходнике нет tabular-nums.',
  }
}

function inputFamilySkipsLabels(html: string): boolean {
  return html.includes('data-family="skip-prose-only"')
}

function checkDirectLabels(html: string): AuditCheck {
  const labels = /data-direct-label="true"/.test(html)
  const legend = /class="legend"|data-legend/.test(html)
  const pass = inputFamilySkipsLabels(html) ? !legend : labels && !legend
  return {
    id: 'direct-labels',
    label: 'Прямые подписи без отдельной легенды',
    pass,
    detail: pass ? 'Подписи стоят у рядов, узлов или выносок.' : 'Нет прямых подписей или осталась легенда.',
  }
}

function checkHeading(html: string, family: VisualFamily): AuditCheck {
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) =>
    match[1].replace(/<[^>]+>/g, '').trim(),
  )
  if (family === 'hardware-cutaway' && headings.length === 0) {
    return {
      id: 'heading',
      label: 'Один заголовок в sentence case',
      pass: true,
      detail: 'Для разреза заголовок можно опустить: предмет назван в подписи.',
    }
  }
  const single = headings.length === 1
  const text = headings[0] ?? ''
  const letters = text.replace(/[^A-Za-zА-Яа-яЁё]/g, '')
  const allCaps = letters.length > 3 && letters === letters.toUpperCase()
  const pass = single && text.length > 0 && !allCaps
  return {
    id: 'heading',
    label: 'Один заголовок в sentence case',
    pass,
    detail: pass ? `Заголовок: ${text}` : 'Нужен один заголовок h1 без капса.',
  }
}

function checkAxes(html: string): AuditCheck {
  const dual = /data-axis="secondary"|data-axis="right"/i.test(html)
  return {
    id: 'axes',
    label: 'Нет второй оси',
    pass: !dual,
    detail: dual ? 'Найдена вторая ось.' : 'Шкала одна на панель.',
  }
}

function checkLeaders(input: AuditInput): AuditCheck {
  if (input.family !== 'hardware-cutaway') {
    return {
      id: 'leaders',
      label: 'Выноски в полях без наложений',
      pass: true,
      detail: 'Для этого семейства выноски не требуются.',
    }
  }
  const laid = input.laidOutCallouts ?? []
  const hasLeaders = /<path d="M /.test(input.html) && /<circle /.test(input.html)
  const margins = laid.length === 0 ? false : labelsStayInMargins(laid)
  const overlap = laid.length === 0 ? true : labelsOverlap(laid)
  const pass = hasLeaders && margins && !overlap
  return {
    id: 'leaders',
    label: 'Выноски в полях без наложений',
    pass,
    detail: pass
      ? 'Точки стоят на целях, подписи держатся в полях.'
      : 'Выноски вышли из полей, наложились или отсутствуют в исходнике.',
  }
}

function checkDedup(html: string): AuditCheck {
  const metrics = [...html.matchAll(/data-metric="([^"]+)"/g)].map((match) => match[1])
  const unique = new Set(metrics)
  const pass = metrics.length === unique.size
  return {
    id: 'dedup',
    label: 'Каждый показатель назван один раз',
    pass,
    detail: pass ? 'Повторов data-metric нет.' : 'Один и тот же показатель подписан дважды.',
  }
}

function checkSelfContained(html: string): AuditCheck {
  const stripped = html
    .replaceAll('http://www.w3.org/2000/svg', '')
    .replaceAll('http://www.w3.org/1999/xhtml', '')
  const external = /https?:\/\//i.test(stripped)
  return {
    id: 'self-contained',
    label: 'Standalone HTML без внешних URL',
    pass: !external,
    detail: external ? 'Найдена внешняя ссылка http(s).' : 'Внешних зависимостей нет.',
  }
}

function uniqueHues(html: string): string[] {
  const found = [...html.matchAll(/#([0-9A-Fa-f]{6})\b/g)].map((match) => `#${match[1].toUpperCase()}`)
  const hues = new Set<string>()
  for (const hex of found) {
    if (!NEUTRAL_HEX.has(hex)) {
      hues.add(hex)
    }
  }
  return [...hues]
}
