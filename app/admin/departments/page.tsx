import { prisma } from "@/src/server/db";
import { requireRole } from "@/src/server/auth/require-user";
import { PageHeader } from "@/src/components/ui";
import { DepartmentManager } from "@/src/components/admin/department-manager";

export default async function AdminDepartmentsPage() {
  await requireRole(["ADMIN", "SUPERADMIN"]);
  const departments = await prisma.department.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { doctors: true } } },
  });
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Departments"
        description="Create and maintain the clinical departments patients can book. Deactivating a department hides it from booking but keeps its history."
      />
      <DepartmentManager
        departments={departments.map((row) => ({
          id: row.id,
          code: row.code,
          name: row.name,
          description: row.description,
          active: row.active,
          doctorCount: row._count.doctors,
        }))}
      />
    </>
  );
}
