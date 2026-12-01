CREATE INDEX IF NOT EXISTS refresh_sessions_active_user_idx
  ON refresh_sessions(user_id, expires_at DESC)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS conversations_user_active_idx
  ON conversations(user_id, updated_at DESC)
  WHERE archived_at IS NULL;
