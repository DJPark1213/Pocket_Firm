use argon2::{password_hash::SaltString, Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicI64, Ordering},
    Arc,
};

type Result<T> = std::result::Result<T, &'static str>;
fn storage(_: rusqlite::Error) -> &'static str {
    "storage"
}
fn random() -> Result<[u8; 16]> {
    let mut b = [0; 16];
    getrandom::fill(&mut b).map_err(|_| "random")?;
    Ok(b)
}
pub(crate) fn token() -> Result<String> {
    Ok(random()?.iter().map(|b| format!("{b:02x}")).collect())
}
fn hash(value: &str) -> Result<String> {
    let salt = SaltString::encode_b64(&random()?).map_err(|_| "hash")?;
    Argon2::default()
        .hash_password(value.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|_| "hash")
}
fn matches(value: &str, h: &str) -> bool {
    PasswordHash::new(h).is_ok_and(|p| {
        Argon2::default()
            .verify_password(value.as_bytes(), &p)
            .is_ok()
    })
}

#[cfg(windows)]
mod vault {
    use crate::providers::platform::{read_secret, remove_secret, write_secret};
    fn key(id: &str) -> Vec<u16> {
        format!("PocketFirm/owner/{id}")
            .encode_utf16()
            .chain([0])
            .collect()
    }
    pub fn get(id: &str) -> Option<String> {
        read_secret(key(id)).ok()
    }
    pub fn set(id: &str, t: &str) -> super::Result<()> {
        write_secret(key(id), t)
    }
    pub fn clear(id: &str) {
        let _ = remove_secret(key(id));
    }
}
#[cfg(not(windows))]
mod vault {
    pub fn get(_: &str) -> Option<String> {
        None
    }
    pub fn set(_: &str, _: &str) -> super::Result<()> {
        Err("vault")
    }
    pub fn clear(_: &str) {}
}

