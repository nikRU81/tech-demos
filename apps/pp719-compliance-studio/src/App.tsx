import { useEffect, useMemo, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { loadCatalog, type RuntimeCatalog } from "@/data/load"
import type {
  BomLine,
  CompiledGroup,
  OriginMark,
  Quarter,
  SearchRecord,
  SubmissionPeriod,
  ThresholdHit,
} from "@/data/types"
import { downloadText, openPrintHtml } from "@/download"
import { buildGispItems, scoreGisp } from "@/engine/gisp"
import { requirementYears } from "@/engine/period"
import { markPassingSubset } from "@/engine/presetBom"
import { buildJsonReport, buildMarkdownReport, buildPrintHtml } from "@/engine/report"
import { decideRoute } from "@/engine/route"
import {
  bomFromGroup,
  evaluatePointsAgainstThreshold,
  evaluateSt1,
  scoreBom,
  toggleOrigin,
} from "@/engine/score"
import { SECTOR_CHIPS, searchCatalog, type SectorChip } from "@/engine/search"
import {
  findNote11,
  findNote29,
  findNote57,
  lookupNote11,
  lookupNote29,
  lookupNote57,
} from "@/engine/threshold"
import { buildVerdict } from "@/engine/verdict"
import { PRESETS, type PresetId } from "@/presets"
import { readinessTone, StatusBadge } from "@/ui/status"

const SOURCE_LINKS = [
  "https://t.me/reestr719/628",
  "https://reestr-719.ru/zakupki-rosteha-2027-memorandum-minpromtorga-pp-719/",
  "https://reestr-719.ru/wp-content/uploads/2026/12/postanovlenie-pravitelstva-rf-ot-17-iyulya-2015-g-n-719-o-podtverzhdenii-proizvodstva.pdf",
  "https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-17072015-n-719/",
  "https://legalacts.ru/doc/prikaz-tpp-rf-ot-30052018-n-52-ob-utverzhdenii/",
  "https://reestr-719.ru/wp-content/uploads/2025/03/soglashenie-ot-20.11.2009_25.02.2025.pdf",
  "https://gisp.gov.ru/pp719v2/pub/prod/",
  "https://gisp.gov.ru/goods/",
]

function originLabel(origin: OriginMark): string {
  switch (origin) {
    case "rf_rrpp":
      return "РФ (подтверждено записью РРПП)"
    case "import":
      return "Импорт / без записи РРПП"
    default: {
      const exhaustive: never = origin
      return exhaustive
    }
  }
}

function thresholdText(threshold: ThresholdHit | null): string {
  if (!threshold) return "Порог не выбран"
  switch (threshold.status) {
    case "found":
      return `${threshold.label}. ${threshold.source}`
    case "missing_in_source":
      return threshold.caveat
    case "not_applicable":
      return threshold.reason
    default: {
      const exhaustive: never = threshold
      return exhaustive
    }
  }
}

export default function App() {
  const [catalog, setCatalog] = useState<RuntimeCatalog | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dark, setDark] = useState(false)
  const [tab, setTab] = useState("route")
  const [query, setQuery] = useState("28.41.2")
  const [sector, setSector] = useState<SectorChip>("all")
  const [selected, setSelected] = useState<SearchRecord | null>(null)
  const [enterprise, setEnterprise] = useState("ООО «УралСтанкоМаш»")
  const [product, setProduct] = useState("Токарно-фрезерный обрабатывающий центр с ЧПУ")
  const [period, setPeriod] = useState<SubmissionPeriod>({ year: 2026, quarter: 2 })
  const [actDate, setActDate] = useState("2026-06-15")
  const [note11Type, setNote11Type] = useState(
    "Токарно-фрезерные обрабатывающие центры (с фрезерным шпинделем)",
  )
  const [note29Name, setNote29Name] = useState("Датчики давления")
  const [note57Name, setNote57Name] = useState(
    "Шарнирно-сочлененные промышленные роботы и робототехнические устройства на базе шарнирно-сочлененных промышленных роботов",
  )
  const [bom, setBom] = useState<BomLine[]>([])
  const [alreadyInRegistry, setAlreadyInRegistry] = useState(false)
  const [hsChanged, setHsChanged] = useState(true)
  const [foreignShare, setForeignShare] = useState(35)
  const [adValoremLimit, setAdValoremLimit] = useState<string>("")
  const [cisMaterials, setCisMaterials] = useState(true)
  const [gispChecked, setGispChecked] = useState<Record<string, boolean>>({})
  const [docsChecked, setDocsChecked] = useState<Record<string, boolean>>({})

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  useEffect(() => {
    loadCatalog()
      .then((loaded) => {
        setCatalog(loaded)
        const initial = loaded.groups.groups["0008"]
        if (initial) {
          setSelected(loaded.index.records.find((record) => record.groupId === "0008") ?? null)
          setBom(markPassingSubset(bomFromGroup(initial, 2026), 115))
        }
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : "Ошибка загрузки каталога")
      })
  }, [])

  const actYear = Number(actDate.slice(0, 4)) || 2026
  const years = requirementYears(period)
  const hits = useMemo(() => {
    if (!catalog) return []
    return searchCatalog(catalog.index.records, query, sector)
  }, [catalog, query, sector])

  const route = useMemo(() => {
    if (!catalog) return null
    return decideRoute({
      query,
      records: catalog.index.records,
      notes: catalog.notes,
      alreadyInRegistry,
      compositionChanged: bom.some((line) => line.origin === "import"),
    })
  }, [catalog, query, alreadyInRegistry, bom])

  const group: CompiledGroup | null = useMemo(() => {
    if (!catalog) return null
    const groupId = selected?.groupId ?? route?.matches[0]?.groupId
    return groupId ? catalog.groups.groups[groupId] ?? null : null
  }, [catalog, selected, route])

  const gispItems = useMemo(() => (catalog ? buildGispItems(catalog.rules.gisp) : []), [catalog])
  const gispScore = scoreGisp(gispItems, gispChecked)

  const threshold: ThresholdHit | null = useMemo(() => {
    if (!catalog || !group) {
      if (route?.route === "st1_certificate") {
        return {
          status: "not_applicable",
          reason:
            "Для маршрута СТ-1 балльный порог приложения не применяется. Проверяется критерий достаточной обработки по Соглашению СНГ от 20.11.2009.",
        }
      }
      return null
    }
    const year = years.years[0]
    const source = group.thresholdSource ?? ""
    if (source.includes("11")) {
      const row = findNote11(catalog.notes, note11Type)
      if (!row) {
        return {
          status: "missing_in_source",
          source: "Примечание 11",
          caveat: "Тип продукции не выбран. Если тип отсутствует в перечне примечания 11, запись можно сформировать по СТ-1.",
        }
      }
      const hitsForYears = years.years.map((item) => lookupNote11(row, item))
      const missing = hitsForYears.find((item) => item.status === "missing_in_source")
      return missing ?? hitsForYears[0]
    }
    if (source.includes("29")) {
      const row = findNote29(catalog.notes, note29Name)
      if (!row) {
        return {
          status: "missing_in_source",
          source: "Примечание 29",
          caveat: "Строка примечания 29 не выбрана.",
        }
      }
      const hitsForYears = years.years.map((item) => lookupNote29(row, item))
      return hitsForYears.find((item) => item.status === "missing_in_source") ?? hitsForYears[0]
    }
    if (source.includes("57")) {
      const row = findNote57(catalog.notes, note57Name)
      if (!row) {
        return {
          status: "missing_in_source",
          source: "Примечание 57",
          caveat: "Строка примечания 57 не выбрана.",
        }
      }
      return lookupNote57(row, year, period.quarter === 4 ? 12 : 6, 1)
    }
    if (source.includes("82") || source.includes("26")) {
      return {
        status: "missing_in_source",
        source,
        caveat: `${source}: числовая таблица порога в извлечённом наборе не приложена. Баллы группы считаются по извлечённым строкам, порог на выбранный год в интерфейсе не подставляется.`,
      }
    }
    return {
      status: "not_applicable",
      reason: "Для этой группы извлечённая таблица порога не указана. Сверяйте текст требований группы.",
    }
  }, [catalog, group, note11Type, note29Name, note57Name, period.quarter, route, years.years])

  const score = bom.length ? scoreBom(bom) : null
  const localization = useMemo(() => {
    if (route?.route === "st1_certificate") {
      const limit = adValoremLimit.trim() === "" ? null : Number(adValoremLimit)
      return evaluateSt1({
        hsHeadingChanged: hsChanged,
        foreignSharePercent: foreignShare,
        listAdValoremLimit: Number.isFinite(limit) ? limit : null,
        cisOriginMaterials: cisMaterials,
      })
    }
    if (!score || !threshold || threshold.status !== "found") return null
    return evaluatePointsAgainstThreshold({
      earned: score.earned,
      maxPossible: score.maxPossible,
      thresholdValue: threshold.value,
      unit: threshold.unit,
    })
  }, [adValoremLimit, cisMaterials, foreignShare, hsChanged, route, score, threshold])

  const documentsReady = catalog
    ? catalog.rules.routes.requiredDocuments.applicationFields.every((_, index) => docsChecked[`app-${index}`]) &&
      catalog.rules.routes.requiredDocuments.tppAttachments.every((_, index) => docsChecked[`tpp-${index}`])
    : false

  const verdict = buildVerdict({
    route,
    localizationPass: localization && "pass" in localization ? localization.pass : null,
    threshold,
    gispPercent: gispScore.percent,
    documentsReady,
    supplierChanged: bom.some((line) => line.origin === "import"),
  })

  function applyGroupBom(nextGroup: CompiledGroup | null, required: number | null) {
    if (!nextGroup) {
      setBom([])
      return
    }
    const lines = bomFromGroup(nextGroup, actYear)
    setBom(required ? markPassingSubset(lines, required) : lines.map((line) => ({ ...line, origin: "rf_rrpp" })))
  }

  function applyPreset(id: PresetId) {
    if (!catalog) return
    const preset = PRESETS.find((item) => item.id === id)
    if (!preset) return
    setEnterprise(preset.enterprise)
    setProduct(preset.product)
    setQuery(preset.okpd2)
    setNote11Type(preset.note11Type ?? note11Type)
    setNote29Name(preset.note29Name ?? note29Name)
    setNote57Name(preset.note57Name ?? note57Name)
    const record =
      catalog.index.records.find((item) => item.groupId === preset.groupId) ??
      catalog.index.records.find((item) => item.code === preset.okpd2.replace(/^из\s+/, "")) ??
      null
    setSelected(record)
    const nextGroup = preset.groupId ? catalog.groups.groups[preset.groupId] : null
    if (preset.id === "uralstankomash") applyGroupBom(nextGroup, 115)
    else if (preset.id === "robotechnika") applyGroupBom(nextGroup, 50)
    else if (preset.id === "priborkontur") applyGroupBom(nextGroup, 113)
    else if (preset.id === "radiocontur") applyGroupBom(nextGroup, null)
    else setBom([])
    setTab("route")
  }

  function selectHit(hit: SearchRecord) {
    setSelected(hit)
    setQuery(hit.iz ? `из ${hit.code}` : hit.code)
    setProduct(hit.flagshipTitle ?? hit.name)
    if (!catalog) return
    const nextGroup = catalog.groups.groups[hit.groupId]
    applyGroupBom(nextGroup, null)
  }

  const reportInput = {
    enterprise,
    product,
    okpd2: query,
    route,
    score,
    threshold,
    gispPercent: gispScore.percent,
    verdict,
    sources: SOURCE_LINKS,
  }

  if (loadError) {
    return <div className="p-8 text-destructive">{loadError}</div>
  }
  if (!catalog) {
    return <div className="p-8 text-muted-foreground">Загрузка приложения к ПП РФ № 719…</div>
  }

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs tracking-wide text-muted-foreground uppercase">ПП РФ № 719 · РРПП · ГИСП</p>
            <h1 className="text-xl font-semibold">Студия соответствия и локализации</h1>
            <p className="text-sm text-muted-foreground">
              Проверка маршрута, баллов и карточки к закупкам с 01.01.2027
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{catalog.index.distinctCodes.length} кодов ОКПД2</Badge>
            <Badge variant="outline">{Object.keys(catalog.groups.groups).length} групп приложения</Badge>
            <Button variant="outline" size="icon" onClick={() => setDark((value) => !value)} aria-label="Тема">
              {dark ? <Sun /> : <Moon />}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-4 px-4 py-4">
        <Card>
          <CardHeader>
            <CardTitle>Предприятие и период</CardTitle>
            <CardDescription>
              Баллы фиксируются на дату оформления акта. Порог выбирается по кварталу подачи заявки, Правила реестра, п. 4.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div className="grid gap-1">
              <Label htmlFor="enterprise">Заявитель</Label>
              <Input id="enterprise" value={enterprise} onChange={(event) => setEnterprise(event.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="product">Продукция</Label>
              <Input id="product" value={product} onChange={(event) => setProduct(event.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="act-date">Дата оформления акта ТПП</Label>
              <Input id="act-date" type="date" value={actDate} onChange={(event) => setActDate(event.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label>Год подачи</Label>
                <Select
                  value={String(period.year)}
                  onValueChange={(value) =>
                    setPeriod((current) => ({ ...current, year: Number(value) as SubmissionPeriod["year"] }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2026">2026</SelectItem>
                    <SelectItem value="2027">2027</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label>Квартал</Label>
                <Select
                  value={String(period.quarter)}
                  onValueChange={(value) =>
                    setPeriod((current) => ({ ...current, quarter: Number(value) as Quarter }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">I</SelectItem>
                    <SelectItem value="2">II</SelectItem>
                    <SelectItem value="3">III</SelectItem>
                    <SelectItem value="4">IV</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="md:col-span-4 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button key={preset.id} variant="outline" onClick={() => applyPreset(preset.id)}>
                  {preset.enterprise}
                </Button>
              ))}
            </div>
            <p className="md:col-span-4 text-sm text-muted-foreground">{years.rule}</p>
            <p className="md:col-span-4 text-sm text-muted-foreground">{years.postContrast}</p>
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="route">1. ОКПД2 и маршрут</TabsTrigger>
            <TabsTrigger value="score">2. Локализация и поставщик</TabsTrigger>
            <TabsTrigger value="gisp">3. Карточка ГИСП</TabsTrigger>
            <TabsTrigger value="verdict">4. Вердикт к 01.01.2027</TabsTrigger>
          </TabsList>

          <TabsContent value="route" className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <CardTitle>Поиск по приложению</CardTitle>
                <CardDescription>
                  Поиск по коду, коду без точек, позиции «из» и наименованию. Нет кода в приложении — маршрут СТ-1.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <Input
                  data-testid="okpd2-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="ОКПД2, например 28.41.2 или из 28.99.39.200"
                />
                <div className="flex flex-wrap gap-2">
                  {SECTOR_CHIPS.map((chip) => (
                    <Button
                      key={chip.id}
                      size="sm"
                      variant={sector === chip.id ? "default" : "outline"}
                      onClick={() => setSector(chip.id)}
                    >
                      {chip.label}
                    </Button>
                  ))}
                </div>
                <ScrollArea className="h-[420px] rounded-lg border">
                  <div className="divide-y">
                    {hits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        className="block w-full px-3 py-2 text-left hover:bg-muted"
                        onClick={() => selectHit(hit)}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm">{hit.iz ? `из ${hit.code}` : hit.code}</span>
                          {hit.flagship ? <Badge>флагман</Badge> : null}
                          <Badge variant="outline">{hit.groupId}</Badge>
                        </div>
                        <p className="text-sm">{hit.name}</p>
                        <p className="text-xs text-muted-foreground">{hit.section}</p>
                      </button>
                    ))}
                    {hits.length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground">
                        Совпадений в приложении нет. Для такого кода применяется сертификат СТ-1.
                      </p>
                    ) : null}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Вердикт маршрута</CardTitle>
                <CardDescription>{route?.explanation}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <div className="flex flex-wrap gap-2">
                  <StatusBadge tone={route?.inAppendix ? "ok" : "warn"}>
                    {route?.inAppendix ? "Есть в приложении" : "Нет в приложении"}
                  </StatusBadge>
                  <StatusBadge tone="neutral">{route?.routeLabel ?? ""}</StatusBadge>
                  <StatusBadge tone="neutral">{`Критерий «${route?.criterion ?? ""}»`}</StatusBadge>
                </div>
                <p className="text-sm">{route?.criterionText}</p>
                <p className="text-sm">{route?.validity}</p>
                {route?.izCaveat ? <p className="text-sm">{route.izCaveat}</p> : null}
                {group ? (
                  <div className="grid gap-2 text-sm">
                    <p>
                      <span className="text-muted-foreground">Раздел: </span>
                      {group.section}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Модель оценки: </span>
                      {group.scoringModel}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Источник порога: </span>
                      {group.thresholdSource ?? "в группе не указан"}
                    </p>
                    <p>
                      <a className="underline" href={group.sourceUrl} target="_blank" rel="noreferrer">
                        {group.legalRef}
                      </a>
                    </p>
                    <p className="text-muted-foreground">{group.sourceEdition}</p>
                  </div>
                ) : null}
                <div className="flex items-center gap-2">
                  <Switch checked={alreadyInRegistry} onCheckedChange={setAlreadyInRegistry} id="in-registry" />
                  <Label htmlFor="in-registry">Продукция уже в реестре, состав комплектующих меняется</Label>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Срок процедуры</p>
                  <ul className="grid gap-1 text-sm text-muted-foreground">
                    {catalog.rules.routes.procedureTimelines.map((item) => (
                      <li key={item.legalRef}>
                        {item.rule} ({item.legalRef})
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-sm text-muted-foreground">
                  Примечание 11: если станкоинструментальная продукция кода 28.4 отсутствует в перечне типов, запись
                  можно сформировать по СТ-1.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="score" className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Калькулятор локализации</CardTitle>
                <CardDescription>
                  Строки баллов взяты из извлечённого текста флагманских групп. Переключение поставщика сразу меняет сумму.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {group?.thresholdSource?.includes("11") ? (
                  <div className="grid gap-1">
                    <Label>Тип продукции примечания 11</Label>
                    <Select value={note11Type} onValueChange={setNote11Type}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {catalog.notes.note11.map((row) => (
                          <SelectItem key={row.productType} value={row.productType}>
                            {row.productType}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                {group?.thresholdSource?.includes("29") ? (
                  <div className="grid gap-1">
                    <Label>Строка примечания 29</Label>
                    <Select value={note29Name} onValueChange={setNote29Name}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {catalog.notes.note29.map((row) => (
                          <SelectItem key={row.name} value={row.name}>
                            {row.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                {group?.thresholdSource?.includes("57") ? (
                  <div className="grid gap-1">
                    <Label>Строка примечания 57</Label>
                    <Select value={note57Name} onValueChange={setNote57Name}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {catalog.notes.note57.map((row) => (
                          <SelectItem key={row.name} value={row.name}>
                            {row.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                <div className="grid gap-2 md:grid-cols-4">
                  <Card size="sm">
                    <CardHeader>
                      <CardDescription>Набрано</CardDescription>
                      <CardTitle data-testid="score-earned">{score?.earned ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card size="sm">
                    <CardHeader>
                      <CardDescription>Максимум выбранных строк</CardDescription>
                      <CardTitle>{score?.maxPossible ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card size="sm">
                    <CardHeader>
                      <CardDescription>Порог</CardDescription>
                      <CardTitle className="text-base">{thresholdText(threshold)}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card size="sm">
                    <CardHeader>
                      <CardDescription>Запас к порогу</CardDescription>
                      <CardTitle data-testid="score-margin">
                        {localization && "margin" in localization ? localization.margin.toFixed(1) : "—"}
                      </CardTitle>
                    </CardHeader>
                  </Card>
                </div>

                {localization && "pass" in localization ? (
                  <StatusBadge tone={localization.pass ? "ok" : "bad"}>
                    {localization.pass ? "Порог выполнен" : "Порог не выполнен"}
                  </StatusBadge>
                ) : null}

                {route?.route === "st1_certificate" ? (
                  <div className="grid gap-3 rounded-lg border p-3">
                    <p className="text-sm font-medium">Проверка СТ-1</p>
                    <p className="text-sm text-muted-foreground">
                      {catalog.rules.routes.st1OriginRules.sufficientProcessing}{" "}
                      {catalog.rules.routes.st1OriginRules.adValoremNotUniversal50}
                    </p>
                    <div className="flex items-center gap-2">
                      <Switch checked={hsChanged} onCheckedChange={setHsChanged} id="hs" />
                      <Label htmlFor="hs">Изменена товарная позиция ТН ВЭД на уровне первых четырёх знаков</Label>
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      <div className="grid gap-1">
                        <Label>Доля иностранных материалов, %</Label>
                        <Input
                          type="number"
                          value={foreignShare}
                          onChange={(event) => setForeignShare(Number(event.target.value))}
                        />
                      </div>
                      <div className="grid gap-1">
                        <Label>Предел адвалорной доли позиции Перечня, если применим</Label>
                        <Input
                          value={adValoremLimit}
                          onChange={(event) => setAdValoremLimit(event.target.value)}
                          placeholder="не задан"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={cisMaterials} onCheckedChange={setCisMaterials} id="cis" />
                      <Label htmlFor="cis">Материалы происхождения государств — участников Соглашения</Label>
                    </div>
                    {localization && "reasons" in localization
                      ? localization.reasons.map((reason) => (
                          <p key={reason} className="text-sm">
                            {reason}
                          </p>
                        ))
                      : null}
                  </div>
                ) : null}

                {bom.length > 0 ? (
                  <ScrollArea className="h-[420px] rounded-lg border">
                    <div className="divide-y">
                      {bom.map((line) => (
                        <div key={line.id} className="grid gap-2 px-3 py-2 md:grid-cols-[1fr_auto] md:items-center">
                          <div>
                            <p className="text-sm">{line.text}</p>
                            <p className="text-xs text-muted-foreground">{line.points} баллов</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs">{originLabel(line.origin)}</span>
                            <Switch
                              data-testid={`bom-${line.id}`}
                              checked={line.origin === "rf_rrpp"}
                              onCheckedChange={(checked) =>
                                setBom((current) => toggleOrigin(current, line.id, checked ? "rf_rrpp" : "import"))
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Для этой группы извлечённые балльные строки отсутствуют. Используйте текст требований группы и, для
                    маршрута СТ-1, проверку достаточной обработки.
                  </p>
                )}

                {group ? (
                  <details className="rounded-lg border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Текст требований группы</summary>
                    <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-xs">{group.requirementText}</pre>
                  </details>
                ) : null}

                <div>
                  <p className="mb-2 text-sm font-medium">Типичные причины отказа</p>
                  <ul className="grid gap-1 text-sm text-muted-foreground">
                    {catalog.rules.routes.typicalFailureReasons.map((item) => (
                      <li key={item.reason}>
                        {item.reason}. Источник: {item.source}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="gisp" className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Аудит карточки ГИСП</CardTitle>
                <CardDescription>{catalog.rules.gisp.meta.weightDisclaimer}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={gispScore.percent >= 80 ? "ok" : "bad"}>
                    {`Готовность ${gispScore.percent}%`}
                  </StatusBadge>
                  <span className="text-sm text-muted-foreground">
                    {gispScore.earned} из {gispScore.max} баллов рубрики
                  </span>
                </div>
                <p className="text-sm">{catalog.rules.gisp.meta.reachability.conclusion}</p>
                <p className="text-sm">
                  Реестр:{" "}
                  <a className="underline" href="https://gisp.gov.ru/pp719v2/pub/prod/" target="_blank" rel="noreferrer">
                    https://gisp.gov.ru/pp719v2/pub/prod/
                  </a>
                  . Каталог:{" "}
                  <a className="underline" href="https://gisp.gov.ru/goods/" target="_blank" rel="noreferrer">
                    https://gisp.gov.ru/goods/
                  </a>
                  . Прямые автоматические запросы к gisp.gov.ru отвечают HTTP 403.
                </p>
                <p className="text-sm text-muted-foreground">{catalog.rules.gisp.catalogProductFields.notVerifiedNote}</p>
                <div className="grid gap-2">
                  {catalog.rules.gisp.digitalPassport.facts.map((fact) => (
                    <p key={fact} className="text-sm">
                      {fact}
                    </p>
                  ))}
                </div>
                <ScrollArea className="h-[480px] rounded-lg border">
                  <div className="divide-y">
                    {gispItems.map((item) => (
                      <label key={item.id} className="flex items-start gap-3 px-3 py-2">
                        <Checkbox
                          checked={Boolean(gispChecked[item.id])}
                          onCheckedChange={(checked) =>
                            setGispChecked((current) => ({ ...current, [item.id]: checked === true }))
                          }
                        />
                        <span>
                          <span className="block text-xs text-muted-foreground">
                            {item.section} · {item.legalRef} · вес {item.weight}
                          </span>
                          <span className="block text-sm">{item.field}</span>
                          <span className="block text-xs text-muted-foreground">{item.remediation}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="verdict" className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Светофор готовности к закупкам Ростеха с 01.01.2027</CardTitle>
                <CardDescription>{verdict.title}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <StatusBadge tone={readinessTone(verdict.color)}>{verdict.title}</StatusBadge>
                <div>
                  <p className="mb-1 text-sm font-medium">Блокеры</p>
                  <ul className="grid gap-1 text-sm">
                    {(verdict.blockers.length ? verdict.blockers : ["Блокеров нет"]).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium">План действий</p>
                  <ul className="grid gap-1 text-sm">
                    {verdict.actions.map((item) => (
                      <li key={item.title}>
                        {item.title}. Срок: {item.timeline}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium">Оговорки</p>
                  <ul className="grid gap-1 text-sm text-muted-foreground">
                    {verdict.notes.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Комплект документов</p>
                  <div className="grid gap-2">
                    {catalog.rules.routes.requiredDocuments.applicationFields.map((field, index) => (
                      <label key={field} className="flex items-start gap-2 text-sm">
                        <Checkbox
                          checked={Boolean(docsChecked[`app-${index}`])}
                          onCheckedChange={(checked) =>
                            setDocsChecked((current) => ({ ...current, [`app-${index}`]: checked === true }))
                          }
                        />
                        {field}
                      </label>
                    ))}
                    {catalog.rules.routes.requiredDocuments.tppAttachments.map((field, index) => (
                      <label key={field.item} className="flex items-start gap-2 text-sm">
                        <Checkbox
                          checked={Boolean(docsChecked[`tpp-${index}`])}
                          onCheckedChange={(checked) =>
                            setDocsChecked((current) => ({ ...current, [`tpp-${index}`]: checked === true }))
                          }
                        />
                        {field.item} ({field.legalRef})
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() =>
                      downloadText("pp719-otchet.md", buildMarkdownReport(reportInput), "text/markdown;charset=utf-8")
                    }
                  >
                    Скачать отчёт Markdown
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      downloadText("pp719-otchet.json", buildJsonReport(reportInput), "application/json;charset=utf-8")
                    }
                  >
                    Скачать отчёт JSON
                  </Button>
                  <Button variant="outline" onClick={() => openPrintHtml(buildPrintHtml(reportInput))}>
                    Печатная версия
                  </Button>
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium">Источники</p>
                  <ul className="grid gap-1 text-sm">
                    {SOURCE_LINKS.map((url) => (
                      <li key={url}>
                        <a className="underline" href={url} target="_blank" rel="noreferrer">
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
