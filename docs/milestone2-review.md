# Milestone2 · Implementation record

## 2.1 · Runtime and database foundation

Branch `milestone2` starts at `7602e4f`. This is an intermediate delivery. The live provider and report scenarios remain open.

Open Menu → Operations → Assignments. Choose an active employee, enter an objective and save a draft. Restart, inspect History, archive the draft and reopen it in View archive. The Korean path is 메뉴 → 운영 → 배정. No employees or sample assignments are created automatically.

Schema 9 backs up existing databases before migration. Version 8 upgrades produce an adjacent `office.before-runtime-*.db` snapshot containing the same private data as the original. New records cover settings, connections, model profiles, employee assignments, sessions, events, requests, attempts, reservations, usage, resource grants, artifacts and checks. The asynchronous command only lists, drafts and archives. Startup records interrupted sessions without replay and retains unknown charges for future reconciliation.

### Targeted evidence

Windows debug executable SHA-256 `3833A1D4CA211C2BF7751C481E89E97DF242F49E2DEC696D0D4BC22DA8E49DDE`.

- Five Rust checks passed with `cargo test --offline --locked --manifest-path src-tauri/Cargo.toml -- runtime:: migrate_old_office upgrade_twenty_styles`. Includes a version 8 fixture with employee, message and attachment, backup and restart, invalid drafts, rollback and idempotent recovery.
- One native test passed with `node --test --test-name-pattern="runtime drafts" tests/office.test.mjs`. Isolated captures are in `test-results/runtime-draft.png` and `test-results/runtime-history-ko.png`.
- No provider calls or spending. Recovery used synthetic session records. No live dispatch, credential store, permission enforcement or billing engine is enabled yet. Before enabling execution, ensure a second app instance cannot recover sessions still owned by a running process.

## 2.2 · Provider settings and credentials

Open Settings → Systems → AI providers. Each connection has one key slot. Save and Replace write to Windows Credential Manager for the signed-in Windows user. SQLite schema 10 holds an opaque reference, last check, model IDs and selected default. A backup alone does not contain keys. Disconnect removes the local key. Revoke a key at its provider if necessary. If Windows refuses deletion, the app reports a cleanup warning.

