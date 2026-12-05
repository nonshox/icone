"use client";

type ClientEvent = {
  kind: "error" | "unhandledrejection" | "webvital" | "api";
  name: string;
  message?: string;
  stack?: string;
  digest?: string;
  path?: string;
  durationMs?: number;
  meta?: Record<string, string | number | boolean | null>;
};

function sanitize(value: string | undefined, max = 500): string | undefined {
  if (!value) return undefined;
  return value
    .slice(0, max)
    .replace(/[A-Za-z0-9_-]{24,}.[A-Za-z0-9_-]{10,}.[A-Za-z0-9_-]{10,}/g, "[redacted]");
}

export function reportClientEvent(event: ClientEvent) {
  try {
    const payload: ClientEvent = {
      ...event,
      message: sanitize(event.message),
      stack: sanitize(event.stack, 1200),
      path: event.path ?? (typeof window !== "undefined" ? window.location.pathname : undefined),
    };
    const body = JSON.stringify(payload);
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/client-errors", blob);
      return;
    }
    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // Never break the UI because telemetry failed.
  }
}

export function reportError(error: unknown, context: Partial<ClientEvent> = {}) {
  const err = error instanceof Error ? error : new Error(String(error));
  reportClientEvent({
    kind: "error",
    name: err.name || "Error",
    message: err.message,
    stack: err.stack,
    ...context,
  });
}
