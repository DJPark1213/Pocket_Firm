CREATE TABLE message(
 id INTEGER PRIMARY KEY,
 recipient TEXT NOT NULL,
 body TEXT NOT NULL,
 created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE INDEX thread ON message(recipient,id);
CREATE TABLE material(
 id INTEGER PRIMARY KEY,
 message INTEGER NOT NULL REFERENCES message(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 voice INTEGER NOT NULL,
 content BLOB NOT NULL
);
PRAGMA user_version=4;
