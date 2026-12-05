import "server-only";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { HttpError, type AppUser } from "./auth";
import { siteUrl, stripe } from "./stripe";

/**
 * Sellers get a Stripe connected account with the "recipient" configuration: the marketplace
 * takes the payment and transfers each seller's share (separate charges and transfers).
 */
export async function startOnboarding(user: AppUser, email: string | null) {
  if (!user.country) throw new HttpError(400, "Set the country you ship from first");
  let accountId = user.payoutAccountId;
  if (!accountId) {
    if (!email) throw new HttpError(400, "Your account needs an email address");
    const account = await stripe().v2.core.accounts.create({
      contact_email: email,
      display_name: user.displayName ?? user.handle,
      dashboard: "express",
      identity: { country: user.country.toLowerCase() },
      defaults: { responsibilities: { fees_collector: "application", losses_collector: "application" } },
      configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
    });
    accountId = account.id;
    await db.update(s.users).set({ payoutAccountId: accountId }).where(eq(s.users.id, user.id));
  }
  const link = await stripe().v2.core.accountLinks.create({
    account: accountId,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        refresh_url: `${siteUrl()}/api/market/payouts/onboard`,
        return_url: `${siteUrl()}/market/sell?payouts=done`,
      },
    },
  });
  return link.url;
}

/** Re-read the connected account and cache whether it can receive transfers. */
export async function refreshPayoutStatus(user: AppUser) {
  if (!user.payoutAccountId) return false;
  const account = await stripe().v2.core.accounts.retrieve(user.payoutAccountId, { include: ["configuration.recipient"] });
  const enabled = account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status === "active";
  if (enabled !== user.payoutsEnabled) await db.update(s.users).set({ payoutsEnabled: enabled }).where(eq(s.users.id, user.id));
  return enabled;
}
