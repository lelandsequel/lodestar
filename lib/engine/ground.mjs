// Feature-Request Engine — STRATA GROUND (the LOOPER move).
//
// Take a plain-language feature request and deterministically SHAPE it into the
// governed model's typed slots: intent · product_area · persona · impact /
// regulatory / urgency signals · key concept terms (for dedup) · and — load-
// bearing — the list of MISSING or AMBIGUOUS fields. No LLM, no embedding: a
// controlled lexicon + deterministic rules. Same text ⇒ same Grounding ⇒ same
// fingerprint, on any machine.
//
// This is the trust gate, not a guesser. If the request does not carry enough to
// bind a required slot, GROUND records it as a gap. PRIORITIZE will REFUSE/REVIEW
// on those gaps rather than inventing a number. Mirrors groundStrataQuestion. 🐦‍⬛ + 🔑

import { hashCanonical } from "./hash.mjs";
import {
  FR_MODEL_V0,
  PRODUCT_AREAS,
  PERSONAS,
  URGENCY_BANDS,
  EFFORT_BANDS,
  IMPACT_BANDS,
  CUSTOMER_SEGMENTS,
  inVocab,
} from "./model.mjs";

// ── Controlled lexicons: surface phrase → governed canonical value ───────────
// Ordered, deterministic. Each canonical may have several surface synonyms.

const PRODUCT_AREA_LEXICON = Object.freeze({
  billing: ["billing", "invoice", "invoicing", "payment", "subscription", "charge", "refund", "dunning"],
  onboarding: ["onboarding", "signup", "sign up", "sign-up", "activation", "getting started", "first run", "setup wizard"],
  reporting_analytics: ["report", "reporting", "analytics", "dashboard", "metric", "chart", "insights", "kpi"],
  notifications: ["notification", "alert", "email digest", "reminder", "push notification", "webhook event"],
  access_security: ["sso", "single sign-on", "single sign on", "2fa", "mfa", "permission", "role", "rbac", "audit log", "access control", "login"],
  search: ["search", "filter", "find", "lookup", "query results", "autocomplete"],
  integrations_api: ["api", "integration", "webhook", "connector", "rest", "graphql", "sdk", "zapier"],
  mobile_app: ["mobile", "ios", "android", "phone app", "tablet"],
  admin_console: ["admin", "admin console", "settings page", "management console", "back office"],
  data_export: ["export", "csv", "download data", "bulk export", "data dump", "extract"],
});

const PERSONA_LEXICON = Object.freeze({
  end_customer: ["customer", "end user", "end-user", "shopper", "subscriber", "client"],
  account_admin: ["account admin", "admin", "workspace owner", "org admin", "account owner"],
  finance_team: ["finance", "accounting", "ap team", "ar team", "controller", "billing team"],
  support_agent: ["support agent", "support rep", "help desk", "csr", "agent", "support team"],
  developer_partner: ["developer", "partner", "integrator", "third-party", "api consumer", "engineer integrating"],
  internal_operator: ["ops", "operations", "internal team", "back office", "operator"],
});

const SEGMENT_LEXICON = Object.freeze({
  enterprise: ["enterprise", "large account", "fortune 500", "strategic account"],
  mid_market: ["mid-market", "mid market", "midmarket", "growth account"],
  smb: ["smb", "small business", "startup", "self-serve", "self serve"],
  all: ["all customers", "every customer", "all users", "everyone", "entire base"],
});

const URGENCY_LEXICON = Object.freeze({
  critical: ["urgent", "critical", "blocker", "blocking", "asap", "p0", "sev1", "production down", "churn risk", "losing the deal"],
  high: ["high priority", "important", "soon", "p1", "time-sensitive", "deadline"],
  medium: ["medium priority", "p2", "nice to have soon"],
  low: ["low priority", "someday", "eventually", "backlog", "p3", "nice to have"],
});

const IMPACT_LEXICON = Object.freeze({
  transformational: ["transformational", "game changer", "game-changer", "huge impact", "unlocks a new market", "strategic bet"],
  major: ["major impact", "significant", "big win", "high impact", "major"],
  moderate: ["moderate", "meaningful", "noticeable improvement"],
  minor: ["minor", "small improvement", "cosmetic", "polish", "tweak"],
});

