import Link from "next/link";
import { requireDoctorContext } from "@/src/server/auth/require-user";
import { prisma } from "@/src/server/db";
import { ClinicalStatusToggle } from "@/src/components/clinical-status-toggle";

const navItems = [
  { href: "/doctor", label: "Dashboard" },
  { href: "/doctor/appointments", label: "Appointments" },
  { href: "/doctor/availability", label: "Availability" },
];

export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireDoctorContext();
  const [doctor, unreadNotifications] = await Promise.all([
    prisma.doctor.findUniqueOrThrow({
      where: { id: ctx.doctorId },
      include: { departments: { where: { isPrimary: true }, include: { department: { select: { name: true } } } } },
    }),
    prisma.notification.count({ where: { userId: ctx.user.id, readAt: null } }),
  ]);
  const primaryDepartment = doctor.departments[0]?.department.name ?? "General";

  return (
    <div className="min-h-full bg-slate-50">
      <div className="flex min-h-full">
        <aside className="hidden w-60 shrink-0 border-r border-(--line) bg-white p-4 md:block">
          <Link href="/workspace" className="block px-2 pb-6 font-semibold tracking-tight text-teal-800">
            Himalaya Clinic
          </Link>
          <nav aria-label="Doctor navigation" className="space-y-1 text-sm">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-teal-50 hover:text-teal-800">
                {item.label}
              </Link>
            ))}
            <Link href="/notifications" className="flex items-center justify-between rounded-lg px-3 py-2 text-slate-700 hover:bg-teal-50 hover:text-teal-800">
              <span>Notifications</span>
              {unreadNotifications > 0 ? (
                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">{unreadNotifications}</span>
              ) : null}
            </Link>
            <Link href="/profile" className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-teal-50 hover:text-teal-800">
              Professional profile
            </Link>
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-(--line) bg-white px-6 py-4">
            <div>
              <p className="text-sm font-medium text-teal-800">Doctor portal</p>
              <p className="text-lg font-semibold">
                Dr. {ctx.user.displayName ?? ctx.user.email} · {primaryDepartment}
              </p>
            </div>
            <ClinicalStatusToggle doctorId={ctx.doctorId} initialStatus={doctor.clinicalStatus} />
          </header>
          <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
