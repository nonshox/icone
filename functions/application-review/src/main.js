const APPLICATION_UPDATE =
  /^databases\.[^.]+\.collections\.applications\.documents\.[^.]+\.update$/;

async function handleApplicationReviewEvent({ req, res, error }) {
  const event = req.headers["x-appwrite-event"] ?? "";
  if (!APPLICATION_UPDATE.test(event)) {
    return res.json({ ignored: true });
  }

  const document = req.bodyJson;
  const applicationId =
    document && typeof document === "object" && typeof document.$id === "string"
      ? document.$id
      : "";
  if (
    !applicationId ||
    !["approved", "rejected"].includes(document.state) ||
    document.consoleprocessed === true
  ) {
    return res.json({ ignored: true });
  }

  const appUrl = process.env.APP_URL?.replace(/\/+$/, "");
  const secret = process.env.APPWRITE_APPLICATION_HOOK_SECRET;
  if (!appUrl || !secret) {
    error("Application review hook is missing required environment variables.");
    return Response.json({ error: "function_not_configured" }, { status: 500 });
  }

  const response = await fetch(`${appUrl}/api/hooks/applications`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ applicationId }),
  });

  if (!response.ok) {
    error(`Application decision endpoint returned ${response.status}.`);
    return Response.json({ error: "processing_failed" }, { status: 502 });
  }

  return res.json({ ok: true });
}

export default handleApplicationReviewEvent;
