# Kickoff

**Current milestone:** foundation planning. The approved v0.2 baseline (10 FR, 14 BR, 29 AC, 15 designed API operations) and the AI harness are in place; no application code exists yet. Run every slice through `/hrm-delivery`. Stack and architecture decisions: [Architecture overview](architecture/overview.md).

## Goal and delivery order

The main demo is one credible end-to-end shift coverage workflow. A staffing manager sees a gap, inspects eligible employees and exclusion reasons, confirms one assignment, and sees coverage and planned workload refresh. Support loading, empty, error, stale and unknown-outcome flows. Backend checks include department scope, qualification, availability/absence, half-open intervals, elapsed rest and workload across Berlin calendar boundaries. The 11-hour and 40-hour values are configurable synthetic policy defaults.

At foundation intake, start with section 11 of the [API design](architecture/api-design-v0.2.md) and the [SDD profile](sdd-profile.md). Confirm the approved v0.2 baseline of 10 FR, 14 BR, 29 AC and 15 designed API operations using targeted searches. Read the relevant approved requirement rows before proposing contract or behavior changes.

1. Review the conceptual model and persistence boundary. Check lock ordering and the state covered by revisions/fingerprints before deciding tables or migrations. Produce focused ADRs for contract-first delivery, transactional scheduling consistency and async optimization.
2. Author and validate `contracts/openapi.yaml` for all 15 operations. Validate examples, errors and security. Prove that the Angular client can be generated and compiled. Plan mock/live conformance from the same contract.
3. Put shared types, fixtures and checks in place, then deliver the manual workflow. Prefer a live Spring Boot/PostgreSQL path when feasible. A contract-compatible mock keeps frontend work moving if the backend is timeboxed. Capture mode-specific evidence.
4. Deliver minimal Timefold Solver Community Edition inside Spring Boot. One department and Berlin week, existing assignments fixed, bounded solve, immutable proposal and explicit versioned apply. Verify atomic commit/audit, replay, stale context and conflicts with manual assignment on the live path. Use synthetic target data of 20 employees, 3 departments, 7 days.
5. Use the working flow for a short English walkthrough, backed by checks. Keep P1 work behind the P0 delivery sequence. See [Architecture overview](architecture/overview.md#ai-in-the-product-p1-after-verified-p0) for the read-first copilot and approved UI catalog direction.

## Read by task

| Task | Start with |
| --- | --- |
| Foundation and OpenAPI | API design sections 2–5, 7, 10.2–10.6 and 11. Open the relevant business rules, acceptance rows and architecture details as decisions come up. |
| Manual shift coverage | FR-001–007, BR-001–012, AC-001–022 and the associated contract operations. |
| Timefold optimization | OPT-FR, OPT-BR and OPT-AC rows, shared hard constraints, API design sections 10–11 and affected transactions. |
| AI harness | [SDD profile](sdd-profile.md), [harness map](harness/harness-map.md), the agent or skill registry and `evals/README.md`. Give each reviewer the relevant paths, IDs and evidence. |
| P1 and later | [Architecture overview](architecture/overview.md) for the AI direction; business context, discovery and visuals are in the Notion pages it links. Load them for the task that needs them. |
