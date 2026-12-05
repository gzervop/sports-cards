import "server-only";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { supabaseServer } from "@/lib/supabase/server";

export type AppUser = typeof s.users.$inferSelect;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Signed-in user's row in `users`, created on first visit. Null when signed out. */
export async function currentUser(): Promise<AppUser | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const [found] = await db.select().from(s.users).where(eq(s.users.authId, claims.sub));
  if (found) return found;

  const email = typeof claims.email === "string" ? claims.email : "";
  const base = (email.split("@")[0] || "collector").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 20) || "collector";
  for (let i = 0; i < 20; i++) {
    const handle = i === 0 ? base : `${base}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const [row] = await db
      .insert(s.users)
      .values({ authId: claims.sub, handle, displayName: handle })
      .onConflictDoNothing()
      .returning();
    if (row) return row;
    // Either the handle is taken or a parallel request created the user.
    const [again] = await db.select().from(s.users).where(eq(s.users.authId, claims.sub));
    if (again) return again;
  }
  throw new HttpError(500, "Could not create an account handle");
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Sign in first");
  return u;
}

/** Wrap a route handler: JSON errors with the right status. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}
