import type { Company, Industry, MarketCell, MarketFunnel, Opportunity, Region } from './schemas'

const INDUSTRIES: Industry[] = ['construction', 'energy', 'manufacturing', 'logistics']
const REGIONS: Region[] = ['cfo', 'szfo', 'yufo', 'pfo', 'urfo', 'sfo', 'dfo', 'skfo']

export function buildMarketMap(
  companies: Company[],
  opportunities: Opportunity[],
): { cells: MarketCell[]; funnel: MarketFunnel } {
  const cells: MarketCell[] = []
  for (const industry of INDUSTRIES) {
    for (const region of REGIONS) {
      const slice = companies.filter((company) => company.industry === industry && company.region === region)
      const ids = new Set(slice.map((company) => company.id))
      const opps = opportunities.filter((opportunity) => ids.has(opportunity.companyId))
      const tamMln = slice.reduce((sum, company) => sum + company.revenueMln * 0.012, 0)
      const samMln = slice
        .filter((company) => company.likelyNeeds.length > 0)
        .reduce((sum, company) => sum + company.revenueMln * 0.006, 0)
      const somMln = opps
        .filter((opportunity) => opportunity.score >= 62)
        .reduce((sum, opportunity) => sum + opportunity.estimatedMln, 0)
      cells.push({
        industry,
        region,
        tamMln: Math.round(tamMln),
        samMln: Math.round(samMln),
        somMln: Math.round(somMln),
        accounts: slice.length,
        hot: opps.filter((opportunity) => opportunity.score >= 70).length,
      })
    }
  }
  const funnel: MarketFunnel = {
    tamMln: cells.reduce((sum, cell) => sum + cell.tamMln, 0),
    samMln: cells.reduce((sum, cell) => sum + cell.samMln, 0),
    somMln: cells.reduce((sum, cell) => sum + cell.somMln, 0),
  }
  return { cells, funnel }
}
