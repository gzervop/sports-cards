"use client";

import { useRouter } from "next/navigation";

export function SearchBox() {
  const router = useRouter();
  return (
    <form
      className="ml-auto w-full max-w-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        router.push(`/search?q=${encodeURIComponent(q)}`);
      }}
    >
      <input
        name="q"
        type="search"
        placeholder="Search players or sets"
        aria-label="Search players or sets"
        className="w-full rounded-md border border-black/15 bg-transparent px-3 py-1.5 text-sm dark:border-white/20"
      />
    </form>
  );
}
