import "server-only";

import { redactObject } from "./redact";

type Level = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

function base(level: Level, event: string, fields: Fields = {}) {
  return {
    ts: new Date().toISOString(),
    level,
    event,
    service: "icone",
    ...redactObject(fields),
  };
}

export function logInfo(event: string, fields?: Fields) {
  console.info(JSON.stringify(base("info", event, fields)));
}

export function logWarn(event: string, fields?: Fields) {
  console.warn(JSON.stringify(base("warn", event, fields)));
}

export function logError(event: string, error: unknown, fields?: Fields) {
  const err =
    error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          stack: error.stack?.split("\n").slice(0, 6).join("\n"),
        }
      : { message: String(error) };
  console.error(JSON.stringify(base("error", event, { ...fields, error: err })));
}

export async function withTiming<T>(
  event: string,
  fields: Fields,
  fn: () => Promise<T>,
): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    logInfo(event, { ...fields, durationMs: Date.now() - start, ok: true });
    return result;
  } catch (error) {
    logError(event, error, { ...fields, durationMs: Date.now() - start, ok: false });
    throw error;
  }
}
