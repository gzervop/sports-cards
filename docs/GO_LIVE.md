# Taking the marketplace live

The GitHub Pages site always runs the **demo** marketplace (invented offers, data kept in the
browser). The **live** marketplace (accounts, real listings, Stripe payments) runs on Vercel with
Supabase and Stripe. The code is the same; `NEXT_PUBLIC_MARKET_MODE=live` switches it on.

Do everything in **test mode** first. Allow about an hour.

## 1. Supabase (database, sign-in, photo storage)

1. Create a project at supabase.com. Pick an EU region (e.g. Frankfurt) and save the database password.
2. **Connect** button → copy the **Session pooler** connection string (port 5432) and put your
   password in it. This is `DATABASE_URL`.
3. **Project Settings → API keys**: copy the **publishable** key (`sb_publishable_…`) and a
   **secret** key (`sb_secret_…`). Also note the project URL `https://<project>.supabase.co`.
4. **Storage → New bucket**: name `listing-photos`, tick **Public bucket**. Seller photos go here
   and also feed the catalog's card images.
5. **Authentication → Sign In / Providers**: Email is on by default (sign-in links).
   For "Continue with Google", turn on Google and paste a Google OAuth client id and secret
   (Google Cloud Console → Credentials → OAuth client → Web, redirect URI
   `https://<project>.supabase.co/auth/v1/callback`).
6. **Authentication → URL Configuration**: Site URL = your Vercel URL (step 3), and add
   `https://<your-app>.vercel.app/auth/callback` to Redirect URLs.

## 2. Load the catalog into Supabase

In GitHub: **Settings → Secrets and variables → Actions → New repository secret**
`PRODUCTION_DATABASE_URL` = the connection string from 1.2. Then **Actions → Set up production
database → Run workflow**. It creates the tables and loads all sets.

Run the seed only on an empty database. Re-seeding a set later replaces its cards, which would
break listings that point at them (a safe "update set" importer is a follow-up).

## 3. Vercel (hosting)

1. vercel.com → **Add New → Project** → import `gzervop/sports-cards`. Framework: Next.js.
   `vercel.json` already runs migrations before each build and a nightly price-guide job.
2. **Environment Variables** (Production and Preview):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_MARKET_MODE` | `live` |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-app>.vercel.app` (or your domain) |
   | `DATABASE_URL` | Supabase connection string (1.2) |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<project>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
   | `SUPABASE_SECRET_KEY` | `sb_secret_…` |
   | `NEXT_PUBLIC_IMAGE_BASE_URL` | `https://<project>.supabase.co/storage/v1/object/public/listing-photos` |
   | `STRIPE_SECRET_KEY` | `sk_test_…` (step 4) |
   | `STRIPE_WEBHOOK_SECRET` | `whsec_…` (step 4.4) |
   | `CRON_SECRET` | any long random string |

3. Deploy. A full build takes a few minutes (it pre-renders every card page).

## 4. Stripe (payments and seller payouts)

1. Create a Stripe account for the business (the marketplace is the merchant of record).
2. **Connect → Get started** → choose **Marketplace**. Complete the platform profile and accept
   responsibility for negative balances (the code creates seller accounts with
   `losses_collector: application`, `fees_collector: application`).
3. **Developers → API keys**: copy the secret key into `STRIPE_SECRET_KEY` on Vercel.
4. **Developers → Webhooks → Add destination**: endpoint
   `https://<your-app>.vercel.app/api/stripe/webhook`, events
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`.
   Copy the signing secret into `STRIPE_WEBHOOK_SECRET` and redeploy.

## 5. Try it

1. Sign in, open **Sell**, pick "Ships from", then **Set up payouts** and finish Stripe's test
   onboarding (test data: https://docs.stripe.com/connect/testing).
2. List a card. Sign in with a second email, add it to the cart, pay with card `4242 4242 4242 4242`.
3. As the seller, mark the order shipped; as the buyer, confirm it arrived. That transfers the
   seller's share (items − 5% fee + shipping) to their Stripe balance. Then rate the seller.

When it all works, switch Stripe to live keys and add a live webhook.

## How money moves

One Checkout payment covers every seller in the cart (Stripe "separate charges and transfers").
Stock is held for 30 minutes while the buyer pays. Each seller's share is transferred when the
buyer confirms delivery, or automatically 21 days after shipping if they never do
(`AUTO_RELEASE_DAYS`, run daily by the `/api/cron/release-payouts` cron, which uses the same
`CRON_SECRET` as the price-guide cron). The marketplace keeps the fee (`SELLER_FEE_RATE` in
`src/lib/market/config.ts`, 5%) and pays Stripe's processing fees out of it.

Not built yet: disputes, messaging between buyer
and seller, email notifications, VAT handling for professional sellers.
