# Pocket Firm · E7 architecture and delivery review

This working amendment connects [A1–E6](architecture-decisions.md) to the [product specification](product-spec.md), [roadmap](implementation-roadmap.md) and [acceptance register](acceptance-register.csv). E7 A–O are approved. The register records review results. The architecture log records intent. Neither grants execution, spending or installation authority. Architecture IDs such as A1 and E2 are separate from similarly named specification sections.

## Current baseline

Milestone1 is accepted. Milestone2 is open through controlled 2.3.6. Six milestone2 register rows pass and six remain open before the additional proposed E7 checks. A passing controlled case does not verify live access. This is a source and document review, without a live database inspection, runtime benchmark or provider test.

| Observed path | Existing boundary | Consequence |
| --- | --- | --- |
| [Chat.tsx](../src/Chat.tsx) → [conversation command](../src-tauri/src/main.rs) → [chat.rs](../src-tauri/src/chat.rs) | The active company stores sends by recipient. [chat.sql](../src-tauri/src/chat.sql) has bodies and material blobs, without verified speaker, attempt, model or reply linkage. | Keep the shared composer and local history. Never infer historic approval, transmit old attachments automatically or treat local saving as a model response. |
| [store.rs](../src-tauri/src/store.rs) → [readiness.sql](../src-tauri/src/readiness.sql) | Company migration stops at version 12. Readiness writes version 12. Account and company storage are separate. | Advance the supported version and order migrations so reopening cannot reset it. Test old, empty and interrupted upgrades, foreign keys, retained materials and another company. Rehearse recovery on an isolated copy. |
| [runtime.sql](../src-tauri/src/runtime.sql) and [runtime.rs](../src-tauri/src/runtime.rs) | Sessions require assignment and profile. Requests require session. Attempts anchor reservations and usage. Draft creation is offline. | Introduce an explicit conversation origin. Preserve existing assignment IDs and relationships. A chat turn must not create visible project work or automatically start a draft. |
| [direct adapters](reviews/2.3.3.md), [OpenRouter](milestone2-review.md), [employee readiness](reviews/2.3.4-readiness.md) | OpenAI, Anthropic, Google, xAI and Meta direct paths and a separate OpenRouter route have controlled evidence. Capability, key acceptance and live inference are different claims. | Reuse fixed profiles and vault access. Verify exact routes independently. No family-wide claims, subscription substitution, silent fallback or Jev chat. |
| [Accounting](../src-tauri/src/accounting.rs) and [review](reviews/2.3.5.md) | Integer micro-USD reservations and shared development exposure already exist. | Keep the cumulative $25 development ceiling across companies, providers, retries and milestones. It is neither a fresh balance nor permission to spend. Confirm remaining exposure before live tests. Preserve pending unknowns. |
| [Controlled execution](../src-tauri/src/execution.rs) and [2.3.6 evidence](reviews/2.3.6.md) | Internal single-attempt supplier comparison with simulated transport. No general desktop dispatch command. | Reuse tested checks, keep supplier parsing task-specific and expose a narrow authenticated chat operation. No generic renderer-selected credential, URL or executable. |

## One owner for each record

Keep eight logical responsibilities in the existing desktop app. Introduce boundaries as code changes. No service split or wholesale folder move.

| Module | Owns | Other modules receive |
| --- | --- | --- |
| Identity and Authority | Owner session, mandates, policy, approvals, revocation | Scoped decision, reason and version |
| Organization and Employees | Employee identity, roles, hierarchy, model assignment and skill activation | Stable actor ID and configuration revision |
| Operations and Execution | Projects, tasks, runs, attempts, checkpoints, stop state, acceptance | Versioned transitions and evidence links |
| AI Gateway | Provider adapters, route eligibility, context assembly, inference and validation | Typed results, usage and actual route |
| Knowledge and Evidence | Conversations, sources, facts, history, Academy and artifact references | Authorized versioned context |
| Resources and Integrations | Vault-backed access, workspaces, workers, component inventory and tools | Scoped handles, effects and receipts |
| Finance and Accounting | Reservations, consumption, funding and reconciliation | Exposure and settlement status |
| Observability and Recovery | Correlated diagnostics, incident coordination and alerts | Inspectable views and recovery requests through the owning module |

Write authoritative transitions and their local events together. Deduplicate consumers by event and consumer identity. Recheck access on read and before effects. Do not keep a database lock across inference. Journal intent before external dispatch and reconcile uncertain outcomes after interruption. Diagnostic traces may expire without destroying financial or recovery records. An event, message, skill or model result never grants authority.

## A1–E6 coverage and dependencies

Each row maps architecture decisions to the earliest relevant work and a later demonstration. Existing detailed decisions and exceptions remain in the log.

