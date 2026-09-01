import "dotenv/config";

const base = process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

type Check = { name: string; path: string; expect: (status: number, body: unknown) => string | null };

const checks: Check[] = [
  {
    name: "health",
    path: "/api/v1/health",
    expect: (status, body) => {
      if (status !== 200) return `expected 200, got ${status}`;
      const row = body as { ok?: boolean; database?: string };
      if (!row.ok) return "ok was not true";
      if (row.database !== "up") return "database was not up";
      return null;
    },
  },
  {
    name: "departments",
    path: "/api/v1/departments",
    expect: (status, body) => {
      if (status !== 200) return `expected 200, got ${status}`;
      const row = body as { departments?: unknown[] };
      if (!row.departments?.length) return "departments were empty";
      return null;
    },
  },
  {
    name: "doctors",
    path: "/api/v1/doctors",
    expect: (status, body) => {
      if (status !== 200) return `expected 200, got ${status}`;
      const row = body as { doctors?: unknown[] };
      if (!row.doctors?.length) return "doctors were empty";
      return null;
    },
  },
  {
    name: "availability",
    path: "/api/v1/doctors/44444444-4444-4444-8444-444444444444/availability?date=2030-01-14&visitType=NEW",
    expect: (status, body) => {
      if (status !== 200) return `expected 200, got ${status}`;
      const row = body as { slots?: unknown[] };
      if (!row.slots?.length) return "no availability slots for 2030-01-14";
      return null;
    },
  },
  {
    name: "recommendations",
    path: "/api/v1/recommendations?date=2030-01-14&departmentId=55555555-5555-4555-8555-555555555555",
    expect: (status, body) => {
      if (status !== 200) return `expected 200, got ${status}`;
      const row = body as { recommendations?: unknown[] };
      if (!row.recommendations?.length) return "no recommendations";
      return null;
    },
  },
  {
    name: "appointments unauthenticated",
    path: "/api/v1/appointments",
    expect: (status) => (status === 401 || status === 403 ? null : `expected 401/403, got ${status}`),
  },
];

async function main() {
  let failed = 0;
  for (const check of checks) {
    const response = await fetch(`${base}${check.path}`);
    const body = await response.json().catch(() => null);
    const error = check.expect(response.status, body);
    if (error) {
      failed += 1;
      console.error(`FAIL ${check.name}: ${error}`);
    } else {
      console.log(`PASS ${check.name} (${response.status})`);
    }
  }
  if (failed) {
    console.error(`${failed} check(s) failed against ${base}`);
    process.exit(1);
  }
  console.log(`All ${checks.length} API checks passed against ${base}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
