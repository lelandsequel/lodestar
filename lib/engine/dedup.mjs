// Feature-Request Engine — DEDUP (cluster by MEANING, not keywords).
//
// The "are we tracking the same request five times?" gate. Two requests cluster
// when their GROUNDED STRUCTURE agrees: same intent, same product_area, same
// persona, and a high token-set (Jaccard) overlap on their key concept terms.
// This is meaning-based — "let admins download invoices as CSV" and "add CSV
// export of billing statements for account owners" land in one cluster even
// though they share few raw words — because both ground to
// intent=enable_capability · area=billing · persona≈admin · concepts∩ {csv,
// invoice/billing, export/download}.
//
// Deterministic + keyless: union-find over a similarity graph, fixed thresholds,
// stable tiebreaks. NO embeddings, NO model call. Same corpus ⇒ same clusters ⇒
// same cluster receipt sha. Adapted from the chamber's Agility dedup, lifted to
// operate on the grounded fields. 🐦‍⬛ + 🔑

import { hashCanonical, shortHash } from "./hash.mjs";

// Meaning-match thresholds. Clustering is gated on STRUCTURAL agreement (same
// product_area is mandatory; intent or persona must also agree), then decided on
// the OVERLAP-COEFFICIENT of the governed key-concepts. Overlap-coefficient
// (|A∩B| / min(|A|,|B|)) is the right metric for near-dups: it asks "is the
// smaller request's meaning contained in the larger's", which is exactly what a
// duplicate is — without being diluted by one request carrying extra incidental
// concepts. A minimum shared-core count guards against a single coincidental
// token forcing a merge.
const CONCEPT_OVERLAP_THRESHOLD = 0.6; // ≥ this share of the smaller key-concept set must be shared
const MIN_SHARED_CONCEPTS = 2; // and at least this many governed concepts in common

// HIGH-SPECIFICITY concepts: a single one of these, fully shared with matching
// area+persona, IS enough to declare a duplicate (the concept names the exact
// feature). BROAD concepts (search, onboarding, billing, report, api, …) are
// area-like — two requests sharing only a broad concept are RELATED, not
// duplicates, so they need the multi-concept core to cluster. This keeps dedup
// precise: "add SSO" + "add SAML SSO" merge; "speed up search" + "add saved
// search filters" do not (both `search`, but different features).
const SPECIFIC_CONCEPTS = new Set([
  "sso", "mfa", "rbac", "audit_log", "dark_mode", "csv", "invoice", "import",
  "webhook", "push", "warehouse", "schedule",
]);

/** Jaccard similarity of two string-sets (reported for transparency). */
function jaccard(A, B) {
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  const union = A.size + B.size - inter;
  return union === 0 ? 0 : inter / union;
}

/** Overlap coefficient: |A∩B| / min(|A|,|B|). */
function overlapCoefficient(A, B) {
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.min(A.size, B.size);
}

/**
 * Pairwise meaning-similarity over two groundings. Returns a deterministic
 * descriptor: structural agreement, key-concept overlap (coefficient + jaccard),
 * the shared governed concepts, and a blended score for ranking. No I/O.
 */
export function similarity(ga, gb) {
  const a = ga.slots || {};
  const b = gb.slots || {};

  // Structural agreement: intent + product_area + persona (each 0/1), averaged.
  const sameIntent = ga.intent && ga.intent === gb.intent ? 1 : 0;
  const sameArea = a.product_area && a.product_area === b.product_area ? 1 : 0;
  const samePersona = a.persona && a.persona === b.persona ? 1 : 0;
  const structural = (sameIntent + sameArea + samePersona) / 3;

  // Dedup operates on the GOVERNED key-concepts (canonicalized), not raw words.
  const KA = new Set(ga.keyConcepts || []);
  const KB = new Set(gb.keyConcepts || []);
  const conceptOverlap = overlapCoefficient(KA, KB);
  const conceptJaccard = jaccard(KA, KB);
  const sharedConcepts = [...KA].filter((c) => KB.has(c)).sort();

  // Blended score (structural + concept), for primary-pick / display only.
  const score = 0.5 * structural + 0.5 * conceptOverlap;
  return {
    score,
    structural,
    conceptOverlap,
    conceptJaccard,
    sharedConcepts,
    sameIntent,
    sameArea,
    samePersona,
  };
}

/**
 * Two requests are the "same meaning" iff:
 *   • product_area agrees (mandatory structural anchor), AND
 *   • intent OR persona also agrees (a second structural signal), AND
 *   • their governed key-concepts agree, by EITHER:
 *       (a) ≥ MIN_SHARED_CONCEPTS shared with overlap ≥ threshold — the common
 *           case (a shared meaning core of several concepts), OR
 *       (b) a SINGLE governed concept that fully overlaps (coefficient = 1.0)
 *           while BOTH the product_area AND the persona agree — the single-high-
 *           signal case, e.g. two "add SSO/SAML for account admins" requests whose
 *           whole meaning is carried by the one `sso` concept. The intent verb is
 *           NOT required to match here (the coarse verb classifier may read "add"
 *           vs "enhance"); area + persona + a fully-shared governed concept is a
 *           strong, deliberate match. Case (b) cannot fire on a coincidental
 *           token: full overlap on the smaller set means that set IS the concept.
 */
function sameMeaning(ga, gb) {
  const s = similarity(ga, gb);
  const productAgrees = s.sameArea === 1;
  const supportingAgrees = s.sameIntent === 1 || s.samePersona === 1;
  if (!(productAgrees && supportingAgrees)) return false;

  const multiCore =
    s.conceptOverlap >= CONCEPT_OVERLAP_THRESHOLD && s.sharedConcepts.length >= MIN_SHARED_CONCEPTS;
  const singleHighSignal =
    s.sharedConcepts.length >= 1 &&
    s.conceptOverlap === 1 &&
    s.sameArea === 1 &&
    s.samePersona === 1 &&
    s.sharedConcepts.every((c) => SPECIFIC_CONCEPTS.has(c)); // the one shared concept must be specific
  return multiCore || singleHighSignal;
}