const EFFORT_LEXICON = Object.freeze({
  xl: ["xl effort", "massive", "multi-quarter", "huge build", "extra large"],
  l: ["large effort", "large build", "several weeks", "l effort"],
  m: ["medium effort", "few weeks", "moderate build", "m effort"],
  s: ["small effort", "quick", "couple days", "s effort"],
  xs: ["trivial", "tiny", "one-line", "config change", "xs effort"],
});

// Hard regulatory signal — load-bearing for impact + the regulatory_flag dim.
const REGULATORY_TERMS = Object.freeze([
  "gdpr", "ccpa", "hipaa", "pci", "pci-dss", "sox", "soc 2", "soc2", "compliance",
  "regulatory", "regulation", "legal requirement", "data residency", "right to be forgotten",
  "audit requirement", "retention policy",
]);

// Stopwords stripped before extracting key concept terms for dedup.
const STOPWORDS = new Set([
  "the", "a", "an", "to", "for", "of", "and", "or", "in", "on", "we", "i", "our",
  "can", "could", "would", "should", "please", "want", "need", "like", "able",
  "add", "support", "allow", "let", "users", "user", "be", "is", "are", "it",
  "this", "that", "with", "so", "they", "them", "when", "as", "by", "able", "make",
  "feature", "request", "ability", "option", "have", "get", "set", "into",
]);

// ── Concept canonicalization (the dedup signal) ──────────────────────────────
// Maps many surface phrasings onto a SMALL set of governed concept tokens, so two
// requests that mean the same thing share the same key-concepts even when their
// incidental words differ. This is what makes dedup meaning-based, not keyword-
// based: "download invoices as CSV", "export billing statements", and "export
// invoice data to CSV" all distill to {export, csv, invoice, billing}. Ordered by
// canonical so extraction is deterministic. Multi-word keys are checked first.
const CONCEPT_CANON = Object.freeze([
  // capability verbs
  ["export", ["export", "download", "extract", "pull", "data dump", "csv download"]],
  ["import", ["import", "upload", "bulk add", "bulk import", "ingest"]],
  ["schedule", ["schedule", "recurring", "weekly", "daily", "automated"]],
  // formats / objects
  ["csv", ["csv", "spreadsheet", "comma-separated"]],
  ["invoice", ["invoice", "invoices", "invoicing", "statement", "statements", "billing record"]],
  ["billing", ["billing", "payment", "charge", "subscription", "dunning"]],
  ["report", ["report", "reporting", "analytics", "dashboard", "metric", "metrics", "widget", "widgets", "insights"]],
  // auth concepts
  ["sso", ["sso", "single sign-on", "single sign on", "saml"]],
  ["mfa", ["mfa", "2fa", "two-factor", "two factor", "multi-factor"]],
  ["rbac", ["rbac", "role-based", "role based", "permission", "permissions", "role", "roles", "access control"]],
  ["audit_log", ["audit log", "audit trail", "audit requirement"]],
  ["compliance", ["gdpr", "ccpa", "hipaa", "pci", "pci-dss", "sox", "soc 2", "soc2", "compliance", "regulatory", "right to be forgotten", "data residency"]],
  // surfaces / channels
  ["dark_mode", ["dark mode", "dark theme", "night theme", "night mode"]],
  ["mobile", ["mobile", "ios", "android", "phone app", "tablet"]],
  ["api", ["api", "rest", "graphql", "sdk", "endpoint", "programmatically"]],
  ["webhook", ["webhook", "webhooks", "zapier", "connector", "integration"]],
  ["email", ["email", "digest", "notification email"]],
  ["push", ["push notification", "push"]],
  ["alert", ["alert", "alerts", "reminder", "reminders"]],
  ["search", ["search", "lookup", "find", "filter", "filters", "autocomplete"]],
  ["onboarding", ["onboarding", "setup wizard", "getting started", "activation", "checklist", "white-label", "white label"]],
  ["performance", ["faster", "speed up", "performance", "latency", "timeout", "times out", "slow"]],
  // actors / surfaces as concepts (reinforce structural agreement)
  ["admin_console", ["admin console", "management console", "back office", "settings page"]],
  ["warehouse", ["data warehouse", "warehouse", "ledger"]],
]);