| Decisions | Carry into the first enabled path | Later proof or revisit |
| --- | --- | --- |
| A1 identity | 2.4 binds company, actor, employee and thread. | 4 isolates concurrent sessions. 9 replaces a single assistant without transferring private context. |
| A2 roles, skills and hooks | 2.4 uses compact role instructions only. | 3 compares reviewed guidance with vanilla on identical tasks. 4 enforces bounded hooks. 6–7 add customization and owner review. |
| A3 planning, A4 autonomy | 2 separates discussion, capped planning and execution. A trigger carries no grant. | 4 demonstrates lead distribution, bounded persistence and stop. 5 exercises away mode. 7 adds editable policies. |
| A5 context and cards | 2.4 uses thread-scoped context, visible omissions and distinct proposal state. | 3 restores originals after compaction. 4 validates action cards, links and approval changes. |
| B1 delegation, B2 protocols | Preserve actual origin and typed internal messages. | 4 checks temporary inherited rights and parent budgets. 9 evaluates MCP. A2A waits for an external agent. |
| B3 graphs, B4 scheduling | 2 keeps business work separate from attempts. | Before 4 compare native and LangGraph. Demonstrate independent parallel work, human wait nodes, fairness and bounded children. |
| B5 recovery | 2.4 uses operation and attempt identities, durable reservations and reconciliation. E7 D confirms B5. | 4–5 recover worker loss, partial success and cancellation without repeating effects. |
| C1 workspaces, C2 isolation, C3 reservations | 2 restricts the report to named files and output. No general computer control. | 4 tests isolated workers, stale writes, owner edits, revocation and cleanup. 9 tests real applications. |
| C4 code, C5 other resources | Keep accepted versions distinct from drafts and effects. | 4 verifies combined changes and rejects stale merges. 9–10 verify native assets, external receipts and physical intervention. |
| C6 verification | 2 separates measurable checks from judgment and gives the owner the actual deliverable. | 4 independently challenges results, requires qualified review, preserves valid later changes on recovery. |
| D1 gateway, D2 hosting | 2.4 uses fixed hosted assignments from the owner's computer with one local authority. | Benchmark user-managed local endpoints on this machine before wider deployment. No automatic local or cloud substitution. |
| D3 optimization | Stable authorized prefixes, bounded output and no unnecessary interpretation call. | 3–8 measure incremental retrieval, cache isolation and Jev decision quality in English and Korean. |
| D4 finance, D5 inspection | 2.4 attributes attempts, usage, uncertainty, route and stop to the originating turn. | 2 demonstrates controlled funding states. 4–5 handle shared limits and recovery. 10 demonstrates financial workflows. |
| E1 authority, E2 content | Verify origin and separate trusted instructions from evidence. Preserve source links. | 3–8 test poisoned or conflicting material, scoped promotion, correction and independent confirmation. |
| E3 agency, E4 flow | Restrict 2.4 to authorized inference. Validate actual destination, never dispatch model-proposed tools. | 4–5 test revocation, descendant containment and disclosure checks. 9–10 test external outcomes and unresolved copies. |
| E5 supply chain | Apply targeted dependency review when relevant. | 3 imports inactive originals. 4–9 verify hooks, updates, MCP changes and isolation. 11 checks signed release and recovery. |
| E6 consolidation | Native modular core, typed boundaries, one ledger and local event history. | Compare optional dependencies before adoption. Keep the core usable without extra servers. |

## Requirements that need reconciliation

1. **External communication.** Product B4 and P1 and AC071 require owner approval per outgoing communication. Architecture E4 L allows scoped standing disclosures. Proposed interpretation permits preparing recurring drafts and validating fields under standing policy. Sending still requires the exact approved recipient, content and attachments. Any unattended sending exception needs an explicit B4, P1 and AC071 revision. Approval for model processing is a separate purpose.
2. **Milestone numbering.** Earlier discussion mentioned full memory in milestone6. Preserve the roadmap's milestone3 evidence foundation, milestone6 organizational and skill experience and milestone8 full memory lifecycle. Basic access checks and corrections precede every dependent operation. Academy starts with evidence-linked learning candidates in 3, full owner understanding in 8.
3. **Providers.** Distinguish five direct adapters, one aggregated route, model families and the separate Jev decision service. The two initial direct live demonstrations remain OpenAI and Anthropic. Verify OpenRouter separately if offered live. Mark other unverified routes unavailable until individually proven. No weakening of AC081 for advertised initial connectors.
4. **Scope of approval.** The standing $25 cumulative development ceiling and account recharge policies are independent. No provider purchase, new installation, recharge or live test follows from choosing a plan. E5 keeps owner review for behavioral hook changes even if Settings later exposes stricter controls.
5. **B5 status.** The recorded request for all C preceded presentation of its eight defaults. E7 D confirms all eight. Existing no-replay, stop and pending-billing safeguards remain mandatory independently.

## milestone2.4 · Direct employee text conversation

Owner types → existing composer → authenticated company command → stable turn and scoped conversation run → policy and budget reservation → fixed provider adapter → validated response or explicit interruption → linked reply, settlement and inspection. The model may answer only. No project execution, application control, implicit file transmission, assistant relay or hiring.

