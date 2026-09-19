-- CreateEnum
CREATE TYPE "WaitlistStatus" AS ENUM ('WAITING', 'NOTIFIED', 'CONFIRMED', 'EXPIRED', 'CANCELLED', 'DECLINED');

-- AlterTable
ALTER TABLE "appointments" ADD COLUMN     "checked_out_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "visit_type_durations" (
    "id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "visit_type" "VisitType" NOT NULL,
    "min_minutes" INTEGER NOT NULL,
    "max_minutes" INTEGER NOT NULL,
    "default_minutes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "visit_type_durations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waitlist_entries" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "visit_type" "VisitType" NOT NULL,
    "priority" "AppointmentPriority" NOT NULL DEFAULT 'ROUTINE',
    "preferred_date" DATE NOT NULL,
    "status" "WaitlistStatus" NOT NULL DEFAULT 'WAITING',
    "priority_score" INTEGER NOT NULL DEFAULT 0,
    "notified_at" TIMESTAMPTZ(6),
    "notify_expires_at" TIMESTAMPTZ(6),
    "offered_starts_at" TIMESTAMPTZ(6),
    "offered_ends_at" TIMESTAMPTZ(6),
    "resulting_appointment_id" UUID,
    "reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "visit_type_durations_doctor_id_visit_type_key" ON "visit_type_durations"("doctor_id", "visit_type");

-- CreateIndex
CREATE UNIQUE INDEX "waitlist_entries_resulting_appointment_id_key" ON "waitlist_entries"("resulting_appointment_id");

-- CreateIndex
CREATE INDEX "waitlist_entries_doctor_id_preferred_date_status_priority_s_idx" ON "waitlist_entries"("doctor_id", "preferred_date", "status", "priority_score");

-- CreateIndex
CREATE INDEX "waitlist_entries_patient_id_status_idx" ON "waitlist_entries"("patient_id", "status");

-- CreateIndex
CREATE INDEX "waitlist_entries_status_notify_expires_at_idx" ON "waitlist_entries"("status", "notify_expires_at");

-- AddForeignKey
ALTER TABLE "visit_type_durations" ADD CONSTRAINT "visit_type_durations_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
