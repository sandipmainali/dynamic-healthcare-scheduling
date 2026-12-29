import { NextResponse } from "next/server";
import { createServerSupabase } from "@/src/lib/supabase/server";
import { safeAuthRedirect } from "@/src/server/auth/redirect";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeAuthRedirect(url.searchParams.get("next"));

  function redirectToNext(error?: string) {
    const destination = new URL(next, url.origin);
    if (error) destination.searchParams.set("error", error);
    return NextResponse.redirect(destination);
  }

  if (url.searchParams.has("error") || url.searchParams.has("error_code")) {
    return redirectToNext("recovery_failed");
  }

  if (code) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirectToNext("recovery_failed");
    }
  }
  return redirectToNext();
}
