export type ScoringModel =
  | "points"
  | "points_and_share"
  | "other_conditions"
  | "foreign_components_quantity_share"
  | "technological_operations"
  | "technological_operations_and_ad_valorem_or_share"
  | "share_or_ad_valorem"
  | "technological_operations_and_foreign_components_price_share"

export type AppendixRoute = "tpp_expertise_act" | "document_on_drug_production_stages"

export type ConfirmationRoute =
  | "tpp_expertise_act"
  | "tpp_assessment_act"
  | "st1_certificate"
  | "spic"
  | "drug_production_stages"

export type LegalCriterion = "a" | "b" | "v" | "g" | "d"

export type OriginMark = "rf_rrpp" | "import"

export type Quarter = 1 | 2 | 3 | 4

export type SubmissionPeriod = {
  year: 2025 | 2026 | 2027
  quarter: Quarter
}

export type SearchRecord = {
  id: string
  groupId: string
  section: string
  code: string
  codeRaw: string
  codeDigits: string
  iz: boolean
  name: string
  scoringModel: ScoringModel
  route: AppendixRoute
  flagship: boolean
  flagshipTitle: string | null
  thresholdSource: string | null
}

export type ProductCode = {
  iz: boolean
  code: string
}

export type GroupProduct = {
  codeRaw: string
  codes: ProductCode[]
  name: string
}

export type PointSchedule = {
  untilYearExclusive: number
  beforePoints: number
  fromPoints: number
}

export type ScoredItem = {
  id: string
  text: string
  points: number | null
  schedule: PointSchedule | null
}

export type CompiledGroup = {
  groupId: string
  section: string
  products: GroupProduct[]
  scoringModel: ScoringModel
  route: AppendixRoute
  requirementText: string
  sourceUrl: string
  sourceEdition: string
  legalRef: string
  flagship: boolean
  flagshipTitle: string | null
  thresholdSource: string | null
  scoredItems: ScoredItem[]
}

export type Note11Row = {
  category: string
  productType: string
  thresholds: Record<string, string>
  unit: string
  note: string
}

export type Note29Row = {
  okpd2: string
  name: string
  percentOfMaxPoints: Record<string, string | null>
  note: string
}

export type Note57Row = {
  okpd2: string
  name: string
  thresholds: Record<string, string>
}

export type Note77Row = {
  okpd2: string
  name: string
  thresholds: Record<string, string>
}

export type OutOfAppendixExample = {
  okpd2: string
  name: string
  inAppendix: boolean
  route: "st1_certificate"
  routeBasis: string
  sourceUrl: string
  legalRef: string
  izCaveat: string
}

export type CatalogMeta = {
  title: string
  authorityEdition: string
  structuredSource: string
  pdfUrl: string
  legalactsUrl: string
  okpd2ClassifierUrl: string
  okpd2ClassifierEdition: string
  counts: {
    appendixGroups: number
    distinctOkpd2CodesInGroups: number
    flagshipGroups: number
    outOfAppendixExamples: number
    note11Rows: number
    note29Rows: number
    flagshipGroupsWithScoredItems: number
  }
  matchingRules: string[]
  caveats: string[]
}

export type CompiledIndex = {
  meta: CatalogMeta
  records: SearchRecord[]
  distinctCodes: string[]
}

export type CompiledGroups = {
  groups: Record<string, CompiledGroup>
}

export type CompiledNotes = {
  note11: Note11Row[]
  note29: Note29Row[]
  note57: Note57Row[]
  note77: Note77Row[]
  outOfAppendix: OutOfAppendixExample[]
}

export type ThresholdHit =
  | {
      status: "found"
      value: number
      unit: "points" | "percent_of_max"
      label: string
      source: string
    }
  | {
      status: "missing_in_source"
      source: string
      caveat: string
    }
  | {
      status: "not_applicable"
      reason: string
    }

export type RouteVerdict = {
  inAppendix: boolean
  route: ConfirmationRoute
  criterion: LegalCriterion
  criterionText: string
  routeLabel: string
  validity: string
  izCaveat: string | null
  matches: SearchRecord[]
  explanation: string
}

export type BomLine = {
  id: string
  text: string
  points: number
  origin: OriginMark
  costShare: number
}

export type ScoreResult = {
  earned: number
  maxPossible: number
  importedPoints: number
  rfPoints: number
}

export type GispItem = {
  id: string
  section: string
  field: string
  legalRef: string
  weight: number
  mandatory: string
  remediation: string
}

export type ReadinessColor = "green" | "amber" | "red"

export type ReadinessVerdict = {
  color: ReadinessColor
  title: string
  blockers: string[]
  actions: { title: string; timeline: string }[]
  notes: string[]
}