In 2.2 only Check connection initiated HTTPS metadata requests. Direct connections use the [OpenAI model list](https://platform.openai.com/docs/api-reference/models/list) and [Anthropic model list](https://platform.claude.com/docs/en/api/models/list). OpenRouter checks the [current key](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key) before retrieving its [catalog](https://www.openrouter.ai/docs/api_reference/models). A listed model may still require separate access or capability checks. A default is a preference for later employee setup. It cannot start generation or authorize purchases.

Windows debug SHA-256 `55A60A114C5785C61257AB8206004B9AE9ED195CF9ED9197A94142125B20F025`.

- Four targeted Rust checks passed for schema 8 and 9 upgrades, metadata handling and credential lifecycle. The Windows vault check required a real Windows user session outside the sandbox. Controlled responses covered key rejection, replacement during a check, default selection and disconnection.
- One isolated native settings test passed for masked input, local persistence, an SQLite key scan and removal after restart in Korean. Test tracing was disabled. See test-results/provider-settings.png.
- Synthetic credentials only. No live authentication, model calls, payments or recharge. API spending was zero. Live checks remain open for the owner-configured connections.

### Provider filters and direct keys

Settings → Systems groups the shared OpenRouter key and six independent direct keys in one section. Choose OpenAI, Anthropic, Google, xAI, Meta AI or TypeSafe to narrow the connection list. Meta AI includes Muse and Llama filters. Each connection can only show models reported by its catalog. TypeSafe Jev remains separate from employee chat defaults.

Direct key management and metadata checks do not enable inference. Three targeted backend tests passed using controlled metadata. The native provider test opened all six direct forms, selected both Meta filters and exercised the synthetic OpenAI key across restart. No real credentials or live requests were used.

## 2.2.1 · Local owners and company entry

- Choose English or Korean from the dropdown. Create an owner with a unique username, inline password checks and a recovery code. A new owner starts without a company. Company creation opens the new office directly.
- Log in with Trust this device enabled, close the window and reopen from the taskbar. Expect the signed-in company picker. The exit door beside Settings signs out and revokes trust. Recovery rotates the recovery code.
- Windows redirected AppData differently for packaged and taskbar launches. The app now uses %USERPROFILE%\.pocket-firm. On first migration, launch from the environment containing the original account catalog. SQLite snapshots include only linked company files. The original files remain intact. An existing destination takes precedence. Separate catalogs are never merged automatically.
- Verified the migration regression test with a missing company file and a subsequent restart. The isolated desktop login, restart and recovery test passed. Reopening the rebuilt app through the pinned Windows shortcut restored the signed-in owner and existing company without a password prompt. No live provider call was needed.

### Deferred · Guided tour (U1 / AC031)

Start on the real company overview. Dim the surroundings, point to one live control at a time and follow it through resizing, zoom and sidebar changes. Provide Back, Next, Skip and Settings → Tutorial for replay. Check an empty Korean office and replay in English. Verify that emergency controls remain accessible and the tour sends no messages, grants no permissions and incurs no API charges. This case remains untested until implemented.

## Office refinement before 2.3 · Approved

The desktop company overview and planning preview use the same adaptive placement logic. All 20 saved themes supply distinct floor tints, staff accents and decorative equipment. The original five departments remain the default. No schema migration is required. The full department interior remains separate.

- Ten focused tests passed with `node --test tests/hybrid.test.mjs tests/motion.test.mjs`. Coverage includes theme stability across slots, fixture limits and access, hybrid and narrow layouts, door routes, staffing, chair visibility and shared spaces.
- The Windows development build passed the isolated default-office check with `node --test --test-name-pattern="default office uses the five HTML departments" tests/office.test.mjs`. Reviewed the default office and adjusted signs to clear the equipment.
- This visual change leaves inference disabled. The next review covers controlled connector tests under AC079. Budget enforcement and live delivery remain separate gates under AC080 and AC081.

## 2.3.1 · Connector contract and manual key checks

The internal Rust contract defines fixed profiles, request scope, supported settings, response usage, streaming callbacks, cancellation and deadlines. No generation command is exposed. Controlled connectors exercise the contract only. The two real direct adapters still need AC079.

Add key and Replace key accept manual entry. Check & save requests metadata from the selected host before storing a replacement. Save key is offline. No environment file import. The app clears the submitted field but does not alter the system clipboard.

Seven filtered Rust tests (inference::tests and providers::tests) and two isolated desktop tests (provider key lifecycle and sidebar width) passed. Tested with synthetic keys and controlled metadata. No live credentials, external provider calls or charges. Live access remains unverified.

### Provider picker follow-up · 2026-12-29

The picker accepts None even without a verified catalog. It filters provider retirement flags and known model IDs from both cached and refreshed catalogs, and checks eligibility again on save. Review exact IDs against [OpenAI](https://developers.openai.com/api/docs/deprecations), [Anthropic](https://platform.claude.com/docs/en/about-claude/model-deprecations) and [Google](https://ai.google.dev/gemini-api/docs/deprecations) when refreshing the list.

The reference rates in src/modelRates.ts come from the six linked provider pages in that file. The public [OpenRouter catalog](https://openrouter.ai/api/v1/models) supplies fallback gateway rates and announced expirations. Prefer verified catalog rates. Keep unpriced or variable units unknown. Refresh both snapshots before relying on them for future comparisons. These estimates never enable spending.

Seven provider backend tests and two isolated desktop tests passed. A separate synthetic UI check verified rate columns, key rejection and tooltips. No user credentials were used for external requests.

## 2.3.2 · OpenRouter connector · Controlled checks passed

The internal Windows connector uses the shared verified OpenRouter connection, a fixed catalog model and a caller-specified upstream. It disables fallback, redirects and provider data collection, requires parameter support and sends text only. The initial output ceiling is 16,384 tokens. Dynamic routing aliases and plugin suffixes are excluded. Explicit catalog-listed :free variants are allowed.

Regular and streamed replies return finish state, generation ID and reported usage where available. Missing costs stay unknown. The connector never retries. Cancellation before dispatch stops the request. Interrupted responses after dispatch have uncertain billing. A blocking Windows network call may delay cancellation until it returns or times out.

Nine focused Rust tests passed across the connector, inference contract, lifecycle and provider metadata. Controlled tests used in-memory SQLite, synthetic credentials and response bodies. No live HTTP dispatch, paid generation or renderer command was enabled. Live transport, authentication and billing remain unverified. Employee selection and durable accounting follow in 2.3.4 and 2.3.5.

References include OpenRouter [provider routing](https://openrouter.ai/docs/guides/routing/provider-selection), [streaming](https://openrouter.ai/docs/api/reference/streaming) and [usage accounting](https://openrouter.ai/docs/guides/guides/usage-accounting).

## 2.3.3 · Direct text connectors · AC079 controlled pass

[Function inventory, call flow and worked data example](reviews/2.3.3.md) for source revision `100edbd`.

OpenAI, Anthropic, Google, xAI and Meta use fixed provider endpoints and the Chat Completions wire format. The direct path reads the selected workspace connection and its verified catalog at dispatch. It never routes through OpenRouter. Jev is reserved for typed decisions. Text only, up to 16,384 requested output tokens, subject to each model's actual limits. An absent usage field stays unknown.

### Terminal review from the repository root

```powershell
cargo test --offline --locked --manifest-path src-tauri/Cargo.toml providers::direct::tests -- --nocapture --test-threads=1
```

Expect nine passes, zero failures and one PASS line per provider. A panic, missing provider or mismatch in dispatch count fails review. The broader focused run including shared OpenRouter parsing and the inference contract passed 15 tests. The optional gateway demo was ignored.

```text
SIMULATED  employee, messages, model catalog and key references
REAL       request checks and in-memory SQLite lookup within the supplied workspace
SIMULATED  vault read
REAL       credential validation, provider selection and JSON serialization
SIMULATED  HTTP transport and provider replies
REAL       stream decoding, usage extraction, cancellation and failure mapping
UNTESTED   Windows vault with real keys, live service behavior and billing
```

- Security PASS in controlled tests. Wrong connection, a mismatched key prefix, missing vault entry, disabled connection, changed model and retired entries were denied. Two databases with the same connection ID selected distinct references. Synthetic keys stayed out of request bodies. No fallback or retries after 401, 402, 429, 503 or malformed output. Code inspection confirmed fixed HTTPS destinations and disabled redirects. Live identity, authorization and budget enforcement remain untested.
- Edge cases PASS. Zero and 16,385 output tokens rejected, 16,384 accepted. Missing usage remained unknown. Cancellation after dispatch preserved billing uncertainty.
- Stress PASS. Eight workers with independent in-memory databases completed 200 requests with 200 dispatches in 20.4 ms and a follow-up succeeded. This measures local fixture handling only. No production database writes, live inference calls or charges. No persistence change to inspect.
- Provider references for the [OpenAI](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Anthropic](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk), [Google](https://ai.google.dev/gemini-api/docs/openai), [xAI](https://grok.com/product/api/chat) and [Meta](https://dev.meta.ai/docs/protocols/chat-completions) adapters.

## 2.3.4 · Employee model selection · AC008 controlled pass

The owner can accept the company suggestion at hire, pick a fixed provider and model, or choose None. Editing an employee leaves the assignment alone unless explicitly changed. New sessions copy the employee output limit. A disconnected profile stays visible until the owner reconnects or replaces it. Reasoning effort, sampling, context controls and tools remain unavailable under the current text contract.

[Function inventory, data transformations, test commands and security evidence](reviews/2.3.4.md). Fourteen focused Rust checks and one headless UI check passed. The Windows release build succeeded. Desktop owner review remains open.

### 2.3.4 refinement · Connection required

[Readiness, model maximum and migration evidence](reviews/2.3.4-readiness.md) supersedes the editable token cap described above. Schema 12 retains old session snapshots. The debug build passed compilation. Native desktop review and live execution remain open.

## Interface refinement after 2.3.4

Applied the [UI standard](ui-standard.md). Cancel and the primary action share a row after form content. Key entry retains both verification and offline save alongside Cancel. Tooltip uses localized data-tip text and a shared gold-accent popover. Shared table layouts reserve one chair at each long-edge setting before checking paths and placing other furniture.

Manual review of isolated Edge renders used simulated company data. English Add employee at 1320 × 820 and Korean Edit employee at 980 × 740 showed aligned actions at the end of the scrolling form. Add cancellation returned to the roster. Checked tooltip focus, hover and Escape. The overview showed 12 meeting chairs and six creative chairs. The filtered shared rooms test passed for seat counts, direction, access, doors and boards. Windows debug build passed. Native desktop review and unusual custom room shapes remain unverified.

~~~powershell
node --test --test-name-pattern="shared rooms" tests/motion.test.mjs
~~~

## 2.3.5 · Accounting and failures

[Backend review and terminal walkthrough](reviews/2.3.5.md). AC023 and AC080 passed with controlled transport. Thirteen targeted checks passed. One of 200 competing attempts reached the simulated provider. Uncertain charges remain pending across a restart. Actual spend was $0. The accounting entry point is internal. Controlled application integration follows in 2.3.6. AC081 remains open.

## 2.3.6 · Integrated controlled execution

[Function inventory, data flow, security review and PowerShell walkthrough](reviews/2.3.6.md). AC082 and AC088 passed offline. Eleven focused tests and the separate read-only inspector passed. Sixty-four starts produced one report and one attempt. Actual API spend was $0. The desktop app still exposes drafts only. Live calls, owner authorization and production execution remain separate gates.

## 2.4.1 · Conversation storage and execution origins

[AC089 backend review and terminal demonstration](reviews/2.4.1.md) · 13 focused tests passed. Dispatcher integration remains open for 2.4.2.

## 2.4.2 · Controlled employee conversation

[AC090 implementation, security checks and terminal demo](reviews/2.4.2.md) · 43 focused checks passed. Synthetic transport only. Desktop integration remains open for 2.4.3.

## 2.4.3 · Employee conversation review

[Controlled results and owner checklist](reviews/2.4.3.md) · AC091 pending visual acceptance. No live provider calls.

## 2.4.4 · Stop and recovery

[Recovery evidence](reviews/2.4.4.md) · grouped demonstration with live readiness. No external calls.

## 2.4.5 · Live readiness

[Offline and authorized live evidence](reviews/2.4.5.md) · AC093 passed for two isolated direct calls. Estimated $0.000104 combined. No permission for repeats.

## 2.4.6 · Employee chat and context

[Offline evidence](reviews/2.4.6.md) · Owner accepted 2.4.6. AC096 live coverage remains partial. Additional paid testing is deferred.
