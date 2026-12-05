"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontal row of tiles: scroll or swipe, arrow buttons page through it, dots show the page.
 * Plain CSS scroll-snap, so it works without JS too.
 */
export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setPages(Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth - 0.05)));
    setPage(Math.round(el.scrollLeft / el.clientWidth));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const go = (p: number) => ref.current?.scrollTo({ left: p * ref.current.clientWidth, behavior: "smooth" });
  const arrow = "absolute top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full bg-blue-600 text-white shadow-md hover:bg-blue-700 sm:flex size-10";

  return (
    <div className="relative">
      <ul
        ref={ref}
        onScroll={measure}
        aria-label={label}
        className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, (c) => (
          <li className="w-[85%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-3rem)/4)]">{c}</li>
        ))}
      </ul>
      {page > 0 && (
        <button type="button" onClick={() => go(page - 1)} className={`${arrow} -left-3`} aria-label="Previous">
          ‹
        </button>
      )}
      {page < pages - 1 && (
        <button type="button" onClick={() => go(page + 1)} className={`${arrow} -right-3`} aria-label="Next">
          ›
        </button>
      )}
      {pages > 1 && (
        <div className="mt-3 flex justify-center gap-2">
          {Array.from({ length: Math.min(pages, 12) }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`Page ${i + 1}`}
              aria-current={i === page}
              className={`size-3 rounded-full border-2 border-blue-600 ${i === page ? "bg-blue-600" : "bg-transparent"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
