//! Shared wire format only. Each connector selects its own endpoint and credential.
use crate::inference::*;
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Read};
pub(super) type Reply = Result<(u32, Box<dyn Read>), Failure>;
pub(super) fn messages(r: &Request<'_>) -> Vec<Value> {
    r.messages
        .iter()
        .map(|m| {
            let role = match m.role {
                Role::System => "system",
                Role::Assistant => "assistant",
                Role::User => "user",
            };
            json!({"role": role, "content": m.text})
        })
        .collect()
}
pub(super) fn response(
    status: u32,
    reader: Box<dyn Read>,
    r: &Request<'_>,
    delta: &mut dyn FnMut(&str),
) -> Result<Response, Failure> {
    match status {
        200 => decode(reader, r, delta),
        400 | 422 => Err(Failure::Invalid),
        401 | 403 => Err(Failure::Denied),
        402 => Err(Failure::NoCredit),
        429 => Err(Failure::Limited),
        404 | 503 => Err(Failure::Unavailable),
        _ => Err(Failure::Uncertain),
    }
}
pub(super) fn usage(v: &Value) -> Usage {
    Usage {
        input: v["prompt_tokens"].as_u64(),
        output: v["completion_tokens"].as_u64(),
        cached: v["prompt_tokens_details"]["cached_tokens"].as_u64(),
        reasoning: v["completion_tokens_details"]["reasoning_tokens"].as_u64(),
        reported_microusd: v["cost"]
            .as_f64()
            .filter(|c| (0.0..1e12).contains(c))
            .map(|c| (c * 1e6).ceil() as u64),
    }
}

// Parse only complete SSE lines. Bound the entire response, including keepalives.
struct CheckedRead<'a>(&'a Request<'a>, Box<dyn Read>);
impl Read for CheckedRead<'_> {
    fn read(&mut self, b: &mut [u8]) -> std::io::Result<usize> {
        if self.0.check_stop().is_err() {
            return Err(std::io::Error::other("stopped"));
        }
        self.1.read(b)
    }
}
pub(super) fn decode(
    reader: Box<dyn Read>,
    r: &Request<'_>,
    delta: &mut dyn FnMut(&str),
) -> Result<Response, Failure> {
    let mut input = BufReader::new(CheckedRead(r, reader).take(8 * 1024 * 1024));
    let mut text = String::new();
    let mut id = None;
    let mut counts = Usage::default();
    let mut finish = None;
    let mut line = String::new();
    loop {
        if r.check_stop().is_err() {
            return Err(Failure::Uncertain);
        }
        line.clear();
        let read = if r.stream {
            input.read_line(&mut line)
        } else {
            input.read_to_string(&mut line)
        };
        if read.unwrap_or(0) == 0 || input.get_ref().limit() == 0 || r.check_stop().is_err() {
            return Err(Failure::Uncertain);
        }
        let data = if r.stream {
            if !line.ends_with('\n') {
                return Err(Failure::Uncertain);
            }
            let Some(s) = line.strip_prefix("data:") else {
                continue;
            };
            if s.trim() == "[DONE]" {
                break;
            }
            s.trim()
        } else {
            line.trim()
        };
        let v: Value = serde_json::from_str(data).map_err(|_| Failure::Uncertain)?;
        if !v["error"].is_null() {
            return Err(Failure::Uncertain);
        }
        if let Some(next) = v["id"].as_str() {
            if id.as_deref().is_some_and(|old| old != next) {
                return Err(Failure::Uncertain);
            }
            id = Some(next.to_owned());
        }
        if v["usage"].is_object() {
            counts = usage(&v["usage"]);
            if !v["usage"]["cost"].is_null() && counts.reported_microusd.is_none() {
                return Err(Failure::Uncertain);
            }
        }
        let c = &v["choices"][0];
        if c.is_null() && r.stream && v["usage"].is_object() {
            continue;
        }
        if !c.is_object() || finish.is_some() || !c["error"].is_null() {
            return Err(Failure::Uncertain);
        }
        let m = &c[if r.stream { "delta" } else { "message" }];
        if m["tool_calls"]
            .as_array()
            .is_some_and(|calls| !calls.is_empty())
            || !m["function_call"].is_null()
        {
            return Err(Failure::Uncertain);
        }
        if let Some(s) = m["content"].as_str() {
            text.push_str(s);
            if r.stream && !s.is_empty() {
                delta(s)
            }
        }
        if let Some(reason) = c["finish_reason"].as_str() {
            finish = Some(match reason {
                "stop" if !text.is_empty() => Finish::Complete,
                "length" => Finish::OutputLimit,
                "content_filter" => Finish::Refused,
                "tool_calls" | "function_call" => Finish::ToolBlocked,
                _ => return Err(Failure::Uncertain),
            });
        }
        if !r.stream {
            break;
        }
    }
    Ok(Response {
        text,
        provider_id: id,
        usage: counts,
        finish: finish.ok_or(Failure::Uncertain)?,
    })
}

pub(super) fn path(p: super::Provider) -> Result<&'static str, Failure> {
    use super::Provider::*;
    match p {
        Google => Ok("/v1beta/openai/chat/completions"),
        OpenAI | Anthropic | Meta | Xai => Ok("/v1/chat/completions"),
        OpenRouter => Ok("/api/v1/chat/completions"),
        Typesafe => Err(Failure::Unsupported),
    }
}

// A context window and an output maximum are different quantities.
pub(super) fn output_maximum(db: &rusqlite::Connection, profile: Profile<'_>) -> Option<u32> {
    let Backend::Hosted(p) = profile.backend else {
        return None;
    };
    db.query_row("SELECT json_extract(j.value,'$.maxOutput') FROM provider_connections c,json_each(c.catalog) j
        WHERE c.id=? AND c.provider=? AND c.enabled=1 AND c.health='verified'
        AND CASE WHEN j.type='object' THEN json_extract(j.value,'$.id') END=?",
        (profile.connection_id,p.name(),profile.model),|r|r.get::<_,u32>(0)).ok().filter(|n|*n>0)
}
