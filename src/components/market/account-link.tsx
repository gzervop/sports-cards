"use client";

import Link from "next/link";
import { LIVE } from "@/lib/market/mode";
import { useMarket } from "@/lib/market/store";

/** Live mode: sign in, or your handle with a sign-out button. Nothing in demo mode. */
export function AccountLink() {
  const { account, profile } = useMarket();
  if (!LIVE || !account || account.loading) return null;
  if (!account.signedIn)
    return (
      <Link href="/signin" className="rounded-md px-2 py-1 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10">
        Sign in
      </Link>
    );
  return (
    <form action="/auth/signout" method="post" className="flex items-center gap-1 text-sm">
      <Link href={`/market/seller?u=${profile.handle}`} className="rounded-md px-2 py-1 hover:bg-black/5 dark:hover:bg-white/10">
        {profile.name || profile.handle}
      </Link>
      <button className="rounded-md px-2 py-1 text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10">Sign out</button>
    </form>
  );
}
