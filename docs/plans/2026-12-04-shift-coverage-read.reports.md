# Reports: Shift coverage, read side

Verbatim hand-backs of the independent verifier and reviewers.

## plan-verifier · round 1 · 2026-12-05

> Verdict: PARTIAL (round 1 of at most 2). The report is at /Users/sdiachenko/web-dev/projects/gm-healthcare-hrm/docs/plans/2026-12-04-shift-coverage-read.verification.md. I ran no commands, and no plan-to-baseline conflict was found.
>
> The api-live claims for scope, concealment, single-state read and the seed rules are supported by named assertions, except one sub-case of SPEC-01-AC-390.
>
> Open rows:
> - S16 unmet. The S16 record does not show the done condition: some captures were not viewed, FD-1 to FD-10 are recorded only for FD-2 and FD-8, and owner acceptance of the manual IDs is not recorded.
> - S18 unmet (in progress). Reviews, pr-self-review, hosted CI for 085fe89 (also none recorded for a234c9a), the ac-map update (docs/plans/ac-map.md rows 8-26 are stale) and Notion impact are owed.
> - Not verified: SPEC-04-AC-247, SPEC-04 NFR-6, SPEC-03-AC-63, SPEC-03-AC-37. No images were supplied.
> - SPEC-04-AC-122 partial: no unit assertion of history replacement on a user selection change.
> - SPEC-04-AC-171 partial: no test of the calendar-header role and qualification pair.
> - SPEC-04 NFR-4 partial: day buttons and retry are not driven by keyboard.
> - SPEC-04-AC-321 and the NFR-9 compose measurement partial (non-blocking): measured on Testcontainers only.
> - SPEC-01-AC-390 partial: no temporary-failure case for the caller snapshot on a POST with a valid CSRF token.
> - SPEC-02-AC-40 and AC-42 partial: the session-retry paths (200 and 401) have no live assertion.
> - SPEC-02-AC-45 partial: the CSRF_INVALID, network, 500 and 503 sign-in failures are not asserted.
> - SPEC-03-AC-60 and AC-69 partial: the accessible name is asserted for the role only, not the display name.
>
> Also in the report:
> - Unplanned work: the V006 seed, spec revisions made during implementation, and UI additions. SPEC-04-AC-366 is missing from the plan's scope; SPEC-01 IDs 92, 489, 490 and 500 in the plan have been replaced.
> - Technical-spec conflict (not a baseline row): specs/2026-11-28-data-model.md:1549 still says READ COMMITTED, while plan D4 and the code use REPEATABLE READ.
>
> Limits: I sampled browser assertion bodies and relied on the named-ID gate and check #85 for the rest. The changed-file list comes from the brief because I could not compute a diff. The "Not checked" section of the report lists the remaining gaps.
