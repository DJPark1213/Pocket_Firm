// Fixed trial and separately authorized normal chat share pricing and ledger checks.
use crate::{
    accounting::{Ledger, Quote},
    auth::{self, Session},
    chat::{
        dispatch::{self, Scope},
        turns,
    },
    companies::State,
    inference::{Backend, Profile},
    providers::{self, direct, employee, Provider},
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    sync::atomic::AtomicBool,
    time::{Duration, Instant},
};

type Result<T> = std::result::Result<T, &'static str>;
type Read = fn(Provider, &str) -> Result<String>;
fn storage(_: rusqlite::Error) -> &'static str {
    "storage"
}
const OUTPUT: u32 = 256;
const INPUT: u64 = 4096;
fn enabled() -> bool {
    cfg!(all(windows, debug_assertions))
        && std::env::var("POCKET_FIRM_LIVE_TRIAL").as_deref() == Ok("1")
}
const PROMPTS: [&str; 2] = [
    "Reply with exactly: Pocket Firm ready.",
    "What is 12 plus 7? Answer with the number only.",
];
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Action {
    Initialize,
    Preview {
        employee: i64,
        prompt: usize,
        cap: i64,
    },
    Approve {
        token: String,
    },
    Stop {
        token: String,
    },
}

// Install once. A missing half of this pair always blocks admission.
fn installation(state: &State, db: &Connection, create: bool) -> Result<()> {
    let accounts = state.accounts.lock().map_err(|_| "storage")?;
    let path = std::path::Path::new(accounts.path().ok_or("storage")?)
        .parent()
        .ok_or("storage")?
        .join("development.db");
    let known = accounts
        .table_exists(None, "spending_identity")
        .map_err(storage)?;
    let exists = path.try_exists().map_err(|_| "ledger")?;
    if !known && !exists {
        if !create {
            return Err("setup");
        }
        let directory = path.parent().ok_or("ledger")?.join("companies");
        for file in std::fs::read_dir(directory).map_err(|_| "ledger")? {
            let file = file.map_err(|_| "ledger")?.path();
            if file.extension().and_then(|s| s.to_str()) != Some("db") {
                continue;
            }
            let existing =
                Connection::open_with_flags(file, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
                    .map_err(|_| "ledger")?;
            if existing
                .table_exists(None, "api_attempts")
                .map_err(storage)?
                && existing
                    .query_row("SELECT EXISTS(SELECT 1 FROM api_attempts)", [], |r| {
                        r.get::<_, bool>(0)
                    })
                    .map_err(storage)?
            {
                return Err("ledger");
            }
        }
        let stamp = auth::token()?;
        std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)
            .map_err(|_| "ledger")?;
        Ledger::initialize(db).map_err(|_| "ledger")?;
        db.execute_batch("CREATE TABLE spending.installation(id TEXT PRIMARY KEY) STRICT;")
            .map_err(storage)?;
        db.execute("INSERT INTO spending.installation VALUES(?)", [&stamp])
            .map_err(storage)?;
        let tx = accounts.unchecked_transaction().map_err(storage)?;
        tx.execute_batch("CREATE TABLE spending_identity(id TEXT PRIMARY KEY) STRICT;")
            .map_err(storage)?;
        tx.execute("INSERT INTO spending_identity VALUES(?)", [stamp])
            .map_err(storage)?;
        tx.commit().map_err(storage)?;
    } else if !known || !exists {
        return Err("ledger");
    }
    Ledger::open(db).map_err(|_| "ledger")?;
    let stamp: String = accounts
        .query_row("SELECT id FROM spending_identity", [], |r| r.get(0))
        .map_err(|_| "ledger")?;
    if !db
        .query_row(
            "SELECT count(*)=1 AND min(id)=? FROM spending.installation",
            [stamp],
            |r| r.get::<_, bool>(0),
        )
        .unwrap_or(false)
    {
        return Err("ledger");
    }
    Ok(())
}

