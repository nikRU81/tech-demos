import type { Kopecks } from './money'
import type { ControllerDecision, DocumentStatus, StagedDocument } from './types'

export function routeByMateriality(
  payableKopecks: Kopecks,
  materialityKopecks: Kopecks,
): Extract<DocumentStatus, 'ready' | 'queued'> {
  return payableKopecks >= materialityKopecks ? 'queued' : 'ready'
}

export function applyControllerDecision(
  routed: Extract<DocumentStatus, 'ready' | 'queued'>,
  decision: ControllerDecision | undefined,
): DocumentStatus {
  if (routed === 'ready') return 'ready'
  if (!decision) return 'queued'
  return decision.status
}

export function isExportable(status: DocumentStatus): boolean {
  switch (status) {
    case 'ready':
    case 'approved':
      return true
    case 'queued':
    case 'rejected':
      return false
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

export function statusLabel(status: DocumentStatus): string {
  switch (status) {
    case 'ready':
      return 'Готово к выгрузке'
    case 'queued':
      return 'Очередь контролёра'
    case 'approved':
      return 'Утверждено контролёром'
    case 'rejected':
      return 'Отклонено контролёром'
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

export function partitionDocuments(documents: StagedDocument[]) {
  return {
    ready: documents.filter((item) => item.status === 'ready'),
    queued: documents.filter((item) => item.status === 'queued'),
    approved: documents.filter((item) => item.status === 'approved'),
    rejected: documents.filter((item) => item.status === 'rejected'),
    exportable: documents.filter((item) => isExportable(item.status)),
  }
}
