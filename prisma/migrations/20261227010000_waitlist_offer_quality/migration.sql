ALTER TABLE waitlist_entries
  ADD COLUMN ignored_offer_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN notify_after TIMESTAMPTZ;

CREATE INDEX waitlist_entries_doctor_date_queue_idx
  ON waitlist_entries (doctor_id, preferred_date, status, priority_score, ignored_offer_count);
DROP INDEX IF EXISTS "waitlist_entries_doctor_id_preferred_date_status_priority_s_idx";

CREATE TABLE waitlist_declined_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  waitlist_entry_id UUID NOT NULL REFERENCES waitlist_entries(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT waitlist_declined_offers_entry_start_key UNIQUE (waitlist_entry_id, starts_at)
);

CREATE INDEX waitlist_declined_offers_entry_created_idx
  ON waitlist_declined_offers (waitlist_entry_id, created_at);

ALTER TABLE public.waitlist_declined_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.waitlist_declined_offers FROM PUBLIC;

DO $$
DECLARE
  has_anon BOOLEAN;
  has_authenticated BOOLEAN;
  role_name TEXT;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') INTO has_anon;
  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') INTO has_authenticated;

  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.waitlist_declined_offers FROM %I', role_name);
    END IF;
  END LOOP;

  IF has_anon AND has_authenticated THEN
    CREATE POLICY deny_data_api_access ON public.waitlist_declined_offers
      AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
  ELSIF has_anon THEN
    CREATE POLICY deny_data_api_access ON public.waitlist_declined_offers
      AS RESTRICTIVE FOR ALL TO anon USING (false) WITH CHECK (false);
  ELSIF has_authenticated THEN
    CREATE POLICY deny_data_api_access ON public.waitlist_declined_offers
      AS RESTRICTIVE FOR ALL TO authenticated USING (false) WITH CHECK (false);
  END IF;
END;
$$;
