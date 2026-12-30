DROP TRIGGER snapshot_employee_limit;
ALTER TABLE employee_models DROP COLUMN max_output;
-- Never replay a paused session simply because credentials were restored.
CREATE TRIGGER pause_disconnected AFTER UPDATE OF enabled, health, vault_ref ON provider_connections
WHEN NEW.enabled=0 OR NEW.health!='verified' OR NEW.vault_ref IS NOT OLD.vault_ref
BEGIN
  INSERT INTO execution_events(assignment_id,session_id,kind)
    SELECT s.assignment_id,s.id,'connection_lost'
    FROM execution_sessions s JOIN model_profiles p ON p.id=s.profile_id
    WHERE p.connection_id=NEW.id AND s.status='running';
  UPDATE assignments SET status='waiting' WHERE status='running' AND id IN (
    SELECT s.assignment_id FROM execution_sessions s JOIN model_profiles p ON p.id=s.profile_id
    WHERE p.connection_id=NEW.id AND s.status='running'
  );
  UPDATE execution_sessions SET status='paused' WHERE status='running'
    AND profile_id IN (SELECT id FROM model_profiles WHERE connection_id=NEW.id);
END;
PRAGMA user_version=12;
