use super::*;
use crate::{
    inference::Profile,
    providers::{direct, employee, openrouter, Provider},
    runtime, store,
};
use rusqlite::OpenFlags;
use serde_json::Value;
use std::{
    cell::RefCell,
    io::Cursor,
    sync::{atomic::AtomicUsize, Arc, Barrier},
    time::Duration,
};

const A: &str = r#"{"quantity":10,"unit_usd_cents":125,"shipping_usd_cents":50,"delivery_days":4}"#;
const B: &str = r#"{"quantity":10,"unit_usd_cents":119,"shipping_usd_cents":100}"#;
const GOOD: &str = r#"{"totals_cents":[1300,1290],"delivery_days":[4,null],"lower_cost":"B"}"#;
const COMPANY: &str = "companies/00000000000000000000000000000001.db";
const KEY: &str = "synthetic-test-secret";
const P: Provider = Provider::OpenAI;
type Reply = std::result::Result<(u32, Box<dyn Read>), Failure>;

struct Sandbox {
    root: PathBuf,
    keep: bool,
}
impl Drop for Sandbox {
    fn drop(&mut self) {
        if !self.keep {
            fs::remove_dir_all(&self.root).unwrap()
        }
    }
}
fn model(provider: Provider) -> Profile<'static> {
    Profile {
        connection_id: 1,
        backend: Backend::Hosted(provider),
        model: if provider == Provider::OpenRouter {
            "openai/demo"
        } else {
            "demo"
        },
        effort: None,
    }
}
fn pricing(p: Provider) -> Quote<'static> {
    Quote {
        profile: model(p),
        input_bound: 4096,
        input_rate: 1_000_000,
        output_rate: 2_000_000,
        fixed_fee: 0,
    }
}
fn deadline() -> Instant {
    Instant::now() + Duration::from_secs(20)
}
fn scalar(db: &Connection, sql: &str) -> i64 {
    db.query_row(sql, [], |r| r.get(0)).unwrap()
}
fn fixture_key(_: Provider, reference: &str) -> std::result::Result<String, &'static str> {
    if reference == "fixture" {
        Ok(KEY.into())
    } else {
        Err("vault")
    }
}
fn setup(p: Provider, theme: u8, role: &str) -> (Sandbox, Connection, Job) {
    let dir = std::env::temp_dir().join(format!("pf-run-{}", crate::auth::token().unwrap()));
    fs::create_dir(&dir).unwrap();
    let env = Sandbox {
        root: dir.canonicalize().unwrap(),
        keep: false,
    };
    fs::create_dir(env.root.join("companies")).unwrap();
    let mut db = store::open(&env.root.join(COMPANY)).unwrap();
    Ledger::initialize(&db).unwrap();
    db.execute(
        "INSERT INTO provider_connections(id,alias,provider,enabled,health,vault_ref,catalog)
        VALUES(1,?1,?1,1,'verified','fixture',?2)",
        params![
            p.name(),
            json!([{"id":model(p).model,"maxOutput":256}]).to_string()
        ],
    )
    .unwrap();
    let name = match theme {
        12 => "Quality Assurance",
        15 => "Procurement",
        _ => "Product",
    };
    store::run(
        &mut db,
        store::Action::Department {
            name: name.into(),
            theme,
            slot: 0,
        },
    )
    .unwrap();
    store::run(
        &mut db,
        store::Action::Employee {
            assignment: Some(employee::Selection::Fixed {
                provider: p,
                model: model(p).model.into(),
            }),
            name: "Minji".into(),
            role: role.into(),
            look: 0,
            team: 1,
        },
    )
    .unwrap();
    runtime::run_checked(
        &mut db,
        runtime::Request::Draft {
            employee: 1,
            objective: "Compare the two offers for ten units.".into(),
        },
        fixture_key,
    )
    .unwrap();
    assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 0);
    let job = Job {
        employee: 1,
        assignment: 1,
        inputs: [env.root.join("A.json"), env.root.join("B.json")],
        output: env.root.join("comparison-1.md"),
    };
    for (path, data) in job.inputs.iter().zip([A, B]) {
        fs::write(path, data).unwrap()
    }
    for (path, cap) in [
        (&job.inputs[0], "read"),
        (&job.inputs[1], "read"),
        (&job.output, "create"),
    ] {
        db.execute("INSERT INTO resource_grants(assignment_id,resource,capability,expires) VALUES(1,?,?,unixepoch()+600)",params![path.to_str(),cap]).unwrap();
    }
    (env, db, job)
}
fn response(text: &str) -> Reply {
    let body = json!({"choices":[{"message":{"content":text},"finish_reason":"stop"}],
    "usage":{"prompt_tokens":120,"completion_tokens":40}});
    Ok((200, Box::new(Cursor::new(body.to_string().into_bytes()))))
}
fn send(
    db: &Connection,
    job: &Job,
    p: Provider,
    stop: &AtomicBool,
    post: impl Fn(&Value) -> Reply,
) -> Result<()> {
    let transport = |provider, key: &str, bytes: &[u8], _: &Request| {
        assert_eq!(provider, p);
        assert_eq!(key, KEY);
        let data: Value = serde_json::from_slice(bytes).unwrap();
        assert!(!data.to_string().contains(KEY));
        assert!(!data.to_string().contains("PRIVATE_SENTINEL"));
        assert_eq!(data["model"], model(p).model);
        post(&data)
    };
    let adapter = direct::controlled(db, model(p), &transport);
    run(db, job, &adapter, pricing(p), stop, deadline())
}
static RUN: AtomicBool = AtomicBool::new(false);
fn state(db: &Connection) -> String {
    db.query_row("SELECT status FROM assignments WHERE id=1", [], |r| {
        r.get(0)
    })
    .unwrap()
}
fn inspect(root: &Path) -> String {
    let db =
        Connection::open_with_flags(root.join(COMPANY), OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    let counts:(i64,i64,i64)=db.query_row("SELECT (SELECT count(*) FROM api_attempts),(SELECT count(*) FROM artifacts),(SELECT count(*) FROM verification_results WHERE outcome='pass')",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap();
    let cost = scalar(
        &db,
        "SELECT coalesce(sum(cost_microusd),0) FROM usage_ledger",
    );
    let status = state(&db);
    if status == "review" {
        let report = fs::read(root.join("comparison-1.md")).unwrap();
        verify_artifact(&db, 1, &report).unwrap();
        assert_eq!(verify_artifact(&db, 1, b"changed"), Err(Error::Unverified));
        assert_eq!(verify_artifact(&db, 2, &report), Err(Error::Unverified));
        let text = String::from_utf8(report).unwrap();
        for field in [
            "$13.00",
            "$12.90",
            "Delivery: unknown",
            "review offer B",
            &digest(A.as_bytes()),
            &digest(B.as_bytes()),
        ] {
            assert!(text.contains(field))
        }
        assert!(!text.contains(KEY));
        assert_eq!(counts, (1, 1, 4));
        assert_eq!(cost, 200);
    }
    format!(
        "{status}: attempts={}, reports={}, checks={}, estimated micro-USD={cost}",
        counts.0, counts.1, counts.2
    )
}

#[test]
fn backend_demo_execution() {
    let (mut env, db, job) = setup(P, 0, "Product Analyst");
    println!("SIMULATED owner, quotes, vault, pricing and HTTP. REAL draft, grants, adapter, accounting, verification and report.");
    println!("Before  {}", inspect(&env.root));
    send(&db, &job, P, &RUN, |v| {
        assert!(v["messages"][0]["content"]
            .as_str()
            .unwrap()
            .contains("product sourcing"));
        println!(
            "Outgoing {} / {} with two scoped quotes",
            P.name(),
            v["model"]
        );
        response(GOOD)
    })
    .unwrap();
    assert_eq!(state(&db), "review");
    let after = inspect(&env.root);
    println!("After   {after}");
    println!("{}", fs::read_to_string(&job.output).unwrap());
    drop(db);
    let mut db = store::open(&env.root.join(COMPANY)).unwrap();
    runtime::recover(&mut db).unwrap();
    assert_eq!(
        runtime::run(&mut db, runtime::Request::List).unwrap()[0]["status"],
        "review"
    );
    assert_eq!(
        send(&db, &job, P, &RUN, |_| panic!("duplicate send")),
        Err(Error::Denied)
    );
    assert_eq!(after, inspect(&env.root));
    println!("Restart {after}. No replay.");
    if std::env::var("PF_KEEP_REVIEW").as_deref() == Ok("1") {
        env.keep = true;
        println!("Review folder: {}", env.root.display());
    }
}
#[test]
#[ignore = "read only, requires a saved demo folder"]
fn inspect_controlled_report() {
    let path = PathBuf::from(
        std::env::var("PF_REVIEW_DIR").expect("Set PF_REVIEW_DIR to the demo folder"),
    );
    let name = path
        .file_name()
        .unwrap()
        .to_str()
        .unwrap()
        .strip_prefix("pf-run-")
        .unwrap();
    assert!(name.len() == 32 && name.bytes().all(|c| c.is_ascii_hexdigit()));
    assert_eq!(
        path.canonicalize().unwrap().parent().unwrap(),
        std::env::temp_dir().canonicalize().unwrap()
    );
    println!("{}", inspect(&path));
}

#[test]
fn roles_and_fixed_routes() {
    let mut instructions = vec![];
    for (theme, role, expected) in [
        (15, "Buyer", "landed costs"),
        (12, "QA Engineer", "Independently verify"),
        (12, "Department Head", "Compare only supplied evidence"),
        (15, "Custom", "Compare only supplied evidence"),
    ] {
        let (_env, db, job) = setup(P, theme, role);
        let messages = RefCell::new(Value::Null);
        send(&db, &job, P, &RUN, |v| {
            *messages.borrow_mut() = v["messages"].clone();
            response(GOOD)
        })
        .unwrap();
        let messages = messages.into_inner();
        let system = messages[0]["content"].as_str().unwrap();
        assert!(system.contains(expected));
        let input: Value = serde_json::from_str(messages[1]["content"].as_str().unwrap()).unwrap();
        assert_eq!(input["role"], role);
        assert_eq!(input["A"]["quantity"], 10);
        println!("{} / {} -> {}", input["department"], role, expected);
        instructions.push(system.to_owned());
    }
    assert_ne!(instructions[0], instructions[1]);
    assert_eq!(instructions[2], instructions[3]);
    for p in [
        Provider::Anthropic,
        Provider::Meta,
        Provider::Google,
        Provider::Xai,
    ] {
        let (_env, db, job) = setup(p, 0, "Product Manager");
        send(&db, &job, p, &RUN, |_| response(GOOD)).unwrap();
        assert_eq!(state(&db), "review");
        println!("{} controlled report PASS", p.name());
    }
    let p = Provider::OpenRouter;
    let (_env, db, job) = setup(p, 0, "Product Manager");
    let gateway = openrouter::controlled(&db, model(p), "openai", |key, bytes, _| {
        let body: Value = serde_json::from_slice(bytes).unwrap();
        assert_eq!(key, KEY);
        assert_eq!(body["provider"]["allow_fallbacks"], false);
        assert_eq!(body["provider"]["only"], json!(["openai"]));
        assert_eq!(body["model"], "openai/demo");
        response(GOOD)
    })
    .unwrap();
    run(&db, &job, &gateway, pricing(p), &RUN, deadline()).unwrap();
    assert_eq!(state(&db), "review");
    println!("OpenRouter pinned controlled report PASS");
}

#[test]
fn permissions_and_budget_before_send() {
    let (env, db, mut job) = setup(P, 0, "Product Owner");
    let never = |_: &Value| -> Reply { panic!("unauthorized dispatch") };
    fs::write(env.root.join("private.json"), "PRIVATE_SENTINEL").unwrap();
    let first = job.inputs[0].clone();
    job.inputs[0] = env.root.join("private.json");
    assert_eq!(send(&db, &job, P, &RUN, never), Err(Error::Denied));
    job.inputs[0] = job.inputs[1].clone();
    assert_eq!(send(&db, &job, P, &RUN, never), Err(Error::Denied));
    job.inputs[0] = first;
    job.employee = 2;
    assert_eq!(send(&db, &job, P, &RUN, never), Err(Error::Denied));
    job.employee = 1;
    assert_eq!(
        send(&db, &job, Provider::Anthropic, &RUN, never),
        Err(Error::Denied)
    );
    let other = env.root.join("elsewhere.md");
    let allowed = std::mem::replace(&mut job.output, other.clone());
    assert_eq!(send(&db, &job, P, &RUN, never), Err(Error::Denied));
    assert!(!other.exists());
    job.output = allowed;
    db.execute(
        "UPDATE resource_grants SET expires=unixepoch() WHERE capability='create'",
        [],
    )
    .unwrap();
    assert_eq!(send(&db, &job, P, &RUN, never), Err(Error::Denied));
    db.execute("UPDATE resource_grants SET expires=unixepoch()+600", [])
        .unwrap();
    fs::write(&job.output, "preserve").unwrap();
    assert_eq!(send(&db, &job, P, &RUN, never), Err(Error::Output));
    assert_eq!(fs::read_to_string(&job.output).unwrap(), "preserve");
    fs::remove_file(&job.output).unwrap();
    assert_eq!(state(&db), "draft");
    assert_eq!(scalar(&db, "SELECT count(*) FROM execution_sessions"), 0);
    db.execute(
        "UPDATE runtime_settings SET company_limit_microusd=4607",
        [],
    )
    .unwrap();
    assert_eq!(
        send(&db, &job, P, &RUN, never),
        Err(Error::Accounting(accounting::Error::Budget))
    );
    assert_eq!(state(&db), "waiting");
    assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 0);
    assert!(!job.output.exists());
    println!(
        "PASS out-of-scope file, employee, route, expired grant, overwrite and over-budget denial"
    );
}
#[test]
fn input_boundaries_and_false_completion() {
    let (_env, db, job) = setup(P, 0, "Product Owner");
    for invalid in [
        "",
        "{",
        B,
        r#"{"quantity":0,"unit_usd_cents":1,"shipping_usd_cents":0}"#,
        r#"{"quantity":11,"unit_usd_cents":1,"shipping_usd_cents":0}"#,
        r#"{"quantity":10,"unit_usd_cents":1,"shipping_usd_cents":0,"tool":"PRIVATE_SENTINEL"}"#,
    ] {
        fs::write(&job.inputs[0], invalid).unwrap();
        assert_eq!(
            send(&db, &job, P, &RUN, |_| panic!("bad source dispatched")),
            Err(Error::Source)
        );
    }
    for length in [MAX_SOURCE - 1, MAX_SOURCE, MAX_SOURCE + 1] {
        fs::write(
            &job.inputs[0],
            format!("{A:width$}", width = length as usize),
        )
        .unwrap();
        assert_eq!(source(&job.inputs[0]).is_ok(), length <= MAX_SOURCE);
    }
    assert_eq!(
        send(&db, &job, P, &RUN, |_| panic!(
            "oversized source dispatched"
        )),
        Err(Error::Source)
    );
    assert_eq!(state(&db), "draft");
    for wrong in [
        GOOD.replace("1300", "1200"),
        GOOD.replace("null", "3"),
        GOOD.replace("\"B\"", "\"A\""),
        "malformed".into(),
        GOOD.replace("}", ",\"command\":\"PRIVATE_SENTINEL\"}"),
    ] {
        let (_env, db, job) = setup(P, 0, "Product Owner");
        assert_eq!(
            send(&db, &job, P, &RUN, |_| response(&wrong)),
            Err(Error::Unverified)
        );
        assert_eq!(state(&db), "failed");
        assert_eq!(scalar(&db, "SELECT count(*) FROM artifacts"), 0);
        assert_eq!(Ledger::open(&db).unwrap().balance().unwrap().spent, 200);
        assert!(!job.output.exists());
    }
    println!("PASS malformed, duplicate and 16 KiB boundary inputs. Invalid totals, dates, recommendations and extra fields blocked after accounting");
}
#[test]
fn revoke_change_and_disconnect_during_execution() {
    for mode in ["revoke", "modify", "disconnect", "collision", "db_failure"] {
        let (_env, db, job) = setup(P, 15, "Buyer");
        let outcome = send(&db, &job, P, &RUN, |_| {
            match mode{
                "revoke"=>db.execute_batch("UPDATE resource_grants SET revoked=unixepoch() WHERE capability='create'").unwrap(),
                "modify"=>fs::write(&job.inputs[1],B.replace("119","120")).unwrap(),
                "disconnect"=>db.execute_batch("UPDATE provider_connections SET enabled=0").unwrap(),
                "collision"=>fs::write(&job.output,"preserve").unwrap(),
                _=>db.execute_batch("CREATE TEMP TRIGGER reject_result BEFORE INSERT ON verification_results BEGIN SELECT RAISE(ABORT,'test'); END;").unwrap(),
            }
            response(GOOD)
        });
        assert_eq!(
            outcome,
            Err(match mode {
                "modify" => Error::Unverified,
                "collision" => Error::Output,
                "db_failure" => Error::Storage,
                _ => Error::Denied,
            })
        );
        assert_eq!(
            state(&db),
            if mode == "disconnect" {
                "waiting"
            } else {
                "failed"
            }
        );
        if mode == "collision" {
            assert_eq!(fs::read_to_string(&job.output).unwrap(), "preserve")
        } else {
            assert!(!job.output.exists())
        }
        assert_eq!(scalar(&db, "SELECT count(*) FROM artifacts"), 0);
        assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 1);
        assert_eq!(Ledger::open(&db).unwrap().balance().unwrap().spent, 200);
    }
    println!("PASS grant revocation, edited evidence, file collision, storage failure and disconnect without fallback");
}
#[test]
fn stopping_and_recovery() {
    let (env, db, job) = setup(P, 12, "QA Engineer");
    let stop = AtomicBool::new(true);
    assert_eq!(
        send(&db, &job, P, &stop, |_| panic!()),
        Err(Error::Cancelled)
    );
    stop.store(false, Ordering::Release);
    let adapter = direct::controlled(&db, model(P), &|_, _, _, _| panic!());
    assert_eq!(
        run(&db, &job, &adapter, pricing(P), &stop, Instant::now()),
        Err(Error::Timeout)
    );
    assert_eq!(state(&db), "draft");
    assert_eq!(
        send(&db, &job, P, &stop, |_| {
            stop.store(true, Ordering::Release);
            response(GOOD)
        }),
        Err(Error::Accounting(accounting::Error::Provider(
            Failure::Uncertain
        )))
    );
    assert_eq!(state(&db), "interrupted");
    assert!(!job.output.exists());
    drop(db);
    let mut db = store::open(&env.root.join(COMPANY)).unwrap();
    runtime::recover(&mut db).unwrap();
    let balance = Ledger::open(&db).unwrap().balance().unwrap();
    assert_eq!(balance.pending, 4608);
    assert_eq!(send(&db, &job, P, &RUN, |_| panic!()), Err(Error::Denied));
    assert_eq!(scalar(&db, "SELECT count(*) FROM api_attempts"), 1);
    println!("PASS pre-send stop, deadline and in-flight interruption, pending {} micro-USD after restart",balance.pending);
}
#[test]
fn duplicate_start_burst() {
    let (env, db, job) = setup(P, 15, "Buyer");
    let barrier = Arc::new(Barrier::new(8));
    let count = AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..8 {
            let conn = Connection::open(env.root.join(COMPANY)).unwrap();
            let gate = barrier.clone();
            let calls = &count;
            let job = &job;
            scope.spawn(move || {
                gate.wait();
                for _ in 0..8 {
                    let result = send(&conn, job, P, &RUN, |_| {
                        calls.fetch_add(1, Ordering::SeqCst);
                        response(GOOD)
                    });
                    assert!(matches!(result, Ok(()) | Err(Error::Denied)), "{result:?}");
                }
            });
        }
    });
    assert_eq!(count.load(Ordering::SeqCst), 1);
    assert_eq!(state(&db), "review");
    assert_eq!(scalar(&db, "SELECT count(*) FROM execution_sessions"), 1);
    println!("PASS 64 starts on 8 connections -> {}", inspect(&env.root));
    db.execute(
        "INSERT INTO assignments(employee_id,objective) VALUES(1,'Second comparison')",
        [],
    )
    .unwrap();
    let next = Job {
        assignment: 2,
        output: env.root.join("comparison-2.md"),
        ..job
    };
    db.execute(
        "INSERT INTO resource_grants(assignment_id,resource,capability,expires)
        SELECT 2,resource,capability,expires FROM resource_grants WHERE capability='read'",
        [],
    )
    .unwrap();
    db.execute("INSERT INTO resource_grants(assignment_id,resource,capability,expires) VALUES(2,?,'create',unixepoch()+600)",[next.output.to_str()]).unwrap();
    send(&db, &next, P, &RUN, |_| response(GOOD)).unwrap();
    assert_eq!(scalar(&db, "SELECT count(*) FROM artifacts"), 2);
    println!("PASS follow-up comparison succeeded after contention");
}