struct Plan {
    provider: Provider,
    connection: i64,
    model: String,
    reference: String,
    employee: i64,
    prompt: usize,
    cap: i64,
    input: u64,
    output: u64,
    bound: u64,
    fee: u64,
    upstream: String,
    manual: bool,
    maximum: i64,
    remaining: i64,
    pending: i64,
}
impl Plan {
    fn quote(&self) -> Quote<'_> {
        Quote {
            profile: Profile {
                backend: Backend::Hosted(self.provider),
                connection_id: self.connection,
                model: &self.model,
                effort: None,
            },
            input_bound: self.bound,
            input_rate: self.input,
            output_rate: self.output,
            fixed_fee: self.fee,
        }
    }
}
fn plan(db: &Connection, employee: i64, prompt: usize, cap: i64, read: Read) -> Result<Plan> {
    priced(db, employee, prompt, cap, read, INPUT, OUTPUT)
}
fn priced(
    db: &Connection,
    employee: i64,
    prompt: usize,
    cap: i64,
    read: Read,
    bound: u64,
    output_limit: u32,
) -> Result<Plan> {
    if prompt >= PROMPTS.len()
        || !(1..=if bound == INPUT { 10000 } else { 25000000 }).contains(&cap)
    {
        return Err("cap");
    }
    let (connection,provider,model,reference):(i64,String,String,String)=db.query_row(
        "SELECT c.id,c.provider,m.model,c.vault_ref FROM employee_models e
        JOIN model_profiles m ON m.id=e.profile_id JOIN provider_connections c ON c.id=m.connection_id
        WHERE e.employee_id=? AND m.effort='' AND c.alias=c.provider AND c.enabled=1 AND c.health='verified'",
        [employee],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).map_err(|_|"connection")?;
    employee::check_connection(db, employee, read).map_err(|_| "connection")?;
    let provider: Provider = serde_json::from_value(json!(provider)).map_err(|_| "connection")?;
    if bound == INPUT
        && !matches!(
            (provider, model.as_str()),
            (Provider::OpenAI, "gpt-5.4-mini" | "gpt-5.4-mini-2026-03-17")
                | (Provider::Anthropic, "claude-haiku-4-5-20251001")
        )
    {
        return Err("pricing");
    }
    let valid_catalog:bool=db.query_row("SELECT EXISTS(SELECT 1 FROM provider_connections c,json_each(c.catalog) j
        WHERE c.id=? AND unixepoch()-c.checked_at BETWEEN 0 AND 2592000 AND
        CASE WHEN j.type='object' THEN json_extract(j.value,'$.id')=?2 AND coalesce(json_extract(j.value,'$.maxOutput'),?3)>=?3
        ELSE j.value=?2 END)",params![connection,model,output_limit],|r|r.get(0)).map_err(storage)?;
    if !valid_catalog {
        return Err("catalog");
    }
    #[cfg(not(test))]
    let date: String = db
        .query_row("SELECT date('now')", [], |r| r.get(0))
        .map_err(storage)?;
    #[cfg(test)]
    let date = String::from("2027-01-02");
    let fresh = ("2027-01-02"..="2027-02-01").contains(&date.as_str());
    if !fresh && bound == INPUT {
        return Err("expired");
    }
    let rate = crate::chat::rates::resolve(db, connection, provider, &model, fresh)?;
    let mut plan = Plan {
        provider,
        connection,
        model,
        reference,
        employee,
        prompt,
        cap,
        input: rate.input,
        output: rate.output,
        fee: rate.fee,
        manual: rate.manual,
        upstream: rate.upstream,
        bound,
        maximum: 0,
        remaining: 0,
        pending: 0,
    };
    plan.maximum = plan
        .quote()
        .cost(bound, output_limit.into())
        .map_err(|_| "pricing")?;
    plan.maximum = plan.maximum.max(1);
    if plan.maximum > cap {
        return Err("cap");
    }
    let balance = Ledger::open(db)
        .map_err(|_| "ledger")?
        .preflight(plan.maximum)
        .map_err(|_| "budget")?;
    plan.remaining = balance.remaining;
    plan.pending = balance.pending;
    Ok(plan)
}

