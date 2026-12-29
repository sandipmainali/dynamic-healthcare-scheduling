WITH ranked_entries AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY patient_id, doctor_id, preferred_date
      ORDER BY CASE WHEN status = 'NOTIFIED' THEN 0 ELSE 1 END, created_at, id
    ) AS entry_rank
  FROM waitlist_entries
  WHERE status IN ('WAITING', 'NOTIFIED')
)
UPDATE waitlist_entries AS entry
SET status = 'CANCELLED',
    updated_at = CURRENT_TIMESTAMP
FROM ranked_entries
WHERE entry.id = ranked_entries.id
  AND ranked_entries.entry_rank > 1;

WITH ranked_entries AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY patient_id
      ORDER BY CASE WHEN status = 'NOTIFIED' THEN 0 ELSE 1 END, created_at, id
    ) AS entry_rank
  FROM waitlist_entries
  WHERE status IN ('WAITING', 'NOTIFIED')
)
UPDATE waitlist_entries AS entry
SET status = 'CANCELLED',
    updated_at = CURRENT_TIMESTAMP
FROM ranked_entries
WHERE entry.id = ranked_entries.id
  AND ranked_entries.entry_rank > 3;

CREATE UNIQUE INDEX waitlist_entries_one_active_patient_doctor_date
  ON waitlist_entries (patient_id, doctor_id, preferred_date)
  WHERE status IN ('WAITING', 'NOTIFIED');
