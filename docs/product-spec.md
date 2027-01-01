# Pocket Firm product specification

**Version 1.0 · Approved planning baseline · milestone1 accepted · milestone2 in progress**

The [architecture log](architecture-decisions.md) records subsequent decisions and provisional defaults. The [E7 review](architecture-reconciliation.md) records approved delivery changes. Architecture and specification identifiers are separate.

### Office design amendment · milestone1

The approved isometric office study supersedes the original grid layout. Use a single fitted floor at a time, up to four accessible representatives per team, real counts and a distinct expanded department interior. A department has one interior with up to 32 employees. Preserve existing records during migration. Physical placement is independent of team identity.

Reserve the first-floor Executive Office for exactly two permanent characters, the CEO and one personal assistant. Both have customizable appearances and are excluded from employee totals. The CEO remains seated with a visible Away indicator while away. The assistant seat can be disconnected or connected to one assistant. A character alone grants no authority.

Plan office uses contextual hover tooltips, a pinned planning sidebar and a bottom furniture tray. Owner desk sits beside alerts and includes Now, People, Rulebook and Security. Review the overview before implementing the planner, movement, interiors and full sidebar integration.

Pocket Firm lets one owner run a company of AI employees from a desktop office. The owner sees who is working, delegates directly or through an optional assistant, inspects evidence and intervenes when decisions exceed delegated authority.

This is intended behavior, not implementation status. Requirements reflect agreed direction. **Reference** details preserve the demo and handoff where compatible with later decisions. **Proposed** choices and **Open** questions need validation. Numerical examples do not set defaults.

