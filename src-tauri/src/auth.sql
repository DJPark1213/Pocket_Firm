CREATE TABLE IF NOT EXISTS local_owner (
    id INTEGER PRIMARY KEY CHECK(id>0),
    language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','ko')),
    look INTEGER NOT NULL DEFAULT 0 CHECK(look BETWEEN 0 AND 59),
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    recovery_hash TEXT NOT NULL,
    device_id TEXT NOT NULL UNIQUE,
    trusted_hash TEXT,
    failures INTEGER NOT NULL DEFAULT 0,
    retry_after INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY NOT NULL,
    owner INTEGER NOT NULL REFERENCES local_owner(id)
);

CREATE TABLE IF NOT EXISTS startup_owner (
    slot INTEGER PRIMARY KEY CHECK(slot=1),
    owner INTEGER NOT NULL REFERENCES local_owner(id)
);
PRAGMA user_version=1;
