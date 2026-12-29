CREATE TABLE placement (
 team INTEGER PRIMARY KEY REFERENCES department(id) ON DELETE CASCADE,
 slot INTEGER UNIQUE NOT NULL CHECK(slot>=0)
);
INSERT INTO placement SELECT id,row_number() OVER (ORDER BY id)-1 FROM department;
CREATE TABLE executive (
 role TEXT PRIMARY KEY NOT NULL CHECK(role IN ('ceo','assistant')),
 look INTEGER NOT NULL CHECK(look BETWEEN 0 AND 7)
);
INSERT INTO executive VALUES ('ceo',0),('assistant',5);
PRAGMA user_version=1;
