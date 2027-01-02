//! Internal only. No command, credential import, retry or automatic route selection.
#![allow(dead_code)]
use super::completion::{messages, response, Reply};
use super::{model_status, validate, Provider::OpenRouter};
use crate::inference::*;
use rusqlite::Connection;
use serde_json::{json, Value};

type Post = fn(&str, &[u8], &Request<'_>) -> Reply;
pub(crate) struct Gateway<'a> {
    profile: Profile<'a>,
    upstream: &'a str,
    maximum: Option<u32>,
    price: Option<Value>,
    key: String,
    post: Post,
}

pub(super) fn fixed_route(model: &str) -> bool {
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
}
fn eligible(model: &str, catalog: &Value) -> bool {
    fixed_route(model)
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
        price: None,
        maximum: super::completion::output_maximum(db, profile),
        key,
        post: super::platform::chat,
    })
}

#[cfg(windows)]
pub(crate) fn bounded<'a>(
    db: &Connection,
    profile: Profile<'a>,
    upstream: &'a str,
    reference: &str,
    max: u32,
    rates: [u64; 3],
) -> Result<Gateway<'a>, Failure> {
    if verified(db, profile, upstream)? != reference {
        return Err(Failure::Denied);
    }
    let mut g = connect(db, profile, upstream)?;
    g.maximum = Some(max);
    g.price = Some(
        json!({"prompt":rates[0] as f64/1e6,"completion":rates[1] as f64/1e6,"request":rates[2] as f64/1e6}),
    );
    Ok(g)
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

#[cfg(test)]
pub(crate) fn controlled<'a>(
    db: &Connection,
    profile: Profile<'a>,
    upstream: &'a str,
    post: Post,
) -> Result<Gateway<'a>, Failure> {
    verified(db, profile, upstream)?;
    Ok(Gateway {
        profile,
        upstream,
        price: None,
        maximum: super::completion::output_maximum(db, profile),
        key: "synthetic-test-secret".into(),
        post,
    })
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
            max_output: self.maximum,
        }
    }
    fn send(&self, r: &Request<'_>, delta: &mut dyn FnMut(&str)) -> Result<Response, Failure> {
        if r.profile != self.profile {
            return Err(Failure::ProfileMismatch);
        }
        let maximum = self.maximum.ok_or(Failure::Unsupported)?;
        let messages = messages(r);
        let mut body = json!({
            "model": self.profile.model,
            "messages": messages,
            "stream": r.stream,
            "max_tokens": maximum,
            "provider": {
                "only": [self.upstream],
                "allow_fallbacks": false,
                "require_parameters": true,
                "data_collection": "deny"
            }
        });
        if let Some(limit) = &self.price {
            body["provider"]["max_price"] = limit.clone();
        }
        let body = body.to_string();
        if body.len() > 8 * 1024 * 1024 {
            return Err(Failure::Invalid);
        }
        r.check_stop()?;
        let (status, reader) = (self.post)(&self.key, body.as_bytes(), r)?;
        response(status, reader, r, delta)
    }
}

#[cfg(test)]
mod tests {
    use super::super::completion::{decode, usage};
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
            price: None,
            maximum: Some(32),
            key: "synthetic-only".into(),
            post,
        }
    }
    fn request(cancel: &AtomicBool) -> Request<'_> {
        Request {
            profile: gateway(stream).profile,
            employee: 1,
            origin: crate::inference::Origin::Assignment(2),
            session: 3,
            attempt: 4,
            messages: &[Message {
                role: Role::User,
                text: "hello",
            }],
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
    fn live_gateway_bounds() {
        let cancel = AtomicBool::new(false);
        let req = request(&cancel);
        let mut connector = gateway(|key, bytes, r| {
            let mut data: Value = serde_json::from_slice(bytes).unwrap();
            let price = data["provider"]
                .as_object_mut()
                .unwrap()
                .remove("max_price")
                .unwrap();
            assert_eq!(
                price,
                json!({"prompt":0.125,"completion":0.5,"request":0.0})
            );
            stream(key, &serde_json::to_vec(&data).unwrap(), r)
        });
        connector.price = Some(json!({"prompt":0.125,"completion":0.5,"request":0.0}));
        let result = execute(&connector, &req, &mut |_| {}).unwrap();
        assert_eq!(result.text, "Hi!");
    }
    #[test]
    #[ignore = "interactive offline demonstration"]
    fn backend_demo() {
        println!("\nPOCKET FIRM / OpenRouter / 2.3.2  |  OFFLINE fixtures, no API calls");
        let cancel = AtomicBool::new(false);
        let req = request(&cancel);
        let connector = gateway(|key, bytes, r| {
            let reply = stream(key, bytes, r)?;
            println!("Request    {}", std::str::from_utf8(bytes).unwrap());
            Ok(reply)
        });
        let reply = execute(&connector, &req, &mut |s| println!("Stream     {s:?}")).unwrap();
        assert!(matches!(reply.finish, Finish::Complete));
        println!(
            "Completed  {:?}   generation {}",
            reply.text,
            reply.provider_id.unwrap()
        );
        let u = reply.usage;
        println!(
            "Tokens     {} input, {} output, {} cached, {} reasoning",
            u.input.unwrap(),
            u.output.unwrap(),
            u.cached.unwrap(),
            u.reasoning.unwrap()
        );
        println!(
            "Cost       ${:.6} simulated, $0.00 actually spent",
            u.reported_microusd.unwrap() as f64 / 1e6
        );
        let denied = gateway(|_, _, _| Ok((402, Box::new(std::io::empty()))));
        let credit = execute(&denied, &req, &mut |_| panic!()).err().unwrap();
        assert_eq!(credit, Failure::NoCredit);
        println!("HTTP 402   {credit:?}");
        let interrupted = execute(&gateway(stream), &req, &mut |_| {
            cancel.store(true, Ordering::Release)
        })
        .err()
        .unwrap();
        assert_eq!(interrupted, Failure::Uncertain);
        println!("Mid-stream cancellation   {interrupted:?} billing");
        let stopped = execute(&gateway(stream), &req, &mut |_| panic!())
            .err()
            .unwrap();
        assert_eq!(stopped, Failure::Cancelled);
        println!("Before dispatch           {stopped:?}\n");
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
