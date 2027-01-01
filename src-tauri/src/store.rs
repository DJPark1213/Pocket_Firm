#[path = "plan.rs"]
mod plan;
use rusqlite::{params, Connection, TransactionBehavior};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Action {
    Load,
    Post {
        team: i64,
        author: Option<i64>,
        body: String,
    },
    Remove {
        team: i64,
        id: i64,
    },
    Meet {
        team: i64,
        topic: String,
        attendees: Vec<i64>,
    },
    End {
        team: i64,
    },
    Plan {
        revision: i64,
        floors: Vec<plan::Floor>,
        additions: Vec<plan::Addition>,
        #[serde(default)]
        edits: Vec<plan::Addition>,
    },
    Appearance {
        role: String,
        look: u8,
    },
    Settings {
        name: String,
        language: String,
    },
    Department {
        name: String,
        theme: u8,
        slot: u32,
    },
    Edit {
        assignment: Option<crate::providers::employee::Selection>,
        id: i64,
        team: i64,
        name: String,
        role: String,
        look: u8,
    },
    Fire {
        id: i64,
        team: i64,
    },
    Employee {
        assignment: Option<crate::providers::employee::Selection>,
        name: String,
        role: String,
        look: u8,
        team: i64,
    },
}

fn clean(text: &str) -> Result<&str, &'static str> {
    let raw = text.trim();
    if raw.is_empty() || raw.chars().count() > 36 || raw.chars().any(char::is_control) {
        Err("invalid")
    } else {
        Ok(raw)
    }
}

#[cfg(test)]
pub fn open(path: &std::path::Path) -> rusqlite::Result<Connection> {
    open_with_defaults(path, false)
}

