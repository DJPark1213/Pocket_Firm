# Pocket Firm

**milestone1 accepted and closed · 2026-12-29**

Pocket Firm is a Windows desktop app for managing a local company in a pixel-art office. Plan floors, manage employees, hold local meetings and keep notes, messages, files and voice clips in SQLite. The interface supports English and Korean. Messages stay on the device. AI execution is unavailable in this build.

[Living product specification](docs/product-spec.md) · [Open decisions](docs/product-spec.md#open-decisions) · [Roadmap](docs/implementation-roadmap.md) · [Milestone review](docs/milestone1-review.md) · [Acceptance register](docs/acceptance-register.csv)

## milestone2 · In progress

See the [architecture decisions](docs/architecture-decisions.md) and [E7 delivery plan](docs/architecture-reconciliation.md) for the boundary between controlled evidence and upcoming live trials.

**Company overview.** All 20 department presets have distinct floor colors, matching uniforms and decorative equipment. Narrow spaces favor wall rows. Larger rooms can combine window-facing desks and connected clusters. The overview shows up to four employees per department. Open the department to inspect the full roster.

**2.1 — Local runtime foundation.** Open Menu → Operations → Assignments to save a draft for an existing employee, inspect its history or archive it. Drafts stay offline. [Review notes](docs/milestone2-review.md)

**2.2 — Provider settings.** Settings → Systems → AI providers supports one shared OpenRouter key and direct keys for OpenAI, Anthropic, Google, xAI, Meta AI and TypeSafe. Save stores a key locally in Windows Credential Manager. Check connection explicitly requests provider metadata. Model generation remains disabled.

**2.3.1 — Manual API keys.** Choose Add key and paste only the value into the masked field. Check & save contacts the selected provider for metadata before storing the key. A failed check leaves the previous key in place. Save key stores it locally without verification. Pasting alone sends nothing. There is no credential import from .env.local. A verified catalog does not confirm funds or generation access.

**Model picker.** Select None → Set default to clear the company default without modifying employee overrides. Known deprecated models and announced retirements are excluded from new selections. Existing defaults are flagged for review. Prices are public standard text estimates in USD per million input / output tokens. Hover a starred rate for tier details. A missing rate is unknown. Refresh the OpenRouter connection to update its cached rates.

**2.2.1 — Local login.** Create a local owner and save the recovery code before creating any company. Accounts live in `%USERPROFILE%\.pocket-firm\accounts.db` on Windows. The first launch copies the previous local catalog and linked companies from AppData as seen by the launcher. Original files stay in place as backups. Each new company has its own SQLite file under `companies/`. The previous `office.db` stays separate. On upgrade only the existing login credentials and retry state carry over. Passwords require at least 9 characters, including a letter and either a digit or a special character. Trust this device uses Windows Credential Manager to skip the password on future launches. Logging out revokes that trust. A successful recovery replaces the old code. Multiple local owners can each create independent companies. Use the exit door beside Settings or sign out from company selection to return to sign-in. Recovery requires the correct username and its recovery code. Only the last signed-in owner can resume automatically. Login gates app commands. The SQLite file and its backups remain unencrypted, so protect the Windows account and disk.

Closing the window preserves trusted sign-in. Reopening goes to company selection. During company creation, **Open AI provider settings on entry** opens Settings when you enter the office. It makes no API call.

**Tutorial (planned).** The guided tour and its Settings replay button are deferred. See [U1](docs/product-spec.md#u1--first-launch-and-guided-office-tour) for the walkthrough and [the implementation record](docs/milestone2-review.md) for verification.

milestone2 will introduce a restartable reporting assignment with scoped file access, provider controls and spending limits. The [expanded roadmap](docs/implementation-roadmap.md#release-boundaries) has one accepted milestone out of ten through daily use and twenty overall. Review [individual decisions](docs/delivery-register.md) before each implementation package.

Run `npm run review:chat` for the [isolated employee chat review](docs/reviews/2.4.3.md). It uses scripted replies and disposable storage.

[Chat recovery](docs/reviews/2.4.4.md) and [direct trial readiness](docs/reviews/2.4.5.md) are available for review. [Normal employee chat](docs/reviews/2.4.6.md) is on by default for eligible employees. Review limits or disable paid messages under Settings → Systems → Finance.
