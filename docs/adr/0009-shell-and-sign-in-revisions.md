# 0009. Shell and sign-in revisions

Status: Proposed · Date: 2026-12-05 · Deciders: owner
Requirements: FR-007, AC-001, AC-022 · Sources: [SPEC-03](../../specs/2026-12-02-application-shell.md) R1–R3; [SPEC-02](../../specs/2026-11-30-authentication-sign-in.md) R1, R2
Supersedes in part: [ADR-0007](0007-authenticated-app-shell.md), the "Narrow-viewport advisory" and "Header-only shell now" bullets. The rest of ADR-0007 stands.

## Context

The shift coverage screen is designed for every width from a phone up, so advice to use a larger screen became wrong. The design freeze of 2026-12-03 and the owner decisions of 2026-12-04 and 2026-12-05 also changed the header and set app-wide layout values.

## Decision

- **No viewport advisory.** The shell and sign-in show no screen-size guidance, and the dismissal key is no longer used (SPEC-03 R1, SPEC-02 R1).
- **App-wide layout values.** Layout rules key only to widths 600, 1024 and 1280 and height 700. Authenticated routes use the 12/16, 14/20, 16/24 and 20/28 type scale and controls of 40 px below 600 and 32 px from 600; sign-in keeps its own control sizes and brand lockup (SPEC-03 R2, SPEC-02 R2).
- **Header.** 48 px from 600 and 56 px below. An initials avatar replaces the visible identity below 600, with the name and role in its accessible name; Sign out is icon-only below 1024 with the accessible name "Sign out" (SPEC-03 R2, R3). The page title stays the single `h1`.
- **Focus on navigation.** A change of query parameters only keeps focus where it is (SPEC-03-AC-53).

## Consequences

- A style test rejects other breakpoints, Tailwind theme defaults included.
- A new screen inherits these values; another breakpoint needs a spec revision.
- The sign-in contrast accepted for 1920 px in the shell slice now passes; new layouts need their own contrast check.

## Alternatives considered

- **Keep a dismissible advisory.** It would contradict the supported phone and tablet layouts.
- **Per-screen breakpoints.** Screens would reflow at different widths under one header.

## Verification

`unit`: breakpoint style test, shell focus and identity. `browser-mock`: header sizes, controls, type pairs, phone header, sign-in layouts. `manual`: the owner's visual review.
