import "server-only";

import { logError, logWarn } from "./log";

type ApiErrorContext = {
  route: string;
  method?: string;
  status?: number;
  code?: string;
  durationMs?: number;
  actorId?: string;
};

export function logApiError(context: ApiErrorContext, error: unknown) {
  const payload = { ...context };
  if ((context.status ?? 500) >= 500) {
    logError("api.error", error, payload);
  } else {
    logWarn("api.warn", {
      ...payload,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}
