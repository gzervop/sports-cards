/**
 * True when building the static GitHub Pages site. Card pages are skipped there to keep the site
 * small (one page per card would be ~14k pages); card links go to the marketplace card page,
 * a single client-rendered page that loads the set's data.
 */
export const IS_STATIC_EXPORT = process.env.STATIC_EXPORT === "1";

export function cardHref(c: { id: number; setSlug: string; subsetSlug: string }) {
  return `/market/card?set=${c.setSlug}&id=${c.id}`;
}
