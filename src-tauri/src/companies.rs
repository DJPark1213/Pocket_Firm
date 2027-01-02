use crate::{
    auth::{token, Session},
    runtime, store,
};
use rusqlite::{params, Connection, OpenFlags, OptionalExtension};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

type Db = Arc<Mutex<Connection>>;
type Result<T> = std::result::Result<T, &'static str>;
fn storage<E>(_: E) -> &'static str {
    "storage"
}

#[derive(Clone)]
pub struct State {
    pub accounts: Db,
    directory: PathBuf,
    current: Arc<Mutex<Option<Db>>>,
}

// Upgrade the previous login without copying any office records or vault links.
fn initialize(root: &Path) -> rusqlite::Result<Connection> {
    let mut db = Connection::open(root.join("accounts.db"))?;
    db.execute_batch("PRAGMA foreign_keys=ON;")?;
    let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    let version: i64 = tx.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version > 1 {
        return Err(rusqlite::Error::InvalidQuery);
    }
    if version == 0 && tx.table_exists(None, "local_owner")? {
        // Rebuild both sides of the foreign key in one transaction. The previous
        // schema allowed only id 1. Keep that id and all existing file references.
        tx.execute_batch(
            "ALTER TABLE companies RENAME TO old_companies;
        ALTER TABLE local_owner RENAME TO old_owner;",
        )?;
        tx.execute_batch(include_str!("auth.sql"))?;
        tx.execute_batch("INSERT INTO local_owner(id,language,look,username,password_hash,recovery_hash,device_id,trusted_hash,failures,retry_after)
        SELECT id,language,look,username,password_hash,recovery_hash,device_id,trusted_hash,failures,retry_after FROM old_owner;
        INSERT INTO companies(id,owner) SELECT id,owner FROM old_companies;
        INSERT INTO startup_owner SELECT 1,id FROM local_owner WHERE trusted_hash IS NOT NULL;
        DROP TABLE old_companies; DROP TABLE old_owner;")?;
    } else if version == 0 {
        tx.execute_batch(include_str!("auth.sql"))?;
        let path = root.join("office.db");
        if path.is_file() {
            let old = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
            if old.table_exists(None, "local_owner")? {
                let credentials=old.query_row("SELECT username,password_hash,recovery_hash,device_id,failures,retry_after FROM local_owner WHERE id=1",[],|r|Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?,r.get::<_,String>(3)?,r.get::<_,i64>(4)?,r.get::<_,i64>(5)?))).optional()?;
                if let Some((user, pass, recovery, device, failures, retry)) = credentials {
                    tx.execute("INSERT INTO local_owner(id,username,password_hash,recovery_hash,device_id,failures,retry_after) VALUES(1,?,?,?,?,?,?)",params![user,pass,recovery,device,failures,retry])?;
                }
            }
        }
    }
    tx.commit()?;
    Ok(db)
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Request {
    List,
    Create {
        name: String,
        language: String,
        furnished: bool,
        look: Option<u8>,
    },
    Open {
        id: String,
    },
}
impl State {
    pub fn open(root: PathBuf) -> rusqlite::Result<(Self, Session)> {
        let accounts = initialize(&root)?;
        let session = Session::init(&accounts)?;
        Ok((
            Self {
                accounts: Arc::new(Mutex::new(accounts)),
                directory: root.join("companies"),
                current: Default::default(),
            },
            session,
        ))
    }
    pub fn active(&self) -> Result<Db> {
        self.current
            .lock()
            .map_err(storage)?
            .clone()
            .ok_or("no_company")
    }
    pub fn close(&self) -> Result<()> {
        let mut current = self.current.lock().map_err(storage)?;
        if let Some(db) = current.take() {
            drop(current);
            db.lock()
                .map_err(storage)?
                .execute(
                    "UPDATE execution_sessions SET status='interrupted',ended=unixepoch()
                 WHERE thread_id IS NOT NULL AND status IN ('running','paused')",
                    [],
                )
                .map_err(storage)?;
        }
        Ok(())
    }
    fn path(&self, id: &str) -> Result<PathBuf> {
        if id.len() != 32 || !id.bytes().all(|c| c.is_ascii_hexdigit()) {
            return Err("invalid");
        }
        Ok(self.directory.join(format!("{id}.db")))
    }
    fn existing(&self, id: &str) -> Result<Connection> {
        let path = self.path(id)?;
        if !path.is_file() {
            return Err("missing_company");
        }
        store::open_with_defaults(&path, false).map_err(storage)
    }
    fn run(&self, session: &Session, request: Request) -> Result<Value> {
        let mut db = self.accounts.lock().map_err(storage)?;
        let owner = session.owner().ok_or("locked")?;
        let tx = db
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(storage)?;
        let saved_look: u8 = tx
            .query_row("SELECT look FROM local_owner WHERE id=?", [owner], |r| {
                r.get(0)
            })
            .map_err(storage)?;
        match request {
            Request::List => {
                let mut stmt = tx
                    .prepare("SELECT id FROM companies WHERE owner=? ORDER BY rowid")
                    .map_err(storage)?;
                let mut items = Vec::new();
                for item in stmt
                    .query_map([owner], |r| r.get::<_, String>(0))
                    .map_err(storage)?
                {
                    let id = item.map_err(storage)?;
                    let preview = self
                        .existing(&id)
                        .and_then(|mut company| store::run(&mut company, store::Action::Load));
                    match preview {
                        Ok(mut office) => {
                            office.as_object_mut().unwrap().retain(|key, _| {
                                matches!(
                                    key.as_str(),
                                    "name"
                                        | "teams"
                                        | "people"
                                        | "executives"
                                        | "floors"
                                        | "language"
                                )
                            });
                            items.push(json!({"id":id,"office":office}));
                        }
                        Err(_) => items.push(json!({"id":id,"office":null})),
                    }
                }
                Ok(json!({"items":items,"look":saved_look}))
            }
            Request::Create {
                name,
                language,
                furnished,
                look,
            } => {
                let name = name.trim();
                let look = look.unwrap_or(saved_look);
                if name.is_empty()
                    || name.chars().count() > 36
                    || name.chars().any(char::is_control)
                    || look >= 60
                    || !matches!(language.as_str(), "en" | "ko")
                {
                    return Err("invalid");
                }
                let id = token()?;
                std::fs::create_dir_all(&self.directory).map_err(storage)?;
                let path = self.path(&id)?;
                let mut company = store::open_with_defaults(&path, furnished).map_err(storage)?;
                store::run(
                    &mut company,
                    store::Action::Settings {
                        name: name.into(),
                        language: language.clone(),
                    },
                )?;
                store::run(
                    &mut company,
                    store::Action::Appearance {
                        role: "ceo".into(),
                        look,
                    },
                )?;
                if !furnished {
                    let mut tiles = vec![-1; 144];
                    tiles[137] = 16;
                    tiles[138] = 17;
                    for y in 9..12 {
                        for x in 7..12 {
                            tiles[y * 12 + x] = 14;
                        }
                    }
                    let floors = json!([{"name":"1F","tiles":tiles,"turns":vec![0;144]}]);
                    company
                        .execute("UPDATE floor_plan SET floors=?", [floors.to_string()])
                        .map_err(storage)?;
                }
                tx.execute(
                    "INSERT INTO companies(id,owner) VALUES(?,?)",
                    params![id, owner],
                )
                .map_err(storage)?;
                tx.execute(
                    "UPDATE local_owner SET language=?,look=? WHERE id=?",
                    params![language, look, owner],
                )
                .map_err(storage)?;
                tx.commit().map_err(storage)?;
                Ok(json!(id))
            }
            Request::Open { id } => {
                let owned: bool = tx
                    .query_row(
                        "SELECT EXISTS(SELECT 1 FROM companies WHERE owner=? AND id=?)",
                        params![owner, id],
                        |r| r.get(0),
                    )
                    .map_err(storage)?;
                if !owned {
                    return Err("missing_company");
                }
                let mut company = self.existing(&id)?;
                self.close()?;
                runtime::recover(&mut company).map_err(storage)?;
                *self.current.lock().map_err(storage)? = Some(Arc::new(Mutex::new(company)));
                Ok(Value::Null)
            }
        }
    }
}
#[tauri::command]
pub async fn companies(
    request: Request,
    state: tauri::State<'_, State>,
    session: tauri::State<'_, Session>,
) -> Result<Value> {
    let state = state.inner().clone();
    let session = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || state.run(&session, request))
        .await
        .map_err(storage)?
}
#[cfg(any(test, feature = "chat-review"))]
impl State {
    pub(crate) fn fixture_open(&self, session: &Session, id: String) -> Result<Value> {
        self.run(session, Request::Open { id })
    }
}
