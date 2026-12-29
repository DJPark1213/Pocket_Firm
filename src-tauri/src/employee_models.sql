-- Employee preferences are copied into the session at creation, never on edit.
ALTER TABLE employee_models ADD COLUMN max_output INTEGER
    CHECK(max_output BETWEEN 1 AND 16384);
ALTER TABLE execution_sessions ADD COLUMN max_output INTEGER
    CHECK(max_output BETWEEN 1 AND 16384);
CREATE TRIGGER snapshot_employee_limit AFTER INSERT ON execution_sessions
WHEN NEW.max_output IS NULL
BEGIN
    UPDATE execution_sessions SET max_output=(
        SELECT m.max_output FROM assignments a JOIN employee_models m ON m.employee_id=a.employee_id
        WHERE a.id=NEW.assignment_id AND m.profile_id=NEW.profile_id
    ) WHERE id=NEW.id;
END;
PRAGMA user_version=11;
