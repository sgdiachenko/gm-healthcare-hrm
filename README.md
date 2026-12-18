# GM HWM

**GM Healthcare Workforce Management (GM HWM) is designed to turn an uncovered shift into an explainable, authorized staffing decision.** Managers see coverage gaps, eligible staff and exclusion reasons; confirming one assignment is rechecked by the server before it is saved. The current demo includes secure sign-in, the shift coverage screen, manual confirmation and controlled removal of an assignment on synthetic data. Optimization is not built.

Docker Compose is the only prerequisite; the first build downloads the application images and dependencies.

## Run and stop

From the repository root:

```sh
docker compose --profile demo up --build -d web-demo
```

Open <http://127.0.0.1:4200/sign-in>. The command starts the web app, API and isolated demo PostgreSQL database. To stop them:

```sh
docker compose --profile demo stop web-demo api-demo postgres-demo
```

The demo database persists between runs. Run the same `up` command to restart it.

## Sign in

All accounts are synthetic.

| Username | Password | Role | Department | Status |
| --- | --- | --- | --- | --- |
| `mara` | `demo-pass-2026` | Staffing Manager | ICU | Active |
| `sara` | `demo-pass-2026` | Staffing Manager | ICU | Active |
| `lena` | `demo-pass-2026` | Staffing Manager | Cardiology | Active |
| `noah` | `demo-pass-2026` | Staffing Manager | ICU and Cardiology | Active |
| `timo` | `demo-pass-2026` | Department Manager | ICU | Active |
| `ida` | `demo-pass-2026` | Staffing Manager | ICU | Disabled; tests the generic sign-in error |

## AI Engineering Harness

Run `/hrm-delivery <slice>` in Claude Code or `$hrm-delivery <slice>` in Codex. Resume an approved plan with `--from implement`. See [delivery rules](docs/harness/delivery.md) and the [SDD profile](docs/sdd-profile.md).

The harness gives each feature a structured path from requirements and an approved plan through implementation, automated checks, evaluation of AI-generated results and independent review. It aims to make AI-assisted development more **reliable**, **predictable** and **cost-effective**. Developers get repeatable steps; product, other team members and leadership can trace decisions, verified results and remaining gaps.

[AGENTS.md](AGENTS.md) gives agents the repository rules, while [INSIGHTS.md](INSIGHTS.md) keeps verified lessons. [Specs](specs/README.md) define slices, [plans and evidence](docs/plans/README.md) track delivery, [ADRs](docs/adr/README.md) explain technical decisions, and [evals](evals/README.md) check the harness itself.

## AI-TRACE-01 — Requirements Governance & Verification

AI-TRACE connects business requirements in Notion with engineering specifications, implementation and verification evidence in GitHub.

It automatically delivers an evidence-based Verification Report to business stakeholders before and after pull request merges.

**Business value:**

- Visibility into which requirements are supported by recorded verification evidence.
- Earlier identification of missing or outdated evidence.
- Clear separation between business approval, implementation and verification.
- Less manual reporting and coordination between business and engineering teams.

**Workflow**

Business Requirements → Engineering Specification → Implementation → Verification Evidence → GitHub Actions → Notion Verification Report

The mechanism is integrated with the HRM delivery workflow but is independent of Claude Code and requires no additional LLM calls for verification reporting.

**Status:** Implemented and validated in GitHub-hosted CI for the CR-006 pilot. Additional revision-freshness checks are deferred to the next product delivery slice.

[Implementation and validation evidence](docs/plans/2026-12-17-ai-trace-notion-read.evidence.md) · [Delivery workflow](docs/harness/delivery.md)

## About this project

GM HWM is a healthcare workforce management prototype designed to help hospital managers identify understaffed shifts, evaluate employee eligibility, and balance workforce coverage and planned workload. I designed and built this greenfield full-stack project from scratch as an end-to-end AI-native software engineering case study.

