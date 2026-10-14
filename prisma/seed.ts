import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// const adapter = new PrismaPg({
//   connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
//   ssl: {
//     rejectUnauthorized: false,
//   },
// });

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL!,
});


const db = new PrismaClient({
  adapter,
});
export const ids = {
  patient: "33333333-3333-4333-8333-333333333333",
  doctor: "44444444-4444-4444-8444-444444444444",
  department: "55555555-5555-4555-8555-555555555555",
  appointment: "66666666-6666-4666-8666-666666666666",
  dermDepartment: "55555555-5555-4555-8555-555555555556",
  secondDoctor: "44444444-4444-4444-8444-444444444445",
};

const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "SeedPassw0rd!";

function nptOfficeHours() {
  return {
    startLocalTime: new Date("1970-01-01T04:15:00Z"),
    endLocalTime: new Date("1970-01-01T10:15:00Z"),
  };
}

async function ensureAuthUser(email: string, metadata: Record<string, string>) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || serviceKey.includes("replace")) {
    return null;
  }
  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const created = await admin.auth.admin.createUser({
    email,
    password: SEED_PASSWORD,
    email_confirm: true,
    user_metadata: metadata,
  });
  if (created.data.user) return created.data.user.id;
  const listed = await admin.auth.admin.listUsers({ perPage: 200 });
  const match = listed.data.users.find((user) => user.email === email);
  return match?.id ?? null;
}

async function upsertAppUser(params: {
  email: string;
  displayName: string;
  authSubject: string;
  roleCodes: string[];
  roleIds: Record<string, string>;
}) {
  const existing = await db.user.findFirst({
    where: { OR: [{ authSubject: params.authSubject }, { email: params.email }] },
  });
  const user = existing
    ? await db.user.update({
        where: { id: existing.id },
        data: {
          authSubject: params.authSubject,
          email: params.email,
          displayName: params.displayName,
          status: "ACTIVE",
        },
      })
    : await db.user.create({
        data: {
          authSubject: params.authSubject,
          email: params.email,
          displayName: params.displayName,
          status: "ACTIVE",
        },
      });
  for (const code of params.roleCodes) {
    await db.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: params.roleIds[code] } },
      update: {},
      create: { userId: user.id, roleId: params.roleIds[code] },
    });
  }
  return user;
}

