use super::*;
use crate::store;

fn employee(db: &Connection) {
    db.execute_batch(
        "INSERT INTO department(id,name,theme) VALUES(7,'Engineering',1);
 INSERT INTO placement VALUES(7,0);
 INSERT INTO employee(id,name,role,look,team,seat) VALUES(42,'민지','Engineer',2,7,0);",
    )
    .unwrap();
}

#[test]
fn migrate_v8_and_restart() {
    let root = std::env::temp_dir().join(format!(
        "pf-runtime-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir(&root).unwrap();
    let path = root.join("office.db");
    let old = Connection::open(&path).unwrap();
    old.execute_batch(include_str!("schema.sql")).unwrap();
    old.execute_batch(include_str!("layout.sql")).unwrap();
    old.execute_batch(include_str!("chat.sql")).unwrap();
    old.execute_batch(include_str!("department.sql")).unwrap();
    old.execute_batch(
        "ALTER TABLE employee ADD COLUMN retired INTEGER NOT NULL DEFAULT 0;
 INSERT INTO message VALUES(33,'person:42','안녕',1);
 INSERT INTO material VALUES(1,33,'note',0,x'4142');
 PRAGMA user_version=8;",
    )
    .unwrap();
    employee(&old);
    drop(old);
    let mut db = store::open(&path).unwrap();
    let backup = std::fs::read_dir(&root)
        .unwrap()
        .flatten()
        .map(|e| e.path())
        .find(|p| p != &path)
        .unwrap();
    let copy = Connection::open(&backup).unwrap();
    assert_eq!(
        copy.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        8
    );
    drop(copy);
    assert_eq!(
        run(
            &mut db,
            Request::Draft {
                employee: 42,
                objective: "Compare two quotes".into()
            }
        ),
        Err("notConnected")
    );
    db.execute_batch(
        "INSERT INTO assignments(employee_id,objective) VALUES(42,'Compare two quotes')",
    )
    .unwrap();
    let draft = run(&mut db, Request::List).unwrap();
    assert_eq!(draft[0]["objective"], "Compare two quotes");
    drop(db);
    let mut db = store::open(&path).unwrap();
    recover(&mut db).unwrap();
    assert_eq!(run(&mut db, Request::List).unwrap(), draft);
    assert_eq!(db.query_row("SELECT body||hex(content) FROM message JOIN material ON material.message=message.id WHERE recipient='person:42'",[],|r|r.get::<_,String>(0)).unwrap(),"안녕4142");
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        12
    );
    assert_eq!(std::fs::read_dir(&root).unwrap().count(), 2);
    drop(db);
    std::fs::remove_file(backup).unwrap();
    std::fs::remove_file(path).unwrap();
    std::fs::remove_dir(root).unwrap();
}

#[test]
fn draft_boundaries_and_atomic_events() {
    let mut db = store::open(std::path::Path::new(":memory:")).unwrap();
    employee(&db);
    for (id, text) in [
        (42, "  "),
        (77, "invalid"),
        (42, "a\0b"),
        (42, &"x".repeat(2001)),
    ] {
        assert!(run(
            &mut db,
            Request::Draft {
                employee: id,
                objective: text.into()
            }
        )
        .is_err());
    }
    assert!(serde_json::from_str::<Request>(r#"{"kind":"execute"}"#).is_err());
    assert_eq!(
        run(
            &mut db,
            Request::Draft {
                employee: 42,
                objective: "Test".into()
            }
        ),
        Err("notConnected")
    );
    db.execute_batch("INSERT INTO assignments(employee_id,objective) VALUES(42,'Test'); INSERT INTO execution_events(assignment_id,kind) VALUES(1,'draft');").unwrap();
    db.execute_batch("UPDATE employee SET retired=1; CREATE TRIGGER fail_event BEFORE INSERT ON execution_events BEGIN SELECT RAISE(ABORT,'test'); END;").unwrap();
    assert_eq!(run(&mut db, Request::Archive { id: 1 }), Err("storage"));
    db.execute_batch("DROP TRIGGER fail_event;").unwrap();
    assert_eq!(
        run(
            &mut db,
            Request::Draft {
                employee: 42,
                objective: "Test".into()
            }
        ),
        Err("employee")
    );
    let items = run(&mut db, Request::Archive { id: 1 }).unwrap();
    assert_eq!(items[0]["events"][1]["kind"], "archived");
    assert_eq!(run(&mut db, Request::Archive { id: 1 }), Err("state"));
    assert_eq!(
        db.query_row("SELECT count(*) FROM api_requests", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        0
    );
}

#[test]
fn recovery_is_idempotent_and_keeps_uncertain_costs() {
    let mut db = store::open(std::path::Path::new(":memory:")).unwrap();
    employee(&db);
    db.execute_batch("INSERT INTO provider_connections(alias,provider) VALUES('test','offline');
 INSERT INTO model_profiles(connection_id,model) VALUES(1,'fixture');
 INSERT INTO employee_models(employee_id,profile_id) VALUES(42,1);
 INSERT INTO assignments(employee_id,objective,status) VALUES(42,'test','running');
 INSERT INTO execution_sessions(assignment_id,profile_id,status,checkpoint) VALUES(1,1,'running','step1');
 INSERT INTO api_requests(session_id,purpose) VALUES(1,'test');
 INSERT INTO api_attempts(request_id,attempt,status) VALUES(1,1,'dispatched');
 INSERT INTO budget_reservations VALUES(1,123,'held');").unwrap();
    for _ in 0..2 {
        recover(&mut db).unwrap();
    }
    let items = run(&mut db, Request::List).unwrap();
    assert_eq!(items[0]["events"].as_array().unwrap().len(), 1);
    assert_eq!(items[0]["status"], "interrupted");
    assert!(db.query_row("SELECT s.status='interrupted' AND s.checkpoint='step1' AND a.status='uncertain' AND b.status='pending' AND b.amount_microusd=123 AND NOT EXISTS(SELECT 1 FROM usage_ledger) FROM execution_sessions s,api_attempts a,budget_reservations b",[],|r|r.get::<_,bool>(0)).unwrap());
}
