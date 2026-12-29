import type { Catalog } from "./schemas"
import { generateCatalog } from "./dataset"
import { applyHitl, runAccountAgent, type AgentRun } from "./agent"
import { extractMeetingFields, type MeetingExtraction } from "./meetingExtract"
import type { SearchEngineName } from "./retrieval"

export type PlanNote = {
  accountId: string
  text: string
  source: "agent" | "meeting"
}

export type MeetingCapturePhase =
  | "idle"
  | "recording"
  | "transcribing"
  | "extracting"
  | "reviewing"
  | "approved"
  | "rejected"

export type MeetingCapture = {
  accountId: string
  phase: MeetingCapturePhase
  transcript: string
  transcriptSource: "whisper" | "sample" | "manual"
  extraction: MeetingExtraction | null
}

export type WorkspaceSession = {
  catalog: Catalog
  selectedAccountId: string
  searchEngine: SearchEngineName
  runs: Record<string, AgentRun>
  plans: PlanNote[]
  capture: MeetingCapture | null
}

export function createSession(catalog: Catalog = generateCatalog()): WorkspaceSession {
  const selectedAccountId = catalog.accounts[0]?.id
  if (!selectedAccountId) {
    throw new Error("catalog has no accounts")
  }
  return {
    catalog,
    selectedAccountId,
    searchEngine: "bm25",
    runs: {},
    plans: [],
    capture: null,
  }
}

export function selectAccount(session: WorkspaceSession, accountId: string): WorkspaceSession {
  return { ...session, selectedAccountId: accountId }
}

export function setSearchEngine(session: WorkspaceSession, searchEngine: SearchEngineName): WorkspaceSession {
  return { ...session, searchEngine }
}

export function runAgentForSelected(session: WorkspaceSession): WorkspaceSession {
  const run = runAccountAgent(session.catalog, session.selectedAccountId, { searchEngine: session.searchEngine })
  return {
    ...session,
    runs: { ...session.runs, [session.selectedAccountId]: run },
  }
}

export function decideAction(
  session: WorkspaceSession,
  actionId: string,
  decision: "approved" | "rejected",
): WorkspaceSession {
  const run = session.runs[session.selectedAccountId]
  if (!run) {
    throw new Error("no agent run")
  }
  const next = applyHitl(run, actionId, decision)
  const action = next.actions.find((item) => item.id === actionId)
  const plans =
    decision === "approved" && action
      ? [...session.plans, { accountId: session.selectedAccountId, text: action.title, source: "agent" as const }]
      : session.plans
  return {
    ...session,
    runs: { ...session.runs, [session.selectedAccountId]: next },
    plans,
  }
}

export function startCapture(session: WorkspaceSession, transcript: string, source: MeetingCapture["transcriptSource"]): WorkspaceSession {
  const extraction = extractMeetingFields(transcript, session.catalog)
  return {
    ...session,
    capture: {
      accountId: session.selectedAccountId,
      phase: "reviewing",
      transcript,
      transcriptSource: source,
      extraction,
    },
  }
}

export function setCapturePhase(session: WorkspaceSession, phase: MeetingCapturePhase): WorkspaceSession {
  if (!session.capture) return session
  return { ...session, capture: { ...session.capture, phase } }
}

export function approveCapture(session: WorkspaceSession): WorkspaceSession {
  if (!session.capture?.extraction) {
    throw new Error("nothing to approve")
  }
  const extraction = session.capture.extraction
  const notes: PlanNote[] = [
    ...extraction.nextSteps.map((text) => ({ accountId: session.capture!.accountId, text, source: "meeting" as const })),
    ...extraction.commitments.map((item) => ({
      accountId: session.capture!.accountId,
      text: item.dueDate ? `${item.text} · ${item.dueDate}` : item.text,
      source: "meeting" as const,
    })),
  ]
  return {
    ...session,
    plans: [...session.plans, ...notes],
    capture: { ...session.capture, phase: "approved" },
  }
}

export function rejectCapture(session: WorkspaceSession): WorkspaceSession {
  if (!session.capture) return session
  return { ...session, capture: { ...session.capture, phase: "rejected" } }
}
