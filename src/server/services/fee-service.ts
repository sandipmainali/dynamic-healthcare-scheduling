import { FeeScope, Prisma, VisitType } from "@/src/generated/prisma/client";

export type ResolvedFee = {
  id: string;
  amountMinor: number;
  currency: string;
  scope: FeeScope;
  effectiveFrom: Date;
};

type FeeDb = Prisma.TransactionClient | PrismaClientLike;
type PrismaClientLike = Pick<Prisma.TransactionClient, "consultationFee">;

export async function resolveConsultationFee(
  db: FeeDb,
  input: { doctorId: string; departmentId: string; visitType: VisitType; appointmentDate: Date },
): Promise<ResolvedFee | null> {
  const schedules = await db.consultationFee.findMany({
    where: {
      visitType: input.visitType,
      effectiveFrom: { lte: input.appointmentDate },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: input.appointmentDate } }],
      AND: [
        {
          OR: [
            { scope: FeeScope.DOCTOR, doctorId: input.doctorId, departmentId: input.departmentId },
            { scope: FeeScope.GLOBAL, doctorId: null, departmentId: null },
          ],
        },
      ],
    },
    orderBy: { effectiveFrom: "desc" },
  });

  return (
    schedules.find((fee) => fee.scope === FeeScope.DOCTOR) ??
    schedules.find((fee) => fee.scope === FeeScope.GLOBAL) ??
    null
  );
}
