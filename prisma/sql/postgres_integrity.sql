-- Idempotent integrity: btree_gist exclusion, checks, and legal status transitions.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  ALTER TABLE availability_rules
    ADD CONSTRAINT availability_rules_day_of_week_check CHECK (day_of_week BETWEEN 0 AND 6);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE availability_rules
    ADD CONSTRAINT availability_rules_time_check CHECK (start_local_time < end_local_time);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE availability_rules
    ADD CONSTRAINT availability_rules_interval_check CHECK (slot_interval_minutes BETWEEN 5 AND 60);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE availability_rules
    ADD CONSTRAINT availability_rules_date_check CHECK (effective_to IS NULL OR effective_to >= effective_from);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE schedule_blocks
    ADD CONSTRAINT schedule_blocks_time_check CHECK (starts_at < ends_at);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE appointments
    ADD CONSTRAINT appointments_time_check CHECK (starts_at < ends_at AND estimated_minutes > 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.appointments'::regclass
      AND conname = 'appointments_no_active_overlap'
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_no_active_overlap EXCLUDE USING gist
        (doctor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
        WHERE (status NOT IN ('CANCELLED', 'NO_SHOW', 'RESCHEDULED', 'EXPIRED'));
  END IF;
END $$;

DO $$
BEGIN
  ALTER TABLE payments
    ADD CONSTRAINT payments_amount_check CHECK (amount_minor >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE payments
    ADD CONSTRAINT payments_currency_check CHECK (currency ~ '^[A-Z]{3}$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE consultation_fees
    ADD CONSTRAINT consultation_fees_amount_check CHECK (amount_minor >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION enforce_appointment_transition() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status <> OLD.status THEN
    IF NOT (
      (OLD.status = 'HELD' AND NEW.status IN ('PENDING_PAYMENT', 'EXPIRED', 'CANCELLED'))
      OR (OLD.status = 'PENDING_PAYMENT' AND NEW.status IN ('CONFIRMED', 'CANCELLED', 'EXPIRED'))
      OR (OLD.status = 'CONFIRMED' AND NEW.status IN ('CHECKED_IN', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW'))
      OR (OLD.status = 'CHECKED_IN' AND NEW.status IN ('IN_CONSULTATION', 'CANCELLED'))
      OR (OLD.status = 'IN_CONSULTATION' AND NEW.status = 'COMPLETED')
    ) THEN
      RAISE EXCEPTION 'invalid appointment status transition: % -> %', OLD.status, NEW.status;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS appointments_transition_guard ON appointments;
CREATE TRIGGER appointments_transition_guard BEFORE UPDATE ON appointments
FOR EACH ROW EXECUTE FUNCTION enforce_appointment_transition();
