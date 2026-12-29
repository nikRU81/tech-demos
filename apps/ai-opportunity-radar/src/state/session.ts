import { generateDataset } from '@/engine/dataset'
import { runRadarAgent, type AgentArtifacts } from '@/engine/agent'
import { reassignOpportunity, setAssignmentStatus } from '@/engine/routing'
import type { RetrievalEngine } from '@/engine/signals'
import type {
  AgentStep,
  Assignment,
  Dataset,
  SessionStatus,
} from '@/engine/schemas'
import type { SemanticReady } from '@/ml/semantic'

export interface RadarSession {
  dataset: Dataset
  status: SessionStatus
  engine: RetrievalEngine
  engineLabel: string
  engineDetail: string
  steps: AgentStep[]
  artifacts: AgentArtifacts | null
  selectedOpportunityId: string | null
  query: string
}

export function createSession(): RadarSession {
  return {
    dataset: generateDataset(),
    status: 'idle',
    engine: 'bm25',
    engineLabel: 'BM25',
    engineDetail: 'Лексический индекс готов',
    steps: [],
    artifacts: null,
    selectedOpportunityId: null,
    query: '',
  }
}

export async function runSessionAgent(
  session: RadarSession,
  semantic: SemanticReady | null,
  onStep: (steps: AgentStep[]) => void,
): Promise<RadarSession> {
  const engine = semantic?.engine ?? 'bm25'
  const result = await runRadarAgent(session.dataset, {
    engine,
    vectors: semantic?.vectors,
    prototypes: semantic?.prototypes,
    onStep: (_step, steps) => onStep([...steps]),
    topN: 24,
  })
  return {
    ...session,
    status: 'review',
    engine,
    engineLabel: semantic ? semantic.modelLabel : 'BM25',
    steps: result.steps,
    artifacts: result.artifacts,
    selectedOpportunityId: result.artifacts.opportunities[0]?.id ?? null,
  }
}

export function selectOpportunity(session: RadarSession, opportunityId: string): RadarSession {
  return { ...session, selectedOpportunityId: opportunityId }
}

function patchAssignments(session: RadarSession, assignments: Assignment[]): RadarSession {
  if (!session.artifacts) return session
  const pending = assignments.some((assignment) => assignment.status === 'pending' || assignment.status === 'reassigned')
  return {
    ...session,
    status: pending ? 'review' : 'committed',
    artifacts: { ...session.artifacts, assignments },
  }
}

export function approveAssignment(session: RadarSession, opportunityId: string): RadarSession {
  if (!session.artifacts) return session
  return patchAssignments(
    session,
    setAssignmentStatus(session.artifacts.assignments, opportunityId, 'approved'),
  )
}

export function rejectAssignment(session: RadarSession, opportunityId: string): RadarSession {
  if (!session.artifacts) return session
  return patchAssignments(
    session,
    setAssignmentStatus(session.artifacts.assignments, opportunityId, 'rejected'),
  )
}

export function reassignLead(
  session: RadarSession,
  opportunityId: string,
  sellerId: string,
): RadarSession {
  if (!session.artifacts) return session
  return patchAssignments(
    session,
    reassignOpportunity(session.artifacts.assignments, opportunityId, sellerId),
  )
}

export function approveAll(session: RadarSession): RadarSession {
  if (!session.artifacts) return session
  return patchAssignments(
    session,
    session.artifacts.assignments.map((assignment) =>
      assignment.status === 'rejected' ? assignment : { ...assignment, status: 'approved' },
    ),
  )
}
