CREATE TABLE memo (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 team INTEGER NOT NULL REFERENCES department(id),
 author INTEGER REFERENCES employee(id),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 500),
 created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE meeting (
 team INTEGER PRIMARY KEY REFERENCES department(id),
 topic TEXT NOT NULL CHECK(length(topic) BETWEEN 1 AND 100),
 attendees TEXT NOT NULL CHECK(json_array_length(attendees) BETWEEN 1 AND 8)
);
PRAGMA user_version=3;