Starting with market research, competitor analysis, and German healthcare staffing practices, I established a structured product knowledge base in Notion covering business needs, domain constraints, product strategy, technical risks, architectural decisions, and competitive differentiation. Using Claude Code, I iteratively designed a responsive application, reusable UI components, and comprehensive interaction states. I established an OpenAPI-first architecture using Angular, TanStack Query, Spring Boot, and PostgreSQL.

I built a custom AI engineering harness integrating Context Engineering, Spec-Driven Development (SDD), specialized AI agents, reusable skills, workflow evaluation (Evals), independent architecture, security and code reviews, and automated quality gates. The agentic development workflow is aligned with the Notion product knowledge base and version-controlled engineering documentation, maintaining traceability from business discovery and requirements to implementation and verification.

The current demo uses synthetic data, secure authentication, and department-scoped access, and lets a Staffing Manager confirm an assignment, or remove one from a future shift, with the server rechecking before saving. Verification includes API contract, browser, and accessibility tests. Engineering workflow retrospectives drive continuous improvement of the AI harness. The product roadmap includes constraint-based schedule optimization and an AI-powered Shift Coverage Copilot featuring secure agentic workflows, explainable recommendations, controlled generative UI, and human-in-the-loop decision-making.

## Implemented

### Sign-in and session foundation

The Angular sign-in uses a live Spring Security session behind an HttpOnly, SameSite cookie. Login and logout require a CSRF token; failed credentials receive the same message whether the username is unknown, disabled or paired with a wrong password. The app restores a valid session, protects navigation, clears user-specific client state on sign-out and labels simulated mock mode. After a server session expires from inactivity, the next protected API request or page reload requires sign-in again; the open page does not redirect at the timeout itself. The backend applies each user's permitted departments to the shift coverage reads; the same scope and the Staffing Manager role apply to confirming an assignment. Authorization for optimization will come with those operations.

<img src="https://github.com/user-attachments/assets/6fdd3e17-8ff1-48ba-980f-f982e78418b4" alt="Desktop sign-in screen; the Sign in button stays grey until both fields are filled" width="600"> <img src="https://github.com/user-attachments/assets/9c12bb86-c0f9-4820-ad0a-f9332f25094c" alt="Mobile sign-in screen" width="200">

### Shift coverage

Open **Shift coverage** after signing in. A week shows each shift with its assigned and required staff and the gaps. Selecting a shift shows who is assigned, every candidate of the department with exclusion reasons and planned hours, and the team's hours for the week. Phones show an overview without candidates. A user sees only permitted departments; the server applies the scope and calculates eligibility, limits and rest. The limits are synthetic demo values, not legal compliance.

The demo opens the week of 30 November 2026. In a fresh demo database the ICU night shift of that day has 2 of 3 places filled. While the next week loads, the shown week stays on screen under a spinner.

<img src="https://github.com/user-attachments/assets/8fe9dc4d-4091-4d61-b2d9-973c631a4521" alt="Desktop shift coverage: the ICU week plan with three staffing gaps and the team's planned hours beside it, no shift selected" width="720">

<img src="https://github.com/user-attachments/assets/ba347fd5-2179-46d2-bc1c-200392a6d18a" alt="Desktop shift coverage: the Monday night shift selected, 2 of 3 places filled, with its two assigned nurses and one free slot" width="720">

<img src="https://github.com/user-attachments/assets/ddb71d18-5de2-413b-b6c2-2c896e034495" alt="Tablet shift coverage: Day view with the open gaps of the week" width="320"> <img src="https://github.com/user-attachments/assets/84a6684b-4f04-4d21-b12e-3c499ae57a02" alt="Phone shift coverage: read-only list of the week's shifts" width="200">

### Confirming an assignment

As `mara`, select the ICU night shift of 30 November and choose a candidate. The candidate's card opens with what confirming would change for the shift. **Review assignment** shows the full before and after for the shift, the employee's planned hours and the department's week. On **Confirm assignment** the server rechecks qualifications, availability, rest, workload and the current shift state before it saves the assignment with an audit record. If the shift changed in the meantime, the candidate is no longer eligible, the reply is lost or the request fails, the same window says what happened and what to do next; a retry never saves the assignment twice. Department Managers see the same screen read-only.

