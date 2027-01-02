# Pocket Firm implementation milestones and review

**Chapter 14 · Version 1.0 · [milestone1 accepted and closed on 2026-12-29](milestone1-review.md)**

The [living specification](product-spec.md) defines intended behavior. This plan sequences it. Version 1.0 establishes the plan. Build acceptance is recorded separately.

## Function and data flow record for every implementation

Before closing each increment, link a versioned record from its milestone review. Use [2.3.3](reviews/2.3.3.md) as an example. Cover frontend, backend and test code. Check the inventory against the actual diff.

1. Identify the change by milestone and source revision. List every new function or method, including helpers and tests. Distinguish changed, extracted, moved and removed functions. For each existing function used in the changed path, describe where it is called and why it is reused.
2. Link source files and use searchable function names. Trace callers, callees, callbacks and entry points. Identify unwired code and test substitutes. Add a diagram when branches, asynchronous work or trust boundaries make the path harder to follow.
3. Trace inputs to outputs. Show which fields change, their types or units, what is omitted or defaulted, and why. Include a sanitized example, side effects, storage, failure paths and who consumes each result.
4. Link the checks that establish each behavior and flag unverified paths. Preserve the historical record when later increments change the design. Summarize the change and link the record in the owner handoff.

## Owner review for every backend change

Show the owner the dependency and data flow in the implementation report. Label each step **REAL** for code actually exercised, **SIMULATED** for test inputs or substitutes, or **UNTESTED** for paths skipped. Separate real processing from simulated data. Identify where data is stored, which external services were contacted and whether any charges occurred.

Provide a copyable PowerShell command from the repository root, the expected terminal output and the signals that indicate success or failure. Explain what the focused test verified and what remains unverified. Include a reproducible offline demonstration when useful. Keep any live or paid checks separate and state their requirements before running them.

Frontend changes receive direct visual and interaction review. For changes spanning both layers, provide both review paths.

### Review levels

| Level | When | Evidence for the owner |
|---|---|---|
| A. Component | Every submilestone | Run focused tests of the changed logic. Demonstrate a successful request and relevant failure cases, including what side effects were prevented. |
| B. Integration | Once components connect | Trace real internal data across boundaries. For persistent changes, provide a read-only inspection command and compare sanitized results before, after and following restart in an isolated workspace. |
| C. Live | Before milestone acceptance where external services apply | Identify the service, data sent and spending limit. Obtain required owner approval first. Verify each supported integration independently and reconcile usage with provider billing when available. Record any unresolved differences. |

### Failure scenarios, edge cases and stress testing

Include edge cases and stress testing in each backend failure review. Select cases relevant to the change and explain any exclusions.

- **Edge cases** — Exercise empty, malformed and duplicate inputs, values just below, at and above limits, and cancellation or interruption at critical points.
- **Stress tests** — Use bounded, reproducible workloads in isolation. Simulate external services by default. Test relevant bursts, concurrency, large payloads or sustained load. Define pass criteria before running and check recovery after the load stops.
- **Evidence** — Provide a terminal command, workload size, expected behavior, observed results and any untested limits. Check for lost or duplicated work, unexpected charges and resource exhaustion where applicable. Distinguish observed capacity from estimates.

### Security check at every review level

For each change, identify the relevant trust boundaries in the flow diagram. Report each applicable check as **PASS**, **FAIL** or **UNTESTED** with evidence and remaining risk. Explain exclusions. Distinguish code inspection from executed tests.

- Verify the backend enforces identity, company isolation, permissions and spending limits wherever applicable. Demonstrate that an unauthorized request is denied before it can read protected data, change state or trigger an external call.
- Check that credentials and restricted content stay out of unauthorized destinations, logs, error messages, terminal demonstrations and stored records. Use synthetic secrets for leakage checks.
- Exercise relevant invalid inputs, interrupted requests and retries. Check for unintended routing, elevated access, duplicate writes and duplicate charges.
- Before acceptance, review unresolved findings across the connected workflow. Block acceptance for known authorization bypasses, secret exposure or unauthorized spending. Record fixes and rerun the affected checks. Keep unverified live behavior visible.

## Release boundaries

