use super::{model_status, openrouter, storage, Provider, Result};
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "camelCase", deny_unknown_fields)]
pub(crate) enum Selection {
    None {},
    Fixed {
        provider: Provider,
        model: String,
        #[serde(rename = "maxOutput")]
        max_output: Option<u32>,
    },
}

// Only fixed text routes supported by the current connectors are assignable.
pub(super) fn supported(p: Provider, id: &str) -> bool {
    if id.is_empty()
        || id.len() > 200
        || !id.bytes().all(|c| c.is_ascii_graphic())
        || model_status::deprecated(p, id)
    {
        return false;
    }
    match p {
        Provider::Typesafe => false,
        Provider::OpenRouter => openrouter::fixed_route(id),
        _ => !id.contains(['/', ':']),
    }
}

pub(super) fn profile(db: &Transaction<'_>, p: Provider, model: &str) -> Result<i64> {
    if !supported(p, model) {
        return Err("model");
    }
    let (connection, raw): (i64, String) = db
        .query_row(
            "SELECT id,catalog FROM provider_connections WHERE alias=?1 AND provider=?1
        AND enabled=1 AND health='verified' AND vault_ref IS NOT NULL",
            [p.name()],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .map_err(storage)?
        .ok_or("model")?;
    let entries: Vec<Value> = serde_json::from_str(&raw).map_err(|_| "model")?;
    if !entries.iter().any(|e| {
        e.as_str().or_else(|| e["id"].as_str()) == Some(model) && !model_status::flagged(e)
    }) {
        return Err("model");
    }
    db.execute(
        "INSERT OR IGNORE INTO model_profiles(connection_id,model) VALUES(?,?)",
        params![connection, model],
    )
    .map_err(storage)?;
    db.query_row(
        "SELECT id FROM model_profiles WHERE connection_id=? AND model=? AND effort=''",
        params![connection, model],
        |r| r.get(0),
    )
    .map_err(storage)
}

pub(crate) fn apply(
    tx: &Transaction<'_>,
    employee: i64,
    choice: Option<Selection>,
    hire: bool,
) -> Result<()> {
    let choice = match choice {
        Some(v) => v,
        None if !hire => return Ok(()),
        None => {
            let default:Option<(String,String)>=tx.query_row(
                "SELECT c.provider,f.model FROM runtime_settings s JOIN model_profiles f ON f.id=s.default_profile
                 JOIN provider_connections c ON c.id=f.connection_id WHERE s.id=1 AND f.effort=''",[],
                |row|Ok((row.get(0)?,row.get(1)?))).optional().map_err(storage)?;
            let Some((name, model)) = default else {
                return Ok(());
            };
            Selection::Fixed {
                provider: serde_json::from_value(json!(name)).map_err(|_| "model")?,
                model,
                max_output: None,
            }
        }
    };
    match choice {
        Selection::None {} => {
            tx.execute(
                "DELETE FROM employee_models WHERE employee_id=?",
                [employee],
            )
            .map_err(storage)?;
        }
        Selection::Fixed {
            provider,
            model,
            max_output,
        } => {
            if max_output.is_some_and(|n| !(1..=16384).contains(&n)) {
                return Err("model");
            }
            let id = profile(tx, provider, &model)?;
            tx.execute("INSERT INTO employee_models(employee_id,profile_id,max_output) VALUES(?,?,?)
                ON CONFLICT(employee_id) DO UPDATE SET profile_id=excluded.profile_id,max_output=excluded.max_output",
                params![employee,id,max_output]).map_err(storage)?;
        }
    }
    Ok(())
}

pub(crate) fn attach(db: &Connection, office: &mut Value) -> Result<()> {
    let mut stmt=db.prepare("SELECT m.employee_id,c.provider,f.model,m.max_output FROM employee_models m
        JOIN model_profiles f ON m.profile_id=f.id JOIN provider_connections c ON f.connection_id=c.id
        JOIN employee e ON e.id=m.employee_id WHERE e.retired=0").map_err(storage)?;
    let mut profiles=stmt.query_map([],|r|Ok((r.get::<_,i64>(0)?,json!({
        "provider":r.get::<_,String>(1)?,"model":r.get::<_,String>(2)?,"maxOutput":r.get::<_,Option<u32>>(3)?
    })))).map_err(storage)?.collect::<rusqlite::Result<std::collections::HashMap<_,_>>>().map_err(storage)?;
    for person in office["people"].as_array_mut().ok_or("storage")? {
        if let Some(profile) = profiles.remove(&person["id"].as_i64().ok_or("storage")?) {
            person["assignment"] = profile;
        }
    }
    Ok(())
}

#[cfg(test)]
#[path = "employee_model_tests.rs"]
mod tests;
