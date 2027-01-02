//! Internal development accounting. No renderer command or payment capability.
#![allow(dead_code)]
use crate::inference::{self, Backend, Connector, Failure, Profile, Request, Response, Usage};
use rusqlite::{params, Connection, Transaction, TransactionBehavior};
use std::path::Path;

const CAP: i64 = 25_000_000;
const MAX_ATTEMPTS: i64 = 3;
#[derive(Debug, PartialEq)]
pub enum Error {
    Storage,
    Invalid,
    Pricing,
    Budget,
    Pending,
    State,
    Retry,
    Provider(Failure),
}
impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::Storage
    }
}
type Result<T> = std::result::Result<T, Error>;

// Use the same installation root as State, never a renderer-supplied database path.
// SQLite super-journal atomicity requires file-backed rollback journals.
fn bind(db: &Connection, create: bool) -> rusqlite::Result<Option<String>> {
    let Some(path) = db.path().filter(|s| !s.is_empty()) else {
        return Ok(None);
    };
    let file = Path::new(path);
    let dir = file
        .parent()
        .ok_or(rusqlite::Error::InvalidPath(file.into()))?;
    if dir.file_name().and_then(|s| s.to_str()) != Some("companies") {
        return Ok(None);
    }
    let company = file
        .file_stem()
        .and_then(|s| s.to_str())
        .filter(|s| s.len() == 32 && s.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or(rusqlite::Error::InvalidQuery)?;
    let ledger = dir
        .parent()
        .ok_or(rusqlite::Error::InvalidQuery)?
        .join("development.db");
    if !create
        && !ledger
            .try_exists()
            .map_err(|_| rusqlite::Error::InvalidQuery)?
    {
        return Ok(None);
    }
    let path = ledger.to_str().ok_or(rusqlite::Error::InvalidQuery)?;
    if !db.query_row(
        "SELECT EXISTS(SELECT 1 FROM pragma_database_list WHERE name='spending')",
        [],
        |r| r.get::<_, bool>(0),
    )? {
        db.execute("ATTACH DATABASE ? AS spending", [path])?;
    }
    let attached: String = db.query_row(
        "SELECT file FROM pragma_database_list WHERE name='spending'",
        [],
        |row| row.get(0),
    )?;
    if !Path::new(&attached)
        .canonicalize()
        .is_ok_and(|p| Some(p) == ledger.canonicalize().ok())
    {
        return Err(rusqlite::Error::InvalidQuery);
    }
    for schema in ["main", "spending"] {
        let mode: String =
            db.query_row(&format!("PRAGMA {schema}.journal_mode"), [], |r| r.get(0))?;
        if !matches!(mode.as_str(), "delete" | "truncate" | "persist") {
            return Err(rusqlite::Error::InvalidQuery);
        }
    }
    if create {
        db.execute_batch(include_str!("accounting.sql"))?;
    }
    db.prepare("SELECT exposure FROM spending.charges LIMIT 0")?;
    Ok(Some(company.to_owned()))
}

pub fn recovery_scope(db: &Connection) -> rusqlite::Result<Option<String>> {
    if db.query_row(
        "SELECT EXISTS(SELECT 1 FROM api_attempts WHERE status IN ('reserved','dispatched'))",
        [],
        |r| r.get::<_, bool>(0),
    )? {
        bind(db, false)
    } else {
        Ok(None)
    }
}
pub fn interrupt(tx: &Transaction, company: Option<&str>) -> rusqlite::Result<()> {
    if let Some(company) = company {
        tx.execute(
            "UPDATE spending.charges SET exposure=0,reason='interrupted_before_send'
            WHERE company=? AND attempt IN (SELECT id FROM api_attempts WHERE status='reserved')",
            [company],
        )?;
        tx.execute(
            "UPDATE spending.charges SET pending=1,reason='interrupted'
            WHERE company=? AND attempt IN (SELECT id FROM api_attempts WHERE status='dispatched')",
            [company],
        )?;
    }
    tx.execute_batch(
        "UPDATE budget_reservations SET status='released' WHERE status='held'
        AND attempt_id IN (SELECT id FROM api_attempts WHERE status='reserved');
        UPDATE api_attempts SET status='cancelled',ended=unixepoch() WHERE status='reserved';",
    )
}

// Trusted upper bounds including framing. Rates are micro-USD per million tokens.
// Cache and reasoning counts are subsets; never bill them twice.
#[derive(Clone, Copy)]
pub struct Quote<'a> {
    pub profile: Profile<'a>,
    pub input_bound: u64,
    pub input_rate: u64,
    pub output_rate: u64,
    pub fixed_fee: u64,
}
impl Quote<'_> {
    pub(crate) fn cost(&self, input: u64, output: u64) -> Result<i64> {
        let variable = (input as u128 * self.input_rate as u128)
            .checked_add(output as u128 * self.output_rate as u128)
            .ok_or(Error::Pricing)?;
        let total = variable.div_ceil(1_000_000) + self.fixed_fee as u128;
        i64::try_from(total).map_err(|_| Error::Pricing)
    }
}
#[derive(Debug, PartialEq)]
pub struct Balance {
    pub spent: i64,
    pub held: i64,
    pub pending: i64,
    pub remaining: i64,
}
pub struct Ledger<'a> {
    db: &'a Connection,
    company: String,
}
impl<'a> Ledger<'a> {
    // Separate installation step. Normal opens must never regenerate a lost allowance.
    pub fn initialize(db: &Connection) -> Result<()> {
        bind(db, true)?.ok_or(Error::Storage)?;
        Ok(())
    }
    pub fn open(db: &'a Connection) -> Result<Self> {
        let company = bind(db, false)?.ok_or(Error::Storage)?;
        Ok(Self { db, company })
    }
    fn begin(&self) -> Result<Transaction<'_>> {
        Ok(Transaction::new_unchecked(
            self.db,
            TransactionBehavior::Immediate,
        )?)
    }
    pub fn balance(&self) -> Result<Balance> {
        let (spent,held,pending):(i64,i64,i64)=self.db.query_row(
          "SELECT coalesce(sum(exposure) FILTER(WHERE pending=0 AND reason NOT IN ('reserved','dispatched')),0),
                  coalesce(sum(exposure) FILTER(WHERE reason IN ('reserved','dispatched')),0),
                  coalesce(sum(exposure) FILTER(WHERE pending=1),0) FROM spending.charges",[],
          |r|Ok((r.get(0)?,r.get(1)?,r.get(2)?)))?;
        Ok(Balance {
            spent,
            held,
            pending,
            remaining: CAP
                .saturating_sub(spent)
                .saturating_sub(held)
                .saturating_sub(pending)
                .max(0),
        })
    }
    fn gate(&self, tx: &Transaction, amount: i64) -> Result<()> {
        if tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM spending.charges WHERE pending=1
               AND (reservation<=0 OR exposure<>reservation OR reason IN ('reserved','dispatched')))",
            [],
            |r| r.get::<_, bool>(0),
        )? {
            return Err(Error::Pending);
        }
        let (total, local, limit): (i64, i64, Option<i64>) = tx.query_row(
            "SELECT coalesce(sum(exposure),0),coalesce(sum(exposure) FILTER(WHERE company=?),0),
          (SELECT company_limit_microusd FROM runtime_settings WHERE id=1) FROM spending.charges",
            [&self.company],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )?;
        if amount > CAP - total || limit.is_some_and(|n| amount > n - local) {
            return Err(Error::Budget);
        }
        Ok(())
    }
    pub(crate) fn preflight(&self, amount: i64) -> Result<Balance> {
        if amount <= 0 {
            return Err(Error::Pricing);
        }
        let tx = self.begin()?;
        self.gate(&tx, amount)?;
        let balance = self.balance()?;
        tx.commit()?;
        Ok(balance)
    }
    fn validate(&self, tx: &Transaction, id: i64, r: &Request) -> Result<()> {
        let Backend::Hosted(p) = r.profile.backend else {
            return Err(Error::Invalid);
        };
        let (assignment, thread, turn) = match r.origin {
            inference::Origin::Assignment(id) => (Some(id), None, None),
            inference::Origin::Conversation {
                thread,
                turn,
                current,
            } => {
                if !current() {
                    return Err(Error::Invalid);
                }
                (None, Some(thread), Some(turn))
            }
        };
        let valid: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM api_requests q
            JOIN execution_sessions s ON s.id=q.session_id
            JOIN employee e ON e.id=?1 AND e.retired=0
            JOIN model_profiles m ON m.id=s.profile_id
            JOIN provider_connections c ON c.id=m.connection_id
            WHERE q.id=?2 AND s.id=?3 AND s.status='running'
            AND c.id=?4 AND c.provider=?5 AND c.enabled=1 AND c.health='verified'
            AND m.model=?6 AND m.effort=?7 AND (
              (s.assignment_id=?8 AND EXISTS(SELECT 1 FROM assignments a
                WHERE a.id=s.assignment_id AND a.employee_id=e.id AND a.status='running'))
              OR (s.thread_id=?9 AND s.turn_id=?10 AND q.purpose='employee_chat'
                AND c.alias=c.provider AND c.vault_ref IS NOT NULL
                AND EXISTS(SELECT 1 FROM conversation_threads h
                  JOIN employee_models em ON em.employee_id=h.employee_id
                  WHERE h.id=s.thread_id AND h.employee_id=e.id AND em.profile_id=s.profile_id))
            ))",
            params![
                r.employee,
                id,
                r.session,
                r.profile.connection_id,
                p.name(),
                r.profile.model,
                r.profile.effort.unwrap_or(""),
                assignment,
                thread,
                turn
            ],
            |row| row.get(0),
        )?;
        if !valid {
            return Err(Error::Invalid);
        }
        Ok(())
    }
    fn reserve(&self, id: i64, r: &Request, q: Quote, max: u32) -> Result<i64> {
        if q.profile != r.profile || q.input_bound == 0 || max == 0 {
            return Err(Error::Pricing);
        }
        let amount = q.cost(q.input_bound, max.into())?;
        let tx = self.begin()?;
        self.validate(&tx, id, r)?;
        let n: i64 = tx.query_row(
            "SELECT count(*) FROM api_attempts WHERE request_id=?",
            [id],
            |r| r.get(0),
        )?;
        if n >= MAX_ATTEMPTS {
            return Err(Error::Retry);
        }
        if n > 0 {
            let allowed:bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM api_attempts a
            JOIN spending.charges c ON c.attempt=a.id AND c.company=?
            WHERE a.request_id=? AND a.attempt=? AND a.status='failed' AND c.reason='rate_limit'
            AND a.ended + (1 << (a.attempt-1)) <= unixepoch()
            AND unixepoch() - (SELECT created FROM api_requests WHERE id=a.request_id) BETWEEN 0 AND 120)",
            params![self.company,id,n],
            |r|r.get(0),
            )?;
            if !allowed {
                return Err(Error::Retry);
            }
        }
        self.gate(&tx, amount)?;
        tx.execute(
            "INSERT INTO api_attempts(request_id,attempt,status) VALUES(?,?,'reserved')",
            params![id, n + 1],
        )?;
        let attempt = tx.last_insert_rowid();
        tx.execute(
            "INSERT INTO budget_reservations VALUES(?,?,'held')",
            params![attempt, amount],
        )?;
        tx.execute(
            "INSERT INTO spending.charges(company,attempt,reservation,exposure) VALUES(?,?,?,?)",
            params![self.company, attempt, amount, amount],
        )?;
        tx.commit()?;
        Ok(attempt)
    }
    fn dispatch(&self, id: i64, r: &Request) -> Result<()> {
        let tx = self.begin()?;
        self.validate(&tx, id, r)?;
        self.gate(&tx, 0)?;
        r.check_stop().map_err(Error::Provider)?;
        let local=tx.execute(
            "UPDATE api_attempts SET status='dispatched' WHERE id=? AND request_id=? AND status='reserved'",
            params![r.attempt,id],
        )?;
        let shared=tx.execute(
            "UPDATE spending.charges SET reason='dispatched' WHERE company=? AND attempt=? AND reason='reserved'",
            params![self.company,r.attempt],
        )?;
        if local != 1 || shared != 1 {
            return Err(Error::State);
        }
        tx.commit()?;
        Ok(())
    }
    // Compare-and-set both records in the same transaction; duplicates cannot charge twice.
    fn finish(
        &self,
        attempt: i64,
        expected: &str,
        status: &str,
        reason: &str,
        usage: Option<&Usage>,
        cost: Option<i64>,
        basis: &str,
    ) -> Result<()> {
        let tx = self.begin()?;
        let pending = cost.is_none();
        let state = if pending {
            "pending"
        } else if usage.is_some() {
            "settled"
        } else {
            "released"
        };
        if tx.execute(
            "UPDATE api_attempts SET status=?,ended=coalesce(ended,unixepoch()) WHERE id=? AND status=?",
            params![status,attempt,expected],
        )?!=1 {
            return Err(Error::State);
        }
        let previous = match expected {
            "uncertain" => "pending",
            "completed" => "settled",
            _ => "held",
        };
        if tx.execute(
            "UPDATE budget_reservations SET status=? WHERE attempt_id=? AND status=?",
            params![state, attempt, previous],
        )? != 1
        {
            return Err(Error::State);
        }
        if tx.execute(
            "UPDATE spending.charges SET exposure=coalesce(?,reservation),pending=?,reason=?
            WHERE company=? AND attempt=? AND pending=?",
            params![
                cost,
                pending,
                reason,
                self.company,
                attempt,
                expected == "uncertain"
            ],
        )? != 1
        {
            return Err(Error::State);
        }
        if let Some(u) = usage {
            let written=tx.execute(
              "INSERT INTO usage_ledger(attempt_id,input_tokens,output_tokens,cached_tokens,reasoning_tokens,cost_microusd,basis)
              VALUES(?,?,?,?,?,?,?) ON CONFLICT(attempt_id) DO UPDATE SET cost_microusd=excluded.cost_microusd,basis=excluded.basis
              WHERE usage_ledger.basis IN ('unknown','estimated') AND excluded.basis='confirmed'",
              params![attempt,u.input,u.output,u.cached,u.reasoning,cost,basis],
            )?;
            if written != 1 {
                return Err(Error::State);
            }
        }
        tx.commit()?;
        Ok(())
    }
    // Only an explicit, authoritative later receipt may clear uncertainty. Never replay.
    pub fn reconcile(&self, attempt: i64, confirmed: u64) -> Result<()> {
        let cost = i64::try_from(confirmed).map_err(|_| Error::Invalid)?;
        let previous = if self.db.query_row(
            "SELECT EXISTS(SELECT 1 FROM usage_ledger WHERE attempt_id=? AND basis='estimated')",
            [attempt],
            |r| r.get::<_, bool>(0),
        )? {
            "completed"
        } else {
            "uncertain"
        };
        self.finish(
            attempt,
            previous,
            previous,
            "reconciled",
            Some(&Usage::default()),
            Some(cost),
            "confirmed",
        )
    }
    fn account(&self, attempt: i64, u: &Usage, q: Quote) -> Result<()> {
        let valid = [u.input, u.output, u.cached, u.reasoning]
            .into_iter()
            .flatten()
            .all(|v| i64::try_from(v).is_ok())
            && !matches!((u.cached,u.input),(Some(c),Some(i)) if c>i)
            && !matches!((u.reasoning,u.output),(Some(r),Some(o)) if r>o);
        let (cost, basis) = match (u.reported_microusd, u.input, u.output) {
            (Some(c), _, _) if i64::try_from(c).is_ok() => (Some(c as i64), "confirmed"),
            (None, Some(i), Some(o)) if valid => match q.cost(i, o) {
                Ok(v) => (Some(v), "estimated"),
                Err(_) => (None, "unknown"),
            },
            _ => (None, "unknown"),
        };
        let empty = Usage::default();
        self.finish(
            attempt,
            "dispatched",
            if cost.is_some() {
                "completed"
            } else {
                "uncertain"
            },
            if cost.is_some() {
                "response"
            } else {
                "missing_usage"
            },
            Some(if valid { u } else { &empty }),
            cost,
            basis,
        )
    }
    fn fail(&self, attempt: i64, error: &Failure) -> Result<()> {
        use Failure::*;
        let (reason, rejected) = match error {
            Limited => ("rate_limit", true),
            Denied => ("credentials", true),
            NoCredit => ("credit", true),
            Invalid => ("invalid", true),
            Unsupported | ProfileMismatch => ("profile", true),
            Cancelled => ("cancelled", false),
            Timeout => ("timeout", false),
            Unavailable => ("unavailable", false),
            Malformed => ("malformed", false),
            Uncertain => ("unknown", false),
        };
        if rejected {
            self.finish(
                attempt,
                "dispatched",
                "failed",
                reason,
                None,
                Some(0),
                "unknown",
            )
        } else {
            self.finish(
                attempt,
                "dispatched",
                "uncertain",
                reason,
                Some(&Usage::default()),
                None,
                "unknown",
            )
        }
    }
    pub fn run(
        &self,
        id: i64,
        mut r: Request,
        quote: Option<Quote>,
        connector: &dyn Connector,
        delta: &mut dyn FnMut(&str),
    ) -> Result<Response> {
        let q = quote.ok_or(Error::Pricing)?;
        if connector.profile() != r.profile {
            return Err(Error::Invalid);
        }
        let max = connector.capabilities().max_output.ok_or(Error::Pricing)?;
        r.attempt = self.reserve(id, &r, q, max)?;
        if let Err(err) = self.dispatch(id, &r) {
            self.finish(
                r.attempt,
                "reserved",
                "cancelled",
                "before_send",
                None,
                Some(0),
                "unknown",
            )?;
            return Err(err);
        }
        match inference::execute(connector, &r, delta) {
            Ok(reply) => {
                self.account(r.attempt, &reply.usage, q)?;
                Ok(reply)
            }
            Err(e) => {
                self.fail(r.attempt, &e)?;
                Err(Error::Provider(e))
            }
        }
    }
}
#[cfg(test)]
#[path = "accounting_tests.rs"]
mod tests;
