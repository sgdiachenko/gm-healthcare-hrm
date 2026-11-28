# Engineering Insights — research and practices for the skill

Research base used when designing `engineering-insights` (English rendering of the original working copy, content unchanged). Goal: a skill that accumulates verified knowledge about the codebase across sessions. It is not a chat log and not a replacement for documentation, but a compact memory of engineering decisions, recurring errors and actionable conclusions. The main project instructions live in `AGENTS.md`.

## 1. Knowledge structure and quality criteria

**In each real module** use one agreed `INSIGHTS.md` (or an already adopted `LEARNINGS.md`) with seven sections:

1. **What Works** — decisions proven to work, and when they apply.
2. **What Doesn't Work** — failed approaches, anti-patterns and why.
3. **Codebase Patterns** — current architecture and code-organization conventions.
4. **Tool & Library Notes** — limits and quirks of dependencies, versions, SDKs, commands.
5. **Recurring Errors & Fixes** — symptom → cause → verified fix.
6. **Session Notes** — short dated summaries of substantive work only.
7. **Open Questions** — unresolved problems, hypotheses and what still needs checking.

Entry shape: **date → section → module context → concrete observation → what to do / avoid → evidence (file, test, PR or command)**. After reading an entry in a new session, the agent should know how to act without searching old conversations.

**Bad:** "Promises can be tricky", "Be careful with async".

**Good as an example of specificity:** "During bulk processing Promise.all() caused timeouts after 30 items; for that task Promise.allSettled() with batches of 10 was verified." The numbers and technologies are only an example from the article and must not be carried over as facts about a new product.

**Criterion:** if a conclusion is obvious from the code, trivial, unsupported or already recorded, do not add it.

Sources: MindStudio — Self-Learning AI Skill System; MindStudio — Learnings Loop for Claude Code Skills; evoleinik — Persistent Memory for AI Coding Agents.

## 2. Learning loop: when to read and write

**Before work:** determine the task scope, read the module's relevant `INSIGHTS.md` and apply verified rules. `AGENTS.md` needs short pointers to where insights live and when to read them. Do not preload all memory files.

**During work (capture as you go):** after a confirmed non-obvious conclusion, propose an entry in the right section. Do not conclude from a first failed attempt.

**After substantive work (wrap-up):** briefly review new decisions, recurring errors and open questions. If there is nothing valuable, write nothing. Thirty minutes can serve as a guide, not a hard rule.

**Before writing:** read the existing file, check duplicates and contradictions, show what will be added. Normal capture is **append-only**. Corrections of old entries and consolidation happen separately, after review.

**Loop check:** in a new session the agent must find and apply a previously recorded rule; a message such as "memory updated" is not enough.

Sources: MindStudio — Compounding Knowledge Loop; MindStudio — Self-Learning Claude Code Skill; evoleinik — Persistent Memory.

## 3. Creating and running the skill

The skill is named **`engineering-insights`** and is invoked manually as **`/engineering-insights`**. Gerund-form names are a recommendation, not a requirement. `SKILL.md` needs valid YAML frontmatter (`name`, `description`), clear positive and negative triggers, step-by-step behavior and short links to extra resources only when needed.

The skill must not:
- treat its own retelling as evidence;
- record secrets, personal data or unverified assumptions;
- create duplicates;
- rewrite earlier conclusions without approval;
- present automatic activation through `description` as guaranteed.

Test **manual invocation** first, then positive and negative activation cases. Add fixtures or scripts for checking only when they bring measurable value.

Sources: Anthropic — How we use skills; Anthropic — Skill authoring best practices; glebis — retrospective/SKILL.md.

**Useful parts of the retrospective skill:** separate modes for one session and several sessions, search for user corrections, candidate deduplication, confirmation before changing knowledge files. `engineering-insights` needs only the relevant part; automatic scanning of all JSONL sessions is not a requirement.

## 4. Hooks: a separate stage of harness development

`PostToolUse` fires after the matching tool call, for example `Bash`. It is **not** the end of work or of the session. `Stop` fires after the main agent finishes its response; `SessionEnd` fires when the session ends. These are different lifecycle events.

If capture is automated later with hooks, check the current event names, matcher, JSON format on stdin, recursion avoidance, writing only verified insights and handling of repeated runs. Even a hook does not guarantee content quality.

**No hooks at the start**: first a working skill, manual runs and verified results. Return to automation only after a separate design and tests.

Sources: Claude Code — Hooks reference; MindStudio — Compounding Knowledge Loop; MindStudio — Skills vs Hooks.

## 5. Keeping memory quality in a team

- Keep knowledge files in Git, review changes in PRs and assign an owner for consolidation.
- Periodically remove stale entries, merge duplicates and resolve contradictions **only after verification**.
- Separate lasting engineering decisions from short-lived session notes.
- When a file becomes too large or hard to search, split knowledge by real domains and modules. Articles mention guides of about 30 or 200+ entries; neither is a universal limit.
- Measure value in practice: fewer repeated explanations, the agent stops repeating the same mistake, no growth of useless context.

