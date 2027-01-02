//! Standard short text only. Values are per million tokens, before conversion to integer micro-USD.
//! Legacy display prices never authorize a direct request. Gateway prices are enforced on the wire.
use crate::providers::Provider;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;
type Result<T> = std::result::Result<T, &'static str>;
pub struct Rate {
    pub input: u64,
    pub output: u64,
    pub fee: u64,
    pub upstream: String,
    pub manual: bool,
}
fn units(v: f64) -> Result<u64> {
    if !v.is_finite() || !(0.0..=1e10).contains(&v) {
        return Err("pricing");
    }
    Ok(v.ceil() as u64)
}
fn setup(db: &Connection) -> Result<()> {
    db.execute_batch("CREATE TABLE IF NOT EXISTS chat_rate_override(connection INTEGER NOT NULL REFERENCES provider_connections(id) ON DELETE CASCADE,model TEXT NOT NULL,upstream TEXT NOT NULL,input INTEGER NOT NULL,output INTEGER NOT NULL,fee INTEGER NOT NULL,checked INTEGER NOT NULL,PRIMARY KEY(connection,model)) STRICT").map_err(|_|"storage")
}
pub fn save(
    db: &Connection,
    employee: i64,
    model: &str,
    provider: &str,
    upstream: &str,
    values: [u64; 3],
) -> Result<()> {
    setup(db)?;
    let c:i64=db.query_row("SELECT c.id FROM employee_models e JOIN model_profiles m ON m.id=e.profile_id JOIN provider_connections c ON c.id=m.connection_id WHERE e.employee_id=? AND m.model=? AND c.provider=? AND c.provider!='typesafe'",params![employee,model,provider],|r|r.get(0)).map_err(|_|"changed")?;
    let gateway = provider == "openrouter";
    if gateway == upstream.is_empty()
        || upstream.len() > 100
        || !upstream
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-._/".contains(&b))
        || values.iter().any(|n| *n > 10_000_000_000)
        || (!gateway && (values[0] == 0 || values[1] == 0))
    {
        return Err("pricing");
    }
    db.execute(
        "INSERT OR REPLACE INTO chat_rate_override VALUES(?,?,?,?,?,?,unixepoch())",
        params![c, model, upstream, values[0], values[1], values[2]],
    )
    .map_err(|_| "storage")?;
    Ok(())
}
pub fn resolve(db: &Connection, c: i64, p: Provider, id: &str, fresh: bool) -> Result<Rate> {
    if p == Provider::Typesafe
        || id
            .split('/')
            .next_back()
            .is_some_and(|v| v.to_ascii_lowercase().starts_with("jev"))
    {
        return Err("unsupported");
    }
    setup(db)?;
    let custom=db.query_row("SELECT upstream,input,output,fee FROM chat_rate_override WHERE connection=? AND model=? AND unixepoch()-checked BETWEEN 0 AND 2592000",params![c,id],|r|Ok(Rate{upstream:r.get(0)?,input:r.get(1)?,output:r.get(2)?,fee:r.get(3)?,manual:true})).optional().map_err(|_|"storage")?;
    if p == Provider::OpenRouter {
        let route = custom.ok_or("upstream")?;
        if route.input != 0 || route.output != 0 || route.fee != 0 {
            return Ok(route);
        }
        let saved:Option<String>=db.query_row("SELECT json_extract(j.value,'$.rates') FROM provider_connections c,json_each(c.catalog) j WHERE c.id=? AND CASE WHEN j.type='object' THEN json_extract(j.value,'$.id')=? END",params![c,id],|r|r.get(0)).optional().map_err(|_|"pricing")?.flatten();
        let catalog: Value =
            serde_json::from_str(include_str!("../../../src/openrouter-rates.json"))
                .map_err(|_| "pricing")?;
        let v = saved
            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
            .or_else(|| fresh.then(|| catalog[id].clone()))
            .ok_or("pricing")?;
        return Ok(Rate {
            input: units(v["input"].as_f64().ok_or("pricing")? * 1e12)?,
            output: units(v["output"].as_f64().ok_or("pricing")? * 1e12)?,
            fee: units(v["request"].as_f64().unwrap_or(0.) * 1e6)?,
            upstream: route.upstream,
            manual: false,
        });
    }
    if fresh {
        let table: Value =
            serde_json::from_str(include_str!("rates.json")).map_err(|_| "pricing")?;
        let base = if p == Provider::OpenAI
            && id.len() > 11
            && id.is_ascii()
            && id[id.len() - 11..].bytes().enumerate().all(|(i, b)| {
                if matches!(i, 0 | 5 | 8) {
                    b == b'-'
                } else {
                    b.is_ascii_digit()
                }
            }) {
            &id[..id.len() - 11]
        } else {
            id
        };
        let row = &table[p.name()][base];
        if let (Some(i), Some(o)) = (row[0].as_f64(), row[1].as_f64()) {
            return Ok(Rate {
                input: units(i * 1e6)?,
                output: units(o * 1e6)?,
                fee: 0,
                upstream: String::new(),
                manual: false,
            });
        }
    }
    custom.ok_or("pricing")
}
