import type { PrismaClient } from "@/src/generated/prisma/client";
import { DomainError } from "@/src/server/errors";
import type { ConsultationNoteInput } from "@/src/server/validation/admin-and-notes";

const CLINICAL_FIELDS = ["findings", "diagnosis", "treatmentPlan", "medications", "precautions", "followUp"] as const;

/** Fields a patient may see. `privateNotes` is deliberately absent. */
export const patientVisibleNoteSelect = {
  id: true,
  appointmentId: true,
  chiefComplaint: true,
  findings: true,
  diagnosis: true,
  treatmentPlan: true,
  medications: true,
  precautions: true,
  followUp: true,
  finalizedAt: true,
  updatedAt: true,
  version: true,
} as const;

export class ConsultationNoteService {
  constructor(private readonly db: PrismaClient) {}

  async getForDoctor(appointmentId: string, doctorId: string) {
    const appointment = await this.db.appointment.findUnique({
      where: { id: appointmentId },
      include: { consultationNoteRecord: true },
    });
    if (!appointment || appointment.doctorId !== doctorId) throw new DomainError("Appointment not found", 404);
    return appointment;
  }

  async save(input: { appointmentId: string; doctorId: string; actorUserId: string; data: ConsultationNoteInput }) {
    const { data } = input;
    const appointment = await this.getForDoctor(input.appointmentId, input.doctorId);
    if (appointment.status !== "IN_CONSULTATION" && appointment.status !== "COMPLETED") {
      throw new DomainError("Notes can be written once the consultation has started", 409);
    }
    const existing = appointment.consultationNoteRecord;
    if (existing?.status === "FINALIZED" && data.action === "SAVE_DRAFT") {
      throw new DomainError("This note is already shared with the patient; use Update & share to change it", 409);
    }
    if (data.action === "FINALIZE" && !CLINICAL_FIELDS.some((field) => data[field])) {
      throw new DomainError("Add at least a finding, diagnosis, plan, medication or advice before sharing with the patient", 422);
    }

    const content = {
      chiefComplaint: data.chiefComplaint,
      findings: data.findings,
      diagnosis: data.diagnosis,
      treatmentPlan: data.treatmentPlan,
      medications: data.medications,
      precautions: data.precautions,
      followUp: data.followUp,
      privateNotes: data.privateNotes,
    };
    const finalizing = data.action === "FINALIZE";

    return this.db.$transaction(async (tx) => {
      const note = existing
        ? await tx.consultationNote.update({
            where: { id: existing.id },
            data: {
              ...content,
              ...(finalizing ? { status: "FINALIZED" as const, finalizedAt: existing.finalizedAt ?? new Date() } : {}),
              version: { increment: 1 },
            },
          })
        : await tx.consultationNote.create({
            data: {
              appointmentId: appointment.id,
              doctorId: appointment.doctorId,
              patientId: appointment.patientId,
              ...content,
              status: finalizing ? "FINALIZED" : "DRAFT",
              finalizedAt: finalizing ? new Date() : null,
            },
          });

      await tx.auditLog.create({
        data: {
          action: existing ? (finalizing ? "consultation.note.published" : "consultation.note.draft_saved") : "consultation.note.created",
          entityType: "consultation_note",
          entityId: note.id,
          actorUserId: input.actorUserId,
          after: { appointmentId: appointment.id, status: note.status, version: note.version },
        },
      });

      if (finalizing) {
        const patient = await tx.patient.findUnique({ where: { id: appointment.patientId }, select: { userId: true } });
        if (patient?.userId) {
          await tx.notification.create({
            data: {
              userId: patient.userId,
              channel: "IN_APP",
              templateKey: existing?.status === "FINALIZED" ? "consultation-note-updated" : "consultation-note-available",
              payload: { appointmentId: appointment.id },
              outbox: { create: { topic: "notification.send", payload: { appointmentId: appointment.id } } },
            },
          });
        }
      }
      return note;
    });
  }

  /** Finalised notes for one patient, without doctor-only content. */
  async listForPatient(patientId: string) {
    return this.db.consultationNote.findMany({
      where: { patientId, status: "FINALIZED" },
      select: {
        ...patientVisibleNoteSelect,
        appointment: {
          select: {
            publicReference: true,
            startsAt: true,
            visitType: true,
            department: { select: { name: true } },
            doctor: { select: { user: { select: { displayName: true } } } },
          },
        },
      },
      orderBy: { finalizedAt: "desc" },
    });
  }
}