#[derive(Clone, Default)]
pub struct Session(Arc<AtomicI64>);
impl Session {
    pub fn owner(&self) -> Option<i64> {
        let id = self.0.load(Ordering::Acquire);
        (id > 0).then_some(id)
    }
    pub fn unlocked(&self) -> bool {
        self.owner().is_some()
    }
    pub fn init(db: &Connection) -> rusqlite::Result<Self> {
        let trusted = db
            .query_row(
                "SELECT id,device_id,trusted_hash FROM local_owner JOIN startup_owner ON startup_owner.owner=local_owner.id WHERE trusted_hash IS NOT NULL",
                [],
                |r| Ok((r.get::<_,i64>(0)?,r.get::<_, String>(1)?, r.get::<_, String>(2)?)),
            )
            .optional()?;
        let session = Self::default();
        if let Some((owner, id, h)) = trusted {
            if vault::get(&id).is_some_and(|v| matches(&v, &h)) {
                session.0.store(owner, Ordering::Release)
            }
        }
        Ok(session)
    }
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Request {
    Status,
    Available {
        username: String,
    },
    Lock,
    Register {
        username: String,
        password: String,
        recovery: String,
        look: Option<u8>,
        language: String,
    },
    Login {
        username: String,
        password: String,
        trust: bool,
    },
    Reset {
        username: String,
        code: String,
        password: String,
        recovery: String,
    },
}

fn run(db: &mut Connection, session: &Session, req: Request) -> Result<Value> {
    if let Request::Available { username } = &req {
        let taken: bool = db
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM local_owner WHERE username=?)",
                [username.trim()],
                |row| row.get(0),
            )
            .map_err(storage)?;
        return Ok(json!(!taken));
    }
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(storage)?;
    let active = session.owner();
    if matches!(req, Request::Status) {
        let registered: bool = tx
            .query_row("SELECT EXISTS(SELECT 1 FROM local_owner)", [], |r| r.get(0))
            .map_err(storage)?;
        let profile = tx
            .query_row(
                "SELECT username,language FROM local_owner WHERE id=?",
                [active],
                |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)),
            )
            .optional()
            .map_err(storage)?;
        return Ok(
            json!({"registered":registered,"unlocked":profile.is_some(),"username":profile.as_ref().map(|p|&p.0),"language":profile.as_ref().map_or("en",|p|p.1.as_str())}),
        );
    }
    if matches!(req, Request::Lock) {
        session.0.store(0, Ordering::Release);
        let device = tx
            .query_row(
                "SELECT device_id FROM local_owner WHERE id=?",
                [active],
                |r| r.get::<_, String>(0),
            )
            .optional()
            .map_err(storage)?;
        tx.execute(
            "UPDATE local_owner SET trusted_hash=NULL WHERE id=?",
            [active],
        )
        .map_err(storage)?;
        tx.execute("DELETE FROM startup_owner WHERE owner=?", [active])
            .map_err(storage)?;
        tx.commit().map_err(storage)?;
        if let Some(device) = device {
            vault::clear(&device)
        }
        return Ok(Value::Null);
    }
    if active.is_some() {
        return Err("active");
    }
    let username = match &req {
        Request::Register { username, .. }
        | Request::Login { username, .. }
        | Request::Reset { username, .. } => username.trim(),
        _ => return Err("invalid"),
    };
    let row=tx.query_row("SELECT id,password_hash,recovery_hash,device_id,retry_after>unixepoch() FROM local_owner WHERE username=?",[username],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?,r.get::<_,String>(3)?,r.get::<_,bool>(4)?))).optional().map_err(storage)?;
    let owner;
    if let Request::Register {
        username,
        password,
        recovery,
        look,
        language,
    } = req
    {
        let username = username.trim();
        if row.is_some() {
            return Err("exists");
        }
        if username.is_empty()
            || username.chars().count() > 36
            || username.chars().any(char::is_control)
            || look.is_some_and(|v| v >= 60)
            || !matches!(language.as_str(), "en" | "ko")
        {
            return Err("invalid");
        }
        validate(&password, &recovery)?;
        tx.execute("INSERT INTO local_owner(username,password_hash,recovery_hash,device_id,language,look) VALUES(?,?,?,?,?,?)",params![username,hash(&password)?,hash(&recovery)?,token()?,language,look.unwrap_or(0)]).map_err(storage)?;
        owner = tx.last_insert_rowid();
    } else {
        let Some((account_id, pass, rec, id, wait)) = row else {
            let any: bool = tx
                .query_row("SELECT EXISTS(SELECT 1 FROM local_owner)", [], |r| r.get(0))
                .map_err(storage)?;
            return Err(if any { "denied" } else { "missing" });
        };
        owner = account_id;
        if wait {
            return Err("wait");
        }
        let (valid, trust) = match &req {
            Request::Login {
                password, trust, ..
            } => (password.len() <= 1024 && matches(password, &pass), *trust),
            Request::Reset { code, .. } => (code.len() == 32 && matches(code, &rec), false),
            _ => return Err("invalid"),
        };
        if !valid {
            tx.execute("UPDATE local_owner SET failures=failures+1,retry_after=CASE WHEN failures>=4 THEN unixepoch()+30 ELSE 0 END WHERE id=?",[owner]).map_err(storage)?;
            tx.commit().map_err(storage)?;
            return Err("denied");
        }
        if let Request::Reset {
            password,
            recovery,
            code,
            ..
        } = req
        {
            validate(&password, &recovery)?;
            if recovery == code {
                return Err("invalid");
            }
            tx.execute(
                "UPDATE local_owner SET password_hash=?,recovery_hash=? WHERE id=?",
                params![hash(&password)?, hash(&recovery)?, owner],
            )
            .map_err(storage)?;
        }
        let device_hash = if trust {
            let v = token()?;
            let h = hash(&v)?;
            vault::set(&id, &v)?;
            Some(h)
        } else {
            vault::clear(&id);
            None
        };
        tx.execute(
            "UPDATE local_owner SET failures=0,retry_after=0,trusted_hash=? WHERE id=?",
            params![device_hash, owner],
        )
        .map_err(storage)?;
    }
    tx.execute(
        "INSERT OR REPLACE INTO startup_owner(slot,owner) VALUES(1,?)",
        [owner],
    )
    .map_err(storage)?;
    tx.commit().map_err(storage)?;
    session.0.store(owner, Ordering::Release);
    Ok(Value::Null)
}
fn validate(password: &str, recovery: &str) -> Result<()> {
    let letter = regex::Regex::new(r"\p{L}").unwrap();
    let digit_or_symbol = regex::Regex::new(r"[\p{Nd}\p{P}\p{S}]").unwrap();
    if password.chars().count() < 9
        || !letter.is_match(password)
        || !digit_or_symbol.is_match(password)
        || password.len() > 1024
        || recovery.len() != 32
        || !recovery.bytes().all(|b| b.is_ascii_hexdigit())
    {
        return Err("invalid");
    }
    Ok(())
}
#[tauri::command]
pub async fn account(
    request: Request,
    state: tauri::State<'_, crate::State>,
    session: tauri::State<'_, Session>,
) -> Result<Value> {
    let state = state.inner().clone();
    let session = session.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut db = state.accounts.lock().map_err(|_| "storage")?;
        if matches!(request, Request::Lock) {
            state.close()?;
        }
        run(&mut db, &session, request)
    })
    .await
    .map_err(|_| "worker")?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_length_boundary() {
        let recovery = token().unwrap();
        for invalid in ["abcdefg1", "abcdefghi", "abcdefghi ", "123456789"] {
            assert_eq!(validate(invalid, &recovery), Err("invalid"));
        }
        for valid in ["abcdefgh1", "abcdefgh!", "가나다라마바사아9"] {
            assert!(validate(valid, &recovery).is_ok());
        }
    }
    #[test]
    fn migrate_single_owner_preserves_identity_companies_and_isolates_attempts() {
        let root = std::env::temp_dir().join(format!("pocket-{}", token().unwrap()));
        std::fs::create_dir(&root).unwrap();
        let path = root.join("accounts.db");
        let old_code = token().unwrap();
        {
            let db = Connection::open(&path).unwrap();
            db.execute_batch("CREATE TABLE local_owner(id INTEGER PRIMARY KEY CHECK(id=1),language TEXT,look INTEGER, username TEXT,password_hash TEXT,recovery_hash TEXT, device_id TEXT,trusted_hash TEXT,failures INTEGER,retry_after INTEGER);
 CREATE TABLE companies(id TEXT PRIMARY KEY,owner INTEGER REFERENCES local_owner(id));").unwrap();
            db.execute(
                "INSERT INTO local_owner VALUES(1,'ko',58,'First',?,?,?,NULL,2,0)",
                params![
                    hash("olderpassword").unwrap(),
                    hash(&old_code).unwrap(),
                    token().unwrap()
                ],
            )
            .unwrap();
            db.execute("INSERT OR IGNORE INTO companies VALUES('abcdef',1)", [])
                .unwrap();
        }
        {
            let (state, session) = crate::companies::State::open(root.clone()).unwrap();
            let mut db = state.accounts.lock().unwrap();
            let saved:(String,i64,i64,i64)=db.query_row("SELECT language,look,failures,owner FROM companies c JOIN local_owner l ON c.owner=l.id WHERE c.id='abcdef'",[],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).unwrap();
            assert_eq!(saved, ("ko".into(), 58, 2, 1));
            run(
                &mut db,
                &session,
                Request::Register {
                    username: "Second".into(),
                    password: "new-password!".into(),
                    language: "en".into(),
                    look: Some(7),
                    recovery: token().unwrap(),
                },
            )
            .unwrap();
            assert_eq!(session.owner(), Some(2));
            run(&mut db, &session, Request::Lock).unwrap();
            let wrong = Request::Login {
                username: "Second".into(),
                password: "incorrect".into(),
                trust: false,
            };
            assert_eq!(run(&mut db, &session, wrong), Err("denied"));
            assert_eq!(
                db.query_row("SELECT failures FROM local_owner WHERE id=1", [], |r| r
                    .get::<_, i64>(0))
                    .unwrap(),
                2
            );
            run(
                &mut db,
                &session,
                Request::Login {
                    username: "First".into(),
                    password: "olderpassword".into(),
                    trust: false,
                },
            )
            .unwrap();
            assert_eq!(session.owner(), Some(1));
        }
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(root).unwrap();
    }
    #[test]
    fn upgrade_preserves_login_but_does_not_adopt_the_previous_company() {
        let root = std::env::temp_dir().join(format!("pocket-{}", token().unwrap()));
        std::fs::create_dir(&root).unwrap();
        let legacy = root.join("office.db");
        {
            let old = Connection::open(&legacy).unwrap();
            old.execute_batch("CREATE TABLE office(id INTEGER PRIMARY KEY,name TEXT);INSERT INTO office VALUES(1,'Prior company');CREATE TABLE local_owner(id INTEGER PRIMARY KEY REFERENCES office(id), username TEXT, password_hash TEXT,recovery_hash TEXT, device_id TEXT, failures INTEGER,retry_after INTEGER);").unwrap();
            old.execute(
                "INSERT INTO local_owner VALUES(1,'Taylor',?,?,?,0,0)",
                params![
                    hash("olderpassword").unwrap(),
                    hash(&token().unwrap()).unwrap(),
                    token().unwrap()
                ],
            )
            .unwrap();
        }
        let before = std::fs::read(&legacy).unwrap();
        for _ in 0..2 {
            let (state, session) = crate::companies::State::open(root.clone()).unwrap();
            let mut db = state.accounts.lock().unwrap();
            run(
                &mut db,
                &session,
                Request::Login {
                    username: "Taylor".into(),
                    password: "olderpassword".into(),
                    trust: false,
                },
            )
            .unwrap();
            assert!(session.unlocked());
            assert!(!db.table_exists(None, "office").unwrap());
            assert_eq!(
                db.query_row("SELECT count(*) FROM companies", [], |r| r.get::<_, i64>(0))
                    .unwrap(),
                0
            );
            assert!(!root.join("companies").exists());
            assert!(state.active().is_err());
        }
        assert_eq!(std::fs::read(&legacy).unwrap(), before);
        std::fs::remove_file(legacy).unwrap();
        std::fs::remove_file(root.join("accounts.db")).unwrap();
        std::fs::remove_dir(root).unwrap();
    }
    #[test]
    fn enrollment_and_recovery_without_an_office() {
        let mut db = Connection::open_in_memory().unwrap();
        db.execute_batch(include_str!("auth.sql")).unwrap();
        let session = Session::init(&db).unwrap();
        let first = token().unwrap();
        let signup = || Request::Register {
            username: "Alice".into(),
            password: "my test passphrase!".into(),
            language: "ko".into(),
            look: None,
            recovery: first.clone(),
        };
        run(&mut db, &session, signup()).unwrap();
        assert!(!db.table_exists(None, "office").unwrap());
        let (p, r): (String, String) = db
            .query_row(
                "SELECT password_hash,recovery_hash FROM local_owner",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert!(p.starts_with("$argon2id$") && r.starts_with("$argon2id$") && p != r);
        run(&mut db, &session, Request::Lock).unwrap();
        assert_eq!(run(&mut db, &session, signup()), Err("exists"));
        let reset = || Request::Reset {
            username: "Alice".into(),
            code: first.clone(),
            password: "second test passphrase!".into(),
            recovery: token().unwrap(),
        };
        run(&mut db, &session, reset()).unwrap();
        run(&mut db, &session, Request::Lock).unwrap();
        assert_eq!(run(&mut db, &session, reset()), Err("denied"));
        assert_eq!(
            run(
                &mut db,
                &session,
                Request::Login {
                    username: "Alice".into(),
                    password: "my test passphrase!".into(),
                    trust: false
                }
            ),
            Err("denied")
        );
        for _ in 0..3 {
            assert_eq!(
                run(
                    &mut db,
                    &session,
                    Request::Reset {
                        username: "Alice".into(),
                        code: "wrong".into(),
                        password: String::new(),
                        recovery: String::new()
                    }
                ),
                Err("denied")
            );
        }
        let restarted = Session::init(&db).unwrap();
        assert_eq!(run(&mut db, &restarted, reset()), Err("wait"));
        assert!(!restarted.unlocked());
        assert!(!db.table_exists(None, "office").unwrap());
    }
}
#[cfg(any(test, feature = "chat-review"))]
impl Session {
    pub(crate) fn fixture_owner(id: i64) -> Self {
        Self(Arc::new(AtomicI64::new(id)))
    }
}
