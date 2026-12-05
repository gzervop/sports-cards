import { BASE_PATH } from "@/lib/base-path";

/**
 * Card images live outside this repo and the Pages build (object storage / CDN), so the site stays
 * small however many images there are. Stored URLs are either absolute, root-relative ("/x.jpg",
 * served from public/ with the site's base path) or relative to NEXT_PUBLIC_IMAGE_BASE_URL.
 */
const IMAGE_BASE_URL = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/+$/, "");

export function imageSrc(url: string) {
  if (/^https?:\/\//.test(url)) return url;
  if (url.startsWith("/")) return `${BASE_PATH}${url}`;
  return `${IMAGE_BASE_URL}/${url}`;
}
