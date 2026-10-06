import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { PageHeader } from "@/src/components/ui";
import { DoctorManager } from "@/src/components/admin/doctor-manager";

export default async function AdminDoctorsPage() {
  const ctx = await requireRole(["ADMIN", "SUPERADMIN"]);
  const now = new Date();
  const doctors = await prisma.doctor.findMany({
    include: {
      user: { select: { email: true, displayName: true, status: true } },
      departments: { include: { department: { select: { id: true, name: true } } } },
      _count: {
        select: {
          appointments: { where: { startsAt: { gte: now }, status: { in: ["HELD", "PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"] } } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Doctors"
        description="Manage who can practise in the system. Deactivating a doctor blocks sign-in immediately and removes them from booking while keeping all clinical records."
      />
      <DoctorManager
        selfUserId={ctx.user.id}
        doctors={doctors.map((doctor) => ({
          id: doctor.id,
          userId: doctor.userId,
          name: doctor.user.displayName ?? doctor.user.email,
          email: doctor.user.email,
          licenseNo: doctor.licenseNo,
          specialization: doctor.specialization,
          accountStatus: doctor.user.status,
          active: doctor.active,
          deactivatedAt: doctor.deactivatedAt?.toISOString() ?? null,
          deactivationReason: doctor.deactivationReason,
          upcomingAppointments: doctor._count.appointments,
          departments: doctor.departments.map((row) => ({ id: row.department.id, name: row.department.name, primary: row.isPrimary })),
        }))}
      />
    </>
  );
}
