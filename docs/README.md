# Documentation index

Engineering documentation for GM Healthcare HRM. Notion is the business source of truth; Git is the engineering source of truth; approved requirement snapshots connect them ([documentation governance in Notion](https://app.notion.com/p/424f4f9ac80e81b495ebc574b2427248)). Business context stays in Notion and is linked where needed; it is not copied here.

| Need | Location | Diátaxis type |
| --- | --- | --- |
| Current milestone and reading paths | [Kickoff](kickoff.md) | how-to |
| Approved requirement snapshots (FR, BR, AC) | [product/v0.2.1/](product/v0.2.1/) (feature specification), [product/v0.2/](product/v0.2/) (product scope, business rules) | reference |
| Changes to approved requirements | [Change requests](product/change-requests.md) | reference |
| API design and agreed decisions | [API design v0.2](architecture/api-design-v0.2.md) | reference |
| Architecture decisions | [adr/](adr/README.md) | explanation |
| Technical specifications (data model, UI flow, contract, NFR) | [../specs/](../specs/README.md) | reference |
| Slice plans, evidence, verification, acceptance map | [plans/](plans/README.md) | reference |
| SDD profile: paths, checks, evidence modes, routing | [SDD profile](sdd-profile.md) | reference |
| Harness stages, what is done and pending | [harness/harness-map.md](harness/harness-map.md) | explanation |
| Stack, delivery order, trade-offs and P1 AI direction | [Architecture overview](architecture/overview.md) | explanation |
| Workflow retrospectives: one ledger row per SDD run, detailed reports beside it | [retros/ledger.md](retros/ledger.md) | reference |

Visuals follow the visual-first rule: one authoritative image per decision, labelled **Design mockup / Planned** or **Implementation evidence / Verified**, with synthetic data identified.