async function main() {
  await db.auditLog.deleteMany();
  await db.durationPrediction.deleteMany();
  await db.outboxMessage.deleteMany();
  await db.notification.deleteMany();
  await db.payment.deleteMany();
  await db.queueEntry.deleteMany();
  await db.transferOffer.deleteMany();
  await db.intakeFile.deleteMany();
  await db.appointmentStatusHistory.deleteMany();
  await db.appointment.deleteMany();
  await db.scheduleBlock.deleteMany();
  await db.availabilityRule.deleteMany();
  await db.consultationFee.deleteMany();
  await db.doctorDepartment.deleteMany();
  await db.doctor.deleteMany();
  await db.patient.deleteMany();
  await db.userRole.deleteMany();
  await db.role.deleteMany();
  await db.department.deleteMany();
  await db.user.deleteMany();

  const roles = await db.role.createManyAndReturn({
    data: [
      { code: "SUPERADMIN", description: "IT department" },
      { code: "ADMIN", description: "Clinic admin" },
      { code: "DOCTOR", description: "Clinician" },
      { code: "RECEPTIONIST", description: "Front desk / scheduler" },
      { code: "PATIENT", description: "Patient" },
    ],
  });
  const roleIds = Object.fromEntries(roles.map((role) => [role.code, role.id]));

  const patientAuth =
    (await ensureAuthUser("maya.patient@example.test", {
      full_name: "Maya Rai",
      given_name: "Maya",
      family_name: "Rai",
    })) ?? "11111111-1111-4111-8111-111111111111";
  const doctorAuth =
    (await ensureAuthUser("aarya.doctor@example.test", {
      full_name: "Dr. Aarya Shrestha",
      given_name: "Aarya",
      family_name: "Shrestha",
    })) ?? "22222222-2222-4222-8222-222222222222";
  const adminAuth =
    (await ensureAuthUser("it.admin@example.test", {
      full_name: "IT Superadmin",
      given_name: "IT",
      family_name: "Admin",
    })) ?? "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const receptionAuth =
    (await ensureAuthUser("front.desk@example.test", {
      full_name: "Reception Desk",
      given_name: "Front",
      family_name: "Desk",
    })) ?? "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const secondDoctorAuth =
    (await ensureAuthUser("nisha.doctor@example.test", {
      full_name: "Dr. Nisha Gurung",
      given_name: "Nisha",
      family_name: "Gurung",
    })) ?? "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

  const cardiology = await db.department.create({
    data: { id: ids.department, code: "CARD", name: "Cardiology", description: "Heart and vascular care" },
  });
  const dermatology = await db.department.create({
    data: { id: ids.dermDepartment, code: "DERM", name: "Dermatology", description: "Skin clinic" },
  });

  const adminUser = await upsertAppUser({
    email: "it.admin@example.test",
    displayName: "IT Superadmin",
    authSubject: adminAuth,
    roleCodes: ["SUPERADMIN", "ADMIN"],
    roleIds,
  });
  const patientUser = await upsertAppUser({
    email: "maya.patient@example.test",
    displayName: "Maya Rai",
    authSubject: patientAuth,
    roleCodes: ["PATIENT"],
    roleIds,
  });
  const doctorUser = await upsertAppUser({
    email: "aarya.doctor@example.test",
    displayName: "Dr. Aarya Shrestha",
    authSubject: doctorAuth,
    roleCodes: ["DOCTOR"],
    roleIds,
  });
  const receptionUser = await upsertAppUser({
    email: "front.desk@example.test",
    displayName: "Reception Desk",
    authSubject: receptionAuth,
    roleCodes: ["RECEPTIONIST"],
    roleIds,
  });
  const secondDoctorUser = await upsertAppUser({
    email: "nisha.doctor@example.test",
    displayName: "Dr. Nisha Gurung",
    authSubject: secondDoctorAuth,
    roleCodes: ["DOCTOR"],
    roleIds,
  });

  await db.patient.deleteMany({
    where: {
      userId: { in: [patientUser.id, doctorUser.id, adminUser.id, receptionUser.id, secondDoctorUser.id] },
    },
  });

  const patient = await db.patient.create({
    data: {
      id: ids.patient,
      userId: patientUser.id,
      medicalRecordNo: "MRN-2026-0001",
      givenName: "Maya",
      familyName: "Rai",
      phoneE164: "+9779812345678",
      dateOfBirth: new Date("1990-05-18"),
      gender: "FEMALE",
      bloodGroup: "O+",
    },
  });

  const hours = nptOfficeHours();
  const doctor = await db.doctor.create({
    data: {
      id: ids.doctor,
      userId: doctorUser.id,
      licenseNo: "NMC-12345",
      defaultDurationMinutes: 20,
      specialization: "Cardiology",
      education: "MD, Cardiology",
      experienceYears: 12,
      createdById: adminUser.id,
      clinicalStatus: "AVAILABLE",
    },
  });
  const secondDoctor = await db.doctor.create({
    data: {
      id: ids.secondDoctor,
      userId: secondDoctorUser.id,
      licenseNo: "NMC-67890",
      defaultDurationMinutes: 20,
      specialization: "Dermatology",
      education: "MD, Dermatology",
      experienceYears: 8,
      createdById: adminUser.id,
      clinicalStatus: "AVAILABLE",
    },
  });

  await db.doctorDepartment.createMany({
    data: [
      { doctorId: doctor.id, departmentId: cardiology.id, isPrimary: true },
      { doctorId: secondDoctor.id, departmentId: dermatology.id, isPrimary: true },
    ],
  });

  await db.consultationFee.createMany({
    data: [
      {
        doctorId: doctor.id,
        departmentId: cardiology.id,
        visitType: "NEW",
        amountMinor: 150000,
        currency: "NPR",
        effectiveFrom: new Date("2026-01-01"),
      },
      {
        doctorId: doctor.id,
        departmentId: cardiology.id,
        visitType: "FOLLOW_UP",
        amountMinor: 100000,
        currency: "NPR",
        effectiveFrom: new Date("2026-01-01"),
      },
      {
        doctorId: doctor.id,
        departmentId: cardiology.id,
        visitType: "WALK_IN",
        amountMinor: 150000,
        currency: "NPR",
        effectiveFrom: new Date("2026-01-01"),
      },
      ...(["TELEHEALTH", "ROUTINE_CHECKUP"] as const).map((visitType) => ({
        doctorId: doctor.id,
        departmentId: cardiology.id,
        visitType,
        amountMinor: visitType === "TELEHEALTH" ? 120000 : 100000,
        currency: "NPR",
        effectiveFrom: new Date("2026-01-01"),
      })),
      {
        doctorId: secondDoctor.id,
        departmentId: dermatology.id,
        visitType: "NEW",
        amountMinor: 120000,
        currency: "NPR",
        effectiveFrom: new Date("2026-01-01"),
      },
      ...(["FOLLOW_UP", "TELEHEALTH", "ROUTINE_CHECKUP"] as const).map((visitType) => ({
        doctorId: secondDoctor.id,
        departmentId: dermatology.id,
        visitType,
        amountMinor: visitType === "TELEHEALTH" ? 100000 : 80000,
        currency: "NPR",
        effectiveFrom: new Date("2026-01-01"),
      })),
    ],
  });

  const weekdays = [1, 2, 3, 4, 5];
  await db.availabilityRule.createMany({
    data: weekdays.flatMap((dayOfWeek) => [
      {
        doctorId: doctor.id,
        dayOfWeek,
        startLocalTime: hours.startLocalTime,
        endLocalTime: hours.endLocalTime,
        effectiveFrom: new Date("2026-01-01"),
        slotIntervalMinutes: 5,
      },
      {
        doctorId: secondDoctor.id,
        dayOfWeek,
        startLocalTime: hours.startLocalTime,
        endLocalTime: hours.endLocalTime,
        effectiveFrom: new Date("2026-01-01"),
        slotIntervalMinutes: 5,
      },
    ]),
  });

  const startsAt = new Date("2030-01-07T05:40:00.000Z");
  const appointment = await db.appointment.create({
    data: {
      id: ids.appointment,
      publicReference: "APT-DEMO000001",
      patientId: patient.id,
      doctorId: doctor.id,
      departmentId: cardiology.id,
      startsAt,
      endsAt: new Date("2030-01-07T06:05:00.000Z"),
      estimatedMinutes: 25,
      visitType: "NEW",
      priority: "ROUTINE",
      status: "CONFIRMED",
      consultationFeeMinor: 150000,
      feeCurrency: "NPR",
      reason: "Recurring chest discomfort",
      statusHistory: {
        create: [
          { toStatus: "HELD", actorType: "SYSTEM" },
          { fromStatus: "HELD", toStatus: "PENDING_PAYMENT", actorType: "SYSTEM" },
          { fromStatus: "PENDING_PAYMENT", toStatus: "CONFIRMED", actorType: "SYSTEM" },
        ],
      },
      queueEntry: { create: { queueDate: new Date("2030-01-07"), priorityScore: 10 } },
    },
  });
  await db.payment.create({
    data: {
      appointmentId: appointment.id,
      provider: "ESEWA",
      providerReference: "esewa-demo-0001",
      idempotencyKey: "77777777-7777-4777-8777-777777777777",
      amountMinor: 150000,
      currency: "NPR",
      status: "PAID",
      paidAt: new Date("2029-12-30T10:00:00Z"),
    },
  });
  await db.durationPrediction.create({
    data: {
      appointmentId: appointment.id,
      doctorId: doctor.id,
      modelVersion: "heuristic-v1",
      featureSchemaVersion: "features-v1",
      predictedMinutes: 25,
      confidence: "0.8200",
      features: { visitType: "NEW", department: "CARD" },
    },
  });
  await db.notification.create({
    data: {
      userId: patientUser.id,
      channel: "IN_APP",
      templateKey: "appointment-confirmed",
      status: "SENT",
      payload: { appointmentId: appointment.id, startsAt: appointment.startsAt.toISOString() },
    },
  });

  console.log("Seed complete", {
    password: SEED_PASSWORD,
    accounts: {
      patient: patientUser.email,
      doctor: doctorUser.email,
      dermatologist: secondDoctorUser.email,
      receptionist: receptionUser.email,
      admin: adminUser.email,
    },
  });
}

main()
  .then(() => db.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await db.$disconnect();
    process.exit(1);
  });
