-- "Notify me if an earlier appointment opens up": a waitlist entry may point at the patient's existing,
-- later appointment so that accepting an offer moves that booking instead of creating a second one.
ALTER TABLE "waitlist_entries" ADD COLUMN "current_appointment_id" UUID;

ALTER TABLE "waitlist_entries"
  ADD CONSTRAINT "waitlist_entries_current_appointment_id_fkey"
  FOREIGN KEY ("current_appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "waitlist_entries_current_appointment_id_idx" ON "waitlist_entries"("current_appointment_id");