pub fn open_with_defaults(path: &std::path::Path, furnished: bool) -> rusqlite::Result<Connection> {
    let existing = path.is_file();
    let mut db = Connection::open(path)?;
    db.execute_batch("PRAGMA foreign_keys=ON;")?;
    let version: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version > 13 {
        return Err(rusqlite::Error::InvalidQuery);
    }
    if version < 13 {
        if existing {
            let mut backup =
                path.with_extension(format!("before-layout-{}.db", std::process::id()));
            if version >= 8 || backup.exists() {
                let nonce = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_nanos();
                backup = path.with_extension(format!("before-runtime-{nonce}.db"));
            }
            db.execute("VACUUM INTO ?1", [backup.to_string_lossy().as_ref()])?;
        }
        // Rebuild the sessions parent in isolation, then check all child references.
        db.execute_batch("PRAGMA foreign_keys=OFF;")?;
        let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
        if version == 0 {
            tx.execute_batch(include_str!("schema.sql"))?;
            tx.execute_batch(include_str!("layout.sql"))?;
        }
        if version < 2 {
            tx.execute_batch("CREATE TABLE floor_plan (revision INTEGER NOT NULL,floors TEXT); INSERT INTO floor_plan VALUES(0,NULL); PRAGMA user_version=2;")?;
        }
        if version < 3 {
            tx.execute_batch(include_str!("department.sql"))?;
        }
        if version < 4 {
            tx.execute_batch(include_str!("chat.sql"))?;
        }
        if version < 5 {
            // Keep the original constrained look IDs and all employee references intact.
            tx.execute_batch("ALTER TABLE employee ADD COLUMN palette INTEGER NOT NULL DEFAULT 0 CHECK(palette IN (0,1));
                          ALTER TABLE executive ADD COLUMN palette INTEGER NOT NULL DEFAULT 0 CHECK(palette IN (0,1));
                          ALTER TABLE department ADD COLUMN family INTEGER NOT NULL DEFAULT 0 CHECK(family BETWEEN 0 AND 2);
                          ALTER TABLE department ADD COLUMN korean TEXT;
                          PRAGMA user_version=5;")?;
        }
        if version < 7 {
            if version == 6 {
                for table in ["employee", "executive"] {
                    tx.execute_batch(&format!("ALTER TABLE {table} RENAME COLUMN extended_look TO old_look;
                 ALTER TABLE {table} ADD COLUMN extended_look INTEGER CHECK(extended_look BETWEEN 16 AND 59);
                 UPDATE {table} SET extended_look=old_look;
                 ALTER TABLE {table} DROP COLUMN old_look;"))?;
                }
            } else {
                tx.execute_batch("ALTER TABLE employee ADD COLUMN extended_look INTEGER CHECK(extended_look BETWEEN 16 AND 59);
                          ALTER TABLE executive ADD COLUMN extended_look INTEGER CHECK(extended_look BETWEEN 16 AND 59);
                          ")?;
            }
            tx.execute_batch(
                "CREATE TABLE department_usage (
            team INTEGER PRIMARY KEY REFERENCES department(id) ON DELETE CASCADE,
            tokens INTEGER NOT NULL CHECK(tokens>=0)
        ); PRAGMA user_version=7;",
            )?;
        }
        if version < 8 {
            tx.execute_batch("ALTER TABLE employee ADD COLUMN retired INTEGER NOT NULL DEFAULT 0 CHECK(retired IN (0,1)); PRAGMA user_version=8;")?;
        }
        if version < 9 {
            tx.execute_batch(include_str!("runtime.sql"))?;
        }
        if version < 10 {
            tx.execute_batch(include_str!("providers.sql"))?;
        }
        if version < 11 {
            tx.execute_batch(include_str!("employee_models.sql"))?;
        }
        // Preserve prior session snapshots. New runs use model metadata.
        if version < 12 {
            tx.execute_batch(include_str!("readiness.sql"))?;
        }
        tx.execute_batch(include_str!("conversation.sql"))?;
        if furnished && version == 0 {
            for (slot, (name, theme)) in [
                ("Engineering", 1),
                ("Marketing & Growth", 3),
                ("Research", 2),
                ("Design", 4),
                ("Finance", 5),
            ]
            .iter()
            .enumerate()
            {
                tx.execute(
                    "INSERT INTO department(name,theme) VALUES(?,?)",
                    params![name, theme],
                )?;
                tx.execute(
                    "INSERT INTO placement(team,slot) VALUES(?,?)",
                    params![tx.last_insert_rowid(), slot],
                )?;
            }
        }
        if tx.prepare("PRAGMA foreign_key_check")?.exists([])? {
            return Err(rusqlite::Error::InvalidQuery);
        }
        tx.commit()?;
        db.execute_batch("PRAGMA foreign_keys=ON;")?;
    }
    Ok(db)
}

fn sql(e: rusqlite::Error) -> &'static str {
    eprintln!("SQLite: {e}");
    "storage"
}

pub fn run(db: &mut Connection, action: Action) -> Result<Value, &'static str> {
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(sql)?;
    let member = |team: i64, id: i64| -> Result<(), &'static str> {
        if tx
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM employee WHERE team=? AND id=? AND retired=0)",
                params![team, id],
                |r| r.get::<_, bool>(0),
            )
            .map_err(sql)?
        {
            Ok(())
        } else {
            Err("invalid")
        }
    };
    match action {
        Action::Post { team, author, body } => {
            let text = body.trim();
            if text.is_empty() || text.chars().count() > 500 || text.contains('\0') {
                return Err("invalid");
            }
            if let Some(id) = author {
                member(team, id)?;
            }
            tx.execute(
                "INSERT INTO memo(team,author,body) VALUES(?,?,?)",
                params![team, author, text],
            )
            .map_err(sql)?;
        }
        Action::Remove { team, id } => {
            if tx
                .execute("DELETE FROM memo WHERE team=? AND id=?", params![team, id])
                .map_err(sql)?
                != 1
            {
                return Err("stale");
            }
        }
        Action::Meet {
            team,
            topic,
            attendees,
        } => {
            let text = topic.trim();
            if text.is_empty()
                || text.chars().count() > 100
                || text.chars().any(char::is_control)
                || !(1..=8).contains(&attendees.len())
            {
                return Err("invalid");
            }
            for (index, &id) in attendees.iter().enumerate() {
                if attendees[..index].contains(&id) {
                    return Err("invalid");
                }
                member(team, id)?;
            }
            if tx.execute("INSERT INTO meeting(team,topic,attendees) VALUES(?,?,?) ON CONFLICT DO NOTHING",params![team,text,json!(attendees).to_string()]).map_err(sql)?==0{return Err("stale")}
        }
        Action::End { team } => {
            tx.execute("DELETE FROM meeting WHERE team=?", [team])
                .map_err(sql)?;
        }

        Action::Load => (),
        Action::Plan {
            revision,
            floors,
            additions,
            edits,
        } => plan::save(&tx, revision, floors, additions, edits)?,
        Action::Appearance { role, look } => {
            if look > 59
                || tx
                    .execute(
                        "UPDATE executive SET look=?1%8,palette=(?1/8)%2, extended_look=CASE WHEN ?1>=16 THEN ?1 END WHERE role=?2",
                        params![look, role],
                    )
                    .map_err(sql)?
                    != 1
            {
                return Err("invalid");
            }
        }
        Action::Settings { name, language } => {
            if language != "ko" && language != "en" {
                return Err("invalid");
            }
            tx.execute(
                "UPDATE office SET name=?,language=? WHERE id=1",
                params![clean(&name)?, language],
            )
            .map_err(sql)?;
        }
        Action::Department { name, theme, slot } => {
            if tx
                .execute(
                    "UPDATE floor_plan SET revision=revision+1 WHERE floors IS NULL",
                    [],
                )
                .map_err(sql)?
                == 0
            {
                return Err("stale");
            }
            if theme > 19 {
                return Err("invalid");
            }
            let n = tx
                .execute(
                    "INSERT INTO department(name,theme,family) VALUES(?1,?2%8,?2/8) ON CONFLICT DO NOTHING",
                    params![clean(&name)?, theme],
                )
                .map_err(sql)?;
            if n == 0
                || tx
                    .execute(
                        "INSERT INTO placement(team,slot) VALUES(?,?) ON CONFLICT DO NOTHING",
                        params![tx.last_insert_rowid(), slot],
                    )
                    .map_err(sql)?
                    == 0
            {
                return Err("duplicate");
            }
        }
        Action::Edit{id,team,name,role,look,assignment}=>{
            member(team,id)?;
            if look>59{return Err("invalid");}
            tx.execute("UPDATE employee SET name=?1,role=?2,look=?3%8,palette=(?3/8)%2,
                extended_look=CASE WHEN ?3>=16 THEN ?3 END WHERE id=?4",
                params![clean(&name)?,clean(&role)?,look,id]).map_err(sql)?;
            crate::providers::employee::apply(&tx,id,assignment,false)?;
        }
        Action::Fire{id,team}=>{
            member(team,id)?;
            // Keep the identity for notes and conversation history, outside active seats.
            tx.execute("UPDATE employee SET retired=1,seat=32+id WHERE id=?",[id]).map_err(sql)?;
            tx.execute("DELETE FROM meeting WHERE team=?1 AND json_array_length(attendees)=1 AND json_extract(attendees,'$[0]')=?2",params![team,id]).map_err(sql)?;
            tx.execute("UPDATE meeting SET attendees=(SELECT json_group_array(value) FROM json_each(attendees) WHERE value<>?2) WHERE team=?1",params![team,id]).map_err(sql)?;
        }
        Action::Employee {
            assignment,
            name,
            role,
            look,
            team,
        } => {
            if look > 59 {
                return Err("invalid");
            }
            if tx
                .query_row("SELECT count(*) FROM employee WHERE team=? AND retired=0", [team], |r| {
                    r.get::<_, usize>(0)
                })
                .map_err(sql)?
                >= 32
            {
                return Err("full");
            }
            tx.execute("INSERT INTO employee(name,role,look,palette,extended_look,team,seat) SELECT ?1,?2,?3%8,(?3/8)%2,CASE WHEN ?3>=16 THEN ?3 END,?4,(SELECT min(n) FROM (SELECT 0 n UNION ALL SELECT seat+1 FROM employee WHERE team=?4 AND retired=0) WHERE n NOT IN (SELECT seat FROM employee WHERE team=?4))",params![clean(&name)?,clean(&role)?,look,team]).map_err(sql)?;
            crate::providers::employee::apply(&tx,tx.last_insert_rowid(),assignment,true)?;
        }
    }
    let mut result = tx
        .query_row("SELECT name,language FROM office WHERE id=1", [], |r| {
            Ok(json!({"name":r.get::<_,String>(0)?,"language":r.get::<_,String>(1)?}))
        })
        .map_err(sql)?;
    let (revision, floors): (i64, Option<String>) = tx
        .query_row("SELECT revision,floors FROM floor_plan", [], |r| {
            Ok((r.get(0)?, r.get(1)?))
        })
        .map_err(sql)?;
    result["revision"] = json!(revision);
    result["floors"] =
        serde_json::from_str(floors.as_deref().unwrap_or("null")).map_err(|_| "storage")?;
    for (key,query) in [
        ("notes","SELECT json_object('id',id,'team',team,'author',author,'body',body,'created',created) FROM memo ORDER BY id DESC"),
        ("meetings","SELECT json_object('team',team,'topic',topic,'attendees',json(attendees)) FROM meeting ORDER BY team"),
        ("executives","SELECT json_object('role',role,'look',coalesce(extended_look,look+8*palette)) FROM executive ORDER BY role DESC"),
        ("teams","SELECT json_object('id',id,'name',name,'theme',theme+8*family,'tokensUsed',(SELECT tokens FROM department_usage WHERE team=department.id),'korean',korean,'slot',slot) FROM department JOIN placement ON team=id ORDER BY slot"),
        ("people","SELECT json_object('id',id,'team',team,'seat',seat,'name',name,'role',role,'look',coalesce(extended_look,look+8*palette)) FROM employee WHERE retired=0 ORDER BY id"),
        ("former","SELECT json_object('id',id,'name',name,'team',team,'role',role) FROM employee WHERE retired=1"),
    ] {
        let mut stmt=tx.prepare(query).map_err(sql)?;
        let mut list=vec![];
        for item in stmt.query_map([],|row|row.get::<_,String>(0)).map_err(sql)? {
            list.push(serde_json::from_str(&item.map_err(sql)?).map_err(|_|"storage")?);
        }
        result[key]=Value::Array(list);
    }
    crate::providers::employee::attach(&tx,&mut result)?;
    tx.commit().map_err(sql)?;
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn upgrade_twenty_styles_and_read_department_usage() {
        let path = std::env::temp_dir().join(format!("pf-styles-{}.db", std::process::id()));
        let old = Connection::open(&path).unwrap();
        for schema in [
            include_str!("schema.sql"),
            include_str!("layout.sql"),
            include_str!("department.sql"),
            include_str!("chat.sql"),
        ] {
            old.execute_batch(schema).unwrap();
        }
        old.execute_batch("CREATE TABLE floor_plan(revision INTEGER,floors TEXT);
          INSERT INTO floor_plan VALUES(3,NULL);
          ALTER TABLE department ADD COLUMN family INTEGER DEFAULT 0;
          ALTER TABLE department ADD COLUMN korean TEXT;
          INSERT INTO department(id,name,theme) VALUES(9,'Studio',1);
          INSERT INTO placement VALUES(9,0);
          ALTER TABLE executive ADD COLUMN palette INTEGER DEFAULT 0;
          ALTER TABLE employee ADD COLUMN palette INTEGER DEFAULT 0;
          ALTER TABLE executive ADD COLUMN extended_look INTEGER CHECK(extended_look BETWEEN 16 AND 19);
          ALTER TABLE employee ADD COLUMN extended_look INTEGER CHECK(extended_look BETWEEN 16 AND 19);
          UPDATE executive SET extended_look=18 WHERE role='ceo';
          INSERT INTO employee VALUES(1,'Sam','Designer',3,9,0,0,19);
          PRAGMA user_version=6;").unwrap();
        drop(old);
        let mut db = open(&path).unwrap();
        let data = run(&mut db, Action::Load).unwrap();
        assert_eq!(data["executives"][0]["look"], 18);
        assert_eq!(data["people"][0]["look"], 19);
        assert!(data["teams"][0]["tokensUsed"].is_null());
        db.execute("INSERT INTO department_usage VALUES(9,320)", [])
            .unwrap();
        let data = run(
            &mut db,
            Action::Employee {
                assignment: None,
                team: 9,
                name: "Jo".into(),
                role: "Developer".into(),
                look: 59,
            },
        )
        .unwrap();
        assert_eq!(data["people"][1]["look"], 59);
        assert_eq!(data["teams"][0]["tokensUsed"], 320);
        drop(db);
        std::fs::remove_file(
            path.with_extension(format!("before-layout-{}.db", std::process::id())),
        )
        .unwrap();
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn room_limits_and_team_boundaries() {
        let mut db = open(std::path::Path::new(":memory:")).unwrap();
        for slot in 0..2 {
            run(
                &mut db,
                Action::Department {
                    name: format!("Team {slot}"),
                    slot,
                    theme: 1,
                },
            )
            .unwrap();
        }
        let hire = || Action::Employee {
            assignment: None,
            team: 1,
            name: "A".into(),
            role: "Engineer".into(),
            look: 1,
        };
        for _ in 0..32 {
            run(&mut db, hire()).unwrap();
        }
        assert_eq!(run(&mut db, hire()), Err("full"));
        let meet = |team, attendees| Action::Meet {
            team,
            attendees,
            topic: "Review".into(),
        };
        assert_eq!(run(&mut db, meet(2, vec![1])), Err("invalid"));
        assert_eq!(run(&mut db, meet(1, vec![1, 1])), Err("invalid"));
        assert_eq!(run(&mut db, meet(1, (1..=9).collect())), Err("invalid"));
        assert_eq!(
            run(
                &mut db,
                Action::Post {
                    team: 2,
                    author: Some(1),
                    body: "Hi".into()
                }
            ),
            Err("invalid")
        );
        run(&mut db, meet(1, (1..=8).collect())).unwrap();
        assert_eq!(run(&mut db, meet(1, vec![2])), Err("stale"));
    }
    #[test]
    fn migrate_old_office() {
        let path = std::env::temp_dir().join(format!("pf-old-{}.db", std::process::id()));
        let old = Connection::open(&path).unwrap();
        old.execute_batch(include_str!("schema.sql")).unwrap();
        old.execute_batch("INSERT INTO department VALUES(9,'Dev',1); INSERT INTO employee VALUES(42,'A','B',2,9,4);").unwrap();
        drop(old);
        let mut db = open(&path).unwrap();
        let data = run(&mut db, Action::Load).unwrap();
        assert_eq!(data["teams"][0]["slot"], 0);
        assert_eq!(data["people"][0]["team"], 9);
        assert_eq!(data["people"][0]["seat"], 4);
        assert_eq!(data["executives"].as_array().unwrap().len(), 2);
        run(
            &mut db,
            Action::Appearance {
                role: "ceo".into(),
                look: 7,
            },
        )
        .unwrap();
        drop(db);
        assert_eq!(
            run(&mut open(&path).unwrap(), Action::Load).unwrap()["executives"][0]["look"],
            7
        );
        std::fs::remove_file(
            path.with_extension(format!("before-layout-{}.db", std::process::id())),
        )
        .unwrap();
        std::fs::remove_file(path).unwrap();
    }
    #[test]
    fn local_office_persists_and_rejects_invalid_records() {
        let path = std::env::temp_dir().join(format!(
            "pocket-test-{}-{}.db",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut db = open(&path).unwrap();
        assert_eq!(run(&mut db, Action::Load).unwrap()["teams"], json!([]));
        let dept = |name: &str| Action::Department {
            name: name.to_string(),
            theme: 1,
            slot: 0,
        };
        assert_eq!(run(&mut db, dept("  ")), Err("invalid"));
        run(&mut db, dept(" Engineering ")).unwrap();
        assert_eq!(run(&mut db, dept("engineering")), Err("duplicate"));
        let hire = |team| Action::Employee {
            assignment: None,
            name: "민준".into(),
            role: "개발자".into(),
            look: 5,
            team,
        };
        assert!(run(&mut db, hire(88)).is_err());
        for seat in 0..9 {
            assert_eq!(
                run(&mut db, hire(1)).unwrap()["people"][seat]["seat"],
                json!(seat)
            );
        }
        let snapshot = run(
            &mut db,
            Action::Settings {
                name: "스튜디오".into(),
                language: "ko".into(),
            },
        )
        .unwrap();
        drop(db);
        assert_eq!(
            run(&mut open(&path).unwrap(), Action::Load).unwrap(),
            snapshot
        );
        std::fs::remove_file(path).unwrap();
    }
}
