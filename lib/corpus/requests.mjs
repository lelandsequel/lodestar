// Feature-Request Engine — SYNTHETIC corpus (FICTIONAL).
//
// ~40 invented feature requests for a fictional B2B SaaS product. ZERO real
// company / product / employee data — every product surface, persona, and team
// is generic and made up. Built deliberately to exercise the engine:
//
//   • 4 near-duplicate CLUSTERS (CSV/billing export · SSO/SAML · dark mode ·
//     bulk user import) so meaning-based DEDUP visibly fires across different
//     wordings.
//   • Several AMBIGUOUS / UNDERSPECIFIED requests (no impact, no effort, no
//     reach, or two product areas at once) so STRATA REVIEW/REFUSE visibly fires
//     instead of a fabricated score.
//   • A spread of clean, fully-specified requests so the ranking has real range.
//
// `fields` are the typed slots a real intake form would collect; where a field
// is intentionally omitted, that omission is the test — the engine must refuse to
// guess it. Text is plain-language on purpose (the grounding step earns its
// keep). 🐦‍⬛ + 🔑

export const SYNTHETIC_REQUESTS = [
  // ── CLUSTER A: billing/invoice export as CSV (4 near-dups, different words) ──
  {
    request_id: "REQ-001",
    text: "Let account admins download their invoices as a CSV file from the billing page.",
    submitting_team: "customer_success",
    fields: {
      product_area: "billing", persona: "account_admin", customer_segment: "mid_market",
      urgency: "high", impact_band: "moderate", effort_band: "s",
      reach_users_per_quarter: 4200, delivery_confidence: 1.0, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-002",
    text: "Add CSV export of billing statements so finance teams can reconcile invoices in their spreadsheets.",
    submitting_team: "sales",
    fields: {
      product_area: "billing", persona: "finance_team", customer_segment: "enterprise",
      urgency: "high", impact_band: "major", effort_band: "m",
      reach_users_per_quarter: 1800, delivery_confidence: 0.8, value_confidence: 1.0,
    },
  },
  {
    request_id: "REQ-003",
    text: "Customers keep asking to export invoice data to CSV for their own accounting. Please add a download.",
    submitting_team: "support",
    fields: {
      product_area: "billing", persona: "account_admin", customer_segment: "all",
      urgency: "medium", impact_band: "moderate", effort_band: "s",
      reach_users_per_quarter: 9000, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-004",
    text: "Export billing invoices as csv download for the finance team to import into their ledger.",
    submitting_team: "partnerships",
    fields: {
      product_area: "billing", persona: "finance_team", customer_segment: "mid_market",
      urgency: "medium", impact_band: "minor", effort_band: "s",
      reach_users_per_quarter: 600, delivery_confidence: 0.8, value_confidence: 0.5,
    },
  },

  // ── CLUSTER B: SSO / SAML single sign-on (3 near-dups) ──────────────────────
  {
    request_id: "REQ-010",
    text: "Enterprise accounts need SSO via SAML so their admins can enforce single sign-on for all users.",
    submitting_team: "sales",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
      urgency: "critical", impact_band: "transformational", effort_band: "l",
      reach_users_per_quarter: 5200, delivery_confidence: 0.8, value_confidence: 1.0,
    },
  },
  {
    request_id: "REQ-011",
    text: "Add single sign-on support (SAML) for the admin console — large accounts are blocking on it.",
    submitting_team: "customer_success",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
      urgency: "critical", impact_band: "major", effort_band: "l",
      reach_users_per_quarter: 3100, delivery_confidence: 0.8, value_confidence: 1.0,
    },
  },
  {
    request_id: "REQ-012",
    text: "We are losing the deal without SAML single sign-on for account admins. Strategic account requirement.",
    submitting_team: "sales",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
      urgency: "critical", impact_band: "transformational", effort_band: "xl",
      reach_users_per_quarter: 2400, delivery_confidence: 0.5, value_confidence: 1.0,
    },
  },

  // ── CLUSTER C: dark mode for the mobile app (3 near-dups) ───────────────────
  {
    request_id: "REQ-020",
    text: "Add a dark mode theme to the mobile app for end customers who use it at night.",
    submitting_team: "product",
    fields: {
      product_area: "mobile_app", persona: "end_customer", customer_segment: "all",
      urgency: "low", impact_band: "minor", effort_band: "m",
      reach_users_per_quarter: 22000, delivery_confidence: 1.0, value_confidence: 0.5,
    },
  },
  {
    request_id: "REQ-021",
    text: "Customers want a dark theme on iOS and Android — the bright screen is hard on the eyes.",
    submitting_team: "support",
    fields: {
      product_area: "mobile_app", persona: "end_customer", customer_segment: "all",
      urgency: "low", impact_band: "minor", effort_band: "m",
      reach_users_per_quarter: 18500, delivery_confidence: 1.0, value_confidence: 0.5,
    },
  },
  {
    request_id: "REQ-022",
    text: "Please add dark mode to the phone app. Lots of end users ask for a night theme.",
    submitting_team: "customer_success",
    fields: {
      product_area: "mobile_app", persona: "end_customer", customer_segment: "smb",
      urgency: "low", impact_band: "minor", effort_band: "s",
      reach_users_per_quarter: 7600, delivery_confidence: 1.0, value_confidence: 0.5,
    },
  },

  // ── CLUSTER D: bulk user import via CSV into admin console (2 near-dups) ─────
  {
    request_id: "REQ-030",
    text: "Let account admins bulk import users from a CSV in the admin console instead of adding them one by one.",
    submitting_team: "customer_success",
    fields: {
      product_area: "admin_console", persona: "account_admin", customer_segment: "mid_market",
      urgency: "medium", impact_band: "moderate", effort_band: "m",
      reach_users_per_quarter: 3400, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-031",
    text: "Bulk add users by uploading a CSV to the management console — onboarding big teams one user at a time is painful.",
    submitting_team: "sales",
    fields: {
      product_area: "admin_console", persona: "account_admin", customer_segment: "enterprise",
      urgency: "high", impact_band: "major", effort_band: "m",
      reach_users_per_quarter: 2100, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },

  // ── AMBIGUOUS / UNDERSPECIFIED (engine must REVIEW or REFUSE — not guess) ────
  {
    // No impact, no effort, no reach, no confidence → hard REFUSE.
    request_id: "REQ-900",
    text: "Make the dashboard better.",
    submitting_team: "product",
    fields: { product_area: "reporting_analytics", persona: "internal_operator" },
  },
  {
    // Touches TWO product areas (billing + notifications) at once → AMBIGUOUS → REVIEW.
    request_id: "REQ-901",
    text: "Send an email alert when an invoice payment fails so the finance team knows about the billing problem.",
    submitting_team: "support",
    fields: {
      persona: "finance_team", customer_segment: "mid_market", urgency: "high",
      impact_band: "moderate", effort_band: "s", reach_users_per_quarter: 1500,
      delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    // No product area bindable + no impact/effort/reach → REFUSE.
    request_id: "REQ-902",
    text: "It would be nice to improve the overall experience for everyone somehow.",
    submitting_team: "product",
    fields: { delivery_confidence: 0.5, value_confidence: 0.5 },
  },
  {
    // Has area+persona but NO reach figure and NO confidence → REFUSE (missing required).
    request_id: "REQ-903",
    text: "Add more reporting filters to the analytics dashboard for the finance team.",
    submitting_team: "customer_success",
    fields: {
      product_area: "reporting_analytics", persona: "finance_team",
      urgency: "medium", impact_band: "moderate", effort_band: "m",
    },
  },
  {
    // Ambiguous persona (names two) → REVIEW.
    request_id: "REQ-904",
    text: "Search should be faster for both the support agent and the developer partner using the lookup.",
    submitting_team: "support",
    fields: {
      product_area: "search", customer_segment: "all", urgency: "high",
      impact_band: "moderate", effort_band: "m", reach_users_per_quarter: 5000,
      delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },

  // ── CLEAN, FULLY-SPECIFIED SINGLETONS (give the ranking real range) ─────────
  {
    request_id: "REQ-040",
    text: "Add a REST API endpoint so developer partners can pull reporting data programmatically.",
    submitting_team: "partnerships",
    fields: {
      product_area: "integrations_api", persona: "developer_partner", customer_segment: "enterprise",
      urgency: "high", impact_band: "major", effort_band: "l",
      reach_users_per_quarter: 900, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-041",
    text: "GDPR right-to-be-forgotten: let account admins delete a customer's personal data on request. Regulatory requirement.",
    submitting_team: "compliance",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "all",
      urgency: "critical", impact_band: "major", effort_band: "l",
      reach_users_per_quarter: 1200, delivery_confidence: 0.8, value_confidence: 1.0,
      regulatory_flag: "regulatory",
    },
  },
  {
    request_id: "REQ-042",
    text: "Speed up the search results page — it times out for support agents on large accounts.",
    submitting_team: "support",
    fields: {
      product_area: "search", persona: "support_agent", customer_segment: "enterprise",
      urgency: "high", impact_band: "moderate", effort_band: "m",
      reach_users_per_quarter: 3300, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-043",
    text: "Add a getting-started setup wizard to onboarding so new end customers activate faster.",
    submitting_team: "product",
    fields: {
      product_area: "onboarding", persona: "end_customer", customer_segment: "smb",
      urgency: "medium", impact_band: "major", effort_band: "m",
      reach_users_per_quarter: 14000, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-044",
    text: "Let support agents trigger a password reset notification email for an end customer from the admin console.",
    submitting_team: "support",
    fields: {
      product_area: "notifications", persona: "support_agent", customer_segment: "all",
      urgency: "medium", impact_band: "moderate", effort_band: "s",
      reach_users_per_quarter: 6200, delivery_confidence: 1.0, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-045",
    text: "Add a weekly email digest of key reporting metrics for finance teams.",
    submitting_team: "customer_success",
    fields: {
      product_area: "notifications", persona: "finance_team", customer_segment: "mid_market",
      urgency: "low", impact_band: "minor", effort_band: "s",
      reach_users_per_quarter: 2800, delivery_confidence: 1.0, value_confidence: 0.5,
    },
  },
  {
    request_id: "REQ-046",
    text: "Build a Zapier connector so developer partners can wire our events into their own workflows.",
    submitting_team: "partnerships",
    fields: {
      product_area: "integrations_api", persona: "developer_partner", customer_segment: "all",
      urgency: "medium", impact_band: "moderate", effort_band: "l",
      reach_users_per_quarter: 1100, delivery_confidence: 0.5, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-047",
    text: "Add role-based access control so account admins can scope what support agents can see in the admin console.",
    submitting_team: "compliance",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
      urgency: "high", impact_band: "major", effort_band: "l",
      reach_users_per_quarter: 1900, delivery_confidence: 0.8, value_confidence: 1.0,
    },
  },
  {
    request_id: "REQ-048",
    text: "Let end customers export their own activity history as a downloadable CSV from the mobile app.",
    submitting_team: "product",
    fields: {
      product_area: "data_export", persona: "end_customer", customer_segment: "all",
      urgency: "low", impact_band: "minor", effort_band: "m",
      reach_users_per_quarter: 15000, delivery_confidence: 0.8, value_confidence: 0.5,
    },
  },
  {
    request_id: "REQ-049",
    text: "Add autocomplete to the search box so support agents find accounts faster.",
    submitting_team: "support",
    fields: {
      product_area: "search", persona: "support_agent", customer_segment: "all",
      urgency: "medium", impact_band: "moderate", effort_band: "s",
      reach_users_per_quarter: 4800, delivery_confidence: 1.0, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-050",
    text: "PCI-DSS: stop showing full card numbers anywhere in the billing admin views. Compliance blocker.",
    submitting_team: "compliance",
    fields: {
      product_area: "billing", persona: "internal_operator", customer_segment: "all",
      urgency: "critical", impact_band: "major", effort_band: "m",
      reach_users_per_quarter: 800, delivery_confidence: 1.0, value_confidence: 1.0,
      regulatory_flag: "regulatory",
    },
  },
  {
    request_id: "REQ-051",
    text: "Add a customizable analytics dashboard so account admins can pick which reporting widgets they see.",
    submitting_team: "product",
    fields: {
      product_area: "reporting_analytics", persona: "account_admin", customer_segment: "enterprise",
      urgency: "medium", impact_band: "major", effort_band: "xl",
      reach_users_per_quarter: 2600, delivery_confidence: 0.5, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-052",
    text: "Send a push notification to end customers on the mobile app when their order status changes.",
    submitting_team: "product",
    fields: {
      product_area: "notifications", persona: "end_customer", customer_segment: "all",
      urgency: "medium", impact_band: "moderate", effort_band: "m",
      reach_users_per_quarter: 26000, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-053",
    text: "Add MFA (two-factor) enforcement that account admins can require for all users in their workspace.",
    submitting_team: "compliance",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "all",
      urgency: "high", impact_band: "major", effort_band: "m",
      reach_users_per_quarter: 4100, delivery_confidence: 0.8, value_confidence: 1.0,
    },
  },
  {
    request_id: "REQ-054",
    text: "Add a GraphQL API for developer partners as an alternative to REST for pulling account data.",
    submitting_team: "partnerships",
    fields: {
      product_area: "integrations_api", persona: "developer_partner", customer_segment: "enterprise",
      urgency: "low", impact_band: "moderate", effort_band: "xl",
      reach_users_per_quarter: 500, delivery_confidence: 0.5, value_confidence: 0.5,
    },
  },
  {
    request_id: "REQ-055",
    text: "Let finance teams schedule a recurring bulk data export of billing records to their data warehouse.",
    submitting_team: "customer_success",
    fields: {
      product_area: "data_export", persona: "finance_team", customer_segment: "enterprise",
      urgency: "medium", impact_band: "major", effort_band: "l",
      reach_users_per_quarter: 1300, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-056",
    text: "Add an in-app onboarding checklist for account admins so they finish workspace setup.",
    submitting_team: "customer_success",
    fields: {
      product_area: "onboarding", persona: "account_admin", customer_segment: "mid_market",
      urgency: "medium", impact_band: "moderate", effort_band: "s",
      reach_users_per_quarter: 5400, delivery_confidence: 1.0, value_confidence: 0.8,
    },
  },
  {
    request_id: "REQ-057",
    text: "Add an audit log in the admin console so account admins can see who changed what, for SOC 2.",
    submitting_team: "compliance",
    fields: {
      product_area: "access_security", persona: "account_admin", customer_segment: "enterprise",
      urgency: "high", impact_band: "major", effort_band: "m",
      reach_users_per_quarter: 1700, delivery_confidence: 0.8, value_confidence: 1.0,
      regulatory_flag: "regulatory",
    },
  },
  {
    request_id: "REQ-058",
    text: "Add saved search filters so support agents can re-run common account lookups in one click.",
    submitting_team: "support",
    fields: {
      product_area: "search", persona: "support_agent", customer_segment: "all",
      urgency: "low", impact_band: "minor", effort_band: "s",
      reach_users_per_quarter: 3900, delivery_confidence: 1.0, value_confidence: 0.5,
    },
  },
  {
    request_id: "REQ-059",
    text: "Let account admins white-label the onboarding emails with their own logo for end customers.",
    submitting_team: "sales",
    fields: {
      product_area: "onboarding", persona: "account_admin", customer_segment: "enterprise",
      urgency: "low", impact_band: "moderate", effort_band: "m",
      reach_users_per_quarter: 1000, delivery_confidence: 0.8, value_confidence: 0.8,
    },
  },
];

/** Convenience: a small triad of CSV-export near-dups for the intake-screen demo. */
export const DEMO_NEAR_DUP_PAIR = ["REQ-001", "REQ-002"];

/** Convenience: a known ambiguous request for the refusal demo. */
export const DEMO_AMBIGUOUS = "REQ-901";

/** Convenience: a known missing-fields request for the refusal demo. */
export const DEMO_REFUSE = "REQ-900";
