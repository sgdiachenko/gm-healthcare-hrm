# GM HWM

**GM Healthcare Workforce Management (GM HWM) is designed to turn an uncovered shift into an explainable, authorized staffing decision.** Managers will see eligible staff and exclusion reasons, then explicitly confirm an assignment that the server rechecks. The current demo includes secure sign-in and synthetic scheduling data; the staffing workflow and optimization are next.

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

## Implemented

### Sign-in and session foundation

The Angular sign-in uses a live Spring Security session behind an HttpOnly, SameSite cookie. Login and logout require a CSRF token; failed credentials receive the same message whether the username is unknown, disabled or paired with a wrong password. The app restores a valid session, protects navigation, clears user-specific client state on sign-out and labels simulated mock mode. After a server session expires from inactivity, the next protected API request or page reload requires sign-in again; the open page does not redirect at the timeout itself. The backend already stores each user's role and permitted departments, but authorization for scheduling operations will be completed with those operations in the next slice.

<img src="https://github.com/user-attachments/assets/f813c76e-eaae-46f6-876f-7b9d9e16c8c2" alt="Desktop sign-in screen in live API mode" width="600"> <img src="https://github.com/user-attachments/assets/e29d3969-c99c-47da-bd0a-237e026c4a3b" alt="Mobile sign-in screen in live API mode" width="200">

### Contract and synthetic demo data

An executable OpenAPI contract generates the Angular client and contract-compatible mock, so frontend and backend work against the same API shapes. PostgreSQL already contains 20 synthetic employees across three departments, plus initial ICU shifts and assignments. These records make the upcoming staffing workflow testable without real employee data; the scheduling screens and API operations are still pending.

## Next

### Manual shift coverage

A staffing manager will see a week's coverage gaps, compare eligible employees and exclusion reasons, review projected hours and explicitly confirm one assignment. The server will recheck qualifications, availability, rest, workload and current shift state before saving. Access will combine role and department scope: an ICU Department Manager can view only permitted ICU data, while a Staffing Manager can confirm assignments only within their permitted departments. The image is a **design draft**, not a running feature.

<img src="https://github.com/user-attachments/assets/295c4c17-ccab-4972-bd92-5a76cce4a88a" alt="Planned shift coverage workspace design draft" width="720">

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
