# Layer map and allowed imports

| From \ To | web | application | domain | persistence | other module `api` | Spring/JPA | Timefold |
| --- | --- | --- | --- | --- | --- | --- | --- |
| web | ✔ | ✔ | ✔ (value types) | ✖ | ✖ | ✔ (web only) | ✖ |
| application | ✖ | ✔ | ✔ | ✔ (repositories) | ✔ | ✔ (`@Transactional`, security) | ✖ (except `optimization`) |
| domain | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| persistence | ✖ | ✖ | ✔ | ✔ | ✖ | ✔ | ✖ |

Example package layout (confirm at scaffold):

```
services/core-api/src/main/java/<root>/shared/time/   HalfOpenInterval, BerlinWeek
services/core-api/src/main/java/<root>/scheduling/
  api/            ConfirmAssignmentUseCase, AssignmentReceipt, CandidateView
  web/            ShiftAssignmentController (generated interface or conformance-tested; ADR-0004)
  application/    ConfirmAssignmentBoundary (no transaction: calls the handler, re-reads by identity in a new transaction after a failure, returns a typed outcome)
                  ConfirmAssignmentHandler (@Transactional, separate bean so the boundary's call goes through the proxy)
  domain/         EligibilityPolicy, RestRule, WeeklyLimitRule
  persistence/    ShiftEntity, AssignmentEntity, ShiftRepository (FOR NO KEY UPDATE locking queries)
```

Enforcement options to decide in the foundation ADR: ArchUnit layered-architecture rules per module, or Spring Modulith module verification plus ArchUnit for the domain-purity rule.
