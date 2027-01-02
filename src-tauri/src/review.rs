//! Debug-only desktop fixture. This app has no account, provider, payment or tool commands.
use crate::{
    accounting::{Ledger, Quote},
    auth::Session,
    chat::{
        self,
        dispatch::{self, Scope},
    },
    companies::State,
    inference::{Backend, Failure, Profile, Request},
    providers::{direct, Provider},
    store,
};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs,
    io::{Cursor, Read},
    path::PathBuf,
    sync::atomic::AtomicBool,
    thread,
    time::{Duration, Instant},
};
#[cfg(not(test))]
use tauri::ipc::Channel;

pub struct Workspace(PathBuf);
impl Drop for Workspace {
    fn drop(&mut self) {
        // Only this newly created private review directory is owned by the fixture.
        if fs::remove_dir_all(&self.0).is_err() {
            eprintln!("Temporary chat review files could not be removed");
        }
    }
}
pub fn setup() -> Result<(Workspace, State, Session), Box<dyn std::error::Error>> {
    let path = std::env::temp_dir().join(format!("pf-chat-review-{}", crate::auth::token()?));
    fs::create_dir(&path)?;
    let workspace = Workspace(path);
    let root = &workspace.0;
    fs::create_dir(root.join("companies"))?;
    let (state, _) = State::open(root.clone())?;
    let login = Session::fixture_owner(1);
    let id = crate::auth::token()?;
    state.accounts.lock().map_err(|_|"storage")?.execute_batch("INSERT INTO local_owner(id,username,password_hash,recovery_hash,device_id) VALUES(1,'review','-','-','-');")?;
    state
        .accounts
        .lock()
        .map_err(|_| "storage")?
        .execute("INSERT INTO companies VALUES(?,1)", [&id])?;
    let db = store::open_with_defaults(&root.join("companies").join(format!("{id}.db")), true)?;
    Ledger::initialize(&db).map_err(|_| "ledger")?;
    db.execute_batch(r#"UPDATE office SET name='Review';
        INSERT INTO provider_connections(id,alias,provider,enabled,health,vault_ref,catalog)
        VALUES(1,'openai','openai',1,'verified','fixture','[{"id":"demo","maxOutput":2048}]');
        INSERT INTO model_profiles(connection_id,model) VALUES(1,'demo');
        INSERT INTO employee(name,role,look,team,seat) VALUES('Minji','Team Lead',2,1,0),('Alex','Researcher',3,3,0);
        INSERT INTO employee_models VALUES(1,1),(2,1);"#)?;
    drop(db);
    state.fixture_open(&login, id)?;
    Ok((workspace, state, login))
}

#[cfg(not(test))]
#[tauri::command]
pub fn chat_review_mode() -> bool {
    true
}

#[cfg(not(test))]
#[tauri::command]
pub fn review_office(
    action: store::Action,
    state: tauri::State<State>,
) -> Result<Value, &'static str> {
    snapshot(action, &state)
}

fn snapshot(action: store::Action, state: &State) -> Result<Value, &'static str> {
    if !matches!(action, store::Action::Load | store::Action::Settings { .. }) {
        return Err("reviewOnly");
    }
    let db = state.active()?;
    let mut db = db.lock().map_err(|_| "storage")?;
    let mut view = store::run(&mut db, action)?;
    for person in view["people"].as_array_mut().ok_or("storage")? {
        person["assignment"]["connected"] = json!(true);
    }
    Ok(view)
}

