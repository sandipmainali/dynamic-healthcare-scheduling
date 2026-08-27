import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
});

const db = new PrismaClient({ adapter });

export const ids = {
  patientUser: "11111111-1111-4111-8111-111111111111",
  doctorUser: "22222222-2222-4222-8222-222222222222",
  adminUser: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  patient: "33333333-3333-4333-8333-333333333333",
  doctor: "44444444-4444-4444-8444-444444444444",
  department: "55555555-5555-4555-8555-555555555555",
  appointment: "66666666-6666-4666-8666-666666666666",
};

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
  const byCode = Object.fromEntries(roles.map((role) => [role.code, role.id]));

  const department = await db.department.create({
    data: { id: ids.department, code: "CARD", name: "Cardiology", description: "Heart and vascular care" },
  });

  const adminUser = await db.user.create({
    data: {
      id: ids.adminUser,
      authSubject: ids.adminUser,
      email: "it.admin@example.test",
      displayName: "IT Superadmin",
      roles: { create: { roleId: byCode.SUPERADMIN } },
    },
  });

  const patientUser = await db.user.create({
    data: {
      id: ids.patientUser,
      authSubject: ids.patientUser,
      email: "maya.patient@example.test",
      displayName: "Maya Rai",
      roles: { create: { roleId: byCode.PATIENT } },
    },
  });
  const doctorUser = await db.user.create({
    data: {
      id: ids.doctorUser,
      authSubject: ids.doctorUser,
      email: "aarya.doctor@example.test",
      displayName: "Dr. Aarya Shrestha",
      roles: { create: { roleId: byCode.DOCTOR } },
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

  const doctor = await db.doctor.create({
    data: {
      id: ids.doctor,
      userId: doctorUser.id,
      licenseNo: "NMC-12345",
      defaultDurationMinutes: 20,
      specialization: "Cardiology",
      education: "MD",
      experienceYears: 12,
      createdById: adminUser.id,
    },
  });
  await db.doctorDepartment.create({ data: { doctorId: doctor.id, departmentId: department.id, isPrimary: true } });
  await db.consultationFee.create({
    data: {
      doctorId: doctor.id,
      departmentId: department.id,
      visitType: "NEW",
      amountMinor: 150000,
      currency: "NPR",
      effectiveFrom: new Date("2026-01-01"),
    },
  });
  await db.availabilityRule.create({
    data: {
      doctorId: doctor.id,
      dayOfWeek: 1,
      startLocalTime: new Date("1970-01-01T04:15:00Z"),
      endLocalTime: new Date("1970-01-01T10:15:00Z"),
      effectiveFrom: new Date("2026-01-01"),
      slotIntervalMinutes: 5,
    },
  });

  const startsAt = new Date("2030-01-07T05:40:00.000Z");
  const appointment = await db.appointment.create({
    data: {
      id: ids.appointment,
      publicReference: "APT-DEMO000001",
      patientId: patient.id,
      doctorId: doctor.id,
      departmentId: department.id,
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
  console.log("Seed complete", { patient: patientUser.email, doctor: doctorUser.email });
}

main()
  .then(() => db.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await db.$disconnect();
    process.exit(1);
  });
