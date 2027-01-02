# Pocket Firm architecture decision log

## Review process

Record the owner's answer in words, the reason, the affected milestone and the conditions for revisiting it. Keep earlier decisions when superseded and link to the replacement. A proposal stays open until answered. Before implementing each topic, review the recorded direction against current requirements and evidence with the owner. A design preference grants no execution or spending authority.

## Agenda

| Chapter | Reviews in order |
| --- | --- |
| A | A1 Identity and assistant placement · A2 Role harness and skills · A3 Planning · A4 Autonomy and stopping · A5 Context |
| B | B1 Delegation and assistant approvals · B2 Agent communication and tools · B3 Project state · B4 Scheduling · B5 Recovery |
| C | C1 Workspaces · C2 Sandboxes · C3 Reservations · C4 Code integration · C5 Other assets and external systems · C6 Verification |
| D | D1 Gateway · D2 Hosting · D3 Inference optimization · D4 Costs · D5 Observability |
| E | E1 Trust and assistant boundaries · E2 Untrusted inputs · E3 Authority and containment · E4 Information flow · E5 Supply chain · E6 Frameworks · E7 Roadmap |

## A1 — Owner selected C for all five questions

Review these choices again before the indicated work. A–C are architecture decisions. D–E establish direction pending integration review.

| Decision | Reason and behavior | Revisit |
| --- | --- | --- |
| A1a · C · Persistent identity | Preserve employee records and experience while releasing idle workers. | Before 2.4 conversation schema |
| A1b · C · Bounded parallel sessions | Separate thread, run, parent and workspace. Visible sessions share the employee’s model, authority ceiling and aggregate budget. No hidden or temporary employees. Require a different eligible reviewer for independent acceptance. | Before 2.4 attribution and milestone7 concurrency |
| A1c · C · Delegated representative | Keep direct owner access. One optional Dot or Duet represents the owner within scope. Record the actual actor and delegation separately. Pocket Firm orchestrates and enforces approvals. Financial and restricted actions require the owner. | Before 2.4 attribution, B1 and milestone17 |
| A1d · C · Independent operation | Continue authorized work during disconnects. Hold assistant-dependent steps, retain owner review and reconcile pending actions on reconnect to avoid duplicates. | Before milestones 9 and 17 |
| A1e · C · Controlled retrieval | Keep personal and company memory separate. Share only permitted availability and scoped company context. Withhold sensitive information if the connector cannot enforce separation. | Before milestone3 memory and milestone17 integration |

Defer numeric concurrency limits to B4 and connector selection to milestone17.

## A2 — All three groups recorded

