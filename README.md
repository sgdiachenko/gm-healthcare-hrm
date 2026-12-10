# GM HWM

**GM Healthcare Workforce Management (GM HWM) is designed to turn an uncovered shift into an explainable, authorized staffing decision.** Managers see coverage gaps, eligible staff and exclusion reasons; confirming one assignment is rechecked by the server before it is saved. The current demo includes secure sign-in, the shift coverage screen and manual confirmation on synthetic data. Optimization is not built.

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

The Angular sign-in uses a live Spring Security session behind an HttpOnly, SameSite cookie. Login and logout require a CSRF token; failed credentials receive the same message whether the username is unknown, disabled or paired with a wrong password. The app restores a valid session, protects navigation, clears user-specific client state on sign-out and labels simulated mock mode. After a server session expires from inactivity, the next protected API request or page reload requires sign-in again; the open page does not redirect at the timeout itself. The backend applies each user's permitted departments to the shift coverage reads; the same scope and the Staffing Manager role apply to confirming an assignment. Authorization for optimization will come with those operations.

<img src="https://github.com/user-attachments/assets/6fdd3e17-8ff1-48ba-980f-f982e78418b4" alt="Desktop sign-in screen; the Sign in button stays grey until both fields are filled" width="600"> <img src="https://github.com/user-attachments/assets/9c12bb86-c0f9-4820-ad0a-f9332f25094c" alt="Mobile sign-in screen" width="200">

### Shift coverage (read only)

Open **Shift coverage** after signing in. A week shows each shift with its assigned and required staff and the gaps. Selecting a shift shows who is assigned, every candidate of the department with exclusion reasons and planned hours, and the team's hours for the week. Phones show an overview without candidates. A user sees only permitted departments; the server applies the scope and calculates eligibility, limits and rest. The limits are synthetic demo values, not legal compliance.

The demo opens the week of 30 November 2026. As `mara`, the ICU night shift of that day has 2 of 3 places filled. While the next week loads, the shown week stays on screen under a spinner.

<img src="https://github.com/user-attachments/assets/4bc93e6a-cfc7-4083-a4c4-a59526bdce06" alt="Desktop shift coverage: week plan with the ICU night shift selected and its eligible candidates in the side panel" width="720">

<img src="https://github.com/user-attachments/assets/ddb71d18-5de2-413b-b6c2-2c896e034495" alt="Tablet shift coverage: Day view with the open gaps of the week" width="320"> <img src="https://github.com/user-attachments/assets/84a6684b-4f04-4d21-b12e-3c499ae57a02" alt="Phone shift coverage: read-only list of the week's shifts" width="200">

### Contract and synthetic demo data

An executable OpenAPI contract generates the Angular client and contract-compatible mock, so frontend and backend work against the same API shapes. The demo database holds 108 synthetic employees across three departments, 96 of them in ICU, with planned demo weeks. No real employee data is used.

## Next

### Confirming an assignment

A Staffing Manager chooses one candidate, reviews what changes and confirms it, within permitted departments. The server rechecks qualifications, availability, rest, workload and the current shift state before it saves the assignment with an audit record. A conflict, a lost reply or a failure is explained in the same window. The image is an earlier **design draft**, not a screenshot of the running feature.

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