The owner selected expansion with no fixed milestone count. This working sequence has **20 independently reviewable milestones**, including 10 through daily-use MVP. Decision references use the current sequence. Use ReviewPackage in the decision matrix for current numbering. Each milestone below can be accepted, revised or blocked separately. The exact split is revisable during owner review. One milestone is accepted. Controlled submilestones do not count as accepted releases.

Use the [delivery register](delivery-register.md) for dependencies and demonstrations, [decision matrix](decision-traceability.csv) for individual choices, [technology evaluations](technology-evaluations.md) for comparisons and [implementation gaps](implementation-gaps.md) for blockers. Follow the hybrid review workflow. Plan related stages together, carry forward approved decisions and batch unresolved or consequential changes. Preserve stage-level testing, security checks, documentation and revision history.

| Milestone | Independently demonstrated result | Depends on |
|---|---|---|
| 1 | Local bilingual office accepted | — |
| 2 | Employee conversations, authorized supplier comparison and guided setup | 1 |
| 3 | Searchable decisions and versioned evidence | 2 |
| 4 | Bounded context, initial specialization and learning candidates | 3 |
| 5 | Interactive hierarchy and safe branch transfers | 4 |
| 6 | Delegation, human actions and durable scheduling | 5 |
| 7 | Isolated parallel coding and non-code coordination | 6 |
| 8 | Independent verification and owner review of parallel results | 7 |
| 9 | Bounded unattended execution and incident recovery | 8 |
| 10 | Installable, restorable daily-use MVP | 9 |
| 11 | Custom office, workforce, qualifications and handover | 10 |
| 12 | Managed projects, meetings and archival | 11 |
| 13 | Editable governance, permissions and simulation | 12 |
| 14 | Knowledge ingestion, correction and forgetting | 13 |
| 15 | Academy and evidence-based owner understanding | 14 |
| 16 | Workstations and external tool integration | 15 |
| 17 | Personal assistant and owner handover | 16 |
| 18 | Sweyvi engineering, supply and inventory | 17 |
| 19 | Finance and controlled correspondence | 18 |
| 20 | Production release and recovery rehearsal | 19 |

Run product, infrastructure and verification work together for each capability. The MVP must support both a supplier decision and a software change. Defer optional automation or sophisticated hosting if necessary. Never defer the security, cost or failure checks required by enabled paths.

### Current implementation baseline

[2.4.1](reviews/2.4.1.md) shipped at c7d375c. [2.4.2](reviews/2.4.2.md) has controlled evidence. [2.4.3](reviews/2.4.3.md) shipped at 00c5bdb with owner approval of steering. Carry remaining bilingual checks into the next demonstration. Review [2.4.4 recovery](reviews/2.4.4.md) and [2.4.5 offline readiness](reviews/2.4.5.md) together. Controlled checks and the authorized two-route AC093 live trial passed. Further live trials require fresh explicit authorization.

**2.4.6** — All 19 choices recorded in [architecture decisions](architecture-decisions.md). [Controlled checks](reviews/2.4.6.md) passed. Owner accepted the transition to 2.5. Broader live validation remains deferred and requires separate approval.

[milestone2.1 through 2.2.1](milestone2-review.md) cover runtime storage, provider settings and local owner login. The adaptive company overview and 20 department themes are approved. The internal connector contract and manual key checks shipped in 2.3.1. The internal OpenRouter connector passed controlled tests in 2.3.2. Five direct text adapters passed controlled checks in 2.3.3. Employee selection, connection gates, red dots and model maximum handling passed controlled checks in 2.3.4. See [the readiness refinement](reviews/2.3.4-readiness.md). The [2.3.5 accounting review](reviews/2.3.5.md) passed controlled reservation, failure and recovery checks. The [2.3.6 integrated supplier comparison](reviews/2.3.6.md) passed controlled backend review, including role-specific request assembly and read-only restart inspection. Desktop execution and authorized live checks remain open. Live provider authentication is unverified. The guided office tour and Settings replay (U1, AC031) remain open for a later milestone2 increment once the controls they explain are available. Rulebook and Security controls will ship alongside their planned functionality. Dependencies express delivery order. Independent technical experiments may run earlier after implementation is authorized. No dependent release passes a failed prerequisite.

