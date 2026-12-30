#[path = "employee_models.rs"]
pub(crate) mod employee;
#[path = "completion.rs"]
mod completion;
#[path = "direct.rs"]
pub(crate) mod direct;
#[path = "openrouter.rs"]
pub(crate) mod openrouter;
#[path = "model_status.rs"]
mod model_status;
use rusqlite::{params, Connection, OptionalExtension};
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};

#[cfg(windows)]
#[path = "provider_windows.rs"]
pub(crate) mod platform;
#[cfg(not(windows))]
mod platform {
    use super::*;
    pub fn read(_: Provider, _: &str) -> Result<String> {
        Err("vault")
    }
    pub fn write(_: Provider, _: &str, _: &str) -> Result<()> {
        Err("vault")
    }
    pub fn remove(_: Provider, _: &str) -> Result<()> {
        Err("vault")
    }
    pub fn get(_: Provider, _: &str, _: &str) -> Result<Vec<u8>> {
        Err("network")
    }
}

type Result<T> = std::result::Result<T, &'static str>;
type Storage = Arc<Mutex<Connection>>;
fn storage(_: rusqlite::Error) -> &'static str {
    "storage"
}

#[derive(Clone, Copy, Deserialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Provider {
    OpenRouter,
    OpenAI,
    Anthropic,
    Google,
    Xai,
    Meta,
    Typesafe,
}
impl Provider {
    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::OpenRouter => "openrouter",
            Self::OpenAI => "openai",
            Self::Anthropic => "anthropic",
            Self::Google => "google",
            Self::Xai => "xai",
            Self::Meta => "meta",
            Self::Typesafe => "typesafe",
        }
    }
    fn host(self) -> &'static str {
        match self {
            Self::OpenRouter => "openrouter.ai",
            Self::OpenAI => "api.openai.com",
            Self::Anthropic => "api.anthropic.com",
            Self::Google => "generativelanguage.googleapis.com",
            Self::Xai => "api.x.ai",
            Self::Meta => "api.meta.ai",
            Self::Typesafe => "api.typesafe.ai",
        }
    }
}
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Request {
    List,
    Save { provider: Provider, key: String },
    CheckAndSave { provider: Provider, key: String },
    Disconnect { provider: Provider },
    Check { provider: Provider },
    DefaultModel { provider: Provider, model: String },
    ClearDefault,
}

fn validate(p: Provider, key: &str) -> Result<()> {
    if !(12..=2048).contains(&key.len()) || !key.bytes().all(|b| b.is_ascii_graphic()) {
        return Err("format");
    }
    if key
        .split_once('=')
        .is_some_and(|(name, _)| name.to_ascii_uppercase().ends_with("KEY"))
        || key.starts_with(['"', '\''])
    {
        return Err("format");
    }
    let expected = if key.starts_with("sk-or-") {
        Some(Provider::OpenRouter)
    } else if key.starts_with("sk-ant-") {
        Some(Provider::Anthropic)
    } else if key.starts_with("sk-proj-") {
        Some(Provider::OpenAI)
    } else if key.starts_with("xai-") {
        Some(Provider::Xai)
    } else if key.starts_with("AIza") {
        Some(Provider::Google)
    } else {
        None
    };
    if expected.is_some_and(|target| target != p) {
        return Err("format");
    }
    Ok(())
}

fn reference(db: &Connection, p: Provider) -> Result<Option<String>> {
    db.query_row("SELECT vault_ref FROM provider_connections WHERE alias=?1 AND provider=?1 AND vault_ref IS NOT NULL",[p.name()],|r|r.get(0)).optional().map_err(storage)
}

