-- DropIndex
DROP INDEX "consultation_fees_department_id_visit_type_idx";

-- RenameIndex
ALTER INDEX "consultation_fees_doctor_id_department_id_visit_type_effective_" RENAME TO "consultation_fees_doctor_id_department_id_visit_type_effect_idx";
