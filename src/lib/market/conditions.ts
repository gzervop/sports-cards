/** Raw conditions, best first. Abbreviations are the usual hobby shorthand. */
export const CONDITIONS = [
  { code: "MT", label: "Mint", factor: 1.1, tone: "bg-sky-600 text-white" },
  { code: "NM", label: "Near Mint", factor: 1, tone: "bg-emerald-600 text-white" },
  { code: "EX", label: "Excellent", factor: 0.75, tone: "bg-lime-600 text-white" },
  { code: "VG", label: "Very Good", factor: 0.55, tone: "bg-yellow-500 text-black" },
  { code: "GD", label: "Good", factor: 0.4, tone: "bg-orange-500 text-white" },
  { code: "PL", label: "Played", factor: 0.25, tone: "bg-rose-500 text-white" },
  { code: "PO", label: "Poor", factor: 0.15, tone: "bg-rose-800 text-white" },
] as const;
export type ConditionCode = (typeof CONDITIONS)[number]["code"];
export const conditionInfo = (code: string) => CONDITIONS.find((c) => c.code === code) ?? CONDITIONS[1];
export const conditionRank = (code: string) => CONDITIONS.findIndex((c) => c.code === code);

/** Grading companies and the grades they hand out, best first. */
export const GRADERS: Record<string, string[]> = {
  PSA: ["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"],
  BGS: ["10 Black Label", "10", "9.5", "9", "8.5", "8", "7"],
  SGC: ["10 Pristine", "10", "9.5", "9", "8", "7"],
  CGC: ["10 Pristine", "10", "9.5", "9", "8", "7"],
};
export const GRADER_CODES = Object.keys(GRADERS);

/** Rough value multiplier over a Near Mint raw copy. */
export function gradeFactor(grader: string, grade: string) {
  const n = parseFloat(grade);
  const special = /black label|pristine/i.test(grade);
  let f = special ? 6 : n >= 10 ? 3 : n >= 9.5 ? 2 : n >= 9 ? 1.45 : n >= 8 ? 1.1 : 0.85;
  if (grader === "PSA" && n >= 10) f *= 1.15;
  if (grader === "CGC") f *= 0.85;
  return f;
}
