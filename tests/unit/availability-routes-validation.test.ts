import { describe, expect, it, vi } from "vitest";

vi.mock("@/src/server/db", () => ({ prisma: {} }));
vi.mock("@/src/server/auth/require-user", () => ({ tryUserContext: vi.fn() }));
vi.mock("@/src/server/services/availability-service", () => ({ AvailabilityService: class {} }));
vi.mock("@/src/server/services/recommendation-service", () => ({ RecommendationService: class {} }));

import { GET as getDoctorAvailability } from "@/app/api/v1/doctors/[doctorId]/availability/route";
import { GET as getRecommendations } from "@/app/api/v1/recommendations/route";

const doctorId = "44444444-4444-4444-8444-444444444444";

describe("availability route query validation", () => {
  it("returns 400 for an invalid doctor ID", async () => {
    const response = await getDoctorAvailability(
      new Request("http://localhost/api/v1/doctors/not-a-uuid/availability?date=2030-01-07"),
      { params: Promise.resolve({ doctorId: "not-a-uuid" }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_DOCTOR_ID" });
  });

  it("returns 400 for an invalid calendar date", async () => {
    const response = await getDoctorAvailability(
      new Request("http://localhost/api/v1/doctors/availability?date=2030-02-30"),
      { params: Promise.resolve({ doctorId }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_DATE" });
  });

  it("returns 400 for an unsupported visit type", async () => {
    const response = await getDoctorAvailability(
      new Request("http://localhost/api/v1/doctors/availability?date=2030-01-07&visitType=TELEHEALTH"),
      { params: Promise.resolve({ doctorId }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_VISIT_TYPE" });
  });

  it("returns 400 for invalid recommendation dates and visit types", async () => {
    const invalidDate = await getRecommendations(
      new Request("http://localhost/api/v1/recommendations?date=2030-02-30"),
    );
    const invalidVisitType = await getRecommendations(
      new Request("http://localhost/api/v1/recommendations?date=2030-01-07&visitType=TELEHEALTH"),
    );

    expect(invalidDate.status).toBe(400);
    expect(await invalidDate.json()).toMatchObject({ code: "INVALID_DATE" });
    expect(invalidVisitType.status).toBe(400);
    expect(await invalidVisitType.json()).toMatchObject({ code: "INVALID_VISIT_TYPE" });
  });
});
