import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Card Catalog", template: "%s · Card Catalog" },
  description: "Checklists for sports card sets: every subset, insert, autograph and parallel with print runs.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-black/10 dark:border-white/15">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
            <Link href="/" className="font-semibold tracking-tight">
              Card Catalog
            </Link>
            <form action="/search" className="ml-auto w-full max-w-sm">
              <input
                name="q"
                type="search"
                placeholder="Search players or sets"
                aria-label="Search players or sets"
                className="w-full rounded-md border border-black/15 bg-transparent px-3 py-1.5 text-sm dark:border-white/20"
              />
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-black/50 dark:text-white/50">
          Checklist data from official manufacturer checklists. Not affiliated with any manufacturer or league.
        </footer>
      </body>
    </html>
  );
}
