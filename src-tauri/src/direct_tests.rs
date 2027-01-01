use super::*;
use std::{
    cell::Cell,
    io::Cursor,
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};
use Provider::*;

const CASES: [(Provider, &str, &str); 5] = [
    (OpenAI, "api.openai.com", "gpt-test"),
    (Anthropic, "api.anthropic.com", "claude-test"),
    (Google, "generativelanguage.googleapis.com", "gemini-test"),
    (Xai, "api.x.ai", "grok-test"),
    (Meta, "api.meta.ai", "muse-test"),
];
fn setup() -> Connection {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch(include_str!("runtime.sql")).unwrap();
    db.execute_batch(include_str!("providers.sql")).unwrap();
    for (i, (p, _, model)) in CASES.iter().enumerate() {
        db.execute(
            "INSERT INTO provider_connections(id,alias,provider,enabled,health,vault_ref,catalog)
            VALUES(?1,?2,?2,1,'verified',?3,?4)",
            (
                i + 1,
                p.name(),
                format!("ref-{}", p.name()),
                json!([{"id":model,"maxOutput":65536},{"id":"retired","deprecated":true},"gpt-4o"])
                    .to_string(),
            ),
        )
        .unwrap();
    }
    db
}
fn vault(p: Provider, reference: &str) -> super::super::Result<String> {
    assert_eq!(reference, format!("ref-{}", p.name()));
    Ok(format!("synthetic-secret-{}", p.name()))
}
fn request(i: usize, cancel: &AtomicBool) -> Request<'_> {
    let (p, _, model) = CASES[i];
    Request {
        employee: 1,
        origin: crate::inference::Origin::Assignment(2),
        session: 3,
        attempt: 4,
        profile: Profile {
            backend: Backend::Hosted(p),
            connection_id: (i + 1) as i64,
            model,
            effort: None,
        },
        messages: &[Message {
            role: Role::User,
            text: "hello",
        }],
        stream: true,
        format: Format::Text,
        deadline: Instant::now() + Duration::from_secs(30),
        cancelled: cancel,
    }
}
fn sample(i: usize, p: Provider, key: &str, bytes: &[u8], r: &Request<'_>) -> completion::Reply {
    let (expected, host, model) = CASES[i];
    assert_eq!(p, expected);
    assert_eq!(p.host(), host);
    assert_eq!(
        completion::path(p)?,
        if p == Google {
            "/v1beta/openai/chat/completions"
        } else {
            "/v1/chat/completions"
        }
    );
    assert_eq!(key, format!("synthetic-secret-{}", expected.name()));
    let v: Value = serde_json::from_slice(bytes).unwrap();
    assert_eq!(v["model"], model);
    assert_eq!(v["stream"], r.stream);
    assert_eq!(v["messages"], json!([{"role":"user","content":"hello"}]));
    assert!(
        v["provider"].is_null()
            && v["tools"].is_null()
            && !v.to_string().contains("synthetic-secret")
    );
    assert_eq!(
        v[if matches!(p, OpenAI | Meta) {
            "max_completion_tokens"
        } else {
            "max_tokens"
        }],
        65536
    );
    if p == OpenAI {
        assert_eq!(v["store"], false);
    }
    if matches!(p, OpenAI | Anthropic | Google) && r.stream {
        assert_eq!(v["stream_options"]["include_usage"], true)
    }
    let data =
        if r.stream {
            concat!("data: {\"choices\":[{\"delta\":{\"content\":\"Hi\"}}]}\n\n",
        "data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\n",
        "data: {\"choices\":[],\"usage\":{\"prompt_tokens\":7,\"completion_tokens\":1}}\n\n",
        "data: [DONE]\n\n")
        } else {
            r#"{"choices":[{"message":{"content":"Hi"},"finish_reason":"stop"}]}"#
        };
    Ok((200, Box::new(Cursor::new(data))))
}

