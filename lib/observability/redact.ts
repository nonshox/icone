const SENSITIVE_KEY =
  /(^|_)(token|secret|password|authorization|cookie|api[_-]?key|session|otp|code|phone|email)$/i;

export function redactValue(key: string, value: unknown): unknown {
  if (SENSITIVE_KEY.test(key)) return "[redacted]";
  if (typeof value === "string") {
    if (value.length > 256) return value.slice(0, 256) + "?";
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, 10).map((item) => redactUnknown(item));
  if (value && typeof value === "object") return redactObject(value as Record<string, unknown>);
  return value;
}

export function redactUnknown(value: unknown): unknown {
  if (Array.isArray(value)) return value.slice(0, 10).map((item) => redactUnknown(item));
  if (value && typeof value === "object") return redactObject(value as Record<string, unknown>);
  if (typeof value === "string" && value.length > 256) return value.slice(0, 256) + "?";
  return value;
}

export function redactObject(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) out[key] = redactValue(key, value);
  return out;
}