[Office](#office) · [Organization](#organization-and-access) · [Information protection](#information-protection) · [AI API calls](#ai-api-calls) · [Incidents](#incident-response) · [Execution](#execution) · [Database](#database) · [Retrieval](#d7--retrieval-and-context-construction) · [Recovery](#d13--recovery-portability-and-continuity) · [Database UI](#d14--database-navigation-and-search) · [Governance](#governance) · [Owner protections](#owner-protections) · [Acceptance scenarios](#acceptance-scenarios) · [Open decisions](#open-decisions)

[Runtime](#ai-runtime-and-model-providers) · [Owner absence](#r5--owner-absence-and-restart) · [Business operations](#business-operations-scope) · [Finance](#finance-and-company-economics) · [Product principles](#product-principles) · [Employee management](#employee-management) · [Skills and experience](#skills-and-experience)

[Operations and Project Management](#operations-and-project-management) · [Company Asset Library](#e17--company-asset-library) · [Settings and UX](#application-settings-and-user-experience)

## Product principles

Simulate a company where it makes work easier to understand, manage or enjoy. Keep the pixel office central. Make delegation, progress, decisions and results easy to reach. Reveal management settings on demand and keep technical controls under Advanced.

Automate routine administration with conventional software. Require a purpose and spending limit for inference. Use one evidence history across views. Ground completion and competence in observed results. Enforce safeguards quietly, surface consequential choices and preview changes with recovery options where possible.

## Office

### O1 · Visual contract

Use PocketFirm-Office-Reference.html as the starting point for a recognizable pixel office. Allow creative freedom in layout, proportions, palette, rooms and visual details. Retain readable controls and agreed interactions, including single-click inspection in the right sidebar. Compare screenshots and click behavior at matching viewport sizes. Replace the server rack's SynapTrace sign, tooltip and panel title with **Database**.

External reference fingerprint for PocketFirm-Office-Reference.html (SHA-256) — 9B47B8269A2D5426C7F2E8AE17A32E9EAE2EDC77B345893116DF5A4B28026712. StudioHQ-Codex-Handoff.md provides supporting context. Owner decisions take precedence over both inputs.

Live views use actual records and runtime events. Show empty, unknown or disconnected states honestly. Isolate development fixtures and hypothetical trials from company records.

### O2 · Factories

Generate departments from presets, editable copies or a neutral blank room. Save reusable templates for layouts, capacity, doors, signage, palette, furniture and equipment. Instantiate only selected departments. Preserve connected paths as rooms grow.

Keep Product, Engineering, Research, Marketing & Growth, Design, Finance, Legal & Ethics and Strategy & Planning as reference designs. Keep Operations accessible from its bookshelf. Add HR, Customer Support, Data Analytics, InfoSec, QA and HSE presets. Proposed visual cues include interview seating, headsets, dashboards, monitoring stations, device benches and PPE racks respectively. Sales, Procurement and separate Operations rooms remain candidates.

Store a persistent character seed and customizable appearance layers including hair, face, clothing, uniforms and accessories. Support owner and assistant avatars. Movement and activity reflect actual work. Appearance conveys no authority.

### O3 · Reference interactions

| Surface | Expected behavior |
|---|---|
| Lobby | Up to four representatives per department with full headcount on the sign. Click a sign for the floor, an avatar for the sidebar and back to return. Expand floors as staffing grows. |
| Top bar | Company, day, known token balance, spending, earnings, notifications, Rulebook, Security and Settings. Label estimates. |
| Owner and assistant | Show the connected assistant beside the owner when present. My Requests links chats to work and results. The assistant shows a read-only plan, Change schedule and chat. |
| Composer | Default to the connected assistant or direct company requests. Target employees or active meetings. Support text and planned voice input. |
| Employee | Show role, department, status, clearance, effective rules, skills, schedule, chat, queue, milestones and restrictions. Assign, reassign and cancel one-time or recurring work. |
| Operations | Open projects and assignments from the bookshelf. Link staffing changes to the same Organization editor used from the office. |
| Boardroom | Select participants across departments. Show seating, speaker, discussion, decisions and outputs. |
| Creative Room | Available employees discuss topics, save ideas linked to source conversations and return to work. Bound discussion costs. |

### O4 · Assistants, providers and reporting

Support no assistant or one existing provider at a time, Dot or Duet where compatible. Keep direct owner control. On switching, revoke prior sessions, check compatibility and reconfirm sensitive grants. Preserve company history and configuration without transferring private memory. Distinguish assistant initiative, relayed instructions and verified owner authorization. Scope mandates by action, autonomy, limits and expiry. Configure each resource and action independently from disabled through read, suggest, draft, execution with approval and bounded autonomy. Separate personal and company contexts. Planning from priorities, calendar and carryover, reminders, voice dictation and spoken briefings are in scope.

Settings includes Connections, Assignments and Usage. Persist profiles and model IDs. Support assistant, employee and new-hire defaults independently. Resolve affected assignments on disconnect. Keep provider secrets outside business records in a desktop credential store. Validate actual support for OpenAI, Anthropic, Google, GitHub Copilot, local and custom endpoints before offering connections.

Use one notification record across lobby, floor, roster and inbox. Markers open the originating item with related work and actions. Red ! counts until resolved, amber i until acknowledged, green ✓ reports never count. Employees report to heads and the optional assistant summarizes. Preferences inherit from company through department and employee to task. Protected alerts bypass filtering and remain accessible without the assistant.

### O5 · Navigation and defaults

Use eight destinations through existing office objects, the top bar, contextual panels and expandable navigation. Avoid eight permanent buttons over the canvas. Keep Settings on the gear and detailed AI costs behind the usage indicator. Offer owner-selected configuration presets and advanced controls within R1. Memory modes in A6 remain independent.

| Destination | Everyday use |
|---|---|
| Office | Observe live activity, chat and meet |
| Organization | Edit hierarchy, employees, skills, performance and reserve |
| Operations | Delegate projects, monitor tasks, inspect workspaces and integration |
| Database | Explore knowledge, decisions, history, lessons and understanding |
| Resources | Browse company assets and manage applications, accounts, computing, workstations, mounts and subscriptions |
| Rulebook | Read and edit rules, inspect exceptions and run simulations on demand |
| Security | Inspect effective access, connected resource restrictions, Vault, incidents and recovery |
| Review | See briefings, decisions, approvals, trajectory, needs attention and audit search |

Use one prioritized queue with permission-filtered views in Review and Database. Include significant blockers, security alerts, unverified outcomes, disputes, learning candidates and reconsideration. Preserve protected alerts. Prefer existing knowledge, structured handoffs, direct questions and independent written input before spending on group discussion. Preserve owner-convened meetings with explicit stopping and cost limits.

### O6 · Office layout and expansion

Start with the reference office template. Offer generated and custom layouts, configurable floor dimensions, expansion along both axes and additional floors with navigation. In visual editing mode support grid-based drag-and-drop, property panels, automatic furnishing, undo and redo. Check collisions, doors, accessibility and connected paths before applying changes. Visual customization carries no simulated costs or currency.

A vacant room may stay furnished, become unassigned or be removed. Assign desks by default and allow shared desks, temporary stations and manual seating. Layout and seating changes preserve employee identities, responsibilities and permissions. Keep the reference camera as default. Support wheel zoom, drag-to-pan, department focus, a large-office minimap and reset view.

### O7 · Character generation and continuity

Preserve the reference pixel style and proportions while expanding variations and animation frames. Assemble predefined pixel-art layers locally with no AI calls. Support presets, seeded randomization, manual editing and saved appearances. Include skin tone, facial features, hair style and color, facial hair, clothing, uniforms, glasses, hats, accessories, body variations, department equipment and color palettes. The decorative owner avatar uses the same factory with optional distinctive presets and accessories.

Allow department dress codes and individual clothing overrides. Keep personal clothing separate from the uniform layer. Preserve appearance through role changes and restoration. On department transfer update only the department clothing layer, respecting individual overrides. If the destination has no uniform, reveal the saved personal clothing. Never reroll the character or automatically replace equipment or accessories. Personality affects working behavior only. Expressions, movement and idle animations never encode personality.

### O8 · Department hierarchy and templates

Create departments from presets, editable copies or a blank template. Any department can expand into nested subdivisions within H1 depth limits. Start Engineering as one general department. Add disciplines as needed, such as Systems, Mechanical, Electrical, Embedded, Software, Controls, Robotics, AI/ML and Manufacturing Engineering. Software can subdivide further into Frontend, Backend, Mobile and Infrastructure. No preset requires empty rooms or additional hires.

Offer editable organization templates for software, consumer electronics, robotics, manufacturing, logistics and custom businesses. Allow selection of individual departments at creation or during expansion. Support shared rooms, separate rooms, dedicated floors and nested interiors. Show subdivisions and unique employee counts on parent views. Room placement and project membership do not change reporting lines, uniforms or access.

### O9 · Furniture and shared facilities

**Approved company overview.** Use the saved department theme for colors, uniforms and signature equipment even after renaming or moving a team. Compare wall rows, connected clusters and combinations of both. Favor perimeter rows in narrow areas. Join central desks in facing groups of two, four or six with chairs on the outside. Keep entrances, equipment fronts and routes to seats clear. Reserve wall space for equipment and leave gaps between groups. Prefer an accessible arrangement to filling every tile.

Allow one signature fixture in small rooms, a second at nine tiles, a third at sixteen and a fourth (shared worktable) at twenty-four. These are ceilings. Reduce optional equipment when staff or geometry require the space. Decorative fixtures have no operational effect. Recompute automatic furniture locally without AI calls. The overview represents up to four employees per department independently of roster capacity. Keep the executive suite and shared rooms on their own layouts.

**Longer-term furniture controls.** Use a built-in furniture library only. Preserve the reference architecture while differentiating disciplines through palettes, equipment, signs and decorations. Automatically furnish to specialization, dimensions and staffing. Allow manual placement and preserve edits as staff change. Fit new desks into safe free space first. If insufficient, preview expansion for owner approval without rearranging the existing room.

Mix decorative objects and permission-checked shortcuts. Desks open workstations, whiteboards show plans, test benches show verification and storage racks show inventory. Preserve the Operations bookshelf under O3. Furniture never grants capabilities or gates work. Departments can share meeting rooms, laboratories, prototype workshops, testing rooms, studios and warehouses without merging reporting lines or access.

Save and apply layout, furniture, positions, skills, workflows and configuration independently in reusable department templates. Exclude live credentials and permissions. Apply K1–K2 review before activating skills.

### O10 · Movement, inspection and live activity

Show one avatar per employee representing their highest-priority active assignment. Move purposefully between relevant desks, rooms and facilities. Unassigned employees may wander along accessible paths. Keep idle motion subtle, free of AI calls and independent of personality. Never invent conversations, tasks or progress. A waiting, blocked or suspended assignment remains visible as such. Work starts and continues independently of movement, camera and rendering.

Single-click an employee to stop their avatar walking and open the right sidebar with current activity, all parallel sessions, progress and blockers. Keep the sidebar live. Resume movement on deselection or closing the inspector. Selection never pauses real work. Provide separate pause, redirect and Stop Execution controls. Keep employee actions accessible by left click without requiring right-click menus or avatar dragging. Layout editing and hierarchy transfers retain their own controls.

Offer optional brief previews of real messages. Click to inspect the full authorized conversation even when preview text is disabled. Link live workstation views, notices and meetings to their existing actions. Allow optional click-to-move for the decorative owner and automatic attendance when joining a meeting. Avatar location never limits control.

Prioritize accurate status indicators and basic movement. Add inexpensive shared animation loops where practical. Specialized poses for coding, research, design and review may be skipped. Preserve the original office look with optional day/night lighting, monitor and equipment effects and subtle scenery. Adapt detail to zoom and load, support configurable frame rates and suspend offscreen rendering without suspending execution.

## Application Settings and User Experience

### U1 · First launch and guided office tour

**Implemented in milestone2.2.1.** Show Log in and Create account together with a language dropdown supporting English and Korean. Check username availability before recovery setup. Create the local owner before creating a company. Never assign a pre-existing office automatically. Default the editable company name to Pocket Firm. Offer a furnished or empty layout and optional provider settings on entry. Enter the newly created office directly. Returning owners choose from their own companies. Trusted sign-in skips the password until explicit logout or loss of the device credential.

**Deferred tutorial (AC031).** Offer a game-style walkthrough on the actual default company overview after office entry. Dim the surroundings with a translucent gray overlay, highlight one real control and point to it with a pixel-art pointer. Show one concise instruction at a time. Follow the target on resize, zoom and panel changes.

Guide the owner through finding an employee, opening the right sidebar, preparing a task, checking approvals and locating Stop Execution. Adapt to an empty office or disconnected provider. Offer Back, Next, Skip and replay from Settings. Keep emergency controls accessible. The tour itself never dispatches paid work, grants permission or sends messages.

### U2 · Navigation, startup and settings

Keep O5 navigation, optional expandable menu and universal search. Offer compact, standard and detailed views with progressive disclosure. Group searchable settings under General, Company, Appearance, AI Providers, Resources, Finance, Database, Security, Notifications, Storage, Integrations and Advanced. Explain advanced options, defaults, dependencies and invalid combinations. Preview the scope of a reset before applying it. Preserve protected approvals.

Configure Windows startup, background operation and system tray behavior. Distinguish closing the window, pausing work and quitting the runtime. Indicate current runtime state, ongoing work and the impact of quitting. Preserve R5 unattended operation and restart checks.

### U3 · Approvals and notifications

Use the shared Review queue as the central approval inbox. Group related items by purpose and urgency. Open exact action details, consequences, cost and evidence from each item. Preserve individual decisions, including B4 approval for every external message. Reading, dismissing a notification or waiting never approves anything. Offer configurable in-app and Windows alerts, urgency thresholds, quiet hours and consolidated briefings. Keep protected alerts visible and sensitive details out of notification previews.

### U4 · Language, appearance and sound

The prototype supports English and Korean across user-facing flows, including the tour, settings, validation, errors, approvals and recovery. Support Hangul input, readable font fallback and wrapping. Keep interface language, employee communication and document output independently configurable. Preserve original evidence and identifiers across language changes.

Default to the office reference theme. Offer light and dark variants, palette customization, accessible contrast, reduced motion and keyboard navigation. Pair color and sound cues with readable states. Interface sounds, notifications, office ambience and lo-fi background music start disabled with independent volume and mute controls. Remember preferences across launches.

### U5 · Truthful status, errors and updates

Every user-facing operation needs a defined outcome for success, partial completion, denial, cancellation, interruption, failure and unknown state where applicable. Cover validation, permissions, unavailable tools, provider limits, network loss, storage, concurrency, corrupt data and recovery. Include a generic fallback for unexpected or unclassified errors. Distinguish a failure to observe an action from a confirmed failure of the action itself.

Show what was attempted, what is confirmed, what remains unknown, affected work, possible side effects or charges, and the safest next check. Label suspected causes. Preserve drafts and checkpoints where possible. Never fabricate progress, completion, a diagnosis or a safe retry. If a send times out, show “Delivery unconfirmed” and reconcile before retrying. Offer expandable redacted diagnostics with timestamp and reference ID. Report errors without requiring an AI call.

Check for Pocket Firm updates automatically and notify the owner. Require explicit approval before installation. Show changes, downtime and migration impact. Preserve company data and a verified recovery point before migration. Offer rollback where compatible and disclose limits before installation. If an update fails, show the verified running version or an unknown state and provide recovery options.

## Organization and access

### H1 · Organization tab

Subdivision heads are optional. Where a post is unfilled, the nearest assigned manager up the hierarchy is accountable, ultimately the owner. Show that manager in the inspector. Project leads coordinate deliverables across temporary teams. Employees can serve several projects while retaining their primary department and manager. Recheck any requested project access independently.

Give the owner an expandable, searchable hierarchy with zoom, drag-and-drop transfers of people or branches, vacant positions and an employee inspector. One primary department and accountable manager per employee below the owner. Secondary teams and cross-project assignments have separate scope and duration. Distinguish solid reporting lines from secondary links. Show the optional assistant beside the owner, outside the chain of command.

Make Organization → Hierarchy an interactive family tree. Start at the owner, expand departments into leads and employees, pan the canvas and focus a search result by opening its ancestors. Select a portrait to inspect that employee in the existing right sidebar. Offer a manager picker alongside dragging. Stage changes until the owner or authorized lead reviews the impact and applies them. Closing a branch only changes the view.

Support flat through nested structures with owner limits on depth, direct reports, team creation and management positions. Heads can adjust assignments and structure within these limits. Changes affecting other departments or expanding authority require higher approval. Reject cycles and orphaned reports. Titles and reporting lines confer no data access.

Offer Hierarchy, Employees, Access, Roles and Delegations views. Overlay authority, information flow, project, cost and workload on demand. Edit via employee or resource, including bulk changes. Preview draft structures, affected tasks, grants gained or lost, approvals and costs before applying. Revoke obsolete rights on transfer, review surviving project assignments and record the change. Undo reversible changes through current authorization checks.

### H2 · Effective permissions

| Dimension | Decision |
|---|---|
| Clearance | L0 Public, L1 Internal, L2 Confidential, L3 Restricted, L4 Highly Restricted, L5 Owner Restricted. L5 alone never confers ownership. |
| Sector | Require membership or a specific grant for relevant sectors and subsectors. Sector clearance cannot exceed the employee ceiling. |
| Action | Evaluate discovery, reading, editing, deletion, execution, sharing, exporting, approval and grant administration separately. |
| Context | Check assignment, purpose, resource, destination, environment, time, quantity and budget. Explicit prohibitions prevail. |
| Delegation | Keep requesting, approving, executing, receiving results and granting access separate. Preserve requester and intermediary identities. No self-escalation or implicit onward delegation. |

Display standing, eligible and currently active rights, their sources, limits and effective denials. Heads may assign owner-approved templates and temporary low-risk internal grants within their mandate. Reserve ceiling changes, sensitive sector expansion and greater grant authority for the owner. Evaluate combined capabilities across employees, related workflows, time and subordinate grants against the approved baseline. Flag repeated renewals, unsafe combinations and gradual expansion. Remove stale rights.

### H3 · Just-in-time access

Keep routine low-risk access standing, project rights project-bound and sensitive rights tied to specific milestones. The employee proposes the need. An independent runtime checks the authorized task, current milestone, resource catalog, alternatives, existing rights and cumulative exposure. Prefer an approved answer or aggregate over raw access. Minimize fields, rows, operations, uses, duration and destination. History informs the check but grants nothing.

Automatically activate eligible, evidenced requests within policy. Route unusual eligible needs to the head, protected expansions to the owner and prohibited actions to denial. Recheck at use. End grants at the first applicable time, use, task or session boundary. Suspend on pause or reassignment. Revalidate on resume, restart, policy change and handoff. Isolate stale contexts and confirm revocation at external services. Flag unconfirmed revocations. Recurring needs require review of standing policy.

## Employee management

### M1 · Create and customize

**Professional defaults.** Department and role are the only required inputs for specialization. Keep the existing hiring fields. Selecting a supported role automatically supplies a short, editable brief covering responsibilities, expected deliverables and what to escalate. A generic role can use the department alone. Keep these defaults local and deterministic. No extra setup step or inference call. In Advanced settings, show the effective brief and its source, allow individual changes and restore the role defaults. Keep mandatory policies outside this editor.

For custom roles, look for a compatible reviewed template locally first. Combine only relevant defaults. If the match is ambiguous, retain the custom title and department context and offer suggestions without silently choosing a profession. Optional AI assistance for missing specialization requires the owner's approval before a call and an editable preview before applying it. A title alone never establishes leadership authority, tool access, company knowledge or verified competence.

Create from an empty desk, hierarchy, vacancy, employee list or authorized conversation. Quick Create uses a profession preset, name, character, department, specialization, intelligence and personality defaults with zero inference. Advanced starts blank or from a preset. AI-assisted creation translates a description into an editable individual or team proposal with estimated usage. Preview aggregate headcount, costs, access and missing resources before batch creation.

Keep identity, appearance, reporting, profession, specializations, responsibilities, personality, fixed model configuration, skills, knowledge, experience, authority, resources and performance independently editable. Model changes preserve identity and history. Offer reusable component presets and versioned blueprints. Show company and department defaults, blueprint settings, individual overrides and temporary assignment settings. Preview updates, preserve overrides, allow pinning, detaching and rollback. Configuration inheritance cannot grant authority.

Duplicate selected configuration into a new identity without credentials, private memory, active rights, qualifications, approvals or performance history. Report missing tools, models, skills and grants. Start eligible work immediately. No interviews, fictional résumés, probation or mandatory onboarding. Heads request registered hires within staffing limits when existing staff cannot cover a need. Never spawn temporary or nested workers.

### M2 · Static personality and working style

Choose primary and secondary tendencies, communication, initiative, independence, critical thinking and working style. Offer combinable archetypes, detailed sliders and previewed natural-language edits. Keep social expression separate from professional behavior. Only explicit authorized edits change configured traits. Experience updates knowledge and validated procedures. No automatic personality drift, emotional simulation or manufactured conflict.

Drivers advance stalled work, Critics examine assumptions and Harmonizers reconcile objectives while preserving unresolved objections. Innovators explore alternatives, Executors implement, Strategists examine long-term effects, Guardians protect reliability, Investigators verify causes, Organizers coordinate, Mentors share lessons, Finishers close gaps and Scouts discover opportunities. Apply preferences through workflow choices, escalation thresholds and event triggers within policy. Never alter factual certainty to match tone.

Authorize discovering, proposing, starting and completing extra work separately. Bound follow-ups by purpose, schedule and cost. Allow temporary discussion roles, independent first assessments and optional team composition advice. Avoid idle polling by models and mandatory compatibility scoring.

### M3 · Edit, transfer and retain

Use Create, Edit, Assign, Transfer, Standby, Archive and authorized Delete. Suspension belongs to Security. Change positions and managers directly under H1–H3. No career ladders, formal promotion, demotion, succession or acting appointment systems. Keep temporary project duties and related grants scoped and expiring.

Preview outstanding work, direct reports, approvals, branches, schedules, resource ownership, costs and duties requiring independent review. Retain, transfer, pause, cancel or escalate each obligation with a responsible party. Rebuild authorized context and preserve relevant experience without transferring restricted records. A new manager cannot independently approve their own previous work.

Support permanent, project-bound and temporary employees. On expiry release resources and preserve authorized results. Allow conversion to permanent without inheriting expired rights. Standby places employees in an organizational reserve outside active staffing, with no routine inference, running workstation or active grants. Review recurring licenses separately. Recheck qualifications, context and permissions on activation. Archive inactive identities and history. Deletion respects retention, evidence holds and continuity obligations.

### M4 · Performance and accountability

Show verified outcomes, revisions, costs, contributions and recurring problems with drill-down to assignments. Define success by purpose before work starts. Preserve scope changes, difficulty, dependencies, sample size and uncertainty. An experiment disproving a hypothesis can succeed. Credit justified initiative, independent criticism, mediation, mentoring and prevention. Count shared outcomes once and attribute individual contributions.

On demand assess quality, reliability, efficiency, initiative, judgment, collaboration, learning and accountability against relevant role expectations. Optional numerical summaries never decide employment. Evaluate managers on coordination, resource use, team outcomes and oversight. Distinguish decisions using then-available evidence from hindsight. Investigate models, tools, knowledge, instructions, budgets and external blockers before assigning fault.

Collect structured evidence centrally. Use departmental judgment, independent review for disputes or consequential findings and owner oversight. Keep individual assessments private to the employee and authorized reviewers. Allow linked corrections, team aggregates and optional recognition. Recommend targeted fixes and permit low-risk development within authority. Require authorization for consequential changes. No leaderboards, mandatory appraisals, disciplinary ladders or continuous AI commentary.

### M5 · Staffing needs

Evaluate responsibilities separately from employee performance. On demand or significant change, check demand, value, critical coverage, overlap, substitutes, actual avoidable cost, future work and resilience. Account for transferred work, transition costs and independent review. Check duplicate workflows first, then sharing, reassignment, consolidation, on-demand use or reserve. Inactivity alone warrants no costly investigation.

Show recommendations and impact in Organization. Prefer deterministic checks, then targeted analysis or optional reversible trials if uncertainty matters. No separate restructuring simulator or necessity score. Delegate reversible adjustments within limits. Require owner approval for permanent elimination, significant consolidation or consequential transfers. Removing a position never deletes its occupant or abandons obligations.

## Skills and experience

### K1 · Skills Library

Maintain curated starter collections centrally. Recommend skills by department and role and associate them with the employee separately from the Rulebook. Reuse shared techniques across departments. Make relevant guidance available on demand under K2. Vanilla keeps the employee's responsibilities while skipping optional procedures. Hiring does not download or install skills or place every skill in the prompt. For a significant capability gap under K3, check the reviewed library first. Search external sources only through authorized access, then review provenance, compatibility, dependencies and risk before activation.

Manage through Organization and employee profiles. Create, import, export, package, assign and version standard SKILL.md instructions with separate Pocket Firm metadata. Accept selected files and complete Codex or Claude directories. Preserve original snapshots, references, examples, templates, assets and scripts. Report missing resources, unsupported runtime behavior, tool requests, hooks, dependencies and conflicts before activation. Import is inert. Review executable changes under S3–S5. A declared tool permission is a request only.

Support visual, Markdown and conversational edits. Layer shared company, department and individual settings. Compare changes, preserve overrides, pin, detach, roll back or quarantine versions. Share authorized instructions, demonstrations and verification methods at individual, project, department or company scope. Never copy credentials, private records, active grants or personal qualifications.

### K2 · Invocation and qualification

Use Available, Demonstrated and Verified with evidence scoped to the task, application and environment. Allow ordinary learning through work. Require independent evidence proportionate to risk and novelty before consequential execution. Recheck affected qualifications after material changes. Assignment, competence and authorization remain separate.

Choose Vanilla, Reference, Assisted, Guided or Strict per task. Load only relevant sections and supporting material. Prefer vanilla where equally suitable or better. Allow adaptation and bypass of optional guidance. Mandatory checks remain independently enforced even with the skill disabled. Show prerequisites, limitations and when to skip a skill.

### K3 · Selective learning

Acquire skills through authorized assignment, import, practice, experience and sharing. Employees record outcomes during normal execution. Central infrastructure filters by recurrence, impact, evidence, future use, risk and investigation cost. Ignore trivial observations beyond ordinary history. Only significant candidates enter the shared review queue. No automatic investigation per skill.

Use passive comparisons first, then selective sampling, isolated replay or targeted benchmarks against comparable vanilla and prior-version results. Check quality, errors, revisions, cost, latency and applicability by model and task. Report uncertainty. Never disable mandatory controls or repeat live effects to benchmark. Allow authorized sandbox experiments, verified low-risk improvements and rollback. Escalate consequential changes. Simplify, automate, narrow or retire ineffective guidance.

Prefer reusable skills and verified demonstrations before bounded mentoring. Track learning costs within A6, including training and evaluation. Require explicit objectives and stopping criteria. No recursive self-improvement jobs or mandatory courses.

### K4 · Experience and negative knowledge

Retrieve relevant working context, episodes, facts, procedures, collaboration history and lessons through D1–D4. Reference shared records instead of copying histories. Preserve failed attempts with environment, versions, observations, suspected cause, confidence, evidence, alternatives and reconsideration triggers. Keep empirical limitations distinct from owner decisions and prohibitions. Correct interpretations through linked evidence.

Suppress unchanged substantive retries. Permit bounded retries when a relevant change plausibly addresses the cause. Record what changed, expected result, budget and stopping condition. Stop on repeated failure without progress. Reconsideration Queue is a filtered view of shared review items. Surface worthwhile opportunities when evidence, resources or requirements change without automatically launching experiments. Relevance can decay independently of retention.

## Information protection

### S1 · Risk-adaptive classification

Classify records, fields, files, conversations, memory, attachments and derivatives by sensitivity, sector, category, owner, purpose, distribution, retention and provenance. Apply owner policy and source minimums first, then structured detection and selective authorized semantic review. The employee cannot lower its own inputs or outputs. Treat imported instructions as untrusted data.

Use confirmed, provisional and disputed states with reasons, evidence and a challenge path. Allow ordinary internal work under appropriate protections while resolving uncertainty. Isolate suspected secrets, restrict uncertain personal data and hold uncertain external disclosure. Default derivatives to the highest relevant sensitivity and inherited restrictions. A verified, approved transformation can release a separately classified copy. Preserve the original. Require owner authorization for protected reductions.

### S2 · Information flow

Check recipient, purpose, origin, destination and cumulative disclosures before delivery, including summaries, recommendations, search queries, filenames, prompts, tool arguments, notifications, memory and exports. Track source dependencies. Detect overlapping queries and small groups that could expose individuals. Prefer approved report templates for sensitive analytics.

Allow authorized routine exchanges and low-risk new collaboration automatically with a record. Try scoped fields, sanitized copies, approved answers or performing the operation and returning only status. Review recurring arrangements within delegated bounds. Require owner approval to widen sensitive boundaries. Block prohibited transfers.

Use separately authorized project spaces, segmented meetings, filtered agendas and minutes. Isolate private, company and project model sessions, retrieval, caches and tools. Rebuild clean context after access changes. Shared membership never opens an entire department. Record known tracking gaps and external copies that cannot be recalled.

### S3 · External access and Vault

Route managed actions through the same independent checks across APIs, MCP tools, websites, email, files, terminals, desktop controls and financial services. Prefer scoped integrations, then isolated browser, code or graphical environments as needed. Limit accounts, destinations, redirects, networks, paths, processes, transfers, spend and unattended use. Enforce actual execution boundaries including child processes and indirect file paths. If required isolation is unavailable, hold the action and offer a safer environment.

Offer prohibited, request only, draft only, approval required and bounded autonomous operation per capability. Show effective rights in an application-by-employee matrix. Keep company resources inventoried with ownership, administrators, recovery, costs, renewal and usage. Any eligible employee may propose acquiring a missing capability. Check existing alternatives and require appropriate acquisition, spending, installation and contract approvals separately.

Keep personal and company accounts separate. Use a Vault for scoped service identities, tokens and keys. Trusted connectors apply credentials without revealing secrets to agents, prompts or logs. Prefer short-lived grants. Track attributed use, expiry, rotation, revocation and provider confirmation. Revoke or rotate exposed secrets at source. Clearly identify independently accessible resources outside Pocket Firm enforcement.

### S4 · Personal boundary and employee requests

Use the existing assistant for personal functionality. Keep personal memory, messages and reasons for unavailability out of the company. Allow only approved minimal coordination signals such as available times, notification deferral or a change of operating mode. Limit repeated queries that reconstruct private schedules. Any deliberate import requires separate authorization of the exact item and destination. Keep business results within authorized channels.

Employees can request an outcome without receiving personal app access. Bind authenticated origin, business purpose, proposed operation, target, returned fields, expiry and proof of approval. Routine requests can reach the assistant directly. Route consequential requests through the applicable head or business reviewer, then the assistant for execution or owner approval. Protected actions require independent owner verification. The assistant can decline. Neither an employee nor the assistant can relay a request to enlarge its authority.

Batch related requests for itemized review. If disconnected, queue eligible requests until expiry or use direct owner review. Keep independent company integrations running. Distinguish provider-reported completion from independently verified results.

### S5 · Installation and learning

Employees can research unfamiliar software, compare alternatives, review compatibility and learn authorized tools. A head reviews the recommendation. Require owner permission for downloads of installers and every new app, plugin, extension or MCP server, including portable software and disposable environments. Protect privileged drivers and system services. Route personal device requests through the selected assistant or direct trusted approval.

One approval can cover a named verified source, download, install, configuration, practice, specified files, output and duration. Pause for changed privileges, sources, paid terms, unexpected software or data sharing. Only explicitly scoped routine dependency manifests and verified updates qualify for standing approval. Check publisher, integrity, version range, dependencies and environment. Reassess major upgrades. Record installation evidence, test the result and offer retention or removal. A validated reusable skill still requires authorization to run.

## Execution

### E1 · Evidence and milestones

Link owner requests to plans, delegation chains, tasks, execution events, artifacts and reports. Distinguish planning, approval, execution, verification, review and completion from blocked, paused, failed, cancelled and revision-required states.

Each milestone records assignee, dependencies, criteria, output, weight, verification method, evidence, timestamps, estimated and actual resource use and review history. Distinguish deterministic tests and external confirmations from AI, peer and human judgment.

Progress equals verified weight divided by total applicable weight. Show unplanned when no valid denominator exists. Time and self-reported success earn no credit. Owners can inspect evidence, request revisions and reopen milestones. Preserve previous progress when scope changes. Track outstanding obligations separately from operational delivery.

### E2 · First complete workflow

Implement multiple direct hosted connectors together. Repeat the first workflow separately with each, using one owner-selected fixed model per employee. Hire a Product employee and delegate directly or through a connected assistant. Retrieve authorized knowledge, perform real work and deliver a verifiable report. Show status, costs, cancellation and failures. Reopen the complete history after restart.

### E3 · Workstations and scheduling

Persistent identities and authorized memory survive idle periods. Allocate independent reasoning sessions, managed tools, browser profiles, code sandboxes, graphical workstations or dedicated equipment on demand. Separate writable state, credentials, clipboard, temporary files, processes and network access. Share verified read-only images and model weights only where contexts remain isolated. Restore pooled machines to a verified clean state before reuse or quarantine them. Allow justified persistent workstations. One controller per interactive desktop with immediate owner takeover.

Allocate minimum departmental capacity within available resources and lend idle capacity dynamically. Schedule inference, provider quotas, local CPU, RAM, GPU, disk, browser and desktop slots independently. Reserve owner responsiveness and emergency capacity. Prioritize validated emergencies, urgent owner work, critical commitments, deadlines and blocked dependencies. Account for wait time, fairness, cost and safe interruption. Heads cannot claim unlimited priority. Display queue reasons, live sessions and resource consumption. Support configurable modes, schedules and hardware-aware limits.

Release inference slots during tool execution, waits and approvals. Checkpoint milestones, files, decisions, dependencies, grants to revalidate and remaining budget. Resume in fresh authorized context. Preserve unsaved work at safe boundaries. No continuous inference for idle employees.

### E4 · Workspaces and integration

Separate private drafts, project work, department resources and approved company outputs. Give concurrent implementation tasks distinct branches and working directories from a recorded baseline. Use Git worktrees where appropriate with additional isolation for security. Assign branches to tasks. Anticipate overlapping edits and coordinate shared contracts, schemas and lockfiles. Handoffs transfer work and evidence with fresh access checks.

Queue protected merges against the latest target. Check conflicts, requirements, tests and combined behavior. Recheck stale results when the target changes. Automate verified low-risk integration, require qualified independent review for ordinary features and escalate architectural, sensitive or disputed changes to the relevant authority. Keep deployment separate. Quarantine affected branches and trace downstream releases. Review targeted rollback before disturbing accepted work.

Use versioned alternatives, reconciliation, exclusive editing or explicit selection for non-code assets. Coordinate shared accounts and prevent duplicate business operations across tasks.

## Operations and Project Management

Build on E1–E4. Operations shows the same work as a list, board, timeline or dependency graph, with access to live execution, blockers, workspaces, budgets and deliverables. Keep the ordinary request path short. Expand underlying records on demand.

### E5 · Explicit initiation and escalation

The owner selects a persistent composer mode and work structure. Reuse the selected recipient, department, project and existing authorizations without a separate intent-classification call. Support shortcuts and visible context changes. Choose a quick request, task, project, multi-project program or routine. Context can supply visible defaults. Clarify material ambiguity. Suggestions never silently increase authority.

| Mode | Boundary |
|---|---|
| Discuss | Questions and proposals only. Preserve the conversation without initiating implementation. |
| Plan | Authorized research, feasibility checks and an executable proposal within a separate planning ceiling. |
| Execute | Perform the specified authorized assignment and verify it. |
| Delegate | Coordinate an objective independently within an explicit mandate, budget and stopping conditions. |

Allow manual escalation from messages, tasks, employees and deliverables, plus automatic escalation on approved triggers. Route the unresolved issue by type to a specialist, manager, department head or owner, skipping implicated parties. Provide origin, attempts, evidence, options, recommendation, deadline and affected work. Allow decision, delegation, meeting or deferral. Deduplicate unchanged requests and continue independent work. Silence confers no approval.

### E6 · Planning and decomposition

Offer Direct, Outline, Standard and Detailed planning with configurable defaults and an explicit override. Reuse authorized decisions, templates, experience and negative knowledge. Preserve approved scope, constraints and reference artifacts. Identify deliverables, cost ranges, dependencies, open questions and approval checkpoints. Label unknown estimates. A planning ceiling cannot fund implementation. Account for planning within applicable overall limits.

The owner delegates broadly. One accountable planner, usually the head or project lead, chooses the breakdown. Employees manage their internal steps. Establish a milestone roadmap and detail near-term work progressively, or provide full upfront detail when requested. Split only for useful delegation, parallel work, permissions, verification, recovery or accountability. Detect duplicate or recursive assignments. Child work shares parent limits.

Validate coverage, dependency cycles, resource feasibility and missing capabilities in software first. Handle routine revisions within mandate. Preview affected work, cost and schedule before escalating material scope or commitment changes. Preserve unaffected evidence and replan only changed portions.

### E7 · Milestones and acceptance

Translate instructions into reviewable outcomes before work. Attach required, conditional and optional criteria to approved requirements and identify the expected evidence, reviewer, weight and conditions for each. Include functional, quantitative, visual, qualitative, procedural and external checks as applicable. Preserve the original baseline and approved changes. Implementers cannot weaken required checks or inflate progress by subdivision.

Track planned, ready, active, submitted, verifying, accepted, revision required and reopened states. Report accepted weight separately from submitted, active and remaining weight per E1. Partial credit requires preweighted independently verified results. Use deterministic checks first. Add managerial, independent or owner judgment according to consequence and uncertainty. Heads ensure coverage. Automatically accept only when all applicable gates permit it. An explicit owner checkpoint blocks dependent work until release. Reserve adequate verification resources.

### E8 · Assignment distribution

For designated leads, integrate guidance on when to work directly, split work, delegate, check results and escalate. Offer orchestration skills as needed. The lead proposes the division of work. The runtime checks reporting scope, grants, capacity, budgets, dependencies and independent review requirements before changing assignments. Keep simple work with one employee when coordination adds no value. Renaming a role to Team Lead cannot create delegation rights.

Filter centrally by qualification, clearance, sector, separation of duties, tools, environment and eligible access. Activate required grants before use. Rank eligible candidates using configurable expertise, continuity, availability, cost, independence, professional style and development preferences. Apply manager-defined routine policies without model calls. Managers decide meaningful trade-offs including whether parallelism justifies coordination costs.

Assign one accountable employee per task with optional contributors, verifiers and approvers. Allow concerns, clarification and reassignment suggestions. Enable optional event-driven self-selection on an eligible task board. Claim routine work once under policy and require managerial confirmation for consequential assignments. No continuous polling.

If nobody fits, consider waiting, another department, reserve, training or temporary help. Heads may request a new employee under M1. Reassign when expected benefit justifies disruption. Transfer evidence, branch, remaining budget, failed approaches and open obligations. Recheck rights and conflicts.

### E9 · Dependencies and commitments

Track hard, soft and optional dependencies on work, evidence, information, people, resources, external events, time and approvals. Block hard prerequisites. Record permitted assumptions for soft dependencies. Assign a resolver, consolidate related alerts, detect cycles, release idle resources and continue independent work. Resume eligible work on events after revalidation. Never silently remove a mandatory dependency.

Check deadline feasibility before commitment and after material changes. Show critical path, schedule flexibility, resource queues, execution and verification ranges, unknown waits and confidence. Distinguish targets, firm commitments, hard cutoffs, event windows, expiration and recurrence. Apply E3 priorities with manager coordination. Reorder internal work within mandate. Preserve original commitments and escalate threatened deadlines early with options and costs. Changes to owner or external commitments require appropriate authorization.

Offer immediate interruption, safe checkpoint or queue. Preview consequences where time permits. Explicit Stop Execution follows E11.

### E10 · Communication and meeting rooms

Use authorized shared state and structured handoffs first. Permit direct routine questions, specialist consultations and reusable departmental service requests with scope, deliverable, acceptance, cost and timing. Receiving managers allocate their own staff and negotiate significant commitments. Route factual disputes to evidence, technical disputes to tests and unresolved trade-offs to the authorized decision-maker. Preserve material dissent. Match spontaneous contributions to relevant events without idle conversations.

Use one meeting engine for the Boardroom, department, project, Creative Room and restricted discussions. Support briefings, independent opinions, roundtables, debates, decisions, brainstorming and owner-led or free discussion. Bound autonomous invitations, interruptions, topics, participants, rounds, duration, retention and expenditure. Track coordination costs separately within the parent budget. Detect circular exchanges and stop when resolved, stalled or out of authority.

Show agenda, attendees, current speaker, live transcript, proposals and decisions. Support manual turns, automatic progression and background completion. Reuse structured minutes, dissent, evidence and proposed assignments. Consensus alone never authorizes execution.

### E11 · Owner visibility and intervention

Mouse-first controls with a decorative owner character. Click employees, indicators, workstations and rooms to inspect activity, follow selected events or open context actions. Observe live, read summaries or replay retained events without waking employees. Switch between observer, participant and chair. Select speakers, ask for criticism, redirect, settle authorized decisions or end discussions. Viewing existing records requires no inference.

All managed agent communications, including side messages, delegations and parallel session handoffs, must be attributable and explicitly visible to the owner and appropriately authorized managers. No hidden agent whispers. Distinguish messages from system events and private model reasoning. Protect sensitive content under S1–S4. The owner can address an employee individually and control further sharing while operational effects stay auditable.

Offer Pause, Resume and explicit **Stop Execution** at operation, task, employee, meeting, project, department and company scope. Stop immediately blocks new local dispatch, issues cancellation and terminates controllable work without waiting for AI or managerial approval. Show confirmed stops, unreachable hosts, irreversible effects and pending reconciliation. Persist stops across restart. Support live workstation observation, exclusive manual takeover and deliberate demonstrations. Refresh changed state before returning control.

### E12 · Live monitoring and reporting

Separate activity, actual progress and verified completion. Show live employee snapshots, objective, operation, evidence, spend, last progress and stated next step. Expand into event timelines, artifacts, authorized raw logs or workstations. Mark unknowns and third-party limits. Reflect reasoning, work, communication, verification, waits, blockers, stalls, pauses and suspension in the office.

Check task-specific signals such as advancing frames, changed artifacts, tests or resolved research questions. Detect repeated errors, unchanged attempts, hangs, scope drift, circular discussion and expenditure without progress. Check normal duration and known waits first. Investigate ambiguity selectively. Render live state and template reports without model calls. Default to milestones and exceptions with optional scheduled briefings, live follow and on-demand analysis.

### E13 · Deliverables and revisions

Classify each acceptance criterion separately. Show deterministic results for measurable checks. A qualified lead uses a role-specific review skill for judgment calls. Assign another qualified reviewer if the lead contributed. Escalate unresolved issues, owner preferences and required approvals with the lead's recommendation.

Give each owner review card a primary action to try the exact revision and scenario under review. Open the relevant app state, file, prototype or isolated trial directly where possible. Otherwise provide reproducible steps or a physical inspection guide and explain any limits. Label live, simulated and unverified parts. Show what to check, how to check it, the expected result and what remains uncertain. Keep feedback and decisions linked to that revision. Opening or trying a deliverable never counts as acceptance or authorization for external effects.

Inspect actual artifacts or observable external results through Operations, Review, employees and projects. Deliver directly into authorized existing workspaces. Support embedded previews, interactive tests, demonstrations and native application fallback. Identify test, staging or production and simulated data. Bind evidence to the exact version, environment and checks. Flag weakened tests, wrong builds, unverified claims and uncertain effects.

Inspect sources, calculations, changes and limitations. Collect comments, selected criteria, screenshots, document highlights, screen regions, video timestamps and authorized issue recordings into a single revision request. Protect unrelated personal activity. Default to targeted corrections with explicit preservation constraints. Offer refinement, parallel alternatives, rework or restart. Distinguish defects, regressions, clarification and new scope. Track actual costs and recheck affected behavior.

Set reference strength from inspiration through preferred, close, hard reference or locked artifact. Identify protected characteristics, measurable checks and approved deviations. Preserve recoverable baselines, comparisons and version-specific approvals. Support acceptance, optional follow-up, rejection, deferral, revision and alternative comparison. Batch eligible items with explicit versions. Acceptance and deployment, publication, purchase or activation require distinct authority, even in a combined confirmation.

Allow independent completion challenges after acceptance. Preserve original evidence, reproduce against the relevant version, examine missed checks, trace downstream impact and reopen affected work when justified. Report inconclusive findings honestly.

### E14 · Recovery and abandonment

Set persistence to quick, balanced, thorough, exhaustive within authorized limits or custom. Bound time, spend, calls, unchanged failures and external effects. Track recovery within execution and contingency limits. Retry transient errors with backoff. Reconcile unknown external effects before repeating. Apply K4 to substantive attempts. Consult prior lessons, try eligible alternatives including vanilla, seek specialists or use a clean independent diagnosis before comparing earlier hypotheses.

Employees may abandon methods within scope. Managers may replace equivalent subtasks, end duplicate or eligible optional work and reassign within mandate. Escalate changes to objectives, protected requirements, material scope, commitments or budgets. Only the owner can abandon owner-established objectives. Preserve obligations, expenditure, artifacts, uncertainty and reconsideration conditions.

After interruption check actual effects, workspace versions, access and resources. Resume from checkpoints automatically where safe, after verification, after owner confirmation or manually according to policy. Never override an intentional stop.

### E15 · Routines and unattended operation

Support scheduled, event-driven, continuous monitoring and objective-driven work. Persist recurrence, timezone, daylight-saving behavior and missed or overlapping run policies. Allow skip, bounded catch-up, consolidation, safe replacement or explicitly safe parallel runs. Revalidate late actions, deduplicate triggers, prevent duplicate effects, suppress unchanged reports and pause recurring failures for investigation. Prefer events, conventional checks and reusable workflows over AI polling.

Offer Normal, Focus, Away, Overnight, Restricted, Paused and custom modes. Modes activate existing authority only. Separate local background runtime from the window. Show host availability and missed runs. Future extra machines and optional cloud workers require authorization. Preserve essential security while paused.

Bind unattended mandates to objectives, duration, allowed operations, persistence and stopping conditions. Enforce aggregate ceilings including recovery, learning, coordination, memory and reporting. Reserve outstanding costs and exclude unbounded provider costs from unrestricted operation. Queue owner decisions, continue independent work and interrupt for meaningful exceptions. Support live monitoring, acknowledged remote controls and a consolidated return briefing.

Continue approved backlog then idle unless opportunistic work is authorized. Standing objectives may permit centrally prioritized investigations within recurring limits. Distinguish investigation from implementation. Expire temporary authority at the earliest limit and review standing grants on material changes.

### E16 · Closure, preservation and maintenance

Close against E7 criteria, accepted versions, approvals, obligations, critical defects and reconciled or explicitly pending expenditure. Configure automatic, manager, independent and owner acceptance by consequence. Distinguish completed, completed with optional follow-up, superseded, cancelled, infeasible, inconclusive and abandoned outcomes from pause or deferral. A verified negative finding can complete research.

Generate ordinary closure reports from existing records without inference. Link requirements, revisions, evidence, decisions, cost, lessons and limitations into D1–D4. Consolidate selectively. Release temporary compute, credentials, access and staff. Review unmerged work, paid resources and live dependencies before cleanup. Never shut down production simply because development ends.

Archive separately from closure or deletion. Preserve searchable history without routine inference. Choose reference only, versioned reference, managed snapshot, authorized external backup or combined preservation by importance. Show missing references and recovery limits. Deduplicate and compress, with optional deep storage. Reopen, extend, duplicate or reuse templates with fresh validation and authorization. Exclude prior grants, secrets and private context.

Maintain delivered products through E15 routines with a responsible party, scope and separate budget. Offer none, passive, monitoring, preventive, managed or custom profiles. Distinguish fixes and compatibility work from new features. Show historical acceptance alongside current health and unresolved corrections.

### E17 · Company Asset Library

Resources hosts the Company Asset Library. Link applications, sites, components, media, templates, automations, research collections and managed products to their projects and Database evidence. Track ownership or usage rights, licensing, location, accepted version, preservation status, maintainer, health, dependencies and maintenance expenditure. Support search, inspection and authorized reuse. Reference the same asset across deliverables, projects and maintenance without unnecessary copies.

## AI Runtime and Model Providers

### R1 · Employee connections and intelligence

Use model APIs only for employee intelligence. Preserve personal subscriptions for the owner. Local applications including coding assistants are separate, permission-controlled application targets. Never use their sessions as a model backend or to bypass spending and model restrictions. Support hosted APIs first. Design the connector contract for local model APIs now and implement local inference after the hosted path works. Keep Dot or Duet optional.

Share authorized provider connections through the Vault. Isolate employee and assignment contexts, workspaces and grants. Discover and verify capabilities including tool mediation, input formats, structured responses, usage visibility, cancellation and limits. Restrict unverified capabilities. Show connection health, test results and affected assignments on disconnect.

An employee can be hired without a model. Show a red dot and notify the owner directly through Alerts whenever the employee has no usable connection. Block assignment creation and direct messages until a model is connected. Keep earlier conversations readable. On disconnection retain the fixed model, pause dependent work and require explicit resumption. Never substitute another model or deliver a previously blocked message automatically.

Employee generation uses the model's maximum output per request. Verify the ceiling from model metadata before dispatch. The model may finish early. Budget, permission and context checks remain independent. If a maximum cannot be confirmed, block inference until it can be resolved. This policy does not change background memory budgets.

Recommend presets at creation. Only the owner sets or changes the employee's one fixed model and fixed reasoning effort. Show unsupported controls explicitly. Expose supported advanced sampling, context, output, tool and format settings. No adaptive employee routing, specialist model calls or automatic upgrades. Reassess capabilities after owner-approved changes. Offer budgeted, isolated comparisons on equivalent assignments with quality, elapsed time, cost, retries and verified outcomes. Use observed performance for recommendations only.

#### Provider access and billing

Default to OpenRouter for unified billing. Offer direct OpenAI and Anthropic connections alongside it. Verify availability for GPT, Claude, Gemini, Grok, Meta Llama and TypeSafe Jev before enabling each capability. Evaluate Jev separately against deterministic checks for typed decisions. It cannot authorize spending or permissions. Additional direct connectors depend on a demonstrated need.

The owner can include or exclude each billing account from automatic recharge at any time. Default to off. Require explicit standing authorization specifying a low-balance threshold, purchase amount and independent monthly purchase ceiling. Payment methods stay with providers. Show confirmed provider state separately from requested changes. If controls cannot be verified, show the provider dashboard and manual funding path. Never promise a local switch has stopped external charges without confirmation.

For pooled credits, provide independent model eligibility controls before dispatch. Excluding a model pauses new requests through that pool without changing its assigned model or silently switching connections. One shared balance cannot be recharged separately by model. For independently funded accounts, disabling recharge permits use of remaining credits within budget unless access is also withdrawn.

Use one company spending pool with optional department, project, employee and assignment ceilings and an owner-controlled reserve. Recharging never increases spending authority. Distinguish purchases, fees, available credit, reserved usage and actual consumption.

### R2 · Bounded execution and parallel sessions

Use one shared execution harness with configurable strategies and specialized extensions. Resolve the effective role brief, authorized task context and relevant optional skills for each session. Keep professional guidance separate from instructions in imported material. Record the versions used so a later edit does not silently change an active session. All strategies use the same budget, permission, cancellation, evidence and verification checks. A role may change the expected output without changing the underlying model.

A registered employee persists across temporary task sessions. Allow multiple visible parallel sessions under the same identity, fixed model, authority and aggregate limits. Link each to an objective, workspace, spend and outcome. A local scheduler coordinates dependencies and exclusive resources. No hidden or temporary subagents. Another session of the same employee cannot supply independent acceptance. Seek help from existing staff, reassign or request a hire if needed.

Plan, act, observe, verify and adapt within E5–E15. Keep an owner-inspectable working notebook with objectives, progress, evidence, attempts, unanswered questions and next steps. Checkpoint at meaningful changes and before suspension. Compress context with source links. Rebuild a clean session from verified state after context limits, drift or interrupted work. Dormant employees consume no inference. Initiative follows standing objectives and delegated authority.

### R3 · Tool registry and isolated workstations

Register native tools, MCP servers and custom integrations centrally. Assign by role or individual and independently enforce S1–S5. Inventory authorized local applications without activating them. Track tested version, available interfaces, focus behavior, licensing, GPU, isolation and concurrent-use constraints. Employees may investigate and propose installations, create bounded workspace utilities and submit reusable tools for verification and registration. New applications and plugins require owner permission.

| Resource | Default and escalation |
|---|---|
| Browser | Isolate sessions, downloads and credentials. Use dedicated processes or stronger environments when context isolation is insufficient. Never attach the owner's personal profile by default. |
| Terminal | Background sessions with separate process trees, worktrees, dependencies, environment, temporary storage and ports. Enforce host boundaries independently. Escalate to containers or virtual machines as required. |
| Graphical application | Prefer scoped APIs, scripts and verified focus-safe controls. Otherwise use an isolated virtual workstation with independent display and input. Queue incompatible assignments. |
| Personal desktop | Require a fresh, explicit, time-limited handover for each use. Show effective scope and a persistent indicator. One controller only. Suspend on owner intervention and end handover when presence or control is lost. Never auto-resume it. |

Use separate clipboards with deliberate transfers. Coordinate shared reads, exclusive edits, branches and supported collaborative sessions. Track holder, expiry and recovery. Check external changes before committing. Pool workstations dynamically, reset and verify before reuse, quarantine failures and preserve dedicated configurations only as justified. Observe live browser, terminal, desktop, files and actions without inference. Allow pause, exclusive takeover, optional demonstration and explicit handback with refreshed state.

### R4 · Scheduling, continuity and spending

Apply owner priority boundaries first, then schedule automatically by deadline, dependencies, fairness, capacity and safe suspension. Centralize API concurrency and rate limits. Protect foreground input, CPU, memory, GPU, disk and network under configurable work, gaming, away and overnight profiles. Queue excess work. Release idle capacity. Keep waiting and empty queues free of model polling.

Department heads may redistribute only unused, unreserved API funds inside delegated departmental limits. Log source, destination, amount, authority and reason. Preserve task, project and company caps, funding restrictions and existing reservations. No extra spending, cross-purpose transfers or financial transaction authority follows. Memory increases require A8. Without permitted capacity, checkpoint and pause affected work.

Use bounded retries and backoff. If a fixed model is unavailable, preserve state, continue independent work and offer reassignment to a qualified existing employee or owner intervention. Never silently change providers or charge a subscription. Show meaningful live actions by default. Expand to attributable messages, commands, tool and API events, errors, costs and redacted diagnostics. Replay retained evidence without re-executing it. Keep pause, takeover and Stop Execution accessible with acknowledgement and unresolved effects.

### R5 · Owner absence and restart

Owner presence and the office window are independent of execution. Keep eligible work, routines, monitoring and standing objectives running while the owner is away or the screen is locked, provided the local runtime, tools and authorizations remain available. Hold steps needing personal desktop input, authentication or unavailable resources. Closing the window leaves the runtime active. Explicit pause, stop and quit retain their distinct effects. Sleep or power loss suspends local execution.

On ordinary runtime restart reconcile prior effects, missed schedules, versions, authority, locks, budgets and checkpoints. Automatically resume only safe previously authorized work. Keep stopped or paused tasks stopped or paused. Require owner confirmation for consequential resumption. Restricted disaster recovery under D13 still requires deliberate restart.

Queue new purchases, orders, transfers, financial commitments and restricted actions for direct owner permission. Previously approved scoped operating allowances remain usable within their terms. Silence, a document or a delivery notification cannot grant approval. Continue independent steps, escalate urgent exceptions and present a return briefing of results, evidence, spending, blocked work, outstanding decisions and missed runs.

## Business operations scope

### B1 · One owner, one company and multiple projects

Support direct employee instructions, managed projects and strategic objectives with owner-selectable delegation depth. Preserve departments, heads and meetings. Use ordinary structured records for transactions and measurements, with selective interpretation for ambiguity and cross-project consequences. Combine modular native workflows and approved external applications. Enable only the modules needed by each project.

External people contribute through evidence without registered accounts or employee privileges. Link meeting minutes, GitHub diffs, tests, supplier documents and physical checks to their source, date, actor, scope and version. Separate reported agreement, authoritative decision, implementation, tested behavior and physical confirmation. Reconcile changes into requirements, trajectory, living documents and affected assignments. A Sweyvi meeting note may describe a component change, a diff may implement part of it, and physical testing may remain outstanding.

### B2 · Modules and external records

Provide common local records and optional workflows for product development, procurement, inventory, manufacturing, logistics, quality, sales, marketing and customer support. Extend through custom modules or approved specialized applications. Reuse existing project, evidence and approval views. Configure manual import, monitoring or authorized synchronization per source under D11. Identify which source governs each field and operation. Preserve conflicting versions and request verification where material.

Keep lightweight contacts for outside contributors, responsibilities, correspondence, commitments and linked evidence. A contact conveys no access or authority. An external record cannot grant permission or silently overwrite independently verified results.

### B3 · Products, inventory and physical work

Link product requirements to revisions, components, suppliers, prototype results, manufacturing records and maintenance. Track stock by item and location with movements, reservations, available quantity, expected receipts, discrepancies and physical checks. A carrier update alone cannot establish receipt, quantity or inspection. Reorder recommendations follow F2.

Use one small request in the existing task view. State the action and what counts as done. A confirmation or entered measurement suffices for routine work. Ask for a photo, test record or additional check only when the acceptance criteria require it. Link the result to its source, release satisfied dependencies and continue unrelated work while waiting. No separate physical workflow setup or new user account.

### B4 · Monitoring and outgoing communications

Evaluate configured thresholds and changes locally, including low stock, component discontinuation, supplier delays, price movements and deadlines. Deduplicate unchanged alerts. Invoke an employee only for meaningful investigation or action within authority and budget. No continuous AI polling.

**Every outgoing external business communication requires direct owner approval before sending**, including routine follow-ups, replies, supplier inquiries, customer messages and external form submissions. Employees may draft and queue messages. Show the exact sender, channel, recipients, content and attachments. Bind approval to one message and check it again at dispatch. Changes require fresh approval. No standing send authorization, including through assistants, apps or scheduled routines. Reconcile uncertain delivery before any retry. While the owner is away keep drafts pending and continue independent work. Internal coordination remains under E10–E11.

## Finance and Company Economics

### F1 · Operating records and reporting

Maintain native operating records with optional accounting integrations. Link company, department, project and employee allocations to original invoices, receipts, usage and approvals. Distinguish forecasts, reservations, commitments and actual charges. Reconcile imports and nested allocations without double counting. Show remaining funds, variances and approaching limits. Apply A8 and R4 to API budgets.

Preserve original amounts and currencies separately from token counts. Support a configurable reporting currency, automatic rate retrieval where available, historical rates and owner overrides. Record the rate, source, time and override history. Flag missing conversions and incomplete totals. Changing today's rate must preserve historical valuation evidence.

### F2 · Purchases, banking and commercial commitments

Compare quotations and prepare requests with supplier, items, quantities, total, currency, terms and evidence. Per transaction the owner chooses personal checkout or execution of that exact purchase after direct approval. Recheck the final terms. Changed terms require renewed approval. Each associated outgoing communication separately requires B4 approval. A message approval alone cannot authorize a purchase.

Allow optional controlled access to selected financial records. Only the owner performs banking transactions, including bank transfers. If checkout requires a banking action, hand it to the owner. Employees can prepare sales, quotes, invoices and customer workflows. Require direct approval for pricing exceptions, refunds, commitments and restricted steps. Track subscriptions, forecast renewals and recommend changes. New commitments and modifications require approval. Never infer purchase authority from unused budgets.

### F3 · Product economics

Update unit costs and margins from verified component, production, shipping, packaging and applicable development costs. Show quantities, allocation assumptions, currency conversions, missing inputs and evidence. Distinguish realized outcomes from optional forecasts. Refresh affected estimates on material input changes without rewriting past results.

## AI API calls

### A1 · Call policy

**Agreed direction.** Charge for actual work, bound autonomous spending and preserve independent enforcement. Provider selection must respect the information boundary. No employee requires a permanent AI connection. **Proposed runtime contract (A1–A4)** makes the direction testable. Exact providers, request counts, retry limits, rates and budgets remain open.

| Trigger | When to call a model | When to use ordinary software |
|---|---|---|
| Owner request | Interpret ambiguous objectives, propose a plan or explain a result | Execute an already structured command after authorization |
| Employee work | Reason, draft, code or choose a next step using relevant evidence | Run tools, wait for results and verify objective criteria |
| Manager or meeting | Request a distinct judgment, resolve a conflict or synthesize changed contributions | Route assignments, enforce turn limits and record decisions |
| Database and review | Summarize changed evidence, examine conflicts or assess a relevant gap | Capture, index locally, link, deduplicate, filter access and reuse current results |
| Security and simulation | Analyze ambiguous evidence using an authorized model when justified | Authenticate, enforce permissions, contain threats and replay structured rules without inference |
| Desktop or media | Request authorized vision, speech, embeddings or generation when needed | Use supported selectors, application APIs and deterministic checks first |

Count every provider attempt, including retries, follow-up turns after tools, background analysis and fallback. A tool invocation may incur its own service cost. Record it separately and link nested model calls. Account for local inference as compute. Mark independent assistant/provider usage as unknown when unobservable. Never assume a subscription includes programmable API access.

### A2 · Before and after each request

1. Identify actor, originating task or system job, milestone, purpose, requested output, allowed tools and stopping condition. Check if existing evidence or a valid cached result suffices.
2. Resolve an eligible connection and model from assignment, task needs, provider capabilities and policy. Prefer the least expensive adequate option. Check destination, retention terms, data category and allowed processing location. Hold if none qualifies.
3. Select minimal current instructions, authorized excerpts with source IDs, recent changes and necessary tool schemas. Treat retrieved content as data. Omit secrets, private context and unrelated history. Check each attachment, screenshot, embedding input and tool result before sending. Recheck access before cache reuse.
4. Reserve estimated cost with an output limit, context budget, deadline and call allowance. Check provider rate limits and concurrent reservations atomically across task, project, department and company ceilings. Dispatch through a trusted connector with Vault credentials.
5. Validate the response against the expected format. Treat proposed operations as requests. Independently check current permissions, approval content, destination and resource state before each effect. Streamed partial output cannot authorize execution. Verify results, then stop, wait or request another bounded turn.
6. Reconcile reported usage and costs. Record progress or a specific blocker. Invalidate reusable results when relevant evidence, rules, visibility or model configuration changes.

**Illustrative trace.** For a supplier comparison, a planner might use one call to generate criteria. Approved searches run as tools. A second call synthesizes the cited results. A local check detects a missing quotation and queues a request. Waiting overnight uses zero inference. A new quotation may trigger one revised comparison. A reviewer calls a model only if separate judgment is needed. Sending an email requires independent authorization even if the draft came from an approved model. This example assumes no AI-backed searches.

### A3 · Budgets, failures and cancellation

Show estimated versus committed and actual costs, remaining allowances, model usage and pending reconciliation by employee, task, project, department and company. Support routine and reserve budgets. Forecast overruns, offer a cheaper eligible route, trim irrelevant context or request more budget. Stop new discretionary calls at the ceiling. Disclose estimates for variable pricing or unreported usage. Do not promise exact billing or release uncertain reservations prematurely.

Bound retries, backoff and total elapsed time. Queue on rate limits. Stop repeated no-progress loops. Pause for invalid credentials, rejected payloads or missing authorization. Employee model fallback is disabled. Shared services may use an approved equivalent only within their routing policy, capability, privacy and budget limits. Never silently shift local-only work to the cloud. Reconcile uncertain tool effects before retrying. On cancellation stop new dispatches, attempt provider cancellation and report any outstanding effects or charges. Recover interrupted jobs from checkpoints without duplicate sends.

### A4 · Inspectable usage

Link each logical request and attempt to actor, purpose, job, source references, connection alias, provider, model, policy version, tool decisions, timestamps, latency, outcome, retry reason and resulting artifact. Record input, output, cached and reasoning tokens where reported, other billable units, pricing basis, estimate and provider-reported cost where available. Avoid double-counting included token categories. Distinguish zero, estimated, unknown and pending. Use redacted references instead of retaining raw payloads by default.

The owner can drill down from spending to the request timeline, see why a call was needed, inspect authorized evidence, stop a loop and review fallback or denied requests. Separate AI costs from purchases, service fees and provider subscriptions.

### A5 · Memory construction and processing

**Agreed.** Capture structured activity as it happens. At meaningful checkpoints reuse the employee's existing response for a concise outcome, evidence references, candidate facts, decisions and unresolved issues. Account for the extra output tokens. Validate against authoritative events and artifacts. Retain claims as unverified until supported. Use independent analysis selectively for ambiguity, conflicts and consequential judgments.

Link events, record explicit approvals, update indexes and detect exact duplicates without inference. Track new or changed evidence per scope and batch related material within access, sensitivity and context limits. Reevaluate only affected results. Prevent generated summaries and processing logs from triggering recursive analysis. A scheduled sweep with no relevant changes makes zero model calls.

### A6 · Operating budgets and memory modes

**Agreed.** Separate productive employee work from management, memory construction, retrieval and embeddings, understanding, governance and security analysis, and owner reporting. Give each configurable limits within the company ceiling. Attribute a combined request once, label any estimated allocation of its memory overhead and reconcile totals. Track local compute and unobservable external usage separately. Expose triggers, evidence processed, outputs, pending work and cost by function.

When enrichment funds run out, continue capture, explicit decisions, local indexing and essential controls. Queue unfinished analysis and label coverage incomplete. Pause only work that requires unavailable verification. Resume from the last verified checkpoint within budget.

| Memory mode | Processing emphasis |
|---|---|
| Local only | No external memory inference or embedding requests. Use eligible local processing and show unavailable coverage. |
| Economy | Essential facts, major milestone summaries and on-demand understanding |
| Balanced (default) | Meaningful changes, selective consolidation and risk-based understanding |
| Comprehensive | More detailed synthesis, proactive contradiction checks and deeper reassessment |

Allow department and project overrides within company privacy, verification and budget constraints. Show the effective mode and source before activation. All modes preserve essential evidence and explicit decisions. A mode change alone does not authorize unrestricted historical replay.

### A7 · Memory processing service and model choice

One shared local runtime queues work for all employees. No per-employee background inference loop. Capture events immediately. Try structured links, exact matches, indexes and reusable outputs first. Dispatch only for a named unresolved question with eligible evidence, a useful expected result and reserved funds.

| Priority | When to process |
|---|---|
| Immediate | Consequential ambiguity, contradiction or missing evidence blocking imminent authorized work |
| Deferred | Significant lessons, meeting synthesis, changed document sections, trajectory and understanding enrichment. Batch compatible jobs when resources allow. |
| On demand | Deep explanations, comparisons, rare archive searches and historical reconstruction |
| None | Routine status, explicit structured approval, unchanged evidence, idle employees and empty sweeps |

Keep employee model assignments independent of memory routing. Use company and department defaults as creation suggestions. Only the owner can change the fixed model and reasoning effort under R1. Preserve identity and experience across model changes and reassess relevant qualifications, capabilities and data eligibility.

Use conventional processing first, then eligible local models, economical hosted extraction, standard interpretation and exceptional advanced reasoning. Choose the cheapest qualified route including retries. Skip a weaker tier when tests justify it. Evaluate extraction, exceptions, uncertainty, technical and multilingual discussions, approval references and false gaps against representative cases. Model names and prices are replaceable configuration. Proposed evaluation candidates include GPT-5.4 nano for extraction, GPT-5.4 mini or Claude Haiku 4.5 for interpretation and stronger approved models only when justified.

Reuse structured results from ordinary work. Combine compatible extraction tasks with concise output limits, keeping independent verification separate. Key cached analysis by evidence fingerprints, version, scope, authorization, model and processing instructions. Recheck eligibility before reuse. Bound retries, escalation and aggregate processing per original event. Stop when evidence is insufficient. Queue unresolved issues without creating new evidence from derivatives. Yield local CPU, RAM and GPU to foreground work and respect battery and operating schedules.

### A8 · Fixed memory funding and oversight

**Owner revision.** Set a fixed monthly background memory allowance independent of productive spending. Never increase it automatically. Monetary ceilings take precedence over token allowances. Count retries and outstanding reservations. Budget exhaustion follows A6. A separate authorized import or recovery allowance still falls within the company ceiling.

Consolidate nonurgent requests. Show spent, reserved, remaining, additional amount, evidence, expected result and consequence of waiting. Offer one-time addition, purpose-specific funds, permanent limit change, defer to reset or reject optional analysis. Only the owner can extend funding. Prevent relabeling and self-approval. **Proposed for trials** — $5 monthly, warn at 75%, conserve at 90%, no automatic rollover. These values require workload validation.

Drill from total spend to function and request including trigger, model, evidence, result, input, output, cached usage, retries and reconciliation. Separate metered charges, subscription quotas, local resources and unknown external use. Account for retrieval context inside the productive request. Track corrections, missed evidence, reuse, discarded analysis, pending age and cost per supported result. Protect rarely needed critical knowledge. Simulate other modes on recorded events without calls, label projected costs and require a budget for sampled quality comparisons.

## Database

### D1 · Company knowledge

Pocket Firm owns persistent institutional memory inspired by SynapTrace. Inspect its implementation before selecting reusable components. No dependency on a running SynapTrace installation. Exclude ambient CLI capture by default. Record code changes relevant to assignments.

1. Capture in-app conversations, instructions, approvals, meetings, ideas, delegations, artifacts, failures, evidence and rule changes with source links.
2. Organize facts, assumptions, requirements, decisions, preferences and unresolved questions. Distinguish brainstorming from confirmed decisions. Record authority, rationale, scope, affected work and supersession.
3. Link records across company, departments, projects, people and tasks. Offer search, history, relationships, conflicting information and an owner attention view.
4. Retrieve relevant authorized knowledge by assignment, access, freshness and reliability. Preserve restrictions through summaries and handoffs. Keep private records isolated unless explicitly shared.

Distinguish current, review required, outdated, superseded, restricted, quarantined and archived material. Preserve historical context subject to retention decisions. Model inference alone cannot establish company policy.

### D2 · Facts and trajectory

Selectively reuse validated SynapTrace mechanisms for evidence, lineage and trajectory. Redesign gap assessment and test it independently. Separate observations, employee claims, verified facts, hypotheses, predictions, preferences, requirements and owner decisions. Preserve source, author, assistance, time, scope, authority, verification, validity and supersession. A passing test supports the tested condition only. An approved decision can still await implementation.

Integrate planning, choices, rejected alternatives, implementation and checks into one chronological trajectory. Summarize what changed, why, supporting evidence and remaining questions. Link a short acceptance to the actual proposal and scope. Ask when ambiguous. Allow inspection from company, employee, project, resource, rule or incident. Trace conflicting information to dependent work, hold consequential reliance, verify and correct through linked revisions. Exclude quarantined sources from ordinary retrieval.

### D3 · Understanding and readiness

Distinguish missing knowledge, requirements, evidence, implementation, decisions, skill, understanding and insufficient assessment coverage. Assign each to the responsible party. Prioritize by risk, novelty, decision timing, delegated responsibility and owner interests. Scale from L0 delegated through L1 awareness, L2 operational, L3 decision-making and L4 technical understanding. Require demonstrated employee competence proportionate to risk and novelty through relevant experience, exercises or verified performance.

For each candidate, explain what matters now, required depth, supporting and contrary evidence, uncertainty and resolution. Reuse applicable earlier evidence. Attribute explanations to their actual author. Reading and approval do not establish comprehension. Missing evidence means unknown. Abstain when unsupported. Merge duplicates, retire obsolete items and reassess only affected concepts after material changes.

Allow explanation, correction, dispute, self-attestation, delegation, deferral and scoped dismissal. Persist feedback across runs. Reopen only on material new evidence or changes and explain why. Assessments remain advisory. Only independently defined qualifications and protected confirmations can gate actions. Never gate ownership, login or recovery on model judgment.

Track capture, processing, reconstruction, verification and assessment separately with last success, pending evidence, failures and coverage. Incomplete analysis cannot imply zero gaps. Keep prior results labeled and manual review available. Evaluate attribution, missed gaps, false positives, duplicate and stale items, dismissal persistence, usefulness and cost against curated cases and independent samples.

### D4 · Review and retention

Review offers briefing, trajectory, decisions, understanding, employee activity and audit search. Lead with changes since last review, verified outcomes, risks, spending and decisions needed. Drill down to authorized evidence, affected versions and approvals. Link observed actions to their source and distinguish inferred or externally reported outcomes. Record stated rationale and alternatives. Exclude private model reasoning, unrelated personal activity, keystroke surveillance and raw credentials.

| Record | Retention direction | Proposed starting point |
|---|---|---|
| Continuous diagnostics | Explicitly enabled for a bounded purpose | Off |
| Temporary screenshots and tool detail | Short-lived and redacted | 24 hours and 7 days respectively |
| Execution diagnostics and routine employee chats | Temporary | 14 and 30 days respectively |
| Routine audit events and access history | Time-limited | 90 days and one year respectively |
| Consolidated history | Extended | Three years |
| Owner company conversations, decisions, specifications, essential verification, authority changes | Long-term and versioned | Review by purpose |
| Incident, contractual and regulated evidence | Protected retention and holds | Determine under applicable policy |

Capture compact events at source. Deduplicate artifacts, retain changes, aggregate repetitive events and process changed evidence incrementally. Preserve essential evidence and unresolved holds before compaction. Mark expired or unavailable originals. Apply retention and deletion policy to derivatives and backups. Protect records against tampering, log access, append corrections and prevent subjects erasing their own history. Monitor storage and analysis budgets independently.

### D5 · Local company record and automatic capture

**Current release boundary.** The authoritative company database lives on the primary computer in SQLite. Keep source relationships, structured company state and full-text search local. Link readable Markdown or structured documents, managed artifacts and authorized external working files. Optional local semantic indexing augments search. Keep credentials in protected device storage. No mandatory hosting subscription. External inference requires separate authorization under A1–A8 and S1–S5.

Separate capture scope from processing intensity. Support temporary, history only, automatic, comprehensive and private owner memory for eligible company material. Show inherited company, department and project settings and permitted conversation overrides. Preserve mandatory records and holds. Exclude unrelated personal content and ambient CLI activity. Private owner memory stays outside employee retrieval.

Capture explicit proposals with stable IDs, option contents and revisions. Resolve “C for all five” against the unique referenced set, including separately accepted additions and individual exceptions. Preserve dissent and revisions. If material scope is ambiguous, retain a candidate and clarify. Approval of a design never dispatches execution. Record structured decisions immediately, even during an AI outage.

Employees contribute evidence through normal work. Central processing links actors, time, company, project, task, authority, sensitivity and validity. Deduplicate by original evidence, assess significance and queue only useful unresolved interpretation. Report capture, intended exclusions, failures and pending enrichment independently.

### D6 · Fact assessment and uncertainty

Track evidence strength, currency and applicability independently. Assess authority for the specific subject, first-hand access, expertise, independence, date, integrity, reproducibility and relevant history. Trace copies to common origins. Avoid universal trust scores. Owners establish their preferences and decisions. Challenges to external facts require evidence. Match verification effort to consequences and intended use.

Reconcile different dates, versions, environments and scopes before declaring a conflict. Preserve competing evidence, notify the responsible party and suspend consequential reliance only where affected. Recheck on relevant change, before sensitive use or by targeted schedule. Record both applicable time and time learned. Historical views can distinguish what was believed then from later corrections and expired evidence.

Answers distinguish verified, supported, inferred, disputed and unknown. Say “I don’t know” when appropriate, identify the specific missing evidence and propose the smallest useful check. Never imply a protected source exists to an unauthorized viewer.

### D7 · Retrieval and context construction

Prepare context at assignment, meeting, resumption, unfamiliar failure, material change or consequential decision. Reuse valid context on routine follow-ups. Allow autonomous investigation within access and cost limits. Filter by identity, clearance, sector, purpose, task, authority and current grant before search and ranking. Recheck provider eligibility before transmission and disclosure before sharing. Apply this to titles, suggestions, counts, caches, relationships, exports and derivatives. Rebuild affected contexts after revocation.

Search direct records, relationships, full text and metadata before semantic retrieval or selective reranking. Prefer applicable authoritative evidence, independence, freshness and consequences of omission over popularity. Expand progressively from metadata, conclusion and conditions through original excerpts, complete authorized sources and extended investigation. Include a short permission-filtered manifest of further references and unknowns. Seek a scoped answer, temporary access or escalation if needed.

Budget retrieved knowledge separately within each model context. Deduplicate role, objective, acceptance criteria, constraints, working state, facts, experience and selected skills. Standard mode uses relevant experience. Independent mode limits prior conclusions. Comparative mode develops an independent approach before comparison. Retain mandatory constraints throughout.

The employee Context inspector shows supplied records, versions, selection reasons, missing evidence, costs and budget. Allow pinning, optional exclusion, correction, independent attempts and rebuilding. Measure omissions, irrelevant context, stale use, unsupported conclusions, repeated investigation, leakage, expansions and cost per successful task using corrections and controlled samples.

### D8 · Employee experience and continuity

Use references across working, employee, project, department and company scopes. Retain useful techniques, conditional failures, professional feedback, responsibilities, expertise links and reconsideration triggers. Keep raw business history under D4. Avoid absorbing temporary instructions, unsupported assumptions, private information or entire projects into professional memory.

Central promotion considers novelty, recurrence, impact, evidence, cost of rediscovery, reusability and permitted audience. Preserve attribution. Prefer existing lessons, examples and optional skills before consultation, collaboration or verified practice. Distinguish awareness, familiarity and demonstrated competence. Sharing or summarizing cannot lower sensitivity automatically.

On reassignment, preserve identity and permitted general experience. Recheck qualifications, skills and source access, revoke old temporary authority and invalidate affected contexts. Transfer outstanding work. Reserve suspends execution and ordinary authority. Removal retires the identity and revokes access. Preserve deliverables, accepted knowledge and required evidence. Preview unique findings, tasks and resource ownership. Contain compromised employees first. Revalidate before restoring, without reinstating historical privileges.

Provide owner-inspectable Memory & Experience with evidence, corrections, selective reset and inheritance preview. Replacements can start fresh, use department knowledge or inherit selected authorized lessons. Exclude permissions, credentials, ratings and automatic qualification. Flag critical single-person dependencies and offer documentation, independent verification, backup assignment or explicit acceptance. No automatic hiring or inference for inactive employees.

### D9 · Understanding lifecycle and owner independence

Choose Delegate, Manage, Understand, Learn or Custom per project and override by subject. Distinguish access, notification, self-confirmation and demonstrated capability. Ask whether review is required, what evidence exists and what changed. Route owner, company, employee, evidence, decision, contradiction, documentation, continuity, currency and requirement gaps separately. Link prerequisites and resolve missing company evidence before teaching conclusions.

Each candidate carries a reason, required depth, known and missing pieces, contrary evidence, responsible party, resolution test and reopening condition. Validate significance before surfacing it. Track attempted, partial and sufficient resolution. Delivery suffices only for an awareness obligation defined that way. Verify consequential claims independently. A successful restoration test and the owner's ability to initiate recovery are separate records.

Distinguish resolved, delegated, accepted uncertainty, deferred, dismissed, superseded and expired. Preserve scoped corrections. Explain material changes on reopening. Offer short answers, trade-offs, evidence, demonstrations, optional exercises and independent challenges at decision points. Check consequential events for missed obligations without continuous AI review. Show coverage and uncertainty instead of a universal comprehension score.

Check owner independence for stop, revocation, commitments, active automations, deliverable locations, exports, recovery and provider changes. Offer an offline-readable handover report including incomplete work, dependencies, obligations and risks. Link understanding to the same trajectory as planning and execution.

### D10 · Corrections, forgetting and deletion

| Action | Effect |
|---|---|
| Correct | Version the authoritative interpretation, including scope or timing errors, and preserve permitted history. |
| Supersede | Establish a new applicable decision without rewriting what previously applied. |
| Forget | Exclude from operational reasoning and re-extraction. Keep only authorized historical material and minimal suppression metadata. |
| Archive | Remove from routine use and support deliberate historical access. Dormant knowledge remains available for targeted lookup. |
| Quarantine | Isolate suspect records or whole sources immediately. Keep independently supported findings distinct. |
| Redact | Remove sensitive portions and propagate removal through affected derivatives. |
| Delete | Purge targeted content with explicit coverage and remaining limitations. Distinguish external originals from managed references. |

Preview direct and inferred dependencies, incomplete tracking and affected pending actions. Search for unlinked copies where consequences justify it. Invalidate immediately across summaries, experience, skills, contexts, indexes, embeddings, caches, living documents, automations and understanding. Preserve independent tests. Reassess affected decisions and delivered outcomes. Hold unsafe reliance and regenerate selectively, even if billing limits defer optional reconstruction. Rule changes follow Governance.

Employees can fix routine drafts and challenge claims. Heads maintain records within delegated authority. Neither can conceal their own failures, violations, rejected work or approval history. Protect held evidence and require appropriate owner authorization for destructive changes. Allow scoped fresh attempts, clean contexts, independent or vanilla approaches, selective experience reset and project rebaselining without erasing accountability.

Support configurable reversible trash and confirmed immediate sensitive purge. Inspect files, extracts, messages, derivatives, processing jobs, exports, backups and known provider transmissions. Report removed, pending, retained under hold and externally unverifiable separately. Preserve a minimal content-free audit record where permitted. Enforce suppression on reimport, inheritance, regeneration and restore before access resumes. Disclose residual backup expiry and irreversible loss. Never promise recall of external copies.

### D11 · External sources and project onboarding

Bring Existing Project previews selected folders, repositories, documents, conversations, SynapTrace records, assets and supported connectors. Show exclusions, destination, sensitivity, estimated calls and cost, synchronization policy and authorization before processing. Preserve the original working location. Import grants no execution authority, standing grants or adoption of imported instructions. Deliberately authorize individual mixed personal items and their destination.

1. Inventory identifiers, paths, versions, fingerprints, types, duplicates and unsupported formats locally.
2. Extract supported text, headings, tables, symbols, dependencies, commits and existing transcripts. Index locally. Exclude secrets, caches, generated output and unrelated data. Gate optional OCR, transcription, embeddings and external processing separately.
3. Organize by structure and explicit references. Preserve one evidence lineage for overlapping exports and original conversations.
4. Reuse valid interpretations. Process significant unresolved sections within budget and investigate the remainder on demand. Distinguish discovered, indexed, extracted, supported, verified, adopted, disputed and quarantined information.
5. Provide a source-linked project briefing covering purpose, current state, architecture, decisions, branches, local changes, issues, tests, deliverables and unknowns. Show coverage for each section.

Choose reference, indexed or versioned reference, managed snapshot, monitored connection or full managed import. Offer inventory only, searchable, Economy, Balanced, Comprehensive or custom depth. Refresh once, manually, on access, on schedule, from events or by watching meaningful changes. Coalesce saves, fingerprint sections and track moved, unavailable, revoked and deleted sources separately. Refresh of external sources does not synchronize live company databases across devices.

Read supported SynapTrace versions through a consistent read-only snapshot. Map sessions and events to evidence, work units and episodes to trajectory, interpretations to candidates and explicit corrections to scoped history. Reconcile decisions against proposals and replies. Reassess gaps, claims, contradictions, constraints and failure patterns. Preserve test evidence, processing versions, usage and run coverage. Flag unsupported records. Never treat processed windows or zero gaps as proof of understanding. Compare against current specifications and later revisions before paying to reconstruct missing decisions.

Show discovery, eligible extraction, indexing, structural linking, selected analysis and verification separately, with counts, denominators, failures, exclusions, restrictions, costs and resumable checkpoints. Support portable knowledge packages with manifests, evidence, provenance, relationships, valid analyses and unresolved issues. Recheck permissions and trust at destination.

### D12 · Local storage and host availability

Run the background runtime separately from the desktop window. Continue authorized work while the window is closed. Support scheduled overnight operation, foreground-aware resource limits, checkpointing and return briefings built from evidence and expenditure. When the primary computer is asleep or off, local execution pauses. Report missed schedules and reconcile pending external actions before resumption. Defer hosted coordination, distributed execution, rented workers, remote wake, live multi-device replication and mobile management. Future remote management requires an available authorized host.

Separate active, retained, archived and disposable storage. Deduplicate within security boundaries, compress text, store changes, reuse Git versions, index large media by metadata first and reclaim reproducible caches or workspaces safely. Capture visual evidence selectively. Continuous recording is off. D4 timings remain provisional pending workload and hold tests. Preserve accepted assets, decisions and essential evidence by purpose.

Display managed and referenced sizes separately, by project and category, with growth, reclaimable capacity and configurable limits. Warn and pause storage-intensive writes before exhaustion. Never silently evict essential records. Use stable IDs, location mappings, repository identities and version fingerprints to reconnect moved resources. Resolve ambiguous matches explicitly.

### D13 · Recovery, portability and continuity

Use crash-safe transactions and consistent database snapshots tied to asset versions. Create recovery points before migrations, major governance edits, restructuring and destructive operations. Offer incremental encrypted backups to independent authorized storage, including external drives. Aim for three copies across two media with one offsite and an isolated copy where available. Backups are not live replicas. Keep keys separately recoverable under P4–P5.

**Proposed for testing.** During changes retain 15-minute recovery points for a day, hourly for a week, daily for 30 days, weekly for 12 weeks and monthly for a year. Allow milestone snapshots. Target daily independent backups and monthly isolated restoration rehearsal. Show actual recoverable time, uncovered external files and destination failures. A local snapshot on the same disk cannot recover a lost drive.

Continuity shows last successful copy, integrity, decryptability, actual restore test, dependencies, independent recovery routes and unknowns. Rehearse without live employees or integrations. Restore in restricted administration. Apply current deletion and revocation records before access. Reconnect references, authorize integrations anew and reconcile interrupted tasks, approvals, purchases and messages before deliberate restart. Recovery and handover must work without AI.

Distinguish a company move, restoration, isolated rehearsal, clone with fresh identity, template, department or project package and open-format export. Provide encrypted company packages, scoped project and knowledge packages, Markdown, JSON, CSV, original assets and a scoped offline HTML viewer. Include versioned manifests, accepted evidence and missing references. Exclude live grants, credentials and active external commitments from clones. Preserve history without replaying actions. Prevent two active authorities during migration.

### D14 · Database navigation and search

Preserve the PocketFirm-Office-Reference.html office location beside Operations. Replace the SynapTrace sign and click label with Database. Match the reference panel, borders, typography and controls. Switch between compact panel and expanded workspace without losing scope or position. Use actual local records, honest empty states and incremental loading. Keep mouse controls primary.

| View | Default experience |
|---|---|
| Home | Resume recent subjects, owner attention, newly established knowledge and pinned views. Reuse the Review queue. |
| Trajectory | Story by default, with Timeline for overlapping periods and Activity for detailed events. |
| Knowledge | Readable current pages, facts, decisions, conversations, meetings and maintained documents. |
| Understanding | Mine, Company, Employees and Resolved. Offer quick, operational and technical depth. |
| Assets | Shared E17 library across Database and Resources. Grid, list or folders, previews, original application, file location, accepted versions, evidence and revision requests. |

Scope all views to company, department, project, employee, asset or custom selection. Deep-link from office employees, rooms, tasks, decisions and deliverables. Keep Sources, Maintenance and Storage secondary. Surface only relevant issues on Home.

Universal search from office or Database starts with local text, structured filters, entities and relationships. Add eligible local semantic search and explicitly marked Ask AI investigation. Filter type, scope, author, date, status, reliability, source, impact and history. Show concise context, currency, authority, uncertainty and evidence links. Enable saved updating searches and pinned records. Never spend inference on ordinary navigation.

### D15 · Trajectory, exploration and living pages

Organize Story by objective and meaningful arc, then summarize developments, alternatives, rationale, decisions, subsequent revisions, implementation, verification and open questions. Expand to original messages, files, tests, costs and approval evidence. Include planning-only arcs immediately. No separate planning excerpt feed or manual digest prerequisite. Show discussion, decision and execution status independently. Label missing evidence and pending interpretation.

Start Explore at a selected subject with a small grouped neighborhood. Provide Explore, Origin, Impact and Contribution presets. Label edges for evidence, authority, dependencies, conflicts, supersession, verification and attribution. Use portraits, icons, text and line styles. Click to inspect, double-click to refocus, pan, zoom, drag, pin, expand or collapse. Provide tree and table alternatives. Layout edits never change hierarchy or evidence.

Use one inspector with Overview, Evidence, History, related records and permitted actions. Preserve back, forward, breadcrumbs, internal links, tabs and return context. “Why?” distinguishes recorded rationale from later reconstruction. “What if?” previews dependencies without applying changes. Compare versions, decisions, alternatives, costs and deliverables locally before optional semantic analysis. Read-only historical views distinguish knowledge then from later findings and obey present access and deletion rules.

Maintain source-linked specifications, handbooks, briefs, decision registers, issue lists, maintenance and handover documents through section-level updates. Show applicability, exceptions, pending issues, verification and implementation where relevant. Protect owner-authored or locked sections, detect conflicting edits and preview changes. Support direct edits, employee proposals, version comparison, restoration, correction, dispute and readable exports. Keep original evidence distinct from generated text. Protected changes follow their own approval process.

## Incident response

### I1 · Detection and containment

Built-in controls operate without an InfoSec department, assistant or AI budget. Combine preventive checks, anomalies, disclosure history, protected reporting and selective analysis. Assess severity separately from confidence, scope, reversibility and ongoing harm. Correlate duplicate alerts. Allow independent reporting around implicated managers.

Block the smallest operation that reliably stops the threat. Escalate to task pause, session quarantine, grant revocation, suspension, shared resource isolation or emergency restrictions as evidence warrants. Continue independently safe work. Reassess restrictions before release. Preserve protected evidence and emergency capacity. Notify the owner of impact, uncertainty, response, remaining operations and decisions needed through an independent route if necessary.

### I2 · Investigation and restoration

Record the timeline, approvals, effective rules, evidence, affected data, downstream artifacts and response. Assign an independent reviewer when implicated parties include managers or security staff. Separate safety to resume from accountability. Quarantine affected contexts and derived knowledge. Trace branches and deployments. Verify replacement credentials, clean state, restored data and current grants before staged resumption.

Allow verified low-risk recovery automatically. Require independent investigation and authorized serious recovery, protected owner approval for critical infrastructure and owner authorization for irreversible actions. Monitor after restoration. Preserve findings, route policy proposals through normal review and never automatically terminate employees.

## Governance

### G1 · Boundaries and authoring

| System | Responsibility |
|---|---|
| Database | Knowledge, history and evidence |
| Rulebook | Standards, procedures and behavioral requirements |
| Security | Isolation and protection of resources |
| Permissions | Who can access a resource or perform an action |

Skills attach to employees through a separate library. Neither skills nor rules grant access. Check clearance, independent sector access and action authority during retrieval, delegation, tool use and disclosure. Preserve originating authority through delegation.

Combine a readable handbook with enforceable controls. Support owner conversation, message conversion, templates, a structured editor and visual conditional logic. Keep original instruction, confirmed executable definition and readable explanation linked per version. Version shared glossary terms and evaluate changes against all referencing rules.

1. Distinguish tasks, preferences, ideas, decisions, exceptions and amendments. Disclose defaults and clarify material ambiguity.
2. Translate into supported components covering authority, scope, trigger, conditions, outcomes, evidence, strength, protection, timing and exceptions. Show enforcement coverage and missing integrations. Mandatory judgment requires review. Unsupported hard controls cannot silently become guidance.
3. Demonstrate normal, boundary and failure cases. Save confirmed behavior as regression tests. Show field-level and behavioral changes for revisions.
4. Validate authority, conflicts and impact before authorized publication. Preserve evidence and show effective rules and reasons per employee and task.

### G2 · Conflict resolution

Evaluate company, department, project or product, role, individual and task scopes. Department and project authority depend on subject. Neither automatically outranks the other.

Check security and permissions first. Apply eligible exceptions only to named requirements. Combine mandatory obligations and intersect comparable limits. A two-source minimum and five-source minimum yield five. Pause the affected action if requirements cannot coexist. Resolve defaults by authorized specialization. Guidelines permit justified deviation. Preferences guide choices among valid alternatives. Recency alone grants no authority.

Check at publication, assignment and execution. Outcomes are allow, allow with conditions, require approval, pause or deny. Bound manager negotiation by time, cost and authority. Escalate unresolved disputes. Owner instructions may override eligible defaults for one task. A mandatory conflict needs an explicit eligible exception or amendment. Clarify material contradictions with prior decisions.

### G3 · Department autonomy

Heads may manage local standards and reversible procedures within delegated boundaries. Evaluate cumulative cost, reviews, dependencies, capacity and cross-team burdens against an approved baseline. Protect independent metrics, owner alerts, audit evidence and authority limits.

| Change | Response |
|---|---|
| Routine | Activate and record |
| Supervised | Validate, monitor, include in digest and revert on configured triggers |
| Restricted | Require higher authorization |
| Prohibited | Reject and record. Alert on significant or repeated attempts |

Employees may flag issues and suggest improvements. Owner permission governs formal challenges and adoption of learned changes beyond delegated authority. Proposals leave current rules active. Performance alone cannot expand authority.

### G4 · Exceptions

Prefer equivalent compliant alternatives, then eligible substitution, deferral, scope reduction or waiver. Emergencies have separate qualifying conditions. Rule authorship alone confers no waiver authority.

Record rule version, beneficiary, task, reason, evidence, authorizer, safeguards, expiration, use limit and obligations. Expire at the earliest applicable boundary. Separate duties, prohibit retroactive grants and automatic renewal, aggregate related waivers and detect temporary rewrites that bypass limits.

Deferrals create linked obligations with deadlines and escalation. Revalidate exceptions after rule changes. Repeated use triggers investigation rather than automatic relaxation.

### G5 · Failures and violations

Distinguish execution, quality and capability problems from procedural, permission, security, governance and evidence-integrity violations. Assess harm, recurrence, reversibility, evidence, scope and containment. A denied request alone does not establish misconduct.

| Response | Trigger and action |
|---|---|
| Retry | Recoverable failure within budget. Change the approach for substantive failures. Reconcile uncertain external effects before repeating. |
| Pause | Missing evidence, authorization, resources or conflicting requirements. Preserve work and isolate the smallest affected scope. |
| Department head | Exhausted retries or local blockers. Guide, review, reassign or use delegated resources. |
| Owner | Protected decisions, serious consequences, unresolved disputes or implicated managers. Assistant incidents go directly to the owner. |
| Restrict | Limit affected tools, skills or authority while permitting safe work. |
| Suspend | Immediately contain credible serious threats. Stop new work, delegation, schedules and tool calls. Preserve evidence and reconcile outstanding operations. |

Skip levels when necessary. Investigate shared providers, knowledge, rules, skills and validators before attributing fault. Require documented remediation and independent verification, with owner approval for critical reinstatement. Preserve identity and history. Never fire automatically.

### G6 · Retroactivity

Use prospective application for administrative changes, next relevant checkpoint for ordinary procedures, immediate checks for revoked access and future spending, and targeted retrospective review for affected historical work.

Preserve original task snapshots and transitions. Recheck authorization before sensitive actions. Retain verified work, reassess affected evidence and add targeted milestones. Escalate unfunded changes. Limit grandfathering, including reopened or expanded work.

Separate historical compliance from current suitability. New rules cannot create past violations. Preserve original artifacts and link remediation. Support scheduled transitions. Rollback creates a new version and cannot undo external effects.

### G7 · Regulatory simulation

Target zero inference tokens for routine simulations of structured rules. Capture reusable metadata during execution. Isolate hypothetical state and never replay live side effects.

1. Static validation checks authority, conflicts, dependencies, capacity and missing controls.
2. Historical replay filters relevant events and calculates changed obligations, workload, costs, exceptions and downstream effects. Missing evidence stays unknown.
3. Selective AI review uses authorized samples and excerpts, caching and bounded expansion for unresolved judgment. Respect spending limits and return partial findings when exhausted.
4. Live trials use shadow evaluation, limited rollout or monitored activation with rollback conditions. Preserve critical protections throughout.

Compare alternatives. Label measured, calculated, estimated, AI-assessed, unknown and trial-confirmed findings. Show uncertainty, evidence, tokens and cost. Historical coverage cannot establish prevented harm. Start with structural checks, explicit hypothetical cases and observation when history is sparse.

## Owner protections

### P1 · Protection and authorization

Protection controls modification and overrides independently of rule strength. Standard covers local procedures. Protected requires explicit scoped confirmation for consequential changes. Locked uses dedicated administration and identity verification for authority expansion, sensitive access, financial ceilings and irreversible actions. The detailed action matrix remains open.

Built-in safeguards preserve owner identity, independent enforcement, protected alerts, credential isolation, evidence integrity and emergency control. AI text cannot authorize actions on the owner's behalf.

Support one-time, task-specific, temporary and standing authorizations plus permanent versioned amendments. Bind approvals to confirmed content, recipients, resources and limits. Material changes invalidate approval. Support expiry, review, revocation and itemized batches. Separate AI usage from purchases and transfers. Standing grants cannot replace B4 approval for each outgoing communication or F2 transaction controls.

### P2 · Voluntary commitments

Support optional cooling-off periods, additional authentication, deliberate confirmation, cumulative change limits and commitment rules. Show impact and require fresh confirmation after waiting. Allow immediate cancellation. Weakening a safeguard must satisfy the existing controls. Aggregate across assistants, devices, providers and related actions.

Keep company autonomy independent of owner commitment settings. Local controls deter impulsive changes but cannot guarantee resistance to someone controlling the host. Explain when stronger guarantees require independent enforcement.

### P3 · Emergency and recovery paths

| Path | Required behavior |
|---|---|
| Containment | The authenticated owner can immediately pause work, freeze new spending, block external actions and revoke access without the assistant, tokens or waiting periods. Reconcile submitted operations. |
| Operational recovery | Authenticate a narrow, expiring incident authorization with evidence, limits, logging and retrospective review. Preserve unrelated safeguards. An optional reserve stays within the preauthorized combined ceiling. |
| Account recovery | Verify independent recovery options before enabling dependent restrictions. Restore administration in a contained state. Preserve commitments, review sessions and pending approvals, and require deliberate restart. |

An AI cannot serve as a second human approver. Never assume a remote stop reached an offline host.

### P4 · Owner identity and devices

Keep ownership independent of authentication, session authority, employees, email, assistants and AI availability. Offer device-specific enrollment, short-lived pairing with verification on both ends, configurable management rights, session review and revocation. Require fresh verification for sensitive operations and stronger protected confirmation for recovery changes and ownership transfer. Bind mobile approvals to the exact action. Show pending revocations and unreachable hosts explicitly.

### P5 · Recovery readiness

Provide redundant independent recovery routes such as another authorized device, a separately stored hardware authenticator and an offline recovery kit. Distinguish restoring identity from decrypting and restoring data. Protect encrypted backups and recovery material separately. Verify independence before removing the last viable route. Warn about shared dependencies, stale backups and untested recovery. Offer non-destructive recovery rehearsal and independent recovery notifications.

Restore into restricted administration, revoke compromised sessions, recheck approvals and require deliberate resumption. Preserve unrelated commitments. Explain the risk of permanent loss if all viable keys and backups disappear. Do not create a universal bypass. Exact recovery combinations and optional trusted contacts require design and testing.

## Delivery direction

### T1 · Windows first and future mobile access

Build the personal-use prototype for Windows first. Preserve the option of macOS, Linux and later commercial distribution. Use Tauri 2, React, TypeScript, Vite, Canvas 2D, Rust, local SQLite, Markdown and structured records. Keep Windows-specific credential storage, process management, paths and desktop controls behind platform interfaces.

Design shared, versioned commands and events for desktop and future mobile clients. Keep authorization, approval scope, evidence, scheduling and cancellation in the runtime. A later touch-oriented companion can navigate the office, chat, review evidence, receive alerts, approve exact actions and request emergency stops under P4–P5. Show stale state, queued requests and confirmed outcomes distinctly. Remote execution requires an available authorized host. No mobile build, network listener, remote database or cloud hosting is required for the Windows prototype.

### T2 · Runtime, installation and extensions

Use one primary background runtime, a separate interface and isolated workers where required. Support direct model APIs, Playwright, native background terminals and pseudoterminals, Git worktrees and graduated isolation. Keep interfaces modular for providers, tools, MCP, department templates and business modules. Defer a general third-party plugin platform.

Provide a standard installer with essentials included. Explain optional dependencies and obtain owner permission before installing them. Offer recommended paths and independent location choices for company data, workspaces, assets and backups. Detect capacity and scale concurrency and optional features down while preserving lightweight core use. Offline, retain office access, records, local search and settings. Revalidate authority and external effects before resuming network work under R5.

### T3 · Incremental delivery and feasibility

Start with a playable pixel office connected to real local state. Deliver independently reviewable end-to-end increments, including E2 across the initial provider set in milestone2. Test high-risk capabilities before dependent milestones. Include parallel browser isolation, background terminals, graphical isolation, metered API execution, locked-screen behavior, recovery and rendering performance. Record the environment, observed results, limitations and fallback. Keep unsupported operations unavailable.

## Acceptance scenarios

Planned checks, not executed tests.

| IDs | Observable result |
|---|---|
| O6 | Start with the reference template, resize a floor and add another. Reject a blocked doorway. Furnish, unassign and remove a vacant room, then undo and redo. Change seating and verify permissions stay unchanged. Navigate by minimap, focus and reset without simulated costs. |
| O7 | Recreate a saved character offline with zero model calls. Change personality and verify identical visuals for the same activity. Transfer between uniformed and casual departments, then restore. Only department clothing may change. Verify personal clothing, overrides, equipment and accessories persist. |
| O8 / H1 | Expand Engineering into Software and Backend without extra hires. Verify the nearest assigned head manages Backend. Assign one engineer to two projects and move their desk across floors. Count them once and preserve their primary manager, department, clothing and access. |
| O9 | Share a lab across disciplines and import furniture alone. Verify grants remain unchanged, deleting a desk leaves work running and the Operations bookshelf still opens projects. Add staff until expansion is proposed and verify manual edits survive. |
| O10 | Observe unassigned wandering without inference. Start two tasks and verify one avatar reflects the higher priority. Single-click mid-walk and inspect both live sessions in the right sidebar while work continues. Deselect to resume movement. Hide previews, inspect the conversation and verify offscreen work continues. |
| O1–O3 | Fifth hire appears in full roster and count while only four appear in lobby. Sign and avatar clicks differ. Custom appearances persist. |
| O4 | Resolving a notice decrements the bell once across views. Reading a report leaves it unchanged. The assistant's edited schedule persists. |
| O4 / E2 | Hire inherits the default model. Override it and resolve provider disconnection. No credential appears in business records. |
| E1–E2 | Real task produces linked evidence and a report after restart. Waiting alone never advances progress. |
| D1 | A decision links to its source and successor. A peer with equal clearance outside the sector cannot recover restricted context through a summary. |
| G1–G2 | A limit above $10 allows exactly $10 and gates $10.01 including subtasks. A direct owner request cannot silently bypass the gate. |
| G3–G4 | A head changes formatting independently. Split waivers cannot remove independent review. Deferred obligations survive expiry. |
| G5 | A timed-out external send is reconciled before retry. A compromised shared skill can be isolated without firing employees. |
| G6 | Revocation blocks the next sensitive action on an old task. A new test flags historical outputs without retroactive penalties. |
| G7 | Structured replay uses zero AI calls, labels unknowns and creates no live side effects. |
| P1–P3 | Changed attachments invalidate approval. Removing a wait respects that wait. With the assistant offline, containment works and recovery preserves commitments. |
| H1–H3 | Transfer a developer with an active grant. Old access stops, secondary work is reviewed and the new title adds no privilege. Split requests cannot exceed the ceiling. |
| S1–S2 | Two overlapping salary reports could reveal an individual. Hold the second disclosure. A restricted meeting segment stays out of unauthorized minutes and model context. |
| S3–S4 | Request a meeting through the selected assistant. Return availability only. Switching providers revokes the old connection. A relayed owner claim cannot approve a protected action. |
| S5 | An approved editor trial can export a sample. An additional plugin pauses for the owner even in a sandbox. An in-scope dependency reinstall proceeds. |
| E3–E4 | Two employees edit separate branches. Waiting frees inference capacity. A changed target forces renewed integration checks. Conflicting desktop control queues. |
| A1–A2 | Inspect a permitted request and a denied cloud fallback. Restricted fields never leave the host. A proposed tool call with revoked rights fails before execution. |
| A3–A4 | Race two calls for the last budget allocation. Only one reserves it. Cancel in flight, restart and reconcile missing usage without recording zero or duplicating an external action. |
| A5 | Capture an approved decision without inference. Reuse a completion report while keeping unsupported claims unverified. Process changed evidence once. An unchanged sweep and the digest's own log trigger zero further calls. |
| A6 | Start in Balanced, override one project and exhaust its memory budget. Capture continues and pending analysis remains visible. Restore funds and resume without duplicate work or double billing a combined response. |
| D2–D3 | Link an accepted option to its actual proposal in the trajectory. A failed assessment shows incomplete coverage. A dismissed false gap stays dismissed after an unrelated edit. |
| D4 | Compact duplicate activity, retain held evidence and show expired originals. Audit a correction without exposing a secret. |
| I1–I2 | Isolate a compromised browser and affected branch while unrelated work continues. Verify clean restoration and require protected approval for critical recovery. |
| P4–P5 | Rehearse lost-device recovery with the assistant and AI offline. Verify backup decryption, revocation status, preserved commitments and deliberate restart. |
| O5 | One learning item appears in Database and Review. Resolving it updates both views without duplicate processing. |
| U1 | Start with an empty Korean office. Resize during a highlighted step, skip and replay in English. Verify no paid call, permission change or external send. |
| U2 | Change density, find an advanced setting, reject an invalid value and preview reset. Confirm tray state matches actual execution after closing, pausing and quitting. |
| U3 | Group two drafts during quiet hours. Approve only one. Verify the other stays pending, notification previews hide sensitive content and protected alerts remain accessible. |
| U4 | Enter Hangul, switch UI language and retain a separate document language. Check both themes, keyboard access, reduced motion, silent first launch and independent audio settings after restart. |
| U5 | Inject a partial write, ambiguous send timeout and unexpected error. Check English and Korean messages against actual effects. No false success, invented cause or duplicate send. |
| U5 | Decline an update and verify the version stays unchanged. Interrupt an approved migration on a test copy. Verify preserved data, reported version and recovery or explicit rollback limitation. |
| M1–M2 | Quick Create and duplication make zero inference calls. The duplicate has no private history or grants. A learned procedure leaves personality unchanged. |
| M3 | Transfer an employee with pending work and a restricted session. Verify handoff and loss of access. Standby releases compute and grants. Reactivation rechecks eligibility. |
| M4–M5 | A well-run negative experiment earns credit. A delayed approval is attributed correctly. An idle critical reviewer retains coverage without a mandatory appraisal. |
| K1–K2 | Import a scripted skill without execution. Customize one employee only. Vanilla mode can skip inefficient guidance while mandatory verification remains enforced. |
| K3–K4 | A trivial observation triggers no analysis. A repeated unchanged failure stops. A relevant version change surfaces one reconsideration item without starting a paid experiment. |
| E5–E6 | Discuss and then plan under a separate cap. No extra intent call or implementation occurs. Child tasks cannot multiply the cap. |
| E7–E8 | Two employees claim one eligible task. Only one owns it. Exclude its author from independent acceptance. Submission alone earns no verified weight. With no eligible staff, the head can request a hire. |
| E9 | Detect a dependency cycle and forecast deadline risk. Consolidate shared blockers into one escalation. Waiting consumes no inference. |
| E10–E11 | Inspect agent side messages without generating replies. Chair a bounded meeting. Stop execution and restart. Stopped work stays stopped and unreachable hosts remain visible. |
| E12–E13 | A progressing render stays healthy. Passing tests on a different build cannot establish completion. Annotate the artifact, request a targeted revision and challenge acceptance without losing prior evidence. |
| E14 | Reconcile a timed-out send before retry. An exhausted approach reaches management without silently abandoning the objective. |
| E15 | Consolidate missed runs safely. Overnight work stops at its ceiling or an empty backlog. A research-only mandate cannot initiate implementation. |
| E16–E17 | Archive an app delivered to an existing repository. Find its accepted snapshot after the working copy changes. Monitoring continues on its own budget while project grants expire. |
| A7–A8 | Leave an empty queue overnight and replay routine events with zero inference. Override one employee model without changing memory routing. Increase productive spend and verify the fixed limit stays unchanged. Only an owner-approved extension funds extra work. |
| A7–A8 | Replay mode costs without calls. Inspect retries and combined request allocations. Interrupt a batch and reconcile uncertain billing before resumption. Confirm local-only mode blocks all external memory calls. |
| D5–D6 | Accept five options with one exception, then revise local hosting scope. Show original and current understanding at both dates. Three copies count as one source. Missing evidence produces an explicit unknown. |
| D7 | Revoke sector access after caching. Verify no title, count, manifest, graph edge or context leaks. Independent mode omits optional conclusions while retaining controls. |
| D8 | Transfer a specialist, then remove and replace them. Preserve permitted lessons and accepted work. Detect a sole dependency. Reject inherited privileges, confidential data and unearned competence. |
| D9 | A delivered explanation leaves an operational gap open. Resolve against its stated test and reopen only the changed step. Generate an offline owner handover. |
| D10 | Correct a premise while retaining an independent test. Quarantine a source, inspect impacted work and prevent stale retrieval with zero budget. Reimport and restore after deletion without resurrecting suppressed content. |
| D11 | Index a repository with zero API calls. Import a Codex conversation and overlapping SynapTrace copy twice. Show one lineage, unsupported records, actual accepted decisions and no duplicated analysis. A one-section edit triggers only affected review. |
| D12 | Close the window during work, shut down and restart. Verify checkpoints and reconcile uncertain sends before retry. Move a repository, reconnect it and test low disk pressure without losing accepted assets. |
| D13 | Restore an encrypted backup offline onto a clean machine. Reject a corrupt copy, identify missing files and keep execution disabled. Open the independent export and verify clones cannot spend or replay grants. |
| D14 | From the reference office open Database, search offline, save a scoped view and inspect an accepted asset. Change panel size and return to the same record. Empty and large histories use real state without inference. |
| D15 | Trace a planning-only decision to its proposal, compare a revision and explore affected work. Reposition nodes without changing evidence. Regenerate a living section without overwriting owner text or recursively triggering analysis. |
| R1 | Disconnect the fixed model during a task. No substitute, specialist model or subscription is used. A comparison can recommend an upgrade without changing the assignment. |
| R2 | Run parallel sessions with separate contexts, one employee identity and one aggregate limit. Reject nested hiring and independent acceptance by the same employee. |
| R3 | Operate concurrent browsers and terminals while the owner types and copies text. Check focus, clipboard, accounts, ports and worktree isolation. Refuse unsafe reuse. |
| R3 | Take over an employee workstation and verify input stops. Two personal desktop handovers require two explicit grants. No handover continues after screen lock. |
| R4 | Under resource pressure preserve owner priorities. Redistribute only unreserved department API funds. Verify the audit trail and no increase to any enclosing cap. |
| R5 | Close the office and lock the screen. Complete eligible research and queue a purchase and restricted action without executing them. Show the results and requests on return. |
| R5 | Restart after an uncertain external send. Resume safe independent work, keep paused tasks paused, and reconcile the send without duplication. Confirm consequential resumption separately. |
| B1 | Import Sweyvi meeting minutes and a partial GitHub change without a new user. Show remaining requirements and missing physical evidence. No purchase authority is inferred. |
| B2–B3 | Link a supplier to a product revision without creating an account. Mark shipment delivered, enter a different received quantity and keep the discrepancy visible. Complete a routine measurement with one value and release only dependent work. |
| B4 | Trigger low stock repeatedly. Queue one draft and continue unrelated work. A scheduled routine or assistant cannot send it without owner approval. Editing the recipient or attachment invalidates approval. A follow-up needs its own approval. |
| F1 | Import the same foreign-currency invoice twice. Count it once, retain the original and rate history and flag missing conversion rates. Token counts stay separate. |
| F2 | Exercise both checkout choices. Block changed prices, unapproved renewals of changed terms and agent bank transfers. Approving a quotation email alone never commits funds. |
| F3 | Change a component quote and inspect affected forecasts, assumptions and missing costs. Historical realized margins remain unchanged. |
| T1 | Exercise approval and cancellation through the runtime boundary without UI-only checks. Verify an unavailable host never produces a false acknowledgement. Review the contract for future mobile use. |
| T2 | Install on clean Windows, decline optional tools, select separate paths and open the office offline. Search records and change settings. Reconnect without replaying uncertain actions. |
| T3 | Demonstrate persisted office state after restart against the HTML reference. Require recorded feasibility results before enabling each dependent feature. |
| O1 / T3 | Compare office views and demonstrate navigation and inspection in English and Korean. Assess legibility and interactions while allowing creative changes. |
| E2 / R1 | Run identical controlled contract tests on at least two direct API connectors. Verify fixed model selection, credential separation and no paid fallback. |
| A2–A4 | Reject an over-limit test reservation before dispatch across concurrent providers. Reconcile retries against the shared development cap. |
| E2 / E13 | After controlled tests pass, run authorized real inputs through each initial connector. Independently verify source links, totals, unknowns, cost and saved artifacts after restart. |

## Simplification and release scope

**Agreed, Chapter 13.** Let simple work go directly to a qualified employee. Add planning, meetings and management when complexity or dependencies warrant them. Keep durable identities, skills, professional experience and evidence-based accountability without simulated hiring or promotion rituals. Capture broad eligible evidence, use structured processing first and reserve AI for useful interpretation. Combine common business records with specialized external applications.

Establish visual fidelity early, defer optional animation detail and deliver usable, verified increments on real local state. Group related requests for review while preserving each protected decision, especially B4 and F2. No simplification relaxes authorization, financial controls, truthfulness or evidence requirements.

**Agreed, Chapter 14.** The [implementation milestones and review plan](implementation-roadmap.md) defines the prototype, MVP, follow-on scope, evidence and review stops. Specification approval, implementation start and acceptance of a particular build are separate decisions.

## Open decisions

E7 C reconciles architecture E4 L with B4, P1 and AC071. Keep individual owner approval for every outgoing business message until explicitly amended. Standing preparation of recurring drafts is permitted. Protected financial actions retain F2 controls. Proposed AC089–AC094 cover conversation storage, controlled inference, desktop interaction, interruption, live conversation and funding controls.

**Implementation prerequisites and validation**

1. Enforce the owner-approved cumulative **$25 USD** development testing ceiling across all milestones, providers and retries. Increases require owner approval. Use controlled cases first and authorized real inputs after they pass, starting in milestone2. Keep exact build evidence outside this specification.
2. Validate initial hosted API connectors and R1–R5 on real hardware, including screen lock, crash recovery, isolation and cancellation. Evaluate Dot or Duet separately.
3. Validate A1–A8 with measured workloads. Set routing benchmarks, precedence, funding and retry defaults. Test retrieval quality, SynapTrace migration, partial data and understanding accuracy against reviewed fixtures.
4. Select isolation technologies, recovery factors, snapshot format, deletion guarantees, retention periods and supported source formats. Test offline recovery and host capacity. Validate D14–D15 against the HTML.
5. Review the expanded [delivery sequence](delivery-register.md) through milestone10 for MVP readiness. Revisit each affected decision with the owner before implementation. Mobile, hosting and distributed execution remain deferred.

## Maintaining this specification

Keep section IDs stable. Update affected requirements, acceptance scenarios and open decisions together. Record the reason and affected IDs below. Track implementation evidence separately. Product document revisions are independent of in-app rule versions.

| Revision | Decision record |
|---|---|
| 0.1 | Consolidated the visual reference, real execution, company Database, delegated governance and owner protections. Security and Permissions are next. |
| 0.2 | Consolidated H1–H3, S1–S5, E3–E4, D2–D4, I1–I2 and P4–P5. Revised O3–O4 and E2 for one optional assistant. Added proposed A1–A4 and review scenarios to make AI use and cost observable. |
| 0.3 | Adopted A5–A6 for structured memory during execution, incremental batches, separate operating budgets and Balanced defaults with department and project overrides. Added acceptance scenarios. |
| 0.4 | Added product principles, O5, M1–M5 and K1–K4. Consolidated navigation, employee management, skills and learning. Replaced formal HR processes with direct edits, evidence, selective review and reserve. Updated O3 and acceptance scenarios. |
| 0.5 | Added E5–E17 and acceptance scenarios covering Operations from explicit initiation through archival and maintenance. Added the Company Asset Library to Resources. Opened the Company Database discussion. |
| 0.6 | Consolidated A7–A8 and D5–D15, revised A6 and D3, and added acceptance scenarios. Owner revisions establish fixed memory funding, individual model choice and local-only database operation. Opened AI Runtime and Model Providers. |
| 0.7 | Added R1–R5 and B1 with observable scenarios. Aligned employee configuration, staffing, A3 and A7 with fixed API models and visible sessions. Clarified E15 unattended work and safe restart. Opened Finance and Company Economics. |
| 0.8 | Consolidated F1–F3 and B1–B4. Kept physical requests lightweight and clarified P1 to require owner approval for each outgoing external communication. Opened Office Design and Customization. |
| 0.9 | Consolidated office decisions O6–O10 and H1, renamed the unchanged HTML reference in O1 and D14, and added U1–U5 with bilingual prototype, guided tour, opt-in lo-fi audio and explicit unknown outcomes. Opened System Architecture and Deployment. |
| 0.9 working draft | Recorded Chapter 12 in T1–T3 and Chapter 13 simplifications. Linked the proposed Chapter 14 roadmap for owner review. |
| 1.0 | Finalized Chapters 12–14. Updated O1, E2 and T3 for creative pixel-office design and multiple initial APIs. Adopted small verified increments, grouped reviews, milestone branches and staged real-data trials. |
