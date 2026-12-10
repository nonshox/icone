import { isDate, parseTime } from "@/lib/domain/time";

export type ReschedulePoint = { date: string; start: number };

/**
 * Validate the move-sheet fields before they become a request.
 *
 * The server re-checks the slot, the cancellation window and collisions; this
 * only rejects input that can never be a valid request (a malformed time or a
 * non-date). Keeping it here makes the rule testable without rendering the
 * dashboard.
 */
export function reschedulePoint(date: string, time: string): ReschedulePoint | null {
  const start = parseTime(time.trim());
  if (!isDate(date) || start === null) return null;
  return { date, start };
}
