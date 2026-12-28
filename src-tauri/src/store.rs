use rusqlite::{params, Connection, TransactionBehavior};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Action {
    Load,
    Settings {
        name: String,
        language: String,
    },
    Department {
        name: String,
        theme: u8,
        slot: u32,
    },
    Employee {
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

pub fn open(path: &std::path::Path) -> rusqlite::Result<Connection> {
    let db = Connection::open(path)?;
    db.execute_batch(include_str!("schema.sql"))?;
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
    match action {
        Action::Load => (),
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
            if theme > 7 {
                return Err("invalid");
            }
            let n = tx
                .execute(
                    "INSERT INTO department(id,name,theme) VALUES(?,?,?) ON CONFLICT DO NOTHING",
                    params![slot as i64 + 1, clean(&name)?, theme],
                )
                .map_err(sql)?;
            if n == 0 {
                return Err("duplicate");
            }
        }
        Action::Employee {
            name,
            role,
            look,
            team,
        } => {
            if look > 7 {
                return Err("invalid");
            }
            tx.execute("INSERT INTO employee(name,role,look,team,seat) SELECT ?1,?2,?3,?4,coalesce(max(seat)+1,0) FROM employee WHERE team=?4",params![clean(&name)?,clean(&role)?,look,team]).map_err(sql)?;
        }
    }
    let mut result = tx
        .query_row("SELECT name,language FROM office WHERE id=1", [], |r| {
            Ok(json!({"name":r.get::<_,String>(0)?,"language":r.get::<_,String>(1)?}))
        })
        .map_err(sql)?;
    for (key,query) in [
        ("teams","SELECT json_object('id',id,'name',name,'theme',theme) FROM department ORDER BY id"),
        ("people","SELECT json_object('id',id,'team',team,'seat',seat,'name',name,'role',role,'look',look) FROM employee ORDER BY id"),
    ] {
        let mut stmt=tx.prepare(query).map_err(sql)?;
        let mut list=vec![];
        for item in stmt.query_map([],|row|row.get::<_,String>(0)).map_err(sql)? {
            list.push(serde_json::from_str(&item.map_err(sql)?).map_err(|_|"storage")?);
        }
        result[key]=Value::Array(list);
    }
    tx.commit().map_err(sql)?;
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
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
