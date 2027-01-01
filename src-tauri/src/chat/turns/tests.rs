use super::*;
use crate::{runtime, store};
use rusqlite::{OpenFlags, TransactionBehavior};
use std::path::Path;

const SEED:&str="
INSERT INTO department(id,name,theme) VALUES(1,'Test',1);
INSERT INTO employee(id,name,role,look,team,seat) VALUES(1,'A','Dev',1,1,0),(2,'B','Dev',1,1,1);
INSERT INTO provider_connections(alias,provider,enabled,health) VALUES('test','openai',1,'verified');
INSERT INTO model_profiles(connection_id,model) VALUES(1,'offline');
INSERT INTO employee_models(employee_id,profile_id) VALUES(1,1);";

fn submit(db: &mut Connection, h: &str, k: &str, text: &str) -> Result<Submission> {
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .unwrap();
    let result = begin(&tx, h, k, text)?;
    tx.commit().unwrap();
    Ok(result)
}

fn count(db: &Connection, sql: &str) -> i64 {
    db.query_row(sql, [], |r| r.get(0)).unwrap()
}

#[test]
fn boundaries_and_isolation() {
    let mut a = store::open(Path::new(":memory:")).unwrap();
    let b = store::open(Path::new(":memory:")).unwrap();
    for db in [&a, &b] {
        db.execute_batch(SEED).unwrap();
    }
    let h = thread(&a, 1).unwrap();
    assert_eq!(
        submit(&mut a, &thread(&b, 1).unwrap(), "a", "text"),
        Err("employee")
    );
    let empty = thread(&a, 2).unwrap();
    assert_eq!(submit(&mut a, &empty, "a", "text"), Err("notConnected"));
    for text in ["", "  ", "test\0secret", &"a".repeat(8001)] {
        assert_eq!(submit(&mut a, &h, "a", text), Err("invalid"));
    }
    for key in ["", "invalid key", &"x".repeat(129)] {
        assert_eq!(submit(&mut a, &h, key, "text"), Err("invalid"));
    }
    assert_eq!(count(&a, "SELECT count(*) FROM message"), 0);
    let key = "k".repeat(128);
    let text = "한".repeat(8000);
    assert_eq!(submit(&mut a, &h, &key, &text), Ok(Submission::Created(1)));
    for _ in 0..100 {
        assert_eq!(submit(&mut a, &h, &key, &text), Ok(Submission::Existing(1)));
    }
    assert_eq!(
        submit(&mut a, &h, &key, "synthetic-secret"),
        Err("conflict")
    );
    assert_eq!(submit(&mut a, &empty, &key, &text), Err("conflict"));
    assert_eq!(submit(&mut a, &h, "second", "new"), Err("busy"));
    assert_eq!(count(&a, "SELECT count(*) FROM message"), 1);
    assert_eq!(count(&a, "SELECT count(*) FROM assignments"), 0);
    assert_eq!(count(&a, "SELECT count(*) FROM api_requests"), 0);
    assert_eq!(count(&b, "SELECT count(*) FROM message"), 0);
    a.execute_batch("UPDATE employee SET retired=1 WHERE id=1")
        .unwrap();
    assert_eq!(submit(&mut a, &h, "third", "new"), Err("employee"));
    assert_eq!(thread(&a, 1), Err("employee"));
    assert_eq!(
        count(
            &a,
            "SELECT count(*) FROM message WHERE recipient='person:1'"
        ),
        1
    );
    println!("100 duplicates -> 1 owner message, 0 assignments, 0 API requests");
}

#[test]
fn mixed_origins_and_disconnect() {
    let mut db = store::open(Path::new(":memory:")).unwrap();
    db.execute_batch(SEED).unwrap();
    let h = thread(&db, 1).unwrap();
    db.execute_batch("INSERT INTO assignments(employee_id,objective,status) VALUES(1,'test','running');
        INSERT INTO execution_sessions(assignment_id,profile_id,status) VALUES(1,1,'running');
        CREATE TRIGGER fault BEFORE INSERT ON execution_sessions BEGIN SELECT RAISE(ABORT,'fault'); END;").unwrap();
    assert_eq!(submit(&mut db, &h, "a", "test"), Err("storage"));
    assert_eq!(count(&db, "SELECT count(*) FROM conversation_turns"), 0);
    assert_eq!(count(&db, "SELECT count(*) FROM message"), 0);
    db.execute_batch("DROP TRIGGER fault").unwrap();
    assert_eq!(submit(&mut db, &h, "a", "test"), Ok(Submission::Created(2)));
    assert!(db
        .execute(
            "UPDATE execution_sessions SET assignment_id=1 WHERE id=2",
            []
        )
        .is_err());
    assert!(db
        .execute(
            "UPDATE execution_sessions SET assignment_id=NULL WHERE id=1",
            []
        )
        .is_err());
    db.execute_batch("INSERT INTO message(recipient,body) VALUES('person:2','wrong')")
        .unwrap();
    assert!(db
        .execute(
            "INSERT INTO conversation_messages VALUES(2,1,'employee')",
            []
        )
        .is_err());
    db.execute_batch("UPDATE provider_connections SET enabled=0")
        .unwrap();
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM execution_sessions WHERE status='paused'"
        ),
        2
    );
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM execution_events WHERE kind='connection_lost'"
        ),
        1
    );
}

fn inspect(path: &Path) -> (i64, i64, i64, i64) {
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    (
        count(&db, "PRAGMA user_version"),
        count(&db, "SELECT count(*) FROM message"),
        count(&db, "SELECT count(*) FROM execution_sessions"),
        count(&db, "SELECT count(*) FROM api_requests"),
    )
}