fn preview(
    state: &State,
    scope: &Scope,
    employee: i64,
    prompt: usize,
    cap: i64,
    read: Read,
) -> Result<Value> {
    installation(state, &scope.db, false)?;
    let p = plan(&scope.db, employee, prompt, cap, read)?;
    let token = auth::token()?;
    let active = state.active()?;
    if !scope.current() {
        return Err("locked");
    }
    let db = active.lock().map_err(|_| "storage")?;
    db.execute_batch("CREATE TEMP TABLE IF NOT EXISTS trial_preview(token TEXT PRIMARY KEY, employee INTEGER UNIQUE, prompt INTEGER, cap INTEGER, connection INTEGER, provider TEXT, model TEXT, reference TEXT, maximum INTEGER, at INTEGER);").map_err(storage)?;
    db.execute(
        "INSERT OR REPLACE INTO temp.trial_preview VALUES(?,?,?,?,?,?,?,?,?,unixepoch())",
        params![
            token,
            employee,
            prompt,
            cap,
            p.connection,
            p.provider.name(),
            p.model,
            p.reference,
            p.maximum
        ],
    )
    .map_err(storage)?;
    Ok(
        json!({"token":token,"provider":p.provider.name(),"model":p.model,"prompt":PROMPTS[prompt],"cap":p.cap,"maximum":p.maximum,
        "output":OUTPUT,"input":INPUT,"remaining":p.remaining,"pending":p.pending,"enabled":enabled()}),
    )
}

fn consume(state: &State, scope: &Scope, token: &str, read: Read) -> Result<Plan> {
    let active = state.active()?;
    if !scope.current() {
        return Err("locked");
    }
    let (emp,prompt,cap,conn,provider,model,reference,maximum):(i64,usize,i64,i64,String,String,String,i64)=active.lock().map_err(|_|"storage")?
        .query_row("DELETE FROM temp.trial_preview WHERE token=? AND unixepoch()-at BETWEEN 0 AND 120 RETURNING employee,prompt,cap,connection,provider,model,reference,maximum",
            [token],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?,r.get(5)?,r.get(6)?,r.get(7)?))).map_err(|_|"approval")?;
    installation(state, &scope.db, false)?;
    let p = plan(&scope.db, emp, prompt, cap, read)?;
    if p.connection != conn
        || p.provider.name() != provider
        || p.model != model
        || p.reference != reference
        || p.maximum != maximum
    {
        return Err("approval");
    }
    Ok(p)
}

fn execute(
    scope: &Scope,
    p: &Plan,
    token: &str,
    connector: direct::Direct<'_>,
    read: Read,
) -> Result<Value> {
    let thread = turns::thread(&scope.db, p.employee)?;
    let limited = direct::Trial {
        connector,
        maximum: OUTPUT,
        reference: &p.reference,
    };
    let result = dispatch::send(
        scope,
        dispatch::Input {
            thread: &thread,
            key: token,
            text: PROMPTS[p.prompt],
            steer_from: None,
            live: None,
            trial_cap: Some(p.cap),
            stop: &AtomicBool::new(false),
            files: vec![],
            stream: true,
            progress: &mut |_| {},
            deadline: Instant::now() + Duration::from_secs(90),
        },
        &limited,
        p.quote(),
        read,
    );
    if !scope.current() {
        return Err("locked");
    }
    let receipt=scope.db.query_row("SELECT s.status,a.status,u.input_tokens,u.output_tokens,u.cost_microusd,u.basis
        FROM execution_sessions s JOIN conversation_turns t ON t.id=s.turn_id
        LEFT JOIN api_requests q ON q.session_id=s.id LEFT JOIN api_attempts a ON a.request_id=q.id
        LEFT JOIN usage_ledger u ON u.attempt_id=a.id WHERE t.client_key=? AND t.thread_id=?",
        params![token,thread],|r|Ok(json!({"status":r.get::<_,String>(0)?,"attempt":r.get::<_,Option<String>>(1)?,
        "input":r.get::<_,Option<i64>>(2)?,"output":r.get::<_,Option<i64>>(3)?,"cost":r.get::<_,Option<i64>>(4)?,"basis":r.get::<_,Option<String>>(5)?}))).optional().map_err(storage)?;
    if let Some(receipt) = receipt {
        return Ok(receipt);
    }
    Err(match result {
        Err(dispatch::Error::Blocked(e)) => e,
        _ => "trial",
    })
}

