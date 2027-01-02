use crate::inference::Role;
use rusqlite::{params, Connection};
use serde_json::{json, Value};
type Result<T> = std::result::Result<T, &'static str>;
fn err(_: rusqlite::Error) -> &'static str {
    "storage"
}
pub fn setup(db: &Connection) -> Result<()> {
    db.execute_batch("CREATE TABLE IF NOT EXISTS chat_limits(id INTEGER PRIMARY KEY CHECK(id=1),enabled INTEGER,threshold INTEGER,daily INTEGER,monthly INTEGER) STRICT;
 INSERT OR IGNORE INTO chat_limits VALUES(1,1,50000,1000000,10000000);
 CREATE TABLE IF NOT EXISTS chat_access(employee INTEGER PRIMARY KEY REFERENCES employee(id) ON DELETE CASCADE,disabled INTEGER NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS chat_defaults(version INTEGER PRIMARY KEY) STRICT;
 CREATE TRIGGER IF NOT EXISTS migrate_live_default AFTER INSERT ON chat_defaults WHEN NEW.version=1 BEGIN
 UPDATE chat_limits SET enabled=1 WHERE enabled=0 AND threshold=50000 AND daily=1000000 AND monthly=10000000 AND NOT EXISTS(SELECT 1 FROM chat_access);
 END;
 INSERT OR IGNORE INTO chat_defaults VALUES(1);
 CREATE TABLE IF NOT EXISTS topics(id INTEGER PRIMARY KEY,recipient TEXT NOT NULL,title TEXT NOT NULL,active INTEGER NOT NULL,archived INTEGER NOT NULL DEFAULT 0) STRICT;
 CREATE UNIQUE INDEX IF NOT EXISTS active_topic ON topics(recipient) WHERE active=1;
 CREATE TABLE IF NOT EXISTS message_context(id INTEGER PRIMARY KEY REFERENCES message(id) ON DELETE CASCADE,topic INTEGER REFERENCES topics(id),pinned INTEGER DEFAULT 0,excluded INTEGER DEFAULT 0,correction TEXT,shared INTEGER) STRICT;
 CREATE TRIGGER IF NOT EXISTS chat_team_change AFTER UPDATE OF team,role ON employee
 WHEN NEW.team IS NOT OLD.team OR NEW.role IS NOT OLD.role BEGIN
 UPDATE message_context SET excluded=1,shared=NULL,pinned=0 WHERE topic IN(SELECT id FROM topics WHERE recipient='person:'||OLD.id);
 END;
 CREATE TRIGGER IF NOT EXISTS chat_model_change AFTER UPDATE OF profile_id ON employee_models
 WHEN OLD.profile_id IS NOT NEW.profile_id BEGIN
 UPDATE message_context SET excluded=1,shared=NULL,pinned=0 WHERE topic IN(SELECT id FROM topics WHERE recipient='person:'||OLD.employee_id);
 END;
 CREATE TRIGGER IF NOT EXISTS chat_model_remove AFTER DELETE ON employee_models BEGIN
 UPDATE message_context SET excluded=1,shared=NULL,pinned=0 WHERE topic IN(SELECT id FROM topics WHERE recipient='person:'||OLD.employee_id);
 END;
 CREATE TRIGGER IF NOT EXISTS topic_insert AFTER INSERT ON message WHEN NEW.recipient LIKE 'person:%' BEGIN
 INSERT INTO message_context(id,topic,excluded) VALUES(NEW.id,(SELECT id FROM topics WHERE recipient=NEW.recipient AND active=1),1);
 UPDATE topics SET title=substr(NEW.body,1,45) WHERE recipient=NEW.recipient AND active=1 AND title='';
 END;").map_err(err)
}
pub fn ensure(db: &Connection, to: &str) -> Result<()> {
    setup(db)?;
    db.execute("INSERT OR IGNORE INTO topics(recipient,title,active) SELECT ?,coalesce((SELECT substr(body,1,45) FROM message WHERE recipient=? ORDER BY id LIMIT 1),''),1",params![to,to]).map_err(err)?;
    db.execute("INSERT OR IGNORE INTO message_context(id,topic,excluded) SELECT m.id,h.id,1 FROM message m JOIN topics h ON h.recipient=m.recipient AND h.active=1 WHERE m.recipient=?",[to]).map_err(err)?;
    db.execute("UPDATE message_context SET topic=(SELECT id FROM topics WHERE recipient=?1 AND active=1) WHERE topic IS NULL AND id IN(SELECT id FROM message WHERE recipient=?1)",[to]).map_err(err)?;
    Ok(())
}
pub fn limits(db: &Connection) -> Result<Value> {
    db.query_row("SELECT enabled,threshold,daily,monthly,coalesce((SELECT json_group_array(employee) FROM chat_access WHERE disabled=1),'[]') FROM chat_limits",[],|r|Ok(json!({"enabled":r.get::<_,bool>(0)?,"threshold":r.get::<_,i64>(1)?,"daily":r.get::<_,i64>(2)?,"monthly":r.get::<_,i64>(3)?,"disabled":serde_json::from_str::<Value>(&r.get::<_,String>(4)?).unwrap_or(Value::Null)}))).map_err(err)
}
pub fn allowed(db: &Connection, employee: i64) -> bool {
    db.query_row("SELECT enabled AND NOT EXISTS(SELECT 1 FROM chat_access WHERE employee=? AND disabled=1) FROM chat_limits",[employee],|r|r.get(0)).unwrap_or(false)
}
pub fn usage(db: &Connection) -> Result<[i64; 2]> {
    db.query_row("WITH costs AS (SELECT s.started,CASE WHEN a.id IS NULL AND s.status='running' THEN coalesce(json_extract(s.checkpoint,'$.maximum'),0) WHEN b.status IN ('pending','held') THEN b.amount_microusd ELSE coalesce(u.cost_microusd,0) END amount FROM execution_sessions s LEFT JOIN api_requests q ON q.session_id=s.id LEFT JOIN api_attempts a ON a.request_id=q.id LEFT JOIN budget_reservations b ON b.attempt_id=a.id LEFT JOIN usage_ledger u ON u.attempt_id=a.id WHERE s.started>=unixepoch('now','start of month')) SELECT coalesce(sum(amount) FILTER(WHERE started>=unixepoch('now','start of day')),0),coalesce(sum(amount),0) FROM costs",[],|r|Ok([r.get(0)?,r.get(1)?])).map_err(err)
}
pub fn guard(db: &Connection, employee: i64, maximum: i64) -> Result<()> {
    if !allowed(db, employee) {
        return Err("disabled");
    }
    let l = limits(db)?;
    let [day, month] = usage(db)?;
    if maximum <= 0
        || day.saturating_add(maximum) > l["daily"].as_i64().unwrap_or(0)
        || month.saturating_add(maximum) > l["monthly"].as_i64().unwrap_or(0)
    {
        return Err("budget");
    }
    Ok(())
}
pub fn history(db: &Connection, employee: i64, text: &str) -> Result<Vec<(Role, String)>> {
    let system = super::dispatch::identity(db, employee).map_err(|_| "employee")?;
    let mut left = 16384usize
        .checked_sub(system.len() + text.len() + 512)
        .ok_or("context")?;
    let mut q=db.prepare("SELECT m.id,c.speaker,coalesce(x.correction,m.body),x.pinned OR x.correction IS NOT NULL,x.correction IS NOT NULL
 FROM message_context x JOIN topics h ON h.id=x.topic AND h.active=1 JOIN message m ON m.id=x.id
 JOIN employee_models e ON e.employee_id=?1 AND x.shared=e.profile_id
 LEFT JOIN conversation_messages c ON c.message_id=m.id
 WHERE h.recipient='person:'||?1 AND x.excluded=0 ORDER BY 4 DESC,m.id DESC LIMIT 101").map_err(err)?;
    let mut chosen = vec![];
    let rows = q
        .query_map([employee], |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, Option<String>>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, bool>(3)?,
                r.get::<_, bool>(4)?,
            ))
        })
        .map_err(err)?;
    for row in rows {
        let (id, speaker, body, required, corrected) = row.map_err(err)?;
        if chosen.len() >= 64 || body.len() + 128 > left {
            if required {
                return Err("pinned");
            }
            break;
        }
        left -= body.len() + 128;
        chosen.push((
            id,
            if !corrected && speaker.as_deref() == Some("employee") {
                Role::Assistant
            } else {
                Role::User
            },
            body,
        ));
    }
    chosen.sort_by_key(|x| x.0);
    let mut out = vec![(Role::System, system)];
    out.extend(chosen.into_iter().map(|(_, r, s)| (r, s)));
    out.push((Role::User, text.trim().into()));
    Ok(out)
}
pub fn preview(db: &Connection, employee: i64, text: &str) -> Result<Value> {
    Ok(Value::Array(history(db,employee,text)?.into_iter().map(|(r,s)|json!({"role":match r{Role::System=>"System",Role::Assistant=>"Employee",_=>"Owner"},"text":s})).collect()))
}
pub fn manage(db: &Connection, employee: i64, op: &str, id: i64, body: &str) -> Result<Value> {
    let to = format!("person:{employee}");
    if !super::valid(db, &to, true) {
        return Err("employee");
    }
    ensure(db, &to)?;
    let topic: i64 = db
        .query_row(
            "SELECT id FROM topics WHERE recipient=? AND active=1",
            [&to],
            |r| r.get(0),
        )
        .map_err(err)?;
    if op == "preview" {
        return preview(db, employee, body);
    }
    if op!="list" && db.query_row("SELECT EXISTS(SELECT 1 FROM execution_sessions s JOIN conversation_threads h ON h.id=s.thread_id WHERE h.employee_id=? AND s.status='running')",[employee],|r|r.get::<_,bool>(0)).map_err(err)?{return Err("busy")}
    match op {
        "list" => {}
        "delete" | "deleteOther" => {
            // The command owns the transaction. Keep turn IDs and financial evidence.
            if (op=="delete")!=(id==topic) || !db.query_row("SELECT EXISTS(SELECT 1 FROM topics WHERE recipient=? AND id=?)",params![to,id],|r|r.get::<_,bool>(0)).map_err(err)? {
                return Err("changed");
            }
            if db.query_row("SELECT EXISTS(SELECT 1 FROM execution_sessions s JOIN conversation_threads h ON h.id=s.thread_id WHERE h.employee_id=? AND s.status='paused')",[employee],|r|r.get::<_,bool>(0)).map_err(err)?{return Err("busy")}
            db.execute("UPDATE execution_sessions SET checkpoint=NULL WHERE turn_id IN (
                SELECT c.turn_id FROM conversation_messages c JOIN message_context x ON c.message_id=x.id WHERE x.topic=?)",[id]).map_err(err)?;
            db.execute("DELETE FROM conversation_messages WHERE message_id IN (SELECT id FROM message_context WHERE topic=?)",[id]).map_err(err)?;
            db.execute("DELETE FROM material WHERE message IN (SELECT id FROM message_context WHERE topic=?)",[id]).map_err(err)?;
            db.execute("DELETE FROM message WHERE recipient=? AND id IN (SELECT id FROM message_context WHERE topic=?)",params![to,id]).map_err(err)?;
            if id==topic {db.execute("UPDATE topics SET active=0 WHERE id=?", [id])
                .map_err(err)?;
            if db.execute("UPDATE topics SET active=1 WHERE id=(SELECT max(id) FROM topics WHERE recipient=? AND archived=0 AND id<>?)",params![to,id]).map_err(err)?==0{db.execute(
                "INSERT INTO topics(recipient,title,active) VALUES(?,'',1)",
                [&to],
            )
            .map_err(err)?;
            }} db.execute("DELETE FROM topics WHERE id=?", [id])
                .map_err(err)?;
        }
        "new" | "archive" if db.query_row("SELECT title='' AND NOT EXISTS(SELECT 1 FROM message_context WHERE topic=?1) FROM topics WHERE id=?1",[topic],|r|r.get::<_,bool>(0)).map_err(err)?=>{},
        "new" | "archive" | "open" => {
            db.execute(
                "UPDATE topics SET active=0,archived=? WHERE id=?",
                params![op == "archive", topic],
            )
            .map_err(err)?;
            if op == "open" {
                if db
                    .execute(
                        "UPDATE topics SET active=1,archived=0 WHERE recipient=? AND id=?",
                        params![to, id],
                    )
                    .map_err(err)?
                    != 1
                {
                    return Err("topic");
                }
            } else {
                db.execute(
                    "INSERT INTO topics(recipient,title,active) VALUES(?,'',1)",
                    [&to],
                )
                .map_err(err)?;
            }
        }
        "rename" if !body.trim().is_empty() && body.len() <= 240 => {
            db.execute(
                "UPDATE topics SET title=? WHERE id=?",
                params![body.trim(), topic],
            )
            .map_err(err)?;
        }
        "pin" | "unpin" | "exclude" | "restore" | "correct" => {
            if body.len() > 8000 || body.contains('\0') {
                return Err("invalid");
            }
            if db.execute("UPDATE message_context SET pinned=CASE ?1 WHEN 'pin' THEN 1 WHEN 'unpin' THEN 0 WHEN 'exclude' THEN 0 ELSE pinned END,
 excluded=CASE ?1 WHEN 'exclude' THEN 1 WHEN 'restore' THEN 0 ELSE excluded END,
 shared=CASE WHEN ?1='restore' THEN (SELECT profile_id FROM employee_models WHERE employee_id=?2) ELSE shared END,
 correction=CASE WHEN ?1='correct' THEN nullif(trim(?3),'') ELSE correction END
 WHERE id=?4 AND topic=?5 AND (?1 IN ('exclude','restore') OR (excluded=0 AND shared=(SELECT profile_id FROM employee_models WHERE employee_id=?2)))",params![op,employee,body,id,topic]).map_err(err)?!=1{return Err("message")}
        }
        _ => return Err("invalid"),
    }
    // Empty untitled inactive topics have no history to recover. Keep explicitly named ones.
    db.execute("DELETE FROM topics WHERE recipient=? AND active=0 AND title='' AND NOT EXISTS(SELECT 1 FROM message_context x WHERE x.topic=topics.id)",[&to]).map_err(err)?;
    let mut q=db.prepare("SELECT id,title,active,archived,title='' AND NOT EXISTS(SELECT 1 FROM message_context WHERE topic=topics.id) FROM topics WHERE recipient=? ORDER BY active DESC,archived,id DESC").map_err(err)?;
    let topics=q.query_map([&to],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"title":r.get::<_,String>(1)?,"active":r.get::<_,bool>(2)?,"archived":r.get::<_,bool>(3)?,"empty":r.get::<_,bool>(4)?}))).map_err(err)?.collect::<rusqlite::Result<Vec<_>>>().map_err(err)?;
    let mut q=db.prepare("SELECT x.id,x.pinned,x.excluded OR x.shared IS NOT e.profile_id OR x.shared IS NULL,x.correction,m.body,CASE WHEN c.speaker='employee' AND json_extract(s.checkpoint,'$.large')=1 THEN json_object('model',json_extract(s.checkpoint,'$.model'),'cost',u.cost_microusd,'basis',coalesce(u.basis,'pending'),'input',u.input_tokens,'output',u.output_tokens,'cached',u.cached_tokens,'seconds',s.ended-s.started) END FROM message_context x JOIN topics h ON h.id=x.topic JOIN message m ON m.id=x.id LEFT JOIN employee_models e ON e.employee_id=?1
 LEFT JOIN conversation_messages c ON c.message_id=m.id
 LEFT JOIN execution_sessions s ON s.turn_id=c.turn_id
 LEFT JOIN api_requests q ON q.session_id=s.id LEFT JOIN api_attempts a ON a.request_id=q.id
 LEFT JOIN usage_ledger u ON u.attempt_id=a.id WHERE h.recipient=?2 AND h.active=1 ORDER BY m.id DESC LIMIT 500").map_err(err)?;
    let items=q.query_map(params![employee,to],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"pin":r.get::<_,bool>(1)?,"excluded":r.get::<_,bool>(2)?,"correction":r.get::<_,Option<String>>(3)?,"body":r.get::<_,String>(4)?,"receipt":r.get::<_,Option<String>>(5)?.and_then(|v|serde_json::from_str::<Value>(&v).ok())}))).map_err(err)?.collect::<rusqlite::Result<Vec<_>>>().map_err(err)?;
    Ok(json!({"topics":topics,"items":items}))
}
