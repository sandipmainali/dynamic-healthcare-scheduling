"use client";

import { useEffect, useState } from "react";

type Staff = { id: string; email: string; displayName: string | null; status: string; roles: string[]; doctor: { licenseNo: string; specialization: string | null; experienceYears: number | null; departments: { id: string; name: string }[] } | null };
type Department = { id: string; name: string };

export default function StaffReviewPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("Loading staff review queue...");

  async function load() {
    const [staffResponse, departmentResponse] = await Promise.all([fetch("/api/v1/admin/staff"), fetch("/api/v1/departments")]);
    const staffBody = await staffResponse.json();
    const departmentBody = await departmentResponse.json();
    if (!staffResponse.ok) throw new Error(staffBody.error ?? "Unable to load staff");
    setStaff(staffBody.staff);
    if (departmentResponse.ok) setDepartments(departmentBody.departments);
    setMessage("");
  }
  useEffect(() => {
    let active = true;
    void Promise.all([fetch("/api/v1/admin/staff"), fetch("/api/v1/departments")]).then(async ([staffResponse, departmentResponse]) => {
      const staffBody = await staffResponse.json();
      const departmentBody = await departmentResponse.json();
      if (!staffResponse.ok) throw new Error(staffBody.error ?? "Unable to load staff");
      if (active) {
        setStaff(staffBody.staff);
        if (departmentResponse.ok) setDepartments(departmentBody.departments);
        setMessage("");
      }
    }).catch((error: Error) => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, []);

  async function update(userId: string, status: "ACTIVE" | "DISABLED") {
    setMessage("Saving review decision...");
    const response = await fetch(`/api/v1/admin/staff/${userId}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status, departmentId: selection[userId] || undefined }),
    });
    const body = await response.json();
    setMessage(response.ok ? `Staff account ${status === "ACTIVE" ? "activated" : "declined"}.` : body.error ?? "Unable to update account");
    if (response.ok) await load();
  }

  return <main className="mx-auto max-w-6xl space-y-6 px-6 py-12"><header><p className="text-sm font-medium text-teal-800">Administration</p><h1 className="mt-2 text-3xl font-semibold">Staff review</h1><p className="mt-2 text-slate-600">Review identity, professional credentials, and department assignment before granting operational access.</p></header><p role="status" aria-live="polite" className="text-sm text-slate-600">{message}</p><section aria-labelledby="review-heading" className="overflow-x-auto rounded-2xl bg-white p-6 shadow-sm"><h2 id="review-heading" className="sr-only">Pending staff accounts</h2><table className="w-full min-w-195 text-left text-sm"><caption className="sr-only">Staff accounts awaiting review or already activated</caption><thead><tr className="border-b"><th scope="col" className="p-3">Staff</th><th scope="col" className="p-3">Role</th><th scope="col" className="p-3">Credentials</th><th scope="col" className="p-3">Department</th><th scope="col" className="p-3">Status</th><th scope="col" className="p-3">Decision</th></tr></thead><tbody>{staff.map((person) => <tr key={person.id} className="border-b align-top"><td className="p-3"><strong>{person.displayName ?? "Name not provided"}</strong><br /><span className="text-slate-600">{person.email}</span></td><td className="p-3">{person.roles.join(", ")}</td><td className="p-3">{person.doctor ? <><span>NMC/license: {person.doctor.licenseNo}</span><br /><span>{person.doctor.specialization ?? "Specialization not provided"} · {person.doctor.experienceYears ?? "—"} years</span></> : "Not applicable"}</td><td className="p-3">{person.doctor ? <select aria-label={`Department for ${person.displayName ?? person.email}`} value={selection[person.id] ?? person.doctor.departments[0]?.id ?? ""} onChange={(event) => setSelection({ ...selection, [person.id]: event.target.value })} className="rounded-lg border px-2 py-1"><option value="">Select department</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select> : "—"}</td><td className="p-3"><span aria-label={`Account status: ${person.status}`}>{person.status}</span></td><td className="space-x-2 p-3">{person.status === "INVITED" && <><button type="button" onClick={() => void update(person.id, "ACTIVE")} className="rounded-lg bg-teal-800 px-3 py-2 text-white">Activate</button><button type="button" onClick={() => void update(person.id, "DISABLED")} className="rounded-lg border border-red-700 px-3 py-2 text-red-700">Decline</button></>}</td></tr>)}</tbody></table></section></main>;
}