#[tauri::command]
pub async fn chat_trial(
    action: Action,
    state: tauri::State<'_, State>,
    session: tauri::State<'_, Session>,
) -> Result<Value> {
    let state = state.inner().clone();
    let session = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let scope = Scope::open(&state, &session).map_err(|_| "locked")?;
        match action {
            Action::Initialize => {
                installation(&state, &scope.db, true)?;
                Ok(Value::Null)
            }
            Action::Preview {
                employee,
                prompt,
                cap,
            } => preview(
                &state,
                &scope,
                employee,
                prompt,
                cap,
                providers::platform::read,
            ),
            Action::Stop { token } => {
                let changed = scope
                    .db
                    .execute(
                        "UPDATE execution_sessions SET status='cancelled',ended=unixepoch()
                    WHERE status='running' AND json_extract(checkpoint,'$.brief')='trial-v1'
                    AND turn_id=(SELECT id FROM conversation_turns WHERE client_key=?)",
                        [token],
                    )
                    .map_err(storage)?;
                if changed == 1 {
                    Ok(Value::Null)
                } else {
                    Err("trial")
                }
            }
            Action::Approve { token } => {
                if !enabled() {
                    return Err("approval");
                }
                #[cfg(windows)]
                {
                    let p = consume(&state, &scope, &token, providers::platform::read)?;
                    let connector =
                        direct::connect(&scope.db, p.quote().profile).map_err(|_| "connection")?;
                    execute(&scope, &p, &token, connector, providers::platform::read)
                }
                #[cfg(not(windows))]
                {
                    let _ = token;
                    Err("platform")
                }
            }
        }
    })
    .await
    .map_err(|_| "worker")?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{cell::Cell, io::Cursor};
    fn fake(_: Provider, _: &str) -> Result<String> {
        Ok("synthetic-test-secret".into())
    }
    fn fresh() -> (crate::review::Workspace, State, Session) {
        let (workspace, state, login) = crate::review::setup().unwrap();
        let path = state.accounts.lock().unwrap().path().unwrap().to_owned();
        let root = std::path::Path::new(&path).parent().unwrap();
        // The disposable review fixture starts with an empty unmarked ledger.
        std::fs::rename(root.join("development.db"), root.join("empty.fixture")).unwrap();
        (workspace, state, login)
    }
    fn assign(db: &Connection, provider: &str, model: &str) {
        db.execute("UPDATE provider_connections SET alias=?1,provider=?1,checked_at=unixepoch(),catalog=json_array(json_object('id',?2))",params![provider,model]).unwrap();
        db.execute("UPDATE model_profiles SET model=?", [model])
            .unwrap();
    }
    #[test]
    fn normal_provider_routes() {
        let (_workspace, state, login) = fresh();
        let scope = Scope::open(&state, &login).unwrap();
        let db = &scope.db;
        installation(&state, db, true).unwrap();
        let quote = || priced(db, 1, 0, 25000000, fake, 16384, 1024);
        for (name, id) in [
            ("openai", "gpt-6.2-sol"),
            ("anthropic", "claude-sonnet-5"),
            ("google", "gemini-4-carbon"),
            ("meta", "muse-spark-1.3"),
            ("xai", "grok-4.7"),
        ] {
            assign(db, name, id);
            let p = quote().unwrap();
            assert_eq!(p.provider.name(), name);
            assert_eq!(p.model, id);
            assert!(p.maximum > 0);
            println!("PASS {name} / {id} quote only");
        }
        assign(db, "google", "custom-chat");
        assert!(matches!(quote(), Err("pricing")));
        crate::chat::rates::save(db, 1, "custom-chat", "google", "", [1000000, 2000000, 0])
            .unwrap();
        assert!(quote().unwrap().manual);
        assign(db, "openrouter", "vendor/model");
        assert!(matches!(quote(), Err("upstream")));
        crate::chat::rates::save(
            db,
            1,
            "vendor/model",
            "openrouter",
            "supplier",
            [1000000, 2000000, 1],
        )
        .unwrap();
        assert_eq!(quote().unwrap().upstream, "supplier");
        assign(db, "typesafe", "jev-latest");
        assert!(quote().is_err());
        assert_eq!(
            db.query_row("SELECT count(*) FROM api_attempts", [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            0
        );
    }
    #[test]
    fn live_settings_and_approval() {
        let (_workspace, state, login) = fresh();
        let scope = Scope::open(&state, &login).unwrap();
        assign(&scope.db, "openai", "gpt-5.4-mini");
        let run = |action| {
            run_live(
                action,
                &state,
                &login,
                tauri::ipc::Channel::new(|_| Ok(())),
                fake,
            )
        };
        let prepare = || {
            run(Live::Prepare {
                employee: 1,
                text: "test".into(),
                output: 4096,
                key: "bounded".into(),
            })
        };
        let save = |disabled| {
            run(Live::Save {
                enabled: true,
                threshold: 1,
                daily: 1000000,
                monthly: 10000000,
                disabled,
            })
        };
        assert_eq!(run(Live::Settings).unwrap()["enabled"], true);
        assign(&scope.db, "openai", "gpt-6-luna");
        let luna = prepare().unwrap();
        assert_eq!(luna["model"], "gpt-6-luna");
        assert_eq!(luna["maximum"], 4096);
        assert_eq!(luna["ask"], false);
        run(Live::Save {
            enabled: false,
            threshold: 50000,
            daily: 1000000,
            monthly: 10000000,
            disabled: vec![],
        })
        .unwrap();
        assert_eq!(run(Live::Settings).unwrap()["enabled"], false);
        assert_eq!(prepare(), Err("disabled"));
        assign(&scope.db, "openai", "gpt-5.4-mini");
        save(vec![1]).unwrap();
        assert_eq!(prepare(), Err("disabled"));
        save(vec![]).unwrap();
        let result = prepare().unwrap();
        assert_eq!(result["ask"], true);
        assert_eq!(result["maximum"], 30720);
        assert!(!result.to_string().contains("fixture"));
        let token = result["token"].as_str().unwrap().to_string();
        assert_eq!(
            run(Live::Send {
                employee: 1,
                text: "different".into(),
                output: 4096,
                key: "bounded".into(),
                token
            }),
            Err("changed")
        );
        assert_eq!(
            scope
                .db
                .query_row("SELECT count(*) FROM api_attempts", [], |r| r
                    .get::<_, i64>(0))
                .unwrap(),
            0
        );
        println!("PASS live default, Luna quote, explicit off retained, employee exclusion, bounded quote, substituted prompt rejected, no attempts");
    }
    #[test]
    fn trial_demo() {
        for (name, model, max) in [
            ("openai", "gpt-5.4-mini", 4224),
            ("anthropic", "claude-haiku-4-5-20251001", 5376),
        ] {
            let (_workspace, state, login) = fresh();
            let scope = Scope::open(&state, &login).unwrap();
            assert_eq!(preview(&state, &scope, 1, 0, 10000, fake), Err("setup"));
            installation(&state, &scope.db, true).unwrap();
            assign(&scope.db, name, model);
            scope
                .db
                .execute(
                    "INSERT INTO message(recipient,body) VALUES('person:1','PRIVATE_SENTINEL')",
                    [],
                )
                .unwrap();
            assert_eq!(preview(&state, &scope, 1, 0, max - 1, fake), Err("cap"));
            let view = preview(&state, &scope, 1, 0, max, fake).unwrap();
            assert_eq!(view["maximum"], max);
            assert!(!view.to_string().contains("fixture"));
            let token = view["token"].as_str().unwrap();
            let p = consume(&state, &scope, token, fake).unwrap();
            assert!(matches!(
                consume(&state, &scope, token, fake),
                Err("approval")
            ));
            let calls = Cell::new(0);
            let transport = |_: Provider, _: &str, bytes: &[u8], _: &crate::inference::Request| {
                calls.set(calls.get() + 1);
                let v: Value = serde_json::from_slice(bytes).unwrap();
                assert_eq!(v["messages"], json!([{"role":"user","content":PROMPTS[0]}]));
                assert_eq!(v["model"], model);
                assert_eq!(
                    v[if name == "openai" {
                        "max_completion_tokens"
                    } else {
                        "max_tokens"
                    }],
                    OUTPUT
                );
                let data="data: {\"choices\":[{\"delta\":{\"content\":\"Pocket Firm ready.\"}}]}\n\ndata: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}],\"usage\":{\"prompt_tokens\":16,\"completion_tokens\":5}}\n\ndata: [DONE]\n\n";
                Ok((
                    200,
                    Box::new(Cursor::new(data.as_bytes())) as Box<dyn std::io::Read>,
                ))
            };
            let connector = direct::controlled(&scope.db, p.quote().profile, &transport);
            let receipt = execute(&scope, &p, token, connector, fake).unwrap();
            assert_eq!(receipt["status"], "completed");
            assert_eq!(receipt["basis"], "estimated");
            assert_eq!(calls.get(), 1);
            println!(
                "{name} / {model} | maximum {max} micro-USD | one simulated dispatch | {receipt}"
            );
        }
    }
    #[test]
    fn one_approval_under_contention() {
        let (_workspace, state, login) = fresh();
        let scope = Scope::open(&state, &login).unwrap();
        installation(&state, &scope.db, true).unwrap();
        assign(&scope.db, "openai", "gpt-5.4-mini");
        scope
            .db
            .execute("UPDATE provider_connections SET checked_at=0", [])
            .unwrap();
        assert_eq!(preview(&state, &scope, 1, 0, 10000, fake), Err("catalog"));
        assign(&scope.db, "openai", "gpt-5.4-mini");
        let view = preview(&state, &scope, 1, 0, 10000, fake).unwrap();
        let key = view["token"].as_str().unwrap();
        let wins = std::thread::scope(|s| {
            let handles: Vec<_> = (0..8)
                .map(|_| {
                    s.spawn(|| {
                        let worker = Scope::open(&state, &login).unwrap();
                        consume(&state, &worker, key, fake).is_ok()
                    })
                })
                .collect();
            handles
                .into_iter()
                .map(|h| h.join().unwrap())
                .filter(|v| *v)
                .count()
        });
        assert_eq!(wins, 1);
        println!("8 concurrent approvals, 1 permit consumed, zero provider requests");
    }
    #[test]
    fn deny_stale_approval_and_lost_ledger() {
        let (_workspace, state, login) = fresh();
        let scope = Scope::open(&state, &login).unwrap();
        installation(&state, &scope.db, true).unwrap();
        assert_eq!(preview(&state, &scope, 1, 0, 10000, fake), Err("pricing"));
        assign(&scope.db, "openai", "gpt-5.4-mini");
        let view = preview(&state, &scope, 1, 0, 10000, fake).unwrap();
        scope
            .db
            .execute(
                "UPDATE provider_connections SET vault_ref='replacement'",
                [],
            )
            .unwrap();
        assert!(matches!(
            consume(&state, &scope, view["token"].as_str().unwrap(), fake),
            Err("approval")
        ));
        let view = preview(&state, &scope, 1, 0, 10000, fake).unwrap();
        state
            .active()
            .unwrap()
            .lock()
            .unwrap()
            .execute("UPDATE temp.trial_preview SET at=unixepoch()-121", [])
            .unwrap();
        assert!(matches!(
            consume(&state, &scope, view["token"].as_str().unwrap(), fake),
            Err("approval")
        ));
        scope
            .db
            .execute("UPDATE spending.installation SET id='different'", [])
            .unwrap();
        assert_eq!(installation(&state, &scope.db, false), Err("ledger"));
        let file = std::path::Path::new(scope.db.path().unwrap())
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("development.db");
        drop(scope);
        std::fs::rename(&file, file.with_extension("lost")).unwrap();
        let scope = Scope::open(&state, &login).unwrap();
        assert_eq!(installation(&state, &scope.db, true), Err("ledger"));
        assert!(!file.exists());
        assert_eq!(
            scope
                .db
                .query_row("SELECT count(*) FROM api_attempts", [], |r| r
                    .get::<_, i64>(0))
                .unwrap(),
            0
        );
        println!("Denied unknown rate, substituted credentials, expired approval, swapped and missing ledger. Zero attempts.");
    }
}
use crate::chat::preferences as pref;

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Live {
    Rate {
        employee: i64,
        provider: String,
        model: String,
        upstream: String,
        values: [u64; 3],
    },
    Settings,
    Save {
        enabled: bool,
        threshold: i64,
        daily: i64,
        monthly: i64,
        disabled: Vec<i64>,
    },
    Manage {
        employee: i64,
        op: String,
        id: i64,
        body: String,
    },
    Stop {
        employee: i64,
        key: String,
    },
    Prepare {
        employee: i64,
        text: String,
        output: u32,
        key: String,
    },
    Send {
        employee: i64,
        text: String,
        output: u32,
        key: String,
        token: String,
    },
}
#[tauri::command]
pub async fn live_chat(
    action: Live,
    state: tauri::State<'_, State>,
    session: tauri::State<'_, Session>,
    progress: tauri::ipc::Channel<Value>,
) -> Result<Value> {
    let state = state.inner().clone();
    let session = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        run_live(
            action,
            &state,
            &session,
            progress,
            providers::platform::read,
        )
    })
    .await
    .map_err(|_| "worker")?
}
fn run_live(
    action: Live,
    state: &State,
    session: &Session,
    progress: tauri::ipc::Channel<Value>,
    read: Read,
) -> Result<Value> {
    let scope = Scope::open(state, session).map_err(|_| "locked")?;
    let db = &scope.db;
    pref::setup(db)?;
    if !scope.current() {
        return Err("locked");
    }
    match action {
        Live::Rate {
            employee,
            provider,
            model,
            upstream,
            values,
        } => {
            crate::chat::rates::save(db, employee, &model, &provider, &upstream, values)?;
            Ok(Value::Null)
        }
        Live::Settings => {
            let mut v = pref::limits(db)?;
            v["usage"] = json!(pref::usage(db)?);
            Ok(v)
        }
        Live::Save {
            enabled,
            threshold,
            daily,
            monthly,
            disabled,
        } => {
            if [threshold, daily, monthly]
                .iter()
                .any(|x| !(1..=25000000).contains(x))
            {
                return Err("cap");
            }
            if enabled {
                installation(&state, db, true)?;
            }
            let tx = db.unchecked_transaction().map_err(storage)?;
            tx.execute(
                "UPDATE chat_limits SET enabled=?,threshold=?,daily=?,monthly=?",
                params![enabled, threshold, daily, monthly],
            )
            .map_err(storage)?;
            tx.execute("DELETE FROM chat_access", []).map_err(storage)?;
            for id in disabled {
                tx.execute(
                    "INSERT OR IGNORE INTO chat_access SELECT id,1 FROM employee WHERE id=?",
                    [id],
                )
                .map_err(storage)?;
            }
            tx.execute("UPDATE execution_sessions SET status='cancelled',ended=unixepoch() WHERE status='running' AND json_extract(checkpoint,'$.brief')='live-v1' AND (?=0 OR thread_id IN(SELECT id FROM conversation_threads WHERE employee_id IN(SELECT employee FROM chat_access)))",[enabled]).map_err(storage)?;
            tx.commit().map_err(storage)?;
            Ok(Value::Null)
        }
        Live::Manage {
            employee,
            op,
            id,
            body,
        } => {
            let tx = db.unchecked_transaction().map_err(storage)?;
            let v = pref::manage(&tx, employee, &op, id, &body)?;
            tx.commit().map_err(storage)?;
            Ok(v)
        }
        Live::Stop { employee, key } => {
            if db.execute("UPDATE execution_sessions SET status='interrupted',ended=unixepoch() WHERE status='running' AND json_extract(checkpoint,'$.brief')='live-v1' AND turn_id IN(SELECT t.id FROM conversation_turns t JOIN conversation_threads h ON h.id=t.thread_id WHERE h.employee_id=? AND t.client_key=?)",params![employee,key]).map_err(storage)?!=1{return Err("changed")}
            Ok(Value::Null)
        }
        other => {
            let (employee, text, output, key, approval) = match other {
                Live::Prepare {
                    employee,
                    text,
                    output,
                    key,
                } => (employee, text, output, key, None),
                Live::Send {
                    employee,
                    text,
                    output,
                    key,
                    token,
                } => (employee, text, output, key, Some(token)),
                _ => return Err("invalid"),
            };
            if !matches!(output, 1024 | 4096 | 8192 | 16384)
                || text.trim().is_empty()
                || text.chars().count() > 8000
            {
                return Err("context");
            }
            if !pref::allowed(db, employee) {
                return Err("disabled");
            }
            pref::ensure(db, &format!("person:{employee}"))?;
            installation(state, db, true)?;
            let output=db.query_row("SELECT min(?1,coalesce((SELECT json_extract(j.value,'$.maxOutput') FROM provider_connections c,json_each(c.catalog) j WHERE c.id=m.connection_id AND CASE WHEN j.type='object' THEN json_extract(j.value,'$.id')=m.model END),?1)) FROM employee_models e JOIN model_profiles m ON m.id=e.profile_id WHERE employee_id=?2",params![output,employee],|r|r.get::<_,u32>(0)).map_err(|_|"connection")?;
            if output == 0 {
                return Err("pricing");
            }
            let snapshot = pref::preview(db, employee, &text)?;
            let p = priced(db, employee, 0, 25000000, read, 16384, output)?;
            pref::guard(db, employee, p.maximum)?;
            let limits = pref::limits(db)?;
            let topic: i64 = db
                .query_row(
                    "SELECT id FROM topics WHERE active=1 AND recipient='person:'||?",
                    [employee],
                    |r| r.get(0),
                )
                .map_err(storage)?;
            use sha2::{Digest, Sha256};
            let binding = json!([
                employee,
                key,
                output,
                p.connection,
                p.model,
                p.reference,
                p.maximum,
                p.upstream,
                p.input,
                p.output,
                p.fee,
                p.manual,
                topic,
                snapshot,
                limits
            ])
            .to_string();
            let binding = Sha256::digest(binding.as_bytes())
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>();
            let active = state.active()?;
            if !scope.current() {
                return Err("locked");
            }
            {
                let main = active.lock().map_err(|_| "storage")?;
                main.execute_batch("CREATE TEMP TABLE IF NOT EXISTS chat_approval(employee INTEGER PRIMARY KEY,token TEXT,binding TEXT,at INTEGER)").map_err(storage)?;
                if let Some(token) = approval {
                    if main.execute("DELETE FROM temp.chat_approval WHERE employee=? AND token=? AND binding=? AND unixepoch()-at BETWEEN 0 AND 120",params![employee,token,binding]).map_err(storage)?!=1{return Err("changed")}
                } else {
                    let token = auth::token()?;
                    main.execute(
                        "INSERT OR REPLACE INTO temp.chat_approval VALUES(?,?,?,unixepoch())",
                        params![employee, token, binding],
                    )
                    .map_err(storage)?;
                    return Ok(
                        json!({"token":token,"maximum":p.maximum,"model":p.model,"provider":p.provider.name(),"upstream":p.upstream,"manual":p.manual,"ask":p.manual||output>8192||p.maximum>limits["threshold"].as_i64().unwrap_or(0)}),
                    );
                }
            }
            #[cfg(windows)]
            {
                let thread = turns::thread(db, employee)?;
                let limited: Box<dyn crate::inference::Connector + '_> =
                    if p.provider == Provider::OpenRouter {
                        Box::new(
                            providers::openrouter::bounded(
                                db,
                                p.quote().profile,
                                &p.upstream,
                                &p.reference,
                                output,
                                [p.input, p.output, p.fee],
                            )
                            .map_err(|_| "connection")?,
                        )
                    } else {
                        Box::new(direct::Trial {
                            connector: direct::connect(db, p.quote().profile)
                                .map_err(|_| "connection")?,
                            maximum: output,
                            reference: &p.reference,
                        })
                    };
                let mut emit = |delta: &str| {
                    let _ = progress.send(json!({"employee":employee,"key":key,"delta":delta}));
                };
                let result = dispatch::send(
                    &scope,
                    dispatch::Input {
                        thread: &thread,
                        key: &key,
                        text: &text,
                        live: Some((p.maximum, &snapshot)),
                        steer_from: None,
                        trial_cap: None,
                        stop: &AtomicBool::new(false),
                        files: vec![],
                        stream: true,
                        progress: &mut emit,
                        deadline: Instant::now() + Duration::from_secs(120),
                    },
                    limited.as_ref(),
                    p.quote(),
                    providers::platform::read,
                );
                if !scope.current() {
                    return Err("locked");
                }
                result.map_err(|e| match e {
                    dispatch::Error::Blocked(reason) => reason,
                    dispatch::Error::Incomplete => "incomplete",
                    _ => "storage",
                })?;
                Ok(Value::Null)
            }
            #[cfg(not(windows))]
            {
                let _ = progress;
                Err("platform")
            }
        }
    }
}
