use crate::store::{self, Action};
use rusqlite::Connection;
use serde_json::{json, Value};

fn seed(db: &Connection) {
    db.execute_batch(r#"
    INSERT INTO provider_connections(id,alias,provider,enabled,health,vault_ref,catalog)
    VALUES(1,'openai','openai',1,'verified','private-fixture-ref','["alpha","beta","gpt-4o",{"id":"old","deprecated":true}]'),
    (2,'openrouter','openrouter',1,'verified','private-other-ref','["vendor/model","openrouter/auto","typesafe/jev"]');
    INSERT INTO model_profiles(connection_id,model) VALUES(1,'alpha');
    UPDATE runtime_settings SET default_profile=1;
    "#).unwrap();
}
fn fixture() -> Connection {
    let db = store::open_with_defaults(std::path::Path::new(":memory:"), true).unwrap();
    seed(&db);
    db
}
fn save(db: &mut Connection, id: Option<i64>, assignment: Value) -> Result<Value, &'static str> {
    let a = json!({"kind":if id.is_some(){"edit"}else{"employee"},"id":id,"team":1,"name":if id.is_some(){"Edited"}else{"Sam"},"role":"Engineer","look":2,"assignment":assignment});
    store::run(db, serde_json::from_value(a).map_err(|_| "invalid")?)
}
fn fixed(model: &str, limit: u32) -> Value {
    json!({"mode":"fixed","provider":"openai","model":model,"maxOutput":limit})
}
fn inspect(db: &Connection) -> Vec<(i64, String, Option<i64>)> {
    db.prepare("SELECT employee_id,model,max_output FROM employee_models JOIN model_profiles ON profile_id=id ORDER BY employee_id").unwrap()
      .query_map([],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap().collect::<rusqlite::Result<_>>().unwrap()
}

#[test]
fn restart_and_session_snapshot() {
    let file = std::env::temp_dir().join(format!(
        "pf-model-{}-{}.db",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    let mut db = store::open_with_defaults(&file, true).unwrap();
    seed(&db);
    println!("Before hire: {:?}", inspect(&db));
    let hired = save(&mut db, None, Value::Null).unwrap();
    assert_eq!(hired["people"][0]["assignment"]["model"], "alpha");
    assert!(!hired.to_string().contains("private-"));
    println!("Hire from default: {:?}", inspect(&db));
    save(&mut db, Some(1), fixed("alpha", 128)).unwrap();
    db.execute_batch(
        "INSERT INTO assignments(employee_id,objective,status) VALUES(1,'demo','running');
        INSERT INTO execution_sessions(assignment_id,profile_id,status) VALUES(1,1,'running');
        UPDATE runtime_settings SET default_profile=NULL;",
    )
    .unwrap();
    save(&mut db, Some(1), fixed("beta", 512)).unwrap();
    let snapshot = || {
        db.query_row("SELECT model,max_output FROM execution_sessions s JOIN model_profiles p ON s.profile_id=p.id WHERE s.status='running'",[],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?))).unwrap()
    };
    assert_eq!(snapshot(), ("alpha".to_owned(), 128));
    println!(
        "After override: {:?} | running session: {:?}",
        inspect(&db),
        snapshot()
    );
    drop(db);
    let db =
        Connection::open_with_flags(&file, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    assert_eq!(inspect(&db), vec![(1, "beta".into(), Some(512))]);
    println!("Read-only reopen: {:?}", inspect(&db));
    drop(db);
    let mut db = store::open(&file).unwrap();
    let office = store::run(&mut db, Action::Load).unwrap();
    assert_eq!(
        office["people"][0]["assignment"],
        json!({"provider":"openai","model":"beta","maxOutput":512})
    );
    drop(db);
    std::fs::remove_file(file).unwrap();
}

#[test]
fn optional_hire_and_disconnect() {
    let mut db = fixture();
    save(&mut db, None, json!({"mode":"none"})).unwrap();
    assert!(inspect(&db).is_empty());
    save(&mut db, None, Value::Null).unwrap();
    db.execute_batch(
        "UPDATE provider_connections SET enabled=0,health='disconnected',vault_ref=NULL WHERE id=1",
    )
    .unwrap();
    assert_eq!(save(&mut db, Some(2), fixed("beta", 1)), Err("model"));
    save(&mut db, Some(2), Value::Null).unwrap();
    assert_eq!(inspect(&db), vec![(2, "alpha".into(), None)]);
    save(
        &mut db,
        Some(2),
        json!({"mode":"fixed","provider":"openrouter","model":"vendor/model"}),
    )
    .unwrap();
    assert_eq!(inspect(&db)[0].1, "vendor/model");
    save(&mut db, Some(2), json!({"mode":"none"})).unwrap();
    assert!(inspect(&db).is_empty());
    println!("PASS unconfigured hire, disconnected profile kept, explicit replacement and clear");
}

#[test]
fn atomic_failure_and_limits() {
    let mut db = fixture();
    save(&mut db, None, fixed("alpha", 1)).unwrap();
    for choice in [
        fixed("old", 2),
        fixed("gpt-4o", 2),
        fixed("unknown", 2),
        fixed("alpha", 0),
        fixed("beta", 16385),
        json!({"mode":"fixed","provider":"openrouter","model":"openrouter/auto"}),
        json!({"mode":"fixed","provider":"openrouter","model":"typesafe/jev"}),
        json!({"mode":"fixed","provider":"openai","model":"alpha","effort":"high"}),
        json!({"mode":"fixed","provider":"openai","model":"alpha","key":"private-fixture"}),
    ] {
        assert!(save(&mut db, Some(1), choice.clone()).is_err());
        assert!(save(&mut db, None, choice).is_err());
    }
    let v = store::run(&mut db, Action::Load).unwrap();
    assert_eq!(v["people"].as_array().unwrap().len(), 1);
    assert_eq!(v["people"][0]["name"], "Sam");
    assert_eq!(inspect(&db), vec![(1, "alpha".into(), Some(1))]);
    save(&mut db, Some(1), fixed("beta", 16384)).unwrap();
    store::run(&mut db, Action::Fire { id: 1, team: 1 }).unwrap();
    assert!(save(&mut db, Some(1), fixed("alpha", 3)).is_err());
    println!(
        "PASS rollback, retired models, unsupported controls, limits, no editing retired employees"
    );
}

#[test]
fn full_department_edits() {
    let mut db = fixture();
    for _ in 0..32 {
        save(&mut db, None, Value::Null).unwrap();
    }
    assert_eq!(save(&mut db, None, Value::Null), Err("full"));
    let start = std::time::Instant::now();
    for n in 0..200 {
        save(
            &mut db,
            Some(1 + n % 32),
            fixed(if n % 2 == 0 { "alpha" } else { "beta" }, 1 + n as u32),
        )
        .unwrap();
    }
    let elapsed = start.elapsed();
    let rows = inspect(&db);
    assert_eq!(rows.len(), 32);
    for (id, model, cap) in rows {
        let last = (id - 1) + 32 * ((200 - id) / 32);
        assert_eq!(cap, Some(1 + last));
        assert_eq!(model, if last % 2 == 0 { "alpha" } else { "beta" });
    }
    assert_eq!(
        db.query_row("SELECT count(*) FROM model_profiles", [], |r| r
            .get::<_, usize>(0))
            .unwrap(),
        2
    );
    save(&mut db, Some(1), json!({"mode":"none"})).unwrap();
    assert_eq!(inspect(&db).len(), 31);
    println!("PASS 200 edits / 32 employees / 2 profiles in {elapsed:?}, follow-up clear passed");
}

#[test]
fn v10_upgrade() {
    let root = std::env::temp_dir().join(format!(
        "pf-model-upgrade-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir(&root).unwrap();
    let file = root.join("office.db");
    let db = Connection::open(&file).unwrap();
    db.execute_batch(include_str!("schema.sql")).unwrap();
    db.execute_batch(include_str!("runtime.sql")).unwrap();
    db.execute_batch(include_str!("providers.sql")).unwrap();
    seed(&db);
    db.execute_batch("INSERT INTO department VALUES(1,'Dev',1); INSERT INTO employee VALUES(1,'A','B',1,1,0); INSERT INTO employee_models VALUES(1,1);").unwrap();
    drop(db);
    let db = store::open(&file).unwrap();
    assert_eq!(inspect(&db), vec![(1, "alpha".into(), None)]);
    drop(db);
    let backup = std::fs::read_dir(&root)
        .unwrap()
        .flatten()
        .map(|e| e.path())
        .find(|path| path != &file)
        .unwrap();
    let copy =
        Connection::open_with_flags(&backup, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    assert_eq!(
        copy.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        10
    );
    drop(copy);
    std::fs::remove_file(backup).unwrap();
    std::fs::remove_file(file).unwrap();
    std::fs::remove_dir(root).unwrap();
}
