import { redirect } from "next/navigation";
import { requireUser } from "@/lib/market/server/auth";
import { startOnboarding } from "@/lib/market/server/payouts";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Sends the seller to Stripe's hosted onboarding. Also Stripe's refresh_url for expired links. */
export async function GET() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect("/signin?next=/market/sell");
  const { data } = await (await supabaseServer()).auth.getClaims();
  const email = typeof data?.claims.email === "string" ? data.claims.email : null;
  let url: string;
  try {
    url = await startOnboarding(user, email);
  } catch (e) {
    redirect(`/market/sell?payouts_error=${encodeURIComponent((e as Error).message)}`);
  }
  redirect(url);
}
