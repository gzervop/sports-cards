/** Countries buyers and sellers can pick. region drives shipping prices. */
export const COUNTRIES = [
  ["AT", "Austria", "eu"],
  ["BE", "Belgium", "eu"],
  ["CY", "Cyprus", "eu"],
  ["DE", "Germany", "eu"],
  ["DK", "Denmark", "eu"],
  ["ES", "Spain", "eu"],
  ["FI", "Finland", "eu"],
  ["FR", "France", "eu"],
  ["GR", "Greece", "eu"],
  ["IE", "Ireland", "eu"],
  ["IT", "Italy", "eu"],
  ["NL", "Netherlands", "eu"],
  ["PL", "Poland", "eu"],
  ["PT", "Portugal", "eu"],
  ["SE", "Sweden", "eu"],
  ["CH", "Switzerland", "europe"],
  ["GB", "United Kingdom", "europe"],
  ["NO", "Norway", "europe"],
  ["CA", "Canada", "world"],
  ["US", "United States", "world"],
] as const;
export type Region = "eu" | "europe" | "world";

export const countryName = (code: string) => COUNTRIES.find((c) => c[0] === code)?.[1] ?? code;
export const countryRegion = (code: string): Region => COUNTRIES.find((c) => c[0] === code)?.[2] ?? "world";

/** Regional-indicator emoji flag, e.g. "GR" -> 🇬🇷. */
export function flag(code: string) {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
