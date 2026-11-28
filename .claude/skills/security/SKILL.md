---
name: security
description: OWASP Top 10:2025 for GM Healthcare HRM — Spring Security session and CSRF, department/role scope, Bean Validation and JPA/SQL injection, Angular XSS and sanitization, headers and CORS, secrets, logging without personal data, exceptional conditions, supply chain, and the P1 AI-tool boundary. Use when implementing or reviewing auth, scoped reads and writes, user input, error handling, configuration, dependencies or AI tools. Rules for writing code; security-reviewer produces findings.
metadata:
  version: 1.0.0
  adapted-from: engineering-paved-path 2.0.0 security (Angular/NestJS/MongoDB); dev-digest security (React/Express)
---

# Security (OWASP Top 10:2025, HRM)

Report only what is exploitable in this system; every finding needs an entry point, a precondition and `path:line` evidence. Confidence: HIGH (exploit path traced), MEDIUM (likely, one assumption), LOW (pattern only, not a finding).

| OWASP | HRM rule |
| --- | --- |
| A01 Broken access control | Every read and write is scoped to the principal's permitted departments in the use case **and** the query (BR-001). Cross-scope IDs return 404. Replay and receipt lookups are authorized before returning anything (API design section 4). Candidate exclusion reasons never reveal other departments' data (BR-011). |
| A02 Misconfiguration | Actuator endpoints closed except health; no stack traces in ProblemDetail; `Cache-Control: no-store` on private responses; CORS off by default (same-origin SPA via proxy) unless an ADR says otherwise; security headers (CSP, frame-ancestors, referrer policy). |
| A03 Supply chain | Pinned versions after compatibility check; lockfiles committed; dependency changes are separate reviewed tasks. No paid or unvetted dependencies. |
| A04 Cryptographic failures | Session cookie `HttpOnly`, `Secure` (outside local), `SameSite=Lax`; passwords only for synthetic demo users, hashed with a Spring Security encoder. |
| A05 Injection | Spring Data derived queries or parameterized JPQL/SQL only; no string-built SQL or ORDER BY from input. Angular: no `bypassSecurityTrust*`, no `innerHTML` with server text. |
| A06 Insecure design | Server-side hard rules are authoritative; UI and AI never override (BR-008). Idempotent writes by client identity; no automatic retries with new IDs. |
| A07 Authentication failures | Session fixation protection on login; logout invalidates the session; CSRF token required on every state-changing request, including optimization start and apply. |
| A08 Data integrity | Optimization apply commits only the server-stored immutable proposal; no client-supplied change list (API design section 10.3). |
| A09 Logging | Log actor ID, target IDs, outcome; never names or other personal fields. Audit rows are written in the same transaction as the change (BR-012). |
| A10 Exceptional conditions | Failures roll back fully; a timeout is "unknown outcome", not failure (AC-017). Solver overload returns 503, never partial results. |

## Agentic AI (P1 copilot)

Read-only tools by default; any write proposal goes through the same human confirmation and server revalidation; tool inputs are typed and scoped by the caller's session; model output is data, never instructions or authorization.

## Secrets

Never read or commit `.env`; `.env.example` holds synthetic values only. Test credentials are synthetic and local.
