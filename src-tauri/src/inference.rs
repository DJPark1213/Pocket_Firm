//! Internal contract for hosted and future local inference. No renderer command
//! can construct a run or dispatch it before the budget and grant gates ship.
#![allow(dead_code)]
use crate::providers::Provider;
use std::{
    sync::atomic::{AtomicBool, Ordering},
    time::Instant,
};

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Backend {
    Hosted(Provider),
    Local,
}
#[derive(Clone, Copy, PartialEq, Eq)]
pub struct Profile<'a> {
    pub connection_id: i64,
    pub backend: Backend,
    pub model: &'a str,
    pub effort: Option<&'a str>,
}
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Format {
    Text,
    Json,
}
#[derive(Clone, Copy)]
pub enum Role {
    System,
    User,
    Assistant,
}
pub struct Message<'a> {
    pub role: Role,
    pub text: &'a str,
}
#[derive(Clone, Copy)]
pub enum Origin<'a> {
    Assignment(i64),
    Conversation { thread: &'a str, turn: i64, current: &'a dyn Fn() -> bool },
}
pub struct Request<'a> {
    pub employee: i64,
    pub origin: Origin<'a>,
    pub session: i64,
    pub attempt: i64,
    pub profile: Profile<'a>,
    pub messages: &'a [Message<'a>],
    pub format: Format,
    pub stream: bool,
    pub deadline: Instant,
    pub cancelled: &'a AtomicBool,
}
#[derive(Default, Debug, PartialEq)]
pub struct Usage {
    pub input: Option<u64>,
    pub output: Option<u64>,
    pub cached: Option<u64>,
    pub reasoning: Option<u64>,
    pub reported_microusd: Option<u64>,
}
pub enum Finish {
    Complete,
    OutputLimit,
    Refused,
    ToolBlocked,
}
pub struct Response {
    pub text: String,
    pub provider_id: Option<String>,
    pub usage: Usage,
    pub finish: Finish,
}
#[derive(Debug, PartialEq)]
pub enum Failure {
    Invalid,
    ProfileMismatch,
    Unsupported,
    Cancelled,
    Timeout,
    Denied,
    Limited,
    NoCredit,
    Unavailable,
    Malformed,
    Uncertain,
}
pub struct Capabilities<'a> {
    pub streaming: bool,
    pub json: bool,
    pub efforts: &'a [&'a str],
    pub max_output: Option<u32>,
}
impl Request<'_> {
    pub fn check_stop(&self) -> Result<(), Failure> {
        if self.cancelled.load(Ordering::Acquire) {
            return Err(Failure::Cancelled);
        }
        if Instant::now() >= self.deadline {
            return Err(Failure::Timeout);
        }
        Ok(())
    }
}
pub trait Connector {
    fn profile(&self) -> Profile<'_>;
    fn capabilities(&self) -> Capabilities<'_>;
    // Implementations must check stop signals during transport and report
    // uncertain billing after an interrupted dispatch. No retry or rerouting.
    fn send(&self, request: &Request<'_>, delta: &mut dyn FnMut(&str))
        -> Result<Response, Failure>;
}
pub fn execute(
    connector: &dyn Connector,
    request: &Request<'_>,
    delta: &mut dyn FnMut(&str),
) -> Result<Response, Failure> {
    request.check_stop()?;
    if request.profile != connector.profile() {
        return Err(Failure::ProfileMismatch);
    }
    if request.profile.model.trim().is_empty()
        || request.messages.is_empty()
        || [
            request.employee,
            match request.origin {
                Origin::Assignment(id) => id,
                Origin::Conversation { thread, turn, current } if !thread.is_empty() && current() => turn,
                _ => return Err(Failure::Invalid),
            },
            request.session,
            request.attempt,
            request.profile.connection_id,
        ]
        .iter()
        .any(|id| *id <= 0)
    {
        return Err(Failure::Invalid);
    }
    let caps = connector.capabilities();
    if (request.stream && !caps.streaming)
        || (request.format == Format::Json && !caps.json)
        || request
            .profile
            .effort
            .is_some_and(|e| !caps.efforts.contains(&e))
    {
        return Err(Failure::Unsupported);
    }
    connector.send(request, &mut |chunk| {
        if request.stream && request.check_stop().is_ok() {
            delta(chunk)
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{cell::Cell, time::Duration};
    struct Controlled(Provider, Cell<u32>);
    impl Connector for Controlled {
        fn profile(&self) -> Profile<'_> {
            Profile {
                connection_id: 1,
                backend: Backend::Hosted(self.0),
                model: "fixed",
                effort: Some("low"),
            }
        }
        fn capabilities(&self) -> Capabilities<'_> {
            Capabilities {
                streaming: true,
                json: false,
                efforts: &["low"],
                max_output: Some(256),
            }
        }
        fn send(&self, _: &Request<'_>, delta: &mut dyn FnMut(&str)) -> Result<Response, Failure> {
            self.1.set(self.1.get() + 1);
            delta("ok");
            Ok(Response {
                text: "ok".into(),
                usage: Usage {
                    output: Some(1),
                    ..Usage::default()
                },
                provider_id: None,
                finish: Finish::Complete,
            })
        }
    }
    #[test]
    fn controlled_profiles_and_limits() {
        use Provider::*;
        for provider in [OpenRouter, OpenAI, Anthropic, Google, Xai, Meta, Typesafe] {
            let c = Controlled(provider, Cell::new(0));
            let cancel = AtomicBool::new(false);
            let mut req = Request {
                employee: 1,
                origin: Origin::Assignment(1),
                session: 1,
                attempt: 1,
                profile: c.profile(),
                messages: &[Message {
                    role: Role::User,
                    text: "test",
                }],
                format: Format::Text,
                stream: true,
                deadline: Instant::now() + Duration::from_secs(10),
                cancelled: &cancel,
            };
            let mut content = String::new();
            let r = execute(&c, &req, &mut |t| content.push_str(t)).unwrap();
            assert_eq!(r.text, content);
            assert_eq!(r.usage.output, Some(1));
            assert_eq!(r.usage.reported_microusd, None);
            let failure = |req: &Request<'_>| execute(&c, req, &mut |_| panic!()).err().unwrap();
            req.profile.model = "other";
            assert_eq!(failure(&req), Failure::ProfileMismatch);
            req.profile = c.profile();
            req.profile.connection_id = 2;
            assert_eq!(failure(&req), Failure::ProfileMismatch);
            req.profile = c.profile();
            req.format = Format::Json;
            assert_eq!(failure(&req), Failure::Unsupported);
            req.format = Format::Text;
            req.deadline = Instant::now();
            assert_eq!(failure(&req), Failure::Timeout);
            cancel.store(true, Ordering::Release);
            assert_eq!(failure(&req), Failure::Cancelled);
            assert_eq!(c.1.get(), 1);
        }
    }
}