The demo database keeps a confirmed assignment, so the night shift then shows 3 of 3.

<img src="https://github.com/user-attachments/assets/bb2125b7-8b79-4a0e-b382-cb51f8af2c63" alt="Desktop shift coverage: the chosen candidate's card shows that the night shift would go from 2 of 3 to 3 of 3, with Clear choice and Review assignment" width="720">

<img src="https://github.com/user-attachments/assets/e9899c1a-722b-4220-b494-0b0dd2f75c50" alt="Review assignment window: shift, time and employee, then the before and after for the shift, the employee's week and the department's week, with Cancel and Confirm assignment" width="720">

### Removing an assignment

As `mara`, open a future shift and select a person in the **Assigned** tab. The card shows what removal would change for the shift. **Review removal** shows the full before and after for the shift, the employee's planned hours and the department's week, and requires one reason category: unavailable, mistaken assignment or other; no medical details are collected. On **Confirm removal** the server rechecks the shift version, the assignment and the manager's department, and that the shift has not started, then removes the assignment with an audit record in the same transaction. Coverage, the gap and planned hours refresh; the required headcount stays and no replacement is created. If the shift started, the assignment was already removed, the data changed or the outcome is unknown, the window says what happened and what to do next; nothing is changed by a rejected removal. Department Managers see the screen read-only.

<img src="https://github.com/user-attachments/assets/c38bb036-87b8-48f1-a233-4038bd7c9ce7" alt="Desktop shift coverage: David Wagner selected in the Assigned tab of the Monday night shift, the card shows the shift would go from 2 of 3 to 1 of 3, with Clear choice and Review removal" width="720">

<img src="https://github.com/user-attachments/assets/096a31b2-e5d3-4bd3-a7d5-dfb5a81177c9" alt="Review removal window: shift, time and employee, then the before and after for the shift, the employee's week and the department's week, the reason Mistaken assignment chosen, with Cancel and Confirm removal" width="400">

<img src="https://github.com/user-attachments/assets/1f1bfbb5-95e8-48b9-b74d-f9a2456305d6" alt="Desktop shift coverage after removal: the Monday night shift shows 1 of 3 with two gaps, the department coverage is 205 of 217 and a notification says David Wagner is removed" width="720">

### Contract and synthetic demo data

An executable OpenAPI contract generates the Angular client and contract-compatible mock, so frontend and backend work against the same API shapes. The demo database holds 108 synthetic employees across three departments, 96 of them in ICU, with planned demo weeks. No real employee data is used.

## Next

### Schedule optimization

Minimal Timefold optimization will seek proposals that reduce uncovered shifts while respecting the same hard staffing rules; some gaps may remain. Managers will compare a proposal with the current schedule and choose whether to apply it. The server will revalidate versions and constraints, record applied assignments, and never assign staff automatically.

## Behind the Product

GM HWM explores healthcare workforce management through product discovery, domain research, architecture design, UX engineering, and specification-driven development.

### Product Workspace

Business requirements, competitor analysis, product vision, architectural decisions, and delivery governance live in a [Notion workspace](https://app.notion.com/p/423f4f9ac80e81a9a371dd069264284a) (private).

![Product Workspace in Notion: quick navigation across product, engineering, AI and governance pages](https://github.com/user-attachments/assets/3bcd5165-ed21-48bd-a75c-5387b696a99a)

### Designing Beyond the Happy Path

Responsive interfaces, authorization boundaries, concurrent modifications, and recovery from uncertain operation outcomes are explored in [Claude Design mockups](https://claude.ai/artifact/FKKLZMhE1P3ktcAXFFYkey) (private). The design artifacts represent intended behavior; implemented capabilities and verification evidence are tracked separately.

![Designing beyond the happy path: assignment review, conflict recovery, unknown outcome and read-only access](https://github.com/user-attachments/assets/92ddc373-1c68-4db8-91ba-b8cbaa062070)

More: [engineering docs](docs/README.md).