| Increment | Depends on | Focused review and completion condition |
| --- | --- | --- |
| 2.4.1 Storage and origin | 2.3.6 | Introduce durable threads, turns, speaker/origin, client request identity and run linkage. Prefer a session with exactly one assignment or conversation origin. Verify schema upgrade, rollback rehearsal, cross-company denial, retired history and duplicate submits. No external traffic. AC089. |
| 2.4.2 Controlled round trip | 2.4.1 | Reuse the active identity, current fixed profile, bounded role and authorized recent text, policy, shared reservation and provider contract. Simulate only transport and fixtures. Persist one linked reply, usage and outcome. Concurrent sends cannot overspend. AC090. |
| 2.4.3 Desktop conversation | 2.4.2 | Keep existing composer and profile/work layout. Show pending, streaming where supported, finished, blocked and failed states in English and Korean. Keep disconnect notices above composer. Local-only material and unsupported routes must be visible before sending. AC091. |
| 2.4.4 Stop and recovery | 2.4.2–3 | Interrupt before and after dispatch, during streaming and after provider completion. Handle late replies, logout, company switch, disconnect, missing usage and restart. Never resend automatically or present partial output as complete. AC092 and relevant AC022/062. |
| 2.4.5 Owner trial | All controlled checks above | Show read-only evidence and let the owner try actual conversation. Identify provider, authorized non-sensitive text, maximum and remaining cumulative allowance first. Run only approved live routes, identify actual response and reconcile usage. AC093. A blocked live trial remains open. |

Use one in-flight turn per thread initially. Keep histories viewable while blocked. No implicit backfill of old messages into a model. Show what was omitted. Never claim attachment comprehension or voice transcription without a supported, approved path. Apply existing eligibility checks before a send and revalidate before dispatch. If storage fails after dispatch, preserve uncertain exposure for reconciliation.

## Proposed remaining milestone2 packages

| Package | Prerequisite | Demonstration |
| --- | --- | --- |
| 2.5 Discussion to assignment | 2.4 controlled path | Explicit proposal, capped planning and draft creation without automatic implementation or a second intent call. AC042. |
| 2.6 Supplier report | 2.5 and scoped access | Choose two authorized quotes, inspect input scope, deny unrelated files, create report in selected folder, independently verify totals and missing terms, open it and reopen after restart. AC009, AC022, AC062 and AC082/088 regression where affected. |
| 2.7 Funding and setup | Existing accounting, before live acceptance | Validate pooled eligibility separately from funding, owner opt-in, caps, uncertain balances and provider confirmation through controlled cases. Check budget and stop gates before any earlier paid trial. AC094. |
| 2.8 Tour and acceptance | Stable 2.4–2.7 controls | Spotlight the real office, replay from Settings, review Korean and English flows, complete authorized supplier trials per initial connector and record owner disposition. AC031 and AC081. A chat-only trial cannot substitute for a report. |

Keep the [milestone3–11 demonstrations](implementation-roadmap.md#first-usable-release), prerequisite chain and owner checkpoints. Milestone5 is the MVP daily-use decision. Milestone11 remains the release regression gate.

## Framework evaluation and evidence

See also the [organization checkpoint](#organization-checkpoint) before activating lead delegation.

Before complex graphs compare native execution and LangGraph with identical simple, parallel, reassigned, interrupted, cancelled, partial-failure, unavailable-provider and human-wait fixtures. Reject duplicate effects, lost decisions, cross-scope access or unverified completion. Compare desktop footprint, recovery, latency and maintenance on the same machine. Evaluate Temporal before distributed recovery. Before general policy editing compare native checks with Cedar and, where warranted, OPA on explicit denial, inherited rights, revocation, simulation and explanation. Keep mandatory checks active throughout.

Start retrieval with bilingual local search and versioned relationships. Compare NVIDIA Auto Ontology on quoted, ordered and received quantities, conflicting aliases, restricted sources, explained totals and indexing cost. Evaluate optional BMAD, GSD Core and ECC patterns against simpler workflows or vanilla skills. Benchmark Jev on typed decisions only after deterministic checks, including Korean accuracy, abstention, cost and latency. Record results before adoption. No benchmark has been run by this review.

Apply [review levels A–C](implementation-roadmap.md#review-levels) to each relevant increment. Record changed and reused functions, input and output transformations, real/simulated/untested boundaries, scoped security, failure, edge and stress evidence, terminal commands and results. For UI work apply the [UI standard](ui-standard.md) with hands-on bilingual review. Use isolated data and read-only restart comparisons. Preserve owner mouse control. Commit and push reviewed outgoing work on increment transitions, verify sync and hold dependent release gates on missing evidence.

## Organization checkpoint

H1 and O8 require a visual reporting tree independent of office geometry. Approved timing is a read-only tree with confirmed relationships before delegation, followed by reviewed editing in milestone4 before leads can redistribute work. Keep advanced templates and overlays in 6–7. Never infer a manager from a title or seat. Surface unresolved legacy reporting links for owner confirmation. Preserve employee IDs and historical attribution across transfers. Revalidate active assignments and revoke obsolete grants before resuming affected actions. Reject stale previews. AC095 covers the first editable release.