fn contract(i: usize) {
    let db = setup();
    let cancel = AtomicBool::new(false);
    let mut r = request(i, &cancel);
    let calls = Cell::new(0);
    let post = |p, key: &str, b: &[u8], r: &Request<'_>| {
        calls.set(calls.get() + 1);
        sample(i, p, key, b, r)
    };
    let c = Direct {
        db: &db,
        profile: r.profile,
        read: vault,
        post: &post,
    };
    let mut chunks = String::new();
    let reply = execute(&c, &r, &mut |s| chunks.push_str(s)).unwrap();
    assert_eq!(chunks, "Hi");
    assert_eq!(reply.text, chunks);
    assert_eq!(reply.usage.input, Some(7));
    assert_eq!(reply.usage.output, Some(1));
    assert_eq!(reply.usage.reported_microusd, None);
    r.stream = false;
    assert_eq!(c.capabilities().max_output, Some(65536));
    let regular = execute(&c, &r, &mut |_| panic!()).unwrap();
    assert_eq!(regular.text, "Hi");
    assert_eq!(regular.usage, Usage::default());
    let error = |r: &Request<'_>| execute(&c, r, &mut |_| panic!()).err().unwrap();
    r.profile.model = "different";
    assert_eq!(error(&r), Failure::ProfileMismatch);
    r.profile = c.profile;
    db.execute("UPDATE provider_connections SET enabled=0", [])
        .unwrap();
    assert_eq!(error(&r), Failure::Denied);
    assert_eq!(calls.get(), 2);
    let (p, host, model) = CASES[i];
    println!("PASS {host}{} | {model} | stream {:?} | tokens 7 in / 1 out | fixed profile + disconnect blocked | {} simulated calls",completion::path(p).unwrap(),chunks,calls.get());
}
#[test]
fn openai_contract() {
    contract(0)
}
#[test]
fn anthropic_contract() {
    contract(1)
}
#[test]
fn google_contract() {
    contract(2)
}
#[test]
fn xai_contract() {
    contract(3)
}
#[test]
fn meta_contract() {
    contract(4)
}

#[test]
fn isolation_before_dispatch() {
    let db = setup();
    let cancel = AtomicBool::new(false);
    for i in 0..5 {
        let mut r = request(i, &cancel);
        let denied = |r: &Request<'_>| {
            let c = Direct {
                db: &db,
                profile: r.profile,
                read: |_, _| panic!("unexpected vault read"),
                post: &|_, _, _, _| panic!("unexpected dispatch"),
            };
            execute(&c, r, &mut |_| panic!()).err().unwrap()
        };
        r.profile.connection_id = (i as i64 + 1) % 5 + 1;
        assert_eq!(denied(&r), Failure::Denied);
        r.profile = request(i, &cancel).profile;
        for model in ["retired", "unknown", "other/vendor", "model:online"] {
            r.profile.model = model;
            assert_eq!(denied(&r), Failure::Unsupported);
        }
        r.profile = request(i, &cancel).profile;
        for p in [Typesafe, OpenRouter] {
            r.profile.backend = Backend::Hosted(p);
            assert_eq!(denied(&r), Failure::Unsupported);
        }
    }
    let r = request(0, &cancel);
    let c = Direct {
        db: &db,
        profile: r.profile,
        read: |_, _| Ok("sk-ant-synthetic-key".into()),
        post: &|_, _, _, _| panic!(),
    };
    assert_eq!(
        execute(&c, &r, &mut |_| panic!()).err(),
        Some(Failure::Denied)
    );
    println!("PASS wrong connection, credential prefix, retired and unsupported models blocked before transport");
}

