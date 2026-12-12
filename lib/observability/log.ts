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

export function logWarn(event: string, fields?: Fields) {
  console.warn(JSON.stringify(base("warn", event, fields)));
}
