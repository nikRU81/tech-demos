import { REGION_LABEL } from './catalog'
import type { Assignment, Company, Opportunity, Seller } from './schemas'

export interface LoadBoard {
  sellerId: string
  assigned: number
  capacity: number
}

export function currentLoad(assignments: Assignment[], sellers: Seller[]): LoadBoard[] {
  return sellers.map((seller) => ({
    sellerId: seller.id,
    assigned: assignments.filter(
      (assignment) =>
        assignment.sellerId === seller.id &&
        (assignment.status === 'pending' || assignment.status === 'approved' || assignment.status === 'reassigned'),
    ).length,
    capacity: seller.capacity,
  }))
}

function remaining(board: LoadBoard[], sellerId: string): number {
  const row = board.find((item) => item.sellerId === sellerId)
  if (!row) return 0
  return row.capacity - row.assigned
}

export function routeOpportunities(
  opportunities: Opportunity[],
  companies: Company[],
  sellers: Seller[],
  existing: Assignment[] = [],
): Assignment[] {
  const companyById = new Map(companies.map((company) => [company.id, company]))
  const assignments = [...existing]
  const ranked = [...opportunities].sort((a, b) => b.score - a.score)

  for (const opportunity of ranked) {
    if (assignments.some((assignment) => assignment.opportunityId === opportunity.id)) continue
    const company = companyById.get(opportunity.companyId)
    if (!company) continue
    const board = currentLoad(assignments, sellers)
    const home = sellers.find((seller) => seller.territory === company.region)
    const ordered = [...sellers].sort((a, b) => remaining(board, b.id) - remaining(board, a.id))
    const pickHome = home && remaining(board, home.id) > 0 ? home : undefined
    const fallback = ordered.find((seller) => remaining(board, seller.id) > 0) ?? ordered[0]
    const seller = pickHome ?? fallback
    if (!seller) continue
    const sameTerritory = seller.territory === company.region
    assignments.push({
      opportunityId: opportunity.id,
      sellerId: seller.id,
      status: 'pending',
      reason: sameTerritory
        ? `Территория ${REGION_LABEL[company.region]} и свободная ёмкость ${remaining(board, seller.id)} из ${seller.capacity}`
        : `Домашняя территория заполнена, баланс загрузки ведёт к ${seller.name}`,
    })
  }

  return assignments
}

export function reassignOpportunity(
  assignments: Assignment[],
  opportunityId: string,
  sellerId: string,
): Assignment[] {
  return assignments.map((assignment) =>
    assignment.opportunityId === opportunityId
      ? {
          ...assignment,
          sellerId,
          status: 'reassigned',
          reason: 'Переназначено руководителем продаж',
        }
      : assignment,
  )
}

export function setAssignmentStatus(
  assignments: Assignment[],
  opportunityId: string,
  status: Assignment['status'],
): Assignment[] {
  return assignments.map((assignment) =>
    assignment.opportunityId === opportunityId ? { ...assignment, status } : assignment,
  )
}
