use super::{model_status, openrouter, storage, Provider, Result};
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "camelCase", deny_unknown_fields)]
pub(crate) enum Selection {
    None {},
    Fixed { provider: Provider, model: String },
}

// Only fixed text routes supported by the current connectors are assignable.
pub(super) fn supported(p: Provider, id: &str) -> bool {
    if id.rsplit('/').next().is_some_and(|v|v.to_ascii_lowercase().starts_with("jev")) || id.is_empty()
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
        Selection::Fixed { provider, model } => {
            let id = profile(tx, provider, &model)?;
            tx.execute(
                "INSERT INTO employee_models(employee_id,profile_id) VALUES(?,?)
                ON CONFLICT(employee_id) DO UPDATE SET profile_id=excluded.profile_id",
                params![employee, id],
            )
            .map_err(storage)?;
        }
    }
    Ok(())
}

// Resolve each connection once per office snapshot. No credential enters the response.
fn ready_models(
    db: &Connection,
    only: Option<i64>,
    read: fn(Provider, &str) -> Result<String>,
) -> Result<std::collections::HashSet<(i64, String)>> {
    let mut ready = std::collections::HashSet::new();
    let mut stmt = db
        .prepare(
            "SELECT DISTINCT c.id,c.provider,c.vault_ref,c.catalog
        FROM provider_connections c JOIN model_profiles f ON f.connection_id=c.id
        JOIN employee_models m ON m.profile_id=f.id JOIN employee e ON m.employee_id=e.id
        WHERE c.enabled=1 AND c.health='verified' AND c.alias=c.provider AND c.vault_ref IS NOT NULL
        AND e.retired=0 AND (?1 IS NULL OR e.id=?1)",
        )
        .map_err(storage)?;
    let mut rows = stmt.query([only]).map_err(storage)?;
    while let Some(row) = rows.next().map_err(storage)? {
        let id: i64 = row.get(0).map_err(storage)?;
        let name: String = row.get(1).map_err(storage)?;
        let Ok(provider) = serde_json::from_value::<Provider>(json!(name)) else {
            continue;
        };
        let reference: String = row.get(2).map_err(storage)?;
        if read(provider, &reference)
            .and_then(|key| super::validate(provider, &key))
            .is_err()
        {
            continue;
        }
        let raw: String = row.get(3).map_err(storage)?;
        let Ok(items) = serde_json::from_str::<Vec<Value>>(&raw) else {
            continue;
        };
        for entry in items {
            if let Some(model) = entry.as_str().or_else(|| entry["id"].as_str()) {
                if supported(provider, model) && !model_status::flagged(&entry) {
                    ready.insert((id, model.to_owned()));
                }
            }
        }
    }
    Ok(ready)
}

pub(crate) fn require_connection(db: &Connection, id: i64) -> Result<()> {
    check_connection(db, id, super::platform::read)
}

pub(crate) fn check_connection(db: &Connection, id: i64, read: fn(Provider, &str) -> Result<String>) -> Result<()> {
    let assigned=db.query_row("SELECT f.connection_id,f.model FROM employee e
        LEFT JOIN employee_models m ON m.employee_id=e.id LEFT JOIN model_profiles f ON f.id=m.profile_id
        WHERE e.id=? AND e.retired=0",[id],|r|Ok((r.get::<_,Option<i64>>(0)?,r.get::<_,Option<String>>(1)?)))
        .optional().map_err(storage)?.ok_or("employee")?;
    if let (Some(connection), Some(model)) = assigned {
        if ready_models(db, Some(id), read)?.contains(&(connection, model)) {
            return Ok(());
        }
    }
    Err("notConnected")
}

pub(crate) fn attach(db: &Connection, office: &mut Value) -> Result<()> {
    let ready = ready_models(db, None, super::platform::read)?;
    let mut stmt=db.prepare("SELECT m.employee_id,c.provider,f.model,c.id FROM employee_models m
        JOIN model_profiles f ON m.profile_id=f.id JOIN provider_connections c ON f.connection_id=c.id
        JOIN employee e ON e.id=m.employee_id WHERE e.retired=0").map_err(storage)?;
    let mut profiles = stmt
        .query_map([], |r| {
            let model: String = r.get(2)?;
            let connected = ready.contains(&(r.get(3)?, model.clone()));
            Ok((
                r.get::<_, i64>(0)?,
                json!({"provider":r.get::<_,String>(1)?,"model":model,"connected":connected}),
            ))
        })
        .map_err(storage)?
        .collect::<rusqlite::Result<std::collections::HashMap<_, _>>>()
        .map_err(storage)?;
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
