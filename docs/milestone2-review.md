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

Only Check connection initiates HTTPS metadata requests. Direct connections use the [OpenAI model list](https://platform.openai.com/docs/api-reference/models/list) and [Anthropic model list](https://platform.claude.com/docs/en/api/models/list). OpenRouter checks the [current key](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key) before retrieving its [catalog](https://www.openrouter.ai/docs/api_reference/models). A listed model may still require separate access or capability checks. A default is a preference for later employee setup. It cannot start generation or authorize purchases.

Windows debug SHA-256 `55A60A114C5785C61257AB8206004B9AE9ED195CF9ED9197A94142125B20F025`.

- Four targeted Rust checks passed for schema 8 and 9 upgrades, metadata handling and credential lifecycle. The Windows vault check required a real Windows user session outside the sandbox. Controlled responses covered key rejection, replacement during a check, default selection and disconnection.
- One isolated native settings test passed for masked input, local persistence, an SQLite key scan and removal after restart in Korean. Test tracing was disabled. See test-results/provider-settings.png.
- Synthetic credentials only. No live authentication, model calls, payments or recharge. API spending was zero. Live checks remain open for the owner-configured connections.

### Company selector and direct keys

Settings → Systems groups the shared OpenRouter key and six independent direct keys in one section. Choose OpenAI, Anthropic, Google, xAI, Meta AI or TypeSafe to narrow the connection list. Meta AI includes Muse and Llama filters. Each connection can only show models reported by its catalog. TypeSafe Jev remains separate from employee chat defaults.

Direct key management and metadata checks do not enable inference. Three targeted backend tests passed using controlled metadata. The native provider test opened all six direct forms, selected both Meta filters and exercised the synthetic OpenAI key across restart. No real credentials or live requests were used.
