# Implementation and owner review register

Read with the [roadmap](implementation-roadmap.md), [decision matrix](decision-traceability.csv), [technology evaluations](technology-evaluations.md), [gap report](implementation-gaps.md) and [acceptance cases](acceptance-register.csv). The sequence is proposed under the owner's expansion decision. Each milestone has its own exit demonstration. Use at most three numeric components. Track smaller steps as named checks within their package. The first two rows summarize historical work. Existing reviews preserve the original subdivisions.

## Hybrid review workflow · owner choice C

Plan at the two-number level (2.4, 2.5, 2.6). Group related stages and keep three-number IDs for implementation, evidence and rollback. Commit and push completed stages at transitions. Schedule owner reviews around meaningful demonstrations. The owner can reopen any decision or request a separate review at any time.

1. Select the package and include its prerequisites, affected architecture rows, relevant specification clauses, existing owner exceptions, unresolved gaps and technology evaluations. Earlier applicable safety constraints always apply. ReviewPackage identifies a primary discussion point, never permission to postpone a safeguard. ReviewTiming wins if earlier. Bring forward any decision whose effects appear earlier.
2. Carry forward approved decisions. Present consequential changes, conflicts and unresolved choices together with stable IDs, previous reasoning, evidence, alternatives, tradeoffs, recommendations, costs and affected tests. Ask for explicit decisions on those items. Workflow approval does not approve outstanding design choices.
3. Record each reply separately in the architecture log and OwnerReview column. On revision, append a dated replacement with rationale, affected packages, changed tests and invalidated evidence. Link it in ReplacementOrReason. On deferral record the trigger and safe interim behavior. Block dependent implementation for unresolved prerequisites. Preserve earlier versions and record reversals.
4. Before code, provide the exact functions and data contracts, migrations and rollback, UI states and language coverage, AI calls and limits, authority and failure boundaries, targeted tests and personal review steps. Mark genuinely irrelevant fields explicitly. Separate authorizations for money, external effects and installations still apply.
5. After code, attach the [backend and UI evidence](implementation-roadmap.md#owner-review-for-every-backend-change) and update acceptance results on the tested revision. Record real, simulated and untested stages, terminal demonstration, security, failures, edges and bounded stress. Owner review of implementation remains separate from deciding the design. Commit and push reviewed work at transitions.

The matrix preserves 472 individually addressable entries. A2 uses G1–G3. A5.A.A1 is the first numbered item in A5.A. Cont identifies the continuity follow-up. The source line identifies the original text at this checkpoint. Keep the ID stable when lines move. Academy and B3.J follow-up prose are additional requirements for 4.1, 15.1 and 6.1. B5 defaults were ratified by E7.D. E7.C limits E4.L. A related case is a starting point for review. It cannot certify every linked row. Add a dedicated case before implementation if the existing observation is insufficient.

## Packages and exit evidence

| Package | Deliverable | Requires | Demonstration | Related AC numbers |
|---|---|---|---|---|
| 1 | Office baseline | — | Reopen a bilingual office and inspect retained employee identity. Accepted historical build. | 006 078 |
| 2.1–2.3.6 | Runtime and providers | 1 | Preserve employee model selection, direct and pooled adapter contracts, spend limits and scoped offline report evidence. | 008 023 079 080 082 088 |
| 2.4.1 | Turn storage | 2.3.6 | Migrate and reopen mixed histories. Deduplicate submissions without assignments. Committed c7d375c. | 089 |
| 2.4.2 | Controlled round trip | 2.4.1 | Inspect two replies and two settled attempts after reopen. Synthetic transport only. Working tree review pending. | 090 |
| 2.4.3 | Desktop integration | 2.4.2 | Agree on local history versus inference. Use one request key per send. Read back speaker, state, omitted context and failure. Deny stale company and never send twice. Review the shared bilingual composer, reconnect notice, history, partial rendering where supported, file warnings and independent employee navigation with controlled transport clearly identified. | 091 |
| 2.4.4 | Stop and recovery | 2.4.3 | Interrupt at reservation, dispatch, partial reply and save. Switch company, restart, disconnect and reconcile without automatic replay. | 092 022 062 |
| 2.4.5 | Live readiness and authorized chat trial | 2.4.4 | Demonstrate first ledger setup versus missing ledger denial, approved route, real pricing bounds, maximum exposure and refusal when unknown. No paid call. Only after readiness passes and separate approval is recorded proceed to the trial. Owner selects harmless text, route and cap. Inspect each initial live connector independently and reconcile receipt or leave evidence open. | 093 080 |
| 2.4.6 | Normal live employee chat | 2.4.5 | [Controlled checks passed](reviews/2.4.6.md). Owner accepted the transition. Broader live validation deferred. | 096 |
| 2.5 | Conversation to plan | 2.4.6 | Render a proposal with links, edit and approve a capped draft. Reject expired evidence. Discussion alone creates no assignment or classifier call. | 042 |
| 2.6 | Supplier comparison | 2.5 + 2.4.4 | Compare two scoped quotes, deny a third file, independently recompute totals, inspect unknowns, open report and reopen without regeneration. | 009 022 062 082 088 |
| 2.7 | Funding controls | 2.3.5 | Distinguish account funding from route eligibility. Simulate opt-in changes, queued work, stale balances and purchase caps without payments. | 094 |
| 2.8 | First useful workflow | 2.4.5 + 2.6 + 2.7 | Replay spotlight tutorial in both languages. Complete supplier workflow on every initial approved route and verify receipts. Owner releases next stage. | 031 081 |
| 3.1 | Evidence and lineage | 2.8 | Capture instructions and decisions without inference. Revise one quote and invalidate only dependent conclusions. | 010 024 052 |
| 3.2 | Search and correction | 3.1 | Find the original offline, compare versions, revoke access and show no metadata leaks. Preserve exact accepted versions. | 053 060 083 |
| 4.1 | Context and memory | 3.2 | Exercise near-limit compaction and reconstruction against originals. Preserve unresolved decisions and access filters. Show Academy candidates separately from proven understanding. | 052 053 055 |
| 4.2 | Role and skill baseline | 4.1 | Compare vanilla and role guidance on identical tasks. Import a skill inactive, require owner review, and prove no permission gain. | 040 085 |
| 5.1 | Visible hierarchy | 4.2 | Find a nested employee by expanding ancestors in the family tree. Keep assistant outside command. Label unresolved managers. | 095 |
| 5.2 | Reviewed restructuring | 5.1 | Preview and cancel a branch move, then apply. Reject cycles, stale drafts and orphaning. Revalidate tasks and grants before resuming. | 095 017 |
| 6.1 | Delegation and graphs | 5.2 | Give a lead bounded work. Use a simple task and a branching plan with an owner action node, due reminder and manual completion. Reject cycles and excess grants. | 043 044 086 |
| 6.2 | Queues and worker recovery | 6.1 | Race claims, expire a worker lease, reject stale writes, preserve parent caps and show pending work without polling models. | 043 063 066 |
| 7.1 | Workspace isolation | 6.2 | Demonstrate two isolated browsers, terminals, ports and downloads. Leave host focus and clipboard unchanged. Contain one failed worker. | 028 063 064 |
| 7.2 | Integration and conflicts | 7.1 | Combine two worktrees in a disposable repository. Reject stale edits and failing combined tests. Repeat with a shared non-code asset. | 021 064 |
| 8.1 | Independent verification | 7.2 | Execute deterministic checks for simple output. Require an independent qualified review for judgment. Escalate unresolved work with an accessible demo and review instructions. | 084 021 |
| 8.2 | Parallel acceptance | 8.1 | Stop one worker while another progresses. Reopen evidence and reject false completion. Verify idle animation costs no inference. Owner reviews parallel operation. | 005 028 084 |
| 9.1 | Unattended operation | 8.2 | Run recurring work while away, aggregate missed triggers, protect owner capacity and hold outgoing messages and purchases. | 033 048 058 066 067 |
| 9.2 | Interruption and incidents | 9.1 | Recover a partial run, isolate affected work, reconcile ambiguous effects and deny unauthorized repeats. Test emergency access. | 029 035 047 068 |
| 10.1 | Recovery and portability | 9.2 | Restore offline to an isolated location, compare hashes and revoked grants, inspect missing external assets, open an independent export. | 059 075 |
| 10.2 | Daily-use decision | 10.1 | Clean-install Windows, test settings and rollback, deliver cost and resource evidence and limitations. Owner decides on daily use. | 032 076 |
| 11.1 | Office and organization templates | 10.2 | Reproduce a saved character, customize departments and shared spaces, switch languages, undo edits and compare unchanged permissions. | 001 002 003 004 034 |
| 11.2 | Employees and qualifications | 11.1 | Create, transfer and retire staff, verify knowledge handover, reserve and fair experiment evaluation. Inspect overrides, skill approval and rollback. | 017 037 038 039 040 054 085 |
| 12.1 | Managed operations | 11.2 | Compare direct and lead-managed work. Resolve competing dependencies, observe side messages, intervene and stop. | 044 045 086 |
| 12.2 | Delivery and archive | 12.1 | Open an accepted delivery in the original workspace. Archive and restore links, maintenance ownership and asset history. | 049 |
| 13.1 | Rulebook and authority | 12.2 | Compile plain language into testable rules, preview conflicts and exceptions, enforce protected limits and revoke obsolete rights. | 011 012 014 016 |
| 13.2 | Simulation and incident review | 13.1 | Replay historical decisions offline, test indirect disclosure, inspect escalation and ensure uncertain effects cannot be repeated. | 013 015 018 |
| 14.1 | Knowledge ingestion | 13.2 | Import a repository, SynapTrace and chat twice. Preserve provenance, suppress duplicates, flag conflict and attribute background costs. | 025 026 050 051 057 |
| 14.2 | Knowledge lifecycle | 14.1 | Correct and delete derived information, restore a backup and verify suppression. Reconsider negative knowledge only when evidence changes. | 027 041 056 |
| 15.1 | Academy | 14.2 | Open evidence from a learning card, distinguish unanalyzed from no gap, correct a mistaken gap and verify independent understanding. | 030 055 |
| 15.2 | Knowledge handover | 15.1 | Trace a planning decision offline through a rejected alternative and produce a permission-filtered handover. | 061 |
| 16.1 | External workstations | 15.2 | Exercise native, terminal, browser and approved MCP paths. Reject changed tools, revoke access and quarantine failed cleanup. | 020 046 065 |
| 17.1 | Personal assistant | 16.1 | Select at most one assistant. Route a scoped employee request, hide personal content, inspect notification, expire handover and test owner takeover. | 007 019 087 |
| 18.1 | Sweyvi operations | 17.1 | Combine meeting notes, an engineering change and physical measurements. Link a supplier revision and partial shipment to inventory. | 069 070 074 |
| 19.1 | Finance and communication | 18.1 | Deduplicate invoices, reconcile currencies and simulate checkout. Require exact owner approval per outgoing message and protected transaction. | 071 072 073 |
| 20.1 | Release candidate | 19.1 | Verify update refusal, clean install and offline recovery. Re-run all applicable cases against the exact build and record the owner release decision. | 036 077 |

## First owner agenda · 2.4.3

The initial backend review covers A5.A.A1, A5.A.F, E7.A, E7.B, E7.F, E7.M, E7.O. [Decisions 1–7 are accepted](architecture-decisions.md#243-owner-review). Carry A5 continuity, D1 route checks, D4 spending and E1/E4 identity and flow restrictions into this work.

| Order | Prior direction | Question to reopen | Proposed starting point |
|---|---|---|---|
| 1 · E7.M | Direct employee text only | How does the owner experience controlled chat before live approval? | An explicitly labeled, isolated review workspace. Retain ordinary local history outside it and never represent a fixture as a real employee response. |
| 2 · E7.B | Separate origins share execution | Which event creates the turn? | One backend operation per submit with a stable key. Avoid saving the same text through both paths. |
| 3 · A5.A.F | Fixed employee model | What happens if the selected route is unavailable? | Show the reason above the composer, preserve text, no fallback or automatic resend. |
| 4 · A5.A.A1 | No routine classifier | What should happen to action requests? | Discuss only. No task creation, action cards or tool execution until the corresponding gates. |
| 5 · E7.F | Safeguards accompany features | What happens to files, recordings and omitted history? | Preserve locally, explain exclusions before sending and require explicit text-only submission. |
| 6 · E7.A | Incremental boundaries | How should UI and worker coordinate? | Typed Tauri events and scoped reads, stable thread and turn identifiers, no renderer credentials. |
| 7 · E7.O | Evidence per increment | What must be demonstrated before UI completion? | Terminal replay and denied sends, then bilingual interaction review within the same package. |

The six-pair history cap, byte heuristic and reply size cap are controlled implementation defaults. Review them under A5.B1/B2 and D3.O before live use. Revisit role differences with A2 before broader specialization.

## Grouped 2.4.4 and 2.4.5 review

D, H, K and L accepted as C. Reuse dispatch::send, Ledger and runtime::recover. Persist partial text in existing session checkpoints, keep drafts scoped locally and gate trial admission against fresh local assignment and allowance evidence. Fail closed on unsupported routes or missing ledger identity. Roll back by disabling the trial and retaining all accounting evidence. Exercise interrupted and stale replies, bounded exposure, overlapping submissions, and the English/Korean controls offline. No provider access authorized.
