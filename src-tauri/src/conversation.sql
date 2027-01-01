-- Pre-existing messages remain local history with unknown authorship.
CREATE TABLE conversation_threads(
 id TEXT PRIMARY KEY DEFAULT(lower(hex(randomblob(16)))),
 employee_id INTEGER NOT NULL UNIQUE REFERENCES employee
) STRICT;
CREATE TABLE conversation_turns(
 id INTEGER PRIMARY KEY,
 thread_id TEXT NOT NULL REFERENCES conversation_threads,
 client_key TEXT NOT NULL UNIQUE CHECK(length(client_key) BETWEEN 1 AND 128),
 UNIQUE(thread_id,id)
) STRICT;
CREATE TABLE conversation_messages(
 message_id INTEGER PRIMARY KEY REFERENCES message,
 turn_id INTEGER NOT NULL REFERENCES conversation_turns,
 speaker TEXT NOT NULL CHECK(speaker IN ('owner','employee')),
 UNIQUE(turn_id,speaker)
) STRICT;
CREATE TRIGGER check_message_origin BEFORE INSERT ON conversation_messages
WHEN NOT EXISTS (
 SELECT 1 FROM conversation_turns t JOIN conversation_threads h ON h.id=t.thread_id
 JOIN message m ON m.id=NEW.message_id
 WHERE t.id=NEW.turn_id AND m.recipient='person:'||h.employee_id
)
BEGIN SELECT RAISE(ABORT,'invalid recipient'); END;

-- Rebuild the parent while retaining IDs referenced by requests, events and artifacts.
DROP TRIGGER pause_disconnected;
CREATE TABLE sessions_v13(
 id INTEGER PRIMARY KEY, assignment_id INTEGER REFERENCES assignments,
 profile_id INTEGER NOT NULL REFERENCES model_profiles,
 status TEXT NOT NULL CHECK(status IN ('running','paused','interrupted','completed','failed','cancelled')),
 checkpoint TEXT, started INTEGER NOT NULL DEFAULT(unixepoch()), ended INTEGER,
 max_output INTEGER CHECK(max_output BETWEEN 1 AND 16384),
 thread_id TEXT, turn_id INTEGER UNIQUE,
 CHECK((assignment_id IS NOT NULL AND thread_id IS NULL AND turn_id IS NULL)
    OR (assignment_id IS NULL AND thread_id IS NOT NULL AND turn_id IS NOT NULL)),
 FOREIGN KEY(thread_id,turn_id) REFERENCES conversation_turns(thread_id,id),
 UNIQUE(assignment_id,id)
) STRICT;
INSERT INTO sessions_v13(id,assignment_id,profile_id,status,checkpoint,started,ended,max_output)
 SELECT id,assignment_id,profile_id,status,checkpoint,started,ended,max_output FROM execution_sessions;
DROP TABLE execution_sessions;
ALTER TABLE sessions_v13 RENAME TO execution_sessions;
CREATE UNIQUE INDEX one_active_conversation ON execution_sessions(thread_id)
 WHERE thread_id IS NOT NULL AND status IN ('running','paused');

CREATE TRIGGER pause_disconnected AFTER UPDATE OF enabled, health, vault_ref ON provider_connections
WHEN NEW.enabled=0 OR NEW.health!='verified' OR NEW.vault_ref IS NOT OLD.vault_ref
BEGIN
  INSERT INTO execution_events(assignment_id,session_id,kind)
    SELECT s.assignment_id,s.id,'connection_lost'
    FROM execution_sessions s JOIN model_profiles p ON p.id=s.profile_id
    WHERE p.connection_id=NEW.id AND s.status='running' AND s.assignment_id IS NOT NULL;
  UPDATE assignments SET status='waiting' WHERE status='running' AND id IN (
    SELECT s.assignment_id FROM execution_sessions s JOIN model_profiles p ON p.id=s.profile_id
    WHERE p.connection_id=NEW.id AND s.status='running'
  );
  UPDATE execution_sessions SET status='paused' WHERE status='running'
    AND profile_id IN (SELECT id FROM model_profiles WHERE connection_id=NEW.id);
END;
PRAGMA user_version=13;
