-- Time-boxed clinical status: Busy / Emergency / Unavailable now expire automatically.
ALTER TABLE "doctors"
  ADD COLUMN "status_until" TIMESTAMPTZ(6),
  ADD COLUMN "status_reason" VARCHAR(500),
  ADD COLUMN "status_changed_at" TIMESTAMPTZ(6);
