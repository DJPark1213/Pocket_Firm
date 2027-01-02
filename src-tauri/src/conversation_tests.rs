use super::*;
use crate::{
    auth::Session,
    chat::{
        dispatch::{send as dispatch, Error as ChatError, Input, Scope},
        turns::{thread, Submission},
    },
    companies::State,
};
use serde_json::{json, Value};
use std::io::Read;

fn setup() -> (Sandbox, State, Session, String) {
    let sandbox = Sandbox::new();
    let (state, _) = State::open(sandbox.0.clone()).unwrap();
    let login = Session::fixture_owner(1);
    state.accounts.lock().unwrap().execute_batch("INSERT INTO local_owner(id,username,password_hash,recovery_hash,device_id) VALUES(1,'fixture','x','y','z');
        INSERT INTO companies VALUES('00000000000000000000000000000001',1);").unwrap();
    state.fixture_open(&login, format!("{:032x}", 1)).unwrap();
    let db = sandbox.company(1, P);
    let h = thread(&db, 42).unwrap();
    (sandbox, state, login, h)
}
fn chat(
    scope: &Scope,
    h: &str,
    key: &str,
    text: &str,
    q: Quote,
    post: impl Fn(Value) -> Value,
) -> std::result::Result<Submission, ChatError> {
    let transport = |provider, secret: &str, bytes: &[u8], r: &Request| {
        assert_eq!(provider, P);
        assert_eq!(secret, "synthetic-test-secret");
        let data: Value = serde_json::from_slice(bytes).unwrap();
        assert!(!data.to_string().contains(secret));
        assert!(!data.to_string().contains("PRIVATE_SENTINEL"));
        assert_eq!(data["model"], "demo");
        assert_eq!(
            scalar(
                &scope.db,
                "SELECT count(*) FROM budget_reservations WHERE status='held'"
            ),
            1
        );
        assert_eq!(
            scalar(
                &scope.db,
                &format!(
                    "SELECT count(*) FROM api_attempts WHERE status='dispatched' AND id={}",
                    r.attempt
                )
            ),
            1
        );
        Ok((
            200,
            Box::new(Cursor::new(post(data).to_string().into_bytes())) as Box<dyn Read>,
        ))
    };
    let connector = direct::controlled(&scope.db, q.profile, &transport);
    dispatch(
        scope,
        Input {
            thread: h,
            files: vec![],
            stream: false,
            steer_from: None,
            trial_cap: None,
            progress: &mut |_| {},
            key,
            text,
            deadline: Instant::now() + Duration::from_secs(10),
            stop: &RUN,
        },
        &connector,
        q,
        |_, _| Ok("synthetic-test-secret".into()),
    )
}
fn price() -> Quote<'static> {
    Quote {
        input_bound: 4096,
        ..quote(P)
    }
}
fn reply(text: &str) -> Value {
    json!({"choices":[{"message":{"content":text},"finish_reason":"stop"}],"usage":{"prompt_tokens":120,"completion_tokens":40}})
}
fn never(_: Value) -> Value {
    panic!("unexpected transport")
}
fn inspect(sandbox: &Sandbox) -> (i64, i64, i64, i64) {
    let db = Connection::open_with_flags(
        sandbox
            .0
            .join("companies/00000000000000000000000000000001.db"),
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .unwrap();
    db.query_row("SELECT (SELECT count(*) FROM conversation_turns),(SELECT count(*) FROM conversation_messages WHERE speaker='employee'),(SELECT count(*) FROM api_attempts),coalesce(sum(cost_microusd),0) FROM usage_ledger",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).unwrap()
}

#[test]
fn backend_demo_conversation() {
    let (sandbox, state, login, h) = setup();
    let scope = Scope::open(&state, &login).unwrap();
    scope
        .db
        .execute_batch(
            "INSERT INTO message(recipient,body) VALUES('person:42','PRIVATE_SENTINEL');
        INSERT INTO material(message,name,voice,content) VALUES(1,'PRIVATE_SENTINEL',0,x'4142');",
        )
        .unwrap();
    let before = inspect(&sandbox);
    assert_eq!(before, (0, 0, 0, 0));
    let first = chat(&scope, &h, "m1", "첫 질문", price(), |d| {
        assert_eq!(d["messages"].as_array().unwrap().len(), 2);
        let system = d["messages"][0]["content"].as_str().unwrap();
        assert!(
            system.contains("Engineering")
                && system.contains("Engineer")
                && system.contains("technical tradeoffs")
        );
        assert_eq!(d["messages"][1]["content"], "첫 질문");
        reply("첫 답변")
    })
    .unwrap();
    assert_eq!(first, Submission::Created(2));
    for _ in 0..100 {
        assert_eq!(
            chat(&scope, &h, "m1", "첫 질문", price(), never),
            Ok(Submission::Existing(2))
        );
    }
    chat(&scope, &h, "m2", "Continue", price(), |d| {
        assert_eq!(d["messages"][1], json!({"role":"user","content":"첫 질문"}));
        assert_eq!(
            d["messages"][2],
            json!({"role":"assistant","content":"첫 답변"})
        );
        assert_eq!(d["messages"][3]["content"], "Continue");
        reply("Second reply")
    })
    .unwrap();
    let after = inspect(&sandbox);
    assert_eq!(after, (2, 2, 2, 400));
    assert_eq!(scalar(&scope.db, "SELECT count(*) FROM assignments"), 1);
    assert_eq!(
        scalar(
            &scope.db,
            "SELECT count(*) FROM budget_reservations WHERE status='settled'"
        ),
        2
    );
    drop(scope);
    state.close().unwrap();
    state.fixture_open(&login, format!("{:032x}", 1)).unwrap();
    let reopened = Scope::open(&state, &login).unwrap();
    assert_eq!(
        chat(&reopened, &h, "m2", "Continue", price(), never),
        Ok(Submission::Existing(3))
    );
    let restart = inspect(&sandbox);
    assert_eq!(restart, after);
    println!("READ ONLY (turns, replies, attempts, estimated micro-USD) before {before:?} after {after:?} restart {restart:?}");
    println!("100 duplicate submissions + replay after reopen -> 2 total simulated calls, zero live cost");
}

#[test]
fn scope_route_and_budget() {
    let (_sandbox, state, login, h) = setup();
    assert!(Scope::open(&state, &Session::default()).is_err());
    assert!(Scope::open(&state, &Session::fixture_owner(2)).is_err());
    let scope = Scope::open(&state, &login).unwrap();
    assert_eq!(
        chat(&scope, "foreign", "a", "hi", price(), never),
        Err(ChatError::Blocked("employee"))
    );
    assert_eq!(
        chat(&scope, &h, "a", "hi", quote(P), never),
        Err(ChatError::Blocked("context"))
    );
    let wrong = Quote {
        profile: profile(Provider::Anthropic),
        ..price()
    };
    assert_eq!(
        chat(&scope, &h, "b", "hi", wrong, never),
        Err(ChatError::Blocked("route"))
    );
    scope
        .db
        .execute_batch("UPDATE runtime_settings SET company_limit_microusd=4295")
        .unwrap();
    assert_eq!(
        chat(&scope, &h, "c", "hi", price(), never),
        Err(ChatError::Accounting(Error::Budget))
    );
    scope
        .db
        .execute_batch("UPDATE provider_connections SET enabled=0")
        .unwrap();
    assert_eq!(
        chat(&scope, &h, "d", "hi", price(), never),
        Err(ChatError::Blocked("notConnected"))
    );
    state.close().unwrap();
    assert_eq!(
        chat(&scope, &h, "e", "hi", price(), never),
        Err(ChatError::Blocked("company"))
    );
    assert_eq!(scalar(&scope.db, "SELECT count(*) FROM api_attempts"), 0);
}

#[test]
fn bounded_history_and_failure() {
    let (_sandbox, state, login, h) = setup();
    let scope = Scope::open(&state, &login).unwrap();
    for i in 0..8 {
        chat(
            &scope,
            &h,
            &format!("t{i}"),
            &format!("question{i}"),
            price(),
            |d| {
                assert_eq!(d["messages"].as_array().unwrap().len(), 2 + 2 * i.min(6));
                if i == 7 {
                    assert_eq!(d["messages"][1]["content"], "question1");
                }
                reply("answer")
            },
        )
        .unwrap();
    }
    assert_eq!(
        scalar(
            &scope.db,
            "SELECT count(*) FROM execution_sessions WHERE json_extract(checkpoint,'$.omitted')=1"
        ),
        1
    );
    assert!(chat(&scope, &h, "malformed", "bad", price(), |_| json!({})).is_err());
    assert_eq!(
        scalar(
            &scope.db,
            "SELECT count(*) FROM conversation_messages WHERE speaker='employee'"
        ),
        8
    );
    assert_eq!(
        scalar(
            &scope.db,
            "SELECT count(*) FROM budget_reservations WHERE status='pending'"
        ),
        1
    );
    let pending = Ledger::open(&scope.db).unwrap().balance().unwrap().pending;
    assert!(pending > 0);
    chat(&scope, &h, "independent", "hello", price(), |_| {
        reply("within remaining budget")
    })
    .unwrap();
    assert_eq!(
        Ledger::open(&scope.db).unwrap().balance().unwrap().pending,
        pending
    );
}

#[test]
fn concurrent_reservations() {
    let (_sandbox, state, login, h) = setup();
    let scope = Scope::open(&state, &login).unwrap();
    scope
        .db
        .execute_batch(
            "UPDATE runtime_settings SET company_limit_microusd=4296;
        INSERT INTO employee(id,name,role,look,team,seat) VALUES(43,'Other','Lead',2,7,1);
        INSERT INTO employee_models VALUES(43,1);",
        )
        .unwrap();
    let other = thread(&scope.db, 43).unwrap();
    chat(&scope, &h, "one", "hello", price(), |_| {
        // The first worker is waiting for the provider with a live reservation.
        let second = Scope::open(&state, &login).unwrap();
        assert_eq!(
            chat(&second, &other, "other", "hello", price(), never),
            Err(ChatError::Accounting(Error::Budget))
        );
        reply("ok")
    })
    .unwrap();
    assert_eq!(scalar(&scope.db, "SELECT count(*) FROM api_attempts"), 1);
    scope
        .db
        .execute_batch("UPDATE runtime_settings SET company_limit_microusd=4496")
        .unwrap();
    chat(&scope, &other, "retry", "again", price(), |d| {
        assert_eq!(d["messages"].as_array().unwrap().len(), 2);
        reply("ok")
    })
    .unwrap();
}

#[test]
fn stale_scope_and_reply_rollback() {
    let (sandbox, state, login, h) = setup();
    let scope = Scope::open(&state, &login).unwrap();
    scope
        .db
        .execute_batch(
            "CREATE TRIGGER reply_fault BEFORE INSERT ON conversation_messages
        WHEN NEW.speaker='employee' BEGIN SELECT RAISE(ABORT,'fault'); END;",
        )
        .unwrap();
    assert_eq!(
        chat(&scope, &h, "fault", "hi", price(), |_| reply("lost")),
        Err(ChatError::Storage)
    );
    assert_eq!(inspect(&sandbox), (1, 0, 1, 200));
    assert_eq!(scalar(&scope.db, "SELECT count(*) FROM message"), 1);
    assert_eq!(scalar(&scope.db,"SELECT count(*) FROM execution_sessions WHERE thread_id IS NOT NULL AND status='interrupted'"),1);
    scope.db.execute_batch("DROP TRIGGER reply_fault").unwrap();
    state.fixture_open(&login, format!("{:032x}", 1)).unwrap();
    assert_eq!(
        chat(&scope, &h, "stale", "hi", price(), never),
        Err(ChatError::Blocked("company"))
    );
    let fresh = Scope::open(&state, &login).unwrap();
    assert_eq!(
        chat(&fresh, &h, "fault", "hi", price(), never),
        Ok(Submission::Existing(2))
    );
    assert_eq!(
        chat(&fresh, &h, "late", "test", price(), |_| {
            state.close().unwrap();
            reply("late")
        }),
        Err(ChatError::Incomplete)
    );
    assert_eq!(inspect(&sandbox), (2, 0, 2, 400));
}

#[test]
fn reject_substituted_origins() {
    use crate::inference::Origin;
    let (_sandbox, state, login, h) = setup();
    let scope = Scope::open(&state, &login).unwrap();
    let tx = scope.db.unchecked_transaction().unwrap();
    crate::chat::turns::begin(&tx, &h, "id", "test").unwrap();
    tx.execute(
        "INSERT INTO api_requests(session_id,purpose) VALUES(2,'employee_chat')",
        [],
    )
    .unwrap();
    let id = tx.last_insert_rowid();
    tx.commit().unwrap();
    let book = Ledger::open(&scope.db).unwrap();
    let mut r = request(P, &RUN);
    r.session = 2;
    for origin in [
        Origin::Assignment(1),
        Origin::Conversation {
            thread: &h,
            turn: 99,
            current: &|| true,
        },
        Origin::Conversation {
            thread: "foreign",
            turn: 1,
            current: &|| true,
        },
        Origin::Conversation {
            thread: &h,
            turn: 1,
            current: &|| false,
        },
    ] {
        r.origin = origin;
        assert_eq!(book.reserve(id, &r, price(), 100), Err(Error::Invalid));
    }
    r.origin = Origin::Conversation {
        thread: &h,
        turn: 1,
        current: &|| true,
    };
    r.employee = 99;
    assert_eq!(book.reserve(id, &r, price(), 100), Err(Error::Invalid));
    r.employee = 42;
    r.attempt = book.reserve(id, &r, price(), 100).unwrap();
    scope.db.execute("DELETE FROM employee_models", []).unwrap();
    assert_eq!(book.dispatch(id, &r), Err(Error::Invalid));
    assert_eq!(
        scalar(
            &scope.db,
            "SELECT count(*) FROM api_attempts WHERE status='dispatched'"
        ),
        0
    );
}
