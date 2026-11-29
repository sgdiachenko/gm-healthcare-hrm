# Acceptance map

All 29 approved v0.2 acceptance criteria. Required mode copies the feature specification test level (U = unit/domain, M = mock can demonstrate UI, L = live backend required for authoritative proof); map it to the evidence modes in `docs/sdd-profile.md`. An `L` row is at most `partial` until `api-live` or `browser-live` evidence exists. Update a row when a slice closes.

| AC | Requirements | Required mode | Slice | Verdict | Mode reached | Owed check / owner |
| --- | --- | --- | --- | --- | --- | --- |
| AC-001 | FR-001,002,007; BR-001,004 | M UI / L authorization | — | not started | — | — |
| AC-002 | FR-003,006; BR-002,003 | U / M UI | — | not started | — | — |
| AC-003 | FR-003; BR-002 | U / L | foundation slice 1 (design only) | partial (design only) | static | unit + api-live: constraint rejects invalid insert / slice 3 + manual workflow |
| AC-004 | FR-004; BR-004–007,011 | U / M UI | — | not started | — | — |
| AC-005 | FR-004,005; BR-004 | U / L | — | not started | — | — |
| AC-006 | FR-004,005; BR-005 | U / L | — | not started | — | — |
| AC-007 | FR-004,005; BR-006,007 | U / L | foundation slice 1 (design only) | partial (design only) | static | unit + api-live overlap / manual workflow |
| AC-008 | FR-004,005; BR-007 | U / L | — | not started | — | — |
| AC-009 | FR-004,006; BR-007,010 | U / L | — | not started | — | — |
| AC-010 | FR-004,007; BR-001,011 | M UI / L privacy | — | not started | — | — |
| AC-011 | FR-005; BR-008 | M E2E | — | not started | — | — |
| AC-012 | FR-005,006; BR-003,008,009,012 | M E2E / L integration | — | not started | — | — |
| AC-013 | FR-005,007; BR-003,009,012 | M UI / L integration | foundation slice 1 (design only) | partial (design only) | static | api-live stale and full-shift 409 / manual workflow |
| AC-014 | FR-005; BR-003,009 | L concurrent DB test | foundation slice 1 (design only) | partial (design only) | static | api-live concurrent last slot / manual workflow |
| AC-015 | FR-005; BR-006,007,009 | L concurrent DB test | foundation slice 1 (design only) | partial (design only) | static | api-live concurrent (manual-only cases) / manual workflow; manual-vs-apply races / Timefold slice |
| AC-016 | FR-005,007; BR-008,009 | M UI / L integration | foundation slice 1 (design only) | partial (design only) | static | api-live replay / manual workflow |
| AC-017 | FR-005,007; BR-009,012 | M UI / L integration | foundation slice 1 (design only) | partial (design only) | static | api-live unknown outcome / manual workflow |
| AC-018 | FR-002,007; BR-001,008 | L security | foundation slice 1 (design only) | partial (design only) | static | api-live security (scope, concealment, CSRF incl. login CSRF, `no-store`) for manual operations, session and directory / manual workflow (login and logout: slice 3); start, apply, status, result incl. concealment across job states / Timefold slice |
| AC-019 | FR-003,006; BR-010 | U / L | foundation slice 1 (design only) | partial (design only) | static | unit + api-live DST and week boundaries / manual workflow |
| AC-020 | FR-007; BR-011,012 | M component/E2E | — | not started | — | — |
| AC-021 | FR-005,007; BR-012 | L integration | foundation slice 1 (design only) | partial (design only) | static | api-live audit atomicity / manual workflow; display-name-free snapshot and worker logs (SPEC-01 AC-364–AC-366, AC-344) / Timefold slice |
| AC-022 | FR-007; BR-001,009,012 | M UI / review | foundation slice 1 (design only) | partial (design only) | static | contract (mock disclosure, conformance) / slice 2; UI disclosure / manual workflow frontend |
| OPT-AC-01 | OPT-FR-01; BR-001,009 | API/auth tests | foundation slice 1 (design only) | partial (design only) | static | api-live start, scope, CSRF / Timefold slice |
| OPT-AC-02 | OPT-FR-01/02 | API + UI tests | foundation slice 1 (design only) | partial (design only) | static | api-live lifecycle, executor, timeouts / Timefold slice |
| OPT-AC-03 | OPT-FR-02; OPT-BR-01/02 | Timefold/domain tests | foundation slice 1 (design only) | partial (design only) | static | Timefold and domain tests / Timefold slice |
| OPT-AC-04 | OPT-FR-02/03; OPT-BR-02 | E2E | — | not started | — | — |
| OPT-AC-05 | OPT-FR-03; OPT-BR-01/02; BR-009 | live concurrent DB tests | foundation slice 1 (design only) | partial (design only) | static | api-live concurrent apply / Timefold slice |
| OPT-AC-06 | OPT-FR-03; OPT-BR-02; BR-001,009,012 | live DB/auth | foundation slice 1 (design only) | partial (design only) | static | api-live replay, auth, CSRF / Timefold slice |
| OPT-AC-07 | All OPT-FR/BR | contract, JUnit, Playwright, CI | foundation slice 1 (design only) | partial (design only) | static | contract and mock conformance / slice 2; live conformance per operation / slice that implements it (Timefold slice for the four optimization operations); DB concurrent integration (via OPT-AC-05, OPT-AC-06), JUnit/Timefold fixtures, Playwright, measured run / Timefold slice; CI gate / Timefold slice |
