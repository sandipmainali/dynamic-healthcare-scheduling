-- CreateEnum
CREATE TYPE "ConsultationNoteStatus" AS ENUM ('DRAFT', 'FINALIZED');

-- AlterTable
ALTER TABLE "doctors" ADD COLUMN     "deactivated_at" TIMESTAMPTZ(6),
ADD COLUMN     "deactivation_reason" VARCHAR(500);

-- CreateTable
CREATE TABLE "consultation_notes" (
    "id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "status" "ConsultationNoteStatus" NOT NULL DEFAULT 'DRAFT',
    "chief_complaint" TEXT,
    "findings" TEXT,
    "diagnosis" TEXT,
    "treatment_plan" TEXT,
    "medications" TEXT,
    "precautions" TEXT,
    "follow_up" TEXT,
    "private_notes" TEXT,
    "finalized_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "consultation_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "consultation_notes_appointment_id_key" ON "consultation_notes"("appointment_id");

-- CreateIndex
CREATE INDEX "consultation_notes_patient_id_status_finalized_at_idx" ON "consultation_notes"("patient_id", "status", "finalized_at");

-- CreateIndex
CREATE INDEX "consultation_notes_doctor_id_updated_at_idx" ON "consultation_notes"("doctor_id", "updated_at");

-- AddForeignKey
ALTER TABLE "consultation_notes" ADD CONSTRAINT "consultation_notes_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultation_notes" ADD CONSTRAINT "consultation_notes_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultation_notes" ADD CONSTRAINT "consultation_notes_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