## Architecture references to evaluate

These are research references. No dependency or deployment change is approved. Keep the existing Rust and SQLite implementation as the baseline.

- **Company Database · milestones 3, 14 and 18.** Evaluate [NVIDIA Auto Ontology](https://github.com/NVIDIA/auto-ontology) for shared definitions, aliases, relationships and reviewed calculations. Start with a local example distinguishing quoted, ordered and received quantities. Trace the answer to authorized evidence, preserve conflicting definitions for review and measure indexing cost and retrieval accuracy. Revisit the full service only if it adds enough value to justify its operational footprint.
- **Work execution · milestones 2, 6 and 12.** Consult [LangGraph](https://github.com/langchain-ai/langgraph) for thread-scoped checkpoints, conditional transitions, parallel work and [approval interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts). Keep project milestones, acceptance criteria, deliverables and verification in Pocket Firm. Link many execution attempts to one task. Demonstrate that a restart during approval cannot repeat a paid call or external action, and that a completed run without verified evidence earns no milestone credit.

## Employee specialization within existing milestones

Planned work under [M1](product-spec.md#m1--create-and-customize), K1–K3, E8 and R2. Keep the current delivery order. No separate hiring wizard, specialization milestone or prerequisite before 2.3.6. Implement each part when its owning feature is built. See AC082–AC087 in the [review register](acceptance-register.csv).

| Existing work | What to implement and demonstrate |
|---|---|
| milestone2 · Controlled execution and report generation | When assembling requests, carry the saved department and role into the shared runtime. Resolve built-in guidance only for supported roles in the workflow. With the same model and supplier files, have Procurement prepare a comparison and QA check the evidence and missing terms. Inspect outgoing controlled requests separately from evaluating actual model quality. No per-hire inference. |
| milestone3 · Company knowledge | Supply authorized project evidence with source references. Show that a new employee identifies missing company information and cannot infer access from a title. |
| milestones 6–8 · Parallel work and verification | Use one harness for producing and reviewing work. Test independent review, isolation and unchanged budgets and permissions across strategies. |
| milestone11 · Employee customization and skills | Deliver Advanced overrides and reset, local custom-role matching, approved optional generation and reviewed starter collections. Compare guidance against Vanilla on representative tasks when introducing or materially revising a template. Record quality, revisions, latency and cost. Avoid a benchmark on every hire. |
| milestone12 · Project leadership | Add lead guidance and optional orchestration skills to managed assignments. Demonstrate a direct task, an authorized split and a denied delegation. Enforce authority in the runtime. |
| milestones 14–16 · Learning and integrations | Apply the existing significance filter to capability gaps. Reuse internal skills first. With authorized external access, propose and inspect candidates before activation. Preserve qualifications and permissions separately. |

## First usable release

### milestone1 · Inspect the office before expanding it

- Open a Windows development build offline in English and Korean. Start with five default departments and an empty roster. Exercise blank-company creation separately. Create and edit a real local employee profile without invoking a model. Confirm removal, preserve read-only history and verify desk reuse. Restart and verify the name, appearance, seating and department persist in SQLite.
- Compare the lobby and department view with the O1 reference at matched viewport, scale and camera. Show side-by-side views to explain design choices. Judge pixel-art coherence, legibility, navigable paths, discoverable controls, sidebar behavior, localization and real counts. Layout and art may depart creatively from the reference. Pixel matching is not an acceptance threshold. Use a separate layout test company to reproduce the reference population. Never seed the owner's company with demo history.
- Click a sign, return, select an employee mid-walk and inspect the sidebar. Verify only movement stops. Show unavailable capabilities honestly. Record the reference fingerprint, viewport, interaction recording and before/after restart evidence. Review the overall direction with the owner at milestone1.

### milestone2 · Produce a real, reviewable report

The [E7 reconciliation](architecture-reconciliation.md) maps A1–E6 to delivery gates. Under E7, split 2.4 into storage, controlled conversation, desktop interaction, recovery and authorized live evaluation. Follow with 2.5 assignment proposals, 2.6 supplier report, 2.7 funding controls and 2.8 tutorial and acceptance. Budget and authority checks precede every paid dispatch. AC089–AC094 supplement existing gates.

- Add OpenRouter as the default shared billing option alongside the two direct connectors. Verify GPT, Claude, Gemini, Grok and Meta Llama capabilities individually. Evaluate TypeSafe Jev for typed decisions separately. Keep the direct connector acceptance runs.
- In Settings, separate account recharge from model access to pooled credits. Test owner opt-in, exclusion during queued work, remaining-credit use, unconfirmed provider changes and purchase ceilings with controlled cases. Keep payments provider-managed. No automatic purchases are authorized for testing.
- Build at least two direct API connectors concurrently against one R1 contract. The initial engineering pair is OpenAI and Anthropic, subject to owner account availability. Test each separately with an owner-selected fixed model, protected credentials and a shared development spending cap. No subscription, automatic paid fallback, external messages or unrestricted tools. Missing credentials or funding block the live check.
- Create a Product employee and assign a comparison of two owner-approved, non-sensitive local supplier quotations. Require source references, totals, missing terms and a recommendation. Permit reads of just those inputs and writes to a selected output folder. Keep private project data out of test calls unless specifically authorized.
- Open the actual report outside Pocket Firm. Independently recalculate totals, trace claims to exact source passages and check that missing delivery terms remain unknown. Inspect input scope, provider, usage, cost or explicit billing uncertainty, and the evidence record. Reopen after restart without paying for regeneration.
- Before live work, run controlled negative tests that deny an unrelated file, reject an over-cap reservation before dispatch, interrupt a request and disconnect the provider. Show accurate state, outstanding charges and effective stop behavior. Complete setup, the gray spotlight tutorial, assignment, result and error flows in both languages. Repeat the live workflow on each connector after the controlled gates pass. A simulated result cannot close a missing live check.

### milestone3 · Correct what the company remembers

- Revise one quotation. Identify its previous version and affected conclusions, keep independent evidence, and mark the obsolete comparison stale. Request one targeted revision. Verify unaffected sections and earlier accepted versions remain accessible.
- Search the decision offline from the office, inspect the original instruction and rejected option, and trace the change through one trajectory. Confirm no model calls during ordinary navigation. Revoke access and repeat search, suggestions and context inspection without leaking protected metadata.
- Deliver a changed-section comparison, a source-to-result trace, a denied-access check and a saved acceptance against the exact file version.

### milestone4 · Context and employee skills

Reconstruct a long conversation from authorized evidence, compare role guidance against the same task without it and verify that imported skills stay inactive until reviewed. See [4.1 and 4.2](delivery-register.md).

### milestones 5–8 · Demonstrate parallel work without interference

Milestone5 prerequisite for lead redistribution · demonstrate the [interactive reporting tree](architecture-reconciliation.md#organization-checkpoint) and reviewed transfers under H1 and O8. AC095.

- Assign two registered employees independent tasks in separate browser contexts and background terminals against a controlled local site and disposable Git repository. Confirm distinct accounts, process ownership, worktrees, ports and downloads. Test competing writes and a denied out-of-scope operation. No personal desktop handover.
- Type and copy text on the host throughout the run. Verify no focus theft, keystroke injection or clipboard changes. Stop one session and check the other continues. Show the actual changes and test output. Introduce a failing check, reject completion, repair and have a different employee or owner verify the exact build independently.
- Supply runtime events, isolation checks, merge diff, resource measurements and failure/recovery evidence. A shared terminal, screenshots alone or the author's unsupported assurance cannot pass.

### milestones 9–10 · Decide whether to use it daily

- Install on a clean Windows environment. Decline optional dependencies. Complete enabled flows in English and Korean. Schedule an authorized local task, close the office and lock the screen. On return inspect completed work, costs and missed steps. Queue an outgoing draft and a purchase without sending or committing funds.
- Interrupt a task, restart and verify safe resumption, preservation of paused work and reconciliation of uncertain effects. Trigger a budget boundary and confirm no unauthorized expenditure. Demonstrate working stop controls and truthful failure reporting.
- Recover an encrypted backup to an isolated clean location with AI disconnected. Compare task, decision and artifact identities and file hashes. Report unavailable external files. Verify no credentials or expired grants are silently restored, no deleted records resurface and no external action replays. Open an independent export.
- Deliver installer, release notes, recovery rehearsal, limitations, measured resource and usage report and rollback instructions. Explicitly list unshipped features. The owner decides whether to use this build for bounded daily work.

## Follow-on delivery

| ID | Required demonstration and evidence |
|---|---|
| milestone11 | Build a nested Engineering organization from an editable template, share a lab, transfer an employee, expand a floor and undo changes. Show the appearance comparison, preserved reporting and access, skill validation, reserve and independent handover. |
| milestones 12–13 | Run direct and managed assignments, resolve a dependency in a meeting, intervene and stop work. Simulate a conflicting rule against history, test an expiring exception and verify escalation, time boundaries and protected owner recovery. Supply the decision trace and denied-action tests. |
| milestones 14–15 | Import authorized copies of overlapping conversation and SynapTrace history twice. Show deduplication, one accepted proposal, uncertainty, a corrected gap, affected documents, suppression after restore, memory costs and the offline handover report. |
| milestones 16–17 | Test supported native, MCP and graphical controls in isolated workspaces. Show takeover, failed cleanup quarantine, denied access and expiration of each personal handover. Record device and application compatibility. Validate an optional assistant separately or mark it unavailable. |
| milestones 18–19 | Reconcile meeting notes, a Git change and a physical measurement. Receive a partial shipment, calculate currency-aware margins and prepare a quote, purchase and follow-up. Verify separate approval boundaries and duplicate prevention using a controlled destination and transaction sandbox. No live purchases or real banking required. |
| milestone20 | Produce a clean installer, update and recovery rehearsal. Run the full applicable scenario register on the exact release build. Report all omissions, cost, performance and known issues. Confirm no regression against approved office baselines or financial, communication, isolation and recovery controls. |

## Work packages and owner checkpoints

These historical groups summarize the detailed register. Attach a short demonstration, exact commit, tests, remaining issues and next package after each. Review each applicable design choice with the owner before the next package. The five stops below group release decisions separately. Split reviews into individual demos so the owner can request changes to one outcome without reopening unrelated work.

| Stop | Packages | Decision |
|---|---|---|
| 1 · milestone1 | A. Windows shell and SQLite restart. B. Pixel office and navigation. C. Employee interaction and bilingual layout. | Owner accepted visual direction and local behavior on 2026-12-29. |
| 2 · milestone2 | A. Shared connector contract and controlled tests for both providers. B. Bounded live comparisons. C. Report, cost, restart and tutorial. | Authorize expanding controlled use beyond the trial. |
| 3 · milestones 3–8 | A. Search and revise a source. B. Isolate concurrent execution. C. Independently challenge and verify delivery. | Approve parallel work. |
| 4 · milestone10 | A. Clean installation. B. Away, stop and restart. C. Offline restore and export. | Decide whether to adopt the MVP for daily work. |
| 5 · milestones 11–20 | Give each milestone its own demo and evidence packet. Split each into build, negative checks and verified demonstration. | Review accumulated results and decide on release at milestone20. |

Milestones 11–19 have interim evidence reviews without routine blocking sign-off. Stop earlier for new authority, spending, sensitive data exposure, changed scope or a consequential unresolved risk. Keep personal handovers, purchase and communication approvals separate. Only explicitly optional items can move to a follow-up with a recorded reason and target.

## Branches and testing

Use a milestone branch such as milestone1. After each passing package, inspect the staged diff, automatically commit only reviewed project changes and push the branch to the configured project origin. Record the commit and verify remote status. Preserve local commits and report push failures. No automatic main merge, force push or release. Keep credentials, private data, raw evidence, local databases, .synaptrace and unrelated edits out of commits. Integrate through reviewed changes after required checks and any applicable owner stop.

Use offline fixtures and failure injection first. Then run the same acceptance checks on the exact build using approved real data in an isolated workspace. Start with read-only source copies in milestone2 and write only to the designated test output. Record source versions, allowed destinations, provider, costs and independently checked differences. Do not expose private material to a second provider without its own authorization. Keep irreversible transactions and external communications simulated unless specifically approved. Increase real-world scope only after the preceding checks pass.

Milestone2 has a **$5 USD** allocation within the cumulative ceiling. Expanding this allocation requires owner approval. Use targeted checks for each change.

The owner approved a cumulative **$25 USD** development testing ceiling across all milestones, providers, retries and paid tests. The allowance does not reset. It is separate from A8 and gives no permission to purchase services. Reserve before dispatch, reconcile after each attempt, pause on uncertain cost or insufficient balance and require owner approval for increases. Unfunded or unavailable live tests stay blocked while offline work continues.

## Coverage and review rules

Use the [acceptance scenarios](product-spec.md#acceptance-scenarios) as the regression register. The [review checklist](acceptance-register.csv) assigns each existing scenario to its first full review. M1–M5 in the specification designate employee requirements. Record the exact build, evidence path and reviewer when running each case. Add new cases with fresh IDs as scope changes. Split multi-part scenarios into observable checks. Earlier milestones must enforce every safeguard relevant to what they enable. For example, milestone2 needs the budget gate even though wider financial workflows arrive in milestone19. Keep later capabilities disabled until verified.

- **Before work** freeze scope, prerequisite build, required and optional checks, reviewer, any measured thresholds, preservation constraints and permitted spending. Run feasibility checks before depending on platform-specific behavior. Preserve baselines when requirements change.
- **At submission** provide a launchable build or artifact, exact commit and build identifier, reproduction steps, expected and observed results, evidence links, bilingual screenshots where relevant, known defects, cost, changes since last review and recovery instructions. Keep credentials, private conversations and test copies out of the repository.
- **At verification** run deterministic checks first and require independent inspection of consequential outcomes. Clearly label live, controlled and simulated evidence. Record pass, fail, blocked or untested for each check. Missing evidence leaves the check open. A failing or blocked mandatory check prevents acceptance.
- **At owner checkpoints** offer Accept, Accept with optional follow-up, Request revision, Reject or Defer. Pause dependent work until the owner releases the checkpoint. After verification advance to the next decision review. Any unresolved consequential issue still escalates. Milestone approval never grants permission to spend beyond a cap, send, purchase or publish.
- **On revision** record the failing criterion, expected change and what must remain unchanged. Retest the fix and affected dependencies on the replacement build. Reopen prior acceptance if a regression invalidates it. Keep the previous recoverable build.
- **Progress** report accepted milestones out of ten through milestone10 and twenty overall. These counts express scope, not elapsed effort. Use E7 weights only when defined before work. Record actual effort at milestone1 and milestone2 before forecasting dates.

Mobile delivery, hosted coordination, distributed execution and broader platform support remain future work. Keep platform boundaries testable. Local model support follows hosted API validation. No roadmap item authorizes implementation or paid usage by itself.

## UI workflow for every milestone

Apply the [Pocket Firm interface standard](ui-standard.md) before implementing or changing a page. Record the applicable layout, intentional exceptions and manual visual review in the milestone notes. Fix accidental deviations before accepting the change.

## Milestone2.3 · Review gates

Whenever the owner asks to move on to the next milestone or increment, first commit and push the reviewed outgoing work and verify branch sync. If it is already pushed, report the existing commit. Leave unrelated edits untouched.

Each increment requires focused tests and recorded results before its own commit and push. Use controlled responses first. Live metadata checks require explicit permission. Paid testing waits for enforced budgets, permissions and owner authorization.

| Increment | Scope | Required check |
|---|---|---|
| 2.3.1 | Internal contract and manual key entry | Masked paste, failure preserves old key, vault restart, fixed profiles and cancellation |
| 2.3.2 | OpenRouter first, default shared connection | Controlled catalog, streaming, usage, credit errors and routing restrictions |
| 2.3.3 | Direct connectors, starting with OpenAI and Anthropic | Run AC079 separately from OpenRouter, verify each additional adapter independently |
| 2.3.4 | Employee defaults, optional unconfigured hires, explicit overrides and supported advanced controls | Persist profiles, retain active runs, deny silent substitution |
| 2.3.5 | Accounting and failures | Verify retry attribution, unknown charges, cancellation and interruption |
| 2.3.6 | Integrated controlled execution | Test the full offline workflow before live gates |

Direct connections remain owner-selectable. Never import credentials automatically. Manual entry is the approved workflow.
