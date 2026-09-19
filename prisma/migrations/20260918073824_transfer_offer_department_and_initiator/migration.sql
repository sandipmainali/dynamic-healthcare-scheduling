/*
  Warnings:

  - Added the required column `department_id` to the `transfer_offers` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "TransferInitiator" AS ENUM ('SYSTEM', 'DOCTOR', 'ADMIN');

-- AlterTable
ALTER TABLE "transfer_offers" ADD COLUMN     "department_id" UUID NOT NULL,
ADD COLUMN     "initiated_by" "TransferInitiator" NOT NULL DEFAULT 'SYSTEM',
ADD COLUMN     "reason" VARCHAR(500);

-- AddForeignKey
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
