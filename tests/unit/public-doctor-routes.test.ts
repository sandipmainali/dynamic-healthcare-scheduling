import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  doctor: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
}));

vi.mock("@/src/server/db", () => ({ prisma: db }));

import { GET as getDoctors } from "@/app/api/v1/doctors/route";
import { GET as getDoctor } from "@/app/api/v1/doctors/[doctorId]/route";

const doctor = {
  id: "44444444-4444-4444-8444-444444444444",
  licenseNo: "PRIVATE-LICENSE",
  clinicalStatus: "AVAILABLE" as const,
  statusUntil: null,
  defaultDurationMinutes: 25,
  specialization: "Cardiology",
  education: "MD",
  photoUrl: null,
  experienceYears: 10,
  user: { displayName: "Dr. Example", email: "doctor@example.com" },
  departments: [
    {
      isPrimary: true,
      department: { id: "55555555-5555-4555-8555-555555555555", name: "Cardiology", code: "CARD" },
    },
  ],
  fees: [],
};

beforeEach(() => {
  db.doctor.findMany.mockReset().mockResolvedValue([doctor]);
  db.doctor.findFirst.mockReset().mockResolvedValue(doctor);
});

describe("public doctor routes", () => {
  it("omits email and license number from the doctor directory", async () => {
    const response = await getDoctors(new Request("http://localhost/api/v1/doctors"));
    const body = await response.json();

    expect(body.doctors[0]).not.toHaveProperty("email");
    expect(body.doctors[0]).not.toHaveProperty("licenseNo");
    expect(db.doctor.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ include: { user: { select: { displayName: true } }, departments: expect.anything() } }),
    );
  });

  it("omits the license number from the public doctor detail", async () => {
    const response = await getDoctor(new Request("http://localhost"), {
      params: Promise.resolve({ doctorId: doctor.id }),
    });
    const body = await response.json();

    expect(body).not.toHaveProperty("email");
    expect(body).not.toHaveProperty("licenseNo");
  });
});
