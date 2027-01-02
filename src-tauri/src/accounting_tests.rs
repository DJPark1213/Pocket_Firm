use super::*;
use crate::{
    inference::{Format, Message, Role},
    providers::{direct, Provider},
};
use std::{
    fs,
    io::Cursor,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicUsize, Ordering},
        Arc, Barrier,
    },
    time::{Duration, Instant},
};

struct Sandbox(PathBuf);
impl Sandbox {
    fn new() -> Self {
        let path =
            std::env::temp_dir().join(format!("pf-budget-{}", crate::auth::token().unwrap()));
        fs::create_dir(&path).unwrap();
        fs::create_dir(path.join("companies")).unwrap();
        let root = Self(path);
        Ledger::initialize(&root.company(1, P)).unwrap();
        root
    }
    fn company(&self, n: u32, p: Provider) -> Connection {
        let file = self.0.join("companies").join(format!("{n:032x}.db"));
        if file.exists() {
            return crate::store::open(&file).unwrap();
        }
        let db = crate::store::open(&file).unwrap();
        db.execute_batch(
            "INSERT INTO department(id,name,theme) VALUES(7,'Engineering',1);
        INSERT INTO placement VALUES(7,0);
        INSERT INTO employee(id,name,role,look,team,seat) VALUES(42,'Test','Engineer',2,7,0);",
        )
        .unwrap();
        db.execute(
            "INSERT INTO provider_connections(id,alias,provider,enabled,health,vault_ref,catalog)
        VALUES(1,?1,?1,1,'verified','dummy','[{\"id\":\"demo\",\"maxOutput\":100}]')",
            [p.name()],
        )
        .unwrap();
        db.execute_batch(
            "INSERT INTO model_profiles(connection_id,model) VALUES(1,'demo');
        INSERT INTO employee_models(employee_id,profile_id) VALUES(42,1);
        INSERT INTO assignments(employee_id,objective,status) VALUES(42,'demo','running');
        INSERT INTO execution_sessions(assignment_id,profile_id,status) VALUES(1,1,'running');
        WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<50)
        INSERT INTO api_requests(session_id,purpose) SELECT 1,'controlled' FROM n;",
        )
        .unwrap();
        db
    }
}
impl Drop for Sandbox {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap()
    }
}
fn profile(p: Provider) -> Profile<'static> {
    Profile {
        connection_id: 1,
        backend: Backend::Hosted(p),
        model: "demo",
        effort: None,
    }
}
fn request(p: Provider, stop: &AtomicBool) -> Request<'_> {
    Request {
        employee: 42,
        origin: crate::inference::Origin::Assignment(1),
        session: 1,
        attempt: 0,
        profile: profile(p),
        messages: &[Message {
            role: Role::User,
            text: "synthetic prompt",
        }],
        format: Format::Text,
        stream: false,
        deadline: Instant::now() + Duration::from_secs(15),
        cancelled: stop,
    }
}
fn quote(p: Provider) -> Quote<'static> {
    Quote {
        profile: profile(p),
        input_bound: 50,
        input_rate: 1_000_000,
        output_rate: 2_000_000,
        fixed_fee: 0,
    }
}
const P: Provider = Provider::OpenAI;
static RUN: AtomicBool = AtomicBool::new(false);
fn send(book: &Ledger, id: i64, q: Quote, status: u32, usage: &str) -> Result<Response> {
    let Backend::Hosted(p) = q.profile.backend else {
        unreachable!()
    };
    let transport = |provider, key: &str, body: &[u8], r: &Request| {
        assert_eq!(key, "synthetic-test-secret");
        assert_eq!(provider, p);
        assert!(!String::from_utf8_lossy(body).contains(key));
        let stage: String = book
            .db
            .query_row(
                "SELECT status FROM api_attempts WHERE id=?",
                [r.attempt],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(stage, "dispatched");
        let json = format!(
            r#"{{"choices":[{{"message":{{"content":"OK"}},"finish_reason":"stop"}}],"usage":{usage}}}"#
        );
        Ok((
            status,
            Box::new(Cursor::new(json.into_bytes())) as Box<dyn std::io::Read>,
        ))
    };
    let adapter = direct::controlled(book.db, q.profile, &transport);
    book.run(id, request(p, &RUN), Some(q), &adapter, &mut |_| {})
}
fn scalar(db: &Connection, sql: &str) -> i64 {
    db.query_row(sql, [], |r| r.get(0)).unwrap()
}

#[test]
fn backend_demo_accounting() {
    let root = Sandbox::new();
    let db = root.company(1, P);
    let book = Ledger::open(&db).unwrap();
    println!("SIMULATED request/key/HTTP -> REAL SQLite reservation -> REAL direct adapter -> REAL decoder and settlement. All amounts in micro-USD.");
    let q = quote(P);
    println!(
        "Before {:?}, bound {}",
        book.balance().unwrap(),
        q.cost(50, 100).unwrap()
    );
    let reply=send(&book,1,q,200,r#"{"prompt_tokens":10,"completion_tokens":5,"prompt_tokens_details":{"cached_tokens":4},"completion_tokens_details":{"reasoning_tokens":2}}"#).unwrap();
    assert_eq!(reply.text, "OK");
    assert_eq!(book.balance().unwrap().spent, 20);
    assert_eq!(scalar(&db,"SELECT count(*) FROM usage_ledger WHERE basis='estimated' AND cached_tokens=4 AND reasoning_tokens=2"),1);
    println!("Estimated {:?} {:?}", reply.usage, book.balance().unwrap());
    let reply = send(&book, 2, q, 200, r#"{"cost":0.0000031}"#).unwrap();
    assert_eq!(book.balance().unwrap().spent, 24);
    println!("Confirmed {:?} {:?}", reply.usage, book.balance().unwrap());
    send(&book, 3, q, 200, "{}").unwrap();
    assert_eq!(book.balance().unwrap().pending, 250);
    assert_eq!(
        scalar(
            &db,
            "SELECT count(*) FROM usage_ledger WHERE basis='unknown' AND cost_microusd IS NULL"
        ),
        1
    );
    assert_eq!(book.preflight(CAP - 24 - 250).unwrap().pending, 250);
    assert_eq!(book.preflight(CAP - 24 - 249), Err(Error::Budget));
    db.execute("UPDATE spending.charges SET exposure=0 WHERE pending=1", [])
        .unwrap();
    assert_eq!(book.preflight(1), Err(Error::Pending));
    db.execute(
        "UPDATE spending.charges SET exposure=reservation WHERE pending=1",
        [],
    )
    .unwrap();
    println!(
        "Missing usage {:?}, bounded exposure held, inconsistent exposure blocked",
        book.balance().unwrap()
    );
    book.reconcile(3, 7).unwrap();
    assert_eq!(book.reconcile(3, 7), Err(Error::State));
    assert_eq!(book.balance().unwrap().spent, 31);
    println!(
        "Later receipt {:?}, duplicate rejected",
        book.balance().unwrap()
    );
}
#[test]
fn failures_retries_and_cancellation() {
    let root = Sandbox::new();
    let db = root.company(1, P);
    let book = Ledger::open(&db).unwrap();
    let q = quote(P);
    let stop = AtomicBool::new(true);
    let c = direct::controlled(&db, profile(P), &|_, _, _, _| panic!("unexpected dispatch"));
    assert_eq!(
        book.run(1, request(P, &stop), Some(q), &c, &mut |_| {})
            .err(),
        Some(Error::Provider(Failure::Cancelled))
    );
    assert_eq!(book.balance().unwrap().remaining, CAP);
    for (id, status, e) in [
        (2, 401, Failure::Denied),
        (3, 402, Failure::NoCredit),
        (4, 400, Failure::Invalid),
        (5, 429, Failure::Limited),
    ] {
        assert_eq!(
            send(&book, id, q, status, "{}").err(),
            Some(Error::Provider(e))
        );
        assert_eq!(book.balance().unwrap().held, 0);
    }
    assert_eq!(send(&book, 2, q, 200, "{}").err(), Some(Error::Retry));
    db.execute(
        "UPDATE api_attempts SET ended=unixepoch()+1 WHERE request_id=5",
        [],
    )
    .unwrap();
    assert_eq!(send(&book, 5, q, 200, "{}").err(), Some(Error::Retry));
    db.execute(
        "UPDATE api_attempts SET ended=unixepoch()-3 WHERE request_id=5",
        [],
    )
    .unwrap();
    send(&book, 5, q, 200, r#"{"cost":0.000025}"#).unwrap();
    assert_eq!(
        scalar(&db, "SELECT count(*) FROM api_attempts WHERE request_id=5"),
        2
    );
    assert_eq!(book.balance().unwrap().spent, 25);
    assert_eq!(send(&book, 5, q, 200, "{}").err(), Some(Error::Retry));
    let stop = AtomicBool::new(false);
    let interrupt = |_, _: &str, _: &[u8], _: &Request| {
        stop.store(true, Ordering::Release);
        Err(Failure::Cancelled)
    };
    let c = direct::controlled(&db, profile(P), &interrupt);
    assert_eq!(
        book.run(6, request(P, &stop), Some(q), &c, &mut |_| {})
            .err(),
        Some(Error::Provider(Failure::Cancelled))
    );
    assert_eq!(book.balance().unwrap().pending, 250);
    book.reconcile(7, 0).unwrap();
    assert_eq!(
        send(&book, 7, q, 503, "{}").err(),
        Some(Error::Provider(Failure::Unavailable))
    );
    assert_eq!(book.balance().unwrap().pending, 250);
    println!(
        "PASS pre-send release, in-flight hold, 400/401/402/429/503, retry attribution and backoff"
    );
}
#[test]
fn interruption_restart_and_atomicity() {
    let root = Sandbox::new();
    {
        let db = root.company(1, P);
        let book = Ledger::open(&db).unwrap();
        let mut r = request(P, &RUN);
        book.reserve(1, &r, quote(P), 100).unwrap();
        r.attempt = book.reserve(2, &r, quote(P), 100).unwrap();
        book.dispatch(2, &r).unwrap();
        db.execute_batch("CREATE TEMP TRIGGER break_usage BEFORE INSERT ON usage_ledger BEGIN SELECT RAISE(ABORT,'fixture'); END;").unwrap();
        assert_eq!(
            book.account(
                r.attempt,
                &Usage {
                    reported_microusd: Some(9),
                    ..Default::default()
                },
                quote(P)
            ),
            Err(Error::Storage)
        );
        assert_eq!(book.balance().unwrap().held, 500);
    }
    let mut db = root.company(1, P);
    for _ in 0..2 {
        crate::runtime::recover(&mut db).unwrap()
    }
    let book = Ledger::open(&db).unwrap();
    assert_eq!(
        book.balance().unwrap(),
        Balance {
            spent: 0,
            held: 0,
            pending: 250,
            remaining: CAP - 250
        }
    );
    assert_eq!(
        scalar(
            &db,
            "SELECT count(*) FROM budget_reservations WHERE status='released'"
        ),
        1
    );
    assert_eq!(scalar(&db, "SELECT count(*) FROM usage_ledger"), 0);
    assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 2);
    book.reconcile(2, 13).unwrap();
    assert_eq!(book.balance().unwrap().spent, 13);
    println!("PASS restart twice, one release, one pending, one receipt, no replay");
}
#[test]
fn security_and_price_boundaries() {
    let root = Sandbox::new();
    let db = root.company(1, P);
    let book = Ledger::open(&db).unwrap();
    let q = quote(P);
    let c = direct::controlled(&db, profile(P), &|_, _, _, _| panic!("unexpected dispatch"));
    assert_eq!(
        book.run(1, request(P, &RUN), None, &c, &mut |_| {}).err(),
        Some(Error::Pricing)
    );
    let mut forged = request(P, &RUN);
    forged.employee = 99;
    assert_eq!(book.reserve(1, &forged, q, 100), Err(Error::Invalid));
    assert_eq!(
        book.reserve(1, &request(P, &RUN), quote(Provider::Google), 100),
        Err(Error::Pricing)
    );
    assert_eq!(
        Quote {
            input_rate: u64::MAX,
            output_rate: u64::MAX,
            ..q
        }
        .cost(u64::MAX, u64::MAX),
        Err(Error::Pricing)
    );
    assert_eq!(Quote { input_rate: 1, ..q }.cost(1, 0), Ok(1));
    db.execute("UPDATE runtime_settings SET company_limit_microusd=249", [])
        .unwrap();
    assert_eq!(
        book.run(1, request(P, &RUN), Some(q), &c, &mut |_| {})
            .err(),
        Some(Error::Budget)
    );
    assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 0);
    let free = Quote {
        input_rate: 0,
        output_rate: 0,
        ..q
    };
    send(&book, 1, free, 200, r#"{"cost":0}"#).unwrap();
    assert_eq!(
        scalar(
            &db,
            "SELECT count(*) FROM usage_ledger WHERE cost_microusd=0 AND basis='confirmed'"
        ),
        1
    );
    db.execute(
        "UPDATE runtime_settings SET company_limit_microusd=NULL",
        [],
    )
    .unwrap();
    send(
        &book,
        2,
        q,
        200,
        r#"{"prompt_tokens":1,"completion_tokens":0,"prompt_tokens_details":{"cached_tokens":2}}"#,
    )
    .unwrap();
    assert_eq!(book.balance().unwrap().pending, 250);
    book.reconcile(2, 26_000_000).unwrap();
    assert_eq!(book.balance().unwrap().remaining, 0);
    assert_eq!(send(&book, 3, q, 200, "{}").err(), Some(Error::Budget));
    println!("PASS identity, profile, prices, rounding, overflow, explicit zero, invalid counters and overrun");
}
#[test]
fn concurrent_providers_and_companies() {
    let root = Sandbox::new();
    let db = root.company(1, P);
    let book = Ledger::open(&db).unwrap();
    let almost = Quote {
        fixed_fee: (CAP - 500) as u64,
        ..quote(P)
    };
    assert_eq!(book.reserve(1, &request(P, &RUN), almost, 100), Ok(1));
    assert_eq!(book.balance().unwrap().remaining, 250);
    let barrier = Arc::new(Barrier::new(8));
    let dispatched = Arc::new(AtomicUsize::new(0));
    let mut workers = vec![];
    for n in 2..=9 {
        let p = if n % 2 == 0 { P } else { Provider::Anthropic };
        let db = root.company(n, p);
        let barrier = barrier.clone();
        let dispatched = dispatched.clone();
        workers.push(std::thread::spawn(move || {
            barrier.wait();
            let ledger = Ledger::open(&db).unwrap();
            let post = |_, _: &str, _: &[u8], _: &Request| {
                dispatched.fetch_add(1, Ordering::SeqCst);
                let json = br#"{"choices":[{"message":{"content":"OK"},"finish_reason":"stop"}],"usage":{"cost":0.00025}}"#;
                let body:Box<dyn std::io::Read> = Box::new(Cursor::new(json));
                Ok((200,body))
            };
            let adapter = direct::controlled(&db,profile(p),&post);
            for i in 1..=25 {
                match ledger.run(i,request(p,&RUN),Some(quote(p)),&adapter,&mut |_|{}) {
                    Ok(_) | Err(Error::Budget) => (),
                    other => panic!("unexpected {:?}",other.err()),
                }
            }
        }));
    }
    for w in workers {
        w.join().unwrap()
    }
    assert_eq!(dispatched.load(Ordering::SeqCst), 1);
    assert_eq!(book.balance().unwrap().remaining, 0);
    assert_eq!(book.balance().unwrap().spent, 250);
    assert_eq!(book.balance().unwrap().held, CAP - 250);
    println!("PASS 8 workers, 2 providers, 200 competing attempts, 1 dispatch, 199 rejected before dispatch, {:?}",book.balance().unwrap());
}

#[test]
fn receipt_and_retry_limits() {
    let root = Sandbox::new();
    let db = root.company(1, P);
    let book = Ledger::open(&db).unwrap();
    let q = quote(P);
    send(
        &book,
        1,
        q,
        200,
        r#"{"prompt_tokens":10,"completion_tokens":5}"#,
    )
    .unwrap();
    book.reconcile(1, 17).unwrap();
    assert_eq!(book.reconcile(1, 1), Err(Error::State));
    assert_eq!(
        scalar(
            &db,
            "SELECT input_tokens FROM usage_ledger WHERE attempt_id=1"
        ),
        10
    );
    assert_eq!(book.balance().unwrap().spent, 17);
    for _ in 0..MAX_ATTEMPTS {
        assert_eq!(
            send(&book, 2, q, 429, "{}").err(),
            Some(Error::Provider(Failure::Limited))
        );
        db.execute(
            "UPDATE api_attempts SET ended=unixepoch()-5 WHERE request_id=2",
            [],
        )
        .unwrap();
    }
    assert_eq!(send(&book, 2, q, 200, "{}").err(), Some(Error::Retry));
    assert_eq!(
        send(&book, 3, q, 429, "{}").err(),
        Some(Error::Provider(Failure::Limited))
    );
    db.execute(
        "UPDATE api_requests SET created=unixepoch()-121 WHERE id=3",
        [],
    )
    .unwrap();
    db.execute(
        "UPDATE api_attempts SET ended=unixepoch()-5 WHERE request_id=3",
        [],
    )
    .unwrap();
    assert_eq!(send(&book, 3, q, 200, "{}").err(), Some(Error::Retry));
    assert_eq!(
        send(&book, 4, q, 200, "{").err(),
        Some(Error::Provider(Failure::Uncertain))
    );
    let other = root.company(2, Provider::Anthropic);
    let second = Ledger::open(&other).unwrap();
    let before = second.balance().unwrap();
    send(
        &second,
        1,
        quote(Provider::Anthropic),
        200,
        r#"{"prompt_tokens":1,"completion_tokens":2}"#,
    )
    .unwrap();
    assert_eq!(second.balance().unwrap().pending, before.pending);
    assert_eq!(second.balance().unwrap().remaining, before.remaining - 5);
    println!("PASS another company can use only remaining allowance while exposure stays reserved");
}
#[test]
fn missing_or_substituted_ledger_blocks_dispatch() {
    let root = Sandbox::new();
    fs::rename(root.0.join("development.db"), root.0.join("old.db")).unwrap();
    let db = root.company(1, P);
    assert!(matches!(Ledger::open(&db), Err(Error::Storage)));
    assert!(!root.0.join("development.db").exists());
    fs::rename(root.0.join("old.db"), root.0.join("development.db")).unwrap();
    db.execute_batch("ATTACH ':memory:' AS spending").unwrap();
    assert!(matches!(Ledger::open(&db), Err(Error::Storage)));
    println!("PASS no silent reset or substituted spending database");
}

#[test]
fn cancel_then_restart_without_replay() {
    let root = Sandbox::new();
    {
        let db = root.company(1, P);
        let ledger = Ledger::open(&db).unwrap();
        let stop = AtomicBool::new(false);
        let post = |_, _: &str, _: &[u8], _: &Request| {
            stop.store(true, Ordering::Release);
            Err(Failure::Uncertain)
        };
        let adapter = direct::controlled(&db, profile(P), &post);
        let reply = ledger.run(1, request(P, &stop), Some(quote(P)), &adapter, &mut |_| {});
        assert_eq!(reply.err(), Some(Error::Provider(Failure::Uncertain)));
    }
    let mut db = root.company(1, P);
    crate::runtime::recover(&mut db).unwrap();
    let ledger = Ledger::open(&db).unwrap();
    assert_eq!(ledger.balance().unwrap().pending, 250);
    assert_eq!(
        scalar(
            &db,
            "SELECT count(*) FROM usage_ledger WHERE cost_microusd IS NULL"
        ),
        1
    );
    ledger.reconcile(1, 19).unwrap();
    assert_eq!(ledger.balance().unwrap().spent, 19);
    assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 1);
    println!("PASS cancel in flight, reopen, settle 19 micro-USD exactly once");
}
#[test]
fn invalid_receipt_and_retry_budget() {
    let root = Sandbox::new();
    let db = root.company(1, P);
    let ledger = Ledger::open(&db).unwrap();
    assert_eq!(
        send(
            &ledger,
            1,
            quote(P),
            200,
            r#"{"cost":-1,"prompt_tokens":2,"completion_tokens":3}"#
        )
        .err(),
        Some(Error::Provider(Failure::Uncertain))
    );
    ledger.reconcile(1, 1).unwrap();
    assert_eq!(
        send(&ledger, 2, quote(P), 429, "{}").err(),
        Some(Error::Provider(Failure::Limited))
    );
    db.execute(
        "UPDATE api_attempts SET ended=unixepoch()-3 WHERE request_id=2",
        [],
    )
    .unwrap();
    let other = root.company(2, Provider::Anthropic);
    let second = Ledger::open(&other).unwrap();
    let q = Quote {
        fixed_fee: (CAP - 500) as u64,
        ..quote(Provider::Anthropic)
    };
    second
        .reserve(1, &request(Provider::Anthropic, &RUN), q, 100)
        .unwrap();
    assert_eq!(ledger.balance().unwrap().remaining, 249);
    assert_eq!(
        send(&ledger, 2, quote(P), 200, "{}").err(),
        Some(Error::Budget)
    );
    assert_eq!(
        scalar(&db, "SELECT count(*) FROM api_attempts WHERE request_id=2"),
        1
    );
    println!("PASS negative receipt held and retry rejected one micro-USD above shared remainder");
}

#[path = "conversation_tests.rs"]
mod conversation;
