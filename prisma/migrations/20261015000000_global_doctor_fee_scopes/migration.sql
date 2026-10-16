CREATE TYPE "FeeScope" AS ENUM ('GLOBAL', 'DOCTOR');

ALTER TABLE "consultation_fees"
  ALTER COLUMN "doctor_id" DROP NOT NULL,
  ALTER COLUMN "department_id" DROP NOT NULL,
  ADD COLUMN "scope" "FeeScope" NOT NULL DEFAULT 'DOCTOR',
  ADD COLUMN "reason_code" VARCHAR(60) NOT NULL DEFAULT 'ANNUAL_REVIEW',
  ADD COLUMN "reason_note" VARCHAR(500);

CREATE INDEX "consultation_fees_scope_visit_type_effective_from_idx"
  ON "consultation_fees" ("scope", "visit_type", "effective_from");
CREATE INDEX "consultation_fees_doctor_id_department_id_visit_type_effective_from_idx"
  ON "consultation_fees" ("doctor_id", "department_id", "visit_type", "effective_from");
CREATE UNIQUE INDEX "consultation_fees_doctor_schedule_key"
  ON "consultation_fees" ("doctor_id", "department_id", "visit_type", "effective_from")
  WHERE "scope" = 'DOCTOR';
CREATE UNIQUE INDEX "consultation_fees_global_schedule_key"
  ON "consultation_fees" ("visit_type", "effective_from")
  WHERE "scope" = 'GLOBAL';

ALTER TABLE "consultation_fees"
  ADD CONSTRAINT "consultation_fees_scope_fields_check"
  CHECK (
    ("scope" = 'GLOBAL' AND "doctor_id" IS NULL AND "department_id" IS NULL)
    OR
    ("scope" = 'DOCTOR' AND "doctor_id" IS NOT NULL AND "department_id" IS NOT NULL)
  );
