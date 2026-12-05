import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Email-link and Google sign-ins come back here with ?code=. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/market";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/market";
  if (code) {
    const { error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  return NextResponse.redirect(new URL("/signin?error=1", url.origin));
}
