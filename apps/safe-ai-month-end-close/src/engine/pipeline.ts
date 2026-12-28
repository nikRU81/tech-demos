import { rublesToKopecks } from './money'
import { applyControllerDecision, partitionDocuments, routeByMateriality } from './materiality'
import { postDocument, tieOut } from './posting'
import { applySchemaDrift, checkSchema } from './schema'
import { CANONICAL_EXTRACTS, CONTRACT_RULES, SOURCE_DOCUMENTS } from './seed'
import {
  CODE_COMMIT,
  MATERIALITY_DEFAULT_RUB,
  RUN_ID,
  type CloseInput,
  type CloseResult,
  type StagedDocument,
} from './types'

export function defaultCloseInput(): CloseInput {
  return {
    driftEnabled: false,
    cutoffDate: '2026-12-31',
    materialityKopecks: rublesToKopecks(MATERIALITY_DEFAULT_RUB),
    decisions: {},
  }
}

export function runClose(input: CloseInput): CloseResult {
  const extracts = applySchemaDrift(CANONICAL_EXTRACTS, input.driftEnabled)
  const schema = checkSchema(extracts)
  if (!schema.ok) {
    return {
      phase: 'schema_blocked',
      schema,
      runId: RUN_ID,
      commit: CODE_COMMIT,
    }
  }

  const documents: StagedDocument[] = SOURCE_DOCUMENTS.map((document) => {
    const posted = postDocument(document, CONTRACT_RULES, input.cutoffDate)
    const routed = routeByMateriality(posted.payableKopecks, input.materialityKopecks)
    const decision = input.decisions[document.id]
    const status = applyControllerDecision(routed, decision)
    return {
      ...posted,
      materialityKopecks: input.materialityKopecks,
      status,
      decision: routed === 'queued' ? (decision ?? null) : null,
    }
  })

  const parts = partitionDocuments(documents)
  const allLegs = documents.flatMap((item) => item.legs)
  const exportLegs = parts.exportable.flatMap((item) => item.legs)

  return {
    phase: 'ready',
    schema,
    runId: RUN_ID,
    commit: CODE_COMMIT,
    cutoffDate: input.cutoffDate,
    documents,
    exportable: parts.exportable,
    queued: parts.queued,
    ready: parts.ready,
    tieOutAll: tieOut(allLegs),
    tieOutExportable: tieOut(exportLegs),
  }
}
