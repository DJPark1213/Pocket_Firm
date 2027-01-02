// The only path from the desktop to a paid conversation is an expiring,
// single-use preview in the active company. No free-form history or fallback.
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
            input_bound: INPUT,
            input_rate: self.input,
            output_rate: self.output,
            fixed_fee: 0,
        }
    }
}
fn plan(db: &Connection, employee: i64, prompt: usize, cap: i64, read: Read) -> Result<Plan> {
    if prompt >= PROMPTS.len() || !(1..=10000).contains(&cap) {
        return Err("cap");
    }
    let (connection,provider,model,reference):(i64,String,String,String)=db.query_row(
        "SELECT c.id,c.provider,m.model,c.vault_ref FROM employee_models e
        JOIN model_profiles m ON m.id=e.profile_id JOIN provider_connections c ON c.id=m.connection_id
        WHERE e.employee_id=? AND m.effort='' AND c.alias=c.provider AND c.enabled=1 AND c.health='verified'",
        [employee],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).map_err(|_|"connection")?;
    employee::check_connection(db, employee, read).map_err(|_| "connection")?;
    // Explicit standard direct text pricing only. Never use display estimates.
    let (provider, input, output) = match (provider.as_str(), model.as_str()) {
        ("openai", "gpt-5.4-mini" | "gpt-5.4-mini-2026-03-17") => {
            (Provider::OpenAI, 750000, 4500000)
        }
        ("anthropic", "claude-haiku-4-5-20251001") => (Provider::Anthropic, 1000000, 5000000),
        _ => return Err("pricing"),
    };
    let valid_catalog:bool=db.query_row("SELECT EXISTS(SELECT 1 FROM provider_connections c,json_each(c.catalog) j
        WHERE c.id=? AND unixepoch()-c.checked_at BETWEEN 0 AND 2592000 AND
        CASE WHEN j.type='object' THEN json_extract(j.value,'$.id')=?2 AND coalesce(json_extract(j.value,'$.maxOutput'),?3)>=?3
        ELSE j.value=?2 END)",params![connection,model,OUTPUT],|r|r.get(0)).map_err(storage)?;
    if !valid_catalog {
        return Err("catalog");
    }
    #[cfg(not(test))]
    let date: String = db
        .query_row("SELECT date('now')", [], |r| r.get(0))
        .map_err(storage)?;
    #[cfg(test)]
    let date = String::from("2027-01-02");
    if !("2027-01-02"..="2027-02-01").contains(&date.as_str()) {
        return Err("expired");
    }
    let mut plan = Plan {
        provider,
        connection,
        model,
        reference,
        employee,
        prompt,
        cap,
        input,
        output,
        maximum: 0,
        remaining: 0,
        pending: 0,
    };
    plan.maximum = plan
        .quote()
        .cost(INPUT, OUTPUT.into())
        .map_err(|_| "pricing")?;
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