#[test]
fn upgrade_rollback_and_restart() {
    let root = std::env::temp_dir().join(format!(
        "pf-turns-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir(&root).unwrap();
    let path = root.join("test.db");
    let db = Connection::open(&path).unwrap();
    for sql in [
        include_str!("../../schema.sql"),
        include_str!("../../chat.sql"),
        "ALTER TABLE employee ADD COLUMN retired INTEGER NOT NULL DEFAULT 0;",
        include_str!("../../runtime.sql"),
        include_str!("../../providers.sql"),
        include_str!("../../employee_models.sql"),
        include_str!("../../readiness.sql"),
        SEED,
    ] {
        db.execute_batch(sql).unwrap();
    }
    db.execute_batch("INSERT INTO message(recipient,body) VALUES('person:1','legacy');
        INSERT INTO material(message,name,voice,content) VALUES(1,'note',0,x'4142');
        INSERT INTO assignments(employee_id,objective,status) VALUES(1,'old','running');
        INSERT INTO execution_sessions(assignment_id,profile_id,status,max_output) VALUES(1,1,'running',128);
        INSERT INTO execution_events(assignment_id,session_id,kind) VALUES(1,1,'start');
        INSERT INTO api_requests(session_id,purpose) VALUES(1,'old');
        INSERT INTO api_attempts(request_id,attempt,status) VALUES(1,1,'completed');
        INSERT INTO artifacts(session_id,path,digest) VALUES(1,'demo','digest');
        CREATE TABLE one_active_conversation(id INTEGER);").unwrap();
    drop(db);
    let before = inspect(&path);
    assert_eq!(before, (12, 1, 1, 1));
    assert!(store::open(&path).is_err());
    assert_eq!(inspect(&path), before);
    Connection::open(&path)
        .unwrap()
        .execute_batch("DROP TABLE one_active_conversation")
        .unwrap();
    let mut db = store::open(&path).unwrap();
    assert_eq!(count(&db, "PRAGMA foreign_keys"), 1);
    assert_eq!(
        count(&db, "SELECT count(*) FROM pragma_foreign_key_check"),
        0
    );
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM execution_sessions WHERE max_output=128"
        ),
        1
    );
    let h = thread(&db, 1).unwrap();
    assert_eq!(
        submit(&mut db, &h, "request-1", "Hello"),
        Ok(Submission::Created(2))
    );
    let after = inspect(&path);
    assert_eq!(after, (13, 2, 2, 1));
    drop(db);
    let mut db = store::open(&path).unwrap();
    runtime::recover(&mut db).unwrap();
    assert_eq!(thread(&db, 1).unwrap(), h);
    assert_eq!(
        submit(&mut db, &h, "request-1", "Hello"),
        Ok(Submission::Existing(2))
    );
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM execution_sessions WHERE status='interrupted'"
        ),
        2
    );
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM execution_events WHERE kind='interrupted'"
        ),
        1
    );
    assert_eq!(count(&db,"SELECT count(*) FROM message m JOIN material f ON f.message=m.id WHERE m.body='legacy' AND hex(f.content)='4142'"),1);
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM conversation_messages WHERE speaker='owner' AND message_id=2"
        ),
        1
    );
    drop(db);
    let restart = inspect(&path);
    assert_eq!(restart, after);
    println!("READ ONLY (version, messages, sessions, API requests) before {before:?} after {after:?} restart {restart:?}");
    for item in std::fs::read_dir(&root).unwrap() {
        std::fs::remove_file(item.unwrap().path()).unwrap();
    }
    std::fs::remove_dir(root).unwrap();
}

#[test]
fn concurrent_submit() {
    let path = std::env::temp_dir().join(format!(
        "pf-race-{}-{}.db",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    let db = store::open(&path).unwrap();
    db.execute_batch(SEED).unwrap();
    let h = thread(&db, 1).unwrap();
    let barrier = std::sync::Barrier::new(8);
    std::thread::scope(|scope| {
        let handles: Vec<_> = (0..8)
            .map(|_| {
                scope.spawn(|| {
                    let mut conn = store::open(&path).unwrap();
                    barrier.wait();
                    submit(&mut conn, &h, "race", "same").unwrap()
                })
            })
            .collect();
        let results: Vec<_> = handles.into_iter().map(|j| j.join().unwrap()).collect();
        assert_eq!(
            results
                .iter()
                .filter(|v| **v == Submission::Created(1))
                .count(),
            1
        );
        assert_eq!(
            results
                .iter()
                .filter(|v| **v == Submission::Existing(1))
                .count(),
            7
        );
    });
    assert_eq!(inspect(&path), (13, 1, 1, 0));
    db.execute_batch(
        "INSERT INTO message(recipient,body) VALUES('person:1','simulated reply');
        INSERT INTO conversation_messages VALUES(2,1,'employee');
        UPDATE execution_sessions SET status='completed' WHERE id=1;",
    )
    .unwrap();
    assert_eq!(
        count(
            &db,
            "SELECT count(*) FROM conversation_messages WHERE turn_id=1"
        ),
        2
    );
    assert!(db
        .execute(
            "INSERT INTO conversation_messages VALUES(1,1,'employee')",
            []
        )
        .is_err());
    drop(db);
    std::fs::remove_file(path).unwrap();
    println!("8 concurrent submits -> 1 created, 7 deduplicated");
}
