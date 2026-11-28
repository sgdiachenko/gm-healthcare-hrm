# Layer map and allowed imports

| From \ To | web | application | domain | persistence | other module `api` | Spring/JPA | Timefold |
| --- | --- | --- | --- | --- | --- | --- | --- |
| web | ✔ | ✔ | ✔ (value types) | ✖ | ✖ | ✔ (web only) | ✖ |
| application | ✖ | ✔ | ✔ | ✔ (repositories) | ✔ | ✔ (`@Transactional`, security) | ✖ (except `optimization`) |
| domain | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ | ✖ |
| persistence | ✖ | ✖ | ✔ | ✔ | ✖ | ✔ | ✖ |

Example package layout (confirm at scaffold):

```
services/core-api/src/main/java/<root>/scheduling/
  api/            ConfirmAssignmentUseCase, AssignmentReceipt, CandidateView
  web/            ShiftAssignmentController (implements generated interface)
  application/    ConfirmAssignmentHandler (@Transactional)
  domain/         EligibilityPolicy, HalfOpenInterval, BerlinWeek, RestRule, WeeklyLimitRule
  persistence/    ShiftEntity, AssignmentEntity, ShiftRepository (FOR UPDATE queries)
```

Enforcement options to decide in the foundation ADR: ArchUnit layered-architecture rules per module, or Spring Modulith module verification plus ArchUnit for the domain-purity rule.
