// Internal storage only. The conversation command stays local until the guarded
// inference path can reserve budget and recheck readiness in the same transaction.
use rusqlite::{params, Connection, OptionalExtension, Transaction};

type Result<T> = std::result::Result<T, &'static str>;
fn storage(_: rusqlite::Error) -> &'static str {
    "storage"
}

pub(crate) fn thread(db: &Connection, employee: i64) -> Result<String> {
    db.execute(
        "INSERT INTO conversation_threads(employee_id)
        SELECT id FROM employee WHERE id=? AND retired=0 ON CONFLICT DO NOTHING",
        [employee],
    )
    .map_err(storage)?;
    db.query_row(
        "SELECT h.id FROM conversation_threads h JOIN employee e ON e.id=h.employee_id
        WHERE e.id=? AND e.retired=0",
        [employee],
        |r| r.get(0),
    )
    .optional()
    .map_err(storage)?
    .ok_or("employee")
}

#[derive(Debug, PartialEq)]
pub(crate) enum Submission {
    Created(i64),
    Existing(i64),
}

// Caller owns the immediate transaction and must roll it back on any error.
// Only Created can advance to reservation. A duplicate never initiates a retry.
pub(crate) fn begin(
    tx: &Transaction<'_>,
    thread: &str,
    key: &str,
    body: &str,
) -> Result<Submission> {
    if key.is_empty()
        || key.len() > 128
        || !key
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_".contains(&b))
        || body.trim().is_empty()
        || body.contains('\0')
        || body.chars().count() > 8000
    {
        return Err("invalid");
    }
    let body = body.trim();
    let employee: i64 = tx
        .query_row(
            "SELECT e.id FROM conversation_threads h JOIN employee e ON e.id=h.employee_id
        WHERE h.id=? AND e.retired=0",
            [thread],
            |r| r.get(0),
        )
        .optional()
        .map_err(storage)?
        .ok_or("employee")?;
    let prior = tx
        .query_row(
            "SELECT s.id,t.thread_id=? AND m.body=? FROM conversation_turns t
        JOIN execution_sessions s ON s.turn_id=t.id JOIN conversation_messages c ON c.turn_id=t.id
        JOIN message m ON m.id=c.message_id WHERE c.speaker='owner' AND t.client_key=?",
            params![thread, body, key],
            |r| Ok((r.get::<_, i64>(0)?, r.get::<_, bool>(1)?)),
        )
        .optional()
        .map_err(storage)?;
    if let Some((id, same)) = prior {
        return if same {
            Ok(Submission::Existing(id))
        } else {
            Err("conflict")
        };
    }
    if tx.query_row("SELECT EXISTS(SELECT 1 FROM execution_sessions WHERE thread_id=? AND status IN ('running','paused'))",[thread],|r|r.get::<_,bool>(0)).map_err(storage)? {
        return Err("busy");
    }
    let profile: i64 = tx
        .query_row(
            "SELECT profile_id FROM employee_models WHERE employee_id=?",
            [employee],
            |r| r.get(0),
        )
        .optional()
        .map_err(storage)?
        .ok_or("notConnected")?;
    tx.execute(
        "INSERT INTO conversation_turns(thread_id,client_key) VALUES(?,?)",
        params![thread, key],
    )
    .map_err(storage)?;
    let turn = tx.last_insert_rowid();
    tx.execute(
        "INSERT INTO message(recipient,body) VALUES(?,?)",
        params![format!("person:{employee}"), body],
    )
    .map_err(storage)?;
    tx.execute(
        "INSERT INTO conversation_messages(message_id,turn_id,speaker) VALUES(?,?,'owner')",
        params![tx.last_insert_rowid(), turn],
    )
    .map_err(storage)?;
    tx.execute("INSERT INTO execution_sessions(thread_id,turn_id,profile_id,status) VALUES(?,?,?,'running')",params![thread,turn,profile]).map_err(storage)?;
    Ok(Submission::Created(tx.last_insert_rowid()))
}

#[cfg(test)]
mod tests;