For more complex memory systems, scope-aware retrieval, deduplication, conflict detection and recording the reasons for decisions are useful principles (example: OMEGA). A separate MCP server or memory database is not required for this skill, and comparing products does not prove their effectiveness for this repository.

Further reading: MindStudio — Auto-Memory; MindStudio — Context Compounding; MindStudio — Code Scripts vs Markdown.

## 6. Expected result for a new repository

**Files:** `AGENTS.md` with minimal rules for reading and updating insights; `.claude/skills/engineering-insights/SKILL.md`; one `INSIGHTS.md` or `LEARNINGS.md` in each real module scope.

**Workflow:** user task → identify module → read relevant insights → work and evidence → candidate entry → dedupe and conflict check → append after verification → use in the next session.

**Acceptance:** the manual skill works; a valid insight is saved in the right scope; a duplicate is not added; a trivial observation is rejected; an old entry is not erased; a new session finds and correctly uses the knowledge.

## Source verification for this repository

Opened on 2026-11-28 through web fetches; statuses below are what was actually read. Claims marked "author's rule" are opinions, not measurements.

| Source | Status | What it contributed to the HRM skill |
| --- | --- | --- |
| MindStudio — Self-Learning AI Skill System (`/self-learning-ai-skill-system-learnings-md-wrap-up`) | opened fully | The seven sections; read before work; the Promise.all vs allSettled specificity example; signal-to-noise problem at "200+ entries"; split by domain. Its "post-session hook" uses `PostToolUse` on Bash, which is not session end. |
| MindStudio — Learnings Loop (`/how-to-build-learnings-loop-claude-code-skills`) | opened fully | "only append, or correct with a dated note"; test "Would a future Claude session meaningfully change behavior based on this?"; exclude general practices and what docs already say; consolidation when the file exceeds roughly 100 bullets (author's rule). |
| MindStudio — Compounding Knowledge Loop (`/compounding-knowledge-loop-claude-code`) | opened fully | Capture decisions with trade-offs and non-obvious solutions, skip routine edits; check duplicates and contradictions before writing. Mostly conceptual; its Stop-hook script is "a starting point". |
| MindStudio — Self-Learning Claude Code Skill (`/self-learning-claude-code-skill-learnings-md`) | opened fully | Entry fields Observation / Action / Confidence; do not add restated entries; archive past 80–100 lines (author's rule). Not adopted: "update even if nothing new was discovered". |
| MindStudio — Skills vs Hooks (`/claude-code-skills-vs-hooks-difference`) | opened fully | Hook catalog only; no learnings guidance. Treats Stop as session end, contradicted by the official reference. |
| MindStudio — Auto-Memory (`/what-is-claude-code-auto-memory`) | opened fully | Overview; do not save what the codebase already documents; review what gets added because a wrong entry propagates. |
| MindStudio — Context Compounding (`/claude-code-context-compounding-explained`) | opened fully | Overview; capture before `/clear`. Model names and prices are outdated. |
| MindStudio — Code Scripts vs Markdown (`/claude-code-skills-code-scripts-vs-markdown-instructions`) | opened fully | Scripts for deterministic checks, prose for judgment; no memory-specific guidance. |
| evoleinik — Persistent Memory for AI Coding Agents (dev.to) | opened fully | Write after the fix is confirmed; "Would this save 5+ minutes next time?"; exclude one-time issues and documented facts; merge duplicates; max 30 items and monthly review (author's rule). |
| Anthropic — How we use skills (claude.dev blog) | opened fully | Description is "when to trigger"; a gotchas section is the highest-signal content; progressive disclosure; "an append only text log" for memory; don't state the obvious. |
| Anthropic — Skill authoring best practices (platform docs) | opened fully | `name` ≤ 64 lowercase/digits/hyphens; `description` ≤ 1,024 chars, third person, what and when; body < 500 lines; references one level deep; gerund names recommended, noun phrases acceptable; build evaluations first. |
| glebis — retrospective/SKILL.md | opened fully (the file itself) | Gather candidates, drop overlaps with existing files, cap candidates, show exact proposed content and ask once before writing; user corrections are the highest signal. JSONL session scanning not adopted. |
| Claude Code — Hooks reference | opened partially (about 60% of the page; Stop, SubagentStop and SessionEnd details partly from a summary) | `PostToolUse` after each successful tool call; `Stop` per turn when Claude finishes responding; `SessionEnd` when the session terminates, with a 1.5-second budget; `stop_hook_active` guards against loops. Confirms no hook for capture yet. |
| OMEGA memory (GitHub README) | opened fully | Database design (hash and embedding dedup, TTL for session summaries); memory injected by hooks is labelled as data, not instructions. Not adopted: no MCP or database for this skill. |

Also compared: GM Vocabulary PR #4, `.claude/skills/engineering-insights/SKILL.md` and `apps/api/INSIGHTS.md` on `origin/harness/agents-md` (commit `9d548a6`): entry template Context / Finding / Evidence / Action, correction note under the old entry, check `AGENTS.md` and docs before adding, entries are drafts for human review, maintenance header in each `INSIGHTS.md`.

Sources disagree on size limits (30 items, 80–100 lines, about 100 bullets, 200+ entries); none is measured. HRM uses review triggers, not a fixed number.
