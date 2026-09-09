import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/src/components/auth-form";

export default function LoginPage() {
  return (
    <main className="min-h-full bg-slate-50 px-6 py-12">
      <Suspense fallback={<div className="mx-auto h-80 w-full max-w-md rounded-2xl bg-white" />}>
        <AuthForm mode="login" />
      </Suspense>
      <p className="mx-auto mt-4 max-w-md text-center text-sm text-slate-600">
        New patient? <Link href="/signup" className="text-teal-800">Create an account</Link>
      </p>
    </main>
  );
}
