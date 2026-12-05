import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { AccountLink } from "@/components/market/account-link";
import { CartLink } from "@/components/market/cart-link";
import { SearchBox } from "@/components/search-box";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Card Catalog", template: "%s · Card Catalog" },
  description: "Checklists for sports card sets: every subset, insert, autograph and parallel with print runs.",
};

/** Main navigation. */
const NAV = [
  { href: "/", label: "Marketplace" },
  { href: "/market/browse", label: "Browse" },
  { href: "/sets", label: "Sets" },
  { href: "/rarities", label: "Rarity guide" },
  { href: "/market/sell", label: "Sell" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-black/10 dark:border-white/15">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <Link href="/" className="font-semibold tracking-tight">
              Card Catalog
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-md px-2 py-1 hover:bg-black/5 dark:hover:bg-white/10">
                  {n.label}
                </Link>
              ))}
            </nav>
            <SearchBox />
            <Link href="/market/wants" className="rounded-md px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10">
              Wants
            </Link>
            <Link href="/market/orders" className="rounded-md px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10">
              Orders
            </Link>
            <CartLink />
            <AccountLink />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-black/50 dark:text-white/50">
          Checklist data from official manufacturer checklists. Not affiliated with any manufacturer or league.{process.env.NEXT_PUBLIC_MARKET_MODE !== "live" && " Marketplace offers and prices are demo data."}
        </footer>
      </body>
    </html>
  );
}
