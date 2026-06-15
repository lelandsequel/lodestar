// App ↔ Engine bridge. The ONE seam the React app binds to.
//
// The feature-request engine lives in /lib/engine/*.mjs — pure, keyless,
// deterministic, isomorphic (same code in Node tests and the browser). This file
// is the typed front door: it imports the untyped engine + corpus and re-exports
// a small, typed surface the screens consume. Screens never reach into the engine
// internals; they call `scoreRequest`, `runWholeCorpus`, and read typed results.
//
// Because the engine uses a pure-JS SHA-256 (no node:crypto, no async WebCrypto),
// every call here runs synchronously client-side — no server action, no API key,
// clone-and-run. 🐦‍⬛ + 🔑

// The engine + corpus are untyped .mjs; this file is their typed surface. (allowJs
// + bundler resolution lets TS import them; the casts below pin the runtime shapes.)
import * as EngineNS from "@/lib/engine/index.mjs";
import { SYNTHETIC_REQUESTS as RAW_CORPUS } from "@/lib/corpus/requests.mjs";

const Engine = EngineNS as unknown as {
  FR_MODEL_V0: { modelFingerprint: string };
  scoreOne: (request: RawRequest, opts?: Record<string, unknown>) => PipelineResult;
  runCorpus: (requests: RawRequest[]) => CorpusRun;
  ground: (request: RawRequest, model: unknown) => { grounding: Grounding };
};
const SYNTHETIC_REQUESTS = RAW_CORPUS as unknown as RawRequest[];

// ── Public types (mirror the engine's runtime shapes) ────────────────────────

export type FRStatus = "SCORED" | "REVIEW" | "REFUSE";

export interface RequestFields {
  product_area?: string;
  persona?: string;
  customer_segment?: string;
  urgency?: string;
  impact_band?: string;
  effort_band?: string;
  reach_users_per_quarter?: number;
  regulatory_flag?: string;
  delivery_confidence?: number;
  value_confidence?: number;
}

export interface RawRequest {
  request_id: string;
  text: string;
  submitting_team?: string;
  fields?: RequestFields;
}

export interface Gap {
  field: string;
  kind: "missing" | "ambiguous";
  detail: string;
  candidates?: string[];
}

export interface Grounding {
  request_id: string;
  text: string;
  normalized: string;
  intent: string;
  slots: Record<string, string | number | null>;
  concepts: string[];
  keyConcepts: string[];
  regulatoryHits: string[];
  modelFingerprint: string;
  gaps: Gap[];
  requestFingerprint: string;
}

export interface Breakdown {
  score: number;
  priorityRaw: number;
  formula: string;
  metrics: {
    reach_score: number;
    impact_score: number;
    effort_score: number;
    confidence_score: number;
    duplicate_density: number;
  };
  factors: Record<string, string | number | boolean>;
  inputsUsed: string[];
  duplicate_status: string;
}

export interface Refusal {
  code: string;
  status: FRStatus;
  message: string;
  why: string[];
  recovery: string[];
  blocking: { field: string; reason: string }[];
  ambiguous: Gap[];
  request_id: string | null;
}

export interface ClusterInfo {
  cluster_id: string | null;
  duplicate_status: string;
  density: number;
}

export interface Receipt {
  status: FRStatus;
  request_id: string;
  requestFingerprint: string;
  modelFingerprint: string;
  score: number | null;
  cluster_id: string | null;
  duplicate_status: string;
  payloadHash: string;
  receiptHash: string;
  payload: Record<string, unknown>;
}

export interface PipelineResult {
  request_id: string;
  status: FRStatus;
  score: number | null;
  grounding: Grounding;
  gaps: Gap[];
  breakdown: Breakdown | null;
  refusal: Refusal | null;
  cluster: ClusterInfo;
  receipt: Receipt;
  ledgerEntry?: { seq: number; sha: string };
}

export interface ClusterRecord {
  cluster_id: string;
  members: string[];
  primary: string;
  size: number;
  product_area: string | null;
  sharedConcepts: string[];
  evidence: { a: string; b: string; overlap: number; jaccard: number; structural: number; sharedConcepts: string[] }[];
}

export interface CorpusRun {
  model: { modelFingerprint: string };
  clusters: ClusterRecord[];
  clusterReceipt: { receiptHash: string; clusterCount: number; duplicateCount: number };
  results: PipelineResult[];
  ranking: PipelineResult[];
  verify: { verdict: string; ok: boolean; entries_total: number; head: string | null };
  stats: {
    total: number; scored: number; review: number; refused: number;
    clusters: number; duplicateClusters: number; duplicatesHeld: number;
  };
}

// ── The governed model fingerprint (provable, content-addressed) ─────────────
export const MODEL_FINGERPRINT: string = Engine.FR_MODEL_V0.modelFingerprint;
export const MODEL = Engine.FR_MODEL_V0;

// ── The synthetic corpus (fictional; the app's seed data) ────────────────────
export const CORPUS: RawRequest[] = SYNTHETIC_REQUESTS;

// ── Engine calls (synchronous, keyless, deterministic) ───────────────────────

/** Ground + score a SINGLE request (with an optional cluster context). */
export function scoreRequest(
  request: RawRequest,
  opts?: { density?: number; duplicate_status?: string; cluster_id?: string }
): PipelineResult {
  return Engine.scoreOne(request, opts);
}

/** Run the whole corpus: ground → dedup → prioritize → attest → ledger → verify. */
export function runWholeCorpus(requests: RawRequest[] = CORPUS): CorpusRun {
  return Engine.runCorpus(requests);
}

/** Ground a single request without scoring (for live grounding previews). */
export function groundRequest(request: RawRequest): Grounding {
  return Engine.ground(request, MODEL).grounding;
}