/** Distill the normalized text into the governed key-concept token set (sorted). */
function keyConcepts(normalized) {
  const found = new Set();
  for (const [token, surfaces] of CONCEPT_CANON) {
    for (const s of surfaces) {
      if (normalized.includes(normalize(s))) {
        found.add(token);
        break;
      }
    }
  }
  return [...found].sort();
}

/** Lowercase, strip punctuation (keep digits + hyphen), collapse whitespace. */
export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** First lexicon canonical whose any synonym appears in the normalized text. */
function matchLexicon(normalized, lexicon, vocabOrder) {
  const hits = [];
  for (const canonical of vocabOrder) {
    const synonyms = lexicon[canonical] || [];
    for (const syn of synonyms) {
      if (normalized.includes(normalize(syn))) {
        hits.push(canonical);
        break;
      }
    }
  }
  return hits; // may be empty, one, or several (several = ambiguous)
}

/** Sorted, de-duplicated key concept terms (length > 2, not a stopword). */
function conceptTerms(normalized) {
  const terms = normalized
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  return [...new Set(terms)].sort();
}

/**
 * Ground a plain-language request into the governed model.
 *
 * @param {object} input
 * @param {string} input.request_id   stable id for the request (required)
 * @param {string} input.text         the plain-language request (required)
 * @param {object} [input.fields]     optional pre-typed slots (override extraction):
 *                                     { product_area, persona, customer_segment,
 *                                       urgency, impact_band, effort_band,
 *                                       reach_users_per_quarter, regulatory_flag,
 *                                       delivery_confidence, value_confidence }
 * @returns {{ grounding, gaps }}  grounding always returned; gaps lists missing/ambiguous.
 */
