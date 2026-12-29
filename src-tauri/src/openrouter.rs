//! Internal only. No command, credential import, retry or automatic route selection.
#![allow(dead_code)]
use super::{model_status, validate, Provider::OpenRouter};
use crate::inference::*;
use rusqlite::Connection;
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Read};

pub(super) type Reply = Result<(u32, Box<dyn Read>), Failure>;
type Post = fn(&str, &[u8], &Request<'_>) -> Reply;
pub(crate) struct Gateway<'a> {
    profile: Profile<'a>,
    upstream: &'a str,
    key: String,
    post: Post,
}

fn eligible(model: &str, catalog: &Value) -> bool {
    let Some((vendor, id)) = model.strip_suffix(":free").unwrap_or(model).split_once('/') else {
        return false;
    };
    !vendor.is_empty()
        && !id.is_empty()
        && !matches!(vendor, "openrouter" | "typesafe" | "~")
        && !id.contains('/')
        && !id.contains(':')
        && model
            .trim_end_matches(":free")
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"/._-".contains(&c))
        && !model_status::deprecated(OpenRouter, model)
        && catalog.as_array().is_some_and(|items| {
            items.iter().any(|v| {
                (v.as_str().or_else(|| v["id"].as_str()) == Some(model))
                    && !model_status::flagged(v)
            })
        })
}

#[cfg(windows)]
pub(crate) fn connect<'a>(
    db: &Connection,
    profile: Profile<'a>,
    upstream: &'a str,
) -> Result<Gateway<'a>, Failure> {
    let reference = verified(db, profile, upstream)?;

    let key = super::platform::read(OpenRouter, &reference).map_err(|_| Failure::Denied)?;
    validate(OpenRouter, &key).map_err(|_| Failure::Denied)?;
    Ok(Gateway {
        profile,
        upstream,
        key,
        post: super::platform::chat,
    })
}

fn verified(db: &Connection, profile: Profile<'_>, upstream: &str) -> Result<String, Failure> {
    if profile.backend != Backend::Hosted(OpenRouter)
        || upstream.is_empty()
        || !upstream
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-._/".contains(&c))
    {
        return Err(Failure::ProfileMismatch);
    }
    let (reference, raw): (String, String) = db
        .query_row(
            "SELECT vault_ref,catalog FROM provider_connections
         WHERE id=? AND alias='openrouter' AND provider='openrouter'
         AND enabled=1 AND health='verified'",
            [profile.connection_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| Failure::Denied)?;
    let catalog = serde_json::from_str(&raw).map_err(|_| Failure::Malformed)?;
    if !eligible(profile.model, &catalog) {
        return Err(Failure::Unsupported);
    }
    Ok(reference)
}

impl Connector for Gateway<'_> {
    fn profile(&self) -> Profile<'_> {
        self.profile
    }
    fn capabilities(&self) -> Capabilities<'_> {
        Capabilities {
            streaming: true,
            json: false,
            efforts: &[],
            max_output: 16384,
        }
    }
    fn send(&self, r: &Request<'_>, delta: &mut dyn FnMut(&str)) -> Result<Response, Failure> {
        if r.profile != self.profile {
            return Err(Failure::ProfileMismatch);
        }
        let messages: Vec<_> = r
            .messages
            .iter()
            .map(|m| {
                let role = match m.role {
                    Role::System => "system",
                    Role::Assistant => "assistant",
                    Role::User => "user",
                };
                json!({"role": role, "content": m.text})
            })
            .collect();
        let body = json!({
            "model": self.profile.model,
            "messages": messages,
            "stream": r.stream,
            "max_tokens": r.max_output,
            "provider": {
                "only": [self.upstream],
                "allow_fallbacks": false,
                "require_parameters": true,
                "data_collection": "deny"
            }
        })
        .to_string();
        if body.len() > 8 * 1024 * 1024 {
            return Err(Failure::Invalid);
        }
        r.check_stop()?;
        let (status, reader) = (self.post)(&self.key, body.as_bytes(), r)?;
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
}

