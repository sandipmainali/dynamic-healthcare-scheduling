-- CreateEnum
CREATE TYPE "MedicalDocumentKind" AS ENUM ('PDF', 'IMAGE');

-- CreateTable
CREATE TABLE "medical_documents" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "appointment_id" UUID,
    "uploaded_by_user_id" UUID NOT NULL,
    "kind" "MedicalDocumentKind" NOT NULL,
    "original_name" VARCHAR(200) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_path" VARCHAR(300) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "medical_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "medical_documents_storage_path_key" ON "medical_documents"("storage_path");
CREATE INDEX "medical_documents_patient_id_created_at_idx" ON "medical_documents"("patient_id", "created_at");
CREATE INDEX "medical_documents_appointment_id_idx" ON "medical_documents"("appointment_id");

-- AddForeignKey
ALTER TABLE "medical_documents" ADD CONSTRAINT "medical_documents_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "medical_documents" ADD CONSTRAINT "medical_documents_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