fn list(db: &Connection) -> Result<Value> {
    let mut rows = vec![];
    for p in [
        Provider::OpenRouter,
        Provider::OpenAI,
        Provider::Anthropic,
        Provider::Google,
        Provider::Xai,
        Provider::Meta,
        Provider::Typesafe,
    ] {
        let name = p.name();
        let Some(id) = reference(db, p)? else {
            rows.push(json!({"provider":name,"health":"disconnected","models":[]}));
            continue;
        };
        let (mut health,checked,models,employees,assignments):(String,Option<i64>,String,i64,i64)=db.query_row(
 "SELECT health,checked_at,catalog,
 (SELECT count(*) FROM employee_models m JOIN model_profiles f ON f.id=m.profile_id JOIN employee e ON e.id=m.employee_id WHERE f.connection_id=c.id AND e.retired=0),
 (SELECT count(DISTINCT s.assignment_id) FROM execution_sessions s JOIN model_profiles f ON f.id=s.profile_id WHERE f.connection_id=c.id AND s.status IN ('running','paused','interrupted'))
 FROM provider_connections c WHERE c.alias=?",[name],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?))).map_err(storage)?;
        if let Err(e) = platform::read(p, &id) {
            health = e.to_owned();
        }
        // Older catalogs contain bare model IDs. Only store allowlisted price fields.
        let entries: Vec<Value> = serde_json::from_str(&models).map_err(|_| "storage")?;
        let mut catalog = Vec::new();
        let mut prices = serde_json::Map::new();
        let mut retired = Vec::new();
        let mut limits=serde_json::Map::new();
        for entry in &entries {
            if let Some(id) = entry.as_str().or_else(|| entry["id"].as_str()) {
                if model_status::deprecated(p, id) || model_status::flagged(entry) {
                    retired.push(id);
                    continue;
                }
            }
            if let Some(model) = entry.as_str() {
                catalog.push(model);
            } else if let Some(model) = entry["id"].as_str() {
                catalog.push(model);
                if let Some(n)=entry["maxOutput"].as_u64(){limits.insert(model.to_owned(),json!(n));}
                prices.insert(model.to_owned(), entry["rates"].clone());
            }
        }
        let unsupported: Vec<_> = catalog.iter().filter(|id|!employee::supported(p,id)).collect();
        rows.push(json!({"provider":name,"limits":limits,"unsupported":unsupported,"health":health,"checked":checked,"models":catalog,"prices":prices,"retired":retired,"employees":employees,"assignments":assignments}));
    }
    let default=db.query_row("SELECT c.provider,f.model FROM runtime_settings s JOIN model_profiles f ON f.id=s.default_profile JOIN provider_connections c ON c.id=f.connection_id",[],|r|Ok(json!({"provider":r.get::<_,String>(0)?,"model":r.get::<_,String>(1)?}))).optional().map_err(storage)?;
    Ok(json!({"connections":rows,"defaultModel":default}))
}

fn change(db: &mut Connection, p: Provider, key: Option<&str>) -> Result<()> {
    replace(db, p, key, None)
}

fn check_and_save(
    store: &Storage,
    p: Provider,
    key: &str,
    get: impl Fn(Provider, &str, &str) -> Result<Vec<u8>>,
) -> Result<Value> {
    let old = {
        let db = store.lock().map_err(|_| "storage")?;
        reference(&db, p)?
    };
    let catalog = metadata(p, key, get)?;
    let mut db = store.lock().map_err(|_| "storage")?;
    replace(&mut db, p, Some(key), Some((old, catalog)))?;
    list(&db)
}

fn replace(
    db: &mut Connection,
    p: Provider,
    key: Option<&str>,
    verified: Option<(Option<String>, Vec<Value>)>,
) -> Result<()> {
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(storage)?;
    let old = reference(&tx, p)?;
    if let Some(key) = key {
        validate(p, key)?;
        let id: String = tx
            .query_row("SELECT lower(hex(randomblob(16)))", [], |r| r.get(0))
            .map_err(storage)?;
        let count=tx.execute("INSERT INTO provider_connections(alias,provider,vault_ref) VALUES(?1,?1,?2)
 ON CONFLICT(alias) DO UPDATE SET vault_ref=excluded.vault_ref,enabled=0,health='unchecked',checked_at=NULL,catalog='[]'
 WHERE provider=excluded.provider",params![p.name(),id]).map_err(storage)?;
        if count != 1 {
            return Err("storage");
        }
        if let Some((expected, models)) = verified {
            if old != expected {
                return Err("stale");
            }
            tx.execute("UPDATE provider_connections SET health='verified', enabled=1, checked_at=unixepoch(), catalog=?1 WHERE provider=?2 AND vault_ref=?3", params![json!(models).to_string(),p.name(),id]).map_err(storage)?;
        }
        platform::write(p, &id, key)?;
        if tx.commit().is_err() {
            platform::remove(p, &id)?;
            return Err("storage");
        }
    } else {
        tx.execute("UPDATE provider_connections SET enabled=0,vault_ref=NULL,health='disconnected',checked_at=NULL,catalog='[]' WHERE alias=?1 AND provider=?1",[p.name()]).map_err(storage)?;
        tx.commit().map_err(storage)?;
    }
    if let Some(old) = old {
        platform::remove(p, &old).map_err(|_| "cleanup")?
    }
    Ok(())
}

fn metadata(
    p: Provider,
    key: &str,
    get: impl Fn(Provider, &str, &str) -> Result<Vec<u8>>,
) -> Result<Vec<Value>> {
    validate(p, key)?;
    let path = match p {
        Provider::OpenRouter => {
            let auth: Value =
                serde_json::from_slice(&get(p, "/api/v1/key", key)?).map_err(|_| "response")?;
            if !auth["data"].is_object() {
                return Err("response");
            }
            "/api/v1/models"
        }
        Provider::Anthropic => "/v1/models?limit=1000",
        Provider::Google => "/v1beta/models?pageSize=1000",
        Provider::OpenAI | Provider::Meta | Provider::Xai | Provider::Typesafe => "/v1/models",
    };
    let data: Value = serde_json::from_slice(&get(p, path, key)?).map_err(|_| "response")?;
    let (collection, field) = match p {
        Provider::Google | Provider::Typesafe => ("models", "name"),
        _ => ("data", "id"),
    };
    let mut retired = std::collections::HashSet::new();
    let mut prices = std::collections::HashMap::new();
    let mut limits = std::collections::HashMap::new();
    let mut models: Vec<_> = data[collection]
        .as_array()
        .ok_or("response")?
        .iter()
        .filter_map(|m| {
            let id = m[field].as_str()?;
            if model_status::flagged(m) {
                retired.insert(id.strip_prefix("models/").unwrap_or(id));
            }
            let output=match p {
                Provider::Google=>&m["outputTokenLimit"],
                Provider::Anthropic=>&m["max_tokens"],
                Provider::OpenRouter=>&m["top_provider"]["max_completion_tokens"],
                _=>&m["max_output_tokens"],
            };
            if let Some(limit)=output.as_u64().and_then(|n|u32::try_from(n).ok()).filter(|n|*n>0){
                limits.insert(id.strip_prefix("models/").unwrap_or(id),limit);
            }
            if p == Provider::OpenRouter {
                let rate = |field: &str| {
                    let v = &m["pricing"][field];
                    v.as_f64()
                        .or_else(|| v.as_str()?.parse::<f64>().ok())
                        .filter(|n| n.is_finite() && *n >= 0.)
                };
                let (input, output, request) =
                    (rate("prompt"), rate("completion"), rate("request"));
                if input.is_some() || output.is_some() || request.is_some() {
                    prices.insert(id, json!({"input":input,"output":output,"request":request}));
                }
            }
            Some(id)
        })
        .map(|id| id.strip_prefix("models/").unwrap_or(id))
        .filter(|id| {
            !id.is_empty()
                && id.len() <= 200
                && id.bytes().all(|b| b.is_ascii_graphic())
                && !id.contains(key)
        })
        .take(5000)
        .map(str::to_owned)
        .collect();
    models.sort();
    models.dedup();
    if models.is_empty() {
        return Err("response");
    }
    Ok(models
        .into_iter()
        .map(|id| {
            if retired.contains(id.as_str()) {
                json!({"id":id,"deprecated":true})
            } else {
                if let Some(limit)=limits.get(id.as_str()){
                    return json!({"id":id,"maxOutput":limit,"rates":prices.get(id.as_str())});
                }
                match prices.get(id.as_str()) {
                    Some(rates) => json!({"id":id,"rates":rates}),
                    None => Value::String(id),
                }
            }
        })
        .collect())
}

fn check(
    storage_db: &Storage,
    p: Provider,
    get: impl Fn(Provider, &str, &str) -> Result<Vec<u8>>,
) -> Result<Value> {
    let id = {
        let db = storage_db.lock().map_err(|_| "storage")?;
        reference(&db, p)?.ok_or("missing")?
    };
    let key = platform::read(p, &id)?;
    // No SQL lock during network access. A replaced or removed credential invalidates late responses.
    let (health, models) = match metadata(p, &key, get) {
        Ok(m) => ("verified", m),
        Err(e) => (e, vec![]),
    };
    let db = storage_db.lock().map_err(|_| "storage")?;
    let changed=db.execute("UPDATE provider_connections SET health=?,enabled=?,catalog=?,checked_at=unixepoch() WHERE provider=? AND vault_ref=?",params![health,health=="verified",json!(models).to_string(),p.name(),id]).map_err(storage)?;
    if changed != 1 {
        return Err("stale");
    }
    list(&db)
}

fn set_default(db: &mut Connection, p: Provider, model: &str) -> Result<()> {
    if !employee::supported(p, model) {
        return Err("model");
    }
    let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate).map_err(storage)?;
    let profile = employee::profile(&tx,p,model)?;
    platform::read(p, &reference(&tx, p)?.ok_or("missing")?)?;
    tx.execute("UPDATE runtime_settings SET default_profile=? WHERE id=1",[profile]).map_err(storage)?;
    tx.commit().map_err(storage)
}

#[tauri::command]
pub async fn providers(request: Request, state: tauri::State<'_, crate::State>) -> Result<Value> {
    let store = state.active()?;
    tauri::async_runtime::spawn_blocking(move || {
        if let Request::CheckAndSave { provider, key } = request {
            return check_and_save(&store, provider, &key, platform::get);
        }
        if let Request::Check { provider } = request {
            return check(&store, provider, platform::get);
        }
        let mut db = store.lock().map_err(|_| "storage")?;
        match request {
            Request::List => (),
            Request::Save { provider, key } => change(&mut db, provider, Some(&key))?,
            Request::Disconnect { provider } => change(&mut db, provider, None)?,
            Request::DefaultModel { provider, model } => set_default(&mut db, provider, &model)?,
            Request::ClearDefault => {
                db.execute(
                    "UPDATE runtime_settings SET default_profile=NULL WHERE id=1",
                    [],
                )
                .map_err(storage)?;
            }
            Request::Check { .. } | Request::CheckAndSave { .. } => unreachable!(),
        }
        list(&db)
    })
    .await
    .map_err(|_| "worker")?
}

#[cfg(test)]
#[path = "provider_tests.rs"]
mod tests;
