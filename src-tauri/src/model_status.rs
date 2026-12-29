use super::Provider;
use serde_json::Value;

// Reviewed 2026-12-29. Match exact provider IDs, never an age or version cutoff.
// https://developers.openai.com/api/docs/deprecations
// https://platform.claude.com/docs/en/about-claude/model-deprecations
// https://ai.google.dev/gemini-api/docs/deprecations
pub(super) fn deprecated(provider: Provider, model: &str) -> bool {
    if provider == Provider::OpenRouter && expiring(model.split(':').next().unwrap_or(model)) {
        return true;
    }
    let (vendor, id) = if provider == Provider::OpenRouter {
        let Some((vendor, id)) = model.split_once('/') else {
            return false;
        };
        (vendor, id.split(':').next().unwrap_or(id))
    } else {
        (provider.name(), model)
    };
    match vendor {
        "openai" => matches!(
            id,
            "gpt-4o"
                | "gpt-4o-2024-08-06"
                | "gpt-4o-2024-11-20"
                | "gpt-4o-mini"
                | "gpt-4o-mini-2024-07-18"
                | "gpt-4.1"
                | "gpt-4.1-2025-04-14"
                | "gpt-4.1-mini"
                | "gpt-4.1-mini-2025-04-14"
                | "gpt-5.5-cyber-preview"
                | "gpt-5.3-codex"
                | "gpt-5.4-nano"
                | "gpt-5.4-nano-2026-03-17"
                | "gpt-5.1"
                | "gpt-5.1-2025-11-13"
                | "gpt-5"
                | "gpt-5-2025-08-07"
                | "gpt-5-mini"
                | "gpt-5-mini-2025-08-07"
                | "gpt-5-nano"
                | "gpt-5-nano-2025-08-07"
                | "gpt-5-pro"
                | "gpt-5-pro-2025-10-06"
                | "o3"
                | "o3-2025-04-16"
                | "o3-pro"
                | "o3-pro-2025-06-10"
                | "gpt-3.5-turbo-0125"
                | "gpt-3.5-turbo"
                | "gpt-3.5-turbo-completions"
                | "gpt-4-0613"
                | "gpt-4"
                | "gpt-4-0613-completions"
                | "gpt-4-completions"
                | "gpt-4-1106-preview"
                | "gpt-4-turbo"
                | "gpt-4-turbo-2024-04-09"
                | "gpt-4-turbo-completions"
                | "gpt-4.1-nano"
                | "gpt-4.1-nano-2025-04-14"
                | "gpt-4o-2024-05-13"
                | "o1-2024-12-17"
                | "o1"
                | "o1-pro-2025-03-19"
                | "o1-pro"
                | "o3-mini-2025-01-31"
                | "o3-mini"
                | "o4-mini-2025-04-16"
                | "o4-mini"
                | "gpt-5.4-cyber"
                | "gpt-3.5-turbo-instruct"
                | "gpt-3.5-turbo-1106"
        ),
        "anthropic" => matches!(
            id,
            "claude-opus-4-5-20251101"
                | "claude-opus-4.5"
                | "claude-opus-4-5"
                | "claude-mythos-preview"
                | "claude-opus-4-1-20250805"
                | "claude-opus-4-20250514"
                | "claude-sonnet-4-5-20250929"
                | "claude-sonnet-4-20250514"
                | "claude-3-7-sonnet-20250219"
                | "claude-3-5-haiku-20241022"
                | "claude-3-haiku-20240307"
                | "claude-3-5-sonnet-20241022"
                | "claude-3-5-sonnet-20240620"
                | "claude-3.5-sonnet"
                | "claude-3.7-sonnet"
                | "claude-3.5-haiku"
                | "claude-3-haiku"
                | "claude-opus-4"
                | "claude-opus-4.1"
                | "claude-sonnet-4"
                | "claude-sonnet-4.5"
        ),
        "google" => matches!(
            id,
            "gemini-4-argon"
                | "gemini-3.5-flash"
                | "gemini-2.5-pro"
                | "gemini-2.5-flash"
                | "gemini-2.0-flash"
                | "gemini-2.0-flash-001"
                | "gemini-2.0-flash-lite"
                | "gemini-2.0-flash-lite-001"
        ),
        _ => false,
    }
}

pub(super) fn flagged(model: &Value) -> bool {
    model["deprecated"] == true
        || ["status", "lifecycle", "state"]
            .iter()
            .filter_map(|field| model[*field].as_str())
            .any(|s| {
                let status = s.trim().to_ascii_lowercase();
                matches!(
                    status.strip_prefix("model_state_").unwrap_or(&status),
                    "deprecated" | "retired" | "shutdown" | "decommissioned" | "expired"
                )
            })
        || [
            "expiration_date",
            "deprecation_date",
            "retirement_date",
            "shutdown_date",
            "deprecationDate",
            "deprecated_at",
            "retired_at",
            "shutdownDate",
            "expirationDate",
        ]
        .iter()
        .any(|k| {
            model[*k]
                .as_str()
                .is_some_and(|date| !date.trim().is_empty())
        })
}

// OpenRouter public catalog, 2026-12-29. Scheduled removals are unsuitable for new defaults.
fn expiring(id: &str) -> bool {
    matches!(
        id,
        "inclusionai/lingsante-3.1-air-vl"
            | "inclusionai/ling-3.2-flash"
            | "fireworks/ember-1"
            | "google/gemini-3.7-flash"
            | "google/gemini-3.7-flash:batch"
            | "qwen/qwen3.8-2.4t-a95b"
            | "google/gemini-3.6-flash"
            | "google/gemini-3.6-flash:batch"
            | "moonshotai/kimi-k2.5"
            | "openai/gpt-audio"
            | "openai/gpt-audio-mini"
            | "google/gemini-2.5-flash-image"
            | "openai/gpt-5"
            | "openai/gpt-5-nano"
            | "anthropic/claude-opus-4.1"
            | "mistralai/codestral-2508"
            | "mistralai/codestral-2508:batch"
            | "openai/gpt-4.1-mini"
            | "openai/gpt-4.1-mini:batch"
            | "microsoft/phi-4"
            | "openai/gpt-4o-2024-05-13"
    )
}