#[derive(Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "camelCase")]
enum Scenario {
    Normal,
    Slow,
    Streaming,
    Long,
    Network,
    Rate,
    Budget,
    Disconnected,
    Interrupted,
    InvalidKey,
    Credit,
    Retired,
    Disabled,
    BeforeDispatch,
    Late,
    MissingUsage,
    WorkerLoss,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Send {
    employee: i64,
    key: String,
    text: String,
    files: Vec<chat::File>,
    text_only: bool,
    scenario: Scenario,
    steer_from: Option<String>,
}
#[derive(Serialize, Clone)]
pub struct Progress {
    key: String,
    employee: i64,
    delta: String,
}
fn pause(ms: u64) {
    if !cfg!(test) {
        thread::sleep(Duration::from_millis(ms));
    }
}
fn reply_chunks(ko: bool) -> [&'static str; 4] {
    if ko {
        [
            "모의 응답입니다. ",
            "목표와 제약 조건을 먼저 확인하고 ",
            "가능한 방법과 위험을 비교해 보세요. ",
            "작업을 시작하거나 외부에 요청하지 않았습니다.",
        ]
    } else {
        [
            "This is a simulated reply. ",
            "Start with your goal and constraints, ",
            "then compare the options and risks. ",
            "No task was started or external action taken.",
        ]
    }
}

fn resume(
    state: &State,
    login: &Session,
    employee: i64,
    key: &str,
    mut emit: impl FnMut(&str),
) -> Result<(), &'static str> {
    let scope = Scope::open(state, login).map_err(|_| "company")?;
    let db = &scope.db;
    let h = chat::turns::thread(db, employee)?;
    let (turn, ko): (i64, bool) = db
        .query_row(
            "SELECT t.id,json_extract(s.checkpoint,'$.reviewKo') FROM conversation_turns t
         JOIN execution_sessions s ON s.turn_id=t.id
         WHERE t.thread_id=? AND t.client_key=? AND s.status='failed'
           AND t.id=(SELECT max(id) FROM conversation_turns WHERE thread_id=t.thread_id)",
            rusqlite::params![h, key],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|_| "invalid")?;
    let chunks = reply_chunks(ko);
    for chunk in &chunks[2..] {
        pause(310);
        emit(chunk);
    }
    // Only complete the scripted fixture. Never replay a provider request.
    let tx = db.unchecked_transaction().map_err(|_| "storage")?;
    if tx.execute("UPDATE execution_sessions SET status='completed',ended=unixepoch()
        WHERE turn_id=? AND status='failed' AND turn_id=(SELECT max(id) FROM conversation_turns WHERE thread_id=?)",
        rusqlite::params![turn,h]).map_err(|_|"storage")? != 1 {return Err("invalid");}
    tx.execute(
        "INSERT INTO message(recipient,body) VALUES(?,?)",
        rusqlite::params![format!("person:{employee}"), chunks.concat()],
    )
    .map_err(|_| "storage")?;
    tx.execute(
        "INSERT INTO conversation_messages(message_id,turn_id,speaker) VALUES(?,?,'employee')",
        rusqlite::params![tx.last_insert_rowid(), turn],
    )
    .map_err(|_| "storage")?;
    tx.commit().map_err(|_| "storage")
}

#[cfg(not(test))]
#[tauri::command]
pub async fn review_continue(
    state: tauri::State<'_, State>,
    session: tauri::State<'_, Session>,
    employee: i64,
    key: String,
    progress: Channel<Progress>,
) -> Result<(), &'static str> {
    let state = state.inner().clone();
    let login = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        resume(&state, &login, employee, &key, |delta| {
            let _ = progress.send(Progress {
                employee,
                key: key.clone(),
                delta: delta.into(),
            });
        })
    })
    .await
    .map_err(|_| "worker")?
}

// Wake scripted delays only on a stop request. SQLite decides which turn may publish.
static WAKE: std::sync::Condvar = std::sync::Condvar::new();
static GATE: std::sync::Mutex<()> = std::sync::Mutex::new(());

fn stop_turn(
    state: &State,
    login: &Session,
    employee: i64,
    key: &str,
    steer: bool,
) -> Result<(), &'static str> {
    let scope = Scope::open(state, login).map_err(|_| "company")?;
    let h = chat::turns::thread(&scope.db, employee)?;
    let changed=scope.db.execute("UPDATE execution_sessions SET status=?,ended=unixepoch(),checkpoint=json_set(checkpoint,'$.steered',?)
        WHERE turn_id=(SELECT id FROM conversation_turns WHERE thread_id=? AND client_key=?)
        AND (status='running' OR (status='failed' AND json_extract(checkpoint,'$.reviewKo') IS NOT NULL))",
        rusqlite::params![if steer {"interrupted"} else {"cancelled"},steer,h,key]).map_err(|_|"storage")?;
    if changed == 1 {
        let _guard = GATE.lock().map_err(|_| "storage")?;
        WAKE.notify_all();
        Ok(())
    } else {
        Err("invalid")
    }
}