Evaluate [ECC](https://github.com/affaan-m/ECC) as a design reference for role definitions, on-demand skills, lifecycle hooks and learned patterns. No adoption or installation approved. Compare with a plain model on representative tasks before promoting optional guidance.

### Group 1 — Owner selected C for A–I and yes for J

Decided now. Review before milestone2.4. Establish the configuration, lightweight role guidance, context pipeline and usage records first. Full workflows and import support come later.

| ID | Decision and purpose |
| --- | --- |
| A · C | Share a modular runtime. Compose professional strategies by task to avoid duplicating enforcement. |
| B · C | The database governs employee records. Portable definitions describe professional configuration. Validate imports and keep credentials, grants, private history and live state separate. Revisit formats before milestone11. |
| C · C | Layer company, department, role, specialization, individual and task guidance to distinguish new employees immediately. |
| E · C | Leads retain professional expertise and gain orchestration guidance. Runtime permissions govern delegation. Revisit execution before milestones 6 and 12. |
| F · C | Build context deterministically first, expanding selectively within authorization and token limits. Revisit retrieval before milestone3. |
| J · Yes | Preserve a lightweight vanilla baseline with essential identity, responsibilities and mandatory controls for comparison. |

Provisional directions. Reopen before implementing each feature.

| ID | Direction and purpose | Revisit |
| --- | --- | --- |
| D · C | Curate starter packages centrally. Review external additions and obtain permission for optional AI generation. Avoid silent downloads and spending. | Milestone11 |
| G · C | Expandable context inspector for authorized sources, usage and omissions. Avoid revealing restricted records or private reasoning. | Before 2.4 message details and milestone3 retrieval |
| H · C | Optional, recommended, required and experimental guidance. Approved policy supplies mandatory requirements. Preserve K2 task modes separately. | Milestone11 |
| I · C | Discover and temporarily use authorized shared skills without inheriting credentials, permissions or permanent qualifications. | Milestone11 |

### Group 2 — Owner selected C for A and C–M, custom B

Foundational decisions. Review before milestone2.4. Establish lifecycle events, separate data types, cost attribution and behavioral configuration first. Preserve K2–K4 and explicit owner control of personality.

| ID | Decision and purpose |
| --- | --- |
| A · C | Event-driven hooks. Block failed protected checks, hold completion for unmet required procedures, warn on optional failures and recover observational failures. |
| B · Owner amendment | Every employee may create hook drafts. Only the owner reviews and approves a draft before activation. Department heads and the assistant cannot substitute for the owner. Revisit review UI before milestone13. |
| D · C | Distinguish experiences, verified facts, conditional instincts, reusable skills and authorized rules. Learning cannot grant authority. Revisit storage in milestone3. |
| J · C | Attribute learning and evaluation to a central allocation within the company budget and to contributing work. Pause discretionary learning at the limit. |
| K · C | Combine professional instructions with bounded runtime preferences. Personality cannot override permissions, task requirements or budgets. |

Directions to reconsider before implementation

| ID | Direction and purpose | Revisit |
| --- | --- | --- |
| C · C | Detect recursive hooks, deduplicate actions, bound resources, log outcomes and suspend malfunctioning optional hooks. | Milestone6 |
| E · C | Observe ordinary outcomes and filter significance before paying for investigation. | Milestone4 |
| F · C | Promote useful learning across individual, project, department and company scopes with evidence and access restrictions. | Milestones 4–11 |
| G · C | Reconsider empirical lessons when circumstances or evidence change. Preserve protected instructions. | Milestone4 |
| H · C | Compare passive results first. Evaluate uncertain cases against comparable vanilla and previous versions without repeating live effects. | Milestone11 |
| I · C | Allow reversible, verified low-risk improvements within policy. Escalate consequential changes. Hook drafts still require B. | Milestone11 |
| L · C | Consider complementary styles after competence, authority, capacity and cost. | Milestones 6–12 |
| M · C | Resolve disagreements with evidence, bounded checks and accountable decisions. Preserve dissent and escalate consequential unresolved issues. | Milestone12 |

### Group 3 — Owner selected C for A–K and A for L

Decisions to carry into milestone2.4 architecture. Revisit before building each subsystem.

| ID | Decision and purpose |
| --- | --- |
| A · C | Version inherited configurations, preserve individual overrides, flag conflicts and bind runs to recoverable versions. |
| C · C with owner amendment | Make hook approval configurable by the owner in Settings. Default to Group 2 B. Require owner approval for new and imported hooks and each behavioral revision, bound to the reviewed configuration. Cosmetic label edits are exempt. Permit emergency suspension with notification. Revisit configurable options before the approval UI. No delegated approval authorized. |
| E · C | Inspect imports without execution, identify dependencies and risks, normalize and preview changes, authorize capabilities separately and isolate evaluation before activation. |
| G · C | Share evaluation infrastructure across deterministic checks, targeted AI assistance and human judgment. Reuse evidence and cost records. |
| J · C | Separate live, dry run, simulation, replay and sandbox modes. Prevent real effects during replay and simulation. Require separate authorization for live tests. |
| K · C | Keep identity, policy, accounting, execution records and company data under native control. Integrate replaceable components behind interfaces. |
| L · A | Employees execute through the native harness using direct model APIs only. Exclude external coding-agent workers including Codex CLI and Claude Code. This supersedes any such worker proposals. Importing reviewed definitions and the optional A1 assistant remain separate. |

Provisional directions

| ID | Direction and purpose | Revisit |
| --- | --- | --- |
| B · C | Activate updates by risk and session boundaries. Immediately revalidate affected actions on security restrictions. | Milestones 6–11 |
| D · C | Selectively convert professional definitions, skills, workflows, hooks, rules, integrations and knowledge into reviewed native records. | Milestone11 |
| F · C | Track upstream provenance, authorized checks, differences and local overrides. Support rollback and detachment. | Milestone11 |
| H · C | Tier retention of run metadata, evidence and temporary details. Exclude credentials and retain disputed evidence for review. | Milestone3 |
| I · C | Target regression checks to impact and cost, expanding coverage for shared runtime changes. | Milestones 6–11 |

## A3 — Adaptive planning, owner selected C for A–K

Foundational decisions. Preserve these boundaries in milestone2.4 and revisit before implementing project execution in milestone6.

| ID | Decision and purpose |
| --- | --- |
| A · C | Use inexpensive signals to select Direct, Outline, Standard or Detailed planning. Allow planner adjustment and owner override without a mandatory classification call. |
| B · C | One accountable planner, usually the head or project lead, consults specialists selectively. Employees own internal steps. The assistant can coordinate without taking over planning. |
| C · C | Use optional objective, program and project levels, reviewable milestones, assigned tasks and visible internal steps. Bound recursion and split only when it aids execution or accountability. |
| D · C | Prefer independently verifiable outcomes. Allow foundational milestones with explicit acceptance evidence even without a UI. |
| H · C | Replan affected work only. Preserve accepted history and reopen invalidated results through revisions. Escalate significant delays. Require approval for reduced scope, changed owner decisions or spending beyond authorization. |
| J · C | Adapt planning allowance to uncertainty, cost, risk and reuse within a hard ceiling and overall budget. Account separately for execution, verification and recovery. Simple requests may skip a separate planning call. |
| K · C | Keep structured database records authoritative. Generate living documents and employee context from them. Reconcile external edits through controlled revisions. Revisit before milestone3. |

Provisional directions to reconsider before implementation

| ID | Direction and purpose | Revisit |
| --- | --- | --- |
| E · C | Maintain stable objectives, acceptance criteria and roadmap. Detail near-term work progressively unless the owner requests full detail. | Milestone6 |
| F · C | Retrieve known facts, record reversible assumptions and bound investigations by time, cost and evidence. Ask about missing business preferences, require financial approval and pause affected safety-critical work. | Milestone6 |
| G · C | Run deterministic checks first, then selective independent review for consequential or uncertain questions. Bound revision loops. | Milestone6 |
| I · C | Present expandable, versioned plans in conversations with comments, comparisons, revisions, partial approval and pause. Plan approval grants no separate authorization for restricted actions, purchases or external commitments. | Milestones 6–12 |

## A4 — Agentic loops, autonomy, intervention and termination

Owner responses A–O and H1–H2 recorded. Revisit foundational choices before milestone2.4 and operational details before milestones 6–9.

| ID | Decision and purpose |
| --- | --- |
| A · C | Route interactive, delegated, scheduled, event-driven and standing-objective work through one authorized queue. A trigger grants no authority. |
| B · C | Support Advisory, Supervised, Checkpoint, Delegated and Standing autonomy. Keep autonomy, initiative and permissions separate. |
| C · C | Inherit defaults across company, department, employee, project and task. Respect hard ceilings and action-level authorization. |
| D · C | The runtime controls state, authorization, execution, accounting and stopping. Models propose actions. |
| E · C | Use deterministic transitions and checks where possible. Call models selectively for judgment and generation. |
| F · A with Settings override | Idle employees wait for assignments by default. Team leads manage initiative and assignment. Settings can enable C, bounded initiative tied to approved objectives. No continuous idle inference. Revisit before milestones 6–9. |
| G · C | Classify discoveries during assigned work by necessity and impact. Handle necessary authorized fixes, propose unrelated work and escalate consequential findings. Revisit before milestone6. |
| H · C with three approval modes | Keep consequence-based escalation. Offer Supervised, Balanced and Autonomous approval preferences separately from autonomy and permissions. Greater autonomy respects existing grants and explicit standing authorizations. |
| H1 · B | Default to Balanced company-wide. Allow authorized reversible work automatically. Require approval for irreversible, consequential or difficult-to-recover actions. |
| H2 · C | Allow approval of a clearly scoped batch of related operations. Changes outside the batch require reassessment. Protected actions require separate owner approval. |
| I · C | Pause only dependent work. Release idle resources and revalidate approvals, conditions, dependencies and budget on resume. Silence grants no approval. |
| J · C | The optional personal assistant coordinates decisions and handles authorized routine matters. Preserve direct owner access and reserve owner-only approvals. Revisit before milestones 9 and 17. |
| K · C | Configure persistence according to progress. Prefer approaches that produce new evidence and bound retries by authorized resources. |
| L · C | Detect repeated errors, oscillation, circular delegation and stalls deterministically. Investigate selectively when justified. |
| M · C | Distinguish model response, session end, task submission, verification and acceptance. Require evidence for completion. |
| N · C | Scope cancellation to the response, task, employee, project or company. Stop new dispatch, interrupt safely, retain costs and reconcile uncertain outcomes. Start with Stop response in milestone2.4. |
| O · C | Configure unattended operation within standing permissions and resource limits. Hold approval-dependent actions. Local execution requires an available host. |

## A5 — Context engineering and reconstruction

### A5.A — Natural language, tools and cards

The owner accepted recommendations A1–A10 and selected C for A11. This resolves the earlier provisional interpretation choice. The owner can speak naturally without classifying requests manually. Carry these boundaries into milestone2.4 and revisit each feature before implementation.

| ID | Decision and reason | Timing |
| --- | --- | --- |
| A1 | Route using available application state. Use the first necessary model call for semantic interpretation. Avoid routine classification calls. | Now |
| A2 | Render native cards from validated operations, structured results and runtime events. Never call a model solely to select or render a card. | Now |
| A3 | Allow plain text for optional recommendations. Require structured records for formal workflows. Offer conversion to a proposal when useful. | Revisit during card UI work |
| A4 | Narrow exposed tools by company, department or individual conversation, employee identity and professional capabilities, active project or task and effective authorization. Discover more as needed. | Now |
| A5 | Require central registration of executable capabilities, including native, MCP and assistant operations, with validated effects and scope. | Now |
| A6 | Match policies to effects across tools and evaluate actual arguments, destination, data and context. Enforce broad tools through mediated resources and isolation as well. | Now |
| A7 | Filter capabilities before model exposure and reauthorize the exact operation immediately before execution to catch changed grants and rules. | Now |
| A8 | Distinguish available, discoverable, requestable, delegation-required, restricted and hidden capabilities. | Revisit during tool discovery and permissions work |
| A9 | Evaluate supported rules deterministically first. Use targeted AI interpretation for uncertainty. Hold consequential operations when restrictions cannot be evaluated reliably. | Now |
| A10 | Show applicable rules from tools and affected tools from rules. Support scenario tests and approval explanations. | Revisit during Rulebook and Security UI work |
| A11 · C | Use contextual scope with authorized handoff. Keep the originating employee responsible for their part. Coordinate other disciplines without granting additional access or requiring the owner to switch conversations. | Now |

### A5.A — Remaining lettered decisions

Owner selected C for all 16. The numbered decisions above cover A, E and L. Review foundational choices before milestone2.4 and revisit later directions when implementing them.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| B · C | Use a native company request coordinator without an employee identity or independent authority. Route selectively without relying on the personal assistant. | Now |
| C · C | Maintain a compact authorized index of available capabilities, current work and references. Expand only as needed. | Now |
| D · C | Allow ordinary replies and optional structured operations in the same interaction where supported. Hold unsupported operations for safe handling. | Now |
| F · C | Use assigned models for direct interactions and a configurable, metered utility model for necessary shared interpretation. | 2.4 onward |
| G · C | Track conversational focus with explicit references to decision sets, work and artifacts. Clarify consequential ambiguity. | Now |
| H · C | Resolve multiple intentions into linked, separately authorized operations. Report partial outcomes. | Now |
| I · C | Allow multiple independent background assignments per continuous conversation with separate state, cost and cancellation. | Now |
| J · C | Record versioned revisions, preserve prior evidence and costs, and revalidate affected approvals. | Now |
| K · C | Use conversational scheduling, known preferences and selective clarification. Identify proposed defaults and schedule deterministic triggers. | Milestones 6–9 |
| M · C | Use inline cards, nonblocking notifications and expanded reviews according to consequence and attention needed. | 2.4 onward |
| N · C | Attach useful internal and external references to relevant claims, options, messages and cards. Preserve provenance and recheck access. | Now |
| O · C | Support button and natural-language responses. Preserve explicit protected confirmations. | Now |
| P · C | Persist synchronized card records with versioned history. Prevent duplicate effects across views. | Now |
| Q · C | Compact resolved cards into expandable history and update active cards in place. | 2.4 onward |
| R · C | Budget model calls adaptively and record their purpose and cost separately from deterministic operations. | Now |
| S · C | Make memories inspectable and correctable. Confirm selectively without inferring new permissions. | Milestone4 |

### A5 continuity follow-up — Owner selected C for all six

These local A–F labels refer to the continuity discussion. They settle A5.C and the summary strategy in A5.D. Review foundational decisions before milestone2.4 and provisional directions before milestone4.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| Continuity A · C | Keep one visible conversation across internal context rebuilds, with optional topic boundaries. Reaching a model limit does not delete history or require a new chat. | Now |
| Continuity B · C | Preserve original owner conversations long-term by default. Configure retention for routine employee activity and large artifacts under D4, respecting deletion and evidence availability. | Milestone4 |
| Continuity C · C | Preserve decisions as structured, versioned records linked to original evidence and amendments. Confirm selectively so compression cannot silently change authority or meaning. | Now |
| Continuity D · C | Consolidate meaningful topics incrementally with links to originals. Reprocess changed evidence without repeatedly summarizing the entire thread. | Milestone4 |
| Continuity E · C | Rebuild automatically with a subtle expandable indicator, optional context inspection and access to retained earlier messages. | Milestone4 |
| Continuity F · C | Support optional pinning, decision marking, correction, rebuilding, retrieving earlier topics, continuing from earlier points, branching and fresh perspectives. | Milestone4 |

### A5.B–K — Remaining review

A5.C settled above. The owner selected C, C, B, C, C, C through E2.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| B1 · C | Adapt input allocation to task, risk, model, price, required evidence, output reserve and available budget. | Now |
| B2 · C | Deduplicate, trim optional content, excerpt and retrieve progressively before authorized expansion. Preserve essential constraints and pause if they cannot fit. | Now |
| D1 · B | Compress conversation context only when approaching the model context limit. This revises the earlier event-driven timing. Keep incremental topic summaries as the method. Continue recording explicit decisions and execution events independently. | Milestone4 |
| D2 · C | Use a configurable authorized memory model with escalation by importance. Attribute costs and queue processing when unavailable. | Milestone4 |
| E1 · C | Filter by access first, then use identifiers, relationships, text and metadata before selective semantic search and reranking. | Now |
| E2 · C | Bound independent retrieval by relevance, permission, time, cost and evidence sufficiency. | Milestones 3–7 |

### A5.F — Owner selected C for all five

Reuse authoritative records to avoid redundant context transfers and repeated AI summaries. Apply D7–D8 access controls to references and retrieved content.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| F1 · C | Each employee constructs a temporary, permission-filtered model context from shared company knowledge. Avoid copying whole conversations or model contexts. | Now |
| F2 · C | Keep assignments lightweight. Link requirements, decisions, evidence and dependencies. Retrieve additional material progressively without mandatory AI handoff summaries. | Now |
| F3 · C | Consult existing authorized information first. Communicate directly when missing evidence, coordination or professional judgment warrants it. | Milestone6 |
| F4 · C | Track dependencies, invalidate affected context and notify or interrupt only affected assignments according to significance. | Now |
| F5 · C | Capture execution evidence and structured outcomes automatically. Promote findings selectively based on reliability, relevance, confidentiality and future use. | Milestone3 |

### A5.G–K — Owner selected C for all eight

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| G1 · C | Rebuild sessions from structured checkpoints and referenced records. Revalidate changed versions, permissions, budgets, dependencies and uncertain external outcomes before resuming. | Now |
| G2 · C | Record lightweight execution events and checkpoint meaningful boundaries. Persist intent before consequential actions and reconcile uncertain results before retry. | Milestones 6–9 |
| H1 · C | Support separate configuration, index, retrieval, summary, tool-result and inference caches. Distinguish local processing savings from reported provider savings. | Now |
| H2 · C | Invalidate by dependencies and expiry. Rebuild affected context on changes or revocation. Never use cached authorization in place of current checks. | Now |
| I1 · C | Track confirmed, assumed, unknown, conflicting, outdated, unavailable and restricted information. Investigate within limits and pause dependent work for consequential gaps. | Now |
| I2 · C | Centrally filter significant gaps. Distinguish execution blockers from owner understanding. Require appropriate resolution evidence and reconsider changed circumstances. | Milestone4 |
| J · C | Show context progressively from usage and source counts to authorized excerpts, versions, selection reasons and truncation. Protect credentials and private reasoning. | Milestones2.4–3 |
| K · C | Recommend Standard, Independent or Comparative investigation within owner and managerial controls. Preserve essential facts, mandatory constraints, budgets and independent reviewer eligibility. | Milestones 3–7 |

Chapter A review complete. Foundational decisions guide design. Revisit provisional directions before implementing the associated features.

## B1 — Delegation authority and responsibility

Owner chose C for A–D and F–L, with automatic delegation under D and conditional temporary inheritance under E. Review foundational decisions before milestone2.4 attribution and operational details before parallel execution.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Preserve hierarchical authority while allowing authorized direct professional collaboration to avoid unnecessary managerial relays. | Now |
| B · C | Distinguish lookup, consultation, contribution, assignment, approval and reassignment by commitment, impact and required deliverables. | Now |
| C · C | One accountable owner per work item. The lead retains responsibility for integration and each employee for their assigned outcome. | Now |
| D · C amended | Automate bounded delegation within explicit onward authority, parent budget and scope. Detect cycles, duplicate work and excessive subdivision. The lead manages work distribution and reviews how it was organized after each project. | Now, tune limits in milestone6 |
| E · A amended | Permit temporary inheritance from the delegator only after independently validating the need against the assignment. Limit access to necessary delegable rights, resources and duration. Require applicable approvals, log use and revoke on expiry or loss of need. No credentials, owner-only powers or implicit onward authority transfer. | Now |
| F · C | Leads manage authorized workloads and event-driven assignment within existing priorities, authority and resources. | Milestone6 |
| G · C | Request outcomes across departments. The receiving department controls staffing and capacity. | Milestones 6–12 |
| H · C | Project leads own project outcomes and priorities. Department heads manage professional standards and staff allocation. | Milestone12 |
| I · C | Check capability and availability. Allow explicit objections with reasons and alternatives. | Milestone6 |
| J · C | Check staff, skills, assistance, learning and reassignment before requesting a justified hire. | Milestones 6–11 |
| K · C | Route requests to the required authority, preserving actor identities and direct owner access. The optional assistant coordinates within its mandate. | Now |
| L · C | Authorize execution and disclosure independently, including derived results. A request cannot bypass the recipient’s access restrictions. | Now |

Working interpretation for review before milestone6 — the lead uses the project closeout to evaluate delegation and improve future assignments within existing limits. The review cannot expand authority or carry temporary grants forward.

## B2 — Owner selected C for all 14 decisions

Internal communication is native. No internal A2A layer or employee network servers. Keep external protocol adapters optional.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Use native identities, messages, work records and artifact references that external adapters can map when needed. | Now |
| B · C | Coordinate routine work through structured events. Use natural language for professional dialogue and judgment. | Now |
| C · C | Consult authorized state and knowledge before targeted consultation or group discussion. | Milestone6 |
| D · C | Default to asynchronous communication. Allow live collaboration when useful and release idle workers during waits. | Now |
| E · C | Persist delivery and processing states, unique IDs and request links. Prevent duplicate effects and reconcile uncertain outcomes. | Now |
| F · C | Bound consultation by purpose, cost, participants, progress and stopping conditions. Detect circular or redundant exchanges. | Now |
| G · C | Keep managed communication inspectable by the owner with progressive detail. Distinguish messages from system events and private reasoning. | Milestones 6–12 |
| H · C | Offer optional external A2A collaboration through a gateway. Verify results without automatically hiring or granting access. | Milestone16 |
| I · C | Disable unsolicited inbound requests by default. Authenticate and scope opt-in external requests through company policy. Preserve caller identity. | Now |
| J · C | Normalize native tools, direct APIs and MCP through one Tool Registry and enforce the same checks. | Now |
| K · C | Employees may propose integrations. Require independent evaluation and owner approval before activation. | Milestone16 |
| L · C | Prefer native components. Permit isolated approved specialized viewers, retaining trusted native approval controls. | Milestone16 |
| M · C | Connect one optional personal assistant through a dedicated adapter using supported authorized interfaces. Preserve privacy and independent company operation. | Now |
| N · C | Attribute communication and measurable external costs to originating work within its budget. Avoid charging the same call twice. | Now |

## B3 — Project execution graphs and persistent state

Owner selected A for simple work and C for complex work under A, then C for B–L with an owner-action amendment to J.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · A/C | Use a single task or linear checklist for simple work. Use adaptive graphs for complex work. Preserve existing task identities and history when dependencies require expansion. | Now |
| B · C | Represent work independently of its assigned participants so reassignment preserves evidence and accountability. | Now |
| C · C | Use standard extensible types for work, investigation, decision, approval, owner action, verification, wait, integration, external action, milestone and recovery. | Now |
| D · C | Resolve dependencies on events, queue newly eligible work and leave unrelated work running without AI polling. | Now |
| E · C | Set completion conditions during planning, including all, any, minimum count, conditional, weighted or deadline-based results. Preserve mandatory checks. | Milestone6 |
| F · C | Version changes and record their reason, author and impact. Permit bounded adjustments and escalate material scope, cost or deadline changes. | Now |
| G · C | Revalidate affected downstream results selectively. Keep accepted history and reopen incompatible work. | Now |
| H · C | Keep native company database records authoritative across runtime adapters, visual views and living documents. | Now |
| I · C | Detect stale writes using revisions and scoped ownership. Merge compatible edits and reconcile conflicting changes explicitly. | Now |
| J · C amended | Manage plans conversationally and through an optional visual execution map. Prompt the owner to create a dedicated owner-action node for required human work. See below. | Milestones 6–12 |
| K · C | Reuse reviewed workflow templates after adapting to current conditions. Exclude old grants, approvals, credentials, private conversations, stale prices and execution state. | Milestones 9–11 |
| L · C | Retain native authority and compare native execution with LangGraph on representative workloads before selecting a dependency. | E6 |

### B3.J — Owner actions

When the plan requires the owner to do something, propose a specific node with the action, completion condition, time frame and dependent tasks. Let the owner confirm or edit it. Preserve the dependency while awaiting creation. The owner can return to the graph at any time, check off the action, change details or timing, or reopen it. At the agreed check-in time, ask whether an unfinished action is done. Elapsed time never counts as completion. Keep owner action distinct from authorization and retain any separate approval or evidence requirements. Recheck affected dependencies after changes. Defer reminder cadence and presentation details.

## B4 — Owner selected C for all 15 decisions

Establish the runtime boundaries now. Implement AI request scheduling first. Revisit operational preferences before the indicated milestones and measure workloads before choosing numeric limits.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Share specialized logical pools for inference, local compute, browsers, desktop, GPU and background work. Release unused resources. | Now |
| B · C | Limit concurrency by operation and available resources independently of employee count. | Now |
| C · C | Centralize scheduling with logical queues for readiness, priority and resource requirements. Use deterministic routing for routine decisions. | Now |
| D · C | Reserve owner responsiveness and emergency control. Weigh consequences, commitments, dependencies, wait time, fairness and interruption cost. | Now |
| E · C | Keep interactive conversation separate from active work. Status questions leave execution running. Validate explicit interventions. | Milestones2.4–4 |
| F · C | Use weighted departmental fairness, minimum service opportunities and temporary borrowing of idle capacity within spending limits. | Milestone6 |
| G · C | Schedule against owner priorities and escalate consequential conflicts with alternatives and impact. | Milestones 6–12 |
| H · C | Estimate resources using operation templates refined by measured usage. | Now |
| I · C | Adapt to foreground demand and device pressure with configurable operating modes. Protect personal activity. | Milestones 6–9 |
| J · C | Schedule provider, account, model and shared upstream quotas under aggregate company limits. Reserve capacity and spend before dispatch. | Now |
| K · C | Queue temporary capacity failures and show their cause. Block invalid configurations, reconcile uncertain charges and never silently switch models. | Now |
| L · C | Bound intake, deduplicate triggers and consolidate compatible work while preserving objectives, approvals, verification and event references. | Now |
| M · C | Declare interruption, cleanup, retry, exclusive resource and resume behavior per operation. Interrupt safely and reconcile external effects. | Now |
| N · C | Schedule dependency-aware owner check-ins and allow updates or rescheduling. Time alone never establishes completion. | Milestones 6–9 |
| O · C | Show queue, resources and attributed usage progressively in Operations. Keep technical detail off the main office view. | Milestones 6–9 |

## B5 — Durable execution, idempotency and recovery

The owner requested “all C” before the B5 choices were presented. Use the following recommended defaults as the working plan. The individual mechanisms below are proposals, subject to review before implementation. Preserve existing A4, A5, B2, B4 and product-spec safeguards.

| Topic | Recommended default | Timing |
| --- | --- | --- |
| A · Identity | Persist a logical operation ID across retries, a unique attempt ID per dispatch and a distinct linked operation for intentional regeneration. Deduplicate double submissions without suppressing deliberate repeats. | Now |
| B · Dispatch | Record intent and reserve spend before dispatch. Persist outcomes and settle once per reported attempt. Reconcile interrupted transitions before resending. | Now |
| C · Retry | Retry only transient, safe operations within time, attempt and spending limits. Honor provider delays. Require changed inputs or strategy for substantive failures. | Now |
| D · Uncertain outcomes | Track delivery, completion and billing separately. Preserve unknown charges as pending. Check receipts or remote status before retrying. Escalate unresolved risk without silently repeating effects. | Now |
| E · Cancellation | Stop further dispatch, retain partial output as incomplete, and reconcile late results without restarting cancelled work. | Now |
| F · Worker loss | Use expiring worker claims and reject stale updates. Reconcile outstanding effects before reassignment. | Milestone6 |
| G · Recovery | Revalidate grants, evidence and dependencies on restart. Resume safe steps from durable checkpoints. Hold obsolete schedules and uncertain operations for review. | Milestones 6–9 |
| H · Partial failure | Preserve verified work. Retry or repair only affected steps. Require appropriate authorization for compensating external actions. Surface unresolved cases in Operations. | Milestones 6–9 |

## Academy — owner learning

Owner request: add a training department or equivalent dedicated to extending what the owner needs to understand. Keep this distinct from employee skill development. Build on the product specification D3 understanding levels and D4 review queue.

Owner confirmed the name **Academy**. Proposed placement is Owner Learning in Owner desk, backed by the Company Database. Review placement and optional dedicated staff before milestone3. Link decision briefings to evidence, uncertainty, required depth and upcoming actions. Use existing authorized evidence first. Preserve advisory status, distinguish missing analysis from no gaps, and never infer understanding from opening or approving an item.

## C1 — Owner selected C for all 12 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Project-owned work with task-specific writable environments. Preserve work across employee changes. | Now |
| B · C | Persist employee profiles. Allocate workstations on demand, retaining dedicated environments only when justified. | Now |
| C · C | Isolate by operation. Conversations can read authorized state, parallel writers get distinct workspaces and verification uses clean snapshots. | Now |
| D · C | Register existing owner projects, record baselines and integrate reviewed changes from separate environments. | Now |
| E · C | Support new, existing, repository, template, service, research and physical project origins. | Milestone7 |
| F · C | Share verified immutable resources and materialize only necessary writable files using suitable technology. | Now |
| G · C | Share verified caches while isolating dependencies, configuration and writable build state. | Milestones 6–11 |
| H · C | Bound temporary employee scratch storage. Preserve useful work in authorized records and keep credentials separate. | Milestones 3–7 |
| I · C | Manage provisioning, suspension, review, quarantine, recovery and cleanup. Protect unique unaccepted work. | Now |
| J · C | Offer integrated inspection and explicit native application access. Distinguish original, draft, submitted and accepted versions. | Milestone7 |
| K · C | Preserve both owner and employee edits. Revalidate affected work and pause conflicting integration. | Now |
| L · C | Attribute external contributions, assess reliability and reconcile changes without requiring external contributors to register. | Milestones 7–19 |

## C2 — Owner selected C for all 14 decisions

Establish isolation boundaries now. Revisit the deferred directions before implementation. No specific virtualization technology or installation has been authorized.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Select the least resource-intensive environment that satisfies risk, isolation and capability requirements. | Now |
| B · C | Prefer native integrations, approved APIs, MCP, CLI and structured automation before isolated visual control. Request human help when necessary. | Now |
| C · C | Keep virtual input isolated. Physical desktop control requires explicit temporary owner permission per takeover, visible status, expiry and immediate owner interruption. No unattended personal desktop takeover. | Now |
| D · C | Pool managed browsers with isolated contexts. Increase separation for sensitive services or untrusted browsing. Keep personal profiles inaccessible by default. | Now |
| E · C | Persist approved authenticated sessions only by company service and authorized identity. Dispose of temporary sessions. | Milestones 7–16 |
| F · C | Select terminal and code isolation by trust and capabilities, including executable dependencies and build scripts. | Now |
| G · C | Allocate independent graphical workstations as needed, with one controller each and compatibility checks. | Milestones 7–16 |
| H · C | Allow approved routine dependencies and verified updates within scope. Require owner authorization for new applications, plugins and unfamiliar executable trials. Separate host installation and privileged changes. | Now |
| I · C | Apply purpose-based network profiles. Check destinations, disclosures, private network access and submissions independently. | Now |
| J · C | Scope file access, control exports and inspect submitted artifacts. Restrict indirect paths, clipboard, drag-and-drop and temporary data. | Now |
| K · C | Broker credentials centrally with scoped temporary access. Keep raw secrets out of model context and use trusted authentication interfaces. | Now |
| L · C | Verify cleanup before reuse, dispose of risky environments and quarantine uncertain ones while preserving necessary evidence. | Milestones 6–9 |
| M · C | Offer on-demand observation and explicit takeover. Use lightweight activity events for routine office visibility. | Milestones 7–16 |
| N · C | Hold only affected operations when isolation is unavailable. Offer approved alternatives and continue independent work without reducing safeguards. | Now |

## C3 — Owner selected C for all 11 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Match coordination to resource type. Permit compatible parallel edits while serializing exclusive actions. | Now |
| B · C | Reserve the smallest reliably identifiable scope. Fall back to broader protection or isolated drafts with integration review. | Now |
| C · C | Declare likely affected resources during planning and update from observed changes. Escalate meaningful overlaps early. | Now |
| D · C | Use renewable leases with ownership generations checked at commit. Reject stale writes and reconcile unfinished effects before reuse. | Now |
| E · C | Order or group acquisitions, release unnecessary holds and detect wait cycles. Preserve work and confirm safe release before rescheduling. | Now |
| F · C | Track critical contracts, affected consumers and compatibility. Coordinate migrations and verify downstream behavior. | Milestone7 |
| G · C | Monitor external changes with events and validate actual current versions before committing. Preserve owner edits even when events are missed. | Now |
| H · C | Preempt only at safe boundaries after preserving work. Priority cannot override security or equipment safety. | Milestones 6–9 |
| I · C | Route technical, allocation and product conflicts to the relevant authority. Escalate material business trade-offs to the owner. | Milestones 6–12 |
| J · C | Make reservations, wait reasons, conflicts and resolutions inspectable in Operations. Notify by exception. | Milestone7 |
| K · C | Coordinate deterministically first. Use targeted AI judgment for unresolved semantic or business conflicts. | Now |

## C4 — Owner selected C for all 11 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Start from a recorded approved version. Include only explicitly shared, permitted draft changes and leave owner files untouched. | Now |
| B · C | Provision task branches and isolated worktrees on demand for independent writes. Support read-only investigation and reassignment. | Now |
| C · C | Prefer agreed interfaces. Track necessary branch dependencies and invalidate affected checks when upstream contracts change. | Now |
| D · C | Synchronize by relevance, risk, age and dependencies. Protect published history from silent rewrites. | Now |
| E · C | Begin with sequential integration and one final merge authority respecting repository protections. Revisit speculative parallel checks after measurement. | Now |
| F · C | Automate reproducible resolutions. Route logic conflicts to contributors, architecture to leads and disputed requirements to the owner. Preserve meaningful edits. | Now |
| G · C | Check combined behavior and shared contracts with targeted tests. Bind evidence to source, target and combined versions. Recheck stale results and use AI selectively. | Now |
| H · C | Automate verified low-risk merges within policy. Require qualified independent review for ordinary features and owner approval for sensitive or disputed changes. | Now |
| I · C | Authorize checkpoints, commits, pushes, pull requests, merges and deployment separately. Respect standing grants and protect owner work. | Now |
| J · C | Show dependencies, changes, checks, costs, intervention options and links to development tools in Operations. Notify by exception. | Milestone7 |
| K · C | Clean up disposable workspaces after checking dependents and recovery. Preserve unique changes, resumable work and evidence. Transfer orphaned work and quarantine suspicious environments. | Now |

Defer Git libraries, naming, merge strategy, dependency depth, sync intervals, queue tuning, CI configuration, detection algorithms, reviewer models, retention, coordinated releases and visual design to implementation review.

## C5 — Owner selected C for all 13 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Use a common resource manager with verified capabilities and application adapters. Treat unknown capabilities conservatively and select routine controls deterministically. | Now |
| B · C | Coordinate document and spreadsheet edits at the smallest reliable scope. Check affected formulas, linked content and shared requirements. Require stricter revision checks for sensitive edits. | Now |
| C · C | Prefer native component collaboration for engineering and binary assets. Reserve exclusive editing when necessary, preserve incompatible alternatives and verify shared interfaces and assemblies. | Now |
| D · C | Track alternatives under their parent asset with history, comparisons, dependencies and evaluation. Support review, promotion, archival and reconsideration. | Now |
| E · C | Identify authority per fact or operation. Preserve source references, discrepancies and uncertainty. Reconcile conflicting records before relying on disputed values. | Now |
| F · C | Choose the most reliable authorized interface per action. Prefer supported APIs or scripting, then structured exchange or isolated automation. Route delegated personal device access through the assistant and preserve personal boundaries. | Now |
| G · C | Authorize preparation, validation, submission and execution separately. Bind approval to exact terms and renew it after material changes. Financial and restricted actions require explicit owner permission. | Now |
| H · C | Persist operation identity and outcomes. Reconcile unknown effects against authoritative evidence before safe retries. Hold unresolved actions to prevent duplicates. | Now |
| I · C | Track cross-system steps independently. Preserve completed effects and resume failed steps safely. Treat compensation as a new operation requiring applicable authority. | Now |
| J · C | Preserve external human changes, identify dependent work and reconcile affected operations without requiring outside contributors to register. | Now |
| K · C | Distinguish planning, digital authorization, physical execution and verified outcomes. Use human intervention nodes initially. Require separate safety review before machinery integration. | Now |
| L · C | Combine managed originals, references, selected recovery snapshots and lightweight derived views. Retrieve only sufficient, current, authorized context. | Now |
| M · C | Match evidence to the claimed outcome. Distinguish submission, acceptance, completion and independent verification. Escalate uncertainty according to consequence. | Now |

Revisit adapters, collaboration APIs, ontology, synchronization, retention, previews, recovery engines and evidence checks at their respective implementation milestones. Review physical controls separately before enabling any hardware execution.

## C6 — Owner accepted the revised two-track review principles

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A | Derive criteria from the objective, requirements and standards. Classify each separately so one task can use both tracks. Protect agreed criteria from silent weakening. | Now |
| B | Verify measurable criteria deterministically. Show actual results, distinguish real, simulated and untested behavior and avoid redundant model calls. | Now |
| C | Send judgment-dependent criteria to the qualified lead. Inspect actual work against requirements before reading the author's rationale. Request revisions within authority. | Now |
| D | Provide role-specific lead review skills with advanced customization. Evaluate their effectiveness over time. | Milestone4 |
| E | Require another qualified reviewer for a contributing lead. A new session of the author cannot independently approve their work. Use diverse models selectively. | Now |
| F | Escalate unresolved judgments, missing expertise, material disagreement, personal preferences, physical checks and mandatory approvals. Consequence determines authority independently of complexity. | Now |
| G | Give each owner review card a direct way to experience the exact deliverable or scenario. Provide a safe preview or reproducible manual path when direct launch is unavailable. Identify limitations. Opening a review never approves an action. | Milestone8 |
| H | Summarize completed work, evidence, remaining uncertainty, why the owner is needed, what to try, steps, expected results, recommendation and consequences. Support discussion, revision and explicit acceptance. | Milestone8 |
| I | Preserve feedback with its scope. Propose reusable checks or skill improvements under existing approval controls. | Milestone11 |
| J | Retain targeted tests, independent challenges, reserved verification budgets, bounded failure routing, partial acceptance with explicit gaps and event-driven revalidation. Contain affected work, preserve later valid changes and require appropriate recovery authority. | Now |

Revisit skill content, interface details, models, thresholds, evidence retention, testing tools and resource-specific recovery procedures before their implementation milestones.

## D1 — Owner selected C for all 15 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Extend the existing Rust backend with a lightweight internal gateway. Support external gateways as optional connections. | Now |
| B · C | Route every Pocket Firm-controlled inference through it, including background and specialized calls. Mark unobservable independent assistant usage unknown. | Now |
| C · C | Keep employee model assignments stable. Explicit changes preserve identity and history, record revisions and check conversation compatibility. | Now |
| D · C | Delegate eligible utility work to scoped company services while keeping employee reasoning on the assigned model. Attribute, authorize and meter each service call. | Now |
| E · C | Use a utility default and service overrides with deterministic routing. Require measured benefit before adaptive routing. | Architecture now |
| F · C | Use existing metadata and rules first. Only classify for routing when the benefit justifies extra inference. | Now |
| G · C | Bind the model to its connection and allowed destinations. Default to no switching. Require explicit approval and compatibility evidence for equivalent deployments. | Now |
| H · C | Version a central capability registry. Distinguish advertised, verified, unsupported and unknown features with evidence and freshness. | Now |
| I · C | Translate common requests through typed provider extensions. Reject unsupported required features rather than dropping them. | Now |
| J · C | Bound retries across gateway layers. Pause disconnected employees without substitution or automatic replay. Allow approved utility equivalents only within policy. Reconcile uncertain charges. | Now |
| K · C | Check destination eligibility separately from read access. Enforce classification, location, retention and local-only restrictions before dispatch. | Now |
| L · C | Keep credentials in the backend vault. Scope logical grants by connection, account, department and model. Support rotation, revocation and budget separation. | Now |
| M · C | Prefer identifiable revisions and disclose mutable aliases. Flag drift or retirement, review migrations and preserve prior configurations where usable. | Architecture now |
| N · C | Measure quality and cost per accepted result by task. Recommend changes and limit controlled optimization to authorized shared services. | Principle now |
| O · C | Provide simple controls with advanced policies and authorized inspection of requested and actual routes, reasons, evidence, attempts and costs. | Functionality now |

Carry the dispatch boundaries into milestone2.4. Revisit specialized adapters, evaluation thresholds, endpoint equivalence, migration tools, learned routing, external gateway deployments and UI details before implementing each.

## D2 — Owner selected C for all 16 decisions

Start on the owner's current computer alone. It hosts the coordinator, authoritative local database and first local inference trials. Retain D1 hosted API support for assigned models. Expand to other machines later, after reviewing measured demand. No hardware purchase, installation, rental or remote deployment is authorized by this plan.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Keep hosted API execution first in milestone2.4. Support optional local and remote inference through the same gateway contract. | Now |
| B · C | Connect user-managed endpoints first, prioritizing Ollama and LM Studio. Reconsider a managed runtime later to avoid duplicate installations. | Direction now |
| C · C | Allow explicitly assigned local employees and approved local utility services according to demonstrated capabilities. | Now |
| D · C | Share compatible resident weights to conserve memory. Isolate sessions, context, permissions and sensitive caches. | Now |
| E · C | Estimate hardware fit and offer controlled task benchmarks for quality, memory, speed, concurrency and measurable energy use. | Local integration |
| F · C | Protect personal workloads with owner modes, hard ceilings and adaptive resource use without inspecting personal content. | Policy now |
| G · C | Bound resident models by memory, demand and preferences. Avoid repeated reloads. | Principle now |
| H · C | Support optional background coordination on an authorized host. Distinguish window close from quit. Disclose that work pauses without a coordinator. | Milestones 6–9 |
| I · C | Keep one authoritative owner-controlled local database. Allow explicit migration later without simultaneous writable masters. | Now |
| J · C | Enroll additional workers explicitly with scoped capabilities, data, trust and resource limits. | After single-host validation |
| K · C | Distribute independent jobs and endpoints first. Consider replication and then sharding only with measured need. | Direction now |
| L · C | Require owner approval for rentals tied to provider, data, job, duration and spend cap. Shut down and verify termination. | Authority now |
| M · C | Compare eligible routes by cost per accepted result, quality, latency, privacy and resource impact. Respect fixed assignments. | Policy now |
| N · C | Continue eligible offline work. Pause unavailable dependencies, reconcile external effects and require applicable explicit resumption without substitution. | Now |
| O · C | Recover from checkpoints after fencing stale workers, reconciling effects and rechecking destination capabilities and authority. | Architecture now |
| P · C | Show understandable resource controls in Settings and attribution in Operations. Distinguish estimates from measurements. | Functionality now |

Revisit runtime packaging, hardware thresholds, worker enrollment, rental integrations, distribution frameworks and settings layouts before the relevant implementation milestones.

## D3 — Owner selected C for all 17 decisions

Owner preference for Jev applies across decision-only inference. Use deterministic checks first. Prefer TypeSafe Jev for bounded, typed decisions requiring inference, subject to verified availability, accuracy, privacy, budget and measured latency and token cost. Preserve fixed employee assignments. Jev cannot authorize spending, access or external effects. Revisit before enabling the service.

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Pocket Firm controls context, scheduling, policy and measurement. Delegate kernels and serving optimizations to compatible runtimes. | Now |
| B · C | Check necessity, eligibility, duplicate jobs and valid results before inference. Honor requests for fresh analysis. | Now |
| C · C | Construct stable versioned prefixes while preserving instruction authority, relevance and access boundaries. | Milestone2.4 |
| D · C | Choose provider caching by expected reuse, retention, write cost and actual savings. Measure hits and expired writes. | Policy now |
| E · C | Share eligible computation only inside compatible trust scopes. Isolate sensitive caches, recheck access and disable reuse when isolation is uncertain. | Now |
| F · C | Reuse applicable verified results. Semantic matches only identify candidates. Preserve fresh conversations and independent reviews. | Now |
| G · C | Invalidate affected results by source, policy, permissions, skills, model, template and validity period. | Now |
| H · C | Layer context, compact resolved history incrementally and retrieve originals. Preserve constraints, exact facts, commitments and open decisions. | Now |
| I · C | Detect changes deterministically, group related updates and reprocess affected knowledge. Prioritize urgent corrections and check for drift. | Now |
| J · C | Version weight precision with model configuration. Benchmark quality, speed and memory before changing validated profiles. | Local integration |
| K · C | Benchmark context and KV precision profiles. Queue or restructure oversized work without silently losing essential context. | Local integration |
| L · C | Prioritize interactive requests with fairness and compatible batching. Keep emergency controls independent of inference. | Behavior now |
| M · C | Evaluate supported engine acceleration against a baseline before adopting it. | After benchmarks |
| N · C | Batch eligible asynchronous jobs when savings, deadlines, privacy and cancellation permit. Track outstanding batches across restarts. | Direction now |
| O · C | Set output budgets by purpose and quality. Surface truncation and bound continuations. | Milestone2.4 |
| P · C | Tune only safe parameters within approved limits. Require authorization for consequential changes and retain known working settings. | Now |
| Q · C | Compare responsiveness, throughput, queueing, resource impact, actual savings, quality, revisions and cost per accepted result. | Architecture now |

Revisit thresholds, service benchmarks, cache lifetimes, precision, scheduling weights and engine selection on the owner's computer before expanding.

## D4 — Owner selected C for all 18 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Apply one company consumption ceiling across providers while retaining separate billing accounts. | Now |
| B · C | Separate consumption, purchases, balances, fees, reservations and pending reconciliation to prevent double counting. | Now |
| C · C | Default recharge off. Require revocable, account-specific owner grants with trigger, amount, frequency, total limit, review terms and notifications. | Now |
| D · C | Bound aggregate purchases through confirmed provider caps or central reservations. Require manual approval otherwise. Confirm reductions before reallocating. Distinguish model eligibility from pooled funding. | Now |
| E · C | Use supported billing APIs and reconcile local records. Mark confirmed, estimated, stale, pending, unknown and discrepant balances. | Architecture now |
| F · C | Add optional overlapping department, project, employee, service and task allowances. Charge each company cost once. | Now |
| G · C | Leads distribute authorized operating allowances within ceilings. Protect reserves and owner funding controls. | Now |
| H · C | Atomically reserve conservative bounded costs before dispatch, without assuming discounts. Restrict unbounded requests and retain uncertain commitments. | Milestone2.4 |
| I · C | Estimate ranges during planning and authorize progressively by phase or milestone. | Principle now |
| J · C | Bound shared background intelligence with optional sublimits. Continue deterministic capture, queue enrichment and disclose gaps when exhausted. | Now |
| K · C | Forecast, warn progressively and contain anomalous runs selectively. Stop new discretionary spending at the ceiling. | Policy now |
| L · C | Protect verification, recovery and critical reserves inside the ceiling. Keep stop, revocation and basic inspection independent of paid inference. | Now |
| M · C | Pause affected paid operations, preserve work and continue eligible activity. A deposit alone cannot restart blocked work. | Now |
| N · C | Retain original currencies and timestamped conversion rates. Support USD and KRW display and separate compute, energy and depreciation estimates. | Principle now |
| O · C | Prefer dedicated keys or projects. Distinguish external or unattributed account consumption from Pocket Firm spending. | Now |
| P · C | Keep payment details with providers. Only the owner can authorize financial changes, new funding or rental commitments. Assistants may facilitate within scope. | Now |
| Q · C | Link concise Finance totals to provider, budget and ledger views. Trace nested costs to initiating work and prefer deterministic explanations. | Functionality now |
| R · C | Proceed within routine allowances. Present substantial or uncertain work with estimates, exclusions, confidence and a bounded planning option. | Principle now |

Revisit amounts, alert thresholds, API support, forecasts, currency sources and dashboard layout before implementation. Illustrative amounts grant no authority and do not configure accounts.

## D5 — Owner selected C for all 19 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Embed local observability with standard tracing concepts. Keep external export optional and off by default. | Now |
| B · C | Link projects, milestones, tasks, conversations, runs, logical operations and distinct attempts. | Milestone2.4 |
| C · C | Preserve requester, delegator, approver, executor, reviewer and handoff links across employees, sessions and the assistant. | Now |
| D · C | Capture structured attribution, purpose, route, configuration, context references, latency, usage, costs, outcome and evidence. Limit raw capture and disclose missing records. | Milestone2.4 |
| E · C | Offer owner overview, activity and authorized technical inspection. Surface managed communications and observable rationale separately from private model reasoning. | Now |
| F · C | Generate ordinary views deterministically. Consider Jev for ambiguous classification and qualified inference only for useful analysis. | Now |
| G · C | Show observed progress, verified criteria, dependencies and uncertainty. Avoid invented percentages and token-based progress. | Now |
| H · C | Detect repetition, stalled work and spending anomalies in context. Distinguish expected waiting and escalate selectively. | Principle now |
| I · C | Identify the failing stage. Separate confirmed causes, hypotheses and employee accountability. | Now |
| J · C | Trace selected, omitted and unavailable evidence, revisions and context limits through authorized references. | Now |
| K · C | Distinguish inspection, effect-free historical replay, isolated reproduction and newly authorized live execution. Label reproducibility limits. | Architecture now |
| L · C | Mark authenticity per dependency and operation. Support review of data flow, functions, changes, tests, failures, security, edge cases, stress and terminal reproduction. | Milestone2.4 |
| M · C | Preserve required evidence, deduplicate artifacts, sample optional diagnostics and aggregate metrics. Protect active investigations and recovery dependencies. | Principle now |
| N · C | Apply source permissions, redaction, correction and retention to traces. Protect audits, record sensitive access and exclude unrelated personal activity and credentials. | Now |
| O · C | Group routine events and update existing incident cards. Escalate by urgency and authority while preserving mandatory alerts. | Now |
| P · C | Separate infrastructure performance, execution efficiency and accepted quality. Interpret metrics in task context. | Functionality now |
| Q · C | Keep essential operational, financial, approval and audit records durable. Degrade optional telemetry visibly and block only operations missing required records. | Now |
| R · C | Explain known incidents deterministically. Investigate unresolved cases selectively with evidence, uncertainty, impact, containment and verification guidance. | Principle now |
| S · C | Maintain incremental owner briefings and distinct Academy recommendations. Show missing analysis separately from confirmed absence of gaps. | Functionality now |

Revisit instrumentation, export, retention periods, sampling rates, thresholds and dashboard details before implementation. Illustrative durations and figures remain provisional.

## E1 — Owner selected C for all 19 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Owner establishes authority. Trusted backend independently enforces grants, rules, security and budgets. | Now |
| B · C | Distinguish authenticated owner instructions, verified delegation, unverified relays and assistant initiatives. Verify protected actions independently. | Now |
| C · C | Keep one optional Dot or Duet beside the owner outside the reporting hierarchy. Position confers no permissions. | Now |
| D · C | Allow assistant initiative within per-action mandates. Propose actions outside them. | Behavior now |
| E · C | Route ordinary business work through authorized company connectors. Route personal capabilities through the selected assistant or trusted owner approval. | Now |
| F · C | Employees request outcomes with origin, purpose, target, allowed results, expiry and approval evidence. Keep personal application access scoped. | Now |
| G · C | Share only approved minimal coordination signals. Limit reconstructive queries and require separate exact-item import authorization. | Now |
| H · C | Combine role, attributes, project relationships and scoped capabilities. Retain employee identity across model changes and reevaluate access on transfers. | Now |
| I · C | Record grants with parties, purpose, resources, actions, exclusions, time, budget and onward delegation conditions. | Architecture now |
| J · C | Require explicit onward authority. Narrow scope within parent ceilings, preserve the chain and invalidate dependent grants on revocation. | Now |
| K · C | Validate combined outcomes, intended recipients and disclosure independently. Collaboration cannot pool rights to bypass restrictions. | Now |
| L · C | Match consent to consequence. Bind protected approval to the specific operation and recheck material changes and authentication freshness. | Now |
| M · C | Translate conversational standing mandates into reviewable terms. Only the proper authority may activate them. | Now |
| N · C | End interactive authority on logout. Continue only authorized unattended work with valid company identities and grants. Hold unavailable dependencies. | Now |
| O · C | Revoke affected access promptly, recheck descendants, reconcile in-flight effects and flag unconfirmed external revocation. Preserve independent stop controls. | Now |
| P · C | Isolate a suspect assistant independently. Preserve direct owner control and prohibit self-expansion, audit erasure and protected changes. | Now |
| Q · C | Preserve company history on assistant replacement. Reconcile pending actions, revoke old access and require fresh authorization without transferring personal memory. | Principle now |
| R · C | Link hierarchy, resource access, temporary grants, reverse lookup and deterministic explanations of effective access. | Functionality now |
| S · C | Preview access gains, losses and conflicts. Automate changes within bounds and route protected or unexpected expansions for approval. | Functionality now |

Revisit identity protocols, policy engine, authentication freshness, grant durations, UI and verified assistant capabilities before implementation.

## E2 — Owner selected C for all 19 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Assess source, reliability, intended use and authority separately. External content carries no inherent company authority. | Now |
| B · C | Separate instructions from evidence using typed context blocks with source, purpose, trust scope and permitted use. Retain metadata independently of the model. | Milestone2.4 |
| C · C | Apply deterministic validation first and additional screening according to risk and consequence. | Policy now |
| D · C | Evaluate Jev for eligible triage only. Classifier output cannot grant access or waive required checks. | Boundary now |
| E · C | Use external guidance to accomplish authorized work without expanding the objective, access or commitments. | Now |
| F · C | Isolate suspect material and pause affected consequences. Continue independent safe work and preserve evidence. | Now |
| G · C | Capture evidence automatically. Distinguish reported claims from verified facts and promote by provenance, type and impact. | Now |
| H · C | Accept employee observations and corrections through controlled operations. Protect decisions, contradictory evidence, verification status and history. | Now |
| I · C | Distinguish ideas, preferences, scoped decisions, instructions and approved rules. Imported history grants no current authority. | Now |
| J · C | Trace original evidence and derivatives. Repetition across employees does not establish independent confirmation. | Now |
| K · C | Promote scoped memory deliberately and preserve provenance, restrictions and verification status across handoffs. | Now |
| L · C | Record failures with conditions, evidence, uncertainty and reasons to reconsider. Lessons cannot impose permanent prohibitions. | Now |
| M · C | Withdraw disputed claims from active reliance, trace affected derivatives and revalidate dependent work while preserving historical context. | Now |
| N · C | Isolate suspect sessions, preserve verified work, reconstruct clean context and recheck objectives and grants before resumption. | Principle now |
| O · C | Import skills and instructions inactive. Review sources, requirements and compatibility before authorized activation. | Boundary now |
| P · C | Exclude quarantined material from ordinary retrieval, caches, learning and decisions. Support restricted review, restoration and governed deletion. | Now |
| Q · C | Use targeted isolated regression fixtures covering authority, persistence, propagation, revocation, classifier failure, recovery and supported languages. Label simulation boundaries. | Requirement now |
| R · C | Contain routine issues automatically. Route uncertainty to qualified reviewers and escalate consequential or protected matters to the owner. | Behavior now |
| S · C | Preserve lineage from sources through transformations, verification and downstream decisions for expandable Database inspection. | Architecture now |

Revisit classifiers, benchmarks, thresholds, quarantine retention, runtime isolation and graph presentation before implementing each subsystem.

## E3 — Owner selected C for all 20 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Activate only task-justified capabilities within employee ceilings, valid grants and current restrictions. | Now |
| B · C | Derive proportionate execution mandates from existing requests, plans and policies. Capture objective, resources, effects, limits and completion conditions. | Architecture now |
| C · C | Allow necessary incidental fixes within scope. Propose meaningful expansions separately and escalate urgent concerns. | Behavior now |
| D · C | Expose tools relevant to the actor and current stage. Recheck authority independently at execution. | Milestone2.4 onward |
| E · C | Prefer specialized tools. Permit broader computer control only in explicitly authorized environments. | Principle now |
| F · C | Let employees request access. Independently verify necessity, alternatives, scope and duration before authorization. | Now |
| G · C | Check combined privileges across channels against approved baselines. Review repeated renewals and remove obsolete grants. | Now |
| H · C | Delegate routine administration within bounds. Reserve protected changes for the owner and independently review security-sensitive releases. | Now |
| I · C | Bound sessions, descendants, resource use and commitments across the whole assignment. Prevent duplicate work and allowance resets. | Now |
| J · C | Require progress or a changed approach for bounded persistence. Respect denials and route missing authority separately. | Now |
| K · C | Permit scoped strategy changes and isolated improvement trials. Independently authorize protected configuration and skill activation. | Boundary now |
| L · C | Graduate intervention from denying an action through task pause, capability restriction, suspension and broader isolation. Escalate immediately for severe risks. | Now |
| M · C | Contain the smallest sufficient affected set based on dependencies, including shared connectors, credentials and workers. | Now |
| N · C | Stop new dispatch, cancel supported work and descendants, revoke temporary authority and reconcile external effects. Distinguish local stop from confirmed containment. | Now |
| O · C | Distinguish resumable pause, execution stop, employee suspension, connection loss, removal and emergency containment. | Now |
| P · C | Suspend new work and delegation, contain pending effects, preserve evidence, isolate suspect memory and transfer responsibilities. | Now |
| Q · C | Revalidate recovery conditions and grants. Require independent review where warranted and owner-controlled reinstatement for serious confirmed incidents. | Principle now |
| R · C | Monitor cumulative authority changes and unusual activity deterministically. Investigate ambiguous signals before attributing misconduct. | Functionality now |
| S · C | Simulate proposed policies historically, observe and stage eligible changes without weakening mandatory controls. Enforce urgent protections promptly. | Now |
| T · C | Provide supervised, financial freeze, external freeze, read-only, offline containment and emergency stop modes. Preserve independent owner recovery and disclose unconfirmed external state. | Functionality now |

Use a common deterministic execution check. Revisit policy engines, thresholds, runtime termination, distributed stops, safety integration and interface details before implementation.

## E4 — Owner selected C for all 21 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Check meaningful transfers across people, projects, services, tools, machines and knowledge scopes. Use deterministic controls first and selective semantic review. | Now |
| B · C | Derivatives inherit applicable restrictions. Reduce only through approved transformations or appropriate independent authorization. | Now |
| C · C | Prefer scoped answers, limited fields and authorized outcomes over sharing underlying records. | Now |
| D · C | Hand off minimum relevant objectives, constraints, authorized evidence and open questions. Permit justified follow-up retrieval. | Now |
| E · C | Check actual model destination, sensitivity, purpose, retention and processing terms independently of read rights. Hold uncertain disclosures and preserve fixed assignments. | Milestone2.4 |
| F · C | Use approved purpose-specific minimization. Preserve originals and disclose material loss of meaning. Review uncertain transformations. | Principle now |
| G · C | Evaluate cumulative disclosures across related requests, recipients and channels. Prefer approved templates for sensitive analytics. | Now |
| H · C | Authorize supporting evidence independently, protecting even its existence when required. | Now |
| I · C | Segment meetings, evidence, follow-ups and minutes by participant eligibility. | Behavior now |
| J · C | Share approved coordination signals, authorized imports and scoped personal-side outcomes only. Exclude unrelated personal context. | Now |
| K · C | Preview consequential or unusual disclosures. Bind approval to actual recipients, destination, content, attachments and purpose. Recheck material changes. | Now |
| L · C | Bound recurring exchanges by workflow, recipient, fields, frequency and validity. Reevaluate expansions. | Policy now |
| M · C | Scope multimedia capture, inspect relevant embedded content and metadata, and restrict unsupported sensitive formats. | Architecture now |
| N · C | Protect traces, crash reports and support bundles through redaction, selective capture and separate export checks. | Now |
| O · C | Trace confirmed and potential downstream impact. Hold affected commitments and preserve unrelated or independently verified work. | Now |
| P · C | Isolate failures across connectors, credentials, services, workers, skills, knowledge and resource pools. | Architecture now |
| Q · C | Suspend correlated failures and probe recovery safely. Never silently repeat uncertain, protected or stopped actions. | Principle now |
| R · C | Check for common sources, models, skills and assumptions. Require independent methods or evidence proportionate to consequence. | Now |
| S · C | Track external disclosures, revoke available access, distinguish unknown copies and coordinate authorized correction without promising recall. | Policy now |
| T · C | Restore dependencies progressively, revalidate affected decisions and permissions, then resume eligible work after safe checks. | Principle now |
| U · C | Preserve flow relationships for on-demand inspection of transfers, transformations, authority, current access and downstream use across existing views. | Architecture now |

Revisit inspection libraries, provider profiles, privacy thresholds, recall APIs, recovery probes and visualization details before implementation.

## E5 — Owner selected C for all 22 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Maintain a local inventory of components, versions, capabilities, dependencies, approvals and consumers. | Now |
| B · C | Evaluate publisher, source, integrity and review history. Familiarity alone grants no execution authority. | Now |
| C · C | Preserve complete Codex and Claude originals separately from adaptations. Inventory instructions, resources, executable content, dependencies and unsupported features. | Milestone4 |
| D · C | Import inactive. Configure disabled, manual, suggested, adaptive or required use per employee or role after approval. Compare optional guidance with vanilla performance. | Now |
| E · C | Support itemized bundle review and selective grouped activation. Explain disabled dependencies and resulting limitations. | Now |
| F · C | Allow employee drafts and authorized isolated evaluation. Apply capability-based activation rules regardless of origin. | Now |
| G · C | Bind owner hook approval to triggers, effects, scopes, resources and failure handling. Reapprove behavioral changes, exempt cosmetic labels and retain Settings controls under A2. | Now |
| H · C | Permit scoped standing grants for routine project dependencies within reviewed manifests, sources and isolated environments. | Now |
| I · C | Inventory indirect dependencies and escalate meaningful source, behavior, permission, advisory or license changes. | Architecture now |
| J · C | Treat installation and build scripts as execution. Limit privileges, credentials and network access and verify results. | Now |
| K · C | Require explicit owner approval for installer downloads and new apps, extensions and plugins. Group named steps and reassess material changes. | Now |
| L · C | Separate owner MCP server approval, authentication, eligible tools, employee grants and individual action authorization. | Now |
| M · C | Apply common controls with local process isolation and remote endpoint, data and credential checks. | Now |
| N · C | Compare MCP capabilities with approved definitions. Hold new or materially changed tools and keep independent runtime enforcement. | Now |
| O · C | Limit automatic updates to verified compatible changes under standing grants. Reassess changed privileges, publishers, sources and effects. | Now |
| P · C | Test affected functionality and security in isolation, stage consequential updates and preserve recovery options. | Principle now |
| Q · C | Disable suspect versions, trace affected employees, knowledge and work, preserve evidence and recover selectively. | Now |
| R · C | Review model downloads, source, integrity, licensing, runtime, precision and custom code separately. Preserve assigned models. | Boundary now |
| S · C | Separate Pocket Firm contributions, independent verification, trusted release and signed updates. Protect running infrastructure. | Now |
| T · C | Extend the private Asset Library with reusable originals, scoped configurations, activation, evaluations and security status. | Functionality now |
| U · C | Check dependencies, user data, recovery and reproducibility before retirement. Revoke access and preserve required evidence. | Principle now |
| V · C | Present concise approval cards with evidence, differences, unknowns, selective approval and authorized safe trials. | Functionality now |

Revisit SBOM formats, scanners, publishers, rollout thresholds, model tooling, signing pipeline, marketplace scope and cleanup schedules before implementation.

## E6 — Owner selected C for all 19 decisions

| ID | Decision and purpose | Timing |
| --- | --- | --- |
| A · C | Keep a modular Rust/Tauri desktop core with SQLite and optional services. Extract only for measured needs. | Now |
| B · C | Adapt BMAD planning, GSD Core increments and ECC skills, learning and hooks. Review selective imports under E5. | Now |
| C · C | Use native bounded execution first. Compare LangGraph on representative workflows before committing to complex execution. | Before milestone6 graphs |
| D · C | Start with durable local operations. Reassess Temporal before distributed recovery becomes substantial. | Before distribution |
| E · C | Keep objectives, tasks, milestones, evidence and acceptance independent of replaceable runs. Completion alone earns no milestone credit. | Now |
| F · C | Keep one native employee and execution contract. External adapters cannot create shadow identities or authority. | Now |
| G · C | Use SQLite relationships and evaluate FTS5 in English and Korean. Add vector, graph or server storage only for measured deficiencies. | Now |
| H · C | Build minimal business definitions and compare NVIDIA Auto Ontology on authorized quantities, aliases, revisions, cost and evidence. | Milestones 3, 14 and 18 |
| I · C | Use a native authorization interface with narrow deterministic checks. Evaluate embedded Cedar first and OPA where warranted. | Before general policy engine |
| J · C | Use typed internal messages, controlled MCP tools and optional A2A for independent external agents only. | Now |
| K · C | Preserve portable Agent Skills originals and keep Pocket Firm authorization, customization and evaluation metadata separate. | Now |
| L · C | Retain native gateway and accounting. Connect direct providers, OpenRouter and optional compatible endpoints without transferring authority. | Now |
| M · C | Start with user-managed local runtimes on the owner's computer. Consider a managed runtime after benchmarks. | Direction now |
| N · C | Use embedded records with OpenTelemetry-compatible tracing and selected OpenInference conventions. External export remains optional. | Now |
| O · C | Coordinate applicable authorization, policy, flow, resources, finance, approval, verification and reconciliation through a common execution path. | Now |
| P · C | Journal events transactionally with explicit authorized consumers and deduplication. Events grant no authority. Defer external brokers. | Now |
| Q · C | Keep core installation self-contained. Isolate optional runtimes behind versioned interfaces with informed authorization. | Now |
| R · C | Compare adoption, integration and native alternatives on need, overlap, correctness, security, maintenance, performance, costs, packaging, portability, data control, replacement and license. Scale review to impact. | Now |
| S · C | Introduce eight logical responsibilities incrementally as existing areas change. Avoid a service split or wholesale rewrite. | Direction now |

## E7 — Implementation roadmap and review · Owner selected C for all 15 decisions

See [architectural reconciliation](architecture-reconciliation.md) for A1–E6 coverage, conflicts, evidence gaps, proposed increments and decision gates. Framework evaluation is a commitment to compare, not evidence of a completed benchmark.

A. Introduce module boundaries incrementally.
B. Share execution infrastructure with distinct conversation and assignment origins.
C. Permit standing preparation and validation of drafts. Require exact owner approval for each outgoing business message. This limits E4 L.
D. Ratify all eight B5 defaults at their stated stages.
E. Verify routes independently. Keep initial direct trials, separate OpenRouter and Jev checks.
F. Deliver capabilities with their safeguards.
G. Use a dedicated Organization canvas and shared inspector.
H. Show expandable departments and leads with employee zoom.
I. Stage structural edits with preview, apply, cancel and authorized undo.
J. Visualize before delegation and deliver interactive restructuring in milestone5.
K. Keep one accountable manager and scoped temporary project links.
L. Adopt the five increments in the [reconciliation](architecture-reconciliation.md).
M. Bound 2.4 to role-aware text conversations, accounting and cancellation.
N. Compare frameworks behind replaceable interfaces before adoption.
O. Require targeted risk-based evidence and milestone regression gates.

These decisions authorize planning direction only. Live calls and purchases require separate approval.

### Milestone2.4 — Why employee conversation comes first

E7 B, D, E and L–O apply here. The owner should be able to ask an employee a question, continue the conversation and inspect the cost without creating a project. For example, asking an engineer “What information would you need to compare two suppliers?” can produce a checklist. It gives no authority to open quotes, create an assignment or contact suppliers. A subsequent proposal belongs to 2.5.

**Starting point.** The [desktop composer](../src/Chat.tsx) reaches the Tauri conversation command and [local chat storage](../src-tauri/src/chat.rs). Saved text alone gives no evidence of inference. Earlier work demonstrated [controlled supplier execution](reviews/2.3.6.md) with simulated transport. Its assignment requirement makes direct reuse incomplete. Creating a draft for every greeting would distort project history. A separate chatbot would duplicate accounting, stop and recovery controls. We chose one execution path with two explicit origins.

| Increment | Technology and reason | Evidence required |
| --- | --- | --- |
| 2.4.1 · AC089 | Rust, rusqlite and [SQLite v13](../src-tauri/src/conversation.sql) keep text, speaker links and execution identity together locally. One employee thread per company, one active turn per thread. A stable client key distinguishes duplicate delivery from a deliberate repeat with a fresh key. | [Controlled review](reviews/2.4.1.md) covers upgrade, rollback, restart, isolation and duplicate writers. The internal helper remains disconnected from desktop sending. |
| 2.4.2 · AC090 | Reuse the Rust connector contract, fixed employee model and shared integer micro-USD accounting. Keep role instructions short and include only authorized recent thread text. No separate classifier call for ordinary chat. | Simulate transport and fixture data. Exercise real request construction, authorization, reservation, parsing, one linked reply and settlement. Deny mismatches, duplicate dispatch, overspend and silent fallback. |
| 2.4.3 · AC091 | React and TypeScript reuse the shared composer and employee sidebar. Tauri IPC keeps credential access and provider selection checks in Rust. Stream text only where supported. | Review English and Korean pending, blocked, streaming, failed and completed states. Show omitted context, unsupported materials and disconnection above the composer. Preserve profile and work navigation. |
| 2.4.4 · AC092 | Persist attempt state in SQLite. Combine stop checks with restart reconciliation because a local cancellation cannot establish what the provider processed or billed. | Interrupt before and after dispatch, during streaming and on logout, company switch or disconnect. Preserve incomplete output and uncertain charges. No automatic resend. |
| 2.4.5 · AC093 | Use the existing [Windows credential vault and WinHTTP transport](../src-tauri/src/provider_windows.rs) for approved hosted routes. Direct provider accounts and OpenRouter have separate credentials and billing evidence. | Owner tries non-sensitive text after controlled gates. Verify OpenAI and Anthropic separately, plus OpenRouter if offered live. Inspect actual model, response and usage or unresolved billing. Missing access leaves that route open. |

**Integration rationale for 2.4.2.** At the 2.4.1 checkpoint, [inference::execute](../src-tauri/src/inference.rs) requires a positive assignment ID and [accounting validation](../src-tauri/src/accounting.rs) joins a running assignment. Carry a typed assignment or conversation origin through both checks. Resolve the employee from the stored origin, verify company, turn, session, active employee and fixed profile, and retain the original assignment checks. Reject mismatched origins before reserving funds. Never invent an assignment ID or bypass validation. Test both paths.

**Target flow for the controlled demonstration.** Labels indicate the intended 2.4.2 test boundary. AC089 and AC090 have passed. See the [2.4.2 controlled review](reviews/2.4.2.md).

```text
Synthetic owner input and model metadata              SIMULATED
  → thread, turn, role and bounded context           REAL
  → session origin, access and budget checks         REAL
  → fixed connector and request construction         REAL
  → external provider transport and response         SIMULATED
  → validation, linked reply and usage settlement    REAL
  → desktop interaction / live billing               UNTESTED until later gates
```

The cumulative $25 development ceiling spans companies, routes, retries and milestones. Check remaining exposure before any approved trial. No automatic top-up. Legacy messages, files, recordings and personal assistant data stay outside model context by default. Role guidance supplies a working perspective. Verified skills, wider memory and autonomous actions have separate gates.

**Deferred technology choices.** A bounded conversation can use native Rust and SQLite without adding a workflow server. Revisit LangGraph for complex branching before milestone6, Temporal for distributed recovery, and retrieval indexes when measured context gaps justify them. Evaluate Jev separately for typed decisions. No benchmark result or framework adoption follows from this plan.

## Roadmap revision after 2.4.2 · Owner choices C, C, B, C, C, C, C

| ID | Direction and rationale |
|---|---|
| A · C | Keep completed work and rebuild remaining delivery around approved architecture to avoid repeating verified work. |
| B · C | Define demonstrable capabilities and dependencies now. Finalize detailed technical contracts immediately before implementation with current evidence. |
| C · B | Expand into as many separate milestones as necessary. Preserve references to earlier work. The [roadmap](implementation-roadmap.md#release-boundaries) proposes 20 milestones. |
| D · C with explicit owner review | Keep prior research and reopen each relevant decision with the owner individually before implementing it. Present rationale, alternatives and evidence. Record Keep, Revise, Defer or Reject and preserve superseded entries. A previous C is a baseline, never an automatic new answer. |
| E · C | Link [individual decisions](decision-traceability.csv) to packages and cases so missing implementation and evidence remain visible. |
| F · C | Review [technical gaps](implementation-gaps.md), resolve blockers before dependent features and schedule the rest. |
| G · C | Prioritize practical general-purpose work. Use supplier comparison and an early parallel software change to validate different kinds of work. |

Use the [owner review protocol](delivery-register.md) and [technology register](technology-evaluations.md). The expanded plan is open to revision. The next package has no recorded implementation approval.

## Milestone numbering revision

Use consecutive numbers 1–20 and a maximum of three numeric components. Use named review steps for smaller subdivisions. The interactive hierarchy is milestone5, daily-use MVP is milestone10 and release is milestone20. Earlier decision references now use current milestone numbers. Git history preserves prior wording. Use ReviewPackage in the [decision matrix](decision-traceability.csv) and the [delivery register](delivery-register.md) for current sequencing. Architecture IDs and acceptance IDs stay unchanged.

## 2.4.3 owner review

1. E7.M · C accepted. Use the actual desktop interface and Rust conversation path in a clearly labeled development-only review environment launched from the terminal. Use disposable SQLite storage, isolated accounting and simulated provider transport with controllable delays, errors and interruptions. This lets the owner evaluate interactions without paid calls or synthetic activity entering real company history, knowledge or budgets. Verify isolation under AC091. Live inference remains gated by AC093.

2. E7.B · C accepted. Show a pending message immediately. Reconcile it with the authoritative SQLite turn returned through Tauri IPC using one stable request key. Use one backend writer, suppress duplicate submissions and preserve editable text with an inline reason on rejection. Recover confirmed state on restart and check uncertain submissions before retrying. Verify under AC089–092. This keeps the composer responsive without duplicate writes or model calls.

3. A5.A.F · C accepted. Keep history readable and drafts editable. Block sending while unavailable. Show a persistent reason and relevant recovery action above the composer. Use green for available, yellow for temporary problems, red for intervention and gray for intentional disablement, with text labels. Direct missing assignments and retired models to employee editing, credentials to key management, and funding or budget limits to their respective controls. Offer retry for network and service failures, showing provider wait times when known. Use confirmed metadata and deterministic checks without inference. Availability can recover automatically. Never substitute models or resend automatically. Verify under AC091–092.

4. A5.A.A1 · C accepted. Discuss possible work through the existing response, with no second classifier call. Do not create assignments, invoke tools, present action cards or claim execution. Revisit proposals in 2.5.
5. E7.F · C accepted. Keep files and voice local. Warn before sending and require an explicit text-only choice. Indicate omitted conversation history. Never imply inaccessible material was analyzed.
6. E7.A · C accepted. Use scoped Tauri channels for worker progress and reconcile against authoritative SQLite reads. Allow independent employee conversations across navigation without polling.
7. E7.O · C accepted. Use targeted security and backend evidence with an interactive bilingual review. Include a development-only selector for normal, slow, streaming, long, network failure, rate limitation, budget, disconnection and interruption scenarios. Complete live approval separately.
## Milestone 2.4 · owner decisions for recovery and readiness

The owner selected C for all four remaining questions. Group the offline review of 2.4.4 and 2.4.5. Live provider calls including metadata require separate explicit approval.

- D · Send ordinary messages immediately. On steering, interrupt once and consolidate rapid follow-ups after 650 ms of quiet. Preserve individual owner messages and ordered context.
- H · Count the full bounded pending exposure against both budgets. Continue within the remaining allowance. Deny unknown or untrustworthy exposure. Reconcile once against an authoritative receipt.
- K · Restore drafts and partial output, reconcile durable state on restart and never replay interactive sends automatically.
- L · Stop interactive conversations on logout or company change. Preserve isolated records and charges. Independent background authority remains deferred to the worker milestones.

## 2.4.6 — Normal live employee conversations

Owner selected C for all 19 decisions. [Interactive design review](prototypes/Pocket-Firm-Conversations.html) precedes implementation. The AC093 authorization covered only the two isolated calls. No further provider access or spending is authorized by this record.

| ID | Agreed behavior |
| --- | --- |
| A · Activation | Owner revision — live chat defaults on for eligible employees. Retain individual exclusions and later explicit opt-outs. Migrate unchanged legacy off defaults once. Never replay local messages. Show local/live status and provide a company kill switch. |
| B · Spending | Scoped standing approval starts at $0.05 per message, $1 daily and $10 monthly. Above the message threshold ask once for that request. Enforce period limits and the independent $25 development ceiling. No automatic recharge. |
| C · Ownership | Finance controls limits. Providers shows connection and usage, profiles show employee cost and conversations show relevant receipts from one ledger. Funding stays in 2.7. |
| D · Routes | Verify each chat route separately, starting with OpenAI and Anthropic. Gate Gemini, Grok, Meta Llama and Muse and each OpenRouter route independently. Keep Jev specialized. A valid key alone is insufficient. |
| E · Registry | Backend verifies exact route, capabilities, context, streaming, retirement, pricing confidence, freshness, input, output, cache, reasoning and extras. Block automatic spend on stale or unknown rates. Prioritize GPT-6 Luna verification before eligibility. |
| F · Identity | Assemble company, department, role, working style, relevant context and owner prompt locally. Support distinct lead and specialist behavior. Defer advanced editing. |
| G · Context | Prioritize corrections and current objectives. Start with 10% instructions, 20% objectives, 50% recent exchanges and 20% relevant history. Redistribute spare space. No summary call. |
| H · Retention | Preserve full history locally. Show omissions, allow pins and explicit restoration. Defer approved summaries to Database. |
| I · Threads | Migrate existing history into a private thread per employee. Resume latest active thread. Support new, rename, archive and reopen with independent context and local first-message titles. |
| J · Switching | Attribute replies and model transitions. Recompute limits and costs. Recheck disclosure across providers with fresh context or explicitly selected eligible history. |
| K · Output | Quick 1024, Standard 4096, Detailed 8192 and configurable Extended with approval. Clamp to model and spending bounds. Expose reasoning effort when supported. |
| L · Discussion | Clarify and advise only. No claims of execution, tools, assignments or classifier calls. Structured proposals follow in 2.5. |
| M · Materials | Preview opt-in text and source with sensitivity, permission and cost checks. Keep unsupported files and audio local. Require explicit text-only send when excluded. Defer image, PDF, transcription, video and repository ingestion. |
| N · Interface | Keep the pixel office and sidebar. Support Markdown, lists, tables, safe links, copyable code, streaming, steering, stop, regenerate, timestamps, composer focus, expandable content and expanded chat with shared tooltips. |
| O · Receipts | Show compact cost with expandable model, token, cache and timing details. Distinguish estimated, confirmed, pending and unavailable. |
| P · Legacy | Old local messages stay readable and private. Default to fresh context. Allow explicit review of selected or all eligible messages. |
| Q · Recipient | Direct chat needs an accountable employee. Department chat needs a designated lead and scoped context, company chat a configured executive and assistant chat a real integration. Explain missing recipients. Shared rooms remain local. |
| R · Disclosure | Bind reusable approval to provider, model, company, department, recipient, history, material policy and spending bounds. Preview exact outbound context without credentials. Protect unknown and sensitive content. |
| S · Evidence | Run targeted role, context, migration, rollback, concurrency, failure, security, disconnect, reassignment and bounded stress checks. Separately authorize capped live multi-turn, streaming, steering and usage verification. |

**2.4.6 design revision.** Use stored department themes and the existing Work, Profile, Chat order. Label the outbound preview “What the AI sees” and explain which messages leave the device. Keep routine costs in the ledger. Show inline estimates and receipts for significant work only. The prototype uses the approval threshold or Extended mode as a provisional trigger. Keep Finance in settings and preserve the active chat and draft during spending decisions.

### 2.4.6 — Conversation context review

Owner approved A option C and B–F. This supersedes the always-visible request preview shortcut. [Interactive prototype](prototypes/Pocket-Firm-Conversations.html)

- A. Manage context automatically with optional owner overrides scoped to the conversation.
- B. Right-click or use message actions to pin, unpin, exclude, restore or correct. Keep the original local record and identify superseded content. Start fresh without deleting history. Defer Save to Database proposals until knowledge ingestion exists.
- C. Protect company policy, security boundaries and employee identity/instructions. Include permitted objectives, corrections and pins, relevant history and the current message in priority order. A pin cannot grant access.
- D. Hide the initial context button. Put New chat, Rename, Pinned messages, Manage context, Start fresh and Archive in the conversation menu. Show automatic selection, recent and earlier history, exclusions and materials. Put the next request preview and technical details one level deeper.
- E. Stay silent for ordinary selection and routine omissions. Flag pins that cannot fit, clarify detected contradictions, obtain consent for provider changes involving history, estimate unusual spend and request access for restricted information. Never silently share protected data.
- F. Use deterministic recency, corrections, pins, thread boundaries and capacity checks. No additional model call. Revisit semantic retrieval, approved summaries and knowledge relationships under the Database processing budget.

Owner revision · Offer normal employee chat across assigned text-capable models except Jev. Preserve route verification, provider consent, fixed OpenRouter upstream, spending approval and exclusions. Place response length inside the sticky composer alongside Material, Voice and Send.
