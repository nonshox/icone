export { cn } from "cn";

/** Hides internal place IDs (e.g. reg_11) from user-facing UI. */
export function displayPlaceName(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (!v) return "";
  if (/^(reg|dist|city|place|mahalla|town|village|region|district)_\d+/i.test(v)) return "";
  return v;
}