#[cfg(not(test))]
#[tauri::command]
pub fn review_stop(
    state: tauri::State<'_, State>,
    session: tauri::State<'_, Session>,
    employee: i64,
    key: String,
    steer: bool,
) -> Result<(), &'static str> {
    stop_turn(&state, &session, employee, &key, steer)
}

fn run(
    state: &State,
    login: &Session,
    input: Send,
    mut emit: impl FnMut(Progress),
) -> Result<(), &'static str> {
    use Scenario::*;
    if !input.files.is_empty() && !input.text_only {
        return Err("localOnly");
    }
    let scenario = input.scenario;
    match scenario {
        Disconnected => return Err("disconnected"),
        InvalidKey => return Err("invalidKey"),
        Credit => return Err("credit"),
        Retired => return Err("retired"),
        Disabled => return Err("disabled"),
        Network => {
            pause(450);
            return Err("network");
        }
        _ => {}
    }
    let scope = Scope::open(state, login).map_err(|_| "company")?;
    let h = chat::turns::thread(&scope.db, input.employee)?;
    let ko = scope
        .db
        .query_row("SELECT language='ko' FROM office", [], |r| {
            r.get::<_, bool>(0)
        })
        .map_err(|_| "storage")?;
    let profile = Profile {
        backend: Backend::Hosted(Provider::OpenAI),
        connection_id: 1,
        model: "demo",
        effort: None,
    };
    let quote = Quote {
        profile,
        input_bound: 32768,
        input_rate: 1_000_000,
        output_rate: 2_000_000,
        fixed_fee: if scenario == Budget { 25_000_001 } else { 0 },
    };
    let steering = input.steer_from.is_some();
    let stream = steering || matches!(scenario, Streaming | Interrupted | WorkerLoss);
    let interrupt = !steering && scenario == Interrupted;
    let stopped = || {
        scope.db.query_row("SELECT status IN ('interrupted','cancelled') FROM execution_sessions
                WHERE turn_id=(SELECT id FROM conversation_turns WHERE thread_id=? AND client_key=?)",
                rusqlite::params![h,input.key],|r|r.get::<_,bool>(0)).unwrap_or(false)
    };
    let wait = |ms: u64| {
        if !cfg!(test) {
            let guard = GATE.lock().unwrap_or_else(|e| e.into_inner());
            let _delay = WAKE.wait_timeout_while(guard, Duration::from_millis(ms), |_| !stopped());
        }
        !stopped()
    };
    let transport = |_: Provider, _: &str, _: &[u8], req: &Request| {
        if scenario == Late {
            pause(3200);
        }
        wait(if !steering && scenario == Slow {
            4200
        } else {
            460
        });
        if scenario == Rate {
            return Err(Failure::Limited);
        }
        let revised;
        let chunks = if steering {
            let mut goals: Vec<_> = req
                .messages
                .iter()
                .rev()
                .take_while(|m| matches!(m.role, crate::inference::Role::User))
                .map(|m| m.text)
                .collect();
            goals.reverse();
            let update = goals.pop().ok_or(Failure::Invalid)?;
            revised = goals.join("\n");
            if ko {
                [
                    "기존 요청에 다음 내용을 반영하겠습니다.\n",
                    revised.as_str(),
                    "\n추가 지시: ",
                    update,
                ]
            } else {
                [
                    "I’ll revise the response using both instructions.\n",
                    revised.as_str(),
                    "\nLatest instruction: ",
                    update,
                ]
            }
        } else {
            reply_chunks(ko)
        };
        let usage = if scenario == MissingUsage {
            json!({})
        } else {
            json!({"prompt_tokens":120,"completion_tokens":if scenario==Long {720}else{48}})
        };
        let data = if stream {
            let mut data = String::new();
            for chunk in chunks.iter().take(if interrupt { 2 } else { 4 }) {
                data.push_str(&format!(
                    "data: {}\n\n",
                    json!({"choices":[{"delta":{"content":chunk}}]})
                ));
            }
            let finish = if interrupt { "length" } else { "stop" };
            data.push_str(&format!(
                "data: {}\n\ndata: [DONE]\n\n",
                json!({"choices":[{"delta":{},"finish_reason":finish}],"usage":usage})
            ));
            data
        } else {
            let text = if scenario == Long {
                (1..=12)
                    .map(|n| format!("{n}. {}", chunks.concat()))
                    .collect::<Vec<_>>()
                    .join("\n\n")
            } else {
                chunks.concat()
            };
            json!({"choices":[{"message":{"content":text},"finish_reason":"stop"}],"usage":usage})
                .to_string()
        };
        Ok((
            200,
            Box::new(Cursor::new(data.into_bytes())) as Box<dyn Read>,
        ))
    };
    let connector = direct::controlled(&scope.db, profile, &transport);
    let progress = &mut |s: &str| {
        if !s.is_empty() && !wait(310) {
            return;
        }
        emit(Progress {
            key: input.key.clone(),
            employee: input.employee,
            delta: s.to_owned(),
        });
        // Acknowledge the durable owner turn immediately. Another update during
        // this window invalidates the running session before any reservation.
        if scenario == WorkerLoss && !s.is_empty() {
            let _=scope.db.execute("UPDATE execution_sessions SET status='interrupted',ended=unixepoch()
                WHERE status='running' AND turn_id=(SELECT id FROM conversation_turns WHERE thread_id=? AND client_key=?)",
                rusqlite::params![h,input.key]);
        }
        if scenario == BeforeDispatch && s.is_empty() && !steering {
            wait(3200);
        } else if steering && s.is_empty() {
            wait(650);
        }
    };
    let result = dispatch::send(
        &scope,
        dispatch::Input {
            thread: &h,
            key: &input.key,
            text: &input.text,
            files: input.files,
            // Drain the scripted receipt to settle simulated usage. The status guard prevents publishing stopped replies.
            stop: &AtomicBool::new(false),
            steer_from: input.steer_from.as_deref(),
            live: None,
            trial_cap: None,
            stream,
            progress,
            deadline: Instant::now() + Duration::from_secs(30),
        },
        &connector,
        quote,
        |_, _| Ok("synthetic-test-secret".into()),
    );
    if result.is_err() && stopped() {
        return Err("stopped");
    }
    match result {
        Ok(_) => Ok(()),
        Err(dispatch::Error::Blocked(code)) => Err(code),
        Err(dispatch::Error::Accounting(crate::accounting::Error::Budget)) => Err("budget"),
        Err(dispatch::Error::Accounting(crate::accounting::Error::Provider(Failure::Limited))) => {
            Err("rate")
        }
        Err(dispatch::Error::Incomplete) if scenario == Interrupted => {
            scope.db.execute("UPDATE execution_sessions SET checkpoint=json_set(coalesce(checkpoint,'{}'),'$.reviewKo',?)
                WHERE status='failed' AND turn_id=(SELECT id FROM conversation_turns WHERE thread_id=? AND client_key=?)",
                rusqlite::params![ko,h,input.key]).map_err(|_|"storage")?;
            Err("interrupted")
        }
        _ => Err("storage"),
    }
}