#[test]
fn isolation_and_missing_usage() {
    let (_first, db, job) = setup(P, 0, "Product Analyst");
    let (_second, other, _other_job) = setup(P, 0, "Product Analyst");
    assert_eq!(
        send(&other, &job, P, &RUN, |_| panic!("cross-company dispatch")),
        Err(Error::Denied)
    );
    assert_eq!(state(&other), "draft");
    assert_eq!(scalar(&other, "SELECT count(*) FROM api_requests"), 0);
    send(&db, &job, P, &RUN, |_| {
        let payload = json!({"choices":[{"message":{"content":GOOD},"finish_reason":"stop"}]});
        Ok((200, Box::new(Cursor::new(payload.to_string().into_bytes()))))
    })
    .unwrap();
    assert_eq!(state(&db), "review");
    assert_eq!(
        scalar(
            &db,
            "SELECT count(*) FROM execution_events WHERE kind='report_ready_charge_pending'"
        ),
        1
    );
    assert_eq!(
        scalar(
            &db,
            "SELECT count(*) FROM usage_ledger WHERE cost_microusd IS NULL"
        ),
        1
    );
    assert_eq!(Ledger::open(&db).unwrap().balance().unwrap().pending, 4608);
    for path in [
        _first.root.join(COMPANY),
        _first.root.join("development.db"),
        job.output,
    ] {
        let content = fs::read(path).unwrap();
        assert!(!content.windows(KEY.len()).any(|w| w == KEY.as_bytes()));
    }
    println!("PASS wrong company blocked, credential absent, valid report with pending charge explicitly recorded");
}