fn usage(v: &Value) -> Usage {
    Usage {
        input: v["prompt_tokens"].as_u64(),
        output: v["completion_tokens"].as_u64(),
        cached: v["prompt_tokens_details"]["cached_tokens"].as_u64(),
        reasoning: v["completion_tokens_details"]["reasoning_tokens"].as_u64(),
        reported_microusd: v["cost"]
            .as_f64()
            .filter(|c| (0.0..1e12).contains(c))
            .map(|c| (c * 1e6).round() as u64),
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
fn decode(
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
            counts = usage(&v["usage"])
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::Cursor,
        sync::atomic::{AtomicBool, Ordering},
        time::{Duration, Instant},
    };
    fn gateway(post: Post) -> Gateway<'static> {
        Gateway {
            profile: Profile {
                connection_id: 1,
                backend: Backend::Hosted(OpenRouter),
                model: "vendor/chat",
                effort: None,
            },
            upstream: "supplier",
            key: "synthetic-only".into(),
            post,
        }
    }
    fn request(cancel: &AtomicBool) -> Request<'_> {
        Request {
            profile: gateway(stream).profile,
            employee: 1,
            assignment: 2,
            session: 3,
            attempt: 4,
            messages: &[Message {
                role: Role::User,
                text: "hello",
            }],
            max_output: 32,
            format: Format::Text,
            stream: true,
            deadline: Instant::now() + Duration::from_secs(10),
            cancelled: cancel,
        }
    }
    fn stream(key: &str, bytes: &[u8], _: &Request<'_>) -> Reply {
        let v: Value = serde_json::from_slice(bytes).unwrap();
        assert_eq!(
            v,
            json!({"model":"vendor/chat","messages":[{"role":"user","content":"hello"}],"max_tokens":32,"stream":true,
         "provider":{"only":["supplier"],"allow_fallbacks":false,"require_parameters":true,"data_collection":"deny"}})
        );
        assert!(!v.to_string().contains(key));
        let s=concat!(": keepalive\r\n\r\n",
        "data: {\"id\":\"g1\",\"choices\":[{\"delta\":{\"content\":\"Hi\"}}]}\n\n",
        "data: {\"id\":\"g1\",\"choices\":[{\"delta\":{\"content\":\"!\"},\"finish_reason\":\"stop\"}]}\n\n",
        "data: {\"choices\":[],\"usage\":{\"prompt_tokens\":10,\"completion_tokens\":3,\"prompt_tokens_details\":{\"cached_tokens\":2},\"completion_tokens_details\":{\"reasoning_tokens\":1},\"cost\":0.000012}}\n\n",
        "data: [DONE]\n\n");
        Ok((200, Box::new(Cursor::new(s))))
    }
    #[test]
    fn pinned_route_stream_usage_and_cancel() {
        let c = gateway(stream);
        let cancel = AtomicBool::new(false);
        let req = request(&cancel);
        let mut chunks = vec![];
        let result = execute(&c, &req, &mut |s| chunks.push(s.to_owned())).unwrap();
        assert_eq!(chunks, ["Hi", "!"]);
        assert_eq!(result.text, "Hi!");
        assert_eq!(result.provider_id.as_deref(), Some("g1"));
        assert_eq!(
            result.usage,
            Usage {
                input: Some(10),
                output: Some(3),
                cached: Some(2),
                reasoning: Some(1),
                reported_microusd: Some(12)
            }
        );
        let err = execute(&c, &req, &mut |s| {
            assert_eq!(s, "Hi");
            cancel.store(true, Ordering::Release)
        })
        .err();
        assert_eq!(err, Some(Failure::Uncertain));
        assert_eq!(
            execute(&c, &req, &mut |_| panic!()).err(),
            Some(Failure::Cancelled)
        );
    }
    #[test]
    fn partial_stream_and_errors_never_complete() {
        let cancel = AtomicBool::new(false);
        let req = request(&cancel);
        for data in ["data: {\"error\":{\"code\":402}}\n","data: [DONE]\n","data: {\"choices\":[{\"delta\":{\"content\":\"partial\"},\"finish_reason\":\"stop\"}]}\n","data: broken\n"]{
            assert_eq!(decode(Box::new(Cursor::new(data)),&req,&mut |_|{}).err(),Some(Failure::Uncertain));
        }
    }
    #[test]
    fn regular_response_and_http_failures() {
        let cancel = AtomicBool::new(false);
        let mut req = request(&cancel);
        req.stream = false;
        let c = gateway(|_, _, r| {
            Ok((
                r.attempt as u32,
                Box::new(Cursor::new(
                    r#"{"choices":[{"message":{"content":"answer"},"finish_reason":"length"}]}"#,
                )),
            ))
        });
        req.attempt = 200;
        let result = execute(&c, &req, &mut |_| panic!()).unwrap();
        assert!(matches!(result.finish, Finish::OutputLimit));
        assert_eq!(result.text, "answer");
        assert_eq!(result.usage, Usage::default());
        for (code, expected) in [
            (401, Failure::Denied),
            (402, Failure::NoCredit),
            (429, Failure::Limited),
            (503, Failure::Unavailable),
            (502, Failure::Uncertain),
        ] {
            req.attempt = code;
            assert_eq!(execute(&c, &req, &mut |_| panic!()).err(), Some(expected));
        }
    }
    #[test]
    fn catalog_free_variant_and_missing_cost() {
        assert!(eligible("vendor/chat:free", &json!(["vendor/chat:free"])));
        assert!(!eligible("vendor/chat:free", &json!(["vendor/chat"])));
        assert_eq!(usage(&json!({"cost":0})).reported_microusd, Some(0));
        assert_eq!(usage(&json!({"prompt_tokens":3})).reported_microusd, None);
    }

    #[test]
    fn verified_catalog_only() {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(include_str!("runtime.sql")).unwrap();
        db.execute_batch(include_str!("providers.sql")).unwrap();
        db.execute_batch(r#"INSERT INTO provider_connections(id,provider,alias,enabled,health,vault_ref,catalog) VALUES(1,'openrouter','openrouter',1,'verified','ref','["vendor/chat","openrouter/auto","openai/gpt-4o","vendor/chat:online",{"id":"vendor/old","deprecated":true}]')"#).unwrap();
        let mut p = gateway(stream).profile;
        assert_eq!(verified(&db, p, "supplier").unwrap(), "ref");
        assert!(verified(&db, p, "").is_err());
        for model in [
            "openrouter/auto",
            "vendor/missing",
            "openai/gpt-4o",
            "vendor/old",
            "vendor/chat:online",
        ] {
            p.model = model;
            assert_eq!(verified(&db, p, "supplier"), Err(Failure::Unsupported));
        }
        db.execute("UPDATE provider_connections SET enabled=0", [])
            .unwrap();
        assert_eq!(
            verified(&db, gateway(stream).profile, "supplier"),
            Err(Failure::Denied)
        );
    }
}
