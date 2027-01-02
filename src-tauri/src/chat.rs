pub(crate) mod rates;
pub(crate) mod preferences;
#[allow(dead_code)] // Wired to the controlled dispatcher in 2.4.2.
pub(crate) mod turns;
use base64::{engine::general_purpose::STANDARD, Engine};
use rusqlite::{params, Connection};
use serde::Deserialize;
use serde_json::{json, Value};
const LIMIT: usize = 10 * 1024 * 1024;
#[derive(Deserialize)]
pub struct File {
    name: String,
    voice: bool,
    data: String,
}
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Request {
    Drafts,
    Draft {
        scope: String,
        recipient: String,
        body: String,
    },
    Recent,
    Read {
        recipient: String,
        before: Option<i64>,
    },
    Send {
        recipient: String,
        body: String,
        files: Vec<File>,
    },
}
fn valid(db: &Connection, to: &str, sending: bool) -> bool {
    if matches!(to, "company" | "meeting" | "creative" | "assistant") {
        return true;
    }
    let Some((kind, id)) = to.split_once(':') else {
        return false;
    };
    let Ok(n) = id.parse::<i64>() else {
        return false;
    };
    let query = match kind {
        "person" if sending => "SELECT EXISTS(SELECT 1 FROM employee WHERE id=? AND retired=0)",
        "person" => "SELECT EXISTS(SELECT 1 FROM employee WHERE id=?)",
        "team" => "SELECT EXISTS(SELECT 1 FROM department WHERE id=?)",
        _ => return false,
    };
    n > 0
        && n.to_string() == id
        && db
            .query_row(query, [n], |r| r.get::<_, bool>(0))
            .unwrap_or(false)
}
pub(crate) fn save_files(tx: &Connection, id: i64, files: Vec<File>) -> Result<(), &'static str> {
    if files.len() > 8 {
        return Err("invalid");
    }
    let mut left = LIMIT;
    for file in files {
        if file.name.trim().is_empty()
            || file.name.len() > 1024
            || file.name.contains(['/', '\\'])
            || file.name.chars().any(char::is_control)
            || file.data.len() > left.div_ceil(3) * 4
        {
            return Err("invalid");
        }
        let bytes = STANDARD.decode(file.data).map_err(|_| "invalid")?;
        left = left.checked_sub(bytes.len()).ok_or("invalid")?;
        tx.execute(
            "INSERT INTO material(message,name,voice,content) VALUES(?,?,?,?)",
            params![id, file.name, file.voice, bytes],
        )
        .map_err(|_| "storage")?;
    }
    Ok(())
}
pub fn run(db: &mut Connection, request: Request) -> Result<Value, &'static str> {
    let storage = |_: rusqlite::Error| "storage";
    match request {
        Request::Drafts => {
            db.execute_batch("CREATE TABLE IF NOT EXISTS chat_drafts(recipient TEXT PRIMARY KEY,body TEXT NOT NULL) STRICT;
                CREATE TEMP TABLE IF NOT EXISTS chat_scope(id INTEGER PRIMARY KEY,token TEXT);
                INSERT OR IGNORE INTO chat_scope VALUES(1,lower(hex(randomblob(16))));").map_err(storage)?;
            db.query_row("SELECT json_object('scope',(SELECT token FROM temp.chat_scope),'drafts',json_group_object(recipient,body)) FROM chat_drafts",[],|r|r.get::<_,String>(0))
                .map_err(storage).and_then(|s|serde_json::from_str(&s).map_err(|_|"storage"))
        }
        Request::Draft {
            scope,
            recipient,
            body,
        } => {
            let to = recipient.strip_prefix("sidebar:").unwrap_or(&recipient);
            if !valid(db, to, true)
                || body.chars().count() > 8000
                || body.contains('\0')
                || !db
                    .query_row("SELECT token=? FROM temp.chat_scope", [scope], |r| {
                        r.get::<_, bool>(0)
                    })
                    .unwrap_or(false)
            {
                return Err("invalid");
            }
            if body.is_empty() {
                db.execute("DELETE FROM chat_drafts WHERE recipient=?", [recipient])
                    .map_err(storage)?;
            } else {
                db.execute(
                    "INSERT OR REPLACE INTO chat_drafts VALUES(?,?)",
                    params![recipient, body],
                )
                .map_err(storage)?;
            }
            Ok(Value::Null)
        }
        Request::Send {
            recipient,
            body,
            files,
        } => {
            let tx = db.transaction().map_err(storage)?;
            if !valid(&tx, &recipient, true)
                || body.chars().count() > 8000
                || body.contains('\0')
                || files.len() > 8
                || (body.trim().is_empty() && files.is_empty())
            {
                return Err("invalid");
            }
            if let Some(id) = recipient.strip_prefix("person:") {
                crate::providers::employee::require_connection(
                    &tx,
                    id.parse().map_err(|_| "invalid")?,
                )?;
            }
            tx.execute(
                "INSERT INTO message(recipient,body) VALUES(?,?)",
                params![recipient, body.trim()],
            )
            .map_err(storage)?;
            let id = tx.last_insert_rowid();
            save_files(&tx, id, files)?;
            tx.commit().map_err(storage)?;
            Ok(json!(id))
        }
        Request::Recent => {
            let mut stmt=db.prepare("SELECT recipient,substr(body,1,90),created FROM message WHERE id IN (SELECT max(id) FROM message GROUP BY recipient) ORDER BY id DESC").map_err(storage)?;
            let rows=stmt.query_map([],|r|Ok(json!({"recipient":r.get::<_,String>(0)?,"body":r.get::<_,String>(1)?,"created":r.get::<_,i64>(2)?}))).map_err(storage)?;
            Ok(Value::Array(
                rows.collect::<Result<_, _>>().map_err(storage)?,
            ))
        }
        Request::Read { recipient, before } => {
            if !valid(db, &recipient, false) {
                return Err("invalid");
            }
            preferences::setup(db)?;
            let mut stmt=db.prepare("SELECT m.id,m.body,m.created,c.speaker,t.client_key,s.status,json_extract(s.checkpoint,'$.omitted'),
                CASE WHEN c.speaker='owner' AND s.status!='completed' THEN json_extract(s.checkpoint,'$.partial') END,
                EXISTS(SELECT 1 FROM api_requests q JOIN api_attempts a ON a.request_id=q.id WHERE q.session_id=s.id AND a.status='uncertain'),
                json_extract(s.checkpoint,'$.steered')
                FROM message m LEFT JOIN conversation_messages c ON c.message_id=m.id
                LEFT JOIN conversation_turns t ON t.id=c.turn_id LEFT JOIN execution_sessions s ON s.turn_id=t.id
                WHERE m.recipient=? AND m.id<? AND NOT EXISTS(SELECT 1 FROM message_context x JOIN topics h ON h.id=x.topic WHERE x.id=m.id AND h.active=0) ORDER BY m.id DESC LIMIT 50").map_err(storage)?;
            let mut materials=db.prepare("SELECT id,name,voice,length(content) FROM material WHERE message=? ORDER BY id").map_err(storage)?;
            let rows=stmt.query_map(params![recipient,before.unwrap_or(i64::MAX)],|r|{
 let id=r.get::<_,i64>(0)?;
 let files=materials.query_map([id],|f|Ok(json!({"id":f.get::<_,i64>(0)?,"name":f.get::<_,String>(1)?,"voice":f.get::<_,bool>(2)?,"size":f.get::<_,i64>(3)?})))?.collect::<Result<Vec<_>,_>>()?;
 Ok(json!({"id":id,"body":r.get::<_,String>(1)?,"created":r.get::<_,i64>(2)?,"files":files,"speaker":r.get::<_,Option<String>>(3)?,"key":r.get::<_,Option<String>>(4)?,"status":r.get::<_,Option<String>>(5)?,"omitted":r.get::<_,Option<bool>>(6)?,"partial":r.get::<_,Option<String>>(7)?,"uncertain":r.get::<_,bool>(8)?,"steered":r.get::<_,Option<bool>>(9)?}))
 }).map_err(storage)?;
            let mut list = rows.collect::<Result<Vec<_>, _>>().map_err(storage)?;
            list.reverse();
            Ok(Value::Array(list))
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn former_employee_history_is_read_only() {
        use crate::store::{self, Action};
        let mut db = store::open_with_defaults(std::path::Path::new(":memory:"), true).unwrap();
        for name in ["Alex", "Kim"] {
            store::run(
                &mut db,
                Action::Employee {
                    assignment: None,
                    name: name.into(),
                    role: "Engineer".into(),
                    team: 1,
                    look: 0,
                },
            )
            .unwrap();
        }
        let send = || Request::Send {
            recipient: "person:1".into(),
            body: "Archived".into(),
            files: vec![],
        };
        assert_eq!(run(&mut db, send()), Err("notConnected"));
        db.execute(
            "INSERT INTO message(recipient,body) VALUES('person:1','Archived')",
            [],
        )
        .unwrap();
        store::run(
            &mut db,
            Action::Meet {
                team: 1,
                topic: "Planning".into(),
                attendees: vec![1, 2],
            },
        )
        .unwrap();
        assert!(store::run(&mut db, Action::Fire { team: 2, id: 1 }).is_err());
        let state = store::run(&mut db, Action::Fire { team: 1, id: 1 }).unwrap();
        assert_eq!(state["meetings"][0]["attendees"], json!([2]));
        assert!(run(&mut db, send()).is_err());
        let history = run(
            &mut db,
            Request::Read {
                recipient: "person:1".into(),
                before: None,
            },
        )
        .unwrap();
        assert_eq!(history[0]["body"], "Archived");
        assert!(store::run(
            &mut db,
            Action::Post {
                team: 1,
                author: Some(1),
                body: "No".into()
            }
        )
        .is_err());
    }

    #[test]
    fn atomic_and_scoped() {
        let mut db = crate::store::open(std::path::Path::new(":memory:")).unwrap();
        let send = |recipient: &str, data: &str| Request::Send {
            recipient: recipient.into(),
            body: "안녕".into(),
            files: vec![File {
                name: "note.txt".into(),
                voice: false,
                data: data.into(),
            }],
        };
        assert!(run(&mut db, send("person:88", "YQ==")).is_err());
        assert!(run(&mut db, send("company", "?")).is_err());
        assert_eq!(run(&mut db, Request::Recent).unwrap(), json!([]));
        run(&mut db, send("company", "YQ==")).unwrap();
        let read = |recipient: &str| Request::Read {
            recipient: recipient.into(),
            before: None,
        };
        assert_eq!(run(&mut db, read("meeting")).unwrap(), json!([]));
        assert_eq!(
            run(&mut db, read("company")).unwrap()[0]["files"][0]["size"],
            1
        );
    }
}
#[allow(dead_code)] // Internal only until desktop integration.
pub(crate) mod dispatch;
