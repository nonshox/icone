import { translate } from "@/lib/i18n/translate";
import { useLocaleStore } from "@/lib/store/locale";

import { ApiError } from "./client";

/**
 * Error codes that have a precise, translated message.
 *
 * The API's own message is English, so it is never shown directly. Codes that
 * are not listed fall back to the caller's already-localized fallback text.
 */
const CODE_KEYS: Record<string, string> = {
  // Booking
  slot_taken: "error.slot_taken",
  too_soon: "error.too_soon",
  already_booked: "error.already_booked",
  busy: "error.busy",
  no_service: "error.no_service",
  no_barber: "error.no_barber",
  bad_date: "error.bad_date",
  bad_time: "error.bad_time",
  // Auth
  invalid_code: "error.invalid_code",
  expired_code: "error.expired_code",
  bad_phone: "error.bad_phone",
  bad_signature: "error.bad_signature",
  rate_limited: "error.rate_limited",
  signed_out: "error.signed_out",
  // Access and admin
  forbidden: "error.forbidden",
  no_workspace: "error.no_workspace",
  last_admin: "error.last_admin",
  self_role: "error.self_role",
  self_status: "error.self_status",
};

/**
 * Localized text for a known API error code, or the caller's fallback.
 * Reads the active locale without a hook so plain helper functions can use it.
 */
export function errorText(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  const key = CODE_KEYS[error.code];
  if (!key) return fallback;

  const text = translate(useLocaleStore.getState().locale, key);
  return text === key ? fallback : text;
}
