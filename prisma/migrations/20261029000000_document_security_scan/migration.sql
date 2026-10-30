CREATE TYPE "MedicalDocumentScanStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "medical_documents"
ADD COLUMN "scan_status" "MedicalDocumentScanStatus" NOT NULL DEFAULT 'REJECTED';

ALTER TABLE "medical_documents"
ALTER COLUMN "scan_status" SET DEFAULT 'PENDING';