#[test]
fn failures_no_fallback() {
    let db = setup();
    for i in 0..5 {
        let cancel = AtomicBool::new(false);
        let r = request(i, &cancel);
        for (status, expected) in [
            (401, Failure::Denied),
            (402, Failure::NoCredit),
            (429, Failure::Limited),
            (503, Failure::Unavailable),
            (200, Failure::Uncertain),
        ] {
            let calls = Cell::new(0);
            let c = Direct {
                db: &db,
                profile: r.profile,
                read: vault,
                post: &|p, _, _, _| {
                    assert_eq!(p, CASES[i].0);
                    calls.set(calls.get() + 1);
                    Ok((status, Box::new(Cursor::new("data: broken\n"))))
                },
            };
            assert_eq!(execute(&c, &r, &mut |_| panic!()).err(), Some(expected));
            assert_eq!(calls.get(), 1);
        }
        let c = Direct {
            db: &db,
            profile: r.profile,
            read: vault,
            post: &|p, k, b, r| sample(i, p, k, b, r),
        };
        assert_eq!(
            execute(&c, &r, &mut |_| cancel.store(true, Ordering::Release)).err(),
            Some(Failure::Uncertain)
        );
        assert_eq!(
            execute(&c, &r, &mut |_| panic!()).err(),
            Some(Failure::Cancelled)
        );
    }
    println!("PASS 401/402/429/503, malformed stream and cancellation | zero retries or fallback");
}
#[test]
fn workspace_scope_and_vault_failure() {
    let first = setup();
    let second = setup();
    second
        .execute(
            "UPDATE provider_connections SET vault_ref='other-company' WHERE id=1",
            [],
        )
        .unwrap();
    let cancel = AtomicBool::new(false);
    let r = request(0, &cancel);
    assert_eq!(
        credential_ref(&first, OpenAI, r.profile).unwrap(),
        "ref-openai"
    );
    let c = Direct {
        db: &second,
        profile: r.profile,
        read: |_, reference| {
            assert_eq!(reference, "other-company");
            Err("vault")
        },
        post: &|_, _, _, _| panic!("must never borrow another company's key"),
    };
    assert_eq!(
        execute(&c, &r, &mut |_| panic!()).err(),
        Some(Failure::Denied)
    );
    println!(
        "PASS two SQLite workspaces with matching connection IDs | missing vault entry blocked"
    );
}
#[test]
fn parallel_stress() {
    let start = Instant::now();
    let workers: Vec<_> = (0..8)
        .map(|w| {
            std::thread::spawn(move || {
                let db = setup();
                let cancel = AtomicBool::new(false);
                let calls = Cell::new(0);
                for n in 0..25 {
                    let i = (w + n) % 5;
                    let mut r = request(i, &cancel);
                    r.attempt = 1 + w as i64 * 25 + n as i64;
                    let c = Direct {
                        db: &db,
                        profile: r.profile,
                        read: vault,
                        post: &|p, k, b, r| {
                            calls.set(calls.get() + 1);
                            sample(i, p, k, b, r)
                        },
                    };
                    assert_eq!(execute(&c, &r, &mut |_| {}).unwrap().text, "Hi");
                }
                assert_eq!(calls.get(), 25);
            })
        })
        .collect();
    for worker in workers {
        worker.join().unwrap()
    }
    let elapsed = start.elapsed();
    contract(0);
    println!("PASS 8 isolated workers | 200/200 offline requests | 200 dispatches | {elapsed:?} | follow-up passed");
}

#[test]
fn missing_maximum_never_guesses() {
    let db = setup();
    db.execute(
        "UPDATE provider_connections SET catalog='[\"gpt-test\"]' WHERE id=1",
        [],
    )
    .unwrap();
    let cancel = AtomicBool::new(false);
    let r = request(0, &cancel);
    let c = Direct {
        db: &db,
        profile: r.profile,
        read: |_, _| panic!("no key needed"),
        post: &|_, _, _, _| panic!("no dispatch"),
    };
    assert_eq!(
        execute(&c, &r, &mut |_| panic!()).err(),
        Some(Failure::Unsupported)
    );
    println!("PASS missing model maximum blocked before key read");
}