export function ground(input, model = FR_MODEL_V0) {
  const request_id = String(input?.request_id ?? "").trim();
  const text = String(input?.text ?? "");
  const fields = input?.fields ?? {};
  const normalized = normalize(text);

  const gaps = []; // { field, kind: "missing"|"ambiguous", detail, candidates? }
  const note = (field, kind, detail, candidates) =>
    gaps.push(candidates ? { field, kind, detail, candidates } : { field, kind, detail });

  if (!request_id) note("request_id", "missing", "A request needs a stable id.");
  if (normalized.length === 0) note("text", "missing", "The request text is empty.");

  // ── product_area ───────────────────────────────────────────────────────────
  let product_area = inVocab(fields.product_area, PRODUCT_AREAS) ? fields.product_area : null;
  if (!product_area) {
    const m = matchLexicon(normalized, PRODUCT_AREA_LEXICON, PRODUCT_AREAS);
    if (m.length === 1) product_area = m[0];
    else if (m.length > 1) note("product_area", "ambiguous", "Request touches multiple product areas; cannot bind one.", m);
    else note("product_area", "missing", "Could not bind the request to any governed product area.");
  }

  // ── persona ─────────────────────────────────────────────────────────────────
  let persona = inVocab(fields.persona, PERSONAS) ? fields.persona : null;
  if (!persona) {
    const m = matchLexicon(normalized, PERSONA_LEXICON, PERSONAS);
    if (m.length === 1) persona = m[0];
    else if (m.length > 1) note("persona", "ambiguous", "Request names multiple personas; cannot bind one.", m);
    else note("persona", "missing", "Could not identify which user/persona this serves.");
  }

  // ── customer_segment (optional → defaults to 'all' only if extracted) ────────
  let customer_segment = inVocab(fields.customer_segment, CUSTOMER_SEGMENTS) ? fields.customer_segment : null;
  if (!customer_segment) {
    const m = matchLexicon(normalized, SEGMENT_LEXICON, CUSTOMER_SEGMENTS);
    if (m.length >= 1) customer_segment = m[0];
    // segment is allowed to be unstated; we do NOT gap on it — defaults applied at score time
  }

  // ── urgency ──────────────────────────────────────────────────────────────────
  let urgency = inVocab(fields.urgency, URGENCY_BANDS) ? fields.urgency : null;
  if (!urgency) {
    const m = matchLexicon(normalized, URGENCY_LEXICON, ["critical", "high", "medium", "low"]);
    if (m.length >= 1) urgency = m[0]; // first = highest band present (lexicon ordered high→low)
    // urgency unstated is allowed → defaults to 'medium' at score time (recorded as a default, not a gap)
  }

  // ── impact_band (REQUIRED to score — gap if absent) ──────────────────────────
  let impact_band = inVocab(fields.impact_band, IMPACT_BANDS) ? fields.impact_band : null;
  if (!impact_band) {
    const m = matchLexicon(normalized, IMPACT_LEXICON, ["transformational", "major", "moderate", "minor"]);
    if (m.length >= 1) impact_band = m[0];
    else note("impact_band", "missing", "No impact signal — cannot size business impact without guessing.");
  }

  // ── effort_band (REQUIRED to score — gap if absent) ──────────────────────────
  let effort_band = inVocab(fields.effort_band, EFFORT_BANDS) ? fields.effort_band : null;
  if (!effort_band) {
    const m = matchLexicon(normalized, EFFORT_LEXICON, ["xl", "l", "m", "s", "xs"]);
    if (m.length >= 1) effort_band = m[0];
    else note("effort_band", "missing", "No effort signal — cannot size build cost without guessing.");
  }

  // ── reach (REQUIRED to score — numeric; gap if absent) ───────────────────────
  let reach_users_per_quarter = numericOrNull(fields.reach_users_per_quarter);
  if (reach_users_per_quarter === null) {
    note("reach_users_per_quarter", "missing", "No reach figure — cannot compute how many users are affected.");
  }

  // ── regulatory_flag (derived from text OR explicit field) ────────────────────
  let regulatory_flag = fields.regulatory_flag === "regulatory" ? "regulatory" : null;
  const regulatoryHits = REGULATORY_TERMS.filter((t) => normalized.includes(normalize(t)));
  if (!regulatory_flag) regulatory_flag = regulatoryHits.length > 0 ? "regulatory" : "none";

  // ── confidence (each REQUIRED to score; default-able but recorded) ───────────
  const delivery_confidence = confidenceOrNull(fields.delivery_confidence);
  const value_confidence = confidenceOrNull(fields.value_confidence);
  if (delivery_confidence === null) note("delivery_confidence", "missing", "Delivery confidence not provided (0.5 / 0.8 / 1.0).");
  if (value_confidence === null) note("value_confidence", "missing", "Value confidence not provided (0.5 / 0.8 / 1.0).");

  // ── intent verb (light, deterministic) ───────────────────────────────────────
  const intent = detectIntent(normalized);

  // ── concept terms ────────────────────────────────────────────────────────────
  // `concepts`    — raw distilled words (kept for transparency on the receipt).
  // `keyConcepts` — the governed, canonicalized concept tokens DEDUP clusters on.
  const concepts = conceptTerms(normalized);
  const distilled = keyConcepts(normalized);

  const groundingBase = {
    schema: "fr.grounding.v0",
    engine: "FR_GROUND_V0",
    request_id,
    text,
    normalized,
    intent,
    slots: {
      product_area,
      persona,
      customer_segment,
      urgency,
      impact_band,
      effort_band,
      reach_users_per_quarter,
      regulatory_flag,
      delivery_confidence,
      value_confidence,
    },
    concepts,
    keyConcepts: distilled,
    regulatoryHits: regulatoryHits.sort(),
    modelFingerprint: model.modelFingerprint,
    gaps: [...gaps].sort((a, b) => a.field.localeCompare(b.field)),
  };

  const requestFingerprint = hashCanonical({
    normalized,
    slots: groundingBase.slots,
    concepts,
    keyConcepts: distilled,
    intent,
    modelFingerprint: model.modelFingerprint,
  });

  return {
    grounding: { ...groundingBase, requestFingerprint },
    gaps: groundingBase.gaps,
  };
}

// ── deterministic helpers ─────────────────────────────────────────────────────

function detectIntent(normalized) {
  if (/\b(can'?t|cannot|broken|fails|error|bug|does not work|doesn'?t work)\b/.test(normalized)) return "fix_defect";
  if (/\b(faster|slow|performance|latency|speed up|timeout)\b/.test(normalized)) return "improve_performance";
  if (/\b(export|download|report|api|integration|webhook)\b/.test(normalized)) return "enable_capability";
  if (/\b(add|support|allow|enable|introduce|build|create)\b/.test(normalized)) return "add_capability";
  return "enhance";
}

function numericOrNull(v) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function confidenceOrNull(v) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return [0.5, 0.8, 1.0].includes(n) ? n : null;
}
