//! Internal text-only direct adapters. No renderer entry point or automatic fallback.
#![allow(dead_code)]
use super::{completion, model_status, validate, Provider};
use crate::inference::*;
use rusqlite::Connection;
use serde_json::{json, Value};

type Vault = fn(Provider, &str) -> super::Result<String>;
type Transport<'a> = dyn Fn(Provider, &str, &[u8], &Request<'_>) -> completion::Reply + 'a;

pub(crate) struct Direct<'a> {
    db: &'a Connection,
    profile: Profile<'a>,
    read: Vault,
    post: &'a Transport<'a>,
}

#[cfg(windows)]
pub(crate) fn connect<'a>(db: &'a Connection, profile: Profile<'a>) -> Result<Direct<'a>, Failure> {
    provider(profile)?;
    Ok(Direct {
        db,
        profile,
        read: super::platform::read,
        post: &super::platform::post_chat,
    })
}

fn provider(profile: Profile<'_>) -> Result<Provider, Failure> {
    use Provider::*;
    match profile.backend {
        Backend::Hosted(p @ (OpenAI | Anthropic | Google | Meta | Xai)) => Ok(p),
        _ => Err(Failure::Unsupported),
    }
}

fn credential_ref(db: &Connection, p: Provider, profile: Profile<'_>) -> Result<String, Failure> {
    let id = profile.model;
    if model_status::deprecated(p, id)
        || id.contains('/')
        || id.contains(':')
        || id.len() > 200
        || !id.bytes().all(|b| b.is_ascii_graphic())
    {
        return Err(Failure::Unsupported);
    }
    let (reference, raw): (String, String) = db
        .query_row(
            "SELECT vault_ref,catalog FROM provider_connections
         WHERE id=?1 AND provider=?2 AND alias=?2 AND health='verified' AND enabled=1",
            (profile.connection_id, p.name()),
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|_| Failure::Denied)?;
    let catalog: Vec<Value> = serde_json::from_str(&raw).map_err(|_| Failure::Malformed)?;
    if !catalog.iter().any(|entry| {
        entry.as_str().or_else(|| entry["id"].as_str()) == Some(id) && !model_status::flagged(entry)
    }) {
        return Err(Failure::Unsupported);
    }
    Ok(reference)
}

impl Connector for Direct<'_> {
    fn profile(&self) -> Profile<'_> {
        self.profile
    }
    fn capabilities(&self) -> Capabilities<'_> {
        Capabilities {
            streaming: true,
            json: false,
            efforts: &[],
            max_output: completion::output_maximum(self.db, self.profile),
        }
    }
    fn send(&self, r: &Request<'_>, delta: &mut dyn FnMut(&str)) -> Result<Response, Failure> {
        self.send_bounded(r, delta, None)
    }
}

pub(crate) struct Trial<'a> {
    pub connector: Direct<'a>,
    pub maximum: u32,
    pub reference: &'a str,
}
impl Connector for Trial<'_> {
    fn profile(&self) -> Profile<'_> {
        self.connector.profile()
    }
    fn capabilities(&self) -> Capabilities<'_> {
        Capabilities {
            max_output: Some(self.maximum),
            ..self.connector.capabilities()
        }
    }
    fn send(&self, r: &Request<'_>, delta: &mut dyn FnMut(&str)) -> Result<Response, Failure> {
        self.connector
            .send_bounded(r, delta, Some((self.maximum, self.reference)))
    }
}
impl Direct<'_> {
    fn send_bounded(
        &self,
        r: &Request<'_>,
        delta: &mut dyn FnMut(&str),
        expected: Option<(u32, &str)>,
    ) -> Result<Response, Failure> {
        if r.profile != self.profile {
            return Err(Failure::ProfileMismatch);
        }
        r.check_stop()?;
        let p = provider(self.profile)?;
        let reference = credential_ref(self.db, p, r.profile)?;
        let maximum = match expected {
            Some((_, id)) if id != reference => return Err(Failure::Denied),
            Some((limit, _)) => limit,
            None => self.capabilities().max_output.ok_or(Failure::Unsupported)?,
        };
        let mut body =
            json!({"model":r.profile.model,"stream":r.stream,"messages":completion::messages(r)});
        let limit = match p {
            Provider::OpenAI | Provider::Meta => "max_completion_tokens",
            _ => "max_tokens",
        };
        body[limit] = json!(maximum);
        if p == Provider::OpenAI {
            body["store"] = json!(false);
        }
        if r.stream && matches!(p, Provider::OpenAI | Provider::Anthropic | Provider::Google) {
            body["stream_options"] = json!({"include_usage":true});
        }
        let bytes = serde_json::to_vec(&body).map_err(|_| Failure::Invalid)?;
        if bytes.len() > 8 * 1024 * 1024 {
            return Err(Failure::Invalid);
        }
        let key = (self.read)(p, &reference).map_err(|_| Failure::Denied)?;
        validate(p, &key).map_err(|_| Failure::Denied)?;
        r.check_stop()?;
        if let Origin::Conversation { current, .. } = r.origin {
            if !current() {
                return Err(Failure::Cancelled);
            }
        }
        let (status, reader) = (self.post)(p, &key, &bytes, r)?;
        drop(key);
        completion::response(status, reader, r, &mut |chunk| {
            if expected.is_some()
                && matches!(r.origin, Origin::Conversation{current,..} if !current())
            {
                r.cancelled
                    .store(true, std::sync::atomic::Ordering::Release);
                return;
            }
            delta(chunk);
        })
    }
}

#[cfg(any(test, feature = "chat-review"))]
pub(crate) fn controlled<'a>(
    db: &'a Connection,
    profile: Profile<'a>,
    post: &'a Transport<'a>,
) -> Direct<'a> {
    Direct {
        db,
        profile,
        read: |_, _| Ok("synthetic-test-secret".into()),
        post,
    }
}

#[cfg(test)]
#[path = "direct_tests.rs"]
mod tests;
