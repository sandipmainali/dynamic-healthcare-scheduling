"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, PageHeader, Pill, ui } from "@/src/components/ui";

type Staff = {
  id: string;
  email: string;
  displayName: string | null;
  status: string;
  roles: string[];
  doctor: { licenseNo: string; specialization: string | null; experienceYears: number | null; departments: { id: string; name: string }[] } | null;
};
type Department = { id: string; name: string };

const statusTone = { ACTIVE: "green", INVITED: "amber", DISABLED: "red", SUSPENDED: "red" } as const;

export default function StaffReviewPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ kind: "success" | "error" | "info"; text: string } | null>({ kind: "info", text: "Loading staff…" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    void Promise.all([fetch("/api/v1/admin/staff"), fetch("/api/v1/departments")])
      .then(async ([staffResponse, departmentResponse]) => {
        const staffBody = await staffResponse.json();
        const departmentBody = await departmentResponse.json();
        if (!staffResponse.ok) throw new Error(staffBody.error ?? "Unable to load staff");
        if (!active) return;
        setStaff(staffBody.staff);
        if (departmentResponse.ok) setDepartments(departmentBody.departments);
        setFeedback((current) => (current?.kind === "info" ? null : current));
      })
      .catch((error: Error) => {
        if (active) setFeedback({ kind: "error", text: error.message });
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function update(userId: string, status: "ACTIVE" | "DISABLED") {
    setFeedback({ kind: "info", text: "Saving decision…" });
    const response = await fetch(`/api/v1/admin/staff/${userId}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status, departmentId: selection[userId] || undefined }),
    });
    const body = await response.json();
    if (response.ok) {
      setFeedback({ kind: "success", text: status === "ACTIVE" ? "Staff account activated." : "Staff account disabled and signed out." });
      setReloadKey((key) => key + 1);
    } else {
      setFeedback({ kind: "error", text: body.error ?? "Unable to update account" });
    }
  }

  return (
    <>
      <PageHeader eyebrow="Administration" title="Staff review" description="Verify identity, credentials and department assignment before granting operational access." />
      <div aria-live="polite">{feedback ? <Alert kind={feedback.kind}>{feedback.text}</Alert> : null}</div>
      <ul className="space-y-3">
        {staff.map((person) => {
          const label = person.displayName ?? person.email;
          return (
            <li key={person.id} className={`${ui.card} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">{person.displayName ?? "Name not provided"}</h2>
                    <Pill tone={statusTone[person.status as keyof typeof statusTone] ?? "slate"}>{person.status.charAt(0) + person.status.slice(1).toLowerCase()}</Pill>
                  </div>
                  <p className="break-all text-sm text-slate-600">{person.email}</p>
                  <p className="mt-1 text-sm text-slate-700">Role: {person.roles.join(", ")}</p>
                  {person.doctor ? (
                    <p className="text-sm text-slate-700">
                      Licence {person.doctor.licenseNo} · {person.doctor.specialization ?? "Specialisation not provided"} · {person.doctor.experienceYears ?? "—"} years
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  {person.doctor && person.status === "INVITED" ? (
                    <div>
                      <label htmlFor={`dept-${person.id}`} className={ui.label}>Department</label>
                      <select id={`dept-${person.id}`} value={selection[person.id] ?? person.doctor.departments[0]?.id ?? ""} onChange={(event) => setSelection({ ...selection, [person.id]: event.target.value })} className={`${ui.input} mt-1`}>
                        <option value="">Select department</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>{department.name}</option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  {person.status === "INVITED" ? (
                    <>
                      <button type="button" onClick={() => void update(person.id, "ACTIVE")} className={ui.primary} aria-label={`Activate ${label}`}>Activate</button>
                      <button type="button" onClick={() => void update(person.id, "DISABLED")} className={ui.danger} aria-label={`Decline ${label}`}>Decline</button>
                    </>
                  ) : null}
                  {person.status === "ACTIVE" && person.doctor ? <Link href="/admin/doctors" className={ui.secondary}>Manage in Doctors</Link> : null}
                  {person.status === "ACTIVE" && !person.doctor ? (
                    <button type="button" onClick={() => void update(person.id, "DISABLED")} className={ui.danger} aria-label={`Deactivate ${label}`}>Deactivate</button>
                  ) : null}
                  {person.status === "DISABLED" && !person.doctor ? (
                    <button type="button" onClick={() => void update(person.id, "ACTIVE")} className={ui.secondary} aria-label={`Reactivate ${label}`}>Reactivate</button>
                  ) : null}
                  {person.status === "DISABLED" && person.doctor ? <Link href="/admin/doctors" className={ui.secondary}>Manage in Doctors</Link> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {staff.length === 0 && !feedback ? <p className={`${ui.card} p-5 text-sm text-slate-600`}>No staff accounts yet.</p> : null}
    </>
  );
}