#[cfg(not(test))]
#[tauri::command]
pub async fn review_send(
    input: Send,
    progress: Channel<Progress>,
    state: tauri::State<'_, State>,
    session: tauri::State<'_, Session>,
) -> Result<(), &'static str> {
    let state = state.inner().clone();
    let login = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        run(&state, &login, input, |p| {
            let _ = progress.send(p);
        })
    })
    .await
    .map_err(|_| "worker")?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::chat::Request as History;
    fn input(scenario: Scenario, key: &str) -> Send {
        Send {
            employee: 1,
            key: key.into(),
            text: "hello".into(),
            files: vec![],
            text_only: false,
            steer_from: None,
            scenario,
        }
    }
    #[test]
    fn desktop_scenarios() {
        use Scenario::*;
        let (workspace, state, login) = setup().unwrap();
        let path = workspace.0.clone();
        let view = snapshot(store::Action::Load, &state).unwrap();
        assert_eq!(view["people"].as_array().unwrap().len(), 2);
        assert_eq!(view["people"][0]["assignment"]["connected"], true);
        assert_eq!(view["people"][0]["assignment"]["model"], "demo");
        assert!(!view.to_string().contains("synthetic-test-secret"));
        let active = state.active().unwrap();
        let read = || {
            chat::run(
                &mut active.lock().unwrap(),
                History::Read {
                    recipient: "person:1".into(),
                    before: None,
                },
            )
            .unwrap()
        };
        assert!(read().as_array().unwrap().is_empty());
        for (i, s) in [Normal, Slow, Streaming, Long].into_iter().enumerate() {
            let k = format!("k{i}");
            let mut events = vec![];
            run(&state, &login, input(s, &k), |p| events.push(p)).unwrap();
            assert_eq!(events.len(), if s == Streaming { 5 } else { 1 });
            assert!(events.iter().all(|e| e.key == k && e.employee == 1));
            run(&state, &login, input(s, &k), |_| panic!("duplicate")).unwrap();
            let rows = read();
            assert_eq!(rows[2 * i]["speaker"], "owner");
            assert_eq!(rows[2 * i + 1]["speaker"], "employee");
            assert_eq!(rows[2 * i + 1]["status"], "completed");
            if s == Streaming {
                assert_eq!(
                    events.into_iter().map(|e| e.delta).collect::<String>(),
                    rows[2 * i + 1]["body"]
                );
            }
            println!("{s:?} -> one linked reply");
        }
        for (s, reason) in [
            (Disconnected, "disconnected"),
            (Network, "network"),
            (Disabled, "disabled"),
            (Credit, "credit"),
            (InvalidKey, "invalidKey"),
            (Retired, "retired"),
            (Budget, "budget"),
            (Rate, "rate"),
            (Interrupted, "interrupted"),
        ] {
            assert_eq!(run(&state, &login, input(s, reason), |_| {}), Err(reason));
            println!("{s:?} -> {reason}, no completed reply");
        }
        let rows = read();
        assert_eq!(
            rows.as_array()
                .unwrap()
                .iter()
                .filter(|r| r["speaker"] == "employee")
                .count(),
            4
        );
        assert_eq!(rows.as_array().unwrap().len(), 11);
        assert_eq!(
            active
                .lock()
                .unwrap()
                .query_row("SELECT count(*) FROM api_attempts", [], |r| r
                    .get::<_, i64>(0))
                .unwrap(),
            6
        );
        drop(active);
        drop(state);
        drop(workspace);
        assert!(!path.exists());
        println!("4 replies, 6 simulated attempts, disposable database removed");
    }
    #[test]
    fn switch_company_mid_stream() {
        let (workspace, state, login) = setup().unwrap();
        let id = crate::auth::token().unwrap();
        let other = store::open_with_defaults(
            &workspace.0.join("companies").join(format!("{id}.db")),
            true,
        )
        .unwrap();
        state
            .accounts
            .lock()
            .unwrap()
            .execute("INSERT INTO companies VALUES(?,1)", [&id])
            .unwrap();
        let previous = state.active().unwrap();
        let mut switched = false;
        let result = run(&state, &login, input(Scenario::Streaming, "switch"), |p| {
            if !p.delta.is_empty() {
                assert!(!switched);
                state.fixture_open(&login, id.clone()).unwrap();
                switched = true;
            }
        });
        assert!(switched && result.is_err());
        assert_eq!(
            other
                .query_row("SELECT count(*) FROM message", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            0
        );
        let old = previous.lock().unwrap();
        assert_eq!(
            old.query_row("SELECT status FROM execution_sessions", [], |r| r
                .get::<_, String>(0))
                .unwrap(),
            "interrupted"
        );
        assert_eq!(
            old.query_row(
                "SELECT count(*) FROM conversation_messages WHERE speaker='employee'",
                [],
                |r| r.get::<_, i64>(0)
            )
            .unwrap(),
            0
        );
        println!(
            "Company change blocked late chunks and saved no employee reply in either database"
        );
    }
    #[test]
    fn recovery_demo() {
        let (_workspace, state, login) = setup().unwrap();
        let key = state
            .accounts
            .lock()
            .unwrap()
            .query_row("SELECT id FROM companies", [], |r| r.get::<_, String>(0))
            .unwrap();
        let drafts = |req| chat::run(&mut state.active().unwrap().lock().unwrap(), req);
        let scope = drafts(History::Drafts).unwrap()["scope"]
            .as_str()
            .unwrap()
            .to_owned();
        let save = || History::Draft {
            scope: scope.clone(),
            recipient: "sidebar:person:1".into(),
            body: "next question".into(),
        };
        drafts(save()).unwrap();
        let attempts = || {
            state
                .active()
                .unwrap()
                .lock()
                .unwrap()
                .query_row("SELECT count(*) FROM api_attempts", [], |r| {
                    r.get::<_, i64>(0)
                })
                .unwrap()
        };
        assert_eq!(
            run(
                &state,
                &login,
                input(Scenario::BeforeDispatch, "first"),
                |_| stop_turn(&state, &login, 1, "first", false).unwrap()
            ),
            Err("stopped")
        );
        assert_eq!(attempts(), 0);
        assert_eq!(
            run(&state, &login, input(Scenario::WorkerLoss, "lost"), |_| {}),
            Err("stopped")
        );
        state.close().unwrap();
        state.fixture_open(&login, key).unwrap();
        assert_eq!(
            drafts(History::Drafts).unwrap()["drafts"]["sidebar:person:1"],
            "next question"
        );
        assert_eq!(drafts(save()), Err("invalid"));
        let history = || {
            drafts(History::Read {
                recipient: "person:1".into(),
                before: None,
            })
            .unwrap()
        };
        assert_eq!(history()[1]["partial"], reply_chunks(false)[0]);
        assert_eq!(history()[1]["status"], "interrupted");
        assert_eq!(attempts(), 1);
        run(
            &state,
            &login,
            input(Scenario::MissingUsage, "unknown"),
            |_| {},
        )
        .unwrap();
        assert_eq!(history()[2]["uncertain"], true);
        run(
            &state,
            &login,
            input(Scenario::Normal, "independent"),
            |_| {},
        )
        .unwrap();
        assert_eq!(attempts(), 3);
        println!("Stop before dispatch: 0 attempts. Reopen: draft and partial retained, stale scope rejected, no replay. Missing receipt: pending exposure preserved.");
    }
    #[test]
    fn burst_collapses_before_dispatch() {
        let (_workspace, state, login) = setup().unwrap();
        let mut prior = None;
        for i in 0..8 {
            let key = format!("burst-{i}");
            let mut req = input(Scenario::Streaming, &key);
            req.text = format!("instruction {i}");
            req.steer_from = prior;
            let mut text = String::new();
            let result = run(&state, &login, req, |p| {
                if i < 7 {
                    stop_turn(&state, &login, 1, &key, true).unwrap();
                } else {
                    text.push_str(&p.delta);
                }
            });
            if i < 7 {
                assert_eq!(result, Err("stopped"));
            } else {
                result.unwrap();
                for n in 0..8 {
                    assert!(text.contains(&format!("instruction {n}")));
                }
            }
            prior = Some(key);
        }
        let db = state.active().unwrap();
        let counts: (i64, i64) = db
            .lock()
            .unwrap()
            .query_row(
                "SELECT count(*),(SELECT count(*) FROM api_attempts) FROM conversation_turns",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(counts, (8, 1));
        println!("8 durable instructions, one simulated dispatch");
    }
    #[test]
    fn steering_and_stop() {
        let (_workspace, state, login) = setup().unwrap();
        let mut original = input(Scenario::Streaming, "first");
        original.text = "Compare editors".into();
        let mut seen = false;
        assert_eq!(
            run(&state, &login, original, |p| {
                if !p.delta.is_empty() {
                    assert!(!seen);
                    seen = true;
                    assert!(stop_turn(&state, &login, 2, "first", true).is_err());
                    stop_turn(&state, &login, 1, "first", true).unwrap();
                }
            }),
            Err("stopped")
        );
        assert!(seen);
        let mut next = input(Scenario::Interrupted, "second");
        next.steer_from = Some("first".into());
        next.text = "Include pricing".into();
        let mut output = String::new();
        run(&state, &login, next, |p| output.push_str(&p.delta)).unwrap();
        assert!(
            output.contains("Compare editors") && output.contains("Include pricing"),
            "{output}"
        );
        let mut stale = input(Scenario::Normal, "stale");
        stale.steer_from = Some("first".into());
        assert_eq!(run(&state, &login, stale, |_| panic!()), Err("invalid"));
        assert_eq!(
            run(&state, &login, input(Scenario::Slow, "third"), |_| {
                stop_turn(&state, &login, 1, "third", false).unwrap()
            }),
            Err("stopped")
        );
        let active = state.active().unwrap();
        let db = active.lock().unwrap();
        let (n,body):(i64,String)=db.query_row("SELECT count(*),body FROM conversation_messages JOIN message ON message.id=message_id WHERE speaker='employee'",[],|r|Ok((r.get(0)?,r.get(1)?))).unwrap();
        assert_eq!(n, 1);
        assert_eq!(output, body);
        println!(
            "Two scoped instructions -> {output}\nStop and stale follow-up produced no extra reply"
        );
    }
    #[test]
    fn repeated_steering_is_bounded() {
        let (_workspace, state, login) = setup().unwrap();
        let mut prior = None;
        for n in 0..5 {
            let key = format!("chain-{n}");
            let mut request = input(Scenario::Streaming, &key);
            request.text = "a".repeat(8000);
            request.steer_from = prior;
            let result = run(&state, &login, request, |p| {
                if !p.delta.is_empty() {
                    stop_turn(&state, &login, 1, &key, true).unwrap();
                }
            });
            if result == Err("context") {
                assert!(n >= 2);
                let active = state.active().unwrap();
                let count: i64 = active
                    .lock()
                    .unwrap()
                    .query_row("SELECT count(*) FROM conversation_turns", [], |row| {
                        row.get(0)
                    })
                    .unwrap();
                assert_eq!(count, n);
                println!(
                    "Context refused after {n} long instructions without saving an extra turn"
                );
                return;
            }
            assert_eq!(result, Err("stopped"));
            prior = Some(key);
        }
        panic!("Expected a bounded context");
    }
    #[test]
    fn resume_once() {
        let (_workspace, state, login) = setup().unwrap();
        let mut text = String::new();
        assert_eq!(
            run(&state, &login, input(Scenario::Interrupted, "pause"), |p| {
                text.push_str(&p.delta)
            }),
            Err("interrupted")
        );
        assert!(resume(&state, &login, 2, "pause", |_| panic!()).is_err());
        resume(&state, &login, 1, "pause", |s| text.push_str(s)).unwrap();
        assert_eq!(text, reply_chunks(false).concat());
        assert!(resume(&state, &login, 1, "pause", |_| panic!()).is_err());
        let db = state.active().unwrap();
        let db = db.lock().unwrap();
        let counts: (i64, i64) = db
            .query_row(
                "SELECT count(*),(SELECT count(*) FROM api_attempts) FROM conversation_messages",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(counts, (2, 1));
        println!("One owner message, one continued reply, one simulated attempt");
    }
    #[test]
    fn materials_local_and_atomic() {
        let (_workspace, state, login) = setup().unwrap();
        let mut msg = input(Scenario::Normal, "test");
        msg.files =
            serde_json::from_value(json!([{"name":"local.webm","voice":true,"data":"QUJD"}]))
                .unwrap();
        assert_eq!(run(&state, &login, msg, |_| {}), Err("localOnly"));
        let mut msg = input(Scenario::Normal, "test");
        msg.text_only = true;
        msg.files =
            serde_json::from_value(json!([{"name":"../bad","voice":true,"data":"QUJD"}])).unwrap();
        assert_eq!(run(&state, &login, msg, |_| {}), Err("invalid"));
        let mut msg = input(Scenario::Normal, "test");
        msg.text_only = true;
        msg.files =
            serde_json::from_value(json!([{"name":"local.webm","voice":true,"data":"QUJD"}]))
                .unwrap();
        run(&state, &login, msg, |_| {}).unwrap();
        let active = state.active().unwrap();
        let mut db = active.lock().unwrap();
        let rows = chat::run(
            &mut db,
            History::Read {
                recipient: "person:1".into(),
                before: None,
            },
        )
        .unwrap();
        assert_eq!(rows.as_array().unwrap().len(), 2);
        assert_eq!(rows[0]["files"][0]["size"], 3);
        assert_eq!(rows[1]["files"], json!([]));
        assert_eq!(
            db.query_row("SELECT count(*) FROM conversation_turns", [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            1
        );
    }
}
