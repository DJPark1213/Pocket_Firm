# Pocket Firm

**milestone1 accepted and closed · 2026-12-29**

Pocket Firm is a Windows desktop app for managing a local company in a pixel-art office. Plan floors, manage employees, hold local meetings and keep notes, messages, files and voice clips in SQLite. The interface supports English and Korean. Messages stay on the device. AI execution is unavailable in this build.

[Living product specification](docs/product-spec.md) · [Open decisions](docs/product-spec.md#open-decisions) · [Roadmap](docs/implementation-roadmap.md) · [Milestone review](docs/milestone1-review.md) · [Acceptance register](docs/acceptance-register.csv)

## milestone2 · In progress

**2.1 — Local runtime foundation.** Open Menu → Operations → Assignments to save a draft for an existing employee, inspect its history or archive it. Drafts stay offline. [Review notes](docs/milestone2-review.md)

**2.2 — Provider settings.** Settings → Systems → AI providers supports one shared OpenRouter key and direct keys for OpenAI, Anthropic, Google, xAI, Meta AI and TypeSafe. Save stores a key locally in Windows Credential Manager. Check connection explicitly requests provider metadata. Model generation remains disabled.

milestone2 will introduce a restartable reporting assignment with scoped file access, provider controls and spending limits. Progress stands at 1 of 5 MVP milestones and 1 of 11 overall.
