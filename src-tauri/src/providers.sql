-- A fresh opaque reference per replacement prevents stale checks from updating a new key.
ALTER TABLE provider_connections ADD COLUMN vault_ref TEXT;
CREATE UNIQUE INDEX provider_vault ON provider_connections(vault_ref);
ALTER TABLE provider_connections ADD COLUMN health TEXT NOT NULL DEFAULT 'unchecked';
ALTER TABLE provider_connections ADD COLUMN checked_at INTEGER;
ALTER TABLE provider_connections ADD COLUMN catalog TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(catalog));
PRAGMA user_version=10;
