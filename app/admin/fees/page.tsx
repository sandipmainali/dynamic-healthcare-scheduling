import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { PageHeader } from "@/src/components/ui";
import { FeeManager } from "@/src/components/admin/fee-manager";

export default async function AdminFeesPage() {
  await requireRole(["ADMIN", "SUPERADMIN"]);
  const [doctors, departments, fees] = await Promise.all([
    prisma.doctor.findMany({ where: { active: true }, select: { id: true, user: { select: { displayName: true, email: true } }, departments: { select: { departmentId: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.department.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.consultationFee.findMany({ where: { OR: [{ effectiveTo: null }, { effectiveTo: { gte: new Date() } }] }, include: { doctor: { include: { user: { select: { displayName: true, email: true } } } }, department: { select: { name: true } } }, orderBy: [{ effectiveFrom: "desc" }, { visitType: "asc" }] }),
  ]);
  return <><PageHeader eyebrow="Administration" title="Consultation fees" description="Set global defaults and doctor-specific overrides with future effective dates. Existing appointments retain the amount shown at booking." /><FeeManager doctors={doctors.map((row) => ({ id: row.id, name: row.user.displayName ?? row.user.email, departmentIds: row.departments.map((link) => link.departmentId) }))} departments={departments} fees={fees.map((row) => ({ id: row.id, scope: row.scope, doctorName: row.doctor?.user.displayName ?? row.doctor?.user.email ?? "Global default", departmentName: row.department?.name ?? "All departments", visitType: row.visitType, amountMinor: row.amountMinor, effectiveFrom: row.effectiveFrom.toISOString().slice(0, 10) }))} /></>;
}
