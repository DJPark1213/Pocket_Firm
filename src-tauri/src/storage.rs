use rusqlite::{Connection, OpenFlags};
use std::{error::Error, fs, path::Path};

type Result<T> = std::result::Result<T, Box<dyn Error>>;

fn snapshot(source: &Path, destination: &Path) -> Result<()> {
    let db = Connection::open_with_flags(source, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    db.backup("main", destination, None)?;
    Ok(())
}

// AppData can be virtualized by the launching package. Publish a complete
// snapshot outside AppData once, leaving the original databases untouched.
pub fn prepare(root: &Path, previous: &Path) -> Result<()> {
    if root.try_exists()? {
        return Ok(());
    }
    let catalog = previous.join("accounts.db");
    let legacy = previous.join("office.db");
    if !catalog.try_exists()? && !legacy.try_exists()? {
        return Ok(());
    }
    let stage = root.with_file_name(format!(".pocket-firm-import-{}", crate::auth::token()?));
    fs::create_dir(&stage)?;
    if catalog.try_exists()? {
        let copy = stage.join("accounts.db");
        snapshot(&catalog, &copy)?;
        let spending = previous.join("development.db");
        if spending.try_exists()? {
            snapshot(&spending, &stage.join("development.db"))?;
        }
        let db = Connection::open_with_flags(copy, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        fs::create_dir(stage.join("companies"))?;
        let mut query = db.prepare("SELECT id FROM companies")?;
        for row in query.query_map([], |row| row.get::<_, String>(0))? {
            let id = row?;
            if id.len() != 32 || !id.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err("Invalid company identifier during migration".into());
            }
            let file = Path::new("companies").join(format!("{id}.db"));
            snapshot(&previous.join(&file), &stage.join(file))?;
        }
    } else {
        snapshot(&legacy, &stage.join("office.db"))?;
    }
    fs::rename(stage, root)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn restart_from_empty_launcher_preserves_catalog_and_company() -> Result<()> {
        let dir = std::env::temp_dir().join(crate::auth::token()?);
        fs::create_dir(&dir)?;
        let root = dir.join("active");
        let old = dir.join("previous");
        fs::create_dir_all(old.join("companies"))?;
        let spending = Connection::open(old.join("development.db"))?;
        spending.execute_batch(
            "CREATE TABLE charges(exposure INTEGER); INSERT INTO charges VALUES(42);",
        )?;
        drop(spending);
        let db = Connection::open(old.join("accounts.db"))?;
        db.execute_batch(
            "PRAGMA journal_mode=WAL; CREATE TABLE companies(id TEXT);
            INSERT INTO companies VALUES('0123456789abcdef0123456789abcdef')",
        )?;
        let file = "companies/0123456789abcdef0123456789abcdef.db";
        assert!(prepare(&root, &old).is_err());
        assert!(!root.exists());
        Connection::open(old.join(file))?.execute_batch("CREATE TABLE office(id INTEGER)")?;
        prepare(&root, &old)?;
        prepare(&root, &dir.join("empty"))?;
        assert_eq!(
            Connection::open(root.join("development.db"))?.query_row(
                "SELECT exposure FROM charges",
                [],
                |r| r.get::<_, i64>(0)
            )?,
            42
        );
        assert!(Connection::open(root.join(file))?.table_exists(None, "office")?);
        assert!(Connection::open(root.join("accounts.db"))?.table_exists(None, "companies")?);
        drop(db);
        fs::remove_dir_all(dir)?;
        Ok(())
    }
}
