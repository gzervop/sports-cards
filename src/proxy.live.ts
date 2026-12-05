import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Refreshes the Supabase session cookie on each request (live mode only). */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (process.env.NEXT_PUBLIC_MARKET_MODE !== "live") return response;
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  // Only routes that read the session: the API, auth callback and marketplace pages.
  matcher: ["/api/:path*", "/auth/:path*", "/market/:path*"],
};
