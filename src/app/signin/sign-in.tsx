"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { LIVE } from "@/lib/market/mode";
import { supabaseBrowser } from "@/lib/supabase/client";

export function SignIn() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/market";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "That sign-in link didn't work. Try again." : null);

  if (!LIVE)
    return (
      <p className="text-sm">
        Accounts aren&apos;t switched on yet. The <Link href="/market" className="link">marketplace</Link> runs as a demo in your browser.
      </p>
    );

  const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mb-6 text-sm text-black/60 dark:text-white/60">New here? Signing in creates your account.</p>
      <button
        type="button"
        onClick={async () => {
          const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
          if (error) setError(error.message);
        }}
        className="w-full rounded-md border border-black/15 py-2 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
      >
        Continue with Google
      </button>
      <div className="my-4 text-center text-xs text-black/40 dark:text-white/40">or</div>
      {sent ? (
        <p className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          Check {email} for a sign-in link.
        </p>
      ) : (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const { error } = await supabaseBrowser().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
            if (error) setError(error.message);
            else setSent(true);
          }}
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
          />
          <button className="w-full rounded-md bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700">Email me a sign-in link</button>
        </form>
      )}
      {error && <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{error}</p>}
    </div>
  );
}