/**
 * Cluster an array of groundings by meaning (union-find over the similarity graph).
 *
 * @param {Array} groundings  each must carry { request_id, intent, slots, concepts, requestFingerprint }
 * @returns {{ clusters, byRequest, clusterReceipt }}
 *   clusters:   [{ cluster_id, members:[request_id], primary:request_id, size, sharedConcepts, product_area, evidence[] }]
 *   byRequest:  Map<request_id, { cluster_id, duplicate_status, density }>
 *   clusterReceipt: { schema, modelFingerprint, clusterCount, duplicateCount, clustersDigest, receiptHash }
 */
export function cluster(groundings, model) {
  // Deterministic order: by request_id, so union-find + ids are reproducible.
  const all = [...groundings].sort((a, b) => String(a.request_id).localeCompare(String(b.request_id)));

  // Only CLUSTERABLE requests participate in dedup: a request whose grounding is
  // ambiguous on a clustering-relevant slot (product_area or persona) is NOT a
  // confidently comparable request — it is bound for REVIEW. Clustering it as a
  // "duplicate" would be a guess. Such requests pass through as `unique`; the
  // dedup story stays coherent (clusters = sets of genuinely comparable requests).
  const isClusterable = (g) => {
    const amb = new Set((g.gaps ?? []).filter((x) => x.kind === "ambiguous").map((x) => x.field));
    return g.slots?.product_area != null && !amb.has("product_area") && !amb.has("persona");
  };
  const items = all.filter(isClusterable);
  const passthrough = all.filter((g) => !isClusterable(g));
  const n = items.length;

  const parent = items.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); // bind toward lower index (stable)
  };

  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (sameMeaning(items[i], items[j])) {
        union(i, j);
        const s = similarity(items[i], items[j]);
        edges.push({
          a: items[i].request_id,
          b: items[j].request_id,
          overlap: round4(s.conceptOverlap),
          jaccard: round4(s.conceptJaccard),
          structural: round4(s.structural),
          sharedConcepts: s.sharedConcepts,
        });
      }
    }
  }

  // Gather groups.
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(items[i]);
  }

  const clusters = [];
  const byRequest = new Map();

  for (const members of groups.values()) {
    // Stable order within a group by request_id.
    members.sort((a, b) => String(a.request_id).localeCompare(String(b.request_id)));
    const memberIds = members.map((m) => m.request_id);

    // Deterministic cluster_id: hash of the sorted member fingerprints.
    const cluster_id =
      "CL-" + shortHash({ members: members.map((m) => m.requestFingerprint).sort() });

    if (members.length === 1) {
      byRequest.set(memberIds[0], { cluster_id, duplicate_status: "unique", density: 1 });
      clusters.push({
        cluster_id,
        members: memberIds,
        primary: memberIds[0],
        size: 1,
        product_area: members[0].slots?.product_area ?? null,
        sharedConcepts: members[0].keyConcepts ?? [],
        evidence: [],
      });
      continue;
    }

    // Primary = the member with the richest governed key-concept set, tiebreak by id.
    const primary = [...members].sort((a, b) => {
      const d = (b.keyConcepts?.length ?? 0) - (a.keyConcepts?.length ?? 0);
      if (d !== 0) return d;
      return String(a.request_id).localeCompare(String(b.request_id));
    })[0];

    // Shared governed key-concepts across the WHOLE cluster (intersection).
    const sharedAcross = (members[0].keyConcepts ?? []).filter((c) =>
      members.every((m) => (m.keyConcepts ?? []).includes(c))
    ).sort();

    const clusterEdges = edges
      .filter((e) => memberIds.includes(e.a) && memberIds.includes(e.b))
      .sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));

    for (const id of memberIds) {
      byRequest.set(id, {
        cluster_id,
        duplicate_status: id === primary.request_id ? "primary" : "duplicate",
        density: members.length,
      });
    }

    clusters.push({
      cluster_id,
      members: memberIds,
      primary: primary.request_id,
      size: members.length,
      product_area: primary.slots?.product_area ?? null,
      sharedConcepts: sharedAcross,
      evidence: clusterEdges,
    });
  }

  // Passthrough (not-clusterable) requests are recorded as their own unique
  // singletons — honestly outside any duplicate cluster.
  for (const g of passthrough) {
    const cluster_id = "CL-" + shortHash({ members: [g.requestFingerprint] });
    byRequest.set(g.request_id, { cluster_id, duplicate_status: "unique", density: 1 });
    clusters.push({
      cluster_id,
      members: [g.request_id],
      primary: g.request_id,
      size: 1,
      product_area: g.slots?.product_area ?? null,
      sharedConcepts: g.keyConcepts ?? [],
      evidence: [],
    });
  }

  clusters.sort((a, b) => a.cluster_id.localeCompare(b.cluster_id));

  const duplicateCount = [...byRequest.values()].filter((v) => v.duplicate_status === "duplicate").length;
  const clustersDigest = clusters.map((c) => ({
    cluster_id: c.cluster_id,
    members: c.members,
    primary: c.primary,
    size: c.size,
  }));
  const receiptSansHash = {
    schema: "fr.cluster_receipt.v0",
    modelFingerprint: model.modelFingerprint,
    clusterCount: clusters.length,
    duplicateCount,
    clustersDigest,
  };

  return {
    clusters,
    byRequest,
    clusterReceipt: { ...receiptSansHash, receiptHash: hashCanonical(receiptSansHash) },
  };
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}
