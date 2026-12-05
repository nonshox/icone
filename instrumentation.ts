export async function register() {
  // Server instrumentation hook. Keep empty unless runtime-specific setup is added.
}

export async function onRequestError(
  err: unknown,
  request: {
    path: string;
    method: string;
    headers: { [key: string]: string | string[] | undefined };
  },
  context: { routerKind: string; routePath: string; routeType: string; renderSource?: string },
) {
  const message = err instanceof Error ? err.message : String(err);
  const digest =
    err && typeof err === "object" && "digest" in err
      ? String((err as { digest?: unknown }).digest ?? "")
      : "";
  console.error(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: "error",
      event: "request.error",
      service: "icone",
      method: request.method,
      path: request.path,
      route: context.routePath,
      routeType: context.routeType,
      routerKind: context.routerKind,
      digest: digest || undefined,
      error: { message },
    }),
  );
}
