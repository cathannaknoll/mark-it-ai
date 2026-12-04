/**
 * The structured answer contract between the server and the interface.
 *
 * Alfie (server side) returns an Answer made of typed blocks. The interface
 * renders each block with a reusable component. Numbers in analytical blocks
 * always carry an EvidenceKind so readers can tell a verified figure from an
 * assumption or a model output. Calculations are done by deterministic
 * functions (src/lib/models), never by the language model.
 */

/** What kind of number or claim this is (brief section 13). */
export type EvidenceKind =
  | 'verified' // historical data the user or a system of record supplied
  | 'benchmark' // research-backed figure; must carry a sourceId
  | 'assumption' // user-entered assumption
  | 'illustrative' // example value used only to show how something works
  | 'modeled' // output of a deterministic model
  | 'forecast'; // forward-looking estimate

/** Is a statement backed by research, or a recommendation from reasoning? */
export type ClaimBasis = 'research' | 'reasoning';

export interface Source {
  id: string;
  title: string;
  publisher: string;
  url: string;
  /** ISO date (YYYY or YYYY-MM or YYYY-MM-DD). Required: undated sources are not shown as current. */
  published: string;
  /** Where the source came from: live web search, approved knowledge library, or the user. */
  origin: 'web' | 'library' | 'user';
  /** Context that keeps a benchmark honest. */
  context?: {
    geography?: string;
    industry?: string;
    companySize?: string;
    sample?: string;
    period?: string;
  };
  excerpt?: string;
  limitations?: string;
}

export interface Figure {
  label: string;
  value: number;
  unit: 'currency' | 'percent' | 'count' | 'ratio' | 'months' | 'days';
  currency?: string;
  period?: string;
  evidence: EvidenceKind;
  sourceId?: string;
}

export type Block =
  | { type: 'recommendation'; headline: string; rationale: string; confidence?: 'high' | 'medium' | 'low' }
  | { type: 'prose'; heading?: string; text: string; basis?: ClaimBasis; sourceIds?: string[] }
  | { type: 'findings'; heading?: string; items: { text: string; sourceIds: string[]; date?: string; conflict?: string }[] }
  | { type: 'stats'; heading?: string; items: Figure[] }
  | { type: 'scenario'; heading?: string; metrics: { label: string; baseline: Figure; proposed: Figure }[] }
  | { type: 'framework'; heading?: string; title: string; nodes: { id: string; label: string; detail?: string }[]; edges: { from: string; to: string; label?: string }[] }
  | { type: 'journey'; heading?: string; stages: { label: string; metric?: Figure; friction?: string }[] }
  | { type: 'financialModel'; heading?: string; model: 'funnel-roi'; inputs: FunnelInputs; evidence: Record<keyof FunnelInputs, EvidenceKind> }
  | { type: 'matrix'; heading?: string; criteria: { id: string; label: string; weight: number }[]; options: { label: string; scores: Record<string, number>; note?: string }[] }
  | { type: 'roadmap'; heading?: string; phases: { label: string; window: string; milestones: string[]; owner?: string; dependsOn?: string }[] }
  | { type: 'tradeoffs'; heading?: string; advantages: string[]; limitations: string[]; assumptions: string[]; wouldChangeIf: string[] }
  | { type: 'nextSteps'; heading?: string; steps: string[] }
  | { type: 'questions'; heading?: string; items: string[] }
  | { type: 'keepStop'; stop: string[]; protect: string[] }
  | { type: 'caveat'; heading?: string; text: string }
  | { type: 'impact'; heading?: string; objective: string; financialImpact: string; priority: 'now' | 'next' | 'later'; kpis: { name: string; target?: string; evidence: EvidenceKind; sourceId?: string }[]; sourceIds?: string[] }
  | { type: 'followUps'; questions: string[] };

export interface FunnelInputs {
  budget: number;
  costPerLead: number;
  leadToOpportunity: number; // 0..1
  winRate: number; // 0..1
  averageDealValue: number;
  contributionMargin: number; // 0..1
}

export interface Answer {
  id: string;
  question: string;
  createdAt: string;
  /** 'live' = produced by the connected model. 'sample' = fixed example shipped with the prototype. */
  kind: 'live' | 'sample';
  blocks: Block[];
  sources: Source[];
  usage?: { inputTokens?: number; outputTokens?: number; model?: string };
  /** Where the evidence came from, so the interface can label it. */
  provenance?: Provenance;
  /** Redacted topic label (no names or figures), used for feedback and knowledge-gap tracking. */
  topic?: string;
}

export interface Provenance {
  /** Passages and benchmarks retrieved from the approved knowledge library. */
  knowledgeHits: number;
  /** Live web searches run for this answer (research mode). */
  webSearches: number;
  /** True when live research was asked for but was not available (budget or provider). */
  researchUnavailable?: boolean;
}

/** Server responses for POST /api/ask */
export type AskResponse =
  | { status: 'ok'; answer: Answer; allowance?: Allowance }
  | { status: 'offline'; message: string }
  | { status: 'limited'; message: string; allowance: Allowance }
  | { status: 'error'; message: string };

export interface Allowance {
  plan: 'visitor' | 'free' | 'paid' | 'team';
  requestsUsed: number;
  requestsLimit: number | null;
  researchUsed: number;
  researchLimit: number | null;
  resetsAt: string | null;
}

export interface AskRequest {
  question: string;
  mode: 'standard' | 'research';
  conversationId?: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
}
