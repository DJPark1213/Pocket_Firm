-- No credentials, raw provider payloads or executable tool calls belong here.
CREATE TABLE provider_connections (
 id INTEGER PRIMARY KEY, alias TEXT NOT NULL UNIQUE, provider TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
) STRICT;
CREATE TABLE model_profiles (
 id INTEGER PRIMARY KEY, connection_id INTEGER NOT NULL REFERENCES provider_connections,
 model TEXT NOT NULL, effort TEXT NOT NULL DEFAULT '', UNIQUE(connection_id,model,effort)
) STRICT;
CREATE TABLE runtime_settings (
 id INTEGER PRIMARY KEY CHECK(id=1), default_profile INTEGER REFERENCES model_profiles,
 company_limit_microusd INTEGER CHECK(company_limit_microusd>=0)
) STRICT;
INSERT INTO runtime_settings(id) VALUES(1);
CREATE TABLE employee_models (
 employee_id INTEGER PRIMARY KEY REFERENCES employee, profile_id INTEGER NOT NULL REFERENCES model_profiles
) STRICT;
CREATE TABLE assignments (
 id INTEGER PRIMARY KEY, employee_id INTEGER NOT NULL REFERENCES employee,
 objective TEXT NOT NULL CHECK(length(trim(objective)) BETWEEN 1 AND 2000),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN
 ('draft','ready','running','waiting','paused','interrupted','failed','review','accepted','cancelled','archived')),
 created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE INDEX assignments_by_employee ON assignments(employee_id,id);
CREATE TABLE execution_sessions (
 id INTEGER PRIMARY KEY, assignment_id INTEGER NOT NULL REFERENCES assignments,
 profile_id INTEGER NOT NULL REFERENCES model_profiles,
 status TEXT NOT NULL CHECK(status IN ('running','paused','interrupted','completed','failed','cancelled')),
 checkpoint TEXT, started INTEGER NOT NULL DEFAULT(unixepoch()), ended INTEGER,
 UNIQUE(assignment_id,id)
) STRICT;
CREATE TABLE execution_events (
 id INTEGER PRIMARY KEY, assignment_id INTEGER NOT NULL REFERENCES assignments,
 session_id INTEGER, kind TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch()),
 FOREIGN KEY(assignment_id,session_id) REFERENCES execution_sessions(assignment_id,id)
) STRICT;
CREATE INDEX events_by_assignment ON execution_events(assignment_id,id);
CREATE TABLE api_requests (
 id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES execution_sessions,
 purpose TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE api_attempts (
 id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL REFERENCES api_requests,
 attempt INTEGER NOT NULL CHECK(attempt>0), status TEXT NOT NULL CHECK(status IN
 ('reserved','dispatched','completed','failed','cancelled','uncertain')),
 started INTEGER NOT NULL DEFAULT(unixepoch()), ended INTEGER, UNIQUE(request_id,attempt)
) STRICT;
-- Amounts are integer millionths of a US dollar. NULL usage is unknown.
CREATE TABLE budget_reservations (
 attempt_id INTEGER PRIMARY KEY REFERENCES api_attempts,
 amount_microusd INTEGER NOT NULL CHECK(amount_microusd>=0),
 status TEXT NOT NULL CHECK(status IN ('held','pending','settled','released'))
) STRICT;
CREATE TABLE usage_ledger (
 attempt_id INTEGER PRIMARY KEY REFERENCES api_attempts,
 input_tokens INTEGER CHECK(input_tokens>=0), output_tokens INTEGER CHECK(output_tokens>=0),
 cached_tokens INTEGER CHECK(cached_tokens>=0), reasoning_tokens INTEGER CHECK(reasoning_tokens>=0),
 cost_microusd INTEGER CHECK(cost_microusd>=0),
 basis TEXT NOT NULL CHECK(basis IN ('estimated','confirmed','unknown')),
 CHECK((basis='unknown')=(cost_microusd IS NULL))
) STRICT;
CREATE TABLE resource_grants (
 id INTEGER PRIMARY KEY, assignment_id INTEGER NOT NULL REFERENCES assignments,
 resource TEXT NOT NULL, capability TEXT NOT NULL CHECK(capability IN ('read','create')),
 expires INTEGER NOT NULL, revoked INTEGER
) STRICT;
CREATE TABLE artifacts (
 id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES execution_sessions,
 path TEXT NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
CREATE TABLE verification_results (
 id INTEGER PRIMARY KEY, artifact_id INTEGER NOT NULL REFERENCES artifacts,
 check_name TEXT NOT NULL, outcome TEXT NOT NULL CHECK(outcome IN ('pass','fail','unknown')),
 created INTEGER NOT NULL DEFAULT(unixepoch())
) STRICT;
PRAGMA user_version=9;
