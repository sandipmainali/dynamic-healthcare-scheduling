export default function Home() {
  return (
    <main className="mx-auto flex min-h-full max-w-3xl flex-col gap-4 p-10">
      <h1 className="text-2xl font-semibold">Predictive Healthcare Appointment API</h1>
      <p className="text-zinc-600">
        Backend is live. Use <code className="rounded bg-zinc-100 px-1">/api/v1/health</code> and the documented v1
        routes from a Next.js frontend.
      </p>
    </main>
  );
}
