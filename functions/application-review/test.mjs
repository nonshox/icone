import assert from "node:assert/strict";
import test from "node:test";

import handleApplicationEvent from "./src/main.js";

function context(bodyJson, event = "databases.db.collections.applications.documents.app.update") {
  const result = { body: null, status: 200 };
  return {
    result,
    context: {
      req: { headers: { "x-appwrite-event": event }, bodyJson },
      res: {
        json(body, status = 200) {
          result.body = body;
          result.status = status;
          return result;
        },
      },
      error() {},
    },
  };
}

test("forwards a direct terminal decision to the protected app endpoint", async () => {
  const previousFetch = globalThis.fetch;
  const previousUrl = process.env.APP_URL;
  const previousSecret = process.env.APPWRITE_APPLICATION_HOOK_SECRET;
  let request;
  process.env.APP_URL = "https://icone-uz.vercel.app/";
  process.env.APPWRITE_APPLICATION_HOOK_SECRET = "a".repeat(32);
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response("{}", { status: 200 });
  };

  try {
    const { context: functionContext, result } = context({
      $id: "application-id",
      state: "approved",
      consoleprocessed: false,
    });
    await handleApplicationEvent(functionContext);

    assert.equal(result.body.ok, true);
    assert.equal(request.url, "https://icone-uz.vercel.app/api/hooks/applications");
    assert.equal(
      request.options.headers.authorization,
      `Bearer ${"a".repeat(32)}`,
    );
    assert.deepEqual(JSON.parse(request.options.body), {
      applicationId: "application-id",
    });
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousUrl;
    if (previousSecret === undefined) delete process.env.APPWRITE_APPLICATION_HOOK_SECRET;
    else process.env.APPWRITE_APPLICATION_HOOK_SECRET = previousSecret;
  }
});

test("ignores non-terminal and already processed application updates", async () => {
  const previousFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests += 1;
    return new Response("{}", { status: 200 });
  };

  try {
    for (const bodyJson of [
      { $id: "application-id", state: "submitted", consoleprocessed: false },
      { $id: "application-id", state: "approved", consoleprocessed: true },
    ]) {
      const { context: functionContext, result } = context(bodyJson);
      await handleApplicationEvent(functionContext);
      assert.equal(result.body.ignored, true);
    }
    assert.equal(requests, 0);
  } finally {
    globalThis.fetch = previousFetch;
  }
});
