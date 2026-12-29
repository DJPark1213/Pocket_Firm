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

Next up is 2.2, provider settings and credential storage.
