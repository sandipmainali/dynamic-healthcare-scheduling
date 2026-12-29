ALTER TABLE notifications
  ADD COLUMN archived_at TIMESTAMPTZ(6);

CREATE INDEX notifications_user_archive_created_idx
  ON notifications (user_id, archived_at, created_at);
