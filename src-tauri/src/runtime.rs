use rusqlite::{params, Connection, TransactionBehavior};
use serde::Deserialize;
use serde_json::{json, Value};

// Only these local operations are exposed. A draft never starts a session.
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Request {
    List,
    Draft { employee: i64, objective: String },
    Archive { id: i64 },
}

pub fn recover(db: &mut Connection) -> rusqlite::Result<()> {
    let shared = crate::accounting::recovery_scope(db)?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    crate::accounting::interrupt(&tx, shared.as_deref())?;
    // Never replay interrupted work. Hold uncertain costs until reconciled.
    tx.execute_batch(
        "
 INSERT INTO execution_events(assignment_id,session_id,kind)
 SELECT assignment_id,id,'interrupted' FROM execution_sessions WHERE status='running' AND assignment_id IS NOT NULL;
 UPDATE execution_sessions SET status='interrupted',ended=unixepoch() WHERE status='running';
 UPDATE assignments SET status='interrupted' WHERE status='running';
 UPDATE api_attempts SET status='uncertain' WHERE status='dispatched';
 UPDATE budget_reservations SET status='pending' WHERE status='held'
 AND attempt_id IN (SELECT id FROM api_attempts WHERE status='uncertain');
 ",
    )?;
    tx.commit()
}

fn snapshot(db: &Connection) -> rusqlite::Result<Value> {
    let mut stmt = db.prepare(
        "SELECT a.id,e.name,e.retired,a.objective,a.status,
 (SELECT json_group_array(json_object('kind',kind,'created',created) ORDER BY id)
 FROM execution_events WHERE assignment_id=a.id)
 FROM assignments a JOIN employee e ON e.id=a.employee_id ORDER BY a.id DESC",
    )?;
    let items=stmt.query_map([],|row|{
 let events:String=row.get(5)?;
 Ok(json!({"id":row.get::<_,i64>(0)?,"name":row.get::<_,String>(1)?,
 "retired":row.get::<_,bool>(2)?,"objective":row.get::<_,String>(3)?,
 "status":row.get::<_,String>(4)?,"events":serde_json::from_str::<Value>(&events).map_err(|_|rusqlite::Error::InvalidQuery)?}))
 })?.collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(Value::Array(items))
}

pub fn run(db: &mut Connection, request: Request) -> Result<Value, &'static str> {
    run_checked(db, request, crate::providers::platform::read)
}

pub(crate) fn run_checked(
    db: &mut Connection,
    request: Request,
    read: fn(crate::providers::Provider, &str) -> Result<String, &'static str>,
) -> Result<Value, &'static str> {
    let storage = |_: rusqlite::Error| "storage";
    if matches!(request, Request::List) {
        return snapshot(db).map_err(storage);
    }
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(storage)?;
    let (id, event) = match request {
        Request::Draft {
            employee,
            objective,
        } => {
            let text = objective.trim();
            if text.is_empty() || text.contains('\0') || text.chars().count() > 2000 {
                return Err("objective");
            }
            crate::providers::employee::check_connection(&tx, employee, read)?;
            if tx.execute("INSERT INTO assignments(employee_id,objective) SELECT id,? FROM employee WHERE id=? AND retired=0",params![text,employee]).map_err(storage)?!=1{return Err("employee");}
            (tx.last_insert_rowid(), "draft")
        }
        Request::Archive { id } => {
            if tx
                .execute(
                    "UPDATE assignments SET status='archived' WHERE id=? AND status='draft'",
                    [id],
                )
                .map_err(storage)?
                != 1
            {
                return Err("state");
            }
            (id, "archived")
        }
        Request::List => unreachable!(),
    };
    tx.execute(
        "INSERT INTO execution_events(assignment_id,kind) VALUES(?,?)",
        params![id, event],
    )
    .map_err(storage)?;
    let result = snapshot(&tx).map_err(storage)?;
    tx.commit().map_err(storage)?;
    Ok(result)
}

#[cfg(test)]
#[path = "runtime_tests.rs"]
mod tests;
