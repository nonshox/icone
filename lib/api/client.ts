import { reportClientEvent } from "@/lib/observability/client";

export type Failure = {
  code: string;
  message: string;
};

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

type Envelope = { ok?: boolean; error?: Partial<Failure> };

/**
 * JSON fetch for the browser. Throws `ApiError` so TanStack Query and forms can
 * show the server's message directly.
 */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  const method = (init?.method ?? "GET").toUpperCase();
  try {
    const response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });

    const body = (await response.json().catch(() => null)) as (T & Envelope) | null;
    const durationMs = Math.round(
      (typeof performance !== "undefined" ? performance.now() : Date.now()) - started,
    );

    if (!response.ok || !body?.ok) {
      const error = new ApiError(
        body?.error?.message ?? "Something went wrong. Try again.",
        body?.error?.code ?? "request_failed",
        response.status,
      );
      const expectedGuest =
        response.status === 401 && error.code === "signed_out" && path === "/api/me";
      if (!expectedGuest) {
        reportClientEvent({
          kind: "api",
          name: "api_error",
          message: error.message,
          path,
          durationMs,
          meta: { method, status: response.status, code: error.code },
        });
      }
      throw error;
    }

    if (durationMs >= 1500) {
      reportClientEvent({
        kind: "webvital",
        name: "slow_api",
        path,
        durationMs,
        meta: { method, status: response.status },
      });
    }

    return body as T;
  } catch (error) {
    if (!(error instanceof ApiError)) {
      const durationMs = Math.round(
        (typeof performance !== "undefined" ? performance.now() : Date.now()) - started,
      );
      reportClientEvent({
        kind: "api",
        name: "api_network_error",
        message: error instanceof Error ? error.message : "Network error",
        path,
        durationMs,
        meta: { method },
      });
    }
    throw error;
  }
}
